const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const base = "http://127.0.0.1:18411",
      errors = [],
      tag = Date.now(),
      title = "每周饮食回顾 " + tag;
    async function page(path = "") {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(5000);
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(base + path);
      return p;
    }
    const user = await page(),
      admin = await page("/admin"),
      click = (p, t) => p.getByText(t, { exact: true }).first().click();
    await click(user, "进入首页");
    await admin.fill(
      "[type=password]",
      fs.readFileSync(process.env.WUKONG_TEST_KEY, "utf8").trim(),
    );
    await click(admin, "进入后台");
    await admin.getByText("新建需求").waitFor();
    await click(admin, "新建需求");
    const editor = admin.locator(".editor form");
    await editor.locator("[name=product]").selectOption("0");
    await editor.locator("[name=title]").fill(title);
    await editor.locator("[name=detail]").fill("每周整理一次饮食记录。");
    await click(editor, "保存需求");
    const topic = admin.locator(".pool button").filter({ hasText: title });
    await topic.waitFor();
    await user.reload();
    await user.waitForTimeout(300);
    assert(!(await user.getByText(title).count()));
    await topic.click();
    await editor.locator("[name=stage]").selectOption("计划中");
    await editor.locator("[name=visible]").check();
    await click(editor, "保存需求");
    await admin
      .locator(".pool button")
      .filter({ hasText: title })
      .filter({ hasText: "公开" })
      .waitFor();
    await user.reload();
    await user.locator('main a[href="#p0"]').click();
    await user.locator(".productFold summary").first().click();
    await user.locator(".topicLink").click();
    await user.locator("#topics .co").filter({ hasText: title }).waitFor();
    await user.getByRole("button", { name: "返回", exact: true }).click();
    await user.locator(".productFold[open]").waitFor();
    await user.getByRole("button", { name: "返回推荐" }).click();
    await click(user, "即将推出");
    const row = user.locator("#discover .newFeatures .co").filter({hasText:title});
    await row.waitFor();
    assert.equal(await row.locator("button,textarea").count(), 0);
    // Existing linked feedback must still receive progress after the preview replaces voting.
    await user.evaluate(async ({title,tag}) => {
      const {id} = (await work("board")).topics.find(t => t.title === title);
      await work("supplement", {id, message:crypto.randomUUID(), note:"只给团队的意见 " + tag});
    }, {title,tag});
    await admin.reload();
    await admin.fill(
      "[type=password]",
      fs.readFileSync(process.env.WUKONG_TEST_KEY, "utf8").trim(),
    );
    await click(admin, "进入后台");
    await topic.filter({ hasText: "1 条反馈" }).waitFor();
    const source = admin
      .locator("[data-message]")
      .filter({ hasText: "只给团队的意见 " + tag });
    assert.equal(
      await source
        .locator("select")
        .last()
        .locator("option:checked")
        .innerText(),
      "造己 · " + title,
    );
    await topic.click();
    await editor.locator("[name=stage]").selectOption("开发中");
    await click(editor, "保存需求");
    await topic.filter({ hasText: "开发中" }).waitFor();
    await user.reload();
    await user.locator("#account.unread").waitFor();
    await user.getByRole("button",{name:"个人中心"}).click();
    await user.locator(".unreadCount").waitFor();
    await user.getByRole("button",{name:"我的反馈"}).click();
    await click(user,"动态");
    await user
      .getByText(/开发中/)
      .first()
      .waitFor();
    await click(user, "邮件提醒");
    await user.locator("#progressPanel input").fill("test@example.org");
    await click(user, "订阅");
    await user.getByText("订阅已保存").waitFor();
    await click(user, "取消订阅");
    await user.getByText("已取消订阅").waitFor();
    const form = admin.locator("details form").first();
    await admin.locator("summary").first().click();
    await form.locator("[name=state]").selectOption("live");
    await form.locator("[name=url]").fill("https://example.org/");
    await form.locator("[name=version]").fill("1." + tag);
    await form.locator("[name=update]").fill("新增每周回顾");
    await form.locator("button").click();
    await form.getByText("已保存").waitFor();
    await topic.click();
    await editor.locator("[name=stage]").selectOption("已上线");
    admin.once("dialog", (d) => d.accept());
    await click(editor, "保存需求");
    await topic.filter({ hasText: "已上线" }).waitFor();
    await user.reload();
    await user.getByRole("button",{name:"个人中心"}).click();
    await click(user, "最近更新");
    await user.getByText("新增每周回顾").first().waitFor();
    await click(user, "查看专题");
    assert.equal(
      await user.locator(".storyFoot a").getAttribute("href"),
      "https://example.org/",
    );
    await user.goto(base);
    await user.reload();
    await user.locator("#account.unread").waitFor();
    await user.getByRole("button",{name:"个人中心"}).click();
    await user.locator(".unreadCount").waitFor();
    await user.getByRole("button",{name:"我的反馈"}).click();
    await click(user,"动态");
    await user
      .getByText(/已上线/)
      .first()
      .waitFor();
    await click(user,"全部");
    await user.getByText(/已完成/).waitFor();
    // Long lists must return to the same entry even when notices load asynchronously.
    await user.route("**/api/workshop/board", async route => {
      const response = await route.fetch(), json = await response.json();
      for (const key of ["versions", "notices"]) {
        json[key] = Array.from({length: 32}, (_, i) => ({
          ...json[key][0], product: 0, version: String(i), seen: true,
        }));
      }
      await route.fulfill({response, json});
    });
    for (const activity of [false, true]) {
      await user.goto(base);
      const loaded = user.waitForResponse(r => r.url().endsWith("/api/workshop/board"));
      await user.reload();
      await loaded;
      await user.locator("#account").click();
      await click(user, activity ? "我的反馈" : "最近更新");
      if (activity) await click(user, "动态");
      const link = user.getByText(activity ? "查看产品" : "查看专题", {exact:true}).nth(24);
      // Browser focus and Playwright may scroll the link before dispatching the click.
      await link.evaluate(el => el.addEventListener("click", () => {
        window.offsetAtClick = el.closest("dialog").scrollTop;
      }, {capture:true, once:true}));
      const dialog = user.locator("dialog[open]");
      await link.click();
      const offset = await user.evaluate(() => window.offsetAtClick);
      assert(offset > 0);
      await user.locator(".story .back").click();
      await link.waitFor();
      assert.equal(await dialog.evaluate(el => el.scrollTop), offset);
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS private draft, support, supplement, link, progress, subscription, release, product CTA",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
