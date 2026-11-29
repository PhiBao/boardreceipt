import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { database } from "@/db/client";

test("workspace can stop a live run", async ({ page }) => {
  const runId = `workspace-stop-${randomUUID()}`;
  await database.query(
    `INSERT INTO runs (id,association_id,trigger,state) VALUES ($1,'cedar-trace-hoa','incoming-paper','observe')`,
    [runId],
  );

  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("http://127.0.0.1:3101/");
  await page.goto(`/workspace/runs/${runId}`);
  await expect(page.getByRole("heading", { name: "Live run" })).toBeVisible();
  await expect(page.getByLabel("Run status").getByText("observe", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "STOP", exact: true }).click();
  await expect(page.getByLabel("Run status").getByText("cancelled", { exact: true })).toBeVisible();
});
