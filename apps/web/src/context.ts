import type { Context as ApiContext } from "@auctionreport/api/context";
import { getUserAccess } from "@auctionreport/api/permissions-server";
import type { NextRequest } from "next/server";

import { getAuth, getDb } from "./services";

export async function createContext(req: NextRequest): Promise<ApiContext> {
  const [db, auth] = await Promise.all([getDb(), getAuth()]);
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
