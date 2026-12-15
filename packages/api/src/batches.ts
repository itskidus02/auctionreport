/**
 * Shared Batch constants and types. This module is safe to import from client
 * components: it contains no database or environment access.
 */
export const BATCHES_COLLECTION = "batch";

export const BATCH_STATUSES = ["open", "closed"] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  open: "Open",
  closed: "Closed",
};

export const LOT_BREAKDOWN_ERROR =
  "Approved lots, rejected lots, and lots without bidder must add up to total lots.";

/** VAT rate applied when the disposal table's VAT toggle is on. */
export const VAT_RATE = 0.15;

/** Approved + rejected + no bidder always has to equal total lots. */
export function sumLotBreakdown(counts: {
  approvedLots: number;
  rejectedLots: number;
  lotsWithoutBidder: number;
}) {
  return counts.approvedLots + counts.rejectedLots + counts.lotsWithoutBidder;
}

export type BatchListItem = {
  id: string;
  productOwnerId: string;
  name: string;
  totalLots: number;
  lotsWithoutBidder: number;
  rejectedLots: number;
  approvedLots: number;
  totalRevenue: number;
  status: BatchStatus;
  createdAt: string;
};

/** A row accepted from a CSV import, already normalized by the client. */
export type BatchImportRow = {
  name: string;
  totalLots: number;
  approvedLots: number;
  rejectedLots: number;
  lotsWithoutBidder: number;
  totalRevenue: number;
  status: BatchStatus;
};

export const MAX_IMPORT_ROWS = 100;
