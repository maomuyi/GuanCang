const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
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
      console.error(e.message);
    });
    p.setDefaultTimeout(6500);
    await p.goto("http://127.0.0.1:8412/?city=sg");
    const enter = async (term) => {
      await p.evaluate((t) => sgDirectory(t), term);
      await p.locator("#sgList .place").first().click();

    };
    await p.fill("#sgQuery", "干拌叻沙");
    assert.equal(await p.locator("#sgList .place").count(), 1);
    assert.match(await p.locator("#sgList .place").innerText(), /S\$29/);
    await enter("JUMBO Riverside");
    await p.getByText("完整菜单", { exact: true }).click();
    await p
      .locator(".food")
      .filter({ hasText: "Garlic Fried Chicken" })
      .click();
    await p.selectOption("[aria-label=菜品规格]", "1");
    assert.match(await p.locator(".dishFoot").innerText(), /S\$40/);
    await p.evaluate(() => {
      d.close();
      const i = menu().find((i) => food[i][1] === "Garlic Fried Chicken");
      change([i], [i]);
      waiter();
    });
    assert.match(await p.locator(".ticket").innerText(), /Whole/);
    await p.evaluate(() => {
      record();
      d.querySelector("form.journal button[type=submit]").click();
    });
    await p.waitForFunction(() => logs.length === 1);
    await p.evaluate(() => {
      openShop(4);
      const i = logs[0].table[0];
      inspectDish(i);
      setSize(i, 0);
      detail(0);
    });
    assert.match(await p.locator("dialog").innerText(), /Whole/);
    assert.equal(
      await p.evaluate(() => logs[0].snapshot[logs[0].table[0]][2]),
      40,
    );
    await enter("鼎泰丰 牛车水");
    assert.match(await p.locator(".tray").innerText(), /总价待核/);
    await p.getByText("拍照核价", { exact: true }).click();
    await p.locator("#priceSheet summary").click();
    const receipt = await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 980;
      c.height = 220;
      const t = c.getContext("2d");
      t.fillStyle = "white";
      t.fillRect(0, 0, 980, 220);
      t.fillStyle = "black";
      t.font = "44px Arial";
      t.fillText("Steamed Pork Xiao Long Bao 12.50", 28, 110);
      return c.toDataURL().split(",")[1];
    });
    await p.setInputFiles("[name=priceImage]", {
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(receipt, "base64"),
    });
    await p.waitForFunction(
      () =>
        document.querySelector("[aria-label=核价原文]").value.includes("12.50"),
      null,
      { timeout: 35000 },
    );
    await p.click("[data-match]");
    assert.equal(await p.inputValue("[name=p0]"), "12.5");
    await p.click("#priceSheet .blue");
    await p.reload();
    assert.equal(await p.evaluate(() => food[menu()[0]][2]), 12.5);
    await p.evaluate(() => inspectDish(menu()[0]));
    assert.match(await p.locator(".evidence").innerText(), /查看品牌原图/);
    await enter("鼎泰丰 Paragon");
    assert.equal(await p.evaluate(() => food[menu()[0]][2]), null);
    const stats = await p.evaluate(async () => {
      const unique = new Set(),
        photos = new Set();
      let priced = 0,
        total = 0,
        linked = 0;
      for (const x of sgRestaurants) {
        enterBranch(sgRestaurants.indexOf(x));
        const count = catalog.dishes.length;
        openShop(s);
        if (count !== catalog.dishes.length || menu().length !== 16)
          throw Error(x.name);
        for (const i of menu()) {
          const v = dishInfo(i),
            r = reference(v);
          if (!r || r.code !== sgSource(x).code) throw Error("source mismatch");
          unique.add(v.raw);
          total++;
          if (v.price != null) priced++;
          if (r.row.brandImage) linked++;
          if (imageFor(v)) photos.add(imageFor(v));
        }
      }
      for (const url of photos) {
        const img = new Image();
        img.src = url;
        await img.decode();
      }
      return { total, priced, linked, photos: photos.size };
    });
    assert.deepEqual(stats, {
      total: 400,
      priced: 135,
      linked: 256,
      photos: 9,
    }); // Includes the single test correction.
    await p.evaluate(() => diningPrivacy());
    const file = await p.evaluate(() => [
      {
        ...sgRestaurants[0],
        source: "测试",
        evidence: "测试凭证",
        rights: "商家授权",
        owner: "测试",
        checked: "2026-12-07",
        dishes: [
          {
            raw: "Chicken Satay",
            group: "主菜",
            price: 25,
            portion: "4 串",
            photoCredit: "测试图片",
          },
        ],
      },
    ]);
    file[0].dishes[0].photo =
      "data:image/jpeg;base64," +
      fs.readFileSync(__dirname + "/sg-satay.jpg").toString("base64");
    await p.getByLabel("导入商家菜单 JSON").setInputFiles({
      name: "merchant.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(file)),
    });
    await p.check("#enrichMenu");
    await p.click("#confirmMenus");
    await enter("Beach Road");
    assert.equal(await p.evaluate(() => dishInfo(menu()[2]).price), 25);
    assert.match(
      await p.evaluate(() => imageLabel(dishInfo(menu()[2]))),
      /商家供图/,
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS 25 branches, source and photo mapping, sizes, history, OCR confirmation, branch isolation and authorized supplement",
    );
  } finally {
    await b.close();
  }
})();
