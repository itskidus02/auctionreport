import type { Session } from "@auctionreport/auth";
import type { Database } from "@auctionreport/db";

import type { UserAccess } from "./permissions";


export type Context = {
  session: Session | null;
  db: Database;
  /** Null for unauthenticated requests. */
  access: UserAccess | null;
};
