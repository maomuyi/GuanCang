const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [320, 390, 430]) {
      const p = await b.newPage({
        viewport: { width, height: 844 },
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(5000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto("http://127.0.0.1:8412");
      await p.locator(".card").first().click();
      await p.locator(".plating button").first().click();
      await p.locator(".dishSheet").waitFor();
      await p.locator(".dismiss").click();
      await p.getByText("完整菜单", { exact: true }).click();
      await p.locator(".menuRail").getByText("甜品").click();
      const buttons = p
        .locator(".menuGrid .quantity")
        .first()
        .locator("button");
      await buttons.last().click();
      await buttons.last().click();
      assert.equal(await p.locator(".menuGrid .quantity b").innerText(), "2");
      await buttons.first().click();
      await buttons.first().click();
      assert.equal(await buttons.count(), 1);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await p.evaluate(() => {
        mutateCatalog((x) =>
          x.places.push({ name: "无图门店", address: "街", currency: "CNY" }),
        );
        openShop(shops.length - 1);
      });
      assert.equal(await p.locator(".plating").count(), 0);
      await p.getByText("录入菜单", { exact: true }).click();
      await p.locator("#openAlbum").waitFor();
      assert.deepEqual(errors, []);
      await p.close();
    }
    console.log(
      "PASS gallery, menu quantities, categories, narrow screens and empty store",
    );
  } finally {
    await b.close();
  }
})();
