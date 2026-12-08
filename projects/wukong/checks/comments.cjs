const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const base = "http://127.0.0.1:18411",
      note = "反馈测试" + Date.now(),
      errors = [];
    const make = async () => {
      const p = await b.newPage({ viewport: { width: 390, height: 844 } });
      p.setDefaultTimeout(4500);
      p.on("pageerror", (e) => errors.push(e.message));
      return p;
    };
    const a = await make(),
      v = await make(),
      m = await make(),
      click = (p, t) => p.getByText(t, { exact: true }).first().click();
    await m.goto(base + "/admin");
    await m.fill(
      "[type=password]",
      fs.readFileSync(process.env.WUKONG_TEST_KEY, "utf8").trim(),
    );
    await click(m, "进入后台");
    const before = await m.evaluate(async () => (await request("products"))[0]);
    try {
      await m.locator("summary").first().click();
      const f = m.locator("details form").first();
      for (const [k, val] of Object.entries({
        version: "2.0",
        platform: "iOS",
        updated: "2026-12-07",
        features: "记录\n回顾",
        history: "1.0 初版",
        privacy: "https://example.org/privacy",
      }))
        await f.locator("[name=" + k + "]").fill(val);
      await f
        .locator("[name=images]")
        .setInputFiles(Array(5).fill(__dirname + "/../logo.png"));
      await f.locator("button").click();
      await f.getByText("已保存").waitFor();
      for (const p of [a, v]) {
        await p.goto(base + "/#p0");
        await p.getByText("2.0", { exact: true }).waitFor();
        assert.equal(await p.locator(".gallery button").count(), 5);
        await p.locator(".gallery button").last().click();
        await click(p, "关闭");
        await click(p, "反馈");
      }
      await a.locator(".storyFoot button").first().click();
      await a.getByLabel("谁可以看").selectOption("public");
      await a.fill(".ideaForm textarea", note);
      assert.equal(await a.getByLabel("匿名发布").isChecked(), true);
      await a.getByLabel("匿名发布").click();
      await a.locator(".profileSheet header button").first().click();
      assert.equal(await a.getByLabel("匿名发布").isChecked(), true);
      assert.equal(await a.locator(".ideaForm textarea").inputValue(), note);
      await a.getByLabel("匿名发布").click();
      await a.fill(".nickname", "小禾");
      await a.locator(".avatarFile").setInputFiles(__dirname + "/../logo.png");
      await a.locator(".pickFace img").waitFor();
      await a.locator(".profileSheet header button").last().click();
      await a.getByLabel("匿名发布").check();
      assert.equal(await a.locator(".nickname").isVisible(), false);
      await a.getByLabel("匿名发布").uncheck();
      await a.getByRole("button",{name:"返回",exact:true}).click();
      assert.equal(await a.locator(".ideaForm textarea").isVisible(), false);
      await a.locator(".storyFoot button").first().click();
      await a.getByLabel("谁可以看").selectOption("public");
      assert.equal(await a.locator(".ideaForm textarea").inputValue(), note);
      await a
        .locator(".ideaForm input[type=file]")
        .setInputFiles(__dirname + "/../logo.png");
      await a.locator(".ideaForm section button").first().waitFor();
      await a.getByRole("button",{name:"更多操作"}).click();
    await click(a, "保存草稿");
      await a.locator(".recordSummary").filter({hasText:note}).click();
      await click(a,"继续写");
      await a.locator(".ideaForm section button").first().waitFor();
      assert.equal(await a.locator("select[name=audience]").inputValue(),"public");
      await a.getByRole("button",{name:"提交公开反馈"}).click();
      await a.getByText(note, { exact: true }).waitFor();
      const id = await a.evaluate(
        async (note) =>
          (
            await request("comments/list", { owner: ownerKey(), product: 0 })
          ).items.find((x) => x.note === note).id,
        note,
      );
      const denied = async (path) =>
        assert.equal(
          await v.evaluate(
            async ([path, id]) =>
              (
                await fetch("/api/comments/" + path, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id,
                    owner: ownerKey(),
                    state: "已公开",
                    reply: "",
                  }),
                })
              ).status,
            [path, id],
          ),
          403,
        );
      for (const path of ["images", "delete", "moderate", "like"])
        await denied(path);
      await v.getByRole("button", {name:"刷新", exact:true}).click();
      assert.equal(await v.getByText(note).count(), 0);
      await m.locator(".sort button").click();
      const row = m.locator(".comment").filter({ hasText: note });
      await row.getByLabel("审核状态").selectOption("已公开");
      await row.getByLabel("官方精选").check();
      await row.locator("textarea").fill("官方回复测试");
      await click(row, "保存审核");
      await row.getByText("官方回复测试", { exact: true }).first().waitFor();
      await v.getByRole("button", {name:"刷新", exact:true}).click();
      await v.getByText(note, { exact: true }).waitFor();
      await v.locator(".byline").filter({hasText:"小禾"}).waitFor();
      await v.locator(".byline img").first().waitFor();
      await v.getByText(/官方精选/).waitFor();
      await v.locator(".comment .pictures").first().scrollIntoViewIfNeeded();
      await v
        .locator(".pictures img")
        .first()
        .evaluate((img) => img.decode());
      await v.getByRole("button", {name:"点赞 0", exact:true}).click();
      await v.getByRole("button", {name:"已赞 1", exact:true}).click();
      await click(v, "热门");
      await v.getByText(note, { exact: true }).waitFor();
      await denied("delete");
      await row.getByLabel("审核状态").selectOption("已隐藏");
      await click(row, "保存审核");
      await row
        .getByText(/已隐藏/)
        .first()
        .waitFor();
      await denied("images");
      await a.getByRole("button", {name:"刷新", exact:true}).click();
      await a.getByText("已隐藏",{exact:true}).waitFor();
      await a.locator(".recordSummary").filter({hasText:note}).click();
      a.once("dialog", (d) => d.accept());
      await click(a, "删除反馈");
      await a.getByText(note, { exact: true }).waitFor({ state: "detached" });
      await denied("images");
      assert.deepEqual(errors, []);
      console.log(
        "PASS five screenshots, zoom, private pending, review, reply, like/unlike, hot, hide, owner deletion",
      );
    } finally {
      await m.evaluate(
        (r) => request("product", { ...r, id: 0 }, token),
        before,
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
