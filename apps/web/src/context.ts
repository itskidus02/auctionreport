import type { Context as ApiContext } from "@auctionreport/api/context";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import type { NextRequest } from "next/server";

import { auth, db } from "./services";

export async function createContext(req: NextRequest): Promise<ApiContext> {
  const session = await auth.api.getSession({
    headers: req.headers,
  });

  const access = session?.user ? await getUserAccess(db, session.user) : null;

  return {
    db,
    session,
    access,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
