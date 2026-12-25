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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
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
  Pencil,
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

function LogoField({
  logo,
  existingLogoUrl,
  isReading,
  error,
  onLogoChange,
  onReadingChange,
  onError,
  disabled,
}: {
  logo: LogoSelection | null;
  existingLogoUrl?: string | null;
  isReading: boolean;
  error: string | null;
  onLogoChange: (logo: LogoSelection | null) => void;
  onReadingChange: (value: boolean) => void;
  onError: (message: string | null) => void;
  disabled: boolean;
}) {
  const logoId = useId();
  const logoErrorId = useId();
  const preview = logo?.preview ?? existingLogoUrl ?? null;

  async function handleLogoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    onError(null);

    if (!file) {
      onLogoChange(null);
      return;
    }

    if (!isAllowedLogoType(file.type)) {
      onLogoChange(null);
      onError(LOGO_TYPE_ERROR);
      event.target.value = "";
      return;
    }

    if (!isLogoWithinLimit(file.size)) {
      onLogoChange(null);
      onError(LOGO_SIZE_ERROR);
      event.target.value = "";
      return;
    }

    onReadingChange(true);

    try {
      const base64 = await readFileAsBase64(file);
      onLogoChange({
        file,
        base64,
        contentType: file.type,
        preview: `data:${file.type};base64,${base64}`,
      });
    } catch {
      onLogoChange(null);
      onError("Could not read that image. Try another file.");
      event.target.value = "";
    } finally {
      onReadingChange(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={logoId}>Logo{existingLogoUrl ? " (optional)" : ""}</Label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-secondary/50">
          {preview ? (
            // A local data URL or the existing logo endpoint; no upload happens here.
            <img
              src={preview}
              alt={logo ? "Selected logo preview" : "Current logo"}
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
            disabled={disabled || isReading}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? logoErrorId : undefined}
            className="h-auto cursor-pointer py-2 file:mr-3"
          />
          <p className="truncate text-body-xxs text-muted-foreground">
            {logo
              ? `${logo.file.name} · ${formatBytes(logo.file.size)}`
              : existingLogoUrl
                ? "Keep current logo, or choose a file to replace it."
                : `${ALLOWED_LOGO_TYPES_LABEL} · under ${MAX_LOGO_LABEL}`}
          </p>
        </div>
      </div>
      {error ? (
        <p id={logoErrorId} role="alert" className="text-body-s text-destructive">
          {error}
        </p>
      ) : null}
    </div>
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
  const [amharicName, setAmharicName] = useState("");
  const [logo, setLogo] = useState<LogoSelection | null>(null);
  const [projectManagerId, setProjectManagerId] = useState<string>("none");
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);

  const nameId = useId();
  const amharicNameId = useId();
  const projectManagerId_ = useId();
  const nameErrorId = useId();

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
      amharicName: amharicName.trim() || null,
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
        <div className="space-y-4">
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
            <Label htmlFor={amharicNameId}>Amharic names</Label>
            <Input
              id={amharicNameId}
              value={amharicName}
              onChange={(event) => setAmharicName(event.target.value)}
              placeholder="e.g. አዳማ ጉምሩክ ኮሚሽን"
              maxLength={120}
              disabled={create.isPending}
            />
            <p className="text-body-xxs text-muted-foreground">
              Optional. Enter the company name in Amharic.
            </p>
          </div>
        </div>

        <LogoField
          logo={logo}
          isReading={isReading}
          error={logoError}
          disabled={create.isPending}
          onLogoChange={setLogo}
          onReadingChange={setIsReading}
          onError={(message) => {
            setLogoError(message);
            if (message) {
              setError(null);
            }
          }}
        />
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

function EditProductOwnerDialog({
  owner,
  projectManagers,
  isSaving,
  onClose,
  onSubmit,
}: {
  owner: ProductOwnerListItem;
  projectManagers: ProjectManagerListItem[];
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    amharicName: string | null;
    projectManagerId: string | null;
    logo?: { base64: string; contentType: AllowedLogoType };
  }) => void;
}) {
  const [name, setName] = useState(owner.name);
  const [amharicName, setAmharicName] = useState(owner.amharicName ?? "");
  const [projectManagerId, setProjectManagerId] = useState<string>(
    owner.projectManagerId ?? "none",
  );
  const [logo, setLogo] = useState<LogoSelection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);

  const nameId = useId();
  const amharicNameId = useId();
  const projectManagerId_ = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Enter the company name.");
      return;
    }

    setError(null);
    onSubmit({
      name: trimmedName,
      amharicName: amharicName.trim() || null,
      projectManagerId: projectManagerId === "none" ? null : projectManagerId,
      ...(logo
        ? { logo: { base64: logo.base64, contentType: logo.contentType } }
        : {}),
    });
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
      <DialogContent className="sm:max-w-xl">
        <DialogTitle>Edit product owner</DialogTitle>
        <DialogDescription>
          Update the company name, Amharic names, logo, or project manager.
        </DialogDescription>

        <form className="mt-4 grid gap-5" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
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
                disabled={isSaving}
                aria-invalid={error ? true : undefined}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={amharicNameId}>Amharic names</Label>
              <Input
                id={amharicNameId}
                value={amharicName}
                onChange={(event) => setAmharicName(event.target.value)}
                placeholder="e.g. አዳማ ጉምሩክ ኮሚሽን"
                maxLength={120}
                disabled={isSaving}
              />
            </div>
          </div>

          <LogoField
            logo={logo}
            existingLogoUrl={owner.logoUrl}
            isReading={isReading}
            error={logoError}
            disabled={isSaving}
            onLogoChange={setLogo}
            onReadingChange={setIsReading}
            onError={setLogoError}
          />

          <div className="space-y-2">
            <Label htmlFor={projectManagerId_}>Project manager</Label>
            <Select
              value={projectManagerId}
              onValueChange={(value) =>
                setProjectManagerId(typeof value === "string" ? value : "none")
              }
              disabled={isSaving}
            >
              <SelectTrigger id={projectManagerId_} className="w-full">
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
          </div>

          {error ? (
            <p role="alert" className="text-body-s text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" className="gap-2" disabled={isSaving || isReading}>
              {isSaving ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : null}
              {isSaving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProductOwnerCard({
  owner,
  projectManagers,
  canUpdate,
  isAssigning,
  onAssign,
  onEdit,
}: {
  owner: ProductOwnerListItem;
  projectManagers: ProjectManagerListItem[];
  canUpdate: boolean;
  isAssigning: boolean;
  onAssign: (owner: ProductOwnerListItem, projectManagerId: string | null) => void;
  onEdit: (owner: ProductOwnerListItem) => void;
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
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-body-m font-semibold text-foreground">
              {owner.name}
            </p>
            {owner.amharicName ? (
              <p
                lang="am"
                className="mt-0.5 truncate text-body-s text-foreground/85"
                title={owner.amharicName}
              >
                {owner.amharicName}
              </p>
            ) : null}
          </div>
          {canUpdate ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${owner.name}`}
              className="-mr-1 -mt-1 shrink-0"
              onClick={() => onEdit(owner)}
            >
              <Pencil aria-hidden="true" className="size-3.5" />
            </Button>
          ) : null}
        </div>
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
  const [editTarget, setEditTarget] = useState<ProductOwnerListItem | null>(null);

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

  const update = useMutation(
    trpc.productOwners.update.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Updated ${variables.name}`);
        setEditTarget(null);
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
              Manage the companies behind your auctions. Each product owner has a
              name, optional Amharic names, and a logo under {MAX_LOGO_LABEL}.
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
                    onEdit={(target) => setEditTarget(target)}
                  />
                ))}
              </ul>
            )}
          </>
        )}

        {editTarget ? (
          <EditProductOwnerDialog
            owner={editTarget}
            projectManagers={projectManagers}
            isSaving={update.isPending}
            onClose={() => setEditTarget(null)}
            onSubmit={(values) => update.mutate({ id: editTarget.id, ...values })}
          />
        ) : null}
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
