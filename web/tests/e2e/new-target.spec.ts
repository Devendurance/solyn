import { expect, test } from "@playwright/test";

import { mockApis } from "./fixtures";

test("new target page shows both flows", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await mockApis(page);
  await page.goto("/app/new");

  await expect(page.getByRole("heading", { name: "New target" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "ENSv2 name" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("ENS name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Check name" })).toBeVisible();

  await page.getByRole("tab", { name: "Coverage policy" }).click();
  await expect(page.getByText("Reference coverage policy")).toBeVisible();
  await expect(page.getByText("120 second term")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create policy target" })).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});
