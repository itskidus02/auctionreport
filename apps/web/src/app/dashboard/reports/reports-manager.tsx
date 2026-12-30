"use client";

import {
  BATCH_STATUSES,
  BATCH_STATUS_LABELS,
  LOT_BREAKDOWN_ERROR,
  VAT_RATE,
  type BatchListItem,
  type BatchStatus,
} from "@auctionreport/api/batches";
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
import { Switch } from "@auctionreport/ui/components/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@auctionreport/ui/components/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@auctionreport/ui/components/table";
import { cn } from "@auctionreport/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Info,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Fragment, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { useTRPC } from "@/utils/trpc";

import { FintrackIcon } from "@/components/fintrack-icon";
import { BidDocumentManager } from "./bid-document-manager";
import { ForfeitedCpoManager } from "./forfeited-cpo-manager";
import { CsvImportDialog } from "./csv-import-dialog";
import { DeleteBatchesDialog } from "./delete-batches-dialog";
import { VisualizedData } from "./visualized-data";

const ALL_OWNERS = "all";
const ALL_STATUSES = "all";

type BatchFormValues = {
  productOwnerId: string;
  name: string;
  status: BatchStatus;
  totalLots: number;
  approvedLots: number;
  rejectedLots: number;
  lotsWithoutBidder: number;
  totalRevenue: number;
};

type BatchFormState = {
  productOwnerId: string;
  name: string;
  status: BatchStatus;
  totalLots: string;
  approvedLots: string;
  rejectedLots: string;
  lotsWithoutBidder: string;
  totalRevenue: string;
};

const amountFormatter = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function addVat(amount: number) {
  return amount * (1 + VAT_RATE);
}

function ownerName(owners: ProductOwnerListItem[], id: string) {
  return owners.find((owner) => owner.id === id)?.name ?? "Unknown owner";
}

function parseCount(value: string, label: string, errors: string[]) {
  const parsed = Number(value);

  if (!value.trim() || !Number.isInteger(parsed) || parsed < 0) {
    errors.push(`${label} must be a whole number of 0 or more.`);
  }

  return parsed;
}

function parseRevenue(value: string, errors: string[]) {
  const parsed = Number(value);

  if (!value.trim() || !Number.isFinite(parsed) || parsed < 0) {
    errors.push("Revenue must be 0 or more.");
  }

  return parsed;
}

