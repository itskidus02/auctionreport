"use client";

import { Button } from "@auctionreport/ui/components/button";
import { Printer, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  LETTER_STORAGE_KEY,
  LetterSheet,
  type LetterValues,
} from "../dashboard/reports/letter-print-dialog";

function isLetterValues(value: unknown): value is LetterValues {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<LetterValues>;
  return (
    typeof candidate.date === "string" &&
    typeof candidate.refNo === "string" &&
    typeof candidate.branchRecipient === "string" &&
    typeof candidate.branchBody === "string" &&
    typeof candidate.tenderNo === "string" &&
    typeof candidate.documentNo === "string" &&
    typeof candidate.totalAmount === "string" &&
    typeof candidate.totalWords === "string" &&
    Array.isArray(candidate.lines)
  );
}

export default function PrintLetterPage() {
  const router = useRouter();
  const [values, setValues] = useState<LetterValues | null>(null);
  const [loaded, setLoaded] = useState(false);
  const hasAutoPrinted = useRef(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(LETTER_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isLetterValues(parsed)) {
          setValues(parsed);
        }
      }
    } catch {
      // Ignore malformed or unavailable storage.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!values || hasAutoPrinted.current) return;
    if (new URLSearchParams(window.location.search).has("preview")) return;

    const images = Array.from(
      document.querySelectorAll<HTMLImageElement>(".letter-print-sheet img"),
    );

    function triggerPrint() {
      if (hasAutoPrinted.current) return;
      hasAutoPrinted.current = true;
      window.print();
    }

    const pending = images.filter((image) => !image.complete);
    if (pending.length === 0) {
      const id = window.setTimeout(triggerPrint, 250);
      return () => window.clearTimeout(id);
    }

    let remaining = pending.length;
    for (const image of pending) {
      image.addEventListener("load", () => {
        remaining -= 1;
        if (remaining === 0) triggerPrint();
      });
      image.addEventListener("error", () => {
        remaining -= 1;
        if (remaining === 0) triggerPrint();
      });
    }

    // Fallback in case an image never fires load/error.
    const fallback = window.setTimeout(triggerPrint, 2500);
    return () => window.clearTimeout(fallback);
  }, [values]);

  return (
    <main className="print-letter-page min-h-svh bg-secondary/60">
      <div className="print-toolbar sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
        <div>
          <h1 className="text-base font-semibold">Print For letter</h1>
          <p className="text-xs text-muted-foreground">
            A4 letter preview · Use Print A4 or your browser&apos;s print dialog
            (A4, no margins).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            className="h-9 gap-2"
            onClick={() => window.print()}
          >
            <Printer aria-hidden="true" className="size-4" />
            Print A4
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Back to Manage Data"
            onClick={() => router.push("/dashboard/manage-data")}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      <div className="flex justify-center overflow-x-auto p-4 print:p-0">
        {loaded && values ? (
          <LetterSheet values={values} />
        ) : loaded ? (
          <div className="rounded-xl border border-border bg-card p-6 text-sm">
            No letter data found.{" "}
            <Link
              href="/dashboard/manage-data"
              className="font-medium text-primary underline"
            >
              Select batches in Manage Data
            </Link>{" "}
            and click Print For letter again.
          </div>
        ) : null}
      </div>
    </main>
  );
}
