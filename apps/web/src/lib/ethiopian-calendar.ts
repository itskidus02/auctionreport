/**
 * Pure Ethiopian calendar conversion, formatting, and parsing utilities.
 *
 * Uses the standard Julian Day Number (JDN) formulas (Ethiopic epoch 1723856)
 * so output is completely deterministic across browsers, OS locales, and PDF
 * exports regardless of system ICU data.
 */

export type EthiopianDate = {
  year: number;
  /** 1-based month index (1 = Meskerem .. 13 = Pagume). */
  month: number;
  /** 1-based day of month (1..30 for months 1..12, 1..5/6 for Pagume). */
  day: number;
};

export type CalendarSystem = "ec" | "gc";

export type EthiopianDateFormat = "standard" | "formal" | "numeric";

export type GregorianDateFormat = "standard" | "long" | "numeric";

export type GregorianMonthInfo = {
  number: number;
  full: string;
  short: string;
};

export type GregorianWeekdayInfo = {
  index: number;
  short: string;
  full: string;
};

export type EthiopianMonthInfo = {
  number: number;
  amharic: string;
  english: string;
  shortEnglish: string;
};

export type EthiopianWeekdayInfo = {
  /** Matches Date.prototype.getDay() (0 = Sunday .. 6 = Saturday). */
  index: number;
  shortAmharic: string;
  fullAmharic: string;
  english: string;
};

const ETHIOPIC_EPOCH_JDN = 1723856;

export const ETHIOPIAN_MONTHS: readonly EthiopianMonthInfo[] = [
  { number: 1, amharic: "መስከረም", english: "Meskerem", shortEnglish: "Mes" },
  { number: 2, amharic: "ጥቅምት", english: "Tikimt", shortEnglish: "Tik" },
  { number: 3, amharic: "ኅዳር", english: "Hidar", shortEnglish: "Hid" },
  { number: 4, amharic: "ታኅሣሥ", english: "Tahsas", shortEnglish: "Tah" },
  { number: 5, amharic: "ጥር", english: "Tir", shortEnglish: "Tir" },
  { number: 6, amharic: "የካቲት", english: "Yekatit", shortEnglish: "Yek" },
  { number: 7, amharic: "መጋቢት", english: "Megabit", shortEnglish: "Meg" },
  { number: 8, amharic: "ሚያዝያ", english: "Miazia", shortEnglish: "Mia" },
  { number: 9, amharic: "ግንቦት", english: "Ginbot", shortEnglish: "Gin" },
  { number: 10, amharic: "ሰኔ", english: "Sene", shortEnglish: "Sen" },
  { number: 11, amharic: "ሐምሌ", english: "Hamle", shortEnglish: "Ham" },
  { number: 12, amharic: "ነሐሴ", english: "Nehase", shortEnglish: "Neh" },
  { number: 13, amharic: "ጳጉሜን", english: "Pagume", shortEnglish: "Pag" },
] as const;

export const ETHIOPIAN_WEEKDAYS: readonly EthiopianWeekdayInfo[] = [
  { index: 0, shortAmharic: "እሑ", fullAmharic: "እሑድ", english: "Sunday" },
  { index: 1, shortAmharic: "ሰኞ", fullAmharic: "ሰኞ", english: "Monday" },
  { index: 2, shortAmharic: "ማክ", fullAmharic: "ማክሰኞ", english: "Tuesday" },
  { index: 3, shortAmharic: "ረቡ", fullAmharic: "ረቡዕ", english: "Wednesday" },
  { index: 4, shortAmharic: "ሐሙ", fullAmharic: "ሐሙስ", english: "Thursday" },
  { index: 5, shortAmharic: "ዓር", fullAmharic: "ዓርብ", english: "Friday" },
  { index: 6, shortAmharic: "ቅዳ", fullAmharic: "ቅዳሜ", english: "Saturday" },
] as const;

export const ETHIOPIAN_DATE_FORMAT_OPTIONS: readonly {
  id: EthiopianDateFormat;
  label: string;
}[] = [
  { id: "standard", label: "Standard" },
  { id: "formal", label: "Formal" },
  { id: "numeric", label: "Numeric" },
] as const;

