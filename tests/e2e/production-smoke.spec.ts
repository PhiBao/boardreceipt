import { expect, test, type Page } from "@playwright/test";

const productionUrl = process.env.PRODUCTION_URL;
test.setTimeout(120_000);

async function goto(page: Page, url: string): Promise<void> {
  try {
    await page.goto(url);
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("ERR_NETWORK_CHANGED")) throw error;
    await page.goto(url);
  }
}

test.skip(!productionUrl, "PRODUCTION_URL is not configured.");

test("production smoke", async ({ page, request }) => {
  const base = productionUrl!.replace(/\/$/, "");
  const health = await request.get(`${base}/api/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok", database: "ready" });

  await goto(page, `${base}/sign-in`);
  await expect(page.getByRole("heading", { name: "BOARDRECEIPT" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${base}/workspace`);
  await goto(page, `${base}/workspace`);
  await expect(page.getByRole("heading", { name: "Today’s paper" })).toBeVisible();
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page).toHaveURL(/run=/, { timeout: 15_000 });
  await expect(page.getByLabel("Run status").getByText("completed", { exact: true })).toBeVisible({ timeout: 90_000 });
});
