const media = require('./media-fixture.cjs')
// Exercise visible controls in the packaged iOS review pages, including their accessible names.
const { webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    for (const [width, colorScheme] of [
      [320, 'dark'],
      [390, 'light'],
    ]) {
      const p = await browser.newPage({
          locale: 'zh-CN',
          viewport: { width, height: 812 },
          colorScheme,
          hasTouch: true,
        }),
        errors = []
      p.setDefaultTimeout(4000)
      p.on('pageerror', (e) => errors.push(e.message))
      const button = (name) => p.getByRole('button', { name, exact: true }).first(),
        tap = (name) => button(name).tap(),
        text = (name) => p.getByText(name, { exact: true }).first().tap()
      await media.bridge(p)
    await p.goto(pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
      await p.locator('.tonight-top button').first().tap()
      await p.getByRole('searchbox').fill('两个人，总预算 60 新币')
      await tap('提交搜索')
      await tap('人均')
      await text('$60.00')
      await p.locator('.request-input').fill('35')
      await tap('完成')
      assert.equal(await p.getByRole('searchbox').inputValue(), '')
      assert.equal(await button('人均').getAttribute('aria-pressed'), 'true')
      await text('$35.00')
      await tap('清除')
      assert(await p.getByText('不限预算').isVisible())
      await tap('回首页')
      await p.evaluate(() => go('D01', {store:'bay'}))
      await tap('收藏')
      assert.equal(await button('收藏').getAttribute('aria-pressed'), 'true')
      await tap('收藏')
      assert.equal(await button('收藏').getAttribute('aria-pressed'), 'false')
      await tap('查看原始菜单')
      const toggle = p.locator('.original-dock .m-main')
      const page = p.locator('.original-page')
      assert.equal(await toggle.count(), 1)
      assert.equal(await toggle.innerText(), '看译文')
      assert(await toggle.evaluate(el => {
        const { top, bottom } = el.getBoundingClientRect()
        return top >= innerHeight - 100 && bottom <= innerHeight + 1
      }))
      await tap('下一页')
      const original = await page.innerText()
      assert.match(original, /Pork Xiao Long Bao/)
      await tap('看译文')
      assert.equal(await toggle.innerText(), '看原文')
      assert.match(await page.innerText(), /鲜肉小笼包/)
      await page.tap()
      const viewer = p.locator('#picker[open] .menu-viewer')
      const zoom = viewer.locator('.menu-zoom')
      assert.match(await viewer.innerText(), /鲜肉小笼包/)
      const paperWidth = () => viewer.evaluate(async el => {
        await Promise.allSettled(el.getAnimations({ subtree: true }).map(a => a.finished))
        return el.querySelector('.m-paper').getBoundingClientRect().width
      })
      const initial = await paperWidth()
      await zoom.tap()
      assert(await paperWidth() > initial)
      await zoom.tap()
      assert.equal(await paperWidth(), initial)
      await tap('关闭预览')
      assert.equal(await viewer.count(), 0)
      assert.match(await page.innerText(), /鲜肉小笼包/)
      await tap('看原文')
      assert.equal(await page.innerText(), original)
      await tap('返回')
      await text('AI 帮我点')
      await text('手动配置')
      await tap('增加成人')
      await tap('增加儿童')
      await p.locator('#dn-budget').fill('25')
      await p.getByRole('radio', { name: '人均' }).tap()
      await text('预览一套搭配')
      assert.match(await p.innerText('main'), /\$100\.00/)
      await tap('回首页')
      await tap('餐饮顾问')
      const input = p.locator('#dn-question'),
        select = p.locator('#dn-target'),
        table = await select.getAttribute('value')
      await input.fill('我上次吃了什么')
      await select.tap()
      await tap('不限餐桌')
      assert.equal(await input.inputValue(), '我上次吃了什么')
      await tap('发送')
      await select.tap()
      await p.locator('.ai-tables button').nth(1).tap()
      assert.equal(await select.getAttribute('value'),table)
      await select.tap()
      await tap('不限餐桌')
      assert.match(await p.innerText('#assistant'), /我上次吃了什么/)
      await tap('关闭助手')
      await tap('拍菜单')
      await media.upload(p, 2)
      await p.locator('.capture-thumb').last().tap()
      await tap('前移')
      await p.locator('.capture-thumb').first().tap()
      await tap('删除此页')
      await tap('已移除一页 · 撤销')
      await tap('识别菜单')
      await p.locator('.scan-summary').waitFor()
      assert(await p.locator('.scan-summary h1:focus').count())
      assert.equal(await p.locator('.scan-cats, .m-sheet-row .m-nophoto').count(), 0)
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.deepEqual(errors, [])
      console.log('PASS', width, colorScheme, 'search, favourites, original, budget, assistant, capture')
      await p.close()
    }
    for (const [width, height, size] of [[320, 568, 34], [375, 667, 53]]) {
      const p = await browser.newPage({
        locale: 'en-US', viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce',
      })
      p.setDefaultTimeout(6000)
      await media.bridge(p)
    await p.goto(pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
      await p.evaluate((px) => (document.documentElement.style.fontSize = px + 'px'), size)
      await p.locator('.scan-entry').tap()
      assert(await p.locator('.capture-page').evaluate(e => e.scrollWidth <= e.clientWidth))
      await media.upload(p)
      await p.locator('.read-menu').tap()
      await p.locator('.scan-summary h1:focus').waitFor()
      await p.getByRole('button', { name: 'Bilingual', exact: true }).tap()
      await p.locator('.bilingual-paper').waitFor()
      assert(await p.locator('.bilingual-paper').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      await p.getByRole('button', { name: 'View photo', exact: true }).tap()
      await p.locator('.scan-original img').first().waitFor()
      console.log('PASS', width, size, 'large text, camera clearance, result focus and original')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
