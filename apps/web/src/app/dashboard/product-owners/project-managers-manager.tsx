"use client";

import type { ProjectManagerListItem } from "@auctionreport/api/project-managers";
import { Badge } from "@auctionreport/ui/components/badge";
import { Button } from "@auctionreport/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import { Input } from "@auctionreport/ui/components/input";
import { Label } from "@auctionreport/ui/components/label";
import { Skeleton } from "@auctionreport/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useTRPC } from "@/utils/trpc";

function ManagerFormDialog({
  manager,
  isSaving,
  onClose,
  onSubmit,
}: {
  manager?: ProjectManagerListItem;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: { name: string; title: string }) => void;
}) {
  const [name, setName] = useState(manager?.name ?? "");
  const [title, setTitle] = useState(manager?.title ?? "");
  const nameId = useId();
  const titleId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({ name: name.trim(), title: title.trim() });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSaving) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogTitle>
          {manager ? "Edit project manager" : "New project manager"}
        </DialogTitle>
        <DialogDescription>
          Project managers can be assigned to multiple product owners.
        </DialogDescription>

        <form className="mt-4 grid gap-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor={nameId}>Name</Label>
            <Input
              id={nameId}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Selam Bekele"
              maxLength={120}
              autoFocus
              disabled={isSaving}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={titleId}>Title</Label>
            <Input
              id={titleId}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Senior Project Manager"
              maxLength={120}
              disabled={isSaving}
              required
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" className="gap-2" disabled={isSaving}>
              {isSaving ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : null}
              {isSaving ? "Saving..." : manager ? "Save changes" : "Create manager"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteManagerDialog({
  manager,
  isDeleting,
  onCancel,
  onConfirm,
}: {
  manager: ProjectManagerListItem;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isDeleting) {
          onCancel();
        }
      }}
    >
      <DialogContent>
        <DialogTitle>Delete project manager?</DialogTitle>
        <DialogDescription>
          <span className="font-semibold text-foreground">{manager.name}</span> will be
          removed. Their {manager.productOwnerCount} product owner
          {manager.productOwnerCount === 1 ? "" : "s"} will become unassigned and can be
          reassigned later. This cannot be undone.
        </DialogDescription>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="gap-2"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Trash2 aria-hidden="true" className="size-4" />
            )}
            {isDeleting ? "Deleting..." : "Delete manager"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ProjectManagersManager({
  canCreate,
  canUpdate,
  canDelete,
}: {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [formTarget, setFormTarget] = useState<
    { mode: "create" } | { mode: "edit"; manager: ProjectManagerListItem } | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectManagerListItem | null>(
    null,
  );

  const listQuery = useQuery(trpc.projectManagers.list.queryOptions());
  const managers = listQuery.data ?? [];

  function invalidate() {
    void queryClient.invalidateQueries({
      queryKey: trpc.projectManagers.list.pathKey(),
    });
  }

  const create = useMutation(
    trpc.projectManagers.create.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Created ${variables.name}`);
        setFormTarget(null);
        invalidate();
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const update = useMutation(
    trpc.projectManagers.update.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Updated ${variables.name}`);
        setFormTarget(null);
        invalidate();
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const remove = useMutation(
    trpc.projectManagers.delete.mutationOptions({
      onSuccess: () => {
        toast.success("Project manager deleted");
        setDeleteTarget(null);
        invalidate();
        void queryClient.invalidateQueries({
          queryKey: trpc.productOwners.list.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const isSaving = create.isPending || update.isPending;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-title-xs font-semibold text-foreground">
            Project Managers
          </h2>
          <p className="mt-1 text-body-s text-muted-foreground">
            Each project manager can own multiple product owners.
          </p>
        </div>

        {canCreate ? (
          <Button
            type="button"
            className="h-9 w-fit gap-2"
            onClick={() => setFormTarget({ mode: "create" })}
          >
            <Plus aria-hidden="true" className="size-4" />
            New Project Manager
          </Button>
        ) : null}
      </div>

      <p className="text-body-s text-muted-foreground">
        {listQuery.isPending
          ? "Loading project managers..."
          : `${managers.length} ${managers.length === 1 ? "project manager" : "project managers"}`}
      </p>

      {listQuery.isPending ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <li key={index} className="rounded-2xl border border-border bg-card p-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-2 h-3.5 w-28" />
              <Skeleton className="mt-3 h-3 w-24" />
            </li>
          ))}
        </ul>
      ) : listQuery.isError ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
          <p className="text-body-m font-semibold text-foreground">
            Unable to load project managers
          </p>
          <p className="mt-1 max-w-sm text-body-s text-muted-foreground">
            {listQuery.error.message}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4 h-8"
            onClick={() => listQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {managers.map((manager) => (
            <li
              key={manager.id}
              className="rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-body-m font-semibold text-foreground">
                    {manager.name}
                    {manager.isDefault ? (
                      <Badge variant="outline">Default</Badge>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-body-s text-muted-foreground">
                    {manager.title}
                  </p>
                  <p className="mt-1.5 inline-flex items-center gap-1 text-body-xs text-muted-foreground">
                    <Users aria-hidden="true" className="size-3" />
                    {manager.productOwnerCount} product owner
                    {manager.productOwnerCount === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {canUpdate ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${manager.name}`}
                      onClick={() => setFormTarget({ mode: "edit", manager })}
                    >
                      <Pencil aria-hidden="true" className="size-3.5" />
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${manager.name}`}
                      title={
                        manager.isDefault
                          ? "The default project manager cannot be deleted"
                          : undefined
                      }
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={manager.isDefault}
                      onClick={() => setDeleteTarget(manager)}
                    >
                      <Trash2 aria-hidden="true" className="size-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {formTarget ? (
        <ManagerFormDialog
          manager={formTarget.mode === "edit" ? formTarget.manager : undefined}
          isSaving={isSaving}
          onClose={() => setFormTarget(null)}
          onSubmit={(values) => {
            if (formTarget.mode === "create") {
              create.mutate(values);
            } else {
              update.mutate({ id: formTarget.manager.id, ...values });
            }
          }}
        />
      ) : null}

      {deleteTarget ? (
        <DeleteManagerDialog
          manager={deleteTarget}
          isDeleting={remove.isPending}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => remove.mutate({ id: deleteTarget.id })}
        />
      ) : null}
    </div>
  );
}
