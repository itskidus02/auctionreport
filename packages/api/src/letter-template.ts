import { z } from "zod";

export const LETTER_TEMPLATE_KEY = "bid-document-letter";
export const LETTER_TEMPLATES_COLLECTION = "letterTemplates";

/**
 * Editable wording of the bid-document letter. Defaults match
 * apps/web/Letterformat.md; the browser lets users customize and save a shared
 * format instead of editing the markdown file.
 */
export const letterTemplateSchema = z.object({
  dateLabel: z.string().max(120),
  refNoLabel: z.string().max(120),
  recipientPrefix: z.string().max(200),
  recipientSuffix: z.string().max(200),
  subject: z.string().max(300),
  bodyIntro: z.string().max(400),
  bodyBranchSuffix: z.string().max(400),
  bodyAfterTender: z.string().max(120),
  bodyAfterDocumentCount: z.string().max(800),
  lineOpen: z.string().max(40),
  lineClose: z.string().max(120),
  totalPrefix: z.string().max(300),
  totalSuffix: z.string().max(800),
  greeting: z.string().max(200),
  signerName: z.string().max(200),
  signerTitle: z.string().max(200),
});

export type LetterTemplate = z.infer<typeof letterTemplateSchema>;

export const DEFAULT_LETTER_TEMPLATE: LetterTemplate = {
  dateLabel: "ቀን፡",
  refNoLabel: "ቁጥር፡",
  recipientPrefix: "ለ ጉሙሩክ ኮሚሽን",
  recipientSuffix: "ቅርንጫፍ ጽ/ቤት",
  subject: "ጉዳዩ፦ የጨረታ ሰነድ ሽያጭን ይመለከታል",
  bodyIntro: "በርዕሱ ለመግለፅ እንደተሞከረው",
  bodyBranchSuffix: "ቅርንጫፍ ጽ/ቤት የጨረታ ቁጥር",
  bodyAfterTender: "፣",
  bodyAfterDocumentCount:
    "የጨረታ ሰነድ በኦክሽን ኢትዮጵያ ፕላትፎርም ላይ የተሸጠ ሲሆን የጨረታ ቁጥር፦",
  lineOpen: "(",
  lineClose: "ብር)",
  totalPrefix: "አጠቃላይ ሽያጭ ብር",
  totalSuffix:
    "በቅርንጫፍ ጽ/ቤቱ ስም ገቢ አድርገን የባንክ ስሊፕ ከዚህ ደብዳቤ ጋር አባሪ አድርገን የላክን መሆኑን በአክብሮት እንገልፃለን።",
  greeting: "ከሰላምታ ጋር",
  signerName: "ዮሴፍ አንኩ",
  signerTitle: "ዋና ስራ አስኪያጅ",
};

export const LETTER_TEMPLATE_FIELDS: Array<{
  key: keyof LetterTemplate;
  label: string;
  multiline?: boolean;
}> = [
  { key: "dateLabel", label: "Date label (ቀን፡)" },
  { key: "refNoLabel", label: "Ref No. label (ቁጥር፡)" },
  { key: "recipientPrefix", label: "Recipient — commission name" },
  { key: "recipientSuffix", label: "Recipient — branch office" },
  { key: "subject", label: "Subject line" },
  { key: "bodyIntro", label: "Body — opening phrase" },
  { key: "bodyBranchSuffix", label: "Body — before tender number" },
  { key: "bodyAfterTender", label: "Body — after tender number" },
  {
    key: "bodyAfterDocumentCount",
    label: "Body — after bid document count",
    multiline: true,
  },
  { key: "lineOpen", label: "Batch line — opening bracket" },
  { key: "lineClose", label: "Batch line — closing bracket" },
  { key: "totalPrefix", label: "Total line — prefix" },
  { key: "totalSuffix", label: "Total line — closing sentence", multiline: true },
  { key: "greeting", label: "Closing greeting" },
  { key: "signerName", label: "Signer name" },
  { key: "signerTitle", label: "Signer title" },
];

// The letter addresses its recipient as "ለ …" ("to …") and opens its subject
// with "ጉዳዩ፦" ("Subject:"). LMS has its own Recipient and Subject fields, so
// those lead-in words are dropped from what goes there; the letter keeps them.
const RECIPIENT_LEAD_IN = /^\s*ለ(?:\s+|$)/u;
const SUBJECT_LEAD_IN = /^\s*ጉዳዩ\s*[፦፡:：\-–—]+\s*/u;

/** Recipient for LMS: the letter's recipient without the leading "ለ". */
export function lmsRecipientFromLetter(recipient: string): string {
  return recipient.replace(RECIPIENT_LEAD_IN, "").trim();
}

/** Subject for LMS: the letter's subject without the leading "ጉዳዩ፦". */
export function lmsSubjectFromLetter(subject: string): string {
  return subject.replace(SUBJECT_LEAD_IN, "").trim();
}

/** LMS's value for a letter sent digitally (the other type is HARDCOPY). */
export const LMS_DIGITAL_LETTER_TYPE = "DIGITAL";

/**
 * Only digital letters get the PDF attached in LMS; a hard-copy letter is
 * delivered on paper, so it needs no attachment.
 */
export function lmsLetterTakesPdf(letterType: string): boolean {
  return letterType.trim().toUpperCase() === LMS_DIGITAL_LETTER_TYPE;
}

/** Merges a saved document over defaults so older/incomplete formats stay valid. */
export function normalizeLetterTemplate(
  saved: Partial<LetterTemplate> | null | undefined,
): LetterTemplate {
  const template = { ...DEFAULT_LETTER_TEMPLATE };
  for (const key of Object.keys(DEFAULT_LETTER_TEMPLATE) as Array<
    keyof LetterTemplate
  >) {
    const value = saved?.[key];
    if (typeof value === "string") {
      template[key] = value;
    }
  }
  return template;
}
