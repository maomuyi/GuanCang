const {chromium} = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({viewport:{width:375,height:812}});
    page.setDefaultTimeout(6000);
    const click = text => page.getByText(text,{exact:true}).first().click();
    await page.goto("http://127.0.0.1:18411/");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.context().setOffline(true);
    await page.reload();
    await click("进入首页");
    await page.context().setOffline(false);
    await page.getByRole("button", { name: "写反馈", exact: true }).first().click();
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException("denied","NotAllowedError")}});
    await page.getByLabel("添加附件",{exact:true}).click();
    await click("录音");
    await page.getByText(/无法录音/).waitFor();
    const note = "回执测试 " + Date.now();
    await page.fill("textarea",note);
    await page.route("**/api/send",async route => {
      assert.equal((await route.fetch()).status(),200);
      await route.abort();
    },{times:1});
    await page.getByRole("button",{name:"提交反馈"}).click();
    await click("重新提交");
    await page.locator(".ideaMeta small").filter({hasText:"已提交"}).first().waitFor();
    const rows = await page.evaluate(() => request("mine",{owner:ownerKey()}));
    assert.equal(rows.filter(x => x.note === note).length,1);
    for(const email of ["one@example.org","two@example.org","two@example.org"]){
      await page.goto("http://127.0.0.1:18411/#p2");
      await page.reload();
      await click("预约体验");
      await page.fill("[type=email]",email);
      await click("确认预约");
      await page.getByText("希望参加体验").first().waitFor();
    }
    const reservations=await page.evaluate(()=>request("mine",{owner:ownerKey(),summary:true}));
    assert.deepEqual(reservations.filter(x=>x.kind==="预约").map(x=>x.email).sort(),["one@example.org","two@example.org"]);
    console.log("PASS offline, denied microphone, direct submission, lost receipt, retry, changed reservation email");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
