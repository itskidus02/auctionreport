import type { BatchStatus } from "./batches";

/**
 * Shared Bid document constants and types. Safe to import from client
 * components: this module contains no database or environment access.
 */
export const BID_DOCUMENT_BATCHES_COLLECTION = "bidDocumentBatch";

/** Bid document revenue is the total purchase times this factor. */
export const BID_DOCUMENT_REVENUE_MULTIPLIER = 100;

export const BID_DOCUMENT_REVENUE_ERROR =
  "Revenue must equal total purchase × 100.";

/** Rounds to cents so floating point multiplication stays comparable. */
export function bidDocumentRevenue(totalPurchase: number) {
  return (
    Math.round(totalPurchase * BID_DOCUMENT_REVENUE_MULTIPLIER * 100) / 100
  );
}

export type BidDocumentBatchListItem = {
  id: string;
  name: string;
  totalPurchase: number;
  revenue: number;
  status: BatchStatus;
  depositConfirmed: boolean;
  productOwnerId: string | null;
  createdAt: string;
};

/** A row accepted from a Bid document CSV import. */
export type BidDocumentImportRow = {
  name: string;
  totalPurchase: number;
  revenue: number;
  status: BatchStatus;
};

export function isValidBidDocumentRevenue(totalPurchase: number, revenue: number) {
  return Math.abs(bidDocumentRevenue(totalPurchase) - revenue) < 0.01;
}
