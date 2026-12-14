import { hasAnyPermission } from "@auctionreport/api/permissions";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import { FileText, LockKeyhole } from "lucide-react";
import type { Metadata } from "next";

import { requireServerSession } from "@/lib/session";
import { ReportsManager } from "./reports-manager";
import { db } from "@/services";

export const metadata: Metadata = {
  title: "Reports",
};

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
      <div className="mx-auto w-full max-w-[96rem] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-eyebrow-m font-semibold tracking-[0.16em] text-primary uppercase">
              Workspace
            </p>
            <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
              Reports
            </h1>
            <p className="mt-2 max-w-2xl text-body-m text-muted-foreground">
              Auction batches live here. Pick a product owner, review the metrics, and manage
              batches within the CRUD permissions assigned to your account.
            </p>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-body-xs font-medium text-muted-foreground">
            <FileText aria-hidden="true" className="size-3.5 text-primary" />
            {access.isAdmin ? "Full access" : "Permission-based access"}
          </span>
        </div>

        <section className="mt-6 rounded-2xl border border-border bg-card p-6">
          {canRead ? <ReportsManager canCreate={access.permissions.create} canRead={canRead} canUpdate={access.permissions.update} canDelete={access.permissions.delete} /> : (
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
