const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const context = await browser.newContext();
    await context.route("https://www.google.com/maps/**", (r) =>
      r.fulfill({ status: 200, body: "test destination" }),
    );
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:8412/");
    await page.locator(".restaurantGrid .card").first().click();
    const link = page.getByRole("link", { name: "Google Maps 导航" });
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      link.click(),
    ]);
    const url = new URL(popup.url());
    assert.equal(url.origin + url.pathname, "https://www.google.com/maps/dir/");
    assert.equal(url.searchParams.get("api"), "1");
    assert.equal(url.searchParams.get("dir_action"), "navigate");
    assert.ok(url.searchParams.get("destination"));
    assert.equal(url.searchParams.has("origin"), false);
    await popup.close();
    const point = await page.evaluate(() => {
      openCentre(0, singaporeDay());
      return sgCentres[0];
    });
    const centre = new URL(
      await page.locator("dialog a[title='Google Maps']").getAttribute("href"),
    );
    assert.equal(
      centre.searchParams.get("destination"),
      point.lat + "," + point.lon,
    );
    const [manual, star, missing] = await page.evaluate(() => [
      mapsLink(
        {
          name: "鱼 & Rice",
          address: "#02-01",
          city: "Singapore",
          lat: null,
          lon: null,
        },
        true,
      ),
      mapsLink({ lat: 0, lon: 103.8 }),
      mapAction({ name: "随手拍 · 12", address: "分店待补", city: "城市待补" }),
    ]);
    assert.equal(
      new URL(manual).searchParams.get("destination"),
      "鱼 & Rice #02-01 Singapore",
    );
    assert.equal(new URL(star).pathname, "/maps/search/");
    assert.equal(new URL(star).searchParams.get("query"), "0,103.8");
    assert.equal(missing, "");
    console.log(
      "PASS Google Maps route handoff, centre, address encoding, map and missing location",
    );
  } finally {
    await browser.close();
  }
})();
