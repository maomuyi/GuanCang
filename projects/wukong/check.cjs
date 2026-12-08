// 启动本地服务后，在装有 Playwright 和 Chrome 的环境执行 node check.cjs
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
    p.setDefaultTimeout(3500);
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    await p.goto("http://127.0.0.1:8411");
    await click("进入首页");
    await p.reload();
    assert.equal(await p.locator("dialog").isVisible(), false);
    await p.screenshot({ path: "/tmp/wukong-v4.png" });
    await click("造己");
    await p.locator("dialog").getByText("写反馈").click();
    await p.getByRole("button",{name:"更多操作"}).click();
    await click("保存到本机");
    assert.match(await p.locator("output").innerText(), /添加附件/);
    await p.locator("[type=file]").setInputFiles(__dirname + "/logo.png");
    await click("取消");
    await p.locator("dialog").getByText("写反馈").click();
    assert.equal(await p.locator("section img").count(), 1);
    await p.getByRole("button",{name:"更多操作"}).click();
    await click("保存到本机");
    await p.getByText("已保存到本机").waitFor();
    const size = await p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const q = indexedDB.open("ideas");
          q.onerror = reject;
          q.onsuccess = () => {
            const r = q.result
              .transaction("inbox")
              .objectStore("inbox")
              .getAll();
            r.onsuccess = () => resolve(r.result[0].files[0].size);
          };
        }),
    );
    assert.ok(size > 0);
    await click("我的反馈");
    await p.locator(".recordSummary").first().click();
    await p.getByRole("button",{name:"管理本机副本"}).click();
    await p.getByLabel("处理状态").selectOption("已归档");
    await p.locator(".ideaMeta small").filter({hasText:"已归档"}).waitFor();
    await p.reload();
    await p.getByRole("button",{name:"个人中心"}).click();
    await click("我的反馈");
    assert.equal(await p.getByLabel("处理状态").inputValue(), "已归档");
    await click("返回");
    await click("返回");
    await p.getByRole("button", { name: "写反馈", exact: true }).first().click();
    await p
      .locator("[type=file]")
      .setInputFiles(Array(4).fill(__dirname + "/logo.png"));
    assert.equal(await p.locator("section img").count(), 3);
    assert.match(await p.locator("output").innerText(), /上限/);
    console.log("PASS");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
