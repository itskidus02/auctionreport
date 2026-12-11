import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { permissionProcedure, router } from "../index";

export const BATCHES_COLLECTION = "batch";

export type BatchListItem = {
  id: string;
  productOwnerId: string;
  name: string;
  totalLots: number;
  lotsWithoutBidder: number;
  rejectedLots: number;
  approvedLots: number;
  totalRevenue: number;
  status: "open" | "closed";
  createdAt: string;
};

const input = z.object({
  productOwnerId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  totalLots: z.number().int().min(0),
  lotsWithoutBidder: z.number().int().min(0),
  rejectedLots: z.number().int().min(0),
  approvedLots: z.number().int().min(0),
  totalRevenue: z.number().min(0),
  status: z.enum(["open", "closed"]).default("open"),
});

export const batchesRouter = router({
  list: permissionProcedure("read")
    .input(z.object({ productOwnerId: z.string().optional() }).optional())
    .query(async ({ ctx, input }): Promise<BatchListItem[]> => {
      const filter = input?.productOwnerId
        ? { productOwnerId: new ObjectId(input.productOwnerId) }
        : {};
      const docs = await ctx.db
        .collection<any>(BATCHES_COLLECTION)
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .toArray();
      return docs.map((d) => ({
        id: String(d._id),
        productOwnerId: String(d.productOwnerId),
        name: d.name,
        totalLots: d.totalLots,
        lotsWithoutBidder: d.lotsWithoutBidder,
        rejectedLots: d.rejectedLots,
        approvedLots: d.approvedLots,
        totalRevenue: d.totalRevenue,
        status: d.status ?? "open",
        createdAt: d.createdAt.toISOString(),
      }));
    }),

  create: permissionProcedure("create")
    .input(input)
    .mutation(async ({ ctx, input }) => {
      const now = new Date();
      const result = await ctx.db.collection(BATCHES_COLLECTION).insertOne({
        productOwnerId: new ObjectId(input.productOwnerId),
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

  update: permissionProcedure("update")
    .input(z.object({ id: z.string() }).merge(input.partial().omit({ productOwnerId: true })))
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input;
      await ctx.db.collection(BATCHES_COLLECTION).updateOne(
        { _id: new ObjectId(id) },
        { $set: { ...rest, updatedAt: new Date() } },
      );
      return { ok: true };
    }),

  delete: permissionProcedure("delete")
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.collection(BATCHES_COLLECTION).deleteOne({ _id: new ObjectId(input.id) });
      return { ok: true };
    }),
});