export const GREGORIAN_MONTHS: readonly GregorianMonthInfo[] = [
  { number: 1, full: "January", short: "Jan" },
  { number: 2, full: "February", short: "Feb" },
  { number: 3, full: "March", short: "Mar" },
  { number: 4, full: "April", short: "Apr" },
  { number: 5, full: "May", short: "May" },
  { number: 6, full: "June", short: "Jun" },
  { number: 7, full: "July", short: "Jul" },
  { number: 8, full: "August", short: "Aug" },
  { number: 9, full: "September", short: "Sep" },
  { number: 10, full: "October", short: "Oct" },
  { number: 11, full: "November", short: "Nov" },
  { number: 12, full: "December", short: "Dec" },
] as const;

export const GREGORIAN_WEEKDAYS: readonly GregorianWeekdayInfo[] = [
  { index: 0, short: "Su", full: "Sunday" },
  { index: 1, short: "Mo", full: "Monday" },
  { index: 2, short: "Tu", full: "Tuesday" },
  { index: 3, short: "We", full: "Wednesday" },
  { index: 4, short: "Th", full: "Thursday" },
  { index: 5, short: "Fr", full: "Friday" },
  { index: 6, short: "Sa", full: "Saturday" },
] as const;

export const GREGORIAN_DATE_FORMAT_OPTIONS: readonly {
  id: GregorianDateFormat;
  label: string;
}[] = [
  { id: "standard", label: "Standard" },
  { id: "long", label: "Long" },
  { id: "numeric", label: "Numeric" },
] as const;

const GREGORIAN_MONTH_ALIASES: ReadonlyMap<string, number> = new Map(
  GREGORIAN_MONTHS.flatMap((month) => [
    [month.full.toLowerCase(), month.number],
    [month.short.toLowerCase(), month.number],
    ...(month.number === 9 ? [["sept", 9] as const] : []),
  ]),
);

// Common spelling variants accepted when parsing manually edited letter dates.
const MONTH_ALIASES: ReadonlyMap<string, number> = new Map([
  ["መስከረም", 1],
  ["ጥቅምት", 2],
  ["ኅዳር", 3],
  ["ህዳር", 3],
  ["ታኅሣሥ", 4],
  ["ታህሳስ", 4],
  ["ታኅሳስ", 4],
  ["ታህሣሥ", 4],
  ["ጥር", 5],
  ["የካቲት", 6],
  ["መጋቢት", 7],
  ["ሚያዝያ", 8],
  ["ሚያዚያ", 8],
  ["ግንቦት", 9],
  ["ሰኔ", 10],
  ["ሐምሌ", 11],
  ["ሀምሌ", 11],
  ["ነሐሴ", 12],
  ["ነሀሴ", 12],
  ["ጳጉሜን", 13],
  ["ጳጉሜ", 13],
  ["ጳግሜን", 13],
  ["ጳግሜ", 13],
]);

const GREGORIAN_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const GREGORIAN_WEEKDAYS_SHORT = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

const EVANGELISTS = [
  { amharic: "ዮሐንስ", english: "John" },
  { amharic: "ማቴዎስ", english: "Matthew" },
  { amharic: "ማርቆስ", english: "Mark" },
  { amharic: "ሉቃስ", english: "Luke" },
] as const;

export function getEthiopianMonthInfo(month: number): EthiopianMonthInfo {
  const index = Math.min(Math.max(month, 1), 13) - 1;
  return ETHIOPIAN_MONTHS[index]!;
}

/** Ethiopian leap years satisfy `year % 4 === 3` (Zemene Lukas), giving Pagume 6 days. */
export function isEthiopianLeapYear(year: number): boolean {
  return ((year % 4) + 4) % 4 === 3;
}

export function getEthiopianEvangelist(year: number): {
  amharic: string;
  english: string;
} {
  return EVANGELISTS[((year % 4) + 4) % 4]!;
}

export function getEthiopianDaysInMonth(year: number, month: number): number {
  if (month === 13) {
    return isEthiopianLeapYear(year) ? 6 : 5;
  }
  return 30;
}

