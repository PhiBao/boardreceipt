import { expect, test } from "@playwright/test";

const productionUrl = process.env.PRODUCTION_URL;
test.setTimeout(60_000);

test.skip(!productionUrl, "PRODUCTION_URL is not configured.");

test("production smoke", async ({ page, request }) => {
  const base = productionUrl!.replace(/\/$/, "");
  const health = await request.get(`${base}/api/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok", database: "ready" });

  await page.goto(`${base}/sign-in`);
  await expect(page.getByRole("heading", { name: "BOARDRECEIPT" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${base}/workspace`);
  await page.goto(`${base}/workspace`);
  await expect(page.getByRole("heading", { name: "Today’s paper" })).toBeVisible();
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page).toHaveURL(/run=/, { timeout: 15_000 });
  await expect(page.getByLabel("Run status").getByText("completed", { exact: true })).toBeVisible({ timeout: 45_000 });
});
