import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { database } from "@/db/client";
import { runDemo } from "@/core/demo/run";

let demo: Awaited<ReturnType<typeof runDemo>>;

test.beforeAll(async () => {
  execFileSync(process.execPath, [
    "--experimental-strip-types",
    "--import",
    "./scripts/register-ts-paths.mjs",
    "scripts/seed-demo.ts",
  ], { cwd: process.cwd(), stdio: "pipe", env: process.env });
  const results = await Promise.all(Array.from({ length: 12 }, () => runDemo()));
  for (const result of results) {
    expect(result.durationMs).toBeLessThan(90_000);
    expect(result.decisions.map((decision) => decision.outcome)).toEqual(["release", "hold", "hold"]);
    expect(result.kill).toEqual({ state: "cancelled", completedActions: 0, cancelledActions: 1 });
  }
  demo = results[0];
});

test("demo run releases, holds, and blocks the duplicate under 90 seconds", async ({ page }) => {
  expect(demo.durationMs).toBeLessThan(90_000);
  expect(demo.decisions.map((decision) => decision.outcome)).toEqual(["release", "hold", "hold"]);
  expect(demo.kill).toEqual({ state: "cancelled", completedActions: 0, cancelledActions: 1 });

  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page).toHaveURL(/run=BR-DEMO-001/);
  await expect(page.getByLabel("Run status").getByText("completed", { exact: true })).toBeVisible({ timeout: 15_000 });

  const decisions = await database.query(
    `SELECT d.outcome, a.type FROM decisions d
     JOIN actions a ON a.decision_id=d.id
     WHERE d.run_id='BR-DEMO-001' ORDER BY d.created_at,a.created_at`,
  );
  expect(decisions.rows.map((row) => [row.outcome, row.type])).toEqual([
    ["release", "approve_for_payment"],
    ["hold", "draft_request"],
    ["hold", "duplicate_block"],
  ]);
});
