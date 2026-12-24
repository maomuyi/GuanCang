// node feed-stream-check.cjs [--chrome] [--fallback]
// Isolated, offline H5 check. Never access the user's real meal history.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const chrome = process.argv.includes("--chrome");
  const fallback = process.argv.includes("--fallback");
  const browser = await (chrome
    ? chromium.launch({ channel: "chrome" })
    : webkit.launch({ executablePath: process.env.WEBKIT_BIN }));
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, locale: "zh-SG",
      offline: true, reducedMotion: "reduce", hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    page.setDefaultTimeout(4500);
    if (fallback) await page.addInitScript(() => { delete window.IntersectionObserver; });
    await page.goto(pathToFileURL(path.join(__dirname,"index.html")).href);
    const places = page.locator("#sgList .place"), meals = page.locator(".journalList .memory");
    const tap = text => page.getByRole("button",{name:text,exact:true}).first().tap();
    const position = () => page.evaluate(() => scrollY);
    const keys = rows => rows.evaluateAll(list => list.map(node => node.getAttribute("onclick")));
    async function next(rows, count, wheel = false) {
      const before = await rows.count(), prior = await keys(rows);
      const first = await rows.first().elementHandle();
      if (wheel) {
        await page.mouse.move(170,500);
        await page.mouse.wheel(0,5000);
      } else await rows.last().evaluate(node => node.scrollIntoView({block:"center"}));
      await rows.nth(before).waitFor();
      assert.equal(await rows.count(), count);
      assert(await first.evaluate(el => el.isConnected));
      const ids = await keys(rows);
      assert.deepEqual(ids.slice(0,before),prior);
      assert.equal(new Set(ids).size, count);
      assert.doesNotMatch(await page.locator("main").innerText(), /查看更多/);
    }
    const [restaurants, centres] = await page.evaluate(() => [sgRestaurants.length, sgCentres.length]);
    assert.equal(await places.count(),12);
    await next(places,24,true);
    await next(places,restaurants);
    const all = await keys(places);
    assert.deepEqual(new Set(all),new Set(Array.from({length:restaurants},(_,i)=>"enterBranch("+i+")")));
    await places.nth(18).evaluate(node=>node.scrollIntoView({block:"center"}));
    await places.nth(18).tap({trial:true});
    await places.nth(18).evaluate(node => node.addEventListener("click", () => {
      window.tappedY = scrollY;
    }, { capture: true, once: true }));
    await places.nth(18).tap();
    await page.locator(".backShop").tap();
    await page.locator("#sgList").waitFor();
    assert.equal(await places.count(),restaurants);
    const y=await page.evaluate(()=>window.tappedY);
    await page.waitForFunction(y=>Math.abs(scrollY-y)<5,y);
    assert(y>0 && Math.abs((await position())-y)<5,"Branch return must preserve scroll");
    await tap("图片署名");
    await page.locator(".artCredit").first().waitFor();
    await page.locator(".dismiss").first().tap();
    await page.waitForFunction(()=>!history.state.sheet);
    await page.fill("#sgQuery","鼎泰丰 牛车水");
    assert.equal(await places.count(),1);
    await page.fill("#sgQuery","");
    assert.equal(await places.count(),12);
    await page.locator("#sgCentre").tap();
    assert.equal(await places.count(),12);
    for (let n=12;n<centres;n+=12) await next(places,Math.min(n+12,centres));
    assert.equal(await page.locator("#sgList a").count(),2);
    await page.fill("#sgQuery","Maxwell");
    assert.equal(await places.count(),1);
    await page.fill("#sgQuery","");
    await page.evaluate(()=>{
      logs=Array.from({length:51},(_,i)=>({
        id:"local-"+i,table:[i%4],date:i%2?"2026-11-02":"2026-12-02",
        s:i%4,n:2,note:"手记-"+i,again:i%3===0,
      }));
      localStorage.meals=JSON.stringify(logs);
    });
    await page.locator("nav button").last().tap();
    assert.equal(await meals.count(),16);
    for (const count of [32,48,51]) await next(meals,count);
    const index=Number((await keys(meals))[34].match(/\d+/)[0]);
    await meals.nth(34).tap();
    await page.locator("dialog[open]").waitFor();
    assert((await page.locator("dialog").innerText()).includes("手记-"+index));
    await page.locator(".dismiss").first().tap();
    // WebKit measures off-screen journal photos as they enter the viewport.
    await page.getByRole("button",{name:"导出记录",exact:true}).evaluate(node=>node.scrollIntoView({block:"end"}));
    await page.waitForTimeout(160);
    const [saved]=await Promise.all([page.waitForEvent("download"),tap("导出记录")]);
    assert.equal(JSON.parse(fs.readFileSync(await saved.path(),"utf8")).length,51);
    await page.getByLabel("按月份回顾").selectOption("2026-11");
    assert.equal(await meals.count(),16);
    await next(meals,25);
    assert((await keys(meals)).every(x=>Number(x.match(/\d+/)[0])%2===1));
    await tap("全部记录");
    assert.equal(await meals.count(),16);
    await page.locator("nav button").first().tap();
    await page.waitForTimeout(120);
    assert.equal(await places.count(),12);
    assert.equal(await meals.count(),0);
    assert.deepEqual(errors,[]);
    console.log("PASS",chrome?"Chrome":"WebKit",fallback?"scroll fallback":"observer",
      restaurants,"restaurants,",centres,"centres, 51 entries, filters, identity, return, credits, export");
  } finally { await browser.close(); }
})().catch(e=>{console.error(e.stack?.slice(0,850));process.exitCode=1;});
