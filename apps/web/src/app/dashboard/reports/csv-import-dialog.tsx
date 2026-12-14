"use client";

import type { BatchImportRow } from "@auctionreport/api/batches";
import type { ProductOwnerListItem } from "@auctionreport/api/product-owners";
import { Button } from "@auctionreport/ui/components/button";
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
import { Input } from "@auctionreport/ui/components/input";
import { Label } from "@auctionreport/ui/components/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@auctionreport/ui/components/table";
import {
  AlertTriangle,
  Copy,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Upload,
} from "lucide-react";
import { useId, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import {
  BATCH_CSV_HEADERS,
  BATCH_CSV_TEMPLATE,
  parseBatchCsv,
  type ParsedBatchCsvRow,
} from "./batch-csv";
import { MAX_CSV_FILE_BYTES } from "@/lib/csv";

function downloadTemplate() {
  const blob = new Blob([BATCH_CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = "batch-import-template.csv";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  toast.success("Sample CSV downloaded");
}

async function copyTemplate() {
  try {
    await navigator.clipboard.writeText(BATCH_CSV_TEMPLATE);
    toast.success("Sample CSV copied");
  } catch {
    toast.error("Could not copy the sample CSV");
  }
}

export function CsvImportDialog({
  owners,
  defaultOwnerId,
  isImporting,
  onClose,
  onImport,
}: {
  owners: ProductOwnerListItem[];
  defaultOwnerId: string;
  isImporting: boolean;
  onClose: () => void;
  onImport: (input: { productOwnerId: string; rows: BatchImportRow[] }) => void;
}) {
  const [ownerId, setOwnerId] = useState(defaultOwnerId);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [rows, setRows] = useState<ParsedBatchCsvRow[]>([]);

  const ownerFieldId = useId();
  const fileFieldId = useId();

  const ownerNames = new Map(owners.map((owner) => [owner.id, owner.name]));
  const validRows = rows.flatMap((row) => (row.data ? [row.data] : []));
  const invalidRows = rows.filter((row) => row.errors.length > 0);
  const canImport =
    ownerId.length > 0 &&
    validRows.length > 0 &&
    invalidRows.length === 0 &&
    fileErrors.length === 0 &&
    !isImporting;

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      setFileName(null);
      setFileErrors([]);
      setRows([]);
      return;
    }

    setFileName(file.name);

    if (file.size > MAX_CSV_FILE_BYTES) {
      setFileErrors([
        `The file is too large. Import a CSV under ${Math.round(MAX_CSV_FILE_BYTES / 1024)} KB.`,
      ]);
      setRows([]);
      return;
    }

    const result = parseBatchCsv(await file.text());
    setFileErrors(result.fileErrors);
    setRows(result.rows);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isImporting) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogTitle>Import batches from CSV</DialogTitle>
        <DialogDescription>
          Create one or more batches under a product owner. Every row is validated and
          previewed before anything is saved.
        </DialogDescription>

        <div className="mt-4 space-y-5">
          <div className="space-y-2">
            <Label htmlFor={ownerFieldId}>Product owner</Label>
            <Combobox
              items={owners.map((owner) => owner.id)}
              value={ownerId || null}
              onValueChange={(value) => setOwnerId(value ?? "")}
              itemToStringLabel={(id) => ownerNames.get(id) ?? id}
              disabled={isImporting || owners.length === 0}
            >
              <ComboboxInputGroup>
                <ComboboxInput
                  id={ownerFieldId}
                  placeholder={
                    owners.length === 0 ? "No product owners yet" : "Search product owners..."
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
                Add a Product Owner before importing batches.
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-border bg-secondary/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-body-s font-semibold text-foreground">
                <FileSpreadsheet aria-hidden="true" className="size-4 text-primary" />
                Sample CSV
              </p>
              <div className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={downloadTemplate}
                >
                  <Download aria-hidden="true" className="size-3.5" />
                  Download
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => void copyTemplate()}
                >
                  <Copy aria-hidden="true" className="size-3.5" />
                  Copy
                </Button>
              </div>
            </div>
            <pre className="mt-2 overflow-x-auto text-body-xxs leading-relaxed text-muted-foreground">
              {BATCH_CSV_TEMPLATE}
            </pre>
          </div>

          <div className="space-y-2">
            <Label htmlFor={fileFieldId}>CSV file</Label>
            <Input
              id={fileFieldId}
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => void handleFileChange(event)}
              disabled={isImporting}
              className="h-auto cursor-pointer py-2 file:mr-3"
            />
            <p className="text-body-xxs text-muted-foreground">
              Headers: {BATCH_CSV_HEADERS.join(", ")}. Up to 100 rows and{" "}
              {Math.round(MAX_CSV_FILE_BYTES / 1024)} KB.
            </p>
            {fileName ? (
              <p className="text-body-xxs text-muted-foreground">Selected: {fileName}</p>
            ) : null}
          </div>

          {fileErrors.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-body-s text-destructive"
            >
              <p className="flex items-center gap-2 font-semibold">
                <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                Fix the file before importing
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-6">
                {fileErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {invalidRows.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-body-s text-destructive"
            >
              <p className="flex items-center gap-2 font-semibold">
                <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                {invalidRows.length} row{invalidRows.length === 1 ? "" : "s"} need
                {invalidRows.length === 1 ? "s" : ""} attention
              </p>
              <ul className="mt-1 max-h-40 list-disc space-y-0.5 overflow-y-auto pl-6">
                {invalidRows.map((row) => (
                  <li key={row.line}>
                    Line {row.line}: {row.errors.join(" ")}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {validRows.length > 0 ? (
            <div className="space-y-2">
              <p className="text-body-s font-medium text-foreground">
                Preview · {validRows.length} row{validRows.length === 1 ? "" : "s"} ready
              </p>
              <div className="max-h-64 overflow-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Batch</TableHead>
                      <TableHead>Bid type</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Approved</TableHead>
                      <TableHead className="text-right">Rejected</TableHead>
                      <TableHead className="text-right">No bidder</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validRows.map((row, index) => (
                      <TableRow key={`${row.name}-${index}`}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell>{row.status === "open" ? "Open" : "Closed"}</TableCell>
                        <TableCell className="text-right">{row.totalLots}</TableCell>
                        <TableCell className="text-right">{row.approvedLots}</TableCell>
                        <TableCell className="text-right">{row.rejectedLots}</TableCell>
                        <TableCell className="text-right">{row.lotsWithoutBidder}</TableCell>
                        <TableCell className="text-right">
                          {row.totalRevenue.toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-body-xs text-muted-foreground">
              {rows.length > 0
                ? `${validRows.length} of ${rows.length} rows ready`
                : "Choose a CSV file to preview its rows."}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isImporting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="gap-2"
                onClick={() => onImport({ productOwnerId: ownerId, rows: validRows })}
                disabled={!canImport}
              >
                {isImporting ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Upload aria-hidden="true" className="size-4" />
                )}
                {isImporting
                  ? "Importing..."
                  : `Import ${validRows.length} ${validRows.length === 1 ? "batch" : "batches"}`}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
