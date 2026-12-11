const {chromium}=require("playwright"), assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try {
  const p=await browser.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(4000);
  p.on("pageerror",console.error);
  await p.goto(process.env.BASE || "http://127.0.0.1:8411");
  await p.getByText("进入首页",{exact:true}).first().click();
  await p.locator('a[href="#p0"]').first().click();
  await p.locator(".storyFoot").waitFor();
  // Browser-only fixtures, no submission.
  await p.evaluate(()=>{
    board.versions=["2.0","1.0"].map((version,i)=>({product:0,version,summary:"更新说明 "+version,created:Date.now()-86400000*(i+1)}));
    route();
  });
  const capture=async name=>{await p.waitForTimeout(450);if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/"+name+".png"})};
  await p.waitForTimeout(450);await p.locator(".releasePreview").evaluate(el=>el.scrollIntoView({block:"center"}));
  const offset=await p.locator("dialog[open]").evaluate(el=>el.scrollTop);
  await capture("preview");
  await p.locator(".releasePreview").click();
  assert.match(await p.locator(".versionPage").innerText(),/2\.0[\s\S]*1\.0/);
  await capture("versions");
  await p.locator(".versionPage button").click();
  await p.locator("dialog .storyFoot button").first().waitFor();
  assert(Math.abs(await p.locator("dialog[open]").evaluate(el=>el.scrollTop)-offset)<3);
  await p.locator("dialog .storyFoot button").first().click();
  const send=p.locator('[value=send]');
  assert(await send.isDisabled());
  await p.locator("textarea").fill("草稿");
  assert(await send.isEnabled());
  await capture("editor");
  await p.locator(".moment .bar button").first().click();
  await p.locator(".storyFoot button").first().click();
  assert.equal(await p.locator("textarea").inputValue(),"草稿");
  console.log("PASS");
 } finally {await browser.close()}
})();
