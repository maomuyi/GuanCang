const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const base = "http://127.0.0.1:18411",
      p = await browser.newPage({ viewport: { width: 375, height: 812 } }),
      admin = await browser.newPage();
    for (const t of [p, admin]) {
      t.setDefaultTimeout(5000);
      t.on("pageerror", (e) => console.error(e.message));
    }
    const click = (t, v) => t.getByText(v, { exact: true }).first().click();
    await p.goto(base);
    await click(p, "进入首页");
    await p.getByRole("button", { name: "写反馈", exact: true }).first().click();
    const note = "测试反馈 " + Date.now();
    await p.fill("textarea", note);
    await p.locator("[type=file]").setInputFiles(__dirname + "/logo.png");
    await p.getByRole("button",{name:"更多操作"}).click();
    await click(p, "保存到本机");
    await click(p, "我的反馈");
    await p.locator(".recordSummary").first().click();
    await click(p, "提交给团队");
    await p.locator(".ideaItem").getByText("已提交", { exact: true }).waitFor();
    await admin.goto(base + "/admin");
    await admin.fill(
      "[type=password]",
      fs.readFileSync(process.env.WUKONG_TEST_KEY, "utf8").trim(),
    );
    await click(admin, "进入后台");
    const row = admin.locator("section").filter({ hasText: note });
    await row.waitFor();
    assert.equal(await row.locator("img").count(),0);
    await row.getByRole("button",{name:/查看附件/}).click();
    await row.locator("img").evaluate(img=>img.decode());
    await row.getByLabel("处理状态").selectOption("已采纳");
    await row.locator("textarea").fill("收到，正在安排");
    await click(row, "保存处理结果");
    await row.getByText("已保存").waitFor();
    await admin.locator("summary").first().click();
    const f = admin.locator("details form").first();
    await f.locator("[name=state]").selectOption("beta");
    await f.locator("[name=url]").fill("https://example.org/");
    await f.locator("[name=update]").fill("测试更新");
    await f.locator("[name=images]").setInputFiles(__dirname + "/logo.png");
    await f.locator("button").click();
    await f.getByText("已保存").waitFor();
    await admin.screenshot({ path: "/tmp/studio-inbox.png" });
    await p.reload();
    await p.getByRole("button",{name:"个人中心"}).click();
    await click(p, "我的反馈");
    await p.locator(".recordSummary").filter({hasText:note}).click();
    await p.getByText(/收到，正在安排/).waitFor();
    const own=p.locator(".entry").filter({hasText:note});
    await own.getByRole("button",{name:/查看附件/}).click();
    await own.locator("img").evaluate(img=>img.decode());
    await p.goto(base + "/#p0");
    await p.getByText("体验 Beta").waitFor();
    assert.equal(
      await p.getByText("体验 Beta").getAttribute("href"),
      "https://example.org/",
    );
    await p.goto(base + "/#p2");
    await click(p, "预约体验");
    await p.fill("[type=email]", "test@example.org");
    await click(p, "确认预约");
    await p.getByText("希望参加体验").waitFor();
    const denied = await p.evaluate(
      async () =>
        (
          await fetch("/api/inbox", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
          })
        ).status,
    );
    assert.equal(denied, 403);
    console.log("PASS studio");
  } finally {
    await browser.close();
  }
})();
