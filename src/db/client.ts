import "server-only";

import { Pool } from "pg";

const globalForDatabase = globalThis as unknown as {
  boardReceiptPool?: Pool;
};

export const database =
  globalForDatabase.boardReceiptPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDatabase.boardReceiptPool = database;
}

export async function checkDatabase(): Promise<boolean> {
  const client = await database.connect();
  try {
    await client.query("SELECT 1");
    return true;
  } finally {
    client.release();
  }
}
