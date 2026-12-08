const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, colorScheme] of [[320,"dark"], [390,"light"]]) {
      const page = await browser.newPage({ viewport: { width, height: 812 }, colorScheme });
      page.setDefaultTimeout(5000);
      const base = "http://127.0.0.1:18411/";
      const click = name => page.getByRole("button", { name, exact:true }).click();
      await page.goto(base);
      await click("进入首页");
      await click("个人中心");
      await click("个人资料");
      await page.fill(".nickname", "小满");
      await page.locator(".avatarFile").setInputFiles(__dirname + "/../logo.png");
      await page.locator(".pickFace img").waitFor();
      await click("保存");
      await click("个人资料");
      assert.equal(await page.inputValue(".nickname"), "小满");
      await page.locator(".pickFace img").waitFor();
      await click("移除头像");
      await click("取消");
      await page.locator(".profileRow img").waitFor();
      assert.equal(await page.locator(".profileRow strong").innerText(), "小满");
      for (const label of ["我的反馈", "最近更新", "隐私与使用说明", "关于悟空造物"]) {
        await click(label);
        await click("返回");
        await page.locator(".profileRow").waitFor();
      }
      await click("返回");
      await page.locator("#account img").waitFor();
      await page.waitForFunction(()=>!history.state?.sheet);
      await page.goto(base + "?profile-test#p1");
      await page.locator(".storyFoot button").first().click();
      await click("更多操作");
      await click("联系邮箱");
      await page.fill(".ideaForm input[type=email]","private@example.org");
      await page.getByLabel("谁可以看").selectOption("public");
      assert.equal(await page.locator(".community .nickname").count(), 0);
      const anon = page.getByLabel("匿名发布");
      assert.equal(await anon.isChecked(), false);
      const sent = [];
      await page.route("**/comments/post", route => {
        sent.push(route.request().postDataJSON());
        return route.fulfill({json:{ok:true}});
      });
      for (const hidden of [false,true]) {
        if (hidden) {
          await page.goto(base+"?again#p1");
          await page.locator(".storyFoot button").first().click();
          await page.getByLabel("谁可以看").selectOption("public");
          await anon.check();
        }
        await page.fill(".ideaForm textarea", "测试");
        await click("提交公开反馈");
        await page.locator(".ideaForm textarea").waitFor({state:"hidden"});
      }
      assert.ok(sent.every(x=>!("email" in x)));
      assert.equal(sent[0].nickname, "小满");
      assert.match(sent[0].avatar, /^data:image\/jpeg/);
      assert.equal(sent[1].anonymous, true);
      assert.ok(!("nickname" in sent[1]) && !("avatar" in sent[1]));
      await page.close();
    }
    console.log("PASS profile save, cancel, reuse and anonymous payload");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
