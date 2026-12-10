import mongoose from "mongoose";

import type { DatabaseConfig } from "./config";

function getDb() {
  return mongoose.connection.getClient().db();
}

export type Database = ReturnType<typeof getDb>;

type GlobalWithDb = typeof globalThis & {
  __auctionReportDbPromise?: Promise<Database>;
};

const globalForDb = globalThis as GlobalWithDb;

/**
 * Reuse a single MongoDB connection pool across hot reloads and serverless
 * invocations. Without this cache, every module re-evaluation can open a new
 * pool against Atlas.
 */
export async function createDb(env: DatabaseConfig): Promise<Database> {
  const connectionString = env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error("DATABASE_URL is required. See apps/web/.env.example.");
  }

  if (!/^mongodb(\+srv)?:\/\//.test(connectionString)) {
    throw new Error("DATABASE_URL must be a MongoDB connection string.");
  }

  if (!globalForDb.__auctionReportDbPromise) {
    const connection = mongoose
      .connect(connectionString, {
        maxPoolSize: 10,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 10_000,
        connectTimeoutMS: 10_000,
        socketTimeoutMS: 45_000,
      })
      .then(() => getDb());

    // Clear a rejected promise so a later request can retry instead of
    // reusing a permanently failed connection forever.
    globalForDb.__auctionReportDbPromise = connection.catch((error: unknown) => {
      delete globalForDb.__auctionReportDbPromise;
      throw error;
    });
  }

  return globalForDb.__auctionReportDbPromise;
}
