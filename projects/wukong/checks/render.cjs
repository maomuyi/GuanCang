// Run against an isolated service only. Seeds a new random owner on port 18412.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    const owner = crypto.randomBytes(32).toString("hex");
    const photo =
      "data:image/jpeg;base64," + fs.readFileSync(__dirname + "/../cover-0.jpg", "base64");
    await page.goto("http://127.0.0.1:18412");
    await page.getByText("进入首页", { exact: true }).click();
    await page.evaluate(
      async ({ owner, photo }) => {
        localStorage.studioOwner = owner;
        for (let n = 0; n < 40; n++)
          await request("send", {
            owner,
            id: crypto.randomUUID(),
            kind: "想法",
            product: "其他",
            note: String(n),
            email: "",
            files: [photo],
          });
      },
      { owner, photo },
    );
    const samples = [];
    for (let n = 0; n < 9; n++) {
      await page.reload();
      await page.getByRole("button",{name:"个人中心"}).click();
      const ms = await page.evaluate(async () => {
        const button = [...d.querySelectorAll("button")].find((b) => b.textContent === "我的反馈");
        const start = performance.now();
        button.click();
        while (d.querySelectorAll(".entry").length !== 40) {
          if (performance.now() - start > 10000) throw Error("missing rows");
          await new Promise(requestAnimationFrame);
        }
        await new Promise(requestAnimationFrame);
        return performance.now() - start;
      });
      assert.equal(await page.locator(".entry").count(), 40);
      samples.push(ms);
    }
    const open = page.getByRole("button", { name: /查看附件/ }).first();
    if (await open.count()) await open.click();
    await page
      .locator(".entry img")
      .first()
      .evaluate((img) => img.decode());
    console.log(
      "list ms",
      samples,
      "median after two warmups",
      samples.slice(2).sort((a, b) => a - b)[3],
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
