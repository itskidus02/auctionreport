import { TRPCError } from "@trpc/server";
import { ObjectId } from "mongodb";
import { z } from "zod";

import { adminProcedure, router } from "../index";
import {
  emptyPermissions,
  normalizePermissions,
  USER_PERMISSION_COLLECTION,
  type CrudPermissions,
  type UserPermissionDocument,
} from "../permissions";
import { isBootstrapAdmin } from "../permissions-server";

type UserRecord = {
  _id: ObjectId;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  createdAt?: Date | null;
};

export type UserListItem = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  createdAt: string | null;
  isAdmin: boolean;
  bootstrapAdmin: boolean;
  permissions: CrudPermissions;
};

const permissionsSchema = z.object({
  create: z.boolean(),
  read: z.boolean(),
  update: z.boolean(),
  delete: z.boolean(),
});

export const usersRouter = router({
  /**
   * Admin-only listing of every account. Passwords, tokens, and account rows are
   * never selected. Permission documents are joined in memory to keep this to
   * two queries regardless of the number of users.
   */
  list: adminProcedure.query(async ({ ctx }): Promise<UserListItem[]> => {
    const users = await ctx.db
      .collection<UserRecord>("user")
      .find({}, { projection: { name: 1, email: 1, image: 1, createdAt: 1 } })
      .sort({ createdAt: 1, _id: 1 })
      .toArray();

    const ids = users.map((user) => String(user._id));

    const permissionDocuments = await ctx.db
      .collection<UserPermissionDocument>(USER_PERMISSION_COLLECTION)
      .find({ userId: { $in: ids } })
      .toArray();

    const permissionsByUserId = new Map(
      permissionDocuments.map((document) => [document.userId, document]),
    );

    return users.map((user) => {
      const id = String(user._id);
      const document = permissionsByUserId.get(id);
      const bootstrapAdmin = isBootstrapAdmin(user.email);

      return {
        id,
        name: user.name ?? null,
        email: user.email ?? null,
        image: user.image ?? null,
        createdAt: user.createdAt ? user.createdAt.toISOString() : null,
        isAdmin: bootstrapAdmin || document?.isAdmin === true,
        bootstrapAdmin,
        permissions: document?.permissions
          ? normalizePermissions(document.permissions)
          : emptyPermissions(),
      };
    });
  }),

  /**
   * Persists both the admin flag and the CRUD settings. The CRUD values are
   * stored even while the user is an admin so they can be restored if the admin
   * flag is turned off later.
   */
  update: adminProcedure
    .input(
      z.object({
        userId: z.string().min(1).max(64),
        isAdmin: z.boolean(),
        permissions: permissionsSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ObjectId.isValid(input.userId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid user id" });
      }

      const target = await ctx.db
        .collection<UserRecord>("user")
        .findOne({ _id: new ObjectId(input.userId) });

      if (!target) {
        throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      }

      if (isBootstrapAdmin(target.email) && !input.isAdmin) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Environment admins cannot be demoted from this screen",
        });
      }

      if (input.userId === ctx.session.user.id && !input.isAdmin) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You cannot remove your own admin access",
        });
      }

      const now = new Date();

      await ctx.db.collection<UserPermissionDocument>(USER_PERMISSION_COLLECTION).updateOne(
        { userId: input.userId },
        {
          $set: {
            isAdmin: input.isAdmin,
            permissions: normalizePermissions(input.permissions),
            updatedAt: now,
          },
          $setOnInsert: {
            createdAt: now,
          },
        },
        { upsert: true },
      );

      return { ok: true };
    }),
});
