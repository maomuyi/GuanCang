const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    c.setDefaultTimeout(3500);
    const p = await c.newPage(),
      q = await c.newPage(),
      errors = [];
    for (const t of [p, q]) t.on("pageerror", (e) => errors.push(e.message));
    const click = (t, v) => t.getByText(v, { exact: true }).first().click();
    for (const t of [p, q]) {
      await t.goto("http://127.0.0.1:8412");
      await t
        .locator(".card")
        .nth(t === p ? 0 : 1)
        .click();
    }
    await p.getByLabel("人数").selectOption("4");
    await p.locator('.ops [aria-label="锁定"]').first().click();
    await p.reload();
    await click(p, "采用建议，保留锁定菜");
    await p.getByRole("button", { name: "移除", exact: true }).first().click();
    await p.locator('.ops [aria-label="锁定"]').first().click();
    assert.equal(await p.locator("#toast button").count(), 0);
    for (const t of [p, q]) await click(t, "记下这顿饭");
    await Promise.all([p, q].map((t) => click(t, "确认吃过，点亮星图")));
    await p.locator(".memory").nth(1).waitFor();
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.meals).length),
      2,
    );
    for (const t of [p, q]) {
      await t.locator(".memory").first().click();
      await click(t, "编辑手记");
      await t.fill("#note", t === p ? "A" : "B");
    }
    await click(p, "保存修改");
    await click(q, "保存修改");
    const status = q.locator("form.journal > .journal-status");
    await status.waitFor();
    assert.match(await status.innerText(), /这条手记已在别处/);
    assert(await status.evaluate(el => {
      const r=el.getBoundingClientRect();
      return !el.closest("details") && r.top>=0 && r.bottom<=innerHeight &&
        el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    assert.equal(await q.inputValue("#note"), "B");
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.meals)[0].note),
      "A",
    );
    {
      const a = p,
        z = q;
      const click = (page, t) =>
        page.getByText(t, { exact: true }).first().click();
      await a.goto("http://127.0.0.1:8412");
      await click(a, "找吃的");
      await click(a, "帮我选");
      await a.fill("#wish", "两人约会");
      await a.goBack();
      assert.match(a.url(), /8412/);
      await click(a, "帮我选");
      assert.equal(await a.inputValue("#wish"), "两人约会");
    }
    assert.deepEqual(errors, []);
    console.log("PASS review");
  } finally {
    await b.close();
  }
})();
