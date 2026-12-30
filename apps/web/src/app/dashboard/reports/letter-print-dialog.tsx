"use client";

import type { BidDocumentBatchListItem } from "@auctionreport/api/bid-document-batches";
import type { ProductOwnerListItem } from "@auctionreport/api/product-owners";
import { birrToAmharicWords, wordsAfterAmountChange } from "@auctionreport/api/amharic-amount";
import {
  DEFAULT_LETTER_TEMPLATE,
  LETTER_TEMPLATE_FIELDS,
  lmsLetterTakesPdf,
  lmsRecipientFromLetter,
  lmsSubjectFromLetter,
  type LetterTemplate,
} from "@auctionreport/api/letter-template";
import { Button } from "@auctionreport/ui/components/button";
import { Checkbox } from "@auctionreport/ui/components/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@auctionreport/ui/components/dropdown-menu";
import { Input } from "@auctionreport/ui/components/input";
import { Label } from "@auctionreport/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@auctionreport/ui/components/select";
import { Switch } from "@auctionreport/ui/components/switch";
import { Textarea } from "@auctionreport/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  Download,
  Hash,
  LoaderCircle,
  Paperclip,
  Pencil,
  Printer,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { toJpeg, toPng } from "html-to-image";
import { jsPDF } from "jspdf";

import { EthiopianDatePicker } from "@/components/ethiopian-date-picker";
import {
  formatEthiopianDate,
  gregorianToEthiopian,
} from "@/lib/ethiopian-calendar";
import { useTRPC } from "@/utils/trpc";

const PRINT_ROOT_ID = "letter-print-root";

type LetterLine = {
  id: string;
  name: string;
  amount: string;
  /** The amount in Amharic words, shown in brackets after the figure. */
  words: string;
};

type LetterLineField = "name" | "amount" | "words";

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

export function formatLetterDate(date = new Date()) {
  return formatEthiopianDate(gregorianToEthiopian(date), "standard");
}

export function buildInitialValues(
  batches: BidDocumentBatchListItem[],
  owners: ProductOwnerListItem[] = [],
): LetterValues {
  const totalRevenue = batches.reduce((sum, batch) => sum + batch.revenue, 0);
  const ownerById = new Map(owners.map((owner) => [owner.id, owner]));

  // Branch name comes from the residing product owner's Amharic name
  // (falling back to the English name when no Amharic name is set).
  const branchName = [
    ...new Set(
      batches
        .map((batch) => {
          const owner = batch.productOwnerId
            ? ownerById.get(batch.productOwnerId)
            : undefined;
          return owner?.amharicName?.trim() || owner?.name?.trim() || "";
        })
        .filter(Boolean),
    ),
  ].join("፣");

  const tenderNo = batches.map((batch) => batch.name.trim()).join("፣");

  return {
    date: formatLetterDate(),
    refNo: "",
    branchRecipient: branchName,
    branchBody: branchName,
    tenderNo,
    documentNo: String(batches.length),
    totalAmount: formatBirr(totalRevenue),
    // The bracket after the total holds it in words; filled in, still editable.
    totalWords: birrToAmharicWords(totalRevenue),
    lines: batches.map((batch) => ({
      id: batch.id,
      name: batch.name,
      amount: formatBirr(batch.revenue),
      words: birrToAmharicWords(batch.revenue),
    })),
  };
}

type BlankProps = {
  value: string;
  label?: string;
  onChange?: (value: string) => void;
  /** Only date and ref no. are underlined; all other fields are bold. */
  underlined?: boolean;
  /** Physical minimum underline length in mm, independent of font metrics. */
  minWidthMm?: number;
  before?: string;
  after?: string;
};

