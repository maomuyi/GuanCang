const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" }),
    server = spawn("python3", ["rooms/serve.py", "--port", "0"], {
      cwd: __dirname,
    });
  const admin = new Promise((resolve) =>
    server.stdout.once("data", (b) =>
      resolve(b.toString().trim().split(" ").pop()),
    ),
  );
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } }),
      q = await browser.newPage({ viewport: { width: 320, height: 740 } }),
      errors = [];
    for (const t of [p, q]) {
      t.setDefaultTimeout(5500);
      t.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message);
      });
      await t.goto("http://127.0.0.1:8412");
    }
    const click = (label, t = p) =>
        t.getByText(label, { exact: true }).first().click(),
      close = () => p.click("dialog .dismiss");
    await click("我的口味");
    await p.check("[value=酸香]");
    await p.fill("#neverEat", "花生");
    await click("保存口味");
    await click("设置");
    await click("手动录入菜单");
    await p.fill(
      "#rawMenu",
      "Salmon 48\nLemon Rice 12\nGrilled Vegetables 16\nPeanut Soup 10\nRisotto 19",
    );
    await p.selectOption("#language", "zh");
    await click("整理菜名和价格");
    await p.click(".openMore");
    await p.click(".paperSettings summary");
    await p.fill("[name=branchName]", "海边");
    await p.fill("[name=town]", "深圳");
    await p.click(".moreHead button");
    await click("加入菜单");
    assert.equal(await p.evaluate(() => menu().includes(11)), false);
    await click("帮我搭一桌");
    assert.ok((await p.locator(".proposal").count()) >= 2);
    await p.locator("[data-plan]").first().click();
    await click("份量与费用");
    await p.fill("[name=tax]", "10");
    await p.fill("[name=rate]", "2");
    assert.match(await p.locator("#feesForm output").innerText(), /人均.*CNY/);
    await close();
    await click("存为计划");
    await p.fill("[name=event]", "生日");
    await click("保存计划");
    assert.equal(await p.evaluate(() => savedPlans().length), 1);
    await click("‹ 找吃的");
    await p.locator("#sgQuery").waitFor();
    await p.reload();
    await click("用餐计划 · 1");
    await p.locator("dialog .proposal button.blue").click();
    await click("给店员看");
    await click("和店员沟通");
    await p.selectOption("#speakLang", "ja");
    assert.match(await p.locator("#phraseList").innerText(), /何人分/);
    await close();
    await click("一起选菜");
    await p.selectOption('[data-dish="12"]', "no");
    await click("合并选择 · 0 道想吃");
    assert.equal(await p.evaluate(() => menu().includes(12)), false);
    await click("一起选菜");
    await click("用各自的手机选");
    const invite = await p.inputValue("#packetText");
    await click("朋友约饭", q);
    await q.fill("#incoming", invite);
    await click("打开", q);
    await q.fill("[name=alias]", "阿青");
    await q.selectOption("[name=vote8]", "yes");
    await q.selectOption("[name=vote9]", "no");
    await click("生成回复", q);
    const reply = await q.inputValue("#packetText");
    await click("收集回复");
    await p.fill("#incoming", reply);
    await click("打开");
    await click("采用共同选择");
    assert.deepEqual(await p.evaluate(() => table), [8]);
    assert.equal(await p.evaluate(() => menu().includes(9)), false);
    await click("记下这顿饭");
    await p.check("#monthOnly");
    await p.fill("#day", "2025-04");
    await click("这几道菜，下次还点吗？");
    await p.selectOption("[name=rating8]", "还想吃");
    await p.fill("[name=trip]", "春游");
    await click("确认吃过，点亮星图");
    await click("我的榜单与食旅回忆");
    await p.selectOption("#dimension", "4");
    await p.selectOption("#memoryValue", "春游");
    assert.match(await p.locator("#memoriesList").innerText(), /想再点 1 次/);
    await close();
    await click("回看这一桌");
    await click("分享给朋友复用");
    await click("预览分享");
    const meal = await p.inputValue("#packetText");
    assert.ok(!meal.includes("花生") && !meal.includes("春游"));
    await q.goto("http://127.0.0.1:8412");
    await click("朋友约饭", q);
    await q.fill("#incoming", meal);
    await click("打开", q);
    await click("复制为草稿", q);
    assert.equal(await q.evaluate(() => table.length), 1);
    await close();
    await click("回看这一桌");
    await click("像那次一样吃");
    await p.locator("dialog .place").first().click();
    await p.locator("[data-plan]").first().waitFor();
    await p.evaluate(() =>
      validateBackup(
        Object.fromEntries(
          privateKeys.map((k) => [
            k,
            k === "lastArea"
              ? localStorage.getItem(k)
              : JSON.parse(localStorage.getItem(k)),
          ]),
        ),
      ),
    );
    const host = await browser.newPage(),
      guest = await browser.newPage();
    for (const t of [host, guest]) {
      t.setDefaultTimeout(4500);
      t.on("pageerror", (e) => errors.push(e.message));
    }
    await host.goto(await admin);
    await host.fill("textarea", invite);
    await click("创建房间", host);
    await host.getByText("只转发这个链接").waitFor();
    const url = await host.locator("textarea").first().inputValue();
    assert.ok(!url.includes("owner"));
    await guest.goto(url);
    await guest.fill("input", "朋友");
    await guest.locator("select").first().selectOption({ index: 1 });
    await click("提交选择", guest);
    await guest.getByText(/已提交/).waitFor();
    await host.reload();
    assert.equal(
      JSON.parse(await host.locator("textarea").last().inputValue()).rows
        .length,
      1,
    );
    await click("撤回我的回复", guest);
    await guest.getByText("已撤回").waitFor();
    await host.reload();
    assert.equal(
      JSON.parse(await host.locator("textarea").last().inputValue()).rows
        .length,
      0,
    );
    host.once("dialog", (a) => a.accept());
    await click("关闭房间并删除回复", host);
    await host.getByText("已关闭").waitFor();
    await guest.reload();
    await guest.getByText(/链接无效/).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS quick scan, preferences, alternatives, fees, saved plans, languages, two devices, month journal, memories, reuse, backup, room withdrawal and revocation",
    );
  } finally {
    server.kill();
    await browser.close();
  }
})();
