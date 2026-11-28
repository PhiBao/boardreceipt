export {};

try {
  process.loadEnvFile();
} catch {
  // Local defaults are used when no .env file exists.
}

const { auth } = await import("../src/auth/config.ts");
const { database } = await import("../src/db/client.ts");

const email = "treasurer@example.test";
const password = "BoardReceiptDemo!2026";
const existing = await database.query('SELECT id FROM "user" WHERE email = $1', [email]);

let userId: string;
if (existing.rows[0]) {
  userId = existing.rows[0].id;
} else {
  const result = await auth.api.signUpEmail({
    body: {
      name: "Demo Treasurer",
      email,
      password,
    },
  });
  userId = result.user.id;
}

await database.query(
  `INSERT INTO associations (id, name, jurisdiction, parcel_count, annual_budget_cents, status)
   VALUES ($1, 'Cedar Trace HOA', 'FL', 120, 24000000, 'active')
   ON CONFLICT (id) DO NOTHING`,
  ["cedar-trace-hoa"],
);

await database.query(
  `INSERT INTO memberships (id, association_id, user_id, role)
   VALUES ($1, $2, $3, 'treasurer')
   ON CONFLICT (association_id, user_id) DO NOTHING`,
  [`membership-${userId}`, "cedar-trace-hoa", userId],
);

console.log(`Demo user ready: ${email}`);
await database.end();
