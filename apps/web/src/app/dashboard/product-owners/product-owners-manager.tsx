"use client";

import {
  ALLOWED_LOGO_TYPES,
  ALLOWED_LOGO_TYPES_LABEL,
  isAllowedLogoType,
  isLogoWithinLimit,
  LOGO_SIZE_ERROR,
  LOGO_TYPE_ERROR,
  MAX_LOGO_LABEL,
  type AllowedLogoType,
  type ProductOwnerListItem,
} from "@auctionreport/api/product-owners";
import type { ProjectManagerListItem } from "@auctionreport/api/project-managers";
import { Button } from "@auctionreport/ui/components/button";
import { Input } from "@auctionreport/ui/components/input";
import { Label } from "@auctionreport/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@auctionreport/ui/components/select";
import { Skeleton } from "@auctionreport/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@auctionreport/ui/components/tabs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  ImageIcon,
  LoaderCircle,
  LockKeyhole,
  Plus,
  X,
} from "lucide-react";
import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { useTRPC } from "@/utils/trpc";

import { ProjectManagersManager } from "./project-managers-manager";

type LogoSelection = {
  file: File;
  base64: string;
  contentType: AllowedLogoType;
  preview: string;
};

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");

      if (comma === -1) {
        reject(new Error("Unable to read image"));
        return;
      }

      resolve(result.slice(comma + 1));
    };

    reader.onerror = () => {
      reject(reader.error ?? new Error("Unable to read image"));
    };

    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function CreateProductOwnerForm({
  projectManagers,
  onCancel,
  onCreated,
}: {
  projectManagers: ProjectManagerListItem[];
  onCancel: () => void;
  onCreated: () => void;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [logo, setLogo] = useState<LogoSelection | null>(null);
  const [projectManagerId, setProjectManagerId] = useState<string>("none");
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);

  const nameId = useId();
  const logoId = useId();
  const projectManagerId_ = useId();
  const nameErrorId = useId();
  const logoErrorId = useId();

  const create = useMutation(
    trpc.productOwners.create.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Added ${variables.name}`);
        onCreated();
        void queryClient.invalidateQueries({
          queryKey: trpc.productOwners.list.queryKey(),
        });
      },
      onError: (mutationError) => {
        toast.error(mutationError.message);
      },
    }),
  );

  async function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    setLogoError(null);
    setError(null);

    if (!file) {
      setLogo(null);
      return;
    }

    if (!isAllowedLogoType(file.type)) {
      setLogo(null);
      setLogoError(LOGO_TYPE_ERROR);
      event.target.value = "";
      return;
    }

    if (!isLogoWithinLimit(file.size)) {
      setLogo(null);
      setLogoError(LOGO_SIZE_ERROR);
      event.target.value = "";
      return;
    }

    setIsReading(true);

    try {
      const base64 = await readFileAsBase64(file);
      setLogo({
        file,
        base64,
        contentType: file.type,
        preview: `data:${file.type};base64,${base64}`,
      });
    } catch {
      setLogo(null);
      setLogoError("Could not read that image. Try another file.");
      event.target.value = "";
    } finally {
      setIsReading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Enter the company name.");
      return;
    }

    if (!logo) {
      setLogoError("Upload the company logo.");
      return;
    }

    setError(null);
    create.mutate({
      name: trimmedName,
      logo: { base64: logo.base64, contentType: logo.contentType },
      projectManagerId: projectManagerId === "none" ? null : projectManagerId,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-title-xs font-semibold text-foreground">
            New Product Owner
          </h2>
          <p className="mt-1 text-body-s text-muted-foreground">
            Add a company and its logo. Logos must be under {MAX_LOGO_LABEL}.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close form"
          onClick={onCancel}
          disabled={create.isPending}
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-2">
          <Label htmlFor={nameId}>Company name</Label>
          <Input
            id={nameId}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) {
                setError(null);
              }
            }}
            placeholder="e.g. Northwind Auctions"
            maxLength={120}
            autoFocus
            disabled={create.isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? nameErrorId : undefined}
          />
          <p className="text-body-xxs text-muted-foreground">
            Shown on reports and in this list.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor={logoId}>Logo</Label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-secondary/50">
              {logo ? (
                // The preview is a local data URL; no network request is made.
                <img
                  src={logo.preview}
                  alt="Selected logo preview"
                  className="size-full object-contain"
                />
              ) : (
                <ImageIcon aria-hidden="true" className="size-6 text-muted-foreground" />
              )}
            </div>

            <div className="min-w-0 space-y-2">
              <Input
                id={logoId}
                type="file"
                accept={ALLOWED_LOGO_TYPES.join(",")}
                onChange={handleLogoChange}
                disabled={create.isPending || isReading}
                aria-invalid={logoError ? true : undefined}
                aria-describedby={logoError ? logoErrorId : undefined}
                className="h-auto cursor-pointer py-2 file:mr-3"
              />
              <p className="truncate text-body-xxs text-muted-foreground">
                {logo
                  ? `${logo.file.name} · ${formatBytes(logo.file.size)}`
                  : `${ALLOWED_LOGO_TYPES_LABEL} · under ${MAX_LOGO_LABEL}`}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        <Label htmlFor={projectManagerId_}>Project manager</Label>
        <Select
          value={projectManagerId}
          onValueChange={(value) =>
            setProjectManagerId(typeof value === "string" ? value : "none")
          }
          disabled={create.isPending}
        >
          <SelectTrigger id={projectManagerId_} className="w-full sm:max-w-sm">
            <SelectValue>
              {(value) =>
                value === "none" || typeof value !== "string"
                  ? "Unassigned"
                  : (projectManagers.find((manager) => manager.id === value)?.name ??
                    "Unassigned")
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Unassigned</SelectItem>
            {projectManagers.map((manager) => (
              <SelectItem key={manager.id} value={manager.id}>
                {manager.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-body-xxs text-muted-foreground">
          The project manager responsible for this product owner.
        </p>
      </div>

      {error ? (
        <p id={nameErrorId} role="alert" className="mt-4 text-body-s text-destructive">
          {error}
        </p>
      ) : null}

      {logoError ? (
        <p
          id={logoErrorId}
          role="alert"
          className="mt-2 text-body-s text-destructive"
        >
          {logoError}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          className="h-9 gap-2"
          disabled={create.isPending || isReading}
        >
          {create.isPending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Plus aria-hidden="true" className="size-4" />
          )}
          {create.isPending ? "Adding..." : "Add Product Owner"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-9"
          onClick={onCancel}
          disabled={create.isPending}
        >
          Cancel
        </Button>
        {isReading ? (
          <span className="text-body-xs text-muted-foreground">Reading image...</span>
        ) : null}
      </div>
    </form>
  );
}

function ProductOwnerCard({
  owner,
  projectManagers,
  canUpdate,
  isAssigning,
  onAssign,
}: {
  owner: ProductOwnerListItem;
  projectManagers: ProjectManagerListItem[];
  canUpdate: boolean;
  isAssigning: boolean;
  onAssign: (owner: ProductOwnerListItem, projectManagerId: string | null) => void;
}) {
  const managerName = owner.projectManagerId
    ? (projectManagers.find((manager) => manager.id === owner.projectManagerId)?.name ??
      "Unknown manager")
    : "Unassigned";

  return (
    <li className="flex items-start gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary/50">
        {owner.logoUrl ? (
          <img
            src={owner.logoUrl}
            alt={`${owner.name} logo`}
            loading="lazy"
            className="size-full object-contain"
          />
        ) : (
          <Building2 aria-hidden="true" className="size-6 text-muted-foreground" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-body-m font-semibold text-foreground">
          {owner.name}
        </p>
        <p className="mt-0.5 text-body-xs text-muted-foreground">
          Added {formatDate(owner.createdAt)}
        </p>
        {owner.logoSize ? (
          <p className="mt-1 text-body-xxs text-muted-foreground">
            {formatBytes(owner.logoSize)} logo
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-body-xxs font-semibold tracking-wide text-muted-foreground uppercase">
            Project manager
          </span>
          {canUpdate ? (
            <Select
              value={owner.projectManagerId ?? "none"}
              onValueChange={(value) =>
                onAssign(
                  owner,
                  value === "none" || typeof value !== "string" ? null : value,
                )
              }
              disabled={isAssigning}
            >
              <SelectTrigger
                aria-label={`Project manager for ${owner.name}`}
                className="h-7 min-w-44 text-body-xs"
              >
                <SelectValue>
                  {(value) =>
                    value === "none" || typeof value !== "string"
                      ? "Unassigned"
                      : (projectManagers.find((manager) => manager.id === value)
                          ?.name ?? "Unassigned")
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {projectManagers.map((manager) => (
                  <SelectItem key={manager.id} value={manager.id}>
                    {manager.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="text-body-xs font-medium text-foreground">
              {managerName}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

function LoadingCards() {
  return (
    <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <li
          key={index}
          className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4"
        >
          <Skeleton className="size-16 shrink-0 rounded-xl" />
          <div className="w-full space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ProductOwnersManager({
  canCreate,
  canRead,
  canUpdate,
  canDelete,
}: {
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"owners" | "managers">("owners");
  const [isFormOpen, setIsFormOpen] = useState(false);

  const ownersQuery = useQuery({
    ...trpc.productOwners.list.queryOptions(),
    enabled: canRead,
  });

  const managersQuery = useQuery({
    ...trpc.projectManagers.list.queryOptions(),
    enabled: canRead,
  });

  const owners = ownersQuery.data ?? [];
  const projectManagers = managersQuery.data ?? [];

  const assignProjectManager = useMutation(
    trpc.productOwners.assignProjectManager.mutationOptions({
      onSuccess: () => {
        toast.success("Project manager updated");
        void queryClient.invalidateQueries({
          queryKey: trpc.productOwners.list.pathKey(),
        });
        void queryClient.invalidateQueries({
          queryKey: trpc.projectManagers.list.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  return (
    <main className="flex-1 bg-secondary/50">
      <div className="w-full px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-eyebrow-m font-semibold tracking-[0.16em] text-primary uppercase">
              Workspace
            </p>
            <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
              Product Owners
            </h1>
            <p className="mt-2 max-w-2xl text-body-m text-muted-foreground">
              Manage the companies behind your auctions. Each product owner has a name
              and a logo under {MAX_LOGO_LABEL}.
            </p>
          </div>

          {canCreate && activeTab === "owners" && !isFormOpen ? (
            <Button
              type="button"
              className="h-9 w-fit gap-2"
              onClick={() => setIsFormOpen(true)}
            >
              <Plus aria-hidden="true" className="size-4" />
              Add Product Owner
            </Button>
          ) : null}
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(value) =>
            setActiveTab(value === "managers" ? "managers" : "owners")
          }
          className="mt-6"
        >
          <TabsList>
            <TabsTrigger value="owners">Product Owners</TabsTrigger>
            <TabsTrigger value="managers">Project Managers</TabsTrigger>
          </TabsList>

          <TabsContent value="owners" className="mt-4">
        {canCreate && isFormOpen ? (
          <CreateProductOwnerForm
            projectManagers={projectManagers}
            onCancel={() => setIsFormOpen(false)}
            onCreated={() => setIsFormOpen(false)}
          />
        ) : null}

        {!canRead ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
              <LockKeyhole aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-title-xs font-semibold text-foreground">
              Read access required
            </h2>
            <p className="mt-2 max-w-sm text-body-s text-muted-foreground">
              Your account cannot view product owners. Ask an administrator to grant
              the Read permission from the Users screen.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-body-s text-muted-foreground">
                {ownersQuery.isPending
                  ? "Loading product owners..."
                  : `${owners.length} ${owners.length === 1 ? "product owner" : "product owners"}`}
              </p>
              <p className="text-body-xs text-muted-foreground">
                Logos are stored under {MAX_LOGO_LABEL}.
              </p>
            </div>

            {ownersQuery.isPending ? (
              <LoadingCards />
            ) : ownersQuery.isError ? (
              <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                  <Building2 aria-hidden="true" className="size-5" />
                </span>
                <p className="mt-4 text-body-m font-semibold text-foreground">
                  Unable to load product owners
                </p>
                <p className="mt-1 max-w-sm text-body-s text-muted-foreground">
                  {ownersQuery.error.message}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 h-8"
                  onClick={() => ownersQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : owners.length === 0 ? (
              <div className="mt-3 flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-16 text-center">
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 aria-hidden="true" className="size-6" />
                </span>
                <h2 className="mt-4 text-title-xs font-semibold text-foreground">
                  No product owners yet
                </h2>
                <p className="mt-2 max-w-sm text-body-s text-muted-foreground">
                  Add the companies whose auctions you report on. Their logos will
                  appear here.
                </p>
                {canCreate && !isFormOpen ? (
                  <Button
                    type="button"
                    className="mt-5 h-9 gap-2"
                    onClick={() => setIsFormOpen(true)}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    Add Product Owner
                  </Button>
                ) : null}
              </div>
            ) : (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {owners.map((owner) => (
                  <ProductOwnerCard
                    key={owner.id}
                    owner={owner}
                    projectManagers={projectManagers}
                    canUpdate={canUpdate}
                    isAssigning={assignProjectManager.isPending}
                    onAssign={(target, projectManagerId) =>
                      assignProjectManager.mutate({
                        id: target.id,
                        projectManagerId,
                      })
                    }
                  />
                ))}
              </ul>
            )}
          </>
        )}
          </TabsContent>

          <TabsContent value="managers" className="mt-4">
            {canRead ? (
              <ProjectManagersManager
                canCreate={canCreate}
                canUpdate={canUpdate}
                canDelete={canDelete}
              />
            ) : (
              <p className="text-body-s text-muted-foreground">
                Read access required to view project managers.
              </p>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
