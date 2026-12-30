/**
 * Writes a birr amount out in Amharic words, for the bracket after a figure
 * on a letter, e.g. 6100 → "ስድስት ሺህ አንድ መቶ ብር".
 *
 * Safe to import from client components: no server-only imports.
 */

const ONES = ["", "አንድ", "ሁለት", "ሦስት", "አራት", "አምስት", "ስድስት", "ሰባት", "ስምንት", "ዘጠኝ"];
const TENS = ["", "አስር", "ሃያ", "ሰላሳ", "አርባ", "ሃምሳ", "ስልሳ", "ሰባ", "ሰማንያ", "ዘጠና"];
// Each step is a thousand times the last.
const SCALES = ["", "ሺህ", "ሚሊዮን", "ቢሊዮን"];

/** Words for 1–999. */
function underThousand(value: number): string {
  const hundreds = Math.floor(value / 100);
  const tens = Math.floor((value % 100) / 10);
  const ones = value % 10;
  const words: string[] = [];
  if (hundreds) words.push(ONES[hundreds]!, "መቶ");
  if (tens === 1) {
    // 11–19 are "አስራ" + the unit: 15 → አስራ አምስት.
    words.push(ones ? `አስራ ${ONES[ones]}` : TENS[1]!);
  } else {
    if (tens) words.push(TENS[tens]!);
    if (ones) words.push(ONES[ones]!);
  }
  return words.join(" ");
}

/** Words for a whole number from 0 up to (not including) a trillion. */
export function integerToAmharicWords(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value >= 1e12) return "";
  if (value === 0) return "ዜሮ";
  const groups: string[] = [];
  let rest = value;
  let scale = 0;
  while (rest > 0) {
    const group = rest % 1000;
    if (group) {
      groups.unshift([underThousand(group), SCALES[scale]].filter(Boolean).join(" "));
    }
    rest = Math.floor(rest / 1000);
    scale += 1;
  }
  return groups.join(" ");
}

/**
 * Birr and santim in words: 6100 → "ስድስት ሺህ አንድ መቶ ብር",
 * 25.5 → "ሃያ አምስት ብር ከሃምሳ ሳንቲም". Returns "" for anything that isn't a
 * non-negative amount under a trillion birr.
 */
export function birrToAmharicWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return "";
  const totalSantim = Math.round(amount * 100);
  const birr = Math.floor(totalSantim / 100);
  const santim = totalSantim % 100;
  const birrWords = integerToAmharicWords(birr);
  if (!birrWords) return "";
  if (!santim) return `${birrWords} ብር`;
  if (!birr) return `${integerToAmharicWords(santim)} ሳንቲም`;
  return `${birrWords} ብር ከ${integerToAmharicWords(santim)} ሳንቲም`;
}

/**
 * Reads an amount as typed on the letter ("6,100", "1 250 000.50", "6,100 ብር")
 * and returns it in words, or "" when it isn't a plain amount.
 */
export function birrTextToAmharicWords(text: string): string {
  const cleaned = text.replace(/ብር/g, "").replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return "";
  return birrToAmharicWords(Number(cleaned));
}

/**
 * The words to show after an amount changes: they follow the new amount while
 * they still match the old one, and stay as typed once someone wrote their own.
 */
export function wordsAfterAmountChange(
  previousAmount: string,
  previousWords: string,
  nextAmount: string,
): string {
  return previousWords === birrTextToAmharicWords(previousAmount)
    ? birrTextToAmharicWords(nextAmount)
    : previousWords;
}

/**
 * The words are written in birr, so only a birr amount gets them filled in.
 * An empty currency counts as birr, the letter's default.
 */
export function isBirrCurrency(currency: string): boolean {
  return ["", "ብር", "etb", "birr"].includes(currency.trim().toLowerCase());
}
