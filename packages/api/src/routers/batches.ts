import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import {
  BATCHES_COLLECTION,
  BATCH_STATUSES,
  LOT_BREAKDOWN_ERROR,
  MAX_IMPORT_ROWS,
  sumLotBreakdown,
  type BatchImportRow,
  type BatchListItem,
  type BatchStatus,
} from "../batches";
import { permissionProcedure, router } from "../index";
import { PRODUCT_OWNER_COLLECTION } from "../product-owners";

type BatchDocument = {
  _id: ObjectId;
  productOwnerId: ObjectId;
  name: string;
  totalLots: number;
  lotsWithoutBidder: number;
  rejectedLots: number;
  approvedLots: number;
  totalRevenue: number;
  status: BatchStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const metrics = {
  name: z.string().trim().min(1, "Batch name is required").max(120),
  totalLots: z.number().int().min(0),
  lotsWithoutBidder: z.number().int().min(0),
  rejectedLots: z.number().int().min(0),
  approvedLots: z.number().int().min(0),
  totalRevenue: z.number().min(0),
  status: z.enum(BATCH_STATUSES),
};

const createInput = z.object({
  productOwnerId: z.string().min(1, "Product owner is required"),
  ...metrics,
  status: metrics.status.default("open"),
});

const updateInput = z
  .object({
    id: z.string().min(1),
  })
  .merge(z.object(metrics).partial());

const importInput = z.object({
  productOwnerId: z.string().min(1, "Product owner is required"),
  rows: z
    .array(
      z.object({
        ...metrics,
        status: metrics.status.default("open"),
      }),
    )
    .min(1, "Add at least one row")
    .max(MAX_IMPORT_ROWS, `Import at most ${MAX_IMPORT_ROWS} rows at a time`),
});

function toObjectId(value: string, label: string) {
  if (!ObjectId.isValid(value)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `${label} is invalid`,
    });
  }

  return new ObjectId(value);
}

/**
 * Approved + rejected + no bidder must account for every lot exactly once.
 * Enforced on the server so the invariant holds even if the UI is bypassed.
 */
function assertLotBreakdown(counts: {
  totalLots: number;
  approvedLots: number;
  rejectedLots: number;
  lotsWithoutBidder: number;
}) {
  if (sumLotBreakdown(counts) !== counts.totalLots) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: LOT_BREAKDOWN_ERROR,
    });
  }
}

export const batchesRouter = router({
  list: permissionProcedure("read")
    .input(
      z
        .object({
          productOwnerId: z.string().optional(),
          status: z.enum(BATCH_STATUSES).optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }): Promise<BatchListItem[]> => {
      const filter: Record<string, unknown> = {};

      if (input?.productOwnerId) {
        filter.productOwnerId = toObjectId(input.productOwnerId, "Product owner");
      }

      if (input?.status) {
        filter.status = input.status;
      }

      const documents = await ctx.db
        .collection<BatchDocument>(BATCHES_COLLECTION)
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .toArray();

      return documents.map((document) => ({
        id: String(document._id),
        productOwnerId: String(document.productOwnerId),
        name: document.name,
        totalLots: document.totalLots,
        lotsWithoutBidder: document.lotsWithoutBidder,
        rejectedLots: document.rejectedLots,
        approvedLots: document.approvedLots,
        totalRevenue: document.totalRevenue,
        status: document.status ?? "open",
        createdAt: document.createdAt.toISOString(),
      }));
    }),

  create: permissionProcedure("create")
    .input(createInput)
    .mutation(async ({ ctx, input }) => {
      const productOwnerId = toObjectId(input.productOwnerId, "Product owner");

      // Batches always belong to an existing owner, even if the UI is bypassed.
      const owner = await ctx.db
        .collection(PRODUCT_OWNER_COLLECTION)
        .findOne({ _id: productOwnerId }, { projection: { _id: 1 } });

      if (!owner) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Product owner not found",
        });
      }

      assertLotBreakdown(input);

      const now = new Date();
      const result = await ctx.db.collection(BATCHES_COLLECTION).insertOne({
        productOwnerId,
        name: input.name.trim(),
        totalLots: input.totalLots,
        lotsWithoutBidder: input.lotsWithoutBidder,
        rejectedLots: input.rejectedLots,
        approvedLots: input.approvedLots,
        totalRevenue: input.totalRevenue,
        status: input.status,
        createdBy: ctx.session.user.id,
        createdAt: now,
        updatedAt: now,
      });

      return { id: String(result.insertedId) };
    }),

  /**
   * CSV import. The client validates and previews rows first; every row is
   * re-validated here, including the lot breakdown, before anything is saved.
   */
  importMany: permissionProcedure("create")
    .input(importInput)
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

      input.rows.forEach((row: BatchImportRow, index: number) => {
        if (sumLotBreakdown(row) !== row.totalLots) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Row ${index + 1}: ${LOT_BREAKDOWN_ERROR}`,
          });
        }
      });

      const now = new Date();
      const documents = input.rows.map((row) => ({
        productOwnerId,
        name: row.name.trim(),
        totalLots: row.totalLots,
        lotsWithoutBidder: row.lotsWithoutBidder,
        rejectedLots: row.rejectedLots,
        approvedLots: row.approvedLots,
        totalRevenue: row.totalRevenue,
        status: row.status,
        createdBy: ctx.session.user.id,
        createdAt: now,
        updatedAt: now,
      }));

      const result = await ctx.db
        .collection<Omit<BatchDocument, "_id">>(BATCHES_COLLECTION)
        .insertMany(documents);

      return { created: result.insertedCount };
    }),

  update: permissionProcedure("update")
    .input(updateInput)
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input;
      const batchId = toObjectId(id, "Batch");
      const existing = await ctx.db
        .collection<BatchDocument>(BATCHES_COLLECTION)
        .findOne({ _id: batchId });

      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Batch not found" });
      }

      // A partial update still has to leave the stored document consistent.
      const touchesLots = (
        ["totalLots", "approvedLots", "rejectedLots", "lotsWithoutBidder"] as const
      ).some((key) => rest[key] !== undefined);

      if (touchesLots) {
        assertLotBreakdown({
          totalLots: rest.totalLots ?? existing.totalLots,
          approvedLots: rest.approvedLots ?? existing.approvedLots,
          rejectedLots: rest.rejectedLots ?? existing.rejectedLots,
          lotsWithoutBidder: rest.lotsWithoutBidder ?? existing.lotsWithoutBidder,
        });
      }

      await ctx.db.collection(BATCHES_COLLECTION).updateOne(
        { _id: batchId },
        { $set: { ...rest, updatedAt: new Date() } },
      );

      return { ok: true };
    }),

  delete: permissionProcedure("delete")
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db
        .collection(BATCHES_COLLECTION)
        .deleteOne({ _id: toObjectId(input.id, "Batch") });

      if (result.deletedCount === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Batch not found" });
      }

      return { ok: true };
    }),

  deleteMany: permissionProcedure("delete")
    .input(z.object({ ids: z.array(z.string().min(1)).min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const ids = input.ids.map((id) => toObjectId(id, "Batch"));
      const result = await ctx.db
        .collection(BATCHES_COLLECTION)
        .deleteMany({ _id: { $in: ids } });

      return { deleted: result.deletedCount };
    }),
});
