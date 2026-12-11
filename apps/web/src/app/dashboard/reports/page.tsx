import { hasAnyPermission, PERMISSION_KEYS } from "@auctionreport/api/permissions";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import { Check, FileText, LockKeyhole, Minus } from "lucide-react";
import type { Metadata } from "next";

import { requireServerSession } from "@/lib/session";
import { db } from "@/services";

export const metadata: Metadata = {
  title: "Reports",
};

const PERMISSION_COPY = {
  create: { label: "Create", description: "Add new reports" },
  read: { label: "Read", description: "View reports" },
  update: { label: "Update", description: "Edit existing reports" },
  delete: { label: "Delete", description: "Remove reports" },
} as const;

export default async function ReportsPage() {
  const session = await requireServerSession();
  const access = await getUserAccess(db, session.user);

  // The dashboard layout shows the access gate for accounts without any
  // permission. Returning null here keeps report content out of the streamed
  // page payload as well.
  if (!hasAnyPermission(access)) {
    return null;
  }

  const canRead = access.permissions.read;

  return (
    <main className="flex-1 bg-secondary/50">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-eyebrow-m font-semibold tracking-[0.16em] text-primary uppercase">
              Workspace
            </p>
            <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
              Reports
            </h1>
            <p className="mt-2 max-w-2xl text-body-m text-muted-foreground">
              Auction reports live here. The actions available to you follow the CRUD
              permissions assigned to your account.
            </p>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-body-xs font-medium text-muted-foreground">
            <FileText aria-hidden="true" className="size-3.5 text-primary" />
            {access.isAdmin ? "Full access" : "Permission-based access"}
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PERMISSION_KEYS.map((key) => {
            const allowed = access.permissions[key];
            const copy = PERMISSION_COPY[key];

            return (
              <div
                key={key}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
              >
                <div>
                  <p className="text-body-s font-semibold text-foreground">{copy.label}</p>
                  <p className="mt-0.5 text-body-xs text-muted-foreground">{copy.description}</p>
                </div>
                <span
                  className={
                    allowed
                      ? "flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
                      : "flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground"
                  }
                  aria-label={allowed ? `${copy.label} allowed` : `${copy.label} not allowed`}
                >
                  {allowed ? (
                    <Check aria-hidden="true" className="size-3.5" />
                  ) : (
                    <Minus aria-hidden="true" className="size-3.5" />
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <section className="mt-6 rounded-2xl border border-border bg-card">
          {canRead ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <FileText aria-hidden="true" className="size-6" />
              </span>
              <h2 className="mt-4 text-title-xs font-semibold text-foreground">No reports yet</h2>
              <p className="mt-2 max-w-sm text-body-s text-muted-foreground">
                Reports created for your auctions will appear here. There is nothing to review
                right now.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                <LockKeyhole aria-hidden="true" className="size-6" />
              </span>
              <h2 className="mt-4 text-title-xs font-semibold text-foreground">
                Read access required
              </h2>
              <p className="mt-2 max-w-sm text-body-s text-muted-foreground">
                Your account does not have read access to reports. Ask an administrator to grant
                the Read permission from the Users screen.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
