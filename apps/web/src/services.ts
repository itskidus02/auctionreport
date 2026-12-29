import { createAuth, validateAuthConfig } from "@auctionreport/auth";
import { createDb, type Database } from "@auctionreport/db";

import { ENV } from "./env.server";

// Validate secrets and URLs before opening a database connection.
validateAuthConfig(ENV);

/**
 * The database is connected on first use, not when this module loads. If
 * Atlas is briefly unreachable, only the requests made during the outage
 * fail; the next request tries to connect again (createDb drops a failed
 * attempt) instead of the whole server needing a restart.
 */
export function getDb(): Promise<Database> {
  return createDb(ENV);
}

let cachedAuth: { db: Database; auth: ReturnType<typeof createAuth> } | undefined;

export async function getAuth() {
  const db = await getDb();
  if (cachedAuth?.db !== db) {
    cachedAuth = { db, auth: createAuth(ENV, db) };
  }
  return cachedAuth.auth;
}

