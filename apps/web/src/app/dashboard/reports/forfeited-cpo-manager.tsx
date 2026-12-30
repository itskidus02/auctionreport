"use client";

import {
  BATCH_STATUSES,
  BATCH_STATUS_LABELS,
  type BatchStatus,
} from "@auctionreport/api/batches";
import type { ForfeitedCpoListItem } from "@auctionreport/api/forfeited-cpos";
import type { ProductOwnerListItem } from "@auctionreport/api/product-owners";
import { Badge } from "@auctionreport/ui/components/badge";
import { Button } from "@auctionreport/ui/components/button";
import { Checkbox } from "@auctionreport/ui/components/checkbox";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@auctionreport/ui/components/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@auctionreport/ui/components/empty";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@auctionreport/ui/components/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  ChevronDown,
  FileText,
  LoaderCircle,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Fragment, useEffect, useId, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { FintrackIcon } from "@/components/fintrack-icon";
import { useTRPC } from "@/utils/trpc";

import { CpoLetterPrintDialog } from "./cpo-letter-print-dialog";
import { DeleteBatchesDialog } from "./delete-batches-dialog";
import { DepositConfirmationDialog } from "./deposit-confirmation-dialog";

const ALL_OWNERS = "all";
const ALL_STATUSES = "all";
const ALL_DEPOSITS = "all";

type DepositFilter = typeof ALL_DEPOSITS | "not_deposited" | "deposited";

const DEPOSIT_FILTER_LABELS: Record<DepositFilter, string> = {
  [ALL_DEPOSITS]: "All deposits",
  not_deposited: "Not deposited",
  deposited: "Deposited",
};

const amountFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type ForfeitedCpoFormValues = {
  productOwnerId: string;
  batchName: string;
  lot: string;
  issuerName: string;
  status: BatchStatus;
  amount: number;
};

type ForfeitedCpoFormState = {
  productOwnerId: string;
  batchName: string;
  lot: string;
  issuerName: string;
  status: BatchStatus;
  amount: string;
};

function sumAmount(items: ForfeitedCpoListItem[]) {
  return items.reduce((sum, item) => sum + item.amount, 0);
}

function DepositBadge() {
  return (
    <Badge
      variant="outline"
      className="inline-flex items-center gap-1 border-emerald-300 bg-emerald-100/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-800"
    >
      <BadgeCheck aria-hidden="true" className="size-3" />
      Deposited
    </Badge>
  );
}

function depositRowClass(depositConfirmed: boolean, isSelected = false) {
  if (depositConfirmed) {
    return isSelected
      ? "bg-emerald-100/80 hover:bg-emerald-100"
      : "bg-emerald-50/80 hover:bg-emerald-100/60";
  }

  return isSelected ? "bg-primary/[0.04] hover:bg-primary/[0.06]" : undefined;
}

function AmountValue({
  amount,
  max,
  plain = false,
}: {
  amount: number;
  max?: number;
  plain?: boolean;
}) {
  if (plain) {
    return (
      <span className="inline-flex items-center gap-1.5 tabular-nums text-foreground">
        <FintrackIcon className="size-3.5" />
        {amountFormatter.format(amount)}
      </span>
    );
  }

  const percent = max && max > 0 ? Math.min(100, (amount / max) * 100) : 0;

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span
        className={
          amount <= 0
            ? "inline-flex items-center gap-1.5 text-muted-foreground"
            : "inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-body-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 ring-inset"
        }
      >
        <FintrackIcon className="size-3.5" />
        {amountFormatter.format(amount)}
      </span>
      {max !== undefined ? (
        <span
          aria-hidden="true"
          className="block h-1 w-20 overflow-hidden rounded-full bg-secondary"
        >
          <span
            className="block h-full rounded-full bg-emerald-500/70"
            style={{ width: `${amount > 0 ? Math.max(percent, 3) : 0}%` }}
          />
        </span>
      ) : null}
    </span>
  );
}

function TotalsRow({
  label,
  totalAmount,
  count,
  status,
  selectable = false,
  emphasis = false,
}: {
  label: string;
  totalAmount: number;
  count: number;
  status?: BatchStatus;
  selectable?: boolean;
  emphasis?: boolean;
}) {
  const numberClass = emphasis
    ? "text-right font-semibold tabular-nums text-foreground"
    : "text-right font-medium tabular-nums";

  return (
    <TableRow
      className={
        emphasis
          ? "border-t-2 border-primary/25 bg-primary/[0.07] hover:bg-primary/[0.07]"
          : "border-t border-border bg-secondary/50 hover:bg-secondary/50"
      }
    >
      {selectable ? <TableCell /> : null}
      <TableCell colSpan={3} className="whitespace-nowrap">
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={
              status === "open"
                ? "size-2 shrink-0 rounded-full bg-emerald-500"
                : status === "closed"
                  ? "size-2 shrink-0 rounded-full bg-destructive"
                  : "size-2 shrink-0 rounded-full bg-primary"
            }
          />
          <span
            className={
              emphasis
                ? "text-body-s font-semibold text-foreground"
                : "text-body-s font-medium text-foreground"
            }
          >
            {label}
          </span>
          <span className="text-body-xxs font-normal text-muted-foreground">
            {count} {count === 1 ? "CPO" : "CPOs"}
          </span>
        </span>
      </TableCell>
      <TableCell>
        {status ? (
          <Badge variant={status === "open" ? "success" : "destructive"}>
            {BATCH_STATUS_LABELS[status]}
          </Badge>
        ) : (
          <span className="text-body-xxs font-semibold tracking-wide text-primary uppercase">
            All
          </span>
        )}
      </TableCell>
      <TableCell className={numberClass}>
        {amountFormatter.format(totalAmount)}
      </TableCell>
    </TableRow>
  );
}

