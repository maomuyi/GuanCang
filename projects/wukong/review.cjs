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
    await p.goto("http://127.0.0.1:8411");
    await click(p, "进入首页");
    await p.getByRole("button",{name:"个人中心"}).click();
    await click(p, "返回");
    await p.waitForTimeout(260);
    await p.getByRole("button", { name: "写反馈", exact: true }).first().click();
    await click(p, "取消");
    await p.locator("dialog[open]").waitFor({ state: "detached" });
    await p.waitForTimeout(260);
    await p.getByRole("button", { name: "写反馈", exact: true }).first().click();
    await p.goBack();
    await p.locator("dialog[open]").waitFor({ state: "detached" });
    assert.match(p.url(), /8411/);
    {
      const a = p,
        z = q;
      const click = (page, t) =>
        page.getByText(t, { exact: true }).first().click();
      for (const p of [a, z]) {
        await p.goto("http://127.0.0.1:8411");
        await p.getByRole("button", { name: "写反馈", exact: true }).first().click();
      }
      for (const p of [a, z]) {
        await p.fill("textarea", p === a ? "A" : "B");
        await p.getByText("草稿已保存").waitFor();
      }
      await a.getByRole("button",{name:"更多操作"}).click();
    await click(a, "保存到本机");
      await click(a, "完成");
      await z.reload();
      await z.getByRole("button", { name: "写反馈", exact: true }).first().click();
      await z.getByText("已恢复草稿").waitFor();
      assert.equal(await z.inputValue("textarea"), "B");
    }
    assert.deepEqual(errors, []);
    console.log("PASS review");
  } finally {
    await b.close();
  }
})();
