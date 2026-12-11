const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [320, 390, 768]) {
      const p = await browser.newPage({
        viewport: { width, height: 640 },
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(4500);
      await p.goto("http://127.0.0.1:8412/");
      const click = (t) => p.getByText(t, { exact: true }).first().click();
      const close = () => p.click("dialog[open] .dismiss");
      const fits = async () =>
        assert.ok(
          await p.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth &&
              (!d.open || d.scrollWidth <= d.clientWidth + 1),
          ),
        );
      await p.getByRole("button", { name: "设置", exact: true }).click();
      await fits();
      await close();
      await click("用餐计划");
      await click("选店安排一餐");
      await p.waitForSelector("dialog", { state: "hidden" });
      await click("朋友约饭");
      await click("选店发起约饭");
      await p.fill("#groupSearch", "Beach Road");
      await p.locator("#groupChoices button").first().click();
      await p.getByText("用各自的手机选").waitFor();
      await fits();
      await close();
      await click("完整菜单");
      await p.fill("#dishSearch", "nasi");
      const rows = p.locator(".menuGrid .course:visible");
      assert.ok((await rows.count()) > 0);
      assert.match(await rows.first().innerText(), /nasi/i);
      await rows.first().locator(".quantity button").last().click();
      assert.equal(await p.inputValue("#dishSearch"), "nasi");
      await p.fill("#dishSearch", "no-such-dish");
      assert.equal(await rows.count(), 0);
      await click("查看全部");
      assert.ok((await rows.count()) > 5);
      await fits();
      await click("这一桌 · " + (await p.evaluate(() => table.length)));
      await p.click(".backShop");
      await p.waitForSelector("#sgQuery");
      await click("我的口味");
      await fits();
      await p.check("[name=flavour]");
      await click("保存口味");
      await click("☆ 星图");
      await fits();
      await click("选一家店");
      await p.waitForSelector("#sgQuery");
      assert.deepEqual(errors, []);
      await p.close();
      console.log("PASS", width);
    }
  } finally {
    await browser.close();
  }
})();
