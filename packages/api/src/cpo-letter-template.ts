import { z } from "zod";

export const CPO_LETTER_TEMPLATE_KEY = "cpo-forfeited-letter";

/**
 * Editable wording of the forfeited CPO letter. Defaults match
 * apps/web/CpoLetterformat.md; the browser lets users customize and save a
 * shared format instead of editing the markdown file.
 */
export const cpoLetterTemplateSchema = z.object({
  dateLabel: z.string().max(120),
  refNoLabel: z.string().max(120),
  recipientPrefix: z.string().max(200),
  recipientSuffix: z.string().max(200),
  subject: z.string().max(300),
  bodyIntro: z.string().max(400),
  bodyBranchSuffix: z.string().max(400),
  bodyAfterTender: z.string().max(800),
  linePrefix: z.string().max(200),
  lineMiddle: z.string().max(200),
  lineOpen: z.string().max(40),
  lineClose: z.string().max(120),
  totalPrefix: z.string().max(300),
  closingParagraph: z.string().max(1000),
  greeting: z.string().max(200),
  signerName: z.string().max(200),
  signerTitle: z.string().max(200),
});

export type CpoLetterTemplate = z.infer<typeof cpoLetterTemplateSchema>;

export const DEFAULT_CPO_LETTER_TEMPLATE: CpoLetterTemplate = {
  dateLabel: "ቀን፡",
  refNoLabel: "ቁጥር፡",
  recipientPrefix: "ለ ጉሙሩክ ኮሚሽን",
  recipientSuffix: "ቅርንጫፍ ጽ/ቤት",
  subject: "ጉዳዩ፦ ውርስን ይመለከታል",
  bodyIntro: "በርዕሱ ለመግለፅ እንደተሞክረው የ",
  bodyBranchSuffix: "ጉሙሩክ ቅርንጫፍ ጽ/ቤት የሃራጅ ጨረታ ቁጥር",
  bodyAfterTender:
    "በኦክሽን ኢትዮጵያ ፕላትፎርም ላይ የተካሄደ መሆኑ ይታወቃል፡፡ በዚሁ መሰረት፦",
  linePrefix: "በ መለያ ኮድ",
  lineMiddle: "ያስያዙት",
  lineOpen: "(",
  lineClose: ")",
  totalPrefix: "አጠቃላይ ሽያጭ ብር",
  closingParagraph:
    "እንዲወረስ በደብዳቤ ወይም በ ሲስተም በጠየቃችሁን መሰረት በድርጅታችሁ ቀጥታ አካውንት ገቢ ሆኖ የባንክ ስሊፑን ከዚህ ደብዳቤ ጋር አባሪ አድርገን የላክን መሆኑን በአክብሮት እንገልፃለን።",
  greeting: "ከሠላምታ ጋር",
  signerName: "ዮሴፍ አንኩ",
  signerTitle: "ዋና ስራ አስኪያጅ",
};

export const CPO_LETTER_TEMPLATE_FIELDS: Array<{
  key: keyof CpoLetterTemplate;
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
  {
    key: "bodyAfterTender",
    label: "Body — after tender number",
    multiline: true,
  },
  { key: "linePrefix", label: "CPO line — prefix (በ መለያ ኮድ)" },
  { key: "lineMiddle", label: "CPO line — before currency (ያስያዙት)" },
  { key: "lineOpen", label: "CPO line — opening bracket" },
  { key: "lineClose", label: "CPO line — closing bracket" },
  { key: "totalPrefix", label: "Total line — prefix" },
  {
    key: "closingParagraph",
    label: "Closing paragraph",
    multiline: true,
  },
  { key: "greeting", label: "Closing greeting" },
  { key: "signerName", label: "Signer name" },
  { key: "signerTitle", label: "Signer title" },
];

/** Merges a saved document over defaults so older/incomplete formats stay valid. */
export function normalizeCpoLetterTemplate(
  saved: Partial<CpoLetterTemplate> | null | undefined,
): CpoLetterTemplate {
  const template = { ...DEFAULT_CPO_LETTER_TEMPLATE };
  for (const key of Object.keys(DEFAULT_CPO_LETTER_TEMPLATE) as Array<
    keyof CpoLetterTemplate
  >) {
    const value = saved?.[key];
    if (typeof value === "string") {
      template[key] = value;
    }
  }
  return template;
}
