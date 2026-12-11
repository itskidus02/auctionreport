import { initTRPC, TRPCError } from "@trpc/server";

import type { Context } from "./context";
import type { PermissionKey } from "./permissions";

export const t = initTRPC.context<Context>().create({
  errorFormatter({ shape, error }) {
    // Never return internal stack traces. Internal error messages are also
    // replaced with a generic message so database/provider details cannot
    // reach clients.
    return {
      ...shape,
      message:
        error.code === "INTERNAL_SERVER_ERROR" ? "Internal server error" : shape.message,
      data: {
        ...shape.data,
        stack: undefined,
      },
    };
  },
});

export const router = t.router;

export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required",
    });
  }
  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
    },
  });
});

/**
 * Server-side admin boundary. The Users screen is also guarded on the page, but
 * every mutation must independently verify that the caller is an admin.
 */
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (!ctx.access?.isAdmin) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Admin access required",
    });
  }

  return next({
    ctx: {
      ...ctx,
      access: ctx.access,
    },
  });
});

/**
 * Server-side CRUD boundary. Every endpoint that reads or writes workspace data
 * declares the exact permission it needs instead of trusting the UI.
 */
export function permissionProcedure(permission: PermissionKey) {
  return protectedProcedure.use(({ ctx, next }) => {
    if (!ctx.access?.permissions[permission]) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: `${permission} permission required`,
      });
    }

    return next({
      ctx: {
        ...ctx,
        access: ctx.access,
      },
    });
  });
}
