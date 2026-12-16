"use client";

import { Button } from "@auctionreport/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@auctionreport/ui/components/dialog";
import { LoaderCircle, Trash2 } from "lucide-react";

/** Confirmation for deleting a set of selected batches. */
export function DeleteBatchesDialog({
  count,
  isDeleting,
  onCancel,
  onConfirm,
}: {
  count: number;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isDeleting) {
          onCancel();
        }
      }}
    >
      <DialogContent>
        <DialogTitle>
          Delete {count} {count === 1 ? "batch" : "batches"}?
        </DialogTitle>
        <DialogDescription>
          This permanently deletes the selected {count === 1 ? "batch" : "batches"}.
          This cannot be undone.
        </DialogDescription>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isDeleting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="gap-2"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Trash2 aria-hidden="true" className="size-4" />
            )}
            {isDeleting ? "Deleting..." : "Delete selected"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
