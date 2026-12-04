const { chromium } = require("playwright");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl"] });
  const page = await browser.newPage({
    viewport: { width: 1800, height: 1100 },
    deviceScaleFactor: 2,
  });
  page.on("console", (msg) => console.log("BROWSER", msg.type(), msg.text()));
  page.on("pageerror", (err) => console.log("PAGEERROR", err.message));
  await page.goto(`file://${path.resolve(__dirname, "hero-ribbon-3d.html")}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.screenshot({
    path: path.resolve(__dirname, "../imagery/hero-ribbon.png"),
    omitBackground: false,
  });
  await browser.close();
})();
