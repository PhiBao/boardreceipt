import { database } from "@/db/client";

export const INBOX_CYCLE_LOCK = "boardreceipt-inbox-cycle";

export async function withInboxCycleLock<T>(operation: () => Promise<T>): Promise<T> {
  const client = await database.connect();
  let acquired = false;
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [INBOX_CYCLE_LOCK]);
    acquired = true;
    return await operation();
  } finally {
    if (acquired) await client.query("SELECT pg_advisory_unlock(hashtext($1))", [INBOX_CYCLE_LOCK]).catch(() => undefined);
    client.release();
  }
}

export async function tryWithInboxCycleLock<T>(operation: () => Promise<T>): Promise<{ busy: true } | { busy: false; result: T }> {
  const client = await database.connect();
  let acquired = false;
  try {
    const result = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS acquired", [INBOX_CYCLE_LOCK]);
    acquired = result.rows[0]?.acquired === true;
    if (!acquired) return { busy: true };
    return { busy: false, result: await operation() };
  } finally {
    if (acquired) await client.query("SELECT pg_advisory_unlock(hashtext($1))", [INBOX_CYCLE_LOCK]).catch(() => undefined);
    client.release();
  }
}
