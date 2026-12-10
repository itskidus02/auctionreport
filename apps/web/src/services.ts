import { createAuth, validateAuthConfig } from "@auctionreport/auth";
import { createDb } from "@auctionreport/db";

import { ENV } from "./env.server";

// Validate secrets and URLs before opening a database connection.
validateAuthConfig(ENV);

export const db = await createDb(ENV);
export const auth = createAuth(ENV, db);
