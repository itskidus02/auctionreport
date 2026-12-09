import { createAuth } from "@auctionreport/auth";
import { createDb } from "@auctionreport/db";

import { ENV } from "./env.server";

export const db = await createDb(ENV);
export const auth = createAuth(ENV, db);
