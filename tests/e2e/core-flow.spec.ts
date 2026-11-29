import { expect, test } from "@playwright/test";
import { closeDecisionFixtures, seedDecisionFixtures } from "./helpers/decision-fixtures";

let fixtures: Awaited<ReturnType<typeof seedDecisionFixtures>>;

test.beforeAll(async () => {
  fixtures = await seedDecisionFixtures();
});

test.afterAll(async () => {
  await closeDecisionFixtures();
});

test("core flow renders a real release, a blocked hold, and safe failure states", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(fixtures.email);
  await page.getByLabel("Password").fill(fixtures.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");

  await page.goto(`/workspace/runs/${fixtures.runs.release}`);
  await expect(page.locator('[data-outcome="release"]').first()).toBeVisible();
  await expect(page.getByLabel("Decision receipt")).toContainText("approve_for_payment");
  await expect(page.getByLabel("Decision receipt")).toContainText("completed");

  await page.goto(`/workspace/runs/${fixtures.runs.hold}`);
  await expect(page.locator('[data-outcome="hold"]').first()).toBeVisible();
  await expect(page.getByText("Payment approval is not permitted by this decision.")).toBeVisible();
  await expect(page.getByRole("button", { name: /approve for payment/i })).toHaveCount(0);

  await page.goto("/workspace/states");
  await expect(page.getByLabel("Verification provider unavailable error")).toBeVisible();
  await expect(page.getByLabel("Stale source warning")).toBeVisible();
  await expect(page.getByLabel("Cancelled run")).toContainText("no later sandbox action ran");
});
