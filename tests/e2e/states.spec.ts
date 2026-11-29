import { expect, test } from "@playwright/test";

test("failure fixtures block release and expose safe next steps", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");
  await page.goto("/workspace/states");

  await expect(page.getByRole("heading", { name: "Every failure stops safely" })).toBeVisible();
  await expect(page.getByLabel("Empty state")).toContainText("Signed contract");
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(7);
  await expect(page.getByText("RELEASE BLOCKED", { exact: true })).toHaveCount(7);
  await expect(page.getByText("Trace ID: trace-fixture-provider_outage", { exact: true })).toBeVisible();
  await expect(page.getByText("Trace ID: trace-fixture-duplicate_blocked", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Stale source warning")).toContainText("Open source and request refresh");
  await expect(page.getByLabel("Low confidence review")).toContainText("54% MATCH");
  await expect(page.getByLabel("Cancelled run")).toContainText("no later sandbox action ran");
  await expect(page.getByRole("button", { name: /approve for payment/i })).toHaveCount(0);
});
