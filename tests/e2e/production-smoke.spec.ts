import { expect, test } from "@playwright/test";

const productionUrl = process.env.PRODUCTION_URL;

test.skip(!productionUrl, "PRODUCTION_URL is not configured.");

test("production smoke", async ({ page, request }) => {
  const base = productionUrl!.replace(/\/$/, "");
  const health = await request.get(`${base}/api/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok", database: "ready" });

  await page.goto(`${base}/sign-in`);
  await expect(page.getByRole("heading", { name: "BOARDRECEIPT" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${base}/`);
  await page.goto(`${base}/workspace`);
  await expect(page.getByRole("heading", { name: "Today’s paper" })).toBeVisible();
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page).toHaveURL(/run=BR-DEMO-001/, { timeout: 15_000 });
  await expect(page.getByLabel("Run status").getByText("completed", { exact: true })).toBeVisible({ timeout: 15_000 });
});
