import { getUserAccess } from "@auctionreport/api/permissions-server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { requireServerSession } from "@/lib/session";
import { getDb } from "@/services";

import { UsersManager } from "./users-manager";

export const metadata: Metadata = {
  title: "Users",
};

export default async function UsersPage() {
  const session = await requireServerSession();
  const access = await getUserAccess(await getDb(), session.user);

  // Authoritative guard: non-admins cannot manage users, even by typing the URL.
  if (!access.isAdmin) {
    redirect("/dashboard/reports");
  }

  return <UsersManager currentUserId={session.user.id} />;
}
