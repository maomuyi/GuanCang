const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  path = require("node:path");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, height, colorScheme] of [
      [320, 568, "light"],
      [375, 812, "light"],
      [375, 812, "dark"],
      [430, 932, "dark"],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        colorScheme,
        reducedMotion: "reduce",
        isMobile: true,
        hasTouch: true,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const check = async (name) => {
        await p.waitForTimeout(350);
        assert(
          await p.evaluate(() =>
            [
              document.documentElement,
              ...document.querySelectorAll("dialog[open]"),
            ].every((el) => el.scrollWidth <= el.clientWidth + 1),
          ),
          name,
        );
        if (width === 375 && process.env.WK_SHOTS)
          await p.screenshot({
            fullPage: name === "home",
            path: path.join(
              __dirname,
              "../Review",
              colorScheme + "-" + name + ".png",
            ),
          });
      };
      await p.goto("http://127.0.0.1:8411/");
      await check("intro");
      await p.getByText("进入首页").click();
      await check("home");
      await p.getByRole("button",{name:"个人中心"}).click();
      await check("center");
      await p.getByRole("button", { name: "返回", exact: true }).click();
      await p.getByText("观市", { exact: true }).click();
      await check("topic");
      await p.locator("dialog").getByText("写反馈").click();
      await p.locator(".moment .bar button").last().waitFor();
      await check("idea");
      const style = await p
        .locator(".moment .bar")
        .evaluate((e) => [
          e.getBoundingClientRect().top,
          getComputedStyle(e).backgroundColor,
          getComputedStyle(e.firstChild).color,
        ]);
      console.log(width, colorScheme, style);
      await p.locator("textarea").fill("检查草稿");
      await p.getByRole("button", { name: "返回", exact: true }).click();
      assert(await p.locator(".story").isVisible());
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
