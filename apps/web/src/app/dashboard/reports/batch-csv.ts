import {
  MAX_IMPORT_ROWS,
  sumLotBreakdown,
  type BatchImportRow,
  type BatchStatus,
} from "@auctionreport/api/batches";

export const BATCH_CSV_HEADERS = [
  "name",
  "totalLots",
  "approvedLots",
  "rejectedLots",
  "lotsWithoutBidder",
  "totalRevenue",
  "status",
] as const;

type BatchCsvHeader = (typeof BATCH_CSV_HEADERS)[number];

export const BATCH_CSV_TEMPLATE = [
  BATCH_CSV_HEADERS.join(","),
  "March auction,120,98,15,7,45230.50,Open",
  "April auction,85,70,10,5,31800.00,Closed",
].join("\n");

export const MAX_CSV_FILE_BYTES = 512 * 1024;

/** Editable string values for one CSV row. */
type BatchCsvRowValues = Record<BatchCsvHeader, string>;

type ValidatedBatchCsvRow = {
  data: BatchImportRow | null;
  errors: string[];
};

export type ParsedBatchCsvRow = ValidatedBatchCsvRow & {
  line: number;
};

export type BatchCsvParseResult = {
  fileErrors: string[];
  rows: ParsedBatchCsvRow[];
};

const HEADER_ALIASES: Record<string, BatchCsvHeader> = {
  name: "name",
  batchname: "name",
  totallots: "totalLots",
  approvedlots: "approvedLots",
  rejectedlots: "rejectedLots",
  lotswithoutbidder: "lotsWithoutBidder",
  nobidder: "lotsWithoutBidder",
  lotsnobidder: "lotsWithoutBidder",
  totalrevenue: "totalRevenue",
  revenue: "totalRevenue",
  status: "status",
  bidtype: "status",
};

function normalizeHeader(header: string): BatchCsvHeader | null {
  const key = header.trim().toLowerCase().replace(/[\s_-]+/g, "");
  return HEADER_ALIASES[key] ?? null;
}

/** Minimal RFC-4180 style parser: quoted fields, escaped quotes, CRLF. */
function parseCsv(text: string): { rows: string[][]; error: string | null } {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];

    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  row.push(field);
  rows.push(row);

  return {
    rows: rows.filter((cells) => cells.some((cell) => cell.trim() !== "")),
    error: inQuotes ? "The file has an unclosed quote." : null,
  };
}

function parseCount(raw: string, label: string, errors: string[]) {
  if (!raw) {
    errors.push(`${label} is required.`);
    return 0;
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value < 0) {
    errors.push(`${label} must be a whole number of 0 or more (got "${raw}").`);
    return 0;
  }

  return value;
}

function parseAmount(raw: string, errors: string[]) {
  if (!raw) {
    errors.push("totalRevenue is required.");
    return 0;
  }

  const value = Number(raw);

  if (!Number.isFinite(value) || value < 0) {
    errors.push(`totalRevenue must be 0 or more (got "${raw}").`);
    return 0;
  }

  return value;
}

function parseStatus(raw: string, errors: string[]): BatchStatus {
  if (!raw) {
    errors.push("status is required (Open or Closed).");
    return "open";
  }

  const normalized = raw.toLowerCase();

  if (normalized === "open" || normalized === "closed") {
    return normalized;
  }

  errors.push(`status must be Open or Closed (got "${raw}").`);
  return "open";
}

/**
 * Validates one row of string values. Kept internal so the parsed row always
 * carries both its errors and the normalized data when it is valid.
 */
function validateBatchCsvRow(values: BatchCsvRowValues): ValidatedBatchCsvRow {
  const errors: string[] = [];
  const name = values.name.trim();

  if (!name) {
    errors.push("name is required.");
  } else if (name.length > 120) {
    errors.push("name must be 120 characters or fewer.");
  }

  const totalLots = parseCount(values.totalLots.trim(), "totalLots", errors);
  const approvedLots = parseCount(values.approvedLots.trim(), "approvedLots", errors);
  const rejectedLots = parseCount(values.rejectedLots.trim(), "rejectedLots", errors);
  const lotsWithoutBidder = parseCount(
    values.lotsWithoutBidder.trim(),
    "lotsWithoutBidder",
    errors,
  );
  const totalRevenue = parseAmount(values.totalRevenue.trim(), errors);
  const status = parseStatus(values.status.trim(), errors);

  if (errors.length === 0) {
    const accounted = sumLotBreakdown({
      approvedLots,
      rejectedLots,
      lotsWithoutBidder,
    });

    if (accounted !== totalLots) {
      errors.push(
        `approvedLots + rejectedLots + lotsWithoutBidder (${accounted}) must equal totalLots (${totalLots}).`,
      );
    }
  }

  return {
    errors,
    data:
      errors.length === 0
        ? {
            name,
            totalLots,
            approvedLots,
            rejectedLots,
            lotsWithoutBidder,
            totalRevenue,
            status,
          }
        : null,
  };
}

/**
 * Validates a batch CSV file end to end. Header problems are file-level errors;
 * row problems are returned with the row values so the user can fix them inline.
 */
export function parseBatchCsv(text: string): BatchCsvParseResult {
  const { rows, error } = parseCsv(text);

  if (error) {
    return { fileErrors: [error], rows: [] };
  }

  if (rows.length === 0) {
    return { fileErrors: ["The file is empty."], rows: [] };
  }

  const [headerRow, ...dataRows] = rows;
  const columns = headerRow.map(normalizeHeader);
  const fileErrors: string[] = [];
  const missing = BATCH_CSV_HEADERS.filter((header) => !columns.includes(header));
  const unknown = headerRow.filter(
    (header, index) => header.trim() !== "" && columns[index] === null,
  );

  if (missing.length > 0) {
    fileErrors.push(
      `Missing required column${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}.`,
    );
  }

  if (unknown.length > 0) {
    fileErrors.push(
      `Unknown column${unknown.length === 1 ? "" : "s"}: ${unknown.join(", ")}.`,
    );
  }

  if (dataRows.length === 0) {
    fileErrors.push("The file has no data rows.");
  }

  if (dataRows.length > MAX_IMPORT_ROWS) {
    fileErrors.push(`Import at most ${MAX_IMPORT_ROWS} rows at a time.`);
  }

  if (missing.length > 0) {
    return { fileErrors, rows: [] };
  }

  const columnIndex = new Map<BatchCsvHeader, number>();
  for (const header of BATCH_CSV_HEADERS) {
    columnIndex.set(header, columns.indexOf(header));
  }

  const parsedRows = dataRows.slice(0, MAX_IMPORT_ROWS).map((cells, index) => {
    const line = index + 2;
    const value = (header: BatchCsvHeader) =>
      (cells[columnIndex.get(header) ?? -1] ?? "").trim();
    const values = Object.fromEntries(
      BATCH_CSV_HEADERS.map((header) => [header, value(header)]),
    ) as BatchCsvRowValues;

    return { line, ...validateBatchCsvRow(values) };
  });

  return { fileErrors, rows: parsedRows };
}
