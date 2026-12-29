import { hasAnyPermission } from "@auctionreport/api/permissions";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import type { Metadata } from "next";

import { requireServerSession } from "@/lib/session";
import { getDb } from "@/services";

import { AccessGate } from "./access-gate";
import { DashboardShell } from "./dashboard-shell";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Authoritative server-side guard for every dashboard route.
  const session = await requireServerSession();
  const access = await getUserAccess(await getDb(), session.user);

  // New accounts start with no permissions. They see only the contact message
  // until an admin grants access.
  if (!hasAnyPermission(access)) {
    return <AccessGate email={session.user.email} />;
  }

  return (
    <DashboardShell
      access={access}
      user={{ name: session.user.name, email: session.user.email }}
    >
      {children}
    </DashboardShell>
  );
}
