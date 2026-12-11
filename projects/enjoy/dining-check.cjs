const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const click = (t) => p.getByText(t, { exact: true }).first().click(),
      dc = (t) =>
        p.locator("dialog[open]").getByText(t, { exact: true }).first().click();
    await p.setContent(
      '<main style="font:32px Arial;line-height:2">Grilled Salmon 42.00<br>Tomato Soup 12.00<br>Lemon Rice 8.00</main>',
    );
    const image = await p.locator("main").screenshot();
    await p.goto("http://127.0.0.1:8412");
    await p.click(".addBranch");
    await p.fill("[name=title]", "海边小馆");
    await p.fill("[name=city]", "深圳");
    await p.fill("[name=address]", "测试街");
    await p.selectOption("[name=currency]", "CNY");
    await dc("进入门店");
    await click("录入菜单");
    await p.locator("#menuPhoto").setInputFiles({
      name: "menu.png",
      mimeType: "image/png",
      buffer: image,
    });
    await p.waitForFunction(
      () => !menuPhoto.disabled && reviewMenu.querySelector(".paperDish") !== null,
      null,
      { timeout: 40000 },
    );
    console.log(
      "OCR",
      await p.inputValue("#rawMenu"),
      await p.locator("#scanStatus").innerText(),
    );
    assert.match(await p.inputValue("#rawMenu"), /Salmon/i);

    await p.locator(".paperDish").first().waitFor({ timeout: 35000 });
    console.log(await p.locator("#scanStatus").innerText());
    assert.equal(await p.locator("fieldset").count(), 3);
    await p.click(".openMore");
    await p.click(".paperSettings summary");
    await p.fill("[name=source]", "店内菜单");
    await p.click(".moreHead button");
    await dc("加入菜单");
    await p.locator(".course .food").first().click();
    await dc("编辑菜品");
    await dc("菜单标注的份量和热量");
    await p.fill("[name=portion]", "250 克");
    await p.fill("[name=low]", "300");
    await p.fill("[name=high]", "400");
    await p.locator("[name=picture]").setInputFiles({
      name: "dish.png",
      mimeType: "image/png",
      buffer: image,
    });
    await p.fill("[name=description]", "切片上桌");
    await dc("保存修改");
    await p.locator('.course img[alt="我的菜图"]').waitFor();
    await p.locator(".course .food").first().click();
    assert.match(await p.locator(".dishBody").innerText(), /切片上桌/);
    await dc("菜单来源");
    assert.match(await p.locator(".dishBody").innerText(), /店内菜单/);
    await dc("关闭");
    await p.locator(".quantity button:last-child").first().click();
    await p.getByText(/人均约 300–400 千卡/).waitFor();
    await click("给店员看");
    assert.match(await p.locator(".ticket").innerText(), /× 2/);
    await p.screenshot({ path: "/tmp/waiter7.png", animations: "disabled" });
    await dc("关闭");
    await click("♡ 想去");
    await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/enjoy-real-menu.png" });
    await click("记下这顿饭");
    await dc("实付、同行人和想再点的菜");
    await dc("拍账单，核对实付");
    await p.locator(".journal details input[type=file]").setInputFiles({
      name: "receipt.png",
      mimeType: "image/png",
      buffer: image,
    });
    await p.locator(".bill button").first().click({ timeout: 40000 });
    assert.equal(await p.inputValue("[name=paid]"), "42.00");
    await p.fill("[name=paid]", "110");
    await p.fill("[name=company]", "朋友");
    await p.locator("[name=liked]").first().check();
    await p
      .locator("#pic")
      .setInputFiles([__dirname + "/0.jpg", __dirname + "/1.jpg"]);
    await p.locator("#extras img").waitFor();
    await dc("确认吃过，点亮星图");
    await p
      .getByText("回看这一桌", { exact: true })
      .waitFor()
      .catch(async (e) => {
        console.log(await p.locator("body").innerText());
        throw e;
      });
    await p.reload();
    await click("回看这一桌");
    assert.match(await p.locator("dialog").innerText(), /实付 CNY 110/);
    await dc("生成分享卡");
    await p.getByText("下载图片").waitFor();
    const card = p.locator('img[alt="分享卡"]');
    const before = await card.getAttribute("src");
    assert.equal(await p.isChecked("[name=photo]"), false);
    await p.locator("[name=photo]").check();
    await p.waitForFunction(
      (old) => document.querySelector('img[alt="分享卡"]').src !== old,
      before,
    );
    await dc("关闭");
    await click("月度与年度回顾");
    await p.getByText("还想再点", { exact: true }).waitFor();
    await p.evaluate(() => diningPrivacy());
    const download = p.waitForEvent("download");
    await dc("导出本机资料");
    const data = JSON.parse(
      require("node:fs").readFileSync(await (await download).path(), "utf8"),
    );
    assert.ok(
      data.catalog.dishes.some((x) => x.photo?.startsWith("data:image/jpeg")),
    );
    assert.equal(data.meals.length, 1);
    await p.evaluate(() => (localStorage.unrelated = "keep"));
    p.once("dialog", (dialog) => dialog.accept());
    await dc("删除本机资料");
    await p.waitForFunction(() => !localStorage.catalog && !localStorage.meals);
    assert.equal(await p.evaluate(() => localStorage.unrelated), "keep");
    await p.evaluate(() => diningPrivacy());
    const restore = p.getByLabel("恢复本机资料");
    const upload = (value) =>
      restore.setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(value)),
      });
    await upload({ ...data, meals: [{ ...data.meals[0], table: [9999] }] });
    await p.getByText(/文件无效/).waitFor();
    assert.equal(await p.evaluate(() => localStorage.meals), undefined);
    p.once("dialog", (dialog) => dialog.accept());
    await Promise.all([p.waitForNavigation(), upload(data)]);
    assert.deepEqual(
      await p.evaluate(() => JSON.parse(localStorage.meals)),
      data.meals,
    );
    assert.deepEqual(
      await p.evaluate(() => JSON.parse(localStorage.catalog)),
      data.catalog,
    );
    assert.deepEqual(errors, []);
    console.log("PASS dining");
  } finally {
    await browser.close();
  }
})();
