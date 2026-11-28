import { expect, test } from "@playwright/test";

test("evidence reader exposes the source thread", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/");
  await page.goto("/workspace/evidence");
  await expect(page.getByRole("heading", { name: "Evidence behind the hold" })).toBeVisible();
  await expect(page.getByText("Emergency tree removal", { exact: true }).first()).toBeVisible();
  await expect(page.getByLabel("Missing evidence")).toContainText("Board approval for emergency tree removal was not found");

  const contract = page.getByRole("button", { name: "Landscaping contract · 2026" });
  await contract.focus();
  await contract.press("Enter");
  await expect(contract).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Emergency tree removal requires prior board approval/)).toBeVisible();
  await expect(page.getByText("EXCLUDES", { exact: true })).toBeVisible();

  await expect.poll(() => page.locator(".evidence-thread").first().evaluate((element) => {
    return Number.parseFloat(getComputedStyle(element).animationDuration);
  })).toBeLessThanOrEqual(0.001);
});