function Blank({
  value,
  label,
  onChange,
  underlined = false,
  minWidthMm = 32,
  before = " ",
  after = " ",
}: BlankProps) {
  const editable = Boolean(onChange);
  const isEmpty = value.trim().length === 0;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Fallback for browsers without `field-sizing: content`: measure the actual
  // rendered text so underlined blanks never rely on an input's `size` or `ch`.
  useEffect(() => {
    const element = textareaRef.current;
    if (
      !element ||
      (typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content"))
    ) {
      return;
    }
    if (underlined) {
      element.style.width = "0px";
      element.style.width = `${element.scrollWidth + 2}px`;
    } else {
      element.style.height = "0px";
      element.style.height = `${element.scrollHeight}px`;
    }
  }, [value, editable, underlined]);

  // Empty non-underlined blanks collapse to a single space in print output.
  if (!editable && isEmpty && !underlined) {
    return before || after ? " " : null;
  }

  const style = underlined ? { minWidth: `${minWidthMm}mm` } : undefined;

  const control = editable ? (
    <textarea
      ref={textareaRef}
      value={value}
      rows={1}
      onChange={(event) =>
        onChange?.(underlined
          ? event.target.value.replace(/\r?\n/g, " ")
          : event.target.value)
      }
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

/**
 * A wording segment from the editable letter format. In the preview it is
 * contentEditable (updating the shared template state); print/PDF sheets get a
 * plain span so no editor styling leaks into the output.
 */
function Segment({
  value,
  field,
  onChange,
}: {
  value: string;
  field: keyof LetterTemplate;
  onChange?: (field: keyof LetterTemplate, value: string) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const editable = Boolean(onChange);

  useEffect(() => {
    const element = ref.current;
    // Never overwrite the node while the user is typing in it (keeps caret).
    if (
      element &&
      document.activeElement !== element &&
      element.textContent !== value
    ) {
      element.textContent = value;
    }
  }, [value]);

  if (!editable) {
    return <span data-letter-segment={field}>{value}</span>;
  }

  return (
    <span
      ref={ref}
      role="textbox"
      aria-label={LETTER_TEMPLATE_FIELDS.find((entry) => entry.key === field)?.label}
      data-letter-segment={field}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      title="Click to edit this wording"
      className="letter-editable-segment"
      onInput={(event) => onChange?.(field, event.currentTarget.textContent ?? "")}
      onPaste={(event) => {
        event.preventDefault();
        const text = event.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, text);
      }}
    />
  );
}

/** Shared A4 letter sheet used in the editable preview, print output and PDF. */
export function LetterSheet({
  values,
  template = DEFAULT_LETTER_TEMPLATE,
  onChange,
  onChangeLine,
  onTemplateChange,
  showStamp = true,
  showSignature = true,
  hideLetterhead = false,
  sheetRef,
}: {
  values: LetterValues;
  template?: LetterTemplate;
  onChange?: <K extends keyof LetterValues>(key: K, value: LetterValues[K]) => void;
  onChangeLine?: (id: string, key: LetterLineField, value: string) => void;
  onTemplateChange?: (field: keyof LetterTemplate, value: string) => void;
  showStamp?: boolean;
  showSignature?: boolean;
  hideLetterhead?: boolean;
  sheetRef?: React.Ref<HTMLElement>;
}) {
  const isCompact = values.lines.length > 8;

  function field(key: keyof LetterValues) {
    return (value: string) => onChange?.(key, value as LetterValues[typeof key]);
  }

  function segment(key: keyof LetterTemplate) {
    return (
      <Segment
        field={key}
        value={template[key]}
        onChange={onTemplateChange}
      />
    );
  }

  return (
    <article
      ref={sheetRef}
      className={`letter-print-sheet${isCompact ? " letter-compact" : ""}`}
      lang="am"
    >
      {/* Full-page A4 letterhead artwork supplied in public/letterhead.png */}
      {hideLetterhead ? null : (
        <img
          src="/letterhead.png"
          alt=""
          aria-hidden="true"
          className="letter-headart"
        />
      )}

      <div className="letter-content">
        <div className="letter-date-ref">
          <div>
            <strong>{segment("dateLabel")}</strong>
            <Blank
              label="ቀን / Date"
              value={values.date}
              onChange={onChange ? field("date") : undefined}
              after=""
              underlined
              minWidthMm={36}
            />
          </div>
          <div>
            <strong>{segment("refNoLabel")}</strong>
            <Blank
              label="ቁጥር / Ref No."
              value={values.refNo}
              onChange={onChange ? field("refNo") : undefined}
              after=""
              underlined
              minWidthMm={30}
            />
          </div>
        </div>

        <p className="letter-recipient">
          <strong>{segment("recipientPrefix")}</strong>
          <Blank
            label="Branch Name (recipient)"
            value={values.branchRecipient}
            onChange={onChange ? field("branchRecipient") : undefined}
          />
          <strong>{segment("recipientSuffix")}</strong>
        </p>

        <p className="letter-subject">
          <u>
            <strong>{segment("subject")}</strong>
          </u>
        </p>

        <p className="letter-paragraph">
          {segment("bodyIntro")}
          <Blank
            label="Branch Name (body)"
            value={values.branchBody}
            onChange={onChange ? field("branchBody") : undefined}
          />
          {segment("bodyBranchSuffix")}{" "}
          <Blank
            label="Tender No."
            value={values.tenderNo}
            onChange={onChange ? field("tenderNo") : undefined}
            after=""
          />
          {segment("bodyAfterTender")}{" "}
          <Blank
            label="Bid document count / no."
            value={values.documentNo}
            onChange={onChange ? field("documentNo") : undefined}
            before=""
          />
          {segment("bodyAfterDocumentCount")}
        </p>

        <ul className="letter-lines">
          {values.lines.map((line) => (
            <li key={line.id} className="letter-line">
              <span className="letter-bullet">•</span>{" "}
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
              />{" "}
              {segment("lineOpen")}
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
              />{" "}
              {segment("lineClose")}{" "}
              {"("}
              <Blank
                label={`Revenue in words for ${line.name}`}
                value={line.words}
                onChange={
                  onChangeLine
                    ? (value) => onChangeLine(line.id, "words", value)
                    : undefined
                }
                before=""
                after=""
              />
              {")"}
            </li>
          ))}
        </ul>

        <p className="letter-paragraph letter-total">
          {segment("totalPrefix")}
          <Blank
            label="Total sale amount"
            value={values.totalAmount}
            onChange={onChange ? field("totalAmount") : undefined}
            after=""
          />
          {"("}
          <Blank
            label="Total sale in words"
            value={values.totalWords}
            onChange={onChange ? field("totalWords") : undefined}
            before=""
            after=""
          />
          {") "}
          {segment("totalSuffix")}
        </p>

        <div className="letter-signature">
          {showStamp ? (
            <img
              src="/stammp.png"
              alt="Stamp"
              className="letter-stamp"
            />
          ) : null}
          <div className="letter-signature-text">
            <p>{segment("greeting")}</p>
            {showSignature ? (
              <img
                src="/signture.png"
                alt="Signature"
                className="letter-signature-image"
              />
            ) : null}
            <p className="letter-signature-name">{segment("signerName")}</p>
            <p>{segment("signerTitle")}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

function LmsChoiceSelect({
  id,
  label,
  value,
  onChange,
  choices,
  placeholder,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  choices: Array<{ value: string; label: string }>;
  placeholder: string;
  disabled: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        onValueChange={(next) => onChange(typeof next === "string" ? next : "")}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue>
            {(current) =>
              choices.find((choice) => choice.value === current)?.label ?? placeholder
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {choices.map((choice) => (
            <SelectItem key={choice.value} value={choice.value}>
              {choice.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function LetterPrintDialog({
  batches,
  owners,
  canSaveFormat = false,
  canRegisterLms = false,
  onClose,
}: {
  batches: BidDocumentBatchListItem[];
  owners: ProductOwnerListItem[];
  canSaveFormat?: boolean;
  /** Needs the create permission: registering uses up an LMS reference number. */
  canRegisterLms?: boolean;
  onClose: () => void;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const templateQuery = useQuery(trpc.letterTemplate.get.queryOptions());
  const lmsStatusQuery = useQuery({
    ...trpc.lms.status.queryOptions(),
    enabled: canRegisterLms,
  });
  const isLmsEnabled = canRegisterLms && lmsStatusQuery.data?.configured === true;
  const lmsPeopleQuery = useQuery({
    ...trpc.lms.people.queryOptions(),
    enabled: isLmsEnabled,
    retry: false,
  });
  const lmsOptionsQuery = useQuery({
    ...trpc.lms.options.queryOptions(),
    enabled: isLmsEnabled,
    retry: false,
  });
  const [lmsPersonId, setLmsPersonId] = useState<string>("");
  // Null means "follow the letter": recipient and subject are pre-filled from
  // the letter until the user types their own.
  const [lmsRecipient, setLmsRecipient] = useState<string | null>(null);
  const [lmsSubject, setLmsSubject] = useState<string | null>(null);
  const [lmsAttention, setLmsAttention] = useState("");
  const [lmsPriority, setLmsPriority] = useState<string | null>(null);
  const [lmsLetterType, setLmsLetterType] = useState<string | null>(null);
  const lmsPersonSelectId = useId();
  const lmsRecipientId = useId();
  const lmsAttentionId = useId();
  const lmsSubjectId = useId();
  const lmsPriorityId = useId();
  const lmsLetterTypeId = useId();

  const [values, setValues] = useState<LetterValues>(() =>
    buildInitialValues(batches, owners),
  );
  const [template, setTemplate] = useState<LetterTemplate>(
    DEFAULT_LETTER_TEMPLATE,
  );
  const [isTemplateHydrated, setIsTemplateHydrated] = useState(false);
  const [isTemplateDirty, setIsTemplateDirty] = useState(false);
  const [isFormatOpen, setIsFormatOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showStamp, setShowStamp] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [printWithCopy, setPrintWithCopy] = useState(false);
  const pdfSheetRef = useRef<HTMLElement>(null);
  const copySheetRef = useRef<HTMLElement>(null);
  const dateId = useId();
  const refNoId = useId();
  const branchId = useId();
  const tenderNoId = useId();
  const documentNoId = useId();
  const totalAmountId = useId();
  const totalWordsId = useId();
  const stampToggleId = useId();
  const signatureToggleId = useId();
  const copyToggleId = useId();

  // Load the saved browser-editable format once; local edits stay intact.
  useEffect(() => {
    if (templateQuery.data && !isTemplateHydrated) {
      setTemplate(templateQuery.data.template);
      setIsTemplateHydrated(true);
    }
  }, [templateQuery.data, isTemplateHydrated]);

  const saveTemplate = useMutation(
    trpc.letterTemplate.save.mutationOptions({
      onSuccess: (result) => {
        setTemplate(result.template);
        setIsTemplateDirty(false);
        toast.success("Letter format saved");
        void queryClient.invalidateQueries({
          queryKey: trpc.letterTemplate.get.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const resetTemplate = useMutation(
    trpc.letterTemplate.reset.mutationOptions({
      onSuccess: (result) => {
        setTemplate(result.template);
        setIsTemplateDirty(false);
        toast.success("Letter format reset to default");
        void queryClient.invalidateQueries({
          queryKey: trpc.letterTemplate.get.pathKey(),
        });
      },
      onError: (mutationError) => toast.error(mutationError.message),
    }),
  );

  const totalRevenue = batches.reduce((sum, batch) => sum + batch.revenue, 0);

  function setField<K extends keyof LetterValues>(
    key: K,
    value: LetterValues[K],
  ) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      // Keep the words in step with the total, unless someone wrote their own.
      if (key === "totalAmount") {
        next.totalWords = wordsAfterAmountChange(
          current.totalAmount,
          current.totalWords,
          String(value),
        );
      }
      return next;
    });
  }

  function setBranch(value: string) {
    setValues((current) => ({
      ...current,
      branchRecipient: value,
      branchBody: value,
    }));
  }

  function setLine(id: string, key: LetterLineField, value: string) {
    setValues((current) => ({
      ...current,
      lines: current.lines.map((line) => {
        if (line.id !== id) return line;
        const next = { ...line, [key]: value };
        // Keep the words in step with the amount, unless someone wrote their own.
        if (key === "amount") {
          next.words = wordsAfterAmountChange(line.amount, line.words, value);
        }
        return next;
      }),
    }));
  }

  // The LMS letter this dialog registered or found, so its PDF can be attached.
  const [lmsLetter, setLmsLetter] = useState<{
    id: number;
    referenceNo: string;
    takesPdf: boolean;
  } | null>(null);
  const [isAutoAttachPending, setIsAutoAttachPending] = useState(false);
  const [isBuildingLmsPdf, setIsBuildingLmsPdf] = useState(false);
  const [lmsAttachedName, setLmsAttachedName] = useState<string | null>(null);

  const registerLms = useMutation(
    trpc.lms.registerBidLetter.mutationOptions({
      onSuccess: (letter, sent) => {
        // Only a digital letter gets its PDF in LMS; hard copy goes on paper.
        const takesPdf = lmsLetterTakesPdf(sent.letterType);
        setField("refNo", letter.referenceNo);
        setLmsLetter({ id: letter.id, referenceNo: letter.referenceNo, takesPdf });
        setLmsAttachedName(null);
        // A new digital letter gets its PDF attached as soon as Ref No. shows
        // on the sheet. A number that already existed may have its PDF
        // already, so that one waits for "Attach to LMS".
        setIsAutoAttachPending(takesPdf && letter.created);
        toast.success(
          letter.created
            ? `LMS number ${letter.referenceNo} registered`
            : takesPdf
              ? `These batches already have LMS number ${letter.referenceNo}. Press Attach to LMS to add the PDF.`
              : `These batches already have LMS number ${letter.referenceNo}`,
        );
      },
      onError: (error) => {
        toast.error(error.message || "Could not get an LMS number");
      },
    }),
  );

  const attachLms = useMutation(
    trpc.lms.attachBidLetterPdf.mutationOptions({
      onSuccess: (attachment) => {
        setLmsAttachedName(attachment.filename || "letter PDF");
        toast.success("PDF attached to LMS");
      },
      onError: (error) => {
        toast.error(error.message || "Could not attach the PDF to LMS");
      },
    }),
  );

  const letterRecipient = [
    template.recipientPrefix,
    values.branchRecipient,
    template.recipientSuffix,
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
  // Filled in from the letter without its "ለ" and "ጉዳዩ፦" lead-ins.
  const recipientForLms = lmsRecipient ?? lmsRecipientFromLetter(letterRecipient);
  const subjectForLms = lmsSubject ?? lmsSubjectFromLetter(template.subject);
  const priorityForLms = lmsPriority ?? lmsOptionsQuery.data?.defaultPriority ?? "";
  const letterTypeForLms =
    lmsLetterType ?? lmsOptionsQuery.data?.defaultLetterType ?? "";
  const canRequestLmsNumber =
    Boolean(lmsPersonId) &&
    recipientForLms.trim().length > 0 &&
    subjectForLms.trim().length > 0 &&
    Boolean(priorityForLms) &&
    Boolean(letterTypeForLms) &&
    !registerLms.isPending;

  function handleRegisterLms() {
    const assignedPersonId = Number(lmsPersonId);
    if (!assignedPersonId) {
      toast.error("Choose who the letter is assigned to in the LMS");
      return;
    }
    registerLms.mutate({
      recipient: recipientForLms,
      attentionTo: lmsAttention,
      subject: subjectForLms,
      assignedPersonId,
      priority: priorityForLms,
      letterType: letterTypeForLms,
      batchIds: batches.map((batch) => batch.id),
    });
  }

  function setTemplateField(key: keyof LetterTemplate, value: string) {
    setTemplate((current) => ({ ...current, [key]: value }));
    setIsTemplateDirty(true);
  }

  function handlePrint() {
    // The static A4 sheet is mounted directly under <body>, outside the modal
    // and its fixed backdrop, so Chromium prints a clean A4 page.
    window.requestAnimationFrame(() => window.print());
  }

  /** Renders the letter sheet (and the copy page, if chosen) into a PDF. */
  async function renderLetterPdf(
    imageFormat: "png" | "jpeg",
    withCopy: boolean,
  ): Promise<jsPDF | null> {
    const sheet = pdfSheetRef.current;
    if (!sheet) return null;
    const options = {
      backgroundColor: "#ffffff",
      pixelRatio: 2,
      cacheBust: true,
      width: 794,
      height: 1123,
    };
    const render = (node: HTMLElement) =>
      imageFormat === "jpeg"
        ? toJpeg(node, { ...options, quality: 0.92 })
        : toPng(node, options);
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    const imageType = imageFormat === "jpeg" ? "JPEG" : "PNG";
    pdf.addImage(await render(sheet), imageType, 0, 0, 210, 297, undefined, "FAST");
    if (withCopy && copySheetRef.current) {
      pdf.addPage("a4", "portrait");
      pdf.addImage(
        await render(copySheetRef.current),
        imageType,
        0,
        0,
        210,
        297,
        undefined,
        "FAST",
      );
    }
    return pdf;
  }

  async function handleAttachToLms() {
    if (!lmsLetter?.takesPdf || attachLms.isPending || isBuildingLmsPdf) return;
    if (values.refNo.trim() !== lmsLetter.referenceNo) {
      toast.error(`Ref No. must be ${lmsLetter.referenceNo} before attaching to LMS`);
      return;
    }
    setIsBuildingLmsPdf(true);
    let pdfBase64: string;
    try {
      // JPEG pages keep the file small enough to send through our server.
      const pdf = await renderLetterPdf("jpeg", false);
      if (!pdf) return;
      pdfBase64 = pdf.output("datauristring").split(",")[1] ?? "";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not build the PDF");
      return;
    } finally {
      setIsBuildingLmsPdf(false);
    }
    attachLms.mutate({ letterId: lmsLetter.id, pdfBase64 });
  }

  // Attach automatically once the new number is on the sheet, so the PDF
  // that LMS gets shows its own reference number.
  useEffect(() => {
    if (!isAutoAttachPending || !lmsLetter || values.refNo !== lmsLetter.referenceNo) {
      return;
    }
    setIsAutoAttachPending(false);
    const frame = window.requestAnimationFrame(() => {
      void handleAttachToLms();
    });
    return () => window.cancelAnimationFrame(frame);
    // handleAttachToLms reads the latest values when it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAutoAttachPending, lmsLetter, values.refNo]);

  async function handleDownload(format: "pdf" | "jpg" | "png") {
    const sheet = pdfSheetRef.current;
    if (!sheet || isDownloading) return;

    setIsDownloading(true);
    try {
      const options = {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
        cacheBust: true,
        width: 794,
        height: 1123,
      };
      if (format === "pdf") {
        const pdf = await renderLetterPdf("png", printWithCopy);
        pdf?.save("bid-document-letter.pdf");
      } else {
        const dataUrl =
          format === "jpg"
            ? await toJpeg(sheet, { ...options, quality: 0.95 })
            : await toPng(sheet, options);
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = `bid-document-letter.${format}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Could not export ${format.toUpperCase()}`,
      );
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
                Total revenue {formatBirr(totalRevenue)} ብር. Click any wording or
                blank in the A4 preview to edit it.
              </DialogDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canSaveFormat ? (
                <Button
                  type="button"
                  variant={isFormatOpen ? "secondary" : "outline"}
                  className="h-9 gap-2"
                  onClick={() => setIsFormatOpen((open) => !open)}
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Edit format
                </Button>
              ) : null}
              {canSaveFormat ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 gap-2"
                  disabled={!isTemplateDirty || saveTemplate.isPending}
                  onClick={() => saveTemplate.mutate(template)}
                >
                  {saveTemplate.isPending ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                  ) : (
                    <Save aria-hidden="true" className="size-4" />
                  )}
                  Save format
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 gap-2"
                      disabled={isDownloading}
                    />
                  }
                >
                  {isDownloading ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 animate-spin"
                    />
                  ) : (
                    <Download aria-hidden="true" className="size-4" />
                  )}
                  Print for image
                  <ChevronDown aria-hidden="true" className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-40 rounded-xl border border-border bg-popover p-1.5 shadow-lg"
                >
                  <DropdownMenuItem onClick={() => void handleDownload("pdf")}>
                    PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void handleDownload("jpg")}>
                    JPG
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void handleDownload("png")}>
                    PNG
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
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
            {isFormatOpen ? (
              <div className="mx-auto mb-5 max-w-5xl rounded-xl border border-border bg-card p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Letter format</h3>
                    <p className="text-xs text-muted-foreground">
                      Edit the wording used in this letter. Click Save format to
                      use it for future letters.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      disabled={resetTemplate.isPending}
                      onClick={() => resetTemplate.mutate()}
                    >
                      <RotateCcw aria-hidden="true" className="size-3.5" />
                      Reset to default
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setIsFormatOpen(false)}
                    >
                      Done
                    </Button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {LETTER_TEMPLATE_FIELDS.map((entry) => (
                    <div key={entry.key} className="space-y-1.5">
                      <Label htmlFor={`letter-format-${entry.key}`}>
                        {entry.label}
                      </Label>
                      {entry.multiline ? (
                        <Textarea
                          id={`letter-format-${entry.key}`}
                          value={template[entry.key]}
                          onChange={(event) =>
                            setTemplateField(entry.key, event.target.value)
                          }
                          className="min-h-16"
                        />
                      ) : (
                        <Input
                          id={`letter-format-${entry.key}`}
                          value={template[entry.key]}
                          onChange={(event) =>
                            setTemplateField(entry.key, event.target.value)
                          }
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {isLmsEnabled ? (
              <div className="mx-auto mb-3 max-w-3xl space-y-3 rounded-xl border border-border bg-card p-4">
                <p className="text-body-s font-medium">
                  LMS registration
                  {lmsOptionsQuery.data?.departmentName
                    ? ` (${lmsOptionsQuery.data.departmentName})`
                    : ""}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={lmsRecipientId}>Recipient</Label>
                    <Input
                      id={lmsRecipientId}
                      value={recipientForLms}
                      maxLength={200}
                      onChange={(event) => setLmsRecipient(event.target.value)}
                      disabled={registerLms.isPending}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={lmsAttentionId}>Attention</Label>
                    <Input
                      id={lmsAttentionId}
                      value={lmsAttention}
                      maxLength={200}
                      onChange={(event) => setLmsAttention(event.target.value)}
                      placeholder="Optional"
                      disabled={registerLms.isPending}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor={lmsSubjectId}>Subject</Label>
                    <Input
                      id={lmsSubjectId}
                      value={subjectForLms}
                      maxLength={300}
                      onChange={(event) => setLmsSubject(event.target.value)}
                      disabled={registerLms.isPending}
                    />
                  </div>
                  <LmsChoiceSelect
                    id={lmsPersonSelectId}
                    label="Assigned person"
                    value={lmsPersonId}
                    onChange={setLmsPersonId}
                    choices={(lmsPeopleQuery.data?.people ?? []).map((person) => ({
                      value: String(person.id),
                      label: person.name,
                    }))}
                    placeholder={
                      lmsPeopleQuery.isError ? "Could not load LMS people" : "Choose a person"
                    }
                    disabled={!lmsPeopleQuery.data || registerLms.isPending}
                  />
                  <LmsChoiceSelect
                    id={lmsPriorityId}
                    label="Priority"
                    value={priorityForLms}
                    onChange={setLmsPriority}
                    choices={lmsOptionsQuery.data?.priorities ?? []}
                    placeholder={
                      lmsOptionsQuery.isError ? "Could not load LMS choices" : "Loading…"
                    }
                    disabled={!lmsOptionsQuery.data || registerLms.isPending}
                  />
                  <LmsChoiceSelect
                    id={lmsLetterTypeId}
                    label="Letter type"
                    value={letterTypeForLms}
                    onChange={setLmsLetterType}
                    choices={lmsOptionsQuery.data?.letterTypes ?? []}
                    placeholder={
                      lmsOptionsQuery.isError ? "Could not load LMS choices" : "Loading…"
                    }
                    disabled={!lmsOptionsQuery.data || registerLms.isPending}
                  />
                  <div className="flex items-end">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={handleRegisterLms}
                      disabled={!canRequestLmsNumber}
                    >
                      {registerLms.isPending ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <Hash />
                      )}
                      Get LMS number
                    </Button>
                  </div>
                </div>
                {lmsLetter?.takesPdf ? (
                  <div className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-body-s" role="status">
                      {isBuildingLmsPdf || attachLms.isPending
                        ? `Attaching the PDF to ${lmsLetter.referenceNo}…`
                        : lmsAttachedName
                          ? `PDF attached to ${lmsLetter.referenceNo} in LMS.`
                          : attachLms.isError
                            ? `The PDF did not reach LMS. Press Attach to LMS to try again.`
                            : `${lmsLetter.referenceNo} has no PDF from this screen yet.`}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleAttachToLms()}
                      disabled={isBuildingLmsPdf || attachLms.isPending}
                    >
                      {isBuildingLmsPdf || attachLms.isPending ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <Paperclip />
                      )}
                      {lmsAttachedName ? "Attach again" : "Attach to LMS"}
                    </Button>
                  </div>
                ) : null}
                <p className="text-body-xxs text-muted-foreground">
                  LMS sets the department, today&apos;s date and the first status.
                </p>
              </div>
            ) : null}

            <div className="mx-auto mb-5 grid max-w-3xl gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor={dateId}>ቀን / Date</Label>
                <EthiopianDatePicker
                  id={dateId}
                  value={values.date}
                  onChange={(formatted) => setField("date", formatted)}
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

            <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={copyToggleId}
                  checked={printWithCopy}
                  onCheckedChange={(checked) => setPrintWithCopy(checked === true)}
                />
                <Label htmlFor={copyToggleId} className="cursor-pointer text-body-xs">
                  Print with copy
                </Label>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Switch
                    id={signatureToggleId}
                    checked={showSignature}
                    onCheckedChange={setShowSignature}
                  />
                  <Label
                    htmlFor={signatureToggleId}
                    className="cursor-pointer text-body-xs"
                  >
                    Show signature
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id={stampToggleId}
                    checked={showStamp}
                    onCheckedChange={setShowStamp}
                  />
                  <Label
                    htmlFor={stampToggleId}
                    className="cursor-pointer text-body-xs"
                  >
                    Show stamp
                  </Label>
                </div>
              </div>
            </div>

            <div className="flex justify-center pb-2">
              <LetterSheet
                values={values}
                template={template}
                onChange={setField}
                onChangeLine={setLine}
                onTemplateChange={setTemplateField}
                showStamp={showStamp}
                showSignature={showSignature}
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
              <LetterSheet
                values={values}
                template={template}
                showStamp={showStamp}
                showSignature={showSignature}
                sheetRef={pdfSheetRef}
              />
              {printWithCopy ? (
                <LetterSheet
                  values={values}
                  template={template}
                  showStamp={showStamp}
                  showSignature={showSignature}
                  hideLetterhead
                  sheetRef={copySheetRef}
                />
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
