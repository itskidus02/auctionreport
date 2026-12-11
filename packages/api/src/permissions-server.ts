import type { Database } from "@auctionreport/db";

import {
  fullPermissions,
  normalizePermissions,
  USER_PERMISSION_COLLECTION,
  type UserAccess,
  type UserPermissionDocument,
} from "./permissions";

/**
 * Bootstrap admins are configured through the ADMIN_EMAILS environment variable
 * (comma-separated, case-insensitive). This guarantees at least one account can
 * reach the Users screen and grant permissions to everyone else.
 */
export function isBootstrapAdmin(email: string | null | undefined): boolean {
  if (!email) {
    return false;
  }

  const configured = process.env.ADMIN_EMAILS ?? "";
  const normalized = email.trim().toLowerCase();

  return configured
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .some((entry) => entry.length > 0 && entry === normalized);
}

/**
 * Reads the permission document for a user and applies the admin override.
 * A missing document means the user has not been configured yet.
 */
export async function getUserAccess(
  db: Database,
  user: { id: string; email?: string | null },
): Promise<UserAccess> {
  const document = await db
    .collection<UserPermissionDocument>(USER_PERMISSION_COLLECTION)
    .findOne({ userId: user.id });

  const isAdmin = isBootstrapAdmin(user.email) || document?.isAdmin === true;
  const permissions = isAdmin ? fullPermissions() : normalizePermissions(document?.permissions);

  return { isAdmin, permissions };
}
