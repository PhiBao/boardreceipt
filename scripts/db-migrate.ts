export {};

try {
  process.loadEnvFile();
} catch {
  // Local defaults are used when no .env file exists.
}

const { migrateDatabase } = await import("../src/db/migrate.ts");
await migrateDatabase();
console.log("Database migrations applied.");
