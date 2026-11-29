import { expect, test } from "@playwright/test";
import { closeDecisionFixtures, seedDecisionFixtures } from "./helpers/decision-fixtures";

let fixtures: Awaited<ReturnType<typeof seedDecisionFixtures>>;

test.beforeAll(async () => {
  fixtures = await seedDecisionFixtures();
});

test.afterAll(async () => {
  await closeDecisionFixtures();
});

test("decision views render all outcomes and verify the receipt", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(fixtures.email);
  await page.getByLabel("Password").fill(fixtures.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");

  for (const outcome of ["release", "hold", "review"] as const) {
    await page.goto(`/workspace/runs/${fixtures.runs[outcome]}`);
    await expect(page.locator(`[data-outcome="${outcome}"]`).first()).toBeVisible();
    await expect(page.getByLabel("Decision receipt")).toBeVisible();
    await expect(page.getByLabel("Decision panel")).toBeVisible();
  }

  await page.goto(`/workspace/runs/${fixtures.runs.hold}`);
  await expect(page.getByText("Payment approval is not permitted by this decision.")).toBeVisible();
  await expect(page.getByRole("button", { name: /approve for payment/i })).toHaveCount(0);
  await expect(page.getByText(/Board approval for emergency tree removal/).first()).toBeVisible();

  await page.goto(`/workspace/runs/${fixtures.runs.release}`);
  const digest = await page.getByText(/^SHA-256 [a-f0-9]{64}$/).textContent();
  expect(digest).toMatch(/^SHA-256 [a-f0-9]{64}$/);
  await page.getByRole("link", { name: "Verify receipt" }).click();
  await expect(page.getByRole("status")).toHaveText("VERIFIED");
  await expect(page.locator("pre")).toContainText("**Outcome:** RELEASE");

  await page.goto(`/workspace/runs/${fixtures.runs.release}/receipt?hash=${"0".repeat(64)}`);
  await expect(page.getByRole("status")).toHaveText("MISMATCH");
});

test("decision evidence opens the cited source", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(fixtures.email);
  await page.getByLabel("Password").fill(fixtures.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");
  await page.goto(`/workspace/runs/${fixtures.runs.hold}`);
  await page.getByRole("link", { name: "Open source document" }).click();
  await expect(page).toHaveURL(/\/workspace\/evidence\/doc-contract-/);
  await expect(page.getByText(/Emergency tree removal requires prior board approval/)).toBeVisible();
});
