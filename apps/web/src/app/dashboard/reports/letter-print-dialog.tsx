"use client";

import type { BidDocumentBatchListItem } from "@auctionreport/api/bid-document-batches";
import { Button } from "@auctionreport/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import { Input } from "@auctionreport/ui/components/input";
import { Label } from "@auctionreport/ui/components/label";
import { Printer, X } from "lucide-react";
import { useId, useState } from "react";

export const LETTER_STORAGE_KEY = "auctionreport:letter-print";

type LetterLine = {
  id: string;
  name: string;
  amount: string;
};

export type LetterValues = {
  date: string;
  refNo: string;
  branchRecipient: string;
  branchBody: string;
  tenderNo: string;
  documentNo: string;
  totalAmount: string;
  totalWords: string;
  lines: LetterLine[];
};

export function formatBirr(value: number) {
  return Number.isInteger(value)
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
}

export function buildInitialValues(
  batches: BidDocumentBatchListItem[],
): LetterValues {
  const totalRevenue = batches.reduce((sum, batch) => sum + batch.revenue, 0);

  return {
    date: new Intl.DateTimeFormat("am-ET", { dateStyle: "medium" }).format(
      new Date(),
    ),
    refNo: "",
    branchRecipient: "",
    branchBody: "",
    tenderNo: "",
    documentNo: String(batches.length),
    totalAmount: formatBirr(totalRevenue),
    totalWords: "",
    lines: batches.map((batch) => ({
      id: batch.id,
      name: batch.name,
      amount: formatBirr(batch.revenue),
    })),
  };
}

type BlankProps = {
  value: string;
  label?: string;
  onChange?: (value: string) => void;
  minChars?: number;
  maxChars?: number;
  /** Only date and ref no. are underlined; all other fields are bold. */
  underlined?: boolean;
};

function Blank({
  value,
  label,
  onChange,
  minChars = 6,
  maxChars = 36,
  underlined = false,
}: BlankProps) {
  const width = Math.min(Math.max(value.length + 2, minChars), maxChars);
  const style = { width: `${width}ch` };

  if (!onChange) {
    return (
      <span
        className={`letter-value ${underlined ? "letter-value-underlined" : "letter-value-bold"}`}
        style={style}
      >
        {value || "\u00A0"}
      </span>
    );
  }

  return (
    <input
      type="text"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={label}
      className={`letter-field ${underlined ? "letter-field-underlined" : "letter-field-bold"}`}
      style={style}
    />
  );
}

/** Shared A4 letter sheet used both in the editable preview and the print page. */
export function LetterSheet({
  values,
  onChange,
  onChangeLine,
}: {
  values: LetterValues;
  onChange?: <K extends keyof LetterValues>(key: K, value: LetterValues[K]) => void;
  onChangeLine?: (id: string, key: "name" | "amount", value: string) => void;
}) {
  const editable = Boolean(onChange);
  const isCompact = values.lines.length > 8;

  function field(key: keyof LetterValues) {
    return (value: string) => onChange?.(key, value as LetterValues[typeof key]);
  }

  return (
    <article
      className={`letter-print-sheet${isCompact ? " letter-compact" : ""}`}
      lang="am"
    >
      {/* Full-page A4 letterhead artwork supplied in public/letterhead.png */}
      <img
        src="/letterhead.png"
        alt=""
        aria-hidden="true"
        className="letter-headart"
      />

      <div className="letter-content">
        <div className="letter-date-ref">
          <div>
            <strong>ቀን፡</strong>{" "}
            <Blank
              label="ቀን / Date"
              value={values.date}
              onChange={onChange ? field("date") : undefined}
              minChars={12}
              underlined
            />
          </div>
          <div>
            <strong>ቁጥር፡</strong>{" "}
            <Blank
              label="ቁጥር / Ref No."
              value={values.refNo}
              onChange={onChange ? field("refNo") : undefined}
              minChars={12}
              underlined
            />
          </div>
        </div>

        <p className="letter-recipient">
          <strong>ለ ጉሙሩክ ኮሚሽን</strong>{" "}
          <Blank
            label="Branch Name (recipient)"
            value={values.branchRecipient}
            onChange={onChange ? field("branchRecipient") : undefined}
            minChars={10}
            maxChars={28}
          />{" "}
          <strong>ቅርንጫፍ ጽ/ቤት</strong>
        </p>

        <p className="letter-subject">
          <u>
            <strong>ጉዳዩ፦ የጨረታ ሰነድ ሽያጭን ይመለከታል</strong>
          </u>
        </p>

        <p className="letter-paragraph">
          በርዕሱ ለመግለፅ እንደተሞከረው{" "}
          <Blank
            label="Branch Name (body)"
            value={values.branchBody}
            onChange={onChange ? field("branchBody") : undefined}
            minChars={10}
            maxChars={28}
          />{" "}
          ቅርንጫፍ ጽ/ቤት የጨረታ ቁጥር{" "}
          <Blank
            label="Tender No."
            value={values.tenderNo}
            onChange={onChange ? field("tenderNo") : undefined}
            minChars={8}
          />
          ፣{" "}
          <Blank
            label="Bid document count / no."
            value={values.documentNo}
            onChange={onChange ? field("documentNo") : undefined}
            minChars={4}
            maxChars={12}
          />{" "}
          የጨረታ ሰነድ በኦክሽን ኢትዮጵያ ፕላትፎርም ላይ የተሸጠ ሲሆን የጨረታ ቁጥር፦
        </p>

        <ul className="letter-lines">
          {values.lines.map((line) => (
            <li key={line.id} className="letter-line">
              <span className="letter-bullet">•</span>
              <Blank
                label={`Batch name: ${line.name}`}
                value={line.name}
                onChange={
                  onChangeLine
                    ? (value) => onChangeLine(line.id, "name", value)
                    : undefined
                }
                minChars={16}
                maxChars={48}
              />
              <span> (</span>
              <Blank
                label={`Revenue for ${line.name}`}
                value={line.amount}
                onChange={
                  onChangeLine
                    ? (value) => onChangeLine(line.id, "amount", value)
                    : undefined
                }
                minChars={5}
                maxChars={16}
              />
              <span> ብር)</span>
            </li>
          ))}
        </ul>

        <p className="letter-paragraph letter-total">
          አጠቃላይ ሽያጭ ብር{" "}
          <Blank
            label="Total sale amount"
            value={values.totalAmount}
            onChange={onChange ? field("totalAmount") : undefined}
            minChars={8}
            maxChars={20}
          />{" "}
          (
          <Blank
            label="Total sale in words"
            value={values.totalWords}
            onChange={onChange ? field("totalWords") : undefined}
            minChars={14}
            maxChars={46}
          />
          ) በቅርንጫፍ ጽ/ቤቱ ስም ገቢ አድርገን የባንክ ስሊፕ ከዚህ ደብዳቤ ጋር
          አባሪ አድርገን የላክን መሆኑን በአክብሮት እንገልፃለን።
        </p>

        <div className="letter-signature">
          <p>ከሰላምታ ጋር</p>
          <p className="letter-signature-name">ዮሴፍ አንኩ</p>
          <p>ዋና ስራ አስኪያጅ</p>
          <img
            src="/stammp.png"
            alt="Stamp"
            className="letter-stamp"
          />
        </div>
      </div>
    </article>
  );
}

