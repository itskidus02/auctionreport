import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { BATCH_STATUSES, type BatchStatus } from "../batches";
import {
  FORFEITED_CPOS_COLLECTION,
  type ForfeitedCpoListItem,
} from "../forfeited-cpos";
import { permissionProcedure, router } from "../index";
import { PRODUCT_OWNER_COLLECTION } from "../product-owners";

type ForfeitedCpoDocument = {
  _id: ObjectId;
  batchName: string;
  lot?: string;
  issuerName: string;
  amount: number;
  status: BatchStatus;
  depositConfirmed?: boolean;
  productOwnerId?: ObjectId | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const fields = {
  batchName: z.string().trim().min(1, "Batch name is required").max(120),
  lot: z.string().trim().min(1, "Lot is required").max(120),
  issuerName: z.string().trim().min(1, "CPO issuer name is required").max(160),
  amount: z.number().min(0, "Amount must be 0 or more"),
  status: z.enum(BATCH_STATUSES),
};

const createInput = z.object({
  ...fields,
  productOwnerId: z.string().min(1, "Product owner is required"),
  status: fields.status.default("open"),
});

const updateInput = z
  .object({
    id: z.string().min(1),
    productOwnerId: z.string().min(1, "Product owner is required").optional(),
  })
  .merge(z.object(fields).partial());

function toObjectId(value: string, label = "CPO") {
  if (!ObjectId.isValid(value)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `${label} is invalid` });
  }

  return new ObjectId(value);
}

export const forfeitedCposRouter = router({
  list: permissionProcedure("read")
    .input(
      z
        .object({
          productOwnerId: z.string().optional(),
          status: z.enum(BATCH_STATUSES).optional(),
          depositConfirmed: z.boolean().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }): Promise<ForfeitedCpoListItem[]> => {
      const filter: Record<string, unknown> = {};

      if (input?.productOwnerId) {
        filter.productOwnerId = toObjectId(input.productOwnerId, "Product owner");
      }

      if (input?.status) {
        filter.status = input.status;
      }

      if (input?.depositConfirmed === true) {
        filter.depositConfirmed = true;
      } else if (input?.depositConfirmed === false) {
        filter.depositConfirmed = { $ne: true };
      }

      const documents = await ctx.db
        .collection<ForfeitedCpoDocument>(FORFEITED_CPOS_COLLECTION)
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .toArray();

      return documents.map((document) => ({
        id: String(document._id),
        batchName: document.batchName,
        lot: document.lot ?? "",
        issuerName: document.issuerName,
        amount: document.amount,
        status: document.status ?? "open",
        depositConfirmed: document.depositConfirmed ?? false,
        productOwnerId: document.productOwnerId
          ? String(document.productOwnerId)
          : null,
        createdAt: document.createdAt.toISOString(),
      }));
    }),

  create: permissionProcedure("create")
    .input(createInput)
    .mutation(async ({ ctx, input }) => {
      const productOwnerId = toObjectId(input.productOwnerId, "Product owner");
      const owner = await ctx.db
        .collection(PRODUCT_OWNER_COLLECTION)
        .findOne({ _id: productOwnerId }, { projection: { _id: 1 } });

      if (!owner) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Product owner not found",
        });
      }

      const now = new Date();
      const result = await ctx.db
        .collection(FORFEITED_CPOS_COLLECTION)
        .insertOne({
          batchName: input.batchName.trim(),
          lot: input.lot.trim(),
          issuerName: input.issuerName.trim(),
          amount: input.amount,
          status: input.status,
          productOwnerId,
          createdBy: ctx.session.user.id,
          createdAt: now,
          updatedAt: now,
        });

      return { id: String(result.insertedId) };
    }),

  update: permissionProcedure("update")
    .input(updateInput)
    .mutation(async ({ ctx, input }) => {
      const { id, productOwnerId: rawOwnerId, ...rest } = input;
      const cpoId = toObjectId(id);
      const existing = await ctx.db
        .collection<ForfeitedCpoDocument>(FORFEITED_CPOS_COLLECTION)
        .findOne({ _id: cpoId });

      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "CPO not found" });
      }

      const updateDoc: Record<string, unknown> = {
        ...rest,
        updatedAt: new Date(),
      };

      if (rawOwnerId !== undefined) {
        const productOwnerId = toObjectId(rawOwnerId, "Product owner");
        const owner = await ctx.db
          .collection(PRODUCT_OWNER_COLLECTION)
          .findOne({ _id: productOwnerId }, { projection: { _id: 1 } });

        if (!owner) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Product owner not found",
          });
        }

        updateDoc.productOwnerId = productOwnerId;
      }

      await ctx.db
        .collection(FORFEITED_CPOS_COLLECTION)
        .updateOne({ _id: cpoId }, { $set: updateDoc });

      return { ok: true };
    }),

  delete: permissionProcedure("delete")
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db
        .collection(FORFEITED_CPOS_COLLECTION)
        .deleteOne({ _id: toObjectId(input.id) });

      if (result.deletedCount === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "CPO not found" });
      }

      return { ok: true };
    }),

  deleteMany: permissionProcedure("delete")
    .input(z.object({ ids: z.array(z.string().min(1)).min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const ids = input.ids.map((id) => toObjectId(id));
      const result = await ctx.db
        .collection(FORFEITED_CPOS_COLLECTION)
        .deleteMany({ _id: { $in: ids } });

      return { deleted: result.deletedCount };
    }),

  /** Mark selected CPOs as deposit confirmed, or revert them back to pending. */
  setDepositConfirmed: permissionProcedure("update")
    .input(
      z.object({
        ids: z.array(z.string().min(1)).min(1).max(200),
        confirmed: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const ids = input.ids.map((id) => toObjectId(id, "CPO"));
      const result = await ctx.db
        .collection<ForfeitedCpoDocument>(FORFEITED_CPOS_COLLECTION)
        .updateMany(
          { _id: { $in: ids } },
          {
            $set: {
              depositConfirmed: input.confirmed,
              updatedAt: new Date(),
            },
          },
        );

      return { updated: result.modifiedCount, confirmed: input.confirmed };
    }),
});
