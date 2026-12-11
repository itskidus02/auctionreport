import type { Metadata } from "next";

import { requireServerSession } from "@/lib/session";

import { DashboardContent } from "./dashboard-content";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  // Authoritative server-side guard. The proxy check is only an optimistic
  // UX shortcut; this is the real authorization boundary.
  await requireServerSession();

  return <DashboardContent />;
}
