"use client";

import { Button } from "@auctionreport/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import { BadgeCheck, LoaderCircle, RotateCcw } from "lucide-react";

/** Confirmation for marking one or more bid document batches as deposited (or reverting). */
export function DepositConfirmationDialog({
  count,
  batchName,
  confirmed,
  isSaving,
  onCancel,
  onConfirm,
}: {
  count: number;
  batchName?: string;
  /** True to confirm the deposit, false to revert it back to pending. */
  confirmed: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const subject = batchName
    ? `"${batchName}"`
    : `${count} selected ${count === 1 ? "batch" : "batches"}`;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSaving) {
          onCancel();
        }
      }}
    >
      <DialogContent>
        <DialogTitle>
          {confirmed
            ? `Confirm deposit for ${subject}?`
            : `Revert deposit confirmation for ${subject}?`}
        </DialogTitle>
        <DialogDescription>
          {confirmed
            ? `Please confirm that the funds for ${subject} have been deposited into the client's account. This marks ${batchName ? "it" : count === 1 ? "it" : "them"} as Deposited.`
            : `This marks ${subject} as not deposited. You can confirm the deposit again at any time.`}
        </DialogDescription>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            type="button"
            className="gap-2"
            variant={confirmed ? "default" : "outline"}
            onClick={onConfirm}
            disabled={isSaving}
          >
            {isSaving ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : confirmed ? (
              <BadgeCheck aria-hidden="true" className="size-4" />
            ) : (
              <RotateCcw aria-hidden="true" className="size-4" />
            )}
            {isSaving
              ? "Saving..."
              : confirmed
                ? "Deposit Confirmed"
                : "Revert deposit"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
