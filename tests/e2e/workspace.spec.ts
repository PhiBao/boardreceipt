import { expect, test } from "@playwright/test";
import { database } from "@/db/client";

test("workspace can stop a live run during VERIFY", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page).toHaveURL(/run=/, { timeout: 15_000 });
  const runId = new URL(page.url()).searchParams.get("run");
  expect(runId).toBeTruthy();
  await expect(page.getByLabel("Run status").getByText("verify", { exact: true })).toBeVisible({ timeout: 15_000 });
  const started = Date.now();
  await page.getByRole("button", { name: "STOP", exact: true }).click();
  await expect(page.getByLabel("Run status").getByText("cancelled", { exact: true })).toBeVisible({ timeout: 2_000 });
  expect(Date.now() - started).toBeLessThan(2_000);
  const actions = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1 AND status='completed'", [runId]);
  expect(actions.rows[0].count).toBe(0);
});

test("Stop everything pauses intake until the treasurer resumes it", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "STOP EVERYTHING", exact: true }).click();
  await expect(page.getByRole("button", { name: "RESUME INBOX", exact: true })).toBeVisible();
  const paused = await database.query("SELECT inbox_paused FROM association_controls WHERE association_id='cedar-trace-hoa'");
  expect(paused.rows[0]?.inbox_paused).toBe(true);
  await page.getByRole("button", { name: "RESUME INBOX", exact: true }).click();
  await expect(page.getByRole("button", { name: "STOP EVERYTHING", exact: true })).toBeVisible();
  const resumed = await database.query("SELECT inbox_paused FROM association_controls WHERE association_id='cedar-trace-hoa'");
  expect(resumed.rows[0]?.inbox_paused).toBe(false);
});
