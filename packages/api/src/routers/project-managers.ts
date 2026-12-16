import type { Database } from "@auctionreport/db";
import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { permissionProcedure, router } from "../index";
import { PRODUCT_OWNER_COLLECTION } from "../product-owners";
import {
  DEFAULT_PROJECT_MANAGER_NAME,
  DEFAULT_PROJECT_MANAGER_TITLE,
  PROJECT_MANAGERS_COLLECTION,
  type ProjectManagerListItem,
} from "../project-managers";

type ProjectManagerDocument = {
  _id: ObjectId;
  name: string;
  title: string;
  isDefault?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const input = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  title: z.string().trim().min(1, "Title is required").max(120),
});

function toObjectId(value: string) {
  if (!ObjectId.isValid(value)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Project manager is invalid",
    });
  }

  return new ObjectId(value);
}

/**
 * Idempotent bootstrap: makes sure the Default Project Manager exists and
 * assigns every product owner that predates project managers to it. Owners
 * explicitly set to "Unassigned" (null) are left alone.
 */
export async function ensureDefaultProjectManager(db: Database) {
  const now = new Date();

  await db.collection(PROJECT_MANAGERS_COLLECTION).updateOne(
    { isDefault: true },
    {
      $setOnInsert: {
        name: DEFAULT_PROJECT_MANAGER_NAME,
        title: DEFAULT_PROJECT_MANAGER_TITLE,
        isDefault: true,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true },
  );

  const defaultManager = await db
    .collection<ProjectManagerDocument>(PROJECT_MANAGERS_COLLECTION)
    .findOne({ isDefault: true });

  if (!defaultManager) {
    return;
  }

  await db.collection(PRODUCT_OWNER_COLLECTION).updateMany(
    { projectManagerId: { $exists: false } },
    { $set: { projectManagerId: defaultManager._id, updatedAt: now } },
  );
}

export const projectManagersRouter = router({
  list: permissionProcedure("read").query(
    async ({ ctx }): Promise<ProjectManagerListItem[]> => {
      // Runs the default-manager migration the first time the section loads.
      await ensureDefaultProjectManager(ctx.db);

      const managers = await ctx.db
        .collection<ProjectManagerDocument>(PROJECT_MANAGERS_COLLECTION)
        .find()
        .sort({ isDefault: -1, name: 1 })
        .toArray();

      const counts = await ctx.db
        .collection(PRODUCT_OWNER_COLLECTION)
        .aggregate<{ _id: ObjectId; count: number }>([
          { $match: { projectManagerId: { $type: "objectId" } } },
          { $group: { _id: "$projectManagerId", count: { $sum: 1 } } },
        ])
        .toArray();

      const countByManager = new Map(
        counts.map((entry) => [String(entry._id), entry.count]),
      );

      return managers.map((manager) => ({
        id: String(manager._id),
        name: manager.name,
        title: manager.title,
        productOwnerCount: countByManager.get(String(manager._id)) ?? 0,
        isDefault: Boolean(manager.isDefault),
        createdAt: manager.createdAt.toISOString(),
      }));
    },
  ),

  create: permissionProcedure("create")
    .input(input)
    .mutation(async ({ ctx, input }) => {
      const now = new Date();
      const result = await ctx.db.collection(PROJECT_MANAGERS_COLLECTION).insertOne({
        name: input.name,
        title: input.title,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
      });

      return { id: String(result.insertedId) };
    }),

  update: permissionProcedure("update")
    .input(z.object({ id: z.string().min(1) }).merge(input))
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db
        .collection(PROJECT_MANAGERS_COLLECTION)
        .updateOne(
          { _id: toObjectId(input.id) },
          {
            $set: {
              name: input.name,
              title: input.title,
              updatedAt: new Date(),
            },
          },
        );

      if (result.matchedCount === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project manager not found",
        });
      }

      return { ok: true };
    }),

  delete: permissionProcedure("delete")
    .input(z.object({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const managerId = toObjectId(input.id);
      const manager = await ctx.db
        .collection<ProjectManagerDocument>(PROJECT_MANAGERS_COLLECTION)
        .findOne({ _id: managerId });

      if (!manager) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Project manager not found",
        });
      }

      if (manager.isDefault) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The default project manager cannot be deleted",
        });
      }

      const now = new Date();

      // Keep owners valid: they become unassigned and can be reassigned later.
      await ctx.db.collection(PRODUCT_OWNER_COLLECTION).updateMany(
        { projectManagerId: managerId },
        { $set: { projectManagerId: null, updatedAt: now } },
      );
      await ctx.db
        .collection(PROJECT_MANAGERS_COLLECTION)
        .deleteOne({ _id: managerId });

      return { ok: true };
    }),
});
