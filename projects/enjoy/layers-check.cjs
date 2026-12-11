const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let images = 0,
      translations = 0;
    await p.route("**/api/read", (r) =>
      r.fulfill({
        json: [
          { text: "Chicken Satay 24", x: 0, y: 1, height: 0.04, confidence: 1 },
        ],
      }),
    );
    await p.route("**/api/translate", (r) => {
      translations++;
      return r.fulfill({
        json: [
          r.request().postDataJSON().target === "ja" ? "焼き鳥" : "鸡肉沙爹",
        ],
      });
    });
    await p.route("**/api/illustrate", (r) => {
      images++;
      return images === 3
        ? r.fulfill({ status: 503 })
        : r.fulfill({
            json: {
              jpeg: fs.readFileSync(
                images === 1 ? "sg-satay.jpg" : "sg-ribs.jpg",
                "base64",
              ),
            },
          });
    });
    await p.goto("http://127.0.0.1:8412");
    let opened = 0;
    p.on("filechooser", () => opened++);
    await p.click("nav .blue");
    assert.equal(opened, 0);
    assert.deepEqual(await p.locator("dialog button:visible").allTextContents(), ["拍照", "相册"]);
    assert.equal(await p.locator("#rawMenu").isVisible(), false);
    await p.screenshot({
      path: "/tmp/enjoy-picker.png",
      animations: "disabled",
    });
    const [album] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#openAlbum"),
    ]);
    assert.equal(await album.element().getAttribute("capture"), null);
    await album.setFiles([]);
    await p.mouse.click(20, 100);
    await p.locator("dialog").waitFor({ state: "hidden" });
    await p.click("nav .blue");
    const [picker] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#openCamera"),
    ]);
    assert.equal(await picker.element().getAttribute("capture"), "environment");
    await picker.setFiles("sg-satay.jpg");
    const img = p.locator(".artLayer img"),
      input = p.locator(".wordLayer input"),
      lang = p.locator(".layerTools select");
    await p.locator(".paperPhoto img").waitFor();
    const first = await img.getAttribute("src");
    assert.equal(await input.inputValue(), "鸡肉沙爹");
    await p.screenshot({ path: "/tmp/enjoy-layers.png" });
    await p.setViewportSize({width:320,height:480});
    const fixed=await p.locator(".previewBar").boundingBox();
    await p.click(".paperDish");
    await p.locator(".previewBody").evaluate(el=>el.scrollTop=el.scrollHeight);
    assert.deepEqual(await p.locator(".previewBar").boundingBox(),fixed);
    assert.ok(fixed.y+fixed.height<=480);
    await p.click(".finishDish");
    await p.click(".openMore");
    await p.click(".paperSettings summary");
    await p.fill("[name=branchName]","测试餐厅");
    await p.click("#scanSettings summary");
    await p.click("#parseMenu");
    assert.equal(await p.locator(".paperHeading").innerText(),"测试餐厅");
    assert.equal(await p.locator(".previewMore").isVisible(),false);
    await lang.selectOption("ja");
    await p.waitForFunction(
      () => document.querySelector(".wordLayer input").value === "焼き鳥",
    );
    assert.equal(await img.getAttribute("src"), first);
    assert.equal(images, 1);
    assert.equal(await p.locator(".paperDish b").innerText(), "焼き鳥");
    await p.click(".paperDish");
    await input.fill("手动译名");
    await p.click(".artLayer button");
    await p.waitForSelector(".artLayer button:enabled");
    const second = await img.getAttribute("src");
    assert.notEqual(first, second);
    await p.click(".artLayer button");
    await p.getByText("生成失败，已保留原图").waitFor();
    assert.equal(await img.getAttribute("src"), second);
    assert.equal(await input.inputValue(), "手动译名");
    await lang.selectOption("zh");
    await lang.selectOption("ja");
    assert.equal(translations, 2);
    for (const [key, el] of [
      ["words", input],
      ["art", img],
    ]) {
      await p.click('[data-layer="' + key + '"]');
      assert.equal(await el.isVisible(), false);
      await p.click('[data-layer="' + key + '"]');
    }
    await p.locator(".previewBar .blue").click();
    await p.getByText("图文菜单", { exact: true }).click();
    assert.equal(await p.locator(".paperDish b").innerText(), "手动译名");
    await p.click(".paperDish");
    await p.click(".editDish");
    assert.equal(await img.getAttribute("src"), second);
    assert.equal(await input.inputValue(), "手动译名");
    await lang.selectOption("zh");
    assert.equal(await input.inputValue(), "鸡肉沙爹");
    assert.deepEqual(errors, []);
    console.log(
      "PASS camera request, independent layers, retry failure and saved edits (mock providers)",
    );
  } finally {
    await b.close();
  }
})();
