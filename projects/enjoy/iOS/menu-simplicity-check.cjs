// Isolated WebKit pages with a local meal history, synthetic quotes and Vision replies.
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { webkit } = require('playwright')
const media = require('./media-fixture.cjs')
const seedRates = require('./exchange-fixture.cjs')

;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const url = pathToFileURL(process.argv[2] + '/V2/index.html').href
    const errors = []
    async function open(width, height, rehearsal) {
      const page = await browser.newPage({
        viewport: { width, height }, locale: 'zh-CN', hasTouch: true, reducedMotion: 'reduce',
      })
      page.setDefaultTimeout(4500)
      page.on('pageerror', e => errors.push(e.message))
      await page.addInitScript(seedRates)
      await page.addInitScript(demo => {
        window.enjoyRehearsal = demo
        window.enjoyCurrency = 'CNY'
      }, rehearsal)
      if (!rehearsal) await media.bridge(page)
      await page.goto(url)
      return page
    }
    const tap = (p, name) => p.getByRole('button', { name, exact: true }).first().tap()
    for (const [width, height, size] of [[390,844], [320,568], [375,844,24]]) {
      const p = await open(width, height, true)
      if (size) await p.evaluate(px => { document.documentElement.style.fontSize = px + 'px' }, size)
      await p.evaluate(() => go('D01', {store:'bay'}))
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const idea = p.locator('.m-idea'), previous = p.locator('.m-recall')
      assert.match(await idea.innerText(), /搭配建议[\s\S]*椰浆鸡饭[\s\S]*鸡肉沙爹[\s\S]*\$22\.00/)
      assert.doesNotMatch(await previous.innerText(), /椰浆鸡饭|鸡肉沙爹/)
      assert.equal(await p.evaluate(() => s.tables.length), 0)
      await previous.tap()
      assert(await p.evaluate(() => current().id === 'S03' && current().p.meal === s.meals[0].id))
      await tap(p, '返回')
      const add = p.locator('[data-add="bay-nasi"]')
      const position = () => add.evaluate(el => {
        const r = el.getBoundingClientRect()
        const hit = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)
        return el.contains(hit) ? r.y : null
      })
      const before = await position()
      assert.notEqual(before, null, 'The first dish must be actionable without a scroll')
      await add.tap()
      assert(Math.abs(await position() - before) < 2)
      assert.match(await idea.innerText(), /查看这一桌[\s\S]*\$12\.00/)
      await tap(p, '小食')
      await p.waitForSelector('.m-side [aria-current=true]:has-text("小食")')
      await tap(p, '加入或选择规格 鸡肉沙爹')
      assert.equal(await p.innerText('.m-side [aria-current=true]'), '小食')
      await idea.tap()
      assert.deepEqual(await p.evaluate(() => [current().id, ...table().items.map(i => i.dish)]),
        ['T01', 'bay-nasi', 'bay-satay'])
      await p.close()
    }

    const p = await open(390, 844, false)
    await tap(p, '拍菜单')
    await media.upload(p, 1)
    await p.evaluate(() => {
      window.visionQueue = [[{ text:'Bento ¥1200', confidence:.99 }, { text:'Tea ¥750', confidence:.52 }]]
    })
    await tap(p, '识别菜单')
    assert.match(await p.innerText('#scan-rate'), /人民币或日元/)
    assert.doesNotMatch(await p.innerText('#m-review-issues'), /留空/)
    const warnings = await p.locator('.read-check').allInnerTexts()
    assert.match(warnings[0], /Bento ¥1200/)
    assert.match(warnings[1], /Tea ¥750[\s\S]*识别把握较低/)
    assert.doesNotMatch(warnings.join(''), /菜单的币种|留空/)
    await p.selectOption('.review-currency select','JPY')
    assert.equal(await p.inputValue('#scan-0-price'), '1200')
    assert.equal(await p.inputValue('#scan-1-price'), '')
    assert.match(await p.innerText('.scan-price-field label'), /JPY.*可留空/)
    assert.deepEqual(errors, [])
    console.log('PASS first add, category, table, direct visit, compact and enlarged text, currency checks')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
