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

  try {
    const directory = path.join(process.cwd(), "src", "db", "migrations");
    const files = (await readdir(directory)).filter((file) => file.endsWith(".sql")).sort();
    for (const file of files) {
      const migration = await readFile(path.join(directory, file), "utf8");
      await pool.query(migration);
    }
  } finally {
    await pool.end();
  }
}
