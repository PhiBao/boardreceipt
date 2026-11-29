import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";

export async function migrateDatabase(connectionString?: string): Promise<void> {
  const pool = new Pool({
    connectionString:
      connectionString ??
      process.env.DATABASE_URL ??
      "postgresql://boardreceipt:local-development-only@localhost:5432/boardreceipt",
    max: 1,
  });
  const client = await pool.connect();

  try {
    // Integration suites migrate in parallel. Serialize the whole migration
    // set so ALTER TABLE/CREATE INDEX statements cannot deadlock each other.
    await client.query("SELECT pg_advisory_lock(hashtext('boardreceipt:migrations'))");
    const directory = path.join(process.cwd(), "src", "db", "migrations");
    const files = (await readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files) {
      const migration = await readFile(path.join(directory, file), "utf8");
      await client.query(migration);
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext('boardreceipt:migrations'))").catch(() => undefined);
    client.release();
    await pool.end();
  }
}
