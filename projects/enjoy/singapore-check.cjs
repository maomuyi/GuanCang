const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      }),
      errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(6500);
    await p.goto("http://127.0.0.1:8412/?city=sg");
    await p.locator("#sgQuery").waitFor();
    assert.ok(
      await p.evaluate(
        () =>
          sgRestaurants.length >= 25 &&
          sgCentres.length > 0 &&
          sgCentres.every(inSG),
      ),
    );
    await p.screenshot({ path: "/tmp/enjoy-singapore.png" });
    await p.fill("#sgQuery", "鼎泰丰 牛车水");
    await p.locator("#sgList .place").click();
    assert.equal(
      await p.locator(".menuSource a").first().getAttribute("href"),
      "https://www.dintaifung.com.sg/menu/",
    );

    assert.equal(await p.evaluate(() => currency()), "SGD");
    const sample = await p.evaluate(() => {
      const x = sgCentres.find((x) => x.closures.some((t) => t[2] === "清洁"));
      sgDirectory(x.name, "centre");
      return x.closures.find((t) => t[2] === "清洁")[0];
    });
    await p.fill("#sgDay", sample);
    await p.locator("#sgDay").dispatchEvent("change");
    assert.match(await p.locator("#sgList").innerText(), /计划清洁/);
    await p.locator("#sgList .place").click();
    await p.click("#sgSave");
    assert.match(await p.locator("dialog output").innerText(), /摊位/);
    await p.fill("#stallName", "#01-01");
    await p.click("#sgSave");
    assert.equal(await p.evaluate(() => personal(s).name), "#01-01");
    await p.route("**/api/search", (r) =>
      r.fulfill({ json: [{ name: "错误城市", lat: 37, lon: 122 }] }),
    );
    await p.evaluate(() => sgDirectory());
    await p.fill("#sgQuery", "牛车水");
    await p.click("#sgLive");
    await p.getByText("地图没有匹配的门店。").waitFor();
    assert.equal(await p.getByText("错误城市").count(), 0);
    await p.evaluate(() => diningPrivacy());
    await p
      .getByLabel("导入商家菜单 JSON")
      .setInputFiles(__dirname + "/menu-template.json");
    await p.click("#confirmMenus");
    assert.equal(
      await p.evaluate(() => catalog.dishes.at(-1).rights),
      "个人自用",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS Singapore directory, branch menu link, date warning, stall separation, out-of-region fallback, merchant import",
    );
  } finally {
    await b.close();
  }
})();
