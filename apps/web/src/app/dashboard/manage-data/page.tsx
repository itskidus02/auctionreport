import { hasAnyPermission } from "@auctionreport/api/permissions";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import { Database } from "lucide-react";
import type { Metadata } from "next";

import { requireServerSession } from "@/lib/session";
import { getDb } from "@/services";

import { ReportsManager } from "../reports/reports-manager";

export const metadata: Metadata = {
  title: "Manage Data",
};

export default async function ManageDataPage() {
  const session = await requireServerSession();
  const access = await getUserAccess(await getDb(), session.user);

  // The dashboard layout shows the access gate when no permission is granted.
  if (!hasAnyPermission(access)) {
    return null;
  }

  return (
    <main className="flex-1 bg-secondary/50">
      <div className="w-full px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-eyebrow-m font-semibold tracking-[0.16em] text-primary uppercase">
              Workspace
            </p>
            <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
              Manage Data
            </h1>
            <p className="mt-2 max-w-2xl text-body-m text-muted-foreground">
              Create batches and import CSV files for disposal and bid document
              revenue.
            </p>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-body-xs font-medium text-muted-foreground">
            <Database aria-hidden="true" className="size-3.5 text-primary" />
            {access.isAdmin ? "Full access" : "Permission-based access"}
          </span>
        </div>

        <section className="mt-6 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <ReportsManager
            canCreate={access.permissions.create}
            canRead={access.permissions.read}
            canUpdate={access.permissions.update}
            canDelete={access.permissions.delete}
            mode="manage"
            showVisualized={false}
          />
        </section>
      </div>
    </main>
  );
}
