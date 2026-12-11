/**
 * CRUD permissions are intentionally explicit instead of a bitmask so stored
 * documents stay readable and new operations must be added deliberately.
 *
 * This module is safe to import from client components: it contains only types,
 * constants, and pure helpers. Server-only database and environment access lives
 * in `permissions-server.ts`.
 */
export const PERMISSION_KEYS = ["create", "read", "update", "delete"] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type CrudPermissions = Record<PermissionKey, boolean>;

export type UserAccess = {
  /** Admins always receive every permission, regardless of stored CRUD values. */
  isAdmin: boolean;
  /** Effective permissions after applying the admin override. */
  permissions: CrudPermissions;
};

export type UserPermissionDocument = {
  userId: string;
  isAdmin: boolean;
  permissions: CrudPermissions;
  createdAt: Date;
  updatedAt: Date;
};

export const USER_PERMISSION_COLLECTION = "userPermission";

export function emptyPermissions(): CrudPermissions {
  return { create: false, read: false, update: false, delete: false };
}

export function fullPermissions(): CrudPermissions {
  return { create: true, read: true, update: true, delete: true };
}

export function normalizePermissions(value: unknown): CrudPermissions {
  const source = (value ?? {}) as Partial<Record<PermissionKey, unknown>>;

  return {
    create: source.create === true,
    read: source.read === true,
    update: source.update === true,
    delete: source.delete === true,
  };
}

export function hasAnyPermission(access: UserAccess): boolean {
  return (
    access.isAdmin || PERMISSION_KEYS.some((key) => access.permissions[key] === true)
  );
}
