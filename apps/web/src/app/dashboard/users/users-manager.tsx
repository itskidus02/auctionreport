"use client";

import type { UserListItem } from "@auctionreport/api/routers/users";
import {
  PERMISSION_KEYS,
  type CrudPermissions,
  type PermissionKey,
} from "@auctionreport/api/permissions";
import { Button } from "@auctionreport/ui/components/button";
import { Checkbox } from "@auctionreport/ui/components/checkbox";
import { Input } from "@auctionreport/ui/components/input";
import { Skeleton } from "@auctionreport/ui/components/skeleton";
import { Switch } from "@auctionreport/ui/components/switch";
import { cn } from "@auctionreport/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LoaderCircle,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useTRPC } from "@/utils/trpc";

const PERMISSION_LABELS: Record<PermissionKey, string> = {
  create: "Create",
  read: "Read",
  update: "Update",
  delete: "Delete",
};

function initialsFor(name?: string | null, email?: string | null) {
  const source = name?.trim() || email?.split("@")[0] || "A";
  const parts = source.split(/\s+/).filter(Boolean);
  const initials =
    parts.length > 1
      ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`
      : source.slice(0, 2);

  return initials.toUpperCase();
}

function UserRow({
  user,
  currentUserId,
}: {
  user: UserListItem;
  currentUserId: string;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [isAdmin, setIsAdmin] = useState(user.isAdmin);
  const [permissions, setPermissions] = useState<CrudPermissions>(user.permissions);

  const update = useMutation(
    trpc.users.update.mutationOptions({
      onSuccess: async () => {
        toast.success(`Permissions updated for ${user.name ?? user.email ?? "this user"}`);
        await queryClient.invalidateQueries({ queryKey: trpc.users.list.queryKey() });
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  const isSelf = user.id === currentUserId;
  const adminLocked = user.bootstrapAdmin || (isSelf && user.isAdmin);
  const isPending = update.isPending;
  const effectivePermissions: CrudPermissions = isAdmin
    ? { create: true, read: true, update: true, delete: true }
    : permissions;
  const isDirty =
    isAdmin !== user.isAdmin ||
    PERMISSION_KEYS.some((key) => permissions[key] !== user.permissions[key]);

  function setPermission(key: PermissionKey, allowed: boolean) {
    setPermissions((current) => ({ ...current, [key]: allowed }));
  }

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-body-xs font-semibold text-primary">
            {initialsFor(user.name, user.email)}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="truncate text-body-s font-semibold text-foreground">
                {user.name || "Unnamed user"}
              </p>
              {isSelf ? (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-body-xxs font-semibold tracking-wide text-muted-foreground uppercase">
                  You
                </span>
              ) : null}
              {user.isAdmin ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-body-xxs font-semibold tracking-wide text-primary uppercase">
                  <ShieldCheck aria-hidden="true" className="size-3" />
                  Admin
                </span>
              ) : null}
              {user.bootstrapAdmin ? (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-body-xxs font-semibold tracking-wide text-muted-foreground uppercase">
                  Bootstrap
                </span>
              ) : null}
            </div>
            <p className="truncate text-body-xs text-muted-foreground">
              {user.email ?? "No email on file"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-1.5">
            <Switch
              id={`admin-${user.id}`}
              checked={isAdmin}
              disabled={adminLocked || isPending}
              onCheckedChange={(checked) => setIsAdmin(checked)}
            />
            <label
              htmlFor={`admin-${user.id}`}
              className="text-body-s font-medium text-foreground"
              title={
                user.bootstrapAdmin
                  ? "This account is an admin through ADMIN_EMAILS and cannot be demoted here."
                  : isSelf && user.isAdmin
                    ? "You cannot remove your own admin access."
                    : undefined
              }
            >
              Is Admin
            </label>
          </div>

          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 px-3"
            disabled={!isDirty || isPending}
            onClick={() =>
              update.mutate({
                userId: user.id,
                isAdmin,
                permissions,
              })
            }
          >
            {isPending ? (
              <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
            ) : (
              <Save aria-hidden="true" className="size-3.5" />
            )}
            {isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {PERMISSION_KEYS.map((key) => {
          const allowed = effectivePermissions[key];

          return (
            <label
              key={key}
              className={cn(
                "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-body-s font-medium transition-colors",
                allowed
                  ? "border-primary/30 bg-primary/5 text-foreground"
                  : "border-border bg-background text-muted-foreground",
                (isAdmin || isPending) && "cursor-not-allowed opacity-70",
                !isAdmin && !isPending && "cursor-pointer hover:border-primary/40",
              )}
            >
              <Checkbox
                checked={allowed}
                disabled={isAdmin || isPending}
                onCheckedChange={(checked) => setPermission(key, checked)}
              />
              {PERMISSION_LABELS[key]}
            </label>
          );
        })}
      </div>

      {isAdmin ? (
        <p className="mt-2 text-body-xxs text-muted-foreground">
          Admins automatically receive all four permissions.
        </p>
      ) : null}
    </li>
  );
}

export function UsersManager({ currentUserId }: { currentUserId: string }) {
  const trpc = useTRPC();
  const [search, setSearch] = useState("");
  const usersQuery = useQuery(trpc.users.list.queryOptions());

  const users = usersQuery.data ?? [];
  const normalizedSearch = search.trim().toLowerCase();
  const filteredUsers = normalizedSearch
    ? users.filter(
        (user) =>
          user.name?.toLowerCase().includes(normalizedSearch) ||
          user.email?.toLowerCase().includes(normalizedSearch),
      )
    : users;

  return (
    <main className="flex-1 bg-secondary/50">
      <div className="mx-auto w-full max-w-[96rem] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-eyebrow-m font-semibold tracking-[0.16em] text-primary uppercase">
              Administration
            </p>
            <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
              Users
            </h1>
            <p className="mt-2 max-w-2xl text-body-m text-muted-foreground">
              Grant CRUD permissions to each account. Admins automatically receive every
              permission. Changes take effect on the user&apos;s next request.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or email"
                aria-label="Search users"
                className="h-9 pl-8"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Refresh users"
              disabled={usersQuery.isFetching}
              onClick={() => usersQuery.refetch()}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn("size-4", usersQuery.isFetching && "animate-spin")}
              />
            </Button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-body-s text-muted-foreground">
            {usersQuery.isPending
              ? "Loading users..."
              : `${filteredUsers.length} of ${users.length} ${users.length === 1 ? "user" : "users"}`}
          </p>
          <p className="text-body-xs text-muted-foreground">
            New sign-ups start with no permissions.
          </p>
        </div>

        <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-card">
          {usersQuery.isPending ? (
            <ul className="divide-y divide-border">
              {Array.from({ length: 3 }).map((_, index) => (
                <li key={index} className="px-4 py-4 sm:px-5">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-40" />
                      <Skeleton className="h-3 w-56" />
                    </div>
                  </div>
                  <Skeleton className="mt-4 h-8 w-full rounded-lg" />
                </li>
              ))}
            </ul>
          ) : usersQuery.isError ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <span className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                <UserRound aria-hidden="true" className="size-5" />
              </span>
              <p className="mt-4 text-body-m font-semibold text-foreground">
                Unable to load users
              </p>
              <p className="mt-1 max-w-sm text-body-s text-muted-foreground">
                {usersQuery.error.message}
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4 h-8"
                onClick={() => usersQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                <UserRound aria-hidden="true" className="size-5" />
              </span>
              <p className="mt-4 text-body-m font-semibold text-foreground">
                {users.length === 0 ? "No users yet" : "No matching users"}
              </p>
              <p className="mt-1 max-w-sm text-body-s text-muted-foreground">
                {users.length === 0
                  ? "Users appear here after they sign in with Google for the first time."
                  : "Try a different name or email address."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filteredUsers.map((user) => (
                <UserRow key={user.id} user={user} currentUserId={currentUserId} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
