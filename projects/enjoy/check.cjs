// 启动本地服务后，在装有 Playwright 和 Chrome 的环境执行 node check.cjs
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    await p.goto("http://127.0.0.1:8412");
    await p.screenshot({ path: "/tmp/enjoy-v4.png" });
    assert.equal(await p.getByText("南街小馆", { exact: true }).count(), 0);
    await p.getByLabel("搜餐厅").fill("鼎泰丰");
    await click("查找");
    assert.ok((await p.locator(".card").count()) > 1);
    await p.getByLabel("搜餐厅").fill("");
    await click("帮我选");
    await click("看看推荐");
    await p.locator(".card").first().click();
    await p.goBack();
    await p.locator("#sgQuery").waitFor();
    await p.goForward();
    await click("完整菜单");
    await click("甜品");
    await click("煎蕊");
    await p.locator("dialog").getByText("＋ 加入这一桌").click();
    await click("查看这一桌");
    await click("撤销调整");
    await p.getByRole("button", { name: "锁定", exact: true }).first().click();
    await p.getByLabel("人数").selectOption("4");
    assert.match(await p.locator(".tray").innerText(), /人均约 S\$16/);
    await click("采用建议，保留锁定菜");
    assert.equal(
      await p.locator('.ops button[aria-pressed="true"]').count(),
      1,
    );
    await p.reload();
    await p.locator(".restaurant").waitFor();
    assert.equal(
      await p.locator('.ops button[aria-pressed="true"]').count(),
      1,
    );
    assert.equal(await p.getByLabel("人数").inputValue(), "4");
    await p.screenshot({ path: "/tmp/meal-v4.png" });
    await click("记下这顿饭");
    await click("确认吃过，点亮星图");
    await p.screenshot({ path: "/tmp/stars-v4.png", animations: "disabled" });
    await p.locator(".atlas p button[aria-pressed]").first().click();
    await click("回看这一桌");
    assert.match(await p.locator("dialog").innerText(), /4 人/);
    await click("编辑手记");
    await p.locator("#note").fill("下次还点鱼");
    await click("保存修改");
    await click("选择分享内容");
    assert.ok(
      !(await p.locator("#preview").inputValue()).includes("下次还点鱼"),
    );
    await p.locator("#withNote").check();
    assert.ok(
      (await p.locator("#preview").inputValue()).includes("下次还点鱼"),
    );
    await click("返回手记");
    await click("关闭");
    await click("找吃的");
    await click("帮我选");
    await p.locator("#ban").fill("海鲜");
    await click("看看推荐");
    assert.equal(await p.getByText("南街小馆", { exact: true }).count(), 0);
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
