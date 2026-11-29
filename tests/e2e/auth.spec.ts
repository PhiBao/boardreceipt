import { expect, test } from "@playwright/test";

test("sign in with the demo treasurer", async ({ page, context }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { name: "BOARDRECEIPT" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/workspace");

  const cookies = await context.cookies();
  const sessionCookie = cookies.find((cookie) => cookie.name.includes("session_token"));
  expect(sessionCookie?.httpOnly).toBe(true);
});
