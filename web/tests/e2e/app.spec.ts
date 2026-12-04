import { expect, test } from "@playwright/test";

import { mockApis } from "./fixtures";

test("dashboard renders targets, funding health and evidence", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await mockApis(page);
  await page.goto("/app");

  await expect(page.getByRole("heading", { name: "Targets" })).toBeVisible();
  await expect(page.getByText("solyn-v2-101.eth").first()).toBeVisible();
  await expect(page.getByText("Next renewal")).toBeVisible();

  await page.locator(".target-row").first().click();
  await expect(page.locator(".detail-title")).toContainText("solyn-v2-101.eth");
  await expect(page.getByText("Funding health")).toBeVisible();
  await expect(page.getByText("Estimated renewals")).toBeVisible();
  await expect(page.getByText("Full evidence timeline")).toBeVisible();
  await expect(page.getByText("Renewal callback confirmed")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});

test.describe("mobile app", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("mobile app menu opens and shows navigation", async ({ page }) => {
    await mockApis(page);
    await page.goto("/app");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog", { name: "App menu" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "App menu" }).getByRole("link", { name: "New target" })).toBeVisible();
    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(page.getByRole("dialog", { name: "App menu" })).not.toBeVisible();
  });
});

test("recovery notice appears after a failed cycle", async ({ page }) => {
  const recoveryDetail = {
    ...(await import("./fixtures")).detail,
    renewals: [
      {
        id: "failed",
        targetId: "11155111:0xb94f900f2a025078e759799d6b35c33d1543f044:1",
        cycleExpiry: "2027-01-29T11:43:48.000Z",
        status: "failed",
        reason: "insufficient_balance",
        amount: "613701",
        originTxHash: null,
        reactiveTxHash: "0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6",
        reactiveBlock: 9932101,
        callbackTxHash: "0x3c984daa9721a298efce7fdd9a1754fc920f6a3f70acb8890b8de1acbac4f89e",
        callbackBlock: 12269400,
        oldExpiry: null,
        newExpiry: null,
        createdAt: "2026-12-04T12:00:00.000Z",
        confirmedAt: "2026-12-04T12:00:05.000Z",
      },
      {
        id: "recovered",
        targetId: "11155111:0xb94f900f2a025078e759799d6b35c33d1543f044:1",
        cycleExpiry: "2027-01-29T11:43:48.000Z",
        status: "confirmed",
        reason: null,
        amount: "613701",
        originTxHash: null,
        reactiveTxHash: "0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6",
        reactiveBlock: 9932101,
        callbackTxHash: "0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4",
        callbackBlock: 12269406,
        oldExpiry: "2027-01-29T11:43:48.000Z",
        newExpiry: "2027-02-26T11:43:48.000Z",
        createdAt: "2026-12-04T12:10:00.000Z",
        confirmedAt: "2026-12-04T12:10:12.000Z",
      },
    ],
  };

  await mockApis(page);
  await page.route("**/api/targets/*", (route) => route.fulfill({ json: recoveryDetail }));
  await page.goto("/app");
  await page.locator(".target-row").first().click();
  await expect(page.getByText("Recovered after a failed attempt")).toBeVisible();
});

test("guardian sees top-up and pause, not owner controls", async ({ page }) => {
  const guardian = "0x9999999999999999999999999999999999999999";
  const owner = "0x1111111111111111111111111111111111111111";
  const guardianDetail = {
    ...(await import("./fixtures")).detail,
    target: { ...(await import("./fixtures")).target, owner, guardian },
    live: { ...(await import("./fixtures")).live, owner },
  };

  await page.addInitScript(`
    (() => {
      const address = ${JSON.stringify(guardian)};
      const provider = {
        request: async ({ method }) => {
          if (method === "eth_accounts") return [];
          if (method === "eth_requestAccounts") return [address];
          if (method === "eth_chainId") return "0xaa36a7";
          if (method === "wallet_switchEthereumChain") return null;
          return null;
        },
        on: () => undefined,
        removeListener: () => undefined,
      };
      window.ethereum = provider;
    })();
  `);

  await mockApis(page);
  await page.route("**/api/targets/*", (route) => route.fulfill({ json: guardianDetail }));
  await page.goto("/app");
  await page.locator(".wallet-button").click();
  await page.waitForFunction(
    () => document.querySelector(".wallet-button")?.textContent?.includes("0x"),
    undefined,
    { timeout: 15_000 },
  );
  await page.locator(".target-row").first().click();

  await expect(page.getByText("You are the guardian for this target")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add funds" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Withdraw" })).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Manage rules" })).not.toBeVisible();
});
