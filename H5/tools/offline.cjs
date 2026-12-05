const { chromium } = require("playwright"),
  assert = require("assert");
(async () => {
  const b = await chromium.launch(
    process.env.CHROME ? { channel: "chrome" } : {},
  );
  try {
    const ctx = await b.newContext({
        viewport: { width: 402, height: 874 },
        reducedMotion: "reduce",
      }),
      p = await ctx.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(3500);
    await p.goto("http://127.0.0.1:8756/");
    await p.evaluate(() => navigator.serviceWorker.ready);
    await ctx.setOffline(true);
    await p.reload();
    await p.locator("nav").waitFor();
    console.log("offline ok");
    const a = (k) =>
      p
        .locator('[data-do="' + k + '"]')
        .last()
        .click();
    await a("tab:2");
    await a("open:sim");
    await p.locator("[data-set=simprice]").fill("5.8");
    await p.locator("[data-set=simbudget]").fill("2000000");
    await a("btcLine");
    assert.match(await p.locator("dialog").innerText(), /复核 BTC/);
    await a("done");
    await a("open:method");
    await p.locator("[data-set=fee]").fill("35");
    await a("done");
    await a("set:risk:1");
    let ch = p.locator("[data-chart=study]");
    await ch.scrollIntoViewIfNeeded();
    let box = await ch.boundingBox();
    await p.mouse.move(box.x + 20, box.y + 60);
    await p.mouse.down();
    await p.mouse.move(box.x + 150, box.y + 60, { steps: 20 });
    await p.mouse.up();
    assert(+(await ch.getAttribute("aria-valuenow")) < 60);
    await a("open:rules");
    await a("set:custom:1");
    await p.fill("[name=r2]", "1");
    await p.locator("#rules .primary").click();
    await a("undo");
    await a("tab:1");
    await a("open:ledger");
    p.on("dialog", (d) => d.accept());
    let [f] = await Promise.all([p.waitForEvent("filechooser"), a("csv")]);
    await f.setFiles({
      name: "demo.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("日期,类型,标的,金额\n2026-01-01,买入,标普,500"),
    });
    await p.getByText("新增 1 条记录").waitFor();
    assert.deepEqual(errors, []);
    console.log("sliders, chart, custom rules, CSV passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