export function LetterPrintDialog({
  batches,
  onClose,
}: {
  batches: BidDocumentBatchListItem[];
  onClose: () => void;
}) {
  const [values, setValues] = useState<LetterValues>(() =>
    buildInitialValues(batches),
  );
  const dateId = useId();
  const refNoId = useId();
  const branchId = useId();
  const tenderNoId = useId();
  const documentNoId = useId();
  const totalAmountId = useId();
  const totalWordsId = useId();

  const totalRevenue = batches.reduce((sum, batch) => sum + batch.revenue, 0);

  function setField<K extends keyof LetterValues>(
    key: K,
    value: LetterValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function setBranch(value: string) {
    setValues((current) => ({
      ...current,
      branchRecipient: value,
      branchBody: value,
    }));
  }

  function setLine(id: string, key: "name" | "amount", value: string) {
    setValues((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.id === id ? { ...line, [key]: value } : line,
      ),
    }));
  }

  function openPrintPage() {
    sessionStorage.setItem(LETTER_STORAGE_KEY, JSON.stringify(values));
    const printWindow = window.open("/print-letter", "_blank");
    if (!printWindow) {
      // Pop-up blocked: navigate this tab so the user can still print.
      window.location.href = "/print-letter";
    } else {
      onClose();
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        data-letter-dialog
        className="flex max-h-[94vh] max-w-[95vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <DialogTitle>Print For letter</DialogTitle>
            <DialogDescription className="mt-1">
              {batches.length} {batches.length === 1 ? "batch" : "batches"} ·
              Total revenue {formatBirr(totalRevenue)} ብር. Edit any blank field
              directly in the A4 preview or use the quick fields below.
            </DialogDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              className="h-9 gap-2"
              onClick={openPrintPage}
            >
              <Printer aria-hidden="true" className="size-4" />
              Print A4
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close letter preview"
              onClick={onClose}
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>

        <div className="letter-modal-body overflow-y-auto bg-secondary/60 p-4 sm:p-6">
          <div className="mx-auto mb-5 grid max-w-3xl gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor={dateId}>ቀን / Date</Label>
              <Input
                id={dateId}
                value={values.date}
                onChange={(event) => setField("date", event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={refNoId}>ቁጥር / Ref No.</Label>
              <Input
                id={refNoId}
                value={values.refNo}
                onChange={(event) => setField("refNo", event.target.value)}
                placeholder="e.g. 012/2026"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={branchId}>Branch Name</Label>
              <Input
                id={branchId}
                value={values.branchRecipient}
                onChange={(event) => setBranch(event.target.value)}
                placeholder="e.g. አዳማ"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={tenderNoId}>Tender No.</Label>
              <Input
                id={tenderNoId}
                value={values.tenderNo}
                onChange={(event) => setField("tenderNo", event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={documentNoId}>Bid document count / no.</Label>
              <Input
                id={documentNoId}
                value={values.documentNo}
                onChange={(event) => setField("documentNo", event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={totalAmountId}>Total sale (ብር)</Label>
              <Input
                id={totalAmountId}
                value={values.totalAmount}
                onChange={(event) => setField("totalAmount", event.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={totalWordsId}>Total in words</Label>
              <Input
                id={totalWordsId}
                value={values.totalWords}
                onChange={(event) => setField("totalWords", event.target.value)}
                placeholder="e.g. ሁለት ሺህ ብር"
              />
            </div>
          </div>

          <div className="flex justify-center overflow-x-auto pb-2">
            <LetterSheet
              values={values}
              onChange={setField}
              onChangeLine={setLine}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
