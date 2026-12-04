import { expect, test } from "@playwright/test";

test("landing page renders the hero and proof", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("The renewal was");
  await expect(page.getByText("Non-custodial renewal safety net")).toBeVisible();
  await expect(page.locator(".proof-strip").getByText("ENS renewals", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add a name" }).first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("mobile menu opens and closes", async ({ page }) => {
    await page.goto("/");
    await page.locator(".nav-menu-button").click();
    await expect(page.locator(".mobile-menu")).toBeVisible();
    await expect(page.locator(".mobile-menu").getByRole("link", { name: "Problem" })).toBeVisible();
    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(page.locator(".mobile-menu")).not.toBeVisible();
  });
});

test("evidence page renders the rejection and verification blocks", async ({ page }) => {
  await page.goto("/evidence");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Every renewal");
  await expect(page.getByText("Rejected invalid caller")).toBeVisible();
  await expect(page.locator(".evidence-reject-card").getByText("NotAuthorized", { exact: true })).toBeVisible();
  await expect(page.getByText("Verify yourself")).toBeVisible();
});
