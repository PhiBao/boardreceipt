import { expect, test } from "@playwright/test";

test("identity assets are linked and served", async ({ page, request }) => {
  await page.goto("/sign-in");
  await expect(page).toHaveTitle("BoardReceipt");
  const iconUrls = await page.locator('link[rel="icon"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(iconUrls).toContain("/favicon.ico");
  expect(iconUrls).toContain("/favicon.svg");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");

  const ico = await request.get("/favicon.ico");
  expect(ico.status()).toBe(200);
  expect((await ico.body()).byteLength).toBeGreaterThan(100);
  const apple = await request.get("/apple-touch-icon.png");
  expect(apple.status()).toBe(200);
  expect(apple.headers()["content-type"]).toContain("image/png");
});