function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/60 py-1.5 last:border-0">
      <dt className="text-body-xs text-muted-foreground">{label}</dt>
      <dd className="text-right text-body-s font-medium text-foreground">{value}</dd>
    </div>
  );
}

function FormDialog({
  mode,
  cpo,
  owners,
  defaultOwnerId,
  isSaving,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  cpo?: ForfeitedCpoListItem;
  owners: ProductOwnerListItem[];
  defaultOwnerId: string;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: ForfeitedCpoFormValues) => void;
}) {
  const isEdit = mode === "edit";
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [draft, setDraft] = useState<ForfeitedCpoFormValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ForfeitedCpoFormState>({
    productOwnerId: cpo?.productOwnerId ?? defaultOwnerId,
    batchName: cpo?.batchName ?? "",
    lot: cpo?.lot ?? "",
    issuerName: cpo?.issuerName ?? "",
    status: cpo?.status ?? "open",
    amount: cpo ? String(cpo.amount) : "",
  });

  const ownerId = useId();
  const batchNameId = useId();
  const lotId = useId();
  const issuerNameId = useId();
  const statusId = useId();
  const amountId = useId();

  const ownerNames = new Map(owners.map((owner) => [owner.id, owner.name]));

  function update<K extends keyof ForfeitedCpoFormState>(
    key: K,
    value: ForfeitedCpoFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  function handleReview() {
    const batchName = form.batchName.trim();
    const lot = form.lot.trim();
    const issuerName = form.issuerName.trim();
    const amount = Number(form.amount);

    if (!form.productOwnerId) {
      setError("Choose a product owner.");
      return;
    }

    if (!batchName) {
      setError("Enter a batch name.");
      return;
    }

    if (!lot) {
      setError("Enter a lot.");
      return;
    }

    if (!issuerName) {
      setError("Enter the CPO issuer name.");
      return;
    }

    if (form.amount.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      setError("Amount must be 0 or more.");
      return;
    }

    setDraft({
      productOwnerId: form.productOwnerId,
      batchName,
      lot,
      issuerName,
      status: form.status,
      amount,
    });
    setStep("confirm");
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>
          {step === "confirm"
            ? isEdit
              ? "Confirm changes"
              : "Confirm new CPO"
            : isEdit
              ? "Edit forfeited CPO"
              : "New forfeited CPO"}
        </DialogTitle>
        <DialogDescription>
          {step === "confirm"
            ? "Review the details below. Nothing is saved until you confirm."
            : "Record a forfeited CPO with the product owner, batch, lot, issuer, bid type, and amount."}
        </DialogDescription>

        {step === "form" ? (
          <form
            className="mt-4 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              handleReview();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor={ownerId}>Product owner</Label>
              <Combobox
                items={owners.map((owner) => owner.id)}
                value={form.productOwnerId || null}
                onValueChange={(value) => update("productOwnerId", value ?? "")}
                itemToStringLabel={(id) => ownerNames.get(id) ?? id}
                disabled={isSaving || owners.length === 0}
              >
                <ComboboxInputGroup>
                  <ComboboxInput
                    id={ownerId}
                    placeholder={
                      owners.length === 0
                        ? "No product owners yet"
                        : "Search product owners..."
                    }
                  />
                  <ComboboxTrigger />
                </ComboboxInputGroup>
                <ComboboxContent>
                  <ComboboxEmpty>No product owners found.</ComboboxEmpty>
                  <ComboboxList>
                    {(id: string) => (
                      <ComboboxItem key={id} value={id}>
                        {ownerNames.get(id) ?? id}
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
              {owners.length === 0 ? (
                <p className="text-body-xxs text-destructive">
                  Add a Product Owner before creating a CPO.
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={batchNameId}>Batch name</Label>
                <Input
                  id={batchNameId}
                  value={form.batchName}
                  onChange={(event) => update("batchName", event.target.value)}
                  placeholder="e.g. EC-102/2026"
                  maxLength={120}
                  disabled={isSaving}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={lotId}>Lot</Label>
                <Input
                  id={lotId}
                  value={form.lot}
                  onChange={(event) => update("lot", event.target.value)}
                  placeholder="e.g. Lot 12"
                  maxLength={120}
                  disabled={isSaving}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor={issuerNameId}>CPO issuer name</Label>
              <Input
                id={issuerNameId}
                value={form.issuerName}
                onChange={(event) => update("issuerName", event.target.value)}
                placeholder="e.g. Commercial Bank of Ethiopia"
                maxLength={160}
                disabled={isSaving}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={statusId}>Bid type</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => {
                    if (value === "open" || value === "closed") {
                      update("status", value);
                    }
                  }}
                  disabled={isSaving}
                >
                  <SelectTrigger id={statusId} className="w-full">
                    <SelectValue>
                      {(value) => BATCH_STATUS_LABELS[value as BatchStatus] ?? "Open"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {BATCH_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {BATCH_STATUS_LABELS[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor={amountId}>Amount</Label>
                <Input
                  id={amountId}
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.amount}
                  onChange={(event) => update("amount", event.target.value)}
                  placeholder="0.00"
                  disabled={isSaving}
                  required
                />
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="flex items-center gap-2 text-body-s text-destructive"
              >
                <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
                Cancel
              </Button>
              <Button type="submit" className="gap-2" disabled={isSaving}>
                Review
                <Check aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </form>
        ) : draft ? (
          <div className="mt-4">
            <dl className="rounded-xl border border-border bg-secondary/40 px-4 py-2">
              <SummaryRow
                label="Product owner"
                value={ownerNames.get(draft.productOwnerId) ?? "Not assigned"}
              />
              <SummaryRow label="Batch name" value={draft.batchName} />
              <SummaryRow label="Lot" value={draft.lot} />
              <SummaryRow label="CPO issuer" value={draft.issuerName} />
              <SummaryRow label="Bid type" value={BATCH_STATUS_LABELS[draft.status]} />
              <SummaryRow label="Amount" value={<AmountValue amount={draft.amount} />} />
            </dl>

            <div className="flex flex-wrap justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={() => setStep("form")}
                disabled={isSaving}
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Back to edit
              </Button>
              <Button
                type="button"
                className="gap-2"
                onClick={() => onSubmit(draft)}
                disabled={isSaving}
              >
                {isSaving ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Check aria-hidden="true" className="size-4" />
                )}
                {isSaving
                  ? "Saving..."
                  : isEdit
                    ? "Confirm changes"
                    : "Confirm and create"}
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function DeleteCpoDialog({
  cpo,
  isDeleting,
  onCancel,
  onConfirm,
}: {
  cpo: ForfeitedCpoListItem;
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
        <DialogTitle>Delete forfeited CPO</DialogTitle>
        <DialogDescription>
          This permanently deletes the CPO for{" "}
          <span className="font-semibold text-foreground">{cpo.batchName}</span>{" "}
          ({cpo.issuerName}). This cannot be undone.
        </DialogDescription>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isDeleting}>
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
            {isDeleting ? "Deleting..." : "Delete CPO"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            {Array.from({ length: 6 }).map((_, index) => (
              <TableHead key={index}>
                <Skeleton className="h-3 w-16" />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 4 }).map((_, row) => (
            <TableRow key={row}>
              {Array.from({ length: 6 }).map((_, cell) => (
                <TableCell key={cell}>
                  <Skeleton className="h-4 w-full max-w-24" />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function ForfeitedCpoManager({
  canCreate,
  canRead,
  canUpdate,
  canDelete,
  mode = "view",
}: {
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  /** "view" is display + filtering only; "manage" adds create/edit/delete. */
  mode?: "view" | "manage";
}) {
  const canManage = mode === "manage";
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const [ownerFilter, setOwnerFilter] = useState<string>(ALL_OWNERS);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_STATUSES);
  const [depositFilter, setDepositFilter] = useState<DepositFilter>(ALL_DEPOSITS);
  const [searchQuery, setSearchQuery] = useState("");
  const [formDialog, setFormDialog] = useState<
    { mode: "create" } | { mode: "edit"; cpo: ForfeitedCpoListItem } | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<ForfeitedCpoListItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [depositTarget, setDepositTarget] = useState<{
    ids: string[];
    confirmed: boolean;
    batchName?: string;
  } | null>(null);
  const [isLetterOpen, setIsLetterOpen] = useState(false);
  const [collapsedOwnerIds, setCollapsedOwnerIds] = useState<Set<string>>(new Set());

  const ownerFilterId = useId();
  const statusFilterId = useId();
  const searchFilterId = useId();

  const listInput =
    ownerFilter === ALL_OWNERS &&
    statusFilter === ALL_STATUSES &&
    depositFilter === ALL_DEPOSITS
      ? undefined
      : {
          ...(ownerFilter === ALL_OWNERS ? {} : { productOwnerId: ownerFilter }),
          ...(statusFilter === ALL_STATUSES
            ? {}
            : { status: statusFilter as BatchStatus }),
          ...(depositFilter === ALL_DEPOSITS
            ? {}
            : { depositConfirmed: depositFilter === "deposited" }),
        };

  const listQuery = useQuery({
    ...trpc.forfeitedCpos.list.queryOptions(listInput),
    enabled: canRead,
  });

  const ownersQuery = useQuery({
    ...trpc.productOwners.list.queryOptions(),
    enabled: canRead,
  });

  const cpos = listQuery.data ?? [];
  const owners = ownersQuery.data ?? [];
  const ownerNames = new Map(owners.map((owner) => [owner.id, owner.name]));
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleCpos = normalizedSearch
    ? cpos.filter((item) => {
        const ownerName = item.productOwnerId
          ? (ownerNames.get(item.productOwnerId) ?? "")
          : "Unassigned";
        return (
          item.batchName.toLowerCase().includes(normalizedSearch) ||
          item.lot.toLowerCase().includes(normalizedSearch) ||
          item.issuerName.toLowerCase().includes(normalizedSearch) ||
          ownerName.toLowerCase().includes(normalizedSearch)
        );
      })
    : cpos;

  const maxAmount = Math.max(...visibleCpos.map((item) => item.amount), 0);
  const columnCount = canManage ? 7 : 5;
  const openCpos = visibleCpos.filter((item) => item.status === "open");
  const closedCpos = visibleCpos.filter((item) => item.status === "closed");
  const depositedCount = visibleCpos.filter((item) => item.depositConfirmed).length;

  function toggleOwnerGroup(ownerId: string) {
    setCollapsedOwnerIds((current) => {
      const next = new Set(current);
      if (next.has(ownerId)) {
        next.delete(ownerId);
      } else {
        next.add(ownerId);
      }
      return next;
    });
  }

  const ownerGroups = (() => {
    const groups = new Map<string, ForfeitedCpoListItem[]>();

    for (const item of visibleCpos) {
      const key = item.productOwnerId ?? "unassigned";
      const items = groups.get(key) ?? [];
      items.push(item);
      groups.set(key, items);
    }

    return [...groups.entries()]
      .map(([ownerId, items]) => ({
        ownerId,
        name:
          ownerId === "unassigned"
            ? "Unassigned"
            : (ownerNames.get(ownerId) ?? "Unknown owner"),
        items: [...items].sort((a, b) =>
          a.status === b.status ? 0 : a.status === "open" ? -1 : 1,
        ),
        totalAmount: sumAmount(items),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  })();

  useEffect(() => {
    setSelectedIds(new Set());
  }, [ownerFilter, statusFilter, depositFilter, normalizedSearch]);

  const allSelected =
    visibleCpos.length > 0 && visibleCpos.every((item) => selectedIds.has(item.id));
  const someSelected = visibleCpos.some((item) => selectedIds.has(item.id));

  function toggleSelected(id: string, selected: boolean) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  function toggleAllSelected() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (visibleCpos.every((item) => next.has(item.id))) {
        visibleCpos.forEach((item) => next.delete(item.id));
      } else {
        visibleCpos.forEach((item) => next.add(item.id));
      }
      return next;
    });
  }

  const create = useMutation(
    trpc.forfeitedCpos.create.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Created CPO for ${variables.batchName}`);
        setFormDialog(null);
        void queryClient.invalidateQueries({
          queryKey: trpc.forfeitedCpos.list.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const update = useMutation(
    trpc.forfeitedCpos.update.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Updated CPO ${variables.batchName ?? ""}`.trim());
        setFormDialog(null);
        void queryClient.invalidateQueries({
          queryKey: trpc.forfeitedCpos.list.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const remove = useMutation(
    trpc.forfeitedCpos.delete.mutationOptions({
      onSuccess: () => {
        toast.success("Forfeited CPO deleted");
        setDeleteTarget(null);
        void queryClient.invalidateQueries({
          queryKey: trpc.forfeitedCpos.list.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const removeMany = useMutation(
    trpc.forfeitedCpos.deleteMany.mutationOptions({
      onSuccess: (result) => {
        toast.success(
          `Deleted ${result.deleted} ${result.deleted === 1 ? "CPO" : "CPOs"}`,
        );
        setSelectedIds(new Set());
        setIsBulkDeleteOpen(false);
        void queryClient.invalidateQueries({
          queryKey: trpc.forfeitedCpos.list.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const setDeposit = useMutation(
    trpc.forfeitedCpos.setDepositConfirmed.mutationOptions({
      onSuccess: (result) => {
        toast.success(
          result.confirmed
            ? `Deposit confirmed for ${result.updated} ${result.updated === 1 ? "CPO" : "CPOs"}`
            : `Deposit confirmation reverted for ${result.updated} ${result.updated === 1 ? "CPO" : "CPOs"}`,
        );
        setDepositTarget(null);
        setSelectedIds(new Set());
        void queryClient.invalidateQueries({
          queryKey: trpc.forfeitedCpos.list.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const isSaving = create.isPending || update.isPending;
  const selectedStatusLabel =
    statusFilter === ALL_STATUSES
      ? "All bid types"
      : BATCH_STATUS_LABELS[statusFilter as BatchStatus];
  const selectedOwnerLabel =
    ownerFilter === ALL_OWNERS
      ? "All product owners"
      : (ownerNames.get(ownerFilter) ?? "All product owners");
  const selectedDepositLabel = DEPOSIT_FILTER_LABELS[depositFilter];
  const hasActiveFilters =
    ownerFilter !== ALL_OWNERS ||
    statusFilter !== ALL_STATUSES ||
    depositFilter !== ALL_DEPOSITS ||
    normalizedSearch.length > 0;
  const filterSummary = [
    normalizedSearch ? `"${searchQuery.trim()}"` : null,
    ownerFilter === ALL_OWNERS ? null : selectedOwnerLabel,
    statusFilter === ALL_STATUSES ? null : selectedStatusLabel,
    depositFilter === ALL_DEPOSITS ? null : selectedDepositLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  function resetFilters() {
    setOwnerFilter(ALL_OWNERS);
    setStatusFilter(ALL_STATUSES);
    setDepositFilter(ALL_DEPOSITS);
    setSearchQuery("");
  }

  function handleSubmit(values: ForfeitedCpoFormValues) {
    if (!formDialog) {
      return;
    }

    if (formDialog.mode === "create") {
      create.mutate(values);
      return;
    }

    update.mutate({
      id: formDialog.cpo.id,
      productOwnerId: values.productOwnerId,
      batchName: values.batchName,
      lot: values.lot,
      issuerName: values.issuerName,
      status: values.status,
      amount: values.amount,
    });
  }

  function renderCpoRow(item: ForfeitedCpoListItem) {
    if (!canManage) {
      return (
        <TableRow key={item.id} className={depositRowClass(item.depositConfirmed)}>
          <TableCell>
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{item.batchName}</span>
              {item.depositConfirmed ? <DepositBadge /> : null}
            </span>
          </TableCell>
          <TableCell className="text-muted-foreground">{item.lot || "—"}</TableCell>
          <TableCell className="text-muted-foreground">{item.issuerName}</TableCell>
          <TableCell>
            <Badge variant={item.status === "open" ? "success" : "destructive"}>
              {BATCH_STATUS_LABELS[item.status]}
            </Badge>
          </TableCell>
          <TableCell className="text-right">
            <AmountValue amount={item.amount} max={maxAmount} />
          </TableCell>
        </TableRow>
      );
    }

    return (
      <TableRow
        key={item.id}
        className={depositRowClass(item.depositConfirmed, selectedIds.has(item.id))}
      >
        <TableCell className="w-10">
          <Checkbox
            aria-label={`Select ${item.batchName}`}
            checked={selectedIds.has(item.id)}
            onCheckedChange={(checked) =>
              toggleSelected(item.id, Boolean(checked))
            }
          />
        </TableCell>
        <TableCell>
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{item.batchName}</span>
            {item.depositConfirmed ? <DepositBadge /> : null}
          </span>
        </TableCell>
        <TableCell className="text-muted-foreground">{item.lot || "—"}</TableCell>
        <TableCell className="text-muted-foreground">{item.issuerName}</TableCell>
        <TableCell>
          <Badge variant={item.status === "open" ? "success" : "destructive"}>
            {BATCH_STATUS_LABELS[item.status]}
          </Badge>
        </TableCell>
        <TableCell className="text-right">
          <AmountValue amount={item.amount} plain />
        </TableCell>
        <TableCell>
          <div className="flex items-center justify-end gap-1">
            {canUpdate ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={
                  item.depositConfirmed
                    ? `Revert deposit for ${item.batchName}`
                    : `Confirm deposit for ${item.batchName}`
                }
                title={
                  item.depositConfirmed
                    ? "Revert deposit confirmation"
                    : "Confirm deposit"
                }
                className={
                  item.depositConfirmed
                    ? "text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-800"
                    : undefined
                }
                onClick={() =>
                  setDepositTarget({
                    ids: [item.id],
                    confirmed: !item.depositConfirmed,
                    batchName: item.batchName,
                  })
                }
              >
                {item.depositConfirmed ? (
                  <RotateCcw aria-hidden="true" className="size-3.5" />
                ) : (
                  <BadgeCheck aria-hidden="true" className="size-3.5" />
                )}
              </Button>
            ) : null}
            {canUpdate ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${item.batchName}`}
                onClick={() => setFormDialog({ mode: "edit", cpo: item })}
              >
                <Pencil aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${item.batchName}`}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setDeleteTarget(item)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}
            {!canUpdate && !canDelete ? (
              <span className="text-body-xxs text-muted-foreground">View only</span>
            ) : null}
          </div>
        </TableCell>
      </TableRow>
    );
  }

  if (!canRead) {
    return <p className="text-body-s text-muted-foreground">Read access required.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-title-xs font-semibold text-foreground">
            Forfeited CPO
          </h2>
          <p className="mt-0.5 text-body-s text-muted-foreground">
            Track forfeited CPOs grouped by product owner.
          </p>
        </div>

        {canManage ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 gap-2"
              disabled={selectedIds.size === 0}
              title={
                selectedIds.size === 0
                  ? "Select one or more CPOs to print a letter"
                  : "Print letter for selected CPOs"
              }
              onClick={() => setIsLetterOpen(true)}
            >
              <Printer aria-hidden="true" className="size-4" />
              <span>Print For letter</span>
              {selectedIds.size > 0 ? (
                <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                  {selectedIds.size}
                </span>
              ) : null}
            </Button>
            {canCreate ? (
              <Button
                type="button"
                className="h-9 gap-2"
                onClick={() => setFormDialog({ mode: "create" })}
              >
                <Plus aria-hidden="true" className="size-4" />
                New CPO
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Filter toolbar */}
      <div className="rounded-xl border border-border bg-card p-2.5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <label htmlFor={searchFilterId} className="sr-only">
              Search forfeited CPOs
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={searchFilterId}
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search batch, lot, issuer, or owner..."
              className="h-9 pl-8 pr-8"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_9.5rem] lg:flex lg:items-center">
            <div className="min-w-0 lg:w-60">
              <label htmlFor={ownerFilterId} className="sr-only">
                Product owner
              </label>
              <Select
                value={ownerFilter}
                onValueChange={(value) =>
                  setOwnerFilter(typeof value === "string" ? value : ALL_OWNERS)
                }
              >
                <SelectTrigger
                  id={ownerFilterId}
                  title={selectedOwnerLabel}
                  className="h-9 w-full whitespace-nowrap"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Building2
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    <span className="min-w-0 truncate">
                      <SelectValue>
                        {(value) =>
                          value === ALL_OWNERS || typeof value !== "string"
                            ? "All owners"
                            : (ownerNames.get(value) ?? "All owners")
                        }
                      </SelectValue>
                    </span>
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_OWNERS}>All product owners</SelectItem>
                  {owners.map((owner) => (
                    <SelectItem key={owner.id} value={owner.id}>
                      {owner.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="lg:w-36">
              <label htmlFor={statusFilterId} className="sr-only">
                Bid type
              </label>
              <Select
                value={statusFilter}
                onValueChange={(value) =>
                  setStatusFilter(typeof value === "string" ? value : ALL_STATUSES)
                }
              >
                <SelectTrigger id={statusFilterId} className="h-9 w-full">
                  <SelectValue>
                    {(value) =>
                      value === ALL_STATUSES || typeof value !== "string"
                        ? "All bid types"
                        : (BATCH_STATUS_LABELS[value as BatchStatus] ?? "All bid types")
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_STATUSES}>All bid types</SelectItem>
                  {BATCH_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {BATCH_STATUS_LABELS[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 1-click Deposit status segmented filter */}
          <div
            role="group"
            aria-label="Filter by deposit status"
            className="grid h-9 shrink-0 grid-cols-3 items-center gap-0.5 rounded-lg border border-border/70 bg-secondary/70 p-0.5 lg:flex"
          >
            {(
              [
                { value: ALL_DEPOSITS, label: "All" },
                { value: "not_deposited", label: "Not deposited" },
                { value: "deposited", label: "Deposited" },
              ] as const
            ).map((option) => {
              const isActive = depositFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setDepositFilter(option.value)}
                  className={
                    isActive
                      ? option.value === "not_deposited"
                        ? "inline-flex h-full items-center justify-center gap-1.5 rounded-md bg-background px-2.5 text-xs font-semibold whitespace-nowrap text-amber-800 shadow-xs ring-1 ring-amber-300/80 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                        : option.value === "deposited"
                          ? "inline-flex h-full items-center justify-center gap-1.5 rounded-md bg-background px-2.5 text-xs font-semibold whitespace-nowrap text-emerald-800 shadow-xs ring-1 ring-emerald-300/80 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                          : "inline-flex h-full items-center justify-center gap-1.5 rounded-md bg-background px-2.5 text-xs font-semibold whitespace-nowrap text-foreground shadow-xs ring-1 ring-border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      : "inline-flex h-full items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
                  }
                >
                  {option.value !== ALL_DEPOSITS ? (
                    <span
                      aria-hidden="true"
                      className={
                        option.value === "not_deposited"
                          ? "size-1.5 rounded-full bg-amber-500"
                          : "size-1.5 rounded-full bg-emerald-500"
                      }
                    />
                  ) : null}
                  {option.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 shrink-0 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={resetFilters}
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      {/* Contextual selection bar / active chips */}
      {canManage && selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/[0.04] px-3.5 py-2">
          <span className="text-body-xs font-semibold text-foreground">
            {selectedIds.size} {selectedIds.size === 1 ? "CPO" : "CPOs"} selected
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {canUpdate ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1.5 border-emerald-300 bg-background text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900"
                disabled={selectedIds.size === 0 || setDeposit.isPending}
                onClick={() =>
                  setDepositTarget({
                    ids: [...selectedIds],
                    confirmed: !visibleCpos
                      .filter((item) => selectedIds.has(item.id))
                      .every((item) => item.depositConfirmed),
                  })
                }
              >
                <BadgeCheck aria-hidden="true" className="size-3.5" />
                Deposit Confirmed
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-7 gap-1.5"
                onClick={() => setIsBulkDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Delete selected
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7"
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <p className="text-body-xs font-medium text-muted-foreground tabular-nums">
              {listQuery.isPending
                ? "Loading CPOs..."
                : normalizedSearch && cpos.length !== visibleCpos.length
                  ? `Showing ${visibleCpos.length} of ${cpos.length} CPOs`
                  : `${visibleCpos.length} ${visibleCpos.length === 1 ? "CPO" : "CPOs"}`}
            </p>
            {ownerFilter !== ALL_OWNERS ? (
              <button
                type="button"
                onClick={() => setOwnerFilter(ALL_OWNERS)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/70 px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
              >
                <span className="max-w-48 truncate">{selectedOwnerLabel}</span>
                <X aria-hidden="true" className="size-3 text-muted-foreground" />
              </button>
            ) : null}
            {statusFilter !== ALL_STATUSES ? (
              <button
                type="button"
                onClick={() => setStatusFilter(ALL_STATUSES)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/70 px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
              >
                <span>{selectedStatusLabel}</span>
                <X aria-hidden="true" className="size-3 text-muted-foreground" />
              </button>
            ) : null}
            {depositFilter !== ALL_DEPOSITS ? (
              <button
                type="button"
                onClick={() => setDepositFilter(ALL_DEPOSITS)}
                className={
                  depositFilter === "not_deposited"
                    ? "inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 transition-colors hover:bg-amber-100"
                    : "inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 transition-colors hover:bg-emerald-100"
                }
              >
                <span>{selectedDepositLabel}</span>
                <X aria-hidden="true" className="size-3 opacity-70" />
              </button>
            ) : null}
          </div>

          <span className="inline-flex items-center gap-1.5 text-body-xxs text-muted-foreground">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-sm bg-emerald-100 ring-1 ring-emerald-300"
            />
            Deposited
            {depositedCount > 0 ? ` (${depositedCount})` : ""}
          </span>
        </div>
      )}

      {listQuery.isPending ? (
        <TableSkeleton />
      ) : listQuery.isError ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border px-6 py-12 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle aria-hidden="true" className="size-5" />
          </span>
          <p className="mt-3 text-body-m font-semibold text-foreground">
            Unable to load forfeited CPOs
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
      ) : visibleCpos.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {filterSummary ? "No matching CPOs" : "No forfeited CPOs yet"}
            </EmptyTitle>
            <EmptyDescription>
              {filterSummary
                ? `There are no forfeited CPOs matching ${filterSummary}.`
                : "Create a forfeited CPO to start tracking CPO amounts by product owner."}
            </EmptyDescription>
          </EmptyHeader>
          {/* 1-click Deposit status segmented filter */}
          <div
            role="group"
            aria-label="Filter by deposit status"
            className="grid h-9 shrink-0 grid-cols-3 items-center gap-0.5 rounded-lg border border-border/70 bg-secondary/70 p-0.5 lg:flex"
          >
            {(
              [
                { value: ALL_DEPOSITS, label: "All" },
                { value: "not_deposited", label: "Not deposited" },
                { value: "deposited", label: "Deposited" },
              ] as const
            ).map((option) => {
              const isActive = depositFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setDepositFilter(option.value)}
                  className={
                    isActive
                      ? option.value === "not_deposited"
                        ? "inline-flex h-full items-center justify-center gap-1.5 rounded-md bg-background px-2.5 text-xs font-semibold whitespace-nowrap text-amber-800 shadow-xs ring-1 ring-amber-300/80 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                        : option.value === "deposited"
                          ? "inline-flex h-full items-center justify-center gap-1.5 rounded-md bg-background px-2.5 text-xs font-semibold whitespace-nowrap text-emerald-800 shadow-xs ring-1 ring-emerald-300/80 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                          : "inline-flex h-full items-center justify-center gap-1.5 rounded-md bg-background px-2.5 text-xs font-semibold whitespace-nowrap text-foreground shadow-xs ring-1 ring-border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      : "inline-flex h-full items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
                  }
                >
                  {option.value !== ALL_DEPOSITS ? (
                    <span
                      aria-hidden="true"
                      className={
                        option.value === "not_deposited"
                          ? "size-1.5 rounded-full bg-amber-500"
                          : "size-1.5 rounded-full bg-emerald-500"
                      }
                    />
                  ) : null}
                  {option.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters ? (
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                className="h-9 gap-2"
                onClick={resetFilters}
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                Reset filters
              </Button>
            </EmptyContent>
          ) : canManage && canCreate ? (
            <EmptyContent>
              <Button
                type="button"
                className="h-9 gap-2"
                onClick={() => setFormDialog({ mode: "create" })}
              >
                <Plus aria-hidden="true" className="size-4" />
                New CPO
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-secondary/30 [&_th]:h-10 [&_th]:text-body-xxs [&_th]:font-semibold [&_th]:tracking-wide [&_th]:uppercase">
                <TableRow className="hover:bg-transparent">
                  {canManage ? (
                    <TableHead className="w-10">
                      <Checkbox
                        aria-label="Select all CPOs"
                        checked={allSelected}
                        indeterminate={someSelected && !allSelected}
                        onCheckedChange={() => toggleAllSelected()}
                      />
                    </TableHead>
                  ) : null}
                  <TableHead>Batch name</TableHead>
                  <TableHead>Lot</TableHead>
                  <TableHead>CPO issuer</TableHead>
                  <TableHead>Bid type</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  {canManage ? (
                    <TableHead className="w-32 text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {ownerGroups.map((group) => {
                  const isCollapsed = collapsedOwnerIds.has(group.ownerId);

                  return (
                    <Fragment key={group.ownerId}>
                      <TableRow className="bg-secondary/25 hover:bg-secondary/35">
                        <TableCell colSpan={columnCount} className="p-0">
                          <button
                            type="button"
                            aria-expanded={!isCollapsed}
                            onClick={() => toggleOwnerGroup(group.ownerId)}
                            className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
                          >
                            <ChevronDown
                              aria-hidden="true"
                              className={
                                isCollapsed
                                  ? "size-4 shrink-0 -rotate-90 text-muted-foreground transition-transform"
                                  : "size-4 shrink-0 text-muted-foreground transition-transform"
                              }
                            />
                            <Building2
                              aria-hidden="true"
                              className="size-4 shrink-0 text-primary"
                            />
                            <span className="truncate text-body-s font-semibold text-foreground">
                              {group.name}
                            </span>
                            <span className="text-body-xxs text-muted-foreground">
                              {group.items.length}{" "}
                              {group.items.length === 1 ? "CPO" : "CPOs"}
                            </span>
                            <span className="ml-auto inline-flex items-center gap-1.5 text-body-xs font-medium tabular-nums text-foreground">
                              <FintrackIcon className="size-3.5" />
                              {amountFormatter.format(group.totalAmount)}
                            </span>
                          </button>
                        </TableCell>
                      </TableRow>
                      {isCollapsed ? null : group.items.map(renderCpoRow)}
                    </Fragment>
                  );
                })}

                {!canManage && openCpos.length > 0 ? (
                  <TotalsRow
                    label="Open subtotal"
                    totalAmount={sumAmount(openCpos)}
                    count={openCpos.length}
                    status="open"
                  />
                ) : null}
                {!canManage && closedCpos.length > 0 ? (
                  <TotalsRow
                    label="Closed subtotal"
                    totalAmount={sumAmount(closedCpos)}
                    count={closedCpos.length}
                    status="closed"
                  />
                ) : null}
                {!canManage && statusFilter === ALL_STATUSES && visibleCpos.length > 0 ? (
                  <TotalsRow
                    label="Grand total"
                    totalAmount={sumAmount(visibleCpos)}
                    count={visibleCpos.length}
                    emphasis
                  />
                ) : null}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {formDialog ? (
        <FormDialog
          mode={formDialog.mode}
          cpo={formDialog.mode === "edit" ? formDialog.cpo : undefined}
          owners={owners}
          defaultOwnerId={ownerFilter === ALL_OWNERS ? "" : ownerFilter}
          isSaving={isSaving}
          onClose={() => setFormDialog(null)}
          onSubmit={handleSubmit}
        />
      ) : null}

      {deleteTarget ? (
        <DeleteCpoDialog
          cpo={deleteTarget}
          isDeleting={remove.isPending}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => remove.mutate({ id: deleteTarget.id })}
        />
      ) : null}

      {isBulkDeleteOpen ? (
        <DeleteBatchesDialog
          count={selectedIds.size}
          isDeleting={removeMany.isPending}
          onCancel={() => setIsBulkDeleteOpen(false)}
          onConfirm={() => removeMany.mutate({ ids: [...selectedIds] })}
        />
      ) : null}

      {depositTarget ? (
        <DepositConfirmationDialog
          count={depositTarget.ids.length}
          batchName={depositTarget.batchName}
          confirmed={depositTarget.confirmed}
          isSaving={setDeposit.isPending}
          onCancel={() => setDepositTarget(null)}
          onConfirm={() =>
            setDeposit.mutate({
              ids: depositTarget.ids,
              confirmed: depositTarget.confirmed,
            })
          }
        />
      ) : null}

      {isLetterOpen ? (
        <CpoLetterPrintDialog
          cpos={visibleCpos.filter((item) => selectedIds.has(item.id))}
          owners={owners}
          canSaveFormat={canUpdate}
          canRegisterLms={canCreate}
          onClose={() => setIsLetterOpen(false)}
        />
      ) : null}
    </div>
  );
}
