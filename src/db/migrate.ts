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
    await client.query("SELECT pg_advisory_lock(hashtext('boardreceipt:migrations'))");
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const directory = path.join(process.cwd(), "src", "db", "migrations");
    const files = (await readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
    const core = await client.query("SELECT to_regclass('public.associations') IS NOT NULL AS exists");
    const recorded = await client.query("SELECT count(*)::int AS count FROM schema_migrations");

    // Existing pre-ledger production databases had migrations through 0005.
    // Bootstrap only that baseline so later P0 migrations still execute.
    const legacyBaseline = "0005_allow_duplicate_detection.sql";
    if (core.rows[0]?.exists && Number(recorded.rows[0]?.count ?? 0) === 0) {
      for (const file of files.filter((file) => file <= legacyBaseline)) {
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING", [file]);
      }
    }

    for (const file of files) {
      const applied = await client.query("SELECT 1 FROM schema_migrations WHERE name=$1", [file]);
      if (applied.rows[0]) continue;
      const migration = await readFile(path.join(directory, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(migration);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      }
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext('boardreceipt:migrations'))").catch(() => undefined);
    client.release();
    await pool.end();
  }
}
