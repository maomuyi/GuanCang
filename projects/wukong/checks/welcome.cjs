const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion });
      await page.goto("http://127.0.0.1:8411/", { waitUntil: "domcontentloaded" });
      const splash = page.locator(".launchMark");
      if (reducedMotion === "reduce") assert.equal(await splash.count(), 0);
      else await splash.waitFor({ state: "visible", timeout: 1000 });
      await splash.waitFor({ state: "detached", timeout: 2000 });
      const panels = page.locator(".windows img");
      assert.equal(await panels.count(), 3);
      await panels.evaluateAll(images => Promise.all(images.map(image => image.decode())));
      await page.getByRole("button", { name: "进入首页" }).click();
      await page.reload();
      assert.equal(await page.locator(".firstVisit").count(), 0);
      await page.getByRole("button", { name: "写反馈" }).click();
      await page.locator(".ideaForm").waitFor({ timeout: 3000 });
      await page.close();
    }
    console.log("PASS launch, reduced motion, first visit, return and compose");
  } finally { await browser.close(); }
})();
