import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";

import { chromium, type Page } from "@playwright/test";

const BASE = "https://trysolyn.vercel.app";
const OUT = join(process.cwd(), "..", "evidence", "video", "recordings");
const OWNER = "0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90";
const GUARDIAN = "0x8A3F4b2C9D1e6f7a0B5c8D3E2F1a9C7b6D4E8f10";
const POLICY = "11155111:0x922e635e8d0e183235dedb7bb8c8c9f317d6d949:4";
const ENS_V2 = "11155111:0x922e635e8d0e183235dedb7bb8c8c9f317d6d949:2";
const ENS_V1 = "11155111:0xb94f900f2a025078e759799d6b35c33d1543f044:1";
const POLICY_V1 = "11155111:0xb94f900f2a025078e759799d6b35c33d1543f044:4";
const REJECT_TX = "0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625";

function targetUrl(id: string) {
  return `${BASE}/app?target=${encodeURIComponent(id)}`;
}

async function installCursor(page: Page) {
  await page.addInitScript(`
    (() => {
      const mount = () => {
        if (document.getElementById("__solyn_cursor")) return;
        const c = document.createElement("div");
        c.id = "__solyn_cursor";
        c.style.cssText = "position:fixed;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid rgba(255,255,255,.98);border-radius:999px;background:rgba(15,13,20,.92);box-shadow:0 0 0 1px rgba(0,0,0,.55),0 3px 12px rgba(0,0,0,.38);z-index:2147483647;pointer-events:none;transition:left 160ms ease-out,top 160ms ease-out,transform 120ms ease-out;";
        const dot = document.createElement("span");
        dot.style.cssText = "position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:999px;background:#fff;";
        c.appendChild(dot);
        document.body.appendChild(c);
      };
      if (document.body) mount();
      else document.addEventListener("DOMContentLoaded", mount);
      document.addEventListener("mousemove", (event) => {
        const c = document.getElementById("__solyn_cursor");
        if (!c) return;
        c.style.left = event.clientX + "px";
        c.style.top = event.clientY + "px";
      }, { passive: true });
      document.addEventListener("mousedown", () => {
        const c = document.getElementById("__solyn_cursor");
        if (c) c.style.transform = "scale(0.66)";
      });
      document.addEventListener("mouseup", () => {
        const c = document.getElementById("__solyn_cursor");
        if (c) window.setTimeout(() => { c.style.transform = "scale(1)"; }, 140);
      });
    })();
  `);
}

async function installWallet(page: Page, address: string) {
  await page.addInitScript(`
    (() => {
      const address = ${JSON.stringify(address)};
      const provider = {
        isMetaMask: true,
        request: async ({ method }) => {
          if (method === "eth_accounts") return [];
          if (method === "eth_requestAccounts") return [address];
          if (method === "eth_chainId") return "0xaa36a7";
          if (method === "wallet_switchEthereumChain") return null;
          if (method === "wallet_addEthereumChain") return null;
          if (method === "eth_sendTransaction") throw new Error("recording only");
          return null;
        },
        on: () => undefined,
        removeListener: () => undefined,
      };
      window.ethereum = provider;
    })();
  `);
}

async function move(page: Page, x: number, y: number, wait = 260) {
  await page.mouse.move(x, y, { steps: 18 });
  await page.waitForTimeout(wait);
}

async function tap(page: Page, selector: string, wait = 700) {
  const locator = page.locator(selector).first();
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  await move(page, box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(wait);
}

async function connect(page: Page) {
  const button = page.locator(".wallet-button").first();
  await button.click();
  await page.waitForFunction(
    () => document.querySelector(".wallet-button")?.textContent?.includes("0x"),
    undefined,
    { timeout: 20_000 },
  );
  await page.waitForTimeout(600);
}

async function hover(page: Page, selector: string, wait = 600) {
  const locator = page.locator(selector).first();
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) return;
  await move(page, box.x + box.width / 2, box.y + Math.min(28, box.height / 2));
  await page.waitForTimeout(wait);
}

