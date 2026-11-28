import { expect, test } from "@playwright/test";

test("workspace can start and stop a run", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Run the incoming paper" }).click();
  await expect(page.getByRole("heading", { name: "Live run" })).toBeVisible();
  await expect(page.getByLabel("Run status").getByText("observe", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "STOP", exact: true }).click();
  await expect(page.getByLabel("Run status").getByText("cancelled", { exact: true })).toBeVisible();
});
