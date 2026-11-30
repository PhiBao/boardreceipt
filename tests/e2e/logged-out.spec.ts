import { expect, test, type Page } from "@playwright/test";

const target = (process.env.PRODUCTION_URL ?? "http://127.0.0.1:3101").replace(/\/$/, "");
test.setTimeout(120_000);

async function goto(page: Page, url: string): Promise<void> {
  try {
    await page.goto(url);
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("ERR_NETWORK_CHANGED")) throw error;
    await page.goto(url);
  }
}

test("logged out visitors can sign in and run the demo", async ({ page }) => {
  await goto(page, `${target}/`);
  await expect(page.getByRole("heading", { name: "BOARDRECEIPT" })).toBeVisible();
  await goto(page, `${target}/sign-in`);
  await expect(page.getByText("treasurer@example.test", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${target}/workspace`, { timeout: 15_000 });
  await goto(page, `${target}/workspace`);
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page.getByLabel("Run status").getByText("completed", { exact: true })).toBeVisible({ timeout: 90_000 });
});

test("logged out visitors can open every public proof artifact", async ({ page, request }) => {
  await goto(page, `${target}/proof`);
  await expect(page.getByRole("heading", { name: "Evidence behind the demo" })).toBeVisible();
  const slugs = ["decision-receipt", "statute-snapshot", "sandbox-state-diff", "audit-verification", "kill-switch", "sponsor-receipts", "manifest"];
  for (const slug of slugs) {
    const response = await request.get(`${target}/proof/${slug}`);
    expect(response.status(), slug).toBe(200);
    expect((await response.body()).byteLength, slug).toBeGreaterThan(20);
    const body = await response.text();
    expect(body, slug).not.toMatch(/slr_live_|eyJ[A-Za-z0-9_-]+\.|v1\.[A-Za-z0-9_-]{20,}/);
  }
  await page.getByRole("link", { name: "Decision receipt", exact: true }).click();
  await expect(page.getByText(/\*\*Outcome:\*\* RELEASE/)).toBeVisible({ timeout: 15_000 });
});