function LotBreakdownIndicator({
  total,
  approved,
  rejected,
  noBidder,
}: {
  total: string;
  approved: string;
  rejected: string;
  noBidder: string;
}) {
  const parse = (value: string) => {
    if (!value.trim()) {
      return null;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const totalValue = parse(total);
  const parts = [parse(approved), parse(rejected), parse(noBidder)];
  const allFilled = parts.every((value) => value !== null);
  const sum = parts.reduce<number>((acc, value) => acc + (value ?? 0), 0);

  let tone: "neutral" | "success" | "error" = "neutral";
  let message =
    "Enter total lots and the breakdown to check that approved, rejected, and no bidder add up.";

  if (totalValue !== null) {
    if (sum > totalValue) {
      tone = "error";
      message = `Doesn't add up: approved + rejected + no bidder = ${sum}, which exceeds Total lots (${totalValue}) by ${sum - totalValue}.`;
    } else if (allFilled && sum < totalValue) {
      tone = "error";
      message = `Doesn't add up: approved + rejected + no bidder = ${sum}, leaving ${totalValue - sum} of ${totalValue} lots unaccounted for.`;
    } else if (allFilled) {
      tone = "success";
      message = `Adds up: ${sum} lots accounted for across approved, rejected, and no bidder.`;
    } else {
      message = `Enter a value for every lot field (use 0 where none) so the breakdown reaches ${totalValue} total lots.`;
    }
  }

  const Icon =
    tone === "success" ? CheckCircle2 : tone === "error" ? AlertTriangle : Info;

  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-body-xs",
        tone === "success" &&
          "border-emerald-600/20 bg-emerald-500/10 text-emerald-700",
        tone === "error" &&
          "border-destructive/20 bg-destructive/10 text-destructive",
        tone === "neutral" &&
          "border-border bg-secondary/40 text-muted-foreground",
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function RevenueValue({
  amount,
  withVat = false,
  max,
  plain = false,
}: {
  amount: number;
  withVat?: boolean;
  max?: number;
  plain?: boolean;
}) {
  const displayed = withVat ? addVat(amount) : amount;
  const title = withVat ? `Includes ${Math.round(VAT_RATE * 100)}% VAT` : undefined;

  if (plain) {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1.5 tabular-nums text-foreground"
      >
        <FintrackIcon className="size-3.5" />
        {amountFormatter.format(displayed)}
      </span>
    );
  }

  const percent = max && max > 0 ? Math.min(100, (amount / max) * 100) : 0;

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span
        title={title}
        className={
          displayed <= 0
            ? "inline-flex items-center gap-1.5 text-muted-foreground"
            : "inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-body-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 ring-inset"
        }
      >
        <FintrackIcon className="size-3.5" />
        {amountFormatter.format(displayed)}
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

type BatchTotals = {
  totalLots: number;
  approvedLots: number;
  rejectedLots: number;
  lotsWithoutBidder: number;
  totalRevenue: number;
};

function sumBatches(batches: BatchListItem[]): BatchTotals {
  return batches.reduce<BatchTotals>(
    (totals, batch) => ({
      totalLots: totals.totalLots + batch.totalLots,
      approvedLots: totals.approvedLots + batch.approvedLots,
      rejectedLots: totals.rejectedLots + batch.rejectedLots,
      lotsWithoutBidder: totals.lotsWithoutBidder + batch.lotsWithoutBidder,
      totalRevenue: totals.totalRevenue + batch.totalRevenue,
    }),
    {
      totalLots: 0,
      approvedLots: 0,
      rejectedLots: 0,
      lotsWithoutBidder: 0,
      totalRevenue: 0,
    },
  );
}

function BatchTotalsRow({
  label,
  totals,
  count,
  status,
  vatAmount = 0,
  selectable = false,
  emphasis = false,
}: {
  label: string;
  totals: BatchTotals;
  count: number;
  status?: BatchStatus;
  vatAmount?: number;
  selectable?: boolean;
  emphasis?: boolean;
}) {
  const numberClass = emphasis
    ? "text-right font-semibold tabular-nums text-foreground"
    : "text-right font-medium tabular-nums";
  const revenue = totals.totalRevenue + vatAmount;

  return (
    <TableRow
      className={cn(
        emphasis
          ? "border-t-2 border-primary/25 bg-primary/[0.07] hover:bg-primary/[0.07]"
          : "border-t border-border bg-secondary/50 hover:bg-secondary/50",
      )}
    >
      {selectable ? <TableCell /> : null}
      <TableCell className="whitespace-nowrap">
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "size-2 shrink-0 rounded-full",
              status === "open"
                ? "bg-emerald-500"
                : status === "closed"
                  ? "bg-destructive"
                  : "bg-primary",
            )}
          />
          <span
            className={cn(
              "text-body-s",
              emphasis ? "font-semibold text-foreground" : "font-medium text-foreground",
            )}
          >
            {label}
          </span>
          <span className="text-body-xxs font-normal text-muted-foreground">
            {count} {count === 1 ? "batch" : "batches"}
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
      <TableCell className={numberClass}>{totals.totalLots}</TableCell>
      <TableCell className={numberClass}>{totals.approvedLots}</TableCell>
      <TableCell className={numberClass}>{totals.rejectedLots}</TableCell>
      <TableCell className={numberClass}>{totals.lotsWithoutBidder}</TableCell>
      <TableCell
        className={cn(
          numberClass,
          emphasis && "text-primary",
        )}
      >
        <span
          className="inline-flex items-center gap-1.5"
          title={vatAmount > 0 ? `Includes ${Math.round(VAT_RATE * 100)}% VAT` : undefined}
        >
          <FintrackIcon className="size-3.5" />
          {amountFormatter.format(revenue)}
        </span>
      </TableCell>
      <TableCell />
    </TableRow>
  );
}

function BatchRow({
  batch,
  canUpdate,
  canDelete,
  withVat,
  maxRevenue,
  selectable,
  selected,
  showActions,
  showOwner,
  ownerName,
  plainRevenue,
  onSelectedChange,
  onEdit,
  onDelete,
}: {
  batch: BatchListItem;
  canUpdate: boolean;
  canDelete: boolean;
  withVat: boolean;
  maxRevenue: number;
  selectable: boolean;
  selected: boolean;
  showActions: boolean;
  showOwner: boolean;
  ownerName: string;
  plainRevenue: boolean;
  onSelectedChange: (selected: boolean) => void;
  onEdit: (batch: BatchListItem) => void;
  onDelete: (batch: BatchListItem) => void;
}) {
  return (
    <TableRow
      className={selected ? "bg-primary/[0.04] hover:bg-primary/[0.06]" : undefined}
    >
      {selectable ? (
        <TableCell className="w-10">
          <Checkbox
            aria-label={`Select ${batch.name}`}
            checked={selected}
            onCheckedChange={(checked) => onSelectedChange(Boolean(checked))}
          />
        </TableCell>
      ) : null}
      <TableCell className="font-medium">{batch.name}</TableCell>
      <TableCell>
        <Badge variant={batch.status === "open" ? "success" : "destructive"}>
          {BATCH_STATUS_LABELS[batch.status]}
        </Badge>
      </TableCell>
      {showOwner ? (
        <TableCell className="text-muted-foreground">{ownerName}</TableCell>
      ) : null}
      <TableCell className="text-right">{batch.totalLots}</TableCell>
      <TableCell className="text-right">{batch.approvedLots}</TableCell>
      <TableCell className="text-right">{batch.rejectedLots}</TableCell>
      <TableCell className="text-right">{batch.lotsWithoutBidder}</TableCell>
      <TableCell className="text-right">
        <RevenueValue
          amount={batch.totalRevenue}
          withVat={withVat}
          max={plainRevenue ? undefined : maxRevenue}
          plain={plainRevenue}
        />
      </TableCell>
      {showActions ? (
        <TableCell>
          <div className="flex items-center justify-end gap-1">
            {canUpdate ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${batch.name}`}
                onClick={() => onEdit(batch)}
              >
                <Pencil aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete ${batch.name}`}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onDelete(batch)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}
            {!canUpdate && !canDelete ? (
              <span className="text-body-xxs text-muted-foreground">View only</span>
            ) : null}
          </div>
        </TableCell>
      ) : null}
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

function BatchFormDialog({
  mode,
  batch,
  owners,
  defaultOwnerId,
  isSaving,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  batch?: BatchListItem;
  owners: ProductOwnerListItem[];
  defaultOwnerId: string;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: BatchFormValues) => void;
}) {
  const isEdit = mode === "edit";
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [draft, setDraft] = useState<BatchFormValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<BatchFormState>({
    productOwnerId: batch?.productOwnerId ?? defaultOwnerId,
    name: batch?.name ?? "",
    status: batch?.status ?? "open",
    totalLots: batch ? String(batch.totalLots) : "",
    approvedLots: batch ? String(batch.approvedLots) : "",
    rejectedLots: batch ? String(batch.rejectedLots) : "",
    lotsWithoutBidder: batch ? String(batch.lotsWithoutBidder) : "",
    totalRevenue: batch ? String(batch.totalRevenue) : "",
  });

  const ownerFieldId = useId();
  const nameFieldId = useId();
  const statusFieldId = useId();
  const totalLotsId = useId();
  const approvedLotsId = useId();
  const rejectedLotsId = useId();
  const noBidderId = useId();
  const revenueId = useId();
  const errorId = useId();

  const ownerNames = new Map(owners.map((owner) => [owner.id, owner.name]));

  function update<K extends keyof BatchFormState>(key: K, value: BatchFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  function handleReview() {
    const errors: string[] = [];
    const name = form.name.trim();

    if (!form.productOwnerId) {
      errors.push("Choose a product owner.");
    }

    if (!name) {
      errors.push("Enter a batch name.");
    }

    const totalLots = parseCount(form.totalLots, "Total lots", errors);
    const approvedLots = parseCount(form.approvedLots, "Approved lots", errors);
    const rejectedLots = parseCount(form.rejectedLots, "Rejected lots", errors);
    const lotsWithoutBidder = parseCount(form.lotsWithoutBidder, "Lots without bidder", errors);
    const totalRevenue = parseRevenue(form.totalRevenue, errors);

    if (errors.length === 0) {
      const accounted = approvedLots + rejectedLots + lotsWithoutBidder;

      if (accounted !== totalLots) {
        errors.push(
          `${LOT_BREAKDOWN_ERROR} (${accounted} accounted for, ${totalLots} total)`,
        );
      }
    }

    if (errors.length > 0) {
      setError(errors[0] ?? "Check the form.");
      return;
    }

    setDraft({
      productOwnerId: form.productOwnerId,
      name,
      status: form.status,
      totalLots,
      approvedLots,
      rejectedLots,
      lotsWithoutBidder,
      totalRevenue,
    });
    setStep("confirm");
  }

  const canSubmit = !isSaving && (isEdit || form.productOwnerId.length > 0);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSaving) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>
          {step === "confirm"
            ? isEdit
              ? "Confirm changes"
              : "Confirm new batch"
            : isEdit
              ? "Edit batch"
              : "New batch"}
        </DialogTitle>
        <DialogDescription>
          {step === "confirm"
            ? "Review the details below. Nothing is saved until you confirm."
            : isEdit
              ? "Update the batch metrics. You will review the changes before they are saved."
              : "Add a batch for a product owner. You will review the details before they are saved."}
        </DialogDescription>

        {step === "form" ? (
          <form
            className="mt-4 grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              handleReview();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={ownerFieldId}>Product owner</Label>
                <Combobox
                  items={owners.map((owner) => owner.id)}
                  value={form.productOwnerId || null}
                  onValueChange={(value) => update("productOwnerId", value ?? "")}
                  itemToStringLabel={(id) => ownerNames.get(id) ?? id}
                  disabled={isEdit || isSaving || owners.length === 0}
                >
                  <ComboboxInputGroup>
                    <ComboboxInput
                      id={ownerFieldId}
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
                    Add a Product Owner before creating batches.
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor={nameFieldId}>Batch name</Label>
                <Input
                  id={nameFieldId}
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="e.g. March auction"
                  maxLength={120}
                  disabled={isSaving}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={statusFieldId}>Bid type</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => {
                    if (value === "open" || value === "closed") {
                      update("status", value);
                    }
                  }}
                  disabled={isSaving}
                >
                  <SelectTrigger id={statusFieldId} className="w-full">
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
                <Label htmlFor={totalLotsId}>Total lots</Label>
                <Input
                  id={totalLotsId}
                  type="number"
                  min={0}
                  step={1}
                  value={form.totalLots}
                  onChange={(event) => update("totalLots", event.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={approvedLotsId}>Approved lots</Label>
                <Input
                  id={approvedLotsId}
                  type="number"
                  min={0}
                  step={1}
                  value={form.approvedLots}
                  onChange={(event) => update("approvedLots", event.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={rejectedLotsId}>Rejected lots</Label>
                <Input
                  id={rejectedLotsId}
                  type="number"
                  min={0}
                  step={1}
                  value={form.rejectedLots}
                  onChange={(event) => update("rejectedLots", event.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={noBidderId}>Lots without bidder</Label>
                <Input
                  id={noBidderId}
                  type="number"
                  min={0}
                  step={1}
                  value={form.lotsWithoutBidder}
                  onChange={(event) => update("lotsWithoutBidder", event.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor={revenueId}>Total revenue</Label>
                <Input
                  id={revenueId}
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.totalRevenue}
                  onChange={(event) => update("totalRevenue", event.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>

            <LotBreakdownIndicator
              total={form.totalLots}
              approved={form.approvedLots}
              rejected={form.rejectedLots}
              noBidder={form.lotsWithoutBidder}
            />

            {error ? (
              <p
                id={errorId}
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
              <Button type="submit" className="gap-2" disabled={!canSubmit}>
                Review
                <Check aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </form>
        ) : draft ? (
          <div className="mt-4">
            <dl className="rounded-xl border border-border bg-secondary/40 px-4 py-2">
              <SummaryRow label="Product owner" value={ownerName(owners, draft.productOwnerId)} />
              <SummaryRow label="Batch" value={draft.name} />
              <SummaryRow label="Bid type" value={BATCH_STATUS_LABELS[draft.status]} />
              <SummaryRow label="Total lots" value={draft.totalLots} />
              <SummaryRow label="Approved lots" value={draft.approvedLots} />
              <SummaryRow label="Rejected lots" value={draft.rejectedLots} />
              <SummaryRow label="Lots without bidder" value={draft.lotsWithoutBidder} />
              <SummaryRow
                label="Total revenue"
                value={
                  <span className="inline-flex items-center gap-1.5">
                    <FintrackIcon className="size-3.5" />
                    {amountFormatter.format(draft.totalRevenue)}
                  </span>
                }
              />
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

function DeleteBatchDialog({
  batch,
  owner,
  isDeleting,
  onCancel,
  onConfirm,
}: {
  batch: BatchListItem;
  owner: string;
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
        <DialogTitle>Delete batch</DialogTitle>
        <DialogDescription>
          This permanently deletes{" "}
          <span className="font-semibold text-foreground">{batch.name}</span> for {owner}. This
          cannot be undone.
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
            {isDeleting ? "Deleting..." : "Delete batch"}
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

export function ReportsManager({
  canCreate,
  canRead,
  canUpdate,
  canDelete,
  mode = "view",
  showVisualized = true,
}: {
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  /** "view" is display + filtering only; "manage" adds create/import/edit/delete. */
  mode?: "view" | "manage";
  showVisualized?: boolean;
}) {
  const canManage = mode === "manage";
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [ownerFilter, setOwnerFilter] = useState<string>(ALL_OWNERS);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_STATUSES);
  const [formDialog, setFormDialog] = useState<
    { mode: "create" } | { mode: "edit"; batch: BatchListItem } | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<BatchListItem | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [showVat, setShowVat] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [collapsedOwnerIds, setCollapsedOwnerIds] = useState<Set<string>>(new Set());

  const ownerFilterId = useId();
  const statusFilterId = useId();
  const vatToggleId = useId();

  const ownersQuery = useQuery({
    ...trpc.productOwners.list.queryOptions(),
    enabled: canRead,
  });
  const listInput =
    ownerFilter === ALL_OWNERS && statusFilter === ALL_STATUSES
      ? undefined
      : {
          ...(ownerFilter === ALL_OWNERS ? {} : { productOwnerId: ownerFilter }),
          ...(statusFilter === ALL_STATUSES ? {} : { status: statusFilter as BatchStatus }),
        };
  const batchesQuery = useQuery({
    ...trpc.batches.list.queryOptions(listInput),
    enabled: canRead,
  });

  const owners = ownersQuery.data ?? [];
  const batches = batchesQuery.data ?? [];
  const maxBatchRevenue = Math.max(
    ...batches.map((batch) => batch.totalRevenue),
    0,
  );
  const openRevenue = batches
    .filter((batch) => batch.status === "open")
    .reduce((sum, batch) => sum + batch.totalRevenue, 0);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [ownerFilter, statusFilter]);

  const allSelected =
    batches.length > 0 && batches.every((batch) => selectedIds.has(batch.id));
  const someSelected = batches.some((batch) => selectedIds.has(batch.id));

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

      if (batches.every((batch) => next.has(batch.id))) {
        batches.forEach((batch) => next.delete(batch.id));
      } else {
        batches.forEach((batch) => next.add(batch.id));
      }

      return next;
    });
  }

  const ownerNames = useMemo(
    () => new Map(owners.map((owner) => [owner.id, owner.name])),
    [owners],
  );

  function batchOwnerName(batch: BatchListItem) {
    return ownerNames.get(batch.productOwnerId) ?? "Unknown owner";
  }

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

  const ownerGroups = useMemo(() => {
    const groups = new Map<string, BatchListItem[]>();

    for (const batch of batches) {
      const items = groups.get(batch.productOwnerId) ?? [];
      items.push(batch);
      groups.set(batch.productOwnerId, items);
    }

    return [...groups.entries()]
      .map(([ownerId, items]) => ({
        ownerId,
        name: ownerNames.get(ownerId) ?? "Unknown owner",
        items: [...items].sort((a, b) =>
          a.status === b.status ? 0 : a.status === "open" ? -1 : 1,
        ),
        totals: sumBatches(items),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [batches, ownerNames]);

  const disposalColumnCount = canManage ? (canDelete ? 9 : 8) : 7;
  const openBatches = batches.filter((batch) => batch.status === "open");
  const closedBatches = batches.filter((batch) => batch.status === "closed");

  function renderBatchRow(batch: BatchListItem) {
    return (
      <BatchRow
        key={batch.id}
        batch={batch}
        canUpdate={canManage && canUpdate}
        canDelete={canManage && canDelete}
        showActions={canManage}
        showOwner={false}
        ownerName=""
        plainRevenue={canManage}
        withVat={showVat && batch.status === "open"}
        maxRevenue={maxBatchRevenue}
        selectable={canManage && canDelete}
        selected={selectedIds.has(batch.id)}
        onSelectedChange={(selected) => toggleSelected(batch.id, selected)}
        onEdit={(target) => setFormDialog({ mode: "edit", batch: target })}
        onDelete={(target) => setDeleteTarget(target)}
      />
    );
  }

  const create = useMutation(
    trpc.batches.create.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Created ${variables.name}`);
        setFormDialog(null);
        void queryClient.invalidateQueries({ queryKey: trpc.batches.list.pathKey() });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const update = useMutation(
    trpc.batches.update.mutationOptions({
      onSuccess: (_result, variables) => {
        toast.success(`Updated ${variables.name ?? "batch"}`);
        setFormDialog(null);
        void queryClient.invalidateQueries({ queryKey: trpc.batches.list.pathKey() });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const remove = useMutation(
    trpc.batches.delete.mutationOptions({
      onSuccess: () => {
        toast.success("Batch deleted");
        setDeleteTarget(null);
        void queryClient.invalidateQueries({ queryKey: trpc.batches.list.pathKey() });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const removeMany = useMutation(
    trpc.batches.deleteMany.mutationOptions({
      onSuccess: (result) => {
        toast.success(
          `Deleted ${result.deleted} ${result.deleted === 1 ? "batch" : "batches"}`,
        );
        setSelectedIds(new Set());
        setIsBulkDeleteOpen(false);
        void queryClient.invalidateQueries({ queryKey: trpc.batches.list.pathKey() });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const importMany = useMutation(
    trpc.batches.importMany.mutationOptions({
      onSuccess: (result) => {
        toast.success(
          `Imported ${result.created} ${result.created === 1 ? "batch" : "batches"}`,
        );
        setIsImportOpen(false);
        void queryClient.invalidateQueries({ queryKey: trpc.batches.list.pathKey() });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const isSaving = create.isPending || update.isPending;

  function handleSubmit(values: BatchFormValues) {
    if (!formDialog) {
      return;
    }

    if (formDialog.mode === "create") {
      create.mutate(values);
      return;
    }

    update.mutate({
      id: formDialog.batch.id,
      name: values.name,
      status: values.status,
      totalLots: values.totalLots,
      approvedLots: values.approvedLots,
      rejectedLots: values.rejectedLots,
      lotsWithoutBidder: values.lotsWithoutBidder,
      totalRevenue: values.totalRevenue,
    });
  }

  if (!canRead) {
    return <p className="text-body-s text-muted-foreground">Read access required.</p>;
  }

  const selectedOwnerLabel =
    ownerFilter === ALL_OWNERS
      ? "All product owners"
      : (ownerNames.get(ownerFilter) ?? "All product owners");
  const selectedStatusLabel =
    statusFilter === ALL_STATUSES
      ? "All bid types"
      : BATCH_STATUS_LABELS[statusFilter as BatchStatus];
  const filterSummary = [
    ownerFilter === ALL_OWNERS ? null : selectedOwnerLabel,
    statusFilter === ALL_STATUSES ? null : selectedStatusLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Tabs defaultValue="disposal">
      <TabsList>
        <TabsTrigger value="disposal">
          {canManage ? "Disposal batches" : "Disposal revenue"}
        </TabsTrigger>
        <TabsTrigger value="bidDocument">
          {canManage ? "Bid document batches" : "Bid document revenue"}
        </TabsTrigger>
        <TabsTrigger value="forfeitedCpo">Forfeited CPO</TabsTrigger>
        {showVisualized ? (
          <TabsTrigger value="visualized">Visualized data</TabsTrigger>
        ) : null}
      </TabsList>

      <TabsContent value="disposal" className="mt-4 space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-title-xs font-semibold text-foreground">Batches</h2>
          <p className="mt-1 text-body-s text-muted-foreground">
            Auction batches grouped by product owner.
          </p>
        </div>

        <div className="grid w-full gap-2 sm:flex sm:flex-wrap sm:items-end lg:w-auto">
          <div className="w-full sm:w-80">
            <Label htmlFor={ownerFilterId} className="mb-1.5">
              Product owner
            </Label>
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
                <SelectValue>
                  {(value) =>
                    value === ALL_OWNERS || typeof value !== "string"
                      ? "All product owners"
                      : (ownerNames.get(value) ?? "All product owners")
                  }
                </SelectValue>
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

          <div className="w-full sm:w-40">
            <Label htmlFor={statusFilterId} className="mb-1.5">
              Bid type
            </Label>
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

          {canManage && canCreate ? (
            <div className="flex w-full gap-2 sm:w-auto">
              <Button
                type="button"
                variant="outline"
                className="h-9 flex-1 gap-2 sm:flex-none"
                onClick={() => setIsImportOpen(true)}
              >
                <Upload aria-hidden="true" className="size-4" />
                Import CSV
              </Button>
              <Button
                type="button"
                className="h-9 flex-1 gap-2 sm:flex-none"
                onClick={() => setFormDialog({ mode: "create" })}
              >
                <Plus aria-hidden="true" className="size-4" />
                New batch
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Building2 aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span className="break-words text-body-s font-semibold text-foreground">
            {selectedOwnerLabel}
          </span>
          {statusFilter !== ALL_STATUSES ? (
            <Badge variant={statusFilter === "open" ? "success" : "destructive"}>
              {selectedStatusLabel}
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canManage && canDelete && selectedIds.size > 0 ? (
            <div className="flex items-center gap-1.5">
              <span className="text-body-xs text-muted-foreground">
                {selectedIds.size} selected
              </span>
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
          ) : null}
          <p className="text-body-xs text-muted-foreground">
            {batchesQuery.isPending
              ? "Loading batches..."
              : `${batches.length} ${batches.length === 1 ? "batch" : "batches"}`}
          </p>
          {!canManage ? (
            <div className="flex items-center gap-2">
              <Switch id={vatToggleId} checked={showVat} onCheckedChange={setShowVat} />
              <Label
                htmlFor={vatToggleId}
                className="cursor-pointer text-body-xs text-muted-foreground"
              >
                VAT {Math.round(VAT_RATE * 100)}% · Open only
              </Label>
            </div>
          ) : null}
        </div>
      </div>

      {batchesQuery.isPending ? (
        <TableSkeleton />
      ) : batchesQuery.isError ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border px-6 py-12 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle aria-hidden="true" className="size-5" />
          </span>
          <p className="mt-3 text-body-m font-semibold text-foreground">
            Unable to load batches
          </p>
          <p className="mt-1 max-w-sm text-body-s text-muted-foreground">
            {batchesQuery.error.message}
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4 h-8"
            onClick={() => batchesQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : batches.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Boxes aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {filterSummary ? "No matching batches" : "No batches yet"}
            </EmptyTitle>
            <EmptyDescription>
              {filterSummary
                ? `There are no batches for ${filterSummary}.`
                : "Create a batch to start tracking lots, approvals, and revenue."}
            </EmptyDescription>
          </EmptyHeader>
          {canManage && canCreate ? (
            <EmptyContent>
              <Button
                type="button"
                className="h-9 gap-2"
                onClick={() => setFormDialog({ mode: "create" })}
              >
                <Plus aria-hidden="true" className="size-4" />
                New batch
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
                  {canManage && canDelete ? (
                    <TableHead className="w-10">
                      <Checkbox
                        aria-label="Select all batches"
                        checked={allSelected}
                        indeterminate={someSelected && !allSelected}
                        onCheckedChange={() => toggleAllSelected()}
                      />
                    </TableHead>
                  ) : null}
                  <TableHead>Batch</TableHead>
                  <TableHead>Bid type</TableHead>
                  <TableHead className="text-right">Total lots</TableHead>
                  <TableHead className="text-right">Approved</TableHead>
                  <TableHead className="text-right">Rejected</TableHead>
                  <TableHead className="text-right">No bidder</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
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
                        <TableCell colSpan={disposalColumnCount} className="p-0">
                          <button
                            type="button"
                            aria-expanded={!isCollapsed}
                            onClick={() => toggleOwnerGroup(group.ownerId)}
                            className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
                          >
                            <ChevronDown
                              aria-hidden="true"
                              className={cn(
                                "size-4 shrink-0 text-muted-foreground transition-transform",
                                isCollapsed && "-rotate-90",
                              )}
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
                              {group.items.length === 1 ? "batch" : "batches"}
                            </span>
                            <span className="ml-auto inline-flex items-center gap-1.5 text-body-xs font-medium tabular-nums text-foreground">
                              <FintrackIcon className="size-3.5" />
                              {amountFormatter.format(group.totals.totalRevenue)}
                            </span>
                          </button>
                        </TableCell>
                      </TableRow>
                      {isCollapsed ? null : group.items.map(renderBatchRow)}
                    </Fragment>
                  );
                })}

                {!canManage && openBatches.length > 0 ? (
                  <BatchTotalsRow
                    label="Open subtotal"
                    totals={sumBatches(openBatches)}
                    count={openBatches.length}
                    status="open"
                    vatAmount={
                      showVat ? sumBatches(openBatches).totalRevenue * VAT_RATE : 0
                    }
                    selectable={false}
                  />
                ) : null}
                {!canManage && closedBatches.length > 0 ? (
                  <BatchTotalsRow
                    label="Closed subtotal"
                    totals={sumBatches(closedBatches)}
                    count={closedBatches.length}
                    status="closed"
                    selectable={false}
                  />
                ) : null}
                {!canManage && statusFilter === ALL_STATUSES && batches.length > 0 ? (
                  <BatchTotalsRow
                    label="Grand total"
                    totals={sumBatches(batches)}
                    count={batches.length}
                    vatAmount={showVat ? openRevenue * VAT_RATE : 0}
                    selectable={false}
                    emphasis
                  />
                ) : null}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {formDialog ? (
        <BatchFormDialog
          mode={formDialog.mode}
          batch={formDialog.mode === "edit" ? formDialog.batch : undefined}
          owners={owners}
          defaultOwnerId={ownerFilter === ALL_OWNERS ? "" : ownerFilter}
          isSaving={isSaving}
          onClose={() => setFormDialog(null)}
          onSubmit={handleSubmit}
        />
      ) : null}

      {isImportOpen ? (
        <CsvImportDialog
          owners={owners}
          defaultOwnerId={ownerFilter === ALL_OWNERS ? "" : ownerFilter}
          isImporting={importMany.isPending}
          onClose={() => setIsImportOpen(false)}
          onImport={(input) => importMany.mutate(input)}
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

      {deleteTarget ? (
        <DeleteBatchDialog
          batch={deleteTarget}
          owner={batchOwnerName(deleteTarget)}
          isDeleting={remove.isPending}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => remove.mutate({ id: deleteTarget.id })}
        />
      ) : null}
      </TabsContent>

      <TabsContent value="bidDocument" className="mt-4">
        <BidDocumentManager
          canCreate={canCreate}
          canRead={canRead}
          canUpdate={canUpdate}
          canDelete={canDelete}
          mode={mode}
        />
      </TabsContent>

      <TabsContent value="forfeitedCpo" className="mt-4">
        <ForfeitedCpoManager
          canCreate={canCreate}
          canRead={canRead}
          canUpdate={canUpdate}
          canDelete={canDelete}
          mode={mode}
        />
      </TabsContent>

      {showVisualized ? (
        <TabsContent value="visualized" className="mt-4">
          <VisualizedData />
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