export function gregorianToJdn(
  year: number,
  month: number,
  day: number,
): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): {
  year: number;
  month: number;
  day: number;
} {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function ethiopianToJdn(date: EthiopianDate): number {
  return (
    ETHIOPIC_EPOCH_JDN +
    365 +
    365 * (date.year - 1) +
    Math.floor(date.year / 4) +
    30 * date.month +
    date.day -
    31
  );
}

export function jdnToEthiopian(jdn: number): EthiopianDate {
  const r = (((jdn - ETHIOPIC_EPOCH_JDN) % 1461) + 1461) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIC_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

/** Converts a local JavaScript Date into its corresponding Ethiopian date. */
export function gregorianToEthiopian(date: Date): EthiopianDate {
  const jdn = gregorianToJdn(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
  );
  return jdnToEthiopian(jdn);
}

/** Converts an Ethiopian date into a local midnight JavaScript Date. */
export function ethiopianToGregorian(date: EthiopianDate): Date {
  const { year, month, day } = jdnToGregorian(ethiopianToJdn(date));
  return new Date(year, month - 1, day);
}

export function getTodayEthiopian(): EthiopianDate {
  return gregorianToEthiopian(new Date());
}

export function isSameEthiopianDate(
  a: EthiopianDate | null | undefined,
  b: EthiopianDate | null | undefined,
): boolean {
  if (!a || !b) return false;
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/** Day of week matching Date.prototype.getDay() (0 = Sunday .. 6 = Saturday). */
export function getEthiopianDayOfWeek(date: EthiopianDate): number {
  return (ethiopianToJdn(date) + 1) % 7;
}

export function shiftEthiopianMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const total = year * 13 + (month - 1) + delta;
  const nextYear = Math.floor(total / 13);
  const nextMonth = ((total % 13) + 13) % 13 + 1;
  return { year: nextYear, month: nextMonth };
}

export function clampEthiopianDay(
  year: number,
  month: number,
  day: number,
): number {
  return Math.min(Math.max(day, 1), getEthiopianDaysInMonth(year, month));
}

export function isValidEthiopianDate(date: EthiopianDate): boolean {
  if (
    !Number.isInteger(date.year) ||
    !Number.isInteger(date.month) ||
    !Number.isInteger(date.day)
  ) {
    return false;
  }
  if (date.month < 1 || date.month > 13) return false;
  return date.day >= 1 && date.day <= getEthiopianDaysInMonth(date.year, date.month);
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Formats an Ethiopian date for official letters using Latin digits so output
 * matches the Power Geez Unicode template cleanly on every computer.
 */
export function formatEthiopianDate(
  date: EthiopianDate,
  format: EthiopianDateFormat = "standard",
): string {
  const monthInfo = getEthiopianMonthInfo(date.month);
  if (format === "formal") {
    return `${monthInfo.amharic} ${date.day} ቀን ${date.year} ዓ.ም`;
  }
  if (format === "numeric") {
    return `${pad2(date.day)}/${pad2(date.month)}/${date.year} ዓ.ም`;
  }
  return `${date.day} ${monthInfo.amharic} ${date.year}`;
}

/** Parses any of the supported Ethiopian date strings back into structured parts. */
export function parseEthiopianDate(
  input: string,
): { date: EthiopianDate; format: EthiopianDateFormat } | null {
  const trimmed = input.trim().replace(/\s+/g, " ");
  if (!trimmed) return null;

  // Numeric format: DD/MM/YYYY [ዓ.ም] or DD-MM-YYYY
  const numericMatch = trimmed.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{3,4})(?:\s*ዓ\.?ም\.?)?$/,
  );
  if (numericMatch) {
    const day = Number(numericMatch[1]);
    const month = Number(numericMatch[2]);
    const year = Number(numericMatch[3]);
    const date = { year, month, day };
    if (isValidEthiopianDate(date)) {
      return { date, format: "numeric" };
    }
    return null;
  }

  // Formal format: ወር ቀን [ቀን] YYYY [ዓ.ም]
  const formalMatch = trimmed.match(
    /^([\u1200-\u137F]+)\s+(\d{1,2})(?:\s*ቀን)?\s+(\d{3,4})(?:\s*ዓ\.?ም\.?)?$/,
  );
  if (formalMatch) {
    const month = MONTH_ALIASES.get(formalMatch[1]!);
    const day = Number(formalMatch[2]);
    const year = Number(formalMatch[3]);
    if (month) {
      const date = { year, month, day };
      if (isValidEthiopianDate(date)) {
        return { date, format: "formal" };
      }
    }
    return null;
  }

  // Standard format: DD ወር YYYY [ዓ.ም]
  const standardMatch = trimmed.match(
    /^(\d{1,2})\s+([\u1200-\u137F]+)\s+(\d{3,4})(?:\s*ዓ\.?ም\.?)?$/,
  );
  if (standardMatch) {
    const day = Number(standardMatch[1]);
    const month = MONTH_ALIASES.get(standardMatch[2]!);
    const year = Number(standardMatch[3]);
    if (month) {
      const date = { year, month, day };
      if (isValidEthiopianDate(date)) {
        return { date, format: "standard" };
      }
    }
    return null;
  }

  return null;
}

export function formatGregorianFull(date: Date): string {
  const weekday = GREGORIAN_WEEKDAYS_SHORT[date.getDay()]!;
  const month = GREGORIAN_MONTHS_SHORT[date.getMonth()]!;
  return `${weekday}, ${month} ${date.getDate()}, ${date.getFullYear()}`;
}

export function formatGregorianMonthShort(date: Date): string {
  return GREGORIAN_MONTHS_SHORT[date.getMonth()]!;
}

/** Returns the Gregorian span covered by an Ethiopian month, e.g. "Dec 10, 2026 – Jan 8, 2027". */
export function formatGregorianMonthRange(
  ethYear: number,
  ethMonth: number,
): string {
  const start = ethiopianToGregorian({ year: ethYear, month: ethMonth, day: 1 });
  const end = ethiopianToGregorian({
    year: ethYear,
    month: ethMonth,
    day: getEthiopianDaysInMonth(ethYear, ethMonth),
  });
  const startMonth = GREGORIAN_MONTHS_SHORT[start.getMonth()]!;
  const endMonth = GREGORIAN_MONTHS_SHORT[end.getMonth()]!;

  if (start.getFullYear() !== end.getFullYear()) {
    return `${startMonth} ${start.getDate()}, ${start.getFullYear()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
  }
  if (start.getMonth() !== end.getMonth()) {
    return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
  }
  return `${startMonth} ${start.getDate()}–${end.getDate()}, ${end.getFullYear()}`;
}

export function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getGregorianDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getGregorianMonthInfo(month: number): GregorianMonthInfo {
  const index = Math.min(Math.max(month, 1), 12) - 1;
  return GREGORIAN_MONTHS[index]!;
}

export function shiftGregorianMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (((total % 12) + 12) % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

export function isSameGregorianDate(
  a: Date | null | undefined,
  b: Date | null | undefined,
): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Formats a Gregorian date cleanly for official letters. */
export function formatGregorianDate(
  date: Date,
  format: GregorianDateFormat = "standard",
): string {
  const month = getGregorianMonthInfo(date.getMonth() + 1);
  if (format === "long") {
    return `${month.full} ${date.getDate()}, ${date.getFullYear()}`;
  }
  if (format === "numeric") {
    return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
  }
  return `${month.short} ${date.getDate()}, ${date.getFullYear()}`;
}

function isValidGregorianYmd(year: number, month: number, day: number): boolean {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return false;
  }
  if (year < 1 || month < 1 || month > 12) return false;
  return day >= 1 && day <= getGregorianDaysInMonth(year, month);
}

/** Parses supported Gregorian date strings back into a local Date. */
export function parseGregorianDate(
  input: string,
): { date: Date; format: GregorianDateFormat } | null {
  const trimmed = input.trim().replace(/\s+/g, " ");
  if (!trimmed) return null;

  // Numeric format without ዓ.ም suffix: DD/MM/YYYY or DD-MM-YYYY
  const numericMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (numericMatch) {
    const day = Number(numericMatch[1]);
    const month = Number(numericMatch[2]);
    const year = Number(numericMatch[3]);
    if (isValidGregorianYmd(year, month, day)) {
      return { date: new Date(year, month - 1, day), format: "numeric" };
    }
    return null;
  }

  // Month Day, Year (e.g. "Dec 28, 2026" or "December 28, 2026")
  const mdyMatch = trimmed.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (mdyMatch) {
    const monthName = mdyMatch[1]!.toLowerCase();
    const month = GREGORIAN_MONTH_ALIASES.get(monthName);
    const day = Number(mdyMatch[2]);
    const year = Number(mdyMatch[3]);
    if (month && isValidGregorianYmd(year, month, day)) {
      const monthInfo = getGregorianMonthInfo(month);
      const format: GregorianDateFormat =
        monthName === monthInfo.full.toLowerCase() ? "long" : "standard";
      return { date: new Date(year, month - 1, day), format };
    }
    return null;
  }

  // Day Month Year (e.g. "28 Dec 2026" or "28 December 2026")
  const dmyMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const monthName = dmyMatch[2]!.toLowerCase();
    const month = GREGORIAN_MONTH_ALIASES.get(monthName);
    const year = Number(dmyMatch[3]);
    if (month && isValidGregorianYmd(year, month, day)) {
      const monthInfo = getGregorianMonthInfo(month);
      const format: GregorianDateFormat =
        monthName === monthInfo.full.toLowerCase() ? "long" : "standard";
      return { date: new Date(year, month - 1, day), format };
    }
    return null;
  }

  return null;
}

/** Returns the Ethiopian span covered by a Gregorian month, e.g. "ኅዳር 22 – ታኅሣሥ 22, 2019". */
export function formatEthiopianMonthRangeForGregorian(
  gregYear: number,
  gregMonth: number,
): string {
  const start = gregorianToEthiopian(new Date(gregYear, gregMonth - 1, 1));
  const end = gregorianToEthiopian(
    new Date(gregYear, gregMonth - 1, getGregorianDaysInMonth(gregYear, gregMonth)),
  );
  const startMonth = getEthiopianMonthInfo(start.month).amharic;
  const endMonth = getEthiopianMonthInfo(end.month).amharic;

  if (start.year !== end.year) {
    return `${startMonth} ${start.day}, ${start.year} – ${endMonth} ${end.day}, ${end.year}`;
  }
  if (start.month !== end.month) {
    return `${startMonth} ${start.day} – ${endMonth} ${end.day}, ${end.year}`;
  }
  return `${startMonth} ${start.day}–${end.day}, ${end.year}`;
}

export type ParsedLetterDate = {
  calendar: CalendarSystem;
  ethiopian: EthiopianDate;
  gregorian: Date;
  ecFormat?: EthiopianDateFormat;
  gcFormat?: GregorianDateFormat;
};

/**
 * Parses either an Ethiopian or Gregorian letter date string, preferring
 * explicit calendar cues (Amharic month names / `ዓ.ም` suffix vs English month
 * names) and keeping numeric `DD/MM/YYYY` unambiguous (`ዓ.ም` = E.C., bare = G.C.
 * unless month is 13).
 */
export function parseLetterDate(input: string): ParsedLetterDate | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const hasEthiopicScript = /[\u1200-\u137F]/.test(trimmed);
  if (hasEthiopicScript) {
    const ec = parseEthiopianDate(trimmed);
    if (!ec) return null;
    return {
      calendar: "ec",
      ethiopian: ec.date,
      gregorian: ethiopianToGregorian(ec.date),
      ecFormat: ec.format,
    };
  }

  const gc = parseGregorianDate(trimmed);
  if (gc) {
    return {
      calendar: "gc",
      gregorian: gc.date,
      ethiopian: gregorianToEthiopian(gc.date),
      gcFormat: gc.format,
    };
  }

  // Fallback for bare numeric Pagume (e.g. "05/13/2018")
  const ecFallback = parseEthiopianDate(trimmed);
  if (ecFallback) {
    return {
      calendar: "ec",
      ethiopian: ecFallback.date,
      gregorian: ethiopianToGregorian(ecFallback.date),
      ecFormat: ecFallback.format,
    };
  }

  return null;
}
