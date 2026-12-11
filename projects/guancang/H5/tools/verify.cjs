// Run with Playwright installed in the test environment. No dependency is shipped to users.
const { webkit, chromium } = require("playwright"),
  assert = require("node:assert/strict");
const url = process.argv[2] || "http://127.0.0.1:8756/";
(async () => {
  for (const engine of [webkit, chromium]) {
    const browser = await engine.launch(
      engine === chromium && process.env.CHROME ? { channel: "chrome" } : {},
    );
    try {
      const p = await browser.newPage({
        viewport: { width: 402, height: 874 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: "reduce",
        serviceWorkers: "block",
        acceptDownloads: true,
      });
      p.setDefaultTimeout(5000);
      let errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      await p.goto(url);
      const a = (k) =>
          p
            .locator('[data-do="' + k + '"]')
            .last()
            .click(),
        tab = (i) => a("tab:" + i),
        close = async () => {
          while (await p.locator("dialog[open]").count()) {
            let old = await p.evaluate(() => location.hash);
            await p.locator("dialog .sheetbar button").first().click();
            await p.waitForFunction((x) => location.hash !== x, old);
          }
        };
      const download = async (k) => {
        const [d] = await Promise.all([p.waitForEvent("download"), a(k)]);
        assert.equal(await d.failure(), null);
        return require("node:fs").readFileSync(await d.path());
      };
      assert.deepEqual(
        await p.evaluate(() => [
          +D.today.toFixed(2),
          +D.gain.toFixed(2),
          D.dates.length,
          +trial(60).rate.toFixed(2),
          +trial(60, 120, false).rate.toFixed(2),
          +stats(trial(60)).max.toFixed(2),
          signal().gap,
        ]),
        [561.15, 12365, 730, 34.57, 44.83, -8.74, 470400],
      );
      await p.emulateMedia({ colorScheme: "light" });
      await a("toggle-theme");
      await p.reload();
      assert(await p.locator("html.dark").count());
      await a("open:settings");
      const appearance = p.getByLabel("外观", { exact: true });
      assert.equal(await appearance.inputValue(), "深色");
      await appearance.selectOption({ label: "跟随系统" });
      assert.equal(await p.locator("html.dark").count(), 0);
      await close();
      await p.reload();
      for (const colorScheme of ["light", "dark"]) {
        await p.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        const dark = colorScheme === "dark";
        for (let i = 0; i < 3; i++) {
          await tab(i);
          await p.evaluate(() => window.scrollTo(0, 0));
          await p.waitForFunction(() => !document.querySelector("header.scrolled"));
          const colors = await p.evaluate(() => {
            const hero = document.querySelector(".hero");
            return {
              background: getComputedStyle(document.body).backgroundColor,
              header: getComputedStyle(document.querySelector("header")).backgroundColor,
              hero: hero && getComputedStyle(hero, "::before").backgroundColor,
              browser: document.querySelector('meta[name="theme-color"]').content,
            };
          });
          assert.equal(colors.header, colors.background);
          if (i < 2) assert.equal(colors.hero, colors.background);
          assert.equal(colors.browser, dark ? "#1c222b" : "#f3f3f3");
        }
      }
      await a("set:risk:1");
      await a("set:focus:1");
      assert.match(await p.locator("#study").innerText(), /11 个月/);
      await a("open:daily");
      await a("set:asset:1");
      await a("set:loss:1");
      assert.match(await p.locator("dialog").innerText(), /修复 20 天/);
      await close();
      await a("set:section:1");
      await a("riskJump");
      await a("set:section:2");
      await a("set:horizon:36");
      await a("open:method");
      await close();
      assert.match(await p.locator("main").innerText(), /买入概率/);
      await a("open:rules");
      assert.match(await p.locator("dialog").innerText(), /磐石阶梯 · 执行顺序/);
      await close();
      await a("open:write");
      await p.locator("textarea").fill("测试手记");
      await p.locator("#journal .primary").click();
      await a("open:notes");
      await close();
      await tab(1);
      for (const days of [30, 360, 7]) {
        await p.locator("[data-set=contributionDays]").selectOption(String(days));
        assert.match(await p.locator("main").innerText(), /区间合计/);
      }
      await a("set:closed:1");
      await a("open:history");
      await close();
      await p.locator("input[type=range][data-set=date]").fill("700");
      assert.match(await p.locator("main").innerText(), /历史配置/);
      await a("open:add");
      await p.fill("[name=name]", "测试");
      await p.fill("[name=amount]", "12");
      await p.locator("#trade .primary").click();
      await a("open:ledger");
      await a("set:book:1");
      await p.getByText("测试", { exact: false }).last().waitFor();
      await close();
      await a("open:year");
      await a("poster:-1");
      await p.locator("#inscription").fill("测试");
      await a("set:paper:1");
      assert.equal(
        (await download("download")).subarray(1, 4).toString(),
        "PNG",
      );
      await close();
      await tab(0);
      await a("market:0");
      await a("set:k:1");
      await a("zoom:market");
      await close();
      await a("set:mode:3");
      await a("open:settings");
      await a("open:backup");
      let backup = JSON.parse(await download("backup"));
      assert.equal(backup.pages[0].body, "测试手记");
      assert.equal(backup.trades[0].cents, 1200);
      await close();
      await p.reload();
      await a("open:settings");
      await a("open:backup");
      let [chooser] = await Promise.all([
        p.waitForEvent("filechooser"),
        a("restore"),
      ]);
      // Simulate a round trip through Swift UUID encoding and a conflicting trade edit.
      backup.pages[0].id = backup.pages[0].id.toUpperCase();
      backup.trades[0].id = backup.trades[0].id.toUpperCase();
      backup.trades[0].cents += 1;
      await chooser.setFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(backup)),
      });
      await p.getByText("新增 0 条记录").waitFor();
      const restored = JSON.parse(await download("backup"));
      assert.equal(restored.pages.length, 1);
      assert.equal(restored.trades.length, 1);
      assert.equal(restored.trades[0].cents, 1200);
      await close();
      for (let width of [320, 370, 371, 375, 390, 768]) {
        await p.setViewportSize({ width, height: 812 });
        for (let i = 0; i < 3; i++) {
          await tab(i);
          if (i === 1) {
            assert(await p.locator(".holding-summary b").first().evaluate((amount) => {
              const range = document.createRange();
              range.selectNodeContents(amount);
              return range.getClientRects().length === 1 && amount.scrollWidth <= amount.clientWidth;
            }), "holding amount at " + width);
          }
          assert(
            await p.evaluate(() =>
              [...document.querySelectorAll("main *")].every(
                (e) => e.getBoundingClientRect().right <= innerWidth + 1,
              ),
            ),
            "overflow " + width + " " + i,
          );
        }
      }
      await p.evaluate(() => {
        Object.assign(P, { review: true, reviewTime: "00:00", reviewed: "" });
        notify();
      });
      assert.equal(await p.locator("#toast").innerText(), "每日复盘 · 留几分钟，看看今日得失，写下判断。");
      assert.deepEqual(errors, []);
      console.log(engine.name(), "passed");
    } finally {
      await browser.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
