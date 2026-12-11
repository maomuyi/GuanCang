const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const c = await b.newContext({
      viewport: { width: 320, height: 740 },
      geolocation: { latitude: 1.283, longitude: 103.844 },
      permissions: ["geolocation"],
      reducedMotion: "reduce",
    });
    const p = await c.newPage(),
      errors = [],
      requests = [];
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/api/search", (r) => {
      const q = r.request().postDataJSON();
      requests.push(q);
      return r.fulfill({
        json: q.lat
          ? [
              {
                name: "定位测试店",
                lat: 1.284,
                lon: 103.844,
                address: "Singapore",
              },
            ]
          : [{ name: "手动城市测试店", address: "深圳" }],
      });
    });
    await p.goto("http://127.0.0.1:8412/?city=sg");
    assert.equal(requests.length, 0);
    assert.equal(await p.locator("dialog[open],.sgEntry").count(), 0);
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /南街小馆|示例餐厅|溪畔炭火/,
    );
    await p.click("#locationPicker");
    await p.click("#here");
    await p.getByText("定位测试店").waitFor();
    assert.equal(requests.at(-1).lat, 1.283);
    await p.click("#sgCentre");
    await p.fill("#sgQuery", "Maxwell");
    await p.locator("#sgList .place").first().click();
    await p.click(".dismiss");
    assert.equal(await p.inputValue("#sgQuery"), "Maxwell");
    await p.click("#locationPicker");
    await p.fill("#cityForm input", "深圳");
    await p.click("#cityResults button");
    await p.getByText("手动城市测试店").waitFor();
    assert.equal(requests.at(-1).lat, undefined);
    assert.equal(await p.locator(".restaurantGrid").count(), 0);
    await p.reload();
    await p.getByText("手动城市测试店").waitFor();
    await p.click("#locationPicker");
    assert.equal(await p.locator(".recentCities").innerText(), "深圳");
    await p.fill("#cityForm input", "sing");
    await p.click('[data-city="新加坡"]');
    await p.fill("#sgQuery", "Beach Road");
    await p.locator(".card").first().click();
    const row = p.locator(".orderRow").first();
    assert.ok((await row.boundingBox()).height < 112);
    await row.getByRole("button", { name: "锁定", exact: true }).click();
    assert.equal(await row.locator("[aria-pressed=true]").count(), 1);
    await row.getByRole("button", { name: "换一道" }).click();
    await p.click(".dismiss");
    const before = await p.locator(".orderRow").count();
    await row.getByRole("button", { name: "移除", exact: true }).click();
    assert.equal(await p.locator(".orderRow").count(), before - 1);
    await p.getByText("撤销调整").click();
    assert.equal(await p.locator(".orderRow").count(), before);
    await p.click(".backShop");
    await p.locator("#sgQuery").waitFor();
    assert.equal(await p.inputValue("#sgQuery"), "Beach Road");
    await c.clearPermissions();
    await p.click("#locationPicker");
    await p.click("#here");
    await p.getByText(/无法定位/).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS unified feed, opt-in location, denial, city switch, filters, compact rows and undo",
    );
  } finally {
    await b.close();
  }
})();
