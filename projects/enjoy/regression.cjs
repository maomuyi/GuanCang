const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
      }),
      p = await c.newPage(),
      q = await c.newPage(),
      errors = [];
    for (const t of [p, q]) {
      t.setDefaultTimeout(5000);
      t.on("pageerror", (e) => errors.push(e.message));
      await t.goto("http://127.0.0.1:8412");
    }
    await q.route("**/api/search", (r) => r.fulfill({ json: [] }));
    await q.evaluate(() => setCity("深圳"));
    await p.evaluate(() =>
      mutateCatalog((x) => {
        x.places.push({
          name: "小馆",
          city: "深圳",
          address: "街",
          currency: "CNY",
        });
        for (const period of ["午市", "晚市", "过期"])
          x.dishes.push({
            store: 4,
            raw: period + "饭",
            cn: "",
            price: 80,
            group: "主食",
            period,
            until: period === "过期" ? "2020-01-01" : "",
          });
      }),
    );
    await q.getByText("小馆", { exact: true }).waitFor();
    const visit = (hour, cap) =>
      p.evaluate(
        ([hour, cap]) => {
          home();
          time = hour;
          budget = cap;
          n = 1;
          openShop(4);
          return table;
        },
        [hour, cap],
      );
    assert.deepEqual(await visit("12:00", 100), [8]);
    assert.deepEqual(await visit("19:00", 100), [9]);
    await p.getByRole("button", { name: "换一道" }).click();
    assert.match(await p.locator("dialog").innerText(), /没有其他/);
    await p.locator(".dismiss").click();
    assert.deepEqual(await visit("19:00", 20), []);
    await visit("12:00", 100);
    await p.getByRole("button", { name: "锁定", exact: true }).click();
    assert.deepEqual(await visit("19:00", 20), [8]);
    await p.getByText(/已超出人均预算/).waitFor();
    await p.evaluate(() => {
      localStorage.meals = JSON.stringify([
        { s: 4, date: "2026-01-01", table: [8], n: 1, note: "" },
      ]);
      correctDish(8);
    });
    await q.evaluate(() => {
      openShop(4);
      correctDish(8);
    });
    await p.fill("#correction [name=price]", "99");
    await p.fill("#correction [name=raw]", "新版午饭");
    await p.click("#correction .blue");
    await p.waitForFunction(() => !d.open);
    await q.fill("#correction [name=cn]", "另一译名");
    await q.click("#correction .blue");
    await q.getByText(/这道菜已在别处修改/).waitFor();
    assert.equal(await q.inputValue("#correction [name=cn]"), "另一译名");
    assert.equal(
      await q.evaluate(() => JSON.parse(localStorage.catalog).dishes[0].price),
      99,
    );
    await p.evaluate(() => shareMeal(0));
    assert.match(await p.inputValue("#preview"), /午市饭/);
    await p.uncheck("#withDishes");
    assert.equal(await p.inputValue("#preview"), "小馆");
    assert.deepEqual(errors, []);
    console.log(
      "PASS time, budget, locks, swaps, conflict, history and sharing",
    );
  } finally {
    await browser.close();
  }
})();
