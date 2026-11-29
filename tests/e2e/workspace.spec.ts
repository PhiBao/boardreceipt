import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { database } from "@/db/client";

test("workspace can stop a live run during VERIFY", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page).toHaveURL(/run=/, { timeout: 15_000 });
  const runId = new URL(page.url()).searchParams.get("run");
  expect(runId).toBeTruthy();
  await expect(page.getByLabel("Run status").getByText("verify", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel("Run timeline")).toBeVisible();
  const started = Date.now();
  await page.getByRole("button", { name: "STOP", exact: true }).click();
  await expect.poll(async () => {
    const run = await database.query("SELECT state FROM runs WHERE id=$1", [runId]);
    return run.rows[0]?.state;
  }, { timeout: 1_000, intervals: [25, 50, 100] }).toBe("cancelled");
  expect(Date.now() - started).toBeLessThan(1_000);
  await expect.poll(async () => {
    const cancelledTool = await database.query(
      "SELECT count(*)::int AS count FROM audit_events WHERE run_id=$1 AND type='tool.returned' AND tool='pipeline.verify' AND metadata->>'status'='cancelled'",
      [runId],
    );
    return cancelledTool.rows[0].count;
  }, { timeout: 1_000, intervals: [25, 50, 100] }).toBeGreaterThan(0);
  await expect(page.getByLabel("Run status").getByText("cancelled", { exact: true })).toBeVisible({ timeout: 2_000 });
  const actions = await database.query("SELECT count(*)::int AS count FROM actions WHERE run_id=$1 AND status='completed'", [runId]);
  expect(actions.rows[0].count).toBe(0);
  const response = await page.request.get(`http://127.0.0.1:3101/workspace/runs/${runId}/trace`);
  expect(response.status()).toBe(200);
  const trace = await response.json();
  expect(trace.auditEvents.some((event: { type: string }) => event.type === "tool.called")).toBe(true);
  expect(trace.run.state).toBe("cancelled");
});

test("workspace shows live tool events and downloads a complete trace", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page).toHaveURL(/run=/, { timeout: 15_000 });
  const runId = new URL(page.url()).searchParams.get("run");
  expect(runId).toBeTruthy();
  await expect(page.getByLabel("Run timeline")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel("Run timeline").getByText(/demo\.classify|demo\.extract/).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel("Run status").getByText("completed", { exact: true })).toBeVisible({ timeout: 25_000 });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download full trace" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const trace = JSON.parse(await readFile(path!, "utf8"));
  expect(trace.run.id).toBe(runId);
  expect(trace.documents).toHaveLength(1);
  expect(trace.documents[0].sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(trace.extractedFacts.length).toBeGreaterThan(0);
  expect(trace.auditEvents.some((event: { type: string }) => event.type === "tool.called")).toBe(true);
  expect(trace.auditEvents.some((event: { type: string }) => event.type === "tool.returned")).toBe(true);
  expect(trace.decisions).toHaveLength(1);
  expect(trace.decisions[0].outcome).toBe("release");
  expect(trace.sandboxActions).toHaveLength(1);
  expect(trace.costSummary.unknownCostCalls).toBeGreaterThanOrEqual(0);
  expect(trace.auditChain.scope).toBe("association");
});

test("Stop everything pauses intake until the treasurer resumes it", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");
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
