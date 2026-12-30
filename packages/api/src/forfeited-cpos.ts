import type { BatchStatus } from "./batches";

/**
 * Shared Forfeited CPO constants and types. Safe to import from client
 * components: this module contains no database or environment access.
 */
export const FORFEITED_CPOS_COLLECTION = "forfeitedCpo";

export type ForfeitedCpoListItem = {
  id: string;
  batchName: string;
  lot: string;
  issuerName: string;
  amount: number;
  status: BatchStatus;
  depositConfirmed: boolean;
  productOwnerId: string | null;
  createdAt: string;
};
