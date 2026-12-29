import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import {
  BID_DOCUMENT_BATCHES_COLLECTION,
  BID_DOCUMENT_REVENUE_ERROR,
  bidDocumentRevenue,
  isValidBidDocumentRevenue,
  type BidDocumentBatchListItem,
} from "../bid-document-batches";
import {
  BATCH_STATUSES,
  MAX_IMPORT_ROWS,
  type BatchStatus,
} from "../batches";
import { permissionProcedure, router } from "../index";
import { PRODUCT_OWNER_COLLECTION } from "../product-owners";

type BidDocumentBatchDocument = {
  _id: ObjectId;
  name: string;
  totalPurchase: number;
  status: BatchStatus;
  depositConfirmed?: boolean;
  productOwnerId?: ObjectId | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const metrics = {
  name: z.string().trim().min(1, "Batch name is required").max(120),
  totalPurchase: z.number().min(0),
  status: z.enum(BATCH_STATUSES),
};

const createInput = z.object({
  ...metrics,
  productOwnerId: z.string().min(1, "Product owner is required"),
  status: metrics.status.default("open"),
});

const updateInput = z
  .object({
    id: z.string().min(1),
  })
  .merge(z.object(metrics).partial());

const importRowInput = z.object({
  ...metrics,
  revenue: z.number().min(0),
  status: metrics.status.default("open"),
});

const importInput = z.object({
  productOwnerId: z.string().min(1, "Product owner is required"),
  rows: z
    .array(importRowInput)
    .min(1, "Add at least one row")
    .max(MAX_IMPORT_ROWS, `Import at most ${MAX_IMPORT_ROWS} rows at a time`),
});

function toObjectId(value: string, label = "Batch") {
  if (!ObjectId.isValid(value)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `${label} is invalid` });
  }

  return new ObjectId(value);
}

export const bidDocumentBatchesRouter = router({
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
    .query(async ({ ctx, input }): Promise<BidDocumentBatchListItem[]> => {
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
        .collection<BidDocumentBatchDocument>(BID_DOCUMENT_BATCHES_COLLECTION)
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .toArray();

      return documents.map((document) => ({
        id: String(document._id),
        name: document.name,
        totalPurchase: document.totalPurchase,
        revenue: bidDocumentRevenue(document.totalPurchase),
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
        .collection(BID_DOCUMENT_BATCHES_COLLECTION)
        .insertOne({
          name: input.name.trim(),
          totalPurchase: input.totalPurchase,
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
      const { id, ...rest } = input;
      const batchId = toObjectId(id);
      const existing = await ctx.db
        .collection<BidDocumentBatchDocument>(BID_DOCUMENT_BATCHES_COLLECTION)
        .findOne({ _id: batchId });

      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Batch not found" });
      }

      await ctx.db.collection(BID_DOCUMENT_BATCHES_COLLECTION).updateOne(
        { _id: batchId },
        { $set: { ...rest, updatedAt: new Date() } },
      );

      return { ok: true };
    }),

  delete: permissionProcedure("delete")
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db
        .collection(BID_DOCUMENT_BATCHES_COLLECTION)
        .deleteOne({ _id: toObjectId(input.id) });

      if (result.deletedCount === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Batch not found" });
      }

      return { ok: true };
    }),

  importMany: permissionProcedure("create")
    .input(importInput)
    .mutation(async ({ ctx, input }) => {
      const productOwnerId = toObjectId(input.productOwnerId, "Product owner");

      // Imported batches always belong to an existing product owner.
      const owner = await ctx.db
        .collection(PRODUCT_OWNER_COLLECTION)
        .findOne({ _id: productOwnerId }, { projection: { _id: 1 } });

      if (!owner) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Product owner not found",
        });
      }

      // The client validates and previews rows first; every row is re-checked
      // here, including that revenue is total purchase × 100.
      input.rows.forEach((row, index) => {
        if (!isValidBidDocumentRevenue(row.totalPurchase, row.revenue)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Row ${index + 1}: ${BID_DOCUMENT_REVENUE_ERROR}`,
          });
        }
      });

      const now = new Date();
      const documents = input.rows.map((row) => ({
        name: row.name.trim(),
        totalPurchase: row.totalPurchase,
        status: row.status,
        productOwnerId,
        createdBy: ctx.session.user.id,
        createdAt: now,
        updatedAt: now,
      }));

      const result = await ctx.db
        .collection<Omit<BidDocumentBatchDocument, "_id">>(
          BID_DOCUMENT_BATCHES_COLLECTION,
        )
        .insertMany(documents);

      return { created: result.insertedCount };
    }),

  deleteMany: permissionProcedure("delete")
    .input(z.object({ ids: z.array(z.string().min(1)).min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const ids = input.ids.map((id) => toObjectId(id));
      const result = await ctx.db
        .collection(BID_DOCUMENT_BATCHES_COLLECTION)
        .deleteMany({ _id: { $in: ids } });

      return { deleted: result.deletedCount };
    }),

  /** Mark selected batches as deposit confirmed, or revert them back to pending. */
  setDepositConfirmed: permissionProcedure("update")
    .input(
      z.object({
        ids: z.array(z.string().min(1)).min(1).max(200),
        confirmed: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const ids = input.ids.map((id) => toObjectId(id, "Batch"));
      const result = await ctx.db
        .collection<BidDocumentBatchDocument>(BID_DOCUMENT_BATCHES_COLLECTION)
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
