import { hasAnyPermission } from "@auctionreport/api/permissions";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import type { Metadata } from "next";

import { requireServerSession } from "@/lib/session";
import { db } from "@/services";

import { ProductOwnersManager } from "./product-owners-manager";

export const metadata: Metadata = {
  title: "Product Owners",
};

export default async function ProductOwnersPage() {
  const session = await requireServerSession();
  const access = await getUserAccess(db, session.user);

  // The dashboard layout shows the access gate when no permission is granted.
  if (!hasAnyPermission(access)) {
    return null;
  }

  return (
    <ProductOwnersManager
      canCreate={access.permissions.create}
      canRead={access.permissions.read}
      canUpdate={access.permissions.update}
      canDelete={access.permissions.delete}
    />
  );
}
