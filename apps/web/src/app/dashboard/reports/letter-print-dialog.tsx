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
import { Download, LoaderCircle, Printer, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

const PRINT_ROOT_ID = "letter-print-root";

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
  /** Only date and ref no. are underlined; all other fields are bold. */
  underlined?: boolean;
  /** Width of an empty underlined blank. Bold blanks always fit their text. */
  minChars?: number;
  before?: string;
  after?: string;
};

function Blank({
  value,
  label,
  onChange,
  underlined = false,
  minChars = 12,
  before = " ",
  after = " ",
}: BlankProps) {
  const editable = Boolean(onChange);
  const isEmpty = value.trim().length === 0;

  // Empty non-underlined blanks collapse to a single space in print output.
  if (!editable && isEmpty && !underlined) {
    return before || after ? " " : null;
  }

  // Bold blanks size tightly to their content; underlined blanks keep a line.
  const width = underlined
    ? Math.max(value.length + 2, minChars)
    : Math.max(value.length + 1, 2);
  const style = { width: `${width}ch` };

  const control = editable ? (
    <input
      type="text"
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      aria-label={label}
      className={`letter-field ${underlined ? "letter-field-underlined" : "letter-field-bold"}`}
      style={style}
    />
  ) : (
    <span
      className={`letter-value ${underlined ? "letter-value-underlined" : "letter-value-bold"}`}
      style={style}
    >
      {value || "\u00A0"}
    </span>
  );

  return (
    <>
      {before}
      {control}
      {isEmpty && !underlined ? "" : after}
    </>
  );
}

/** Shared A4 letter sheet used in the editable preview, print output and PDF. */
export function LetterSheet({
  values,
  onChange,
  onChangeLine,
  sheetRef,
}: {
  values: LetterValues;
  onChange?: <K extends keyof LetterValues>(key: K, value: LetterValues[K]) => void;
  onChangeLine?: (id: string, key: "name" | "amount", value: string) => void;
  sheetRef?: React.Ref<HTMLElement>;
}) {
  const isCompact = values.lines.length > 8;

  function field(key: keyof LetterValues) {
    return (value: string) => onChange?.(key, value as LetterValues[typeof key]);
  }

  return (
    <article
      ref={sheetRef}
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
            <strong>ቀን፡</strong>
            <Blank
              label="ቀን / Date"
              value={values.date}
              onChange={onChange ? field("date") : undefined}
              after=""
              underlined
            />
          </div>
          <div>
            <strong>ቁጥር፡</strong>
            <Blank
              label="ቁጥር / Ref No."
              value={values.refNo}
              onChange={onChange ? field("refNo") : undefined}
              after=""
              underlined
            />
          </div>
        </div>

        <p className="letter-recipient">
          <strong>ለ ጉሙሩክ ኮሚሽን</strong>
          <Blank
            label="Branch Name (recipient)"
            value={values.branchRecipient}
            onChange={onChange ? field("branchRecipient") : undefined}
          />
          <strong>ቅርንጫፍ ጽ/ቤት</strong>
        </p>

        <p className="letter-subject">
          <u>
            <strong>ጉዳዩ፦ የጨረታ ሰነድ ሽያጭን ይመለከታል</strong>
          </u>
        </p>

        <p className="letter-paragraph">
          በርዕሱ ለመግለፅ እንደተሞከረው
          <Blank
            label="Branch Name (body)"
            value={values.branchBody}
            onChange={onChange ? field("branchBody") : undefined}
          />
          ቅርንጫፍ ጽ/ቤት የጨረታ ቁጥር
          <Blank
            label="Tender No."
            value={values.tenderNo}
            onChange={onChange ? field("tenderNo") : undefined}
            after=""
          />
          ፣
          <Blank
            label="Bid document count / no."
            value={values.documentNo}
            onChange={onChange ? field("documentNo") : undefined}
          />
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
                before=""
                after=""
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
                before=""
                after=""
              />
              <span> ብር)</span>
            </li>
          ))}
        </ul>

        <p className="letter-paragraph letter-total">
          አጠቃላይ ሽያጭ ብር
          <Blank
            label="Total sale amount"
            value={values.totalAmount}
            onChange={onChange ? field("totalAmount") : undefined}
            after=""
          />
          (
          <Blank
            label="Total sale in words"
            value={values.totalWords}
            onChange={onChange ? field("totalWords") : undefined}
            before=""
            after=""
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
  const [isDownloading, setIsDownloading] = useState(false);
  const pdfSheetRef = useRef<HTMLElement>(null);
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

  function handlePrint() {
    // The static A4 sheet is mounted directly under <body>, outside the modal
    // and its fixed backdrop, so Chromium prints a clean A4 page.
    window.requestAnimationFrame(() => window.print());
  }

  async function handleDownloadPdf() {
    const sheet = pdfSheetRef.current;
    if (!sheet || isDownloading) return;

    setIsDownloading(true);
    try {
      const dataUrl = await toPng(sheet, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
        cacheBust: true,
        width: 794,
        height: 1123,
      });
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });
      pdf.addImage(dataUrl, "PNG", 0, 0, 210, 297, undefined, "FAST");
      pdf.save("bid-document-letter.pdf");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <>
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
          className="flex max-h-[94vh] max-w-[95vw] flex-col gap-0 overflow-hidden p-0 [&>div]:flex [&>div]:min-h-0 [&>div]:flex-col sm:max-w-5xl"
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
                variant="outline"
                className="h-9 gap-2"
                disabled={isDownloading}
                onClick={handleDownloadPdf}
              >
                {isDownloading ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                ) : (
                  <Download aria-hidden="true" className="size-4" />
                )}
                Download PDF
              </Button>
              <Button type="button" className="h-9 gap-2" onClick={handlePrint}>
                <Printer aria-hidden="true" className="size-4" />
                Print in A4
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

          <div className="letter-modal-body min-h-0 flex-1 overflow-y-auto bg-secondary/60 p-4 sm:p-6">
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

            <div className="flex justify-center pb-2">
              <LetterSheet
                values={values}
                onChange={setField}
                onChangeLine={setLine}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Static A4 sheet mounted on <body>: used for printing and PDF export
          without opening another tab or printing the dialog chrome. */}
      {typeof document !== "undefined"
        ? createPortal(
            <div
              id={PRINT_ROOT_ID}
              className="letter-print-portal"
              aria-hidden="true"
            >
              <LetterSheet values={values} sheetRef={pdfSheetRef} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
