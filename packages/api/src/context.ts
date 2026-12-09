import type { Session } from "@auctionreport/auth";
import type { Database } from "@auctionreport/db";

export type Context = {
  session: Session | null;
  db: Database;
};
