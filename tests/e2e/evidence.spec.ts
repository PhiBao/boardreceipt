import { expect, test } from "@playwright/test";
import { runDemo } from "@/core/demo/run";

test("evidence reader exposes the source thread", async ({ page }) => {
  await runDemo();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");
  await page.goto("/workspace/evidence");
  await expect(page.getByRole("heading", { name: "Evidence library" })).toBeVisible();
  await page.getByRole("button", { name: "invoice · invoice-b.pdf" }).click();
  await expect(page.getByText("Emergency tree removal", { exact: true }).first()).toBeVisible();
  await expect(page.getByLabel("Missing evidence")).toContainText("Contract scope or board approval for unsupported lines");

  const contract = page.getByRole("button", { name: /contract · contract\.pdf/ });
  await contract.focus();
  await contract.press("Enter");
  await expect(contract).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Emergency tree removal requires prior board approval.", { exact: true }).first()).toBeVisible();
  await expect(page.locator(".evidence-thread").first()).toBeVisible();

  await expect.poll(() => page.locator(".evidence-thread").first().evaluate((element) => {
    return Number.parseFloat(getComputedStyle(element).animationDuration);
  })).toBeLessThanOrEqual(0.001);
});
