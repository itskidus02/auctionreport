import { hasAnyPermission } from "@auctionreport/api/permissions";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import { Ticket } from "lucide-react";
import type { Metadata } from "next";

import { requireServerSession } from "@/lib/session";
import { db } from "@/services";

import { TicketsManager } from "./tickets-manager";

export const metadata: Metadata = {
  title: "Ticketing",
};

export default async function TicketsPage() {
  const session = await requireServerSession();
  const access = await getUserAccess(db, session.user);

  // The dashboard layout shows the access gate for accounts without any
  // permission. Returning null here keeps ticket content out of the payload.
  if (!hasAnyPermission(access)) {
    return null;
  }

  return (
    <main className="flex-1 bg-secondary/50">
      <div className="mx-auto w-full max-w-[96rem] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-eyebrow-m font-semibold tracking-[0.16em] text-primary uppercase">
              Support
            </p>
            <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
              Ticketing
            </h1>
            <p className="mt-2 max-w-2xl text-body-m text-muted-foreground">
              {access.isAdmin
                ? "Review tickets raised by every user and mark them fixed when they are resolved."
                : "Raise a ticket and follow its status here."}
            </p>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-body-xs font-medium text-muted-foreground">
            <Ticket aria-hidden="true" className="size-3.5 text-primary" />
            {access.isAdmin ? "Admin view · all tickets" : "My tickets"}
          </span>
        </div>

        <section className="mt-6 rounded-2xl border border-border bg-card p-6">
          <TicketsManager isAdmin={access.isAdmin} />
        </section>
      </div>
    </main>
  );
}
