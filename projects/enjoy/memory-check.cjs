const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const click = name => page.getByRole("button", { name, exact: true }).click();
    await page.goto("http://127.0.0.1:8412");
    await page.evaluate(() => {
      mutateCatalog(data => {
        data.places.push({name:"海边小馆",city:"深圳",address:"测试街",currency:"CNY"});
        data.dishes.push({store:4,raw:"Soup",cn:"汤",price:28,group:"主食"});
      });
      openShop(4);
      table = [8];
      counts = {8:2};
      switchMode("table");
    });
    await click("给店员看");
    await click("大字展示");
    await page.locator(".largeTicket").getByText("×2").waitFor();
    await page.screenshot({animations:"disabled",path:"/tmp/en-ticket.png"});
    await click("返回点单清单");
    await click("已点菜，留到餐后记");
    await page.getByText("已留好这桌菜单").waitFor();
    assert.deepEqual(await page.evaluate(() => [logs.length,pendingOrders().length]),[0,1]);
    await page.reload();
    await page.evaluate(() => home());
    await page.screenshot({animations:"disabled",path:"/tmp/en-inbox.png"});
    await click("待补记 · 海边小馆");
    await page.fill('[name=milestone]',"第一次旅行");
    await page.fill("#note","下次再来");
    await page.getByText("拍账单，核对实付").click();
    await page.locator(".journal details input[type=file]").setInputFiles(__dirname+"/0.jpg");
    await click("保存账单照片");
    await page.locator(".billImage").waitFor();
    await click("确认吃过，点亮星图");
    await page.getByText("查看私人账单").waitFor();
    await page.getByText("编辑手记",{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(() => {
      validateBackup(Object.fromEntries(privateKeys.map(k=>[k,k==="lastArea"?localStorage[k]:JSON.parse(localStorage[k]||"null")])));
      return [pendingOrders().length,logs.length,logs[0].counts[8],logs[0].snapshot[8][2],
        logs[0].milestone,anniversaryDays("2020-02-29",new Date(2028,1,22)),
        anniversaryDays("2020-12-31",new Date(2026,11,31))];
    }),[0,1,2,28,"第一次旅行",7,0]);
    await page.evaluate(()=>openShop(4));
    await page.getByText(/来过 1 次/).click();
    await page.getByText(/点过 1 次/).first().waitFor();
    await page.evaluate(()=>openMealLink("search","第一次旅行"));
    await page.locator("#memoriesList .memory").first().waitFor();
    await page.evaluate(()=>{d.close();stars()});
    await click("纪念日");
    await click("修改");
    await page.fill("[name=milestone]","旅行周年");
    await click("保存纪念日");
    await page.getByText("旅行周年",{exact:true}).waitFor();
    await page.evaluate(()=>openShop(4));
    await click("分享门店菜单");
    const download = page.waitForEvent("download");
    await click("导出菜单文件");
    const path = await (await download).path();
    const data = JSON.parse(require("node:fs").readFileSync(path,"utf8"));
    assert.equal(data.dishes[0].price,28);
    assert.equal(JSON.stringify(data).includes("旅行周年"),false);
    const other = await browser.newPage();
    other.setDefaultTimeout(5000);
    await other.goto("http://127.0.0.1:8412");
    for (let i=0;i<2;i++) {
      await other.evaluate(()=>stars());
      await other.getByRole("button",{name:"导入门店菜单"}).click();
      await other.locator("dialog input[type=file]").setInputFiles(path);
      await other.getByRole("button",{name:"确认导入"}).click();
      await other.locator(".restaurant").waitFor();
    }
    assert.equal(await other.evaluate(()=>catalog.dishes.filter(x=>x.raw==="Soup").length),1);
    await other.close();
    assert.deepEqual(await page.evaluate(()=>{
      logs=[{s:4,date:"2025-01-01",table:[8],liked:[8]},{s:4,date:"2026-01-01",table:[8],ratings:{8:"不会再点"}}];
      returnIdeas();
      return [repeatScore(8),d.textContent.includes("海边小馆")];
    }),[0,false]);
    assert.deepEqual(errors,[]);
    console.log("PASS order, reload, journal, backup, anniversaries and revisit");
  } finally { await browser.close(); }
})();