type Clip = { name: string; address: string; run: (page: Page) => Promise<void> };

const clips: Clip[] = [
  {
    name: "01-dashboard",
    address: OWNER,
    run: async (page) => {
      await page.goto(`${BASE}/app`, { waitUntil: "networkidle" });
      await page.waitForSelector(".target-row");
      await connect(page);
      await page.waitForTimeout(900);
      await hover(page, ".target-row:nth-of-type(2)");
      await page.waitForTimeout(500);
      await tap(page, '.target-row:has-text("Coverage policy")', 1600);
      await page.waitForSelector(".detail-title");
      await page.waitForTimeout(1200);
    },
  },
  {
    name: "02-policy",
    address: OWNER,
    run: async (page) => {
      await page.goto(targetUrl(POLICY), { waitUntil: "networkidle" });
      await page.waitForSelector(".detail-title");
      await connect(page);
      await page.waitForTimeout(700);
      await hover(page, ".detail-title");
      await page.waitForTimeout(500);
      await hover(page, "text=Funding health");
      await page.waitForTimeout(1400);
      await page.mouse.wheel(0, 260);
      await page.waitForTimeout(900);
    },
  },
  {
    name: "03-evidence-v2",
    address: OWNER,
    run: async (page) => {
      await page.goto(`${BASE}/evidence#v2`, { waitUntil: "networkidle" });
      await page.waitForTimeout(900);
      await page.locator("#v2").scrollIntoViewIfNeeded();
      await page.waitForTimeout(1200);
      const rows = page.locator("#v2 .evidence-ledger-row");
      const count = await rows.count();
      if (count > 0) await hover(page, "#v2 .evidence-ledger-row:nth-of-type(2)");
      await page.waitForTimeout(1000);
    },
  },
  {
    name: "04-ens-archive",
    address: OWNER,
    run: async (page) => {
      await page.goto(targetUrl(ENS_V1), { waitUntil: "networkidle" });
      await page.waitForSelector(".detail-title");
      await page.waitForTimeout(900);
      await hover(page, "text=V1 archive");
      await page.waitForTimeout(1200);
      await page.locator("text=Full evidence timeline").scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      const steps = page.locator(".evidence-step");
      if ((await steps.count()) > 1) await hover(page, ".evidence-step:nth-of-type(2)");
      await page.waitForTimeout(1000);
      await page.mouse.wheel(0, 360);
      await page.waitForTimeout(900);
    },
  },
  {
    name: "05-failure",
    address: OWNER,
    run: async (page) => {
      await page.goto(targetUrl(POLICY_V1), { waitUntil: "networkidle" });
      await page.waitForSelector(".detail-title");
      await page.waitForTimeout(700);
      await page.locator("text=Renewal callback failed").first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await hover(page, "text=Renewal callback failed");
      await page.waitForTimeout(1400);
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(900);
    },
  },
  {
    name: "05b-ledger",
    address: OWNER,
    run: async (page) => {
      await page.goto(`${BASE}/evidence`, { waitUntil: "networkidle" });
      await page.waitForTimeout(700);
      const failed = page.locator(".evidence-ledger-row").filter({ hasText: "failed" }).first();
      await failed.scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      const box = await failed.boundingBox();
      if (box) {
        await move(page, box.x + 220, box.y + box.height / 2);
        await page.waitForTimeout(900);
        await move(page, box.x + 620, box.y + box.height / 2);
        await page.waitForTimeout(900);
      }
      await page.mouse.wheel(0, 180);
      await page.waitForTimeout(900);
    },
  },
  {
    name: "06-invalid-card",
    address: OWNER,
    run: async (page) => {
      await page.goto(`${BASE}/evidence`, { waitUntil: "networkidle" });
      await page.locator("text=A direct call cannot renew").scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await hover(page, ".evidence-reject-card");
      await page.waitForTimeout(1600);
      await page.mouse.wheel(0, 220);
      await page.waitForTimeout(800);
    },
  },
  {
    name: "07-etherscan-reject",
    address: OWNER,
    run: async (page) => {
      await page.goto(`https://sepolia.etherscan.io/tx/${REJECT_TX}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(5000);
      await page.evaluate(() => {
        for (const selector of ["#cookie-banner", ".cookie-banner", "[id*=cookie]", "[class*=cookie]"]) {
          document.querySelectorAll(selector).forEach((el) => {
            (el as HTMLElement).style.display = "none";
          });
        }
      });
      await page.waitForTimeout(1200);
      await page.mouse.move(960, 480, { steps: 12 });
      await page.waitForTimeout(1200);
    },
  },
  {
    name: "08-guardian",
    address: GUARDIAN,
    run: async (page) => {
      await page.goto(targetUrl(POLICY), { waitUntil: "networkidle" });
      await page.waitForSelector(".detail-title");
      await connect(page);
      await page.waitForTimeout(900);
      await page.locator("text=You are the guardian for this target").scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await hover(page, "text=You are the guardian for this target");
      await page.waitForTimeout(1400);
      await hover(page, 'button:has-text("Add funds")');
      await page.waitForTimeout(800);
      await hover(page, 'button:has-text("Pause")');
      await page.waitForTimeout(1200);
    },
  },
  {
    name: "09-owner",
    address: OWNER,
    run: async (page) => {
      await page.goto(targetUrl(POLICY), { waitUntil: "networkidle" });
      await page.waitForSelector(".detail-title");
      await connect(page);
      await page.waitForTimeout(700);
      await tap(page, 'button:has-text("Manage rules")', 900);
      await page.waitForTimeout(900);
      await page.locator("text=Guardian").first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await hover(page, 'input[id^="guardian-"]');
      await page.waitForTimeout(1400);
      await page.mouse.wheel(0, 220);
      await page.waitForTimeout(800);
    },
  },
  {
    name: "10-deposit",
    address: OWNER,
    run: async (page) => {
      await page.goto(targetUrl(ENS_V2), { waitUntil: "networkidle" });
      await page.waitForSelector(".detail-title");
      await connect(page);
      await page.waitForTimeout(700);
      await tap(page, 'button:has-text("Add funds")', 800);
      await page.waitForTimeout(600);
      await page.locator('input[id^="amount-"]').fill("0.5");
      await page.waitForTimeout(900);
      await hover(page, 'button:has-text("Deposit")');
      await page.waitForTimeout(1400);
    },
  },
  {
    name: "11-sourcify",
    address: OWNER,
    run: async (page) => {
      await page.goto("https://repo.sourcify.dev/11155111/0x922e635e8d0e183235dedb7bb8c8c9f317d6d949", {
        waitUntil: "domcontentloaded",
      });
      await page.waitForTimeout(6000);
      await page.mouse.move(960, 420, { steps: 12 });
      await page.waitForTimeout(1200);
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(900);
    },
  },
  {
    name: "12-health",
    address: OWNER,
    run: async (page) => {
      await page.goto(`${BASE}/api/health`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1200);
      await page.mouse.move(960, 300, { steps: 10 });
      await page.waitForTimeout(900);
    },
  },
];

async function record(clip: Clip) {
  const dir = join(OUT, clip.name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir, size: { width: 1920, height: 1080 } },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await installWallet(page, clip.address);
  await installCursor(page);
  try {
    await clip.run(page);
  } catch (error) {
    console.error(`clip ${clip.name} failed:`, error instanceof Error ? error.message : error);
  }
  await page.waitForTimeout(400);
  await context.close();
  await browser.close();
  const file = readdirSync(dir).find((entry) => entry.endsWith(".webm"));
  if (file) {
    renameSync(join(dir, file), join(OUT, `${clip.name}.webm`));
    rmSync(dir, { recursive: true, force: true });
    console.log(`recorded ${clip.name}`);
  } else {
    console.error(`no video for ${clip.name}`);
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const only = process.argv[2];
  for (const clip of clips) {
    if (only && clip.name !== only) continue;
    await record(clip);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
