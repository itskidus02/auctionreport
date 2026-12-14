import {
  bidDocumentRevenue,
  isValidBidDocumentRevenue,
  type BidDocumentImportRow,
} from "@auctionreport/api/bid-document-batches";
import {
  BATCH_STATUSES,
  MAX_IMPORT_ROWS,
  type BatchStatus,
} from "@auctionreport/api/batches";

import { parseCsv } from "@/lib/csv";

export const BID_DOCUMENT_CSV_HEADERS = [
  "name",
  "totalPurchase",
  "bidType",
  "revenue",
] as const;

type BidDocumentCsvHeader = (typeof BID_DOCUMENT_CSV_HEADERS)[number];

export const BID_DOCUMENT_CSV_TEMPLATE = [
  BID_DOCUMENT_CSV_HEADERS.join(","),
  "March bid documents,5000,Open,500000",
  "April bid documents,3200,Closed,320000",
].join("\n");

export type ParsedBidDocumentCsvRow = {
  line: number;
  data: BidDocumentImportRow | null;
  errors: string[];
};

export type BidDocumentCsvParseResult = {
  fileErrors: string[];
  rows: ParsedBidDocumentCsvRow[];
};

const HEADER_ALIASES: Record<string, BidDocumentCsvHeader> = {
  name: "name",
  batchname: "name",
  totalpurchase: "totalPurchase",
  purchase: "totalPurchase",
  totalpurchaseprice: "totalPurchase",
  bidtype: "bidType",
  status: "bidType",
  revenue: "revenue",
};

function normalizeHeader(header: string): BidDocumentCsvHeader | null {
  const key = header.trim().toLowerCase().replace(/[\s_-]+/g, "");
  return HEADER_ALIASES[key] ?? null;
}

function parseAmount(raw: string, label: string, errors: string[]) {
  if (!raw) {
    errors.push(`${label} is required.`);
    return 0;
  }

  const value = Number(raw);

  if (!Number.isFinite(value) || value < 0) {
    errors.push(`${label} must be 0 or more (got "${raw}").`);
    return 0;
  }

  return value;
}

function parseStatus(raw: string, errors: string[]): BatchStatus {
  if (!raw) {
    errors.push("bidType is required (Open or Closed).");
    return "open";
  }

  const normalized = raw.toLowerCase();

  if ((BATCH_STATUSES as readonly string[]).includes(normalized)) {
    return normalized as BatchStatus;
  }

  errors.push(`bidType must be Open or Closed (got "${raw}").`);
  return "open";
}

/**
 * Validates a Bid document CSV file. Header problems are file-level errors;
 * row problems are reported per line so the file can be corrected and re-uploaded.
 */
export function parseBidDocumentCsv(text: string): BidDocumentCsvParseResult {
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
  const missing = BID_DOCUMENT_CSV_HEADERS.filter(
    (header) => !columns.includes(header),
  );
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

  const columnIndex = new Map<BidDocumentCsvHeader, number>();
  for (const header of BID_DOCUMENT_CSV_HEADERS) {
    columnIndex.set(header, columns.indexOf(header));
  }

  const parsedRows = dataRows.slice(0, MAX_IMPORT_ROWS).map((cells, index) => {
    const line = index + 2;
    const errors: string[] = [];
    const value = (header: BidDocumentCsvHeader) =>
      (cells[columnIndex.get(header) ?? -1] ?? "").trim();

    const name = value("name");

    if (!name) {
      errors.push("name is required.");
    } else if (name.length > 120) {
      errors.push("name must be 120 characters or fewer.");
    }

    const totalPurchase = parseAmount(value("totalPurchase"), "totalPurchase", errors);
    const revenue = parseAmount(value("revenue"), "revenue", errors);
    const status = parseStatus(value("bidType"), errors);

    if (errors.length === 0 && !isValidBidDocumentRevenue(totalPurchase, revenue)) {
      errors.push(
        `revenue (${revenue}) must equal totalPurchase × 100 (${bidDocumentRevenue(totalPurchase)}).`,
      );
    }

    return {
      line,
      errors,
      data:
        errors.length === 0
          ? { name, totalPurchase, revenue, status }
          : null,
    };
  });

  return { fileErrors, rows: parsedRows };
}
