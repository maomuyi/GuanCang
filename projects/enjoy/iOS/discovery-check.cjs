// Run against the packaged review app with the host set to light appearance.
const { webkit } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await browser.newPage({
      locale: 'zh-CN', colorScheme: 'light', hasTouch: true, viewport: { width: 390, height: 844 },
    })
    p.setDefaultTimeout(3500)
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    const tap = name => p.getByRole('button', { name, exact: true }).first().tap()
    const shot = async name => {
      if (!process.argv[3]) return
      await p.waitForTimeout(350)
      await p.screenshot({ path: path.join(process.argv[3], name + '.png') })
    }
    await p.goto(pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark')
    await tap('综合排序 ⌄')
    await tap('人均最低')
    const costs = await p.locator('.venue .detailBtn').allTextContents()
    const values = costs.map(text => Number(text.match(/人均 (\d+) 新元/)[1]))
    assert.deepEqual(values, [...values].sort((a, b) => a - b))
    await tap('地图')
    const currentPin = () => p.evaluate(() => name(store(s.selected)))
    const first = await p.locator('.map-deck .venue strong').first().textContent()
    const deck = p.locator('.map-deck')
    const visible = () => deck.evaluate(el => {
      const rect = el.getBoundingClientRect()
      return document.elementFromPoint(rect.left + 60, rect.top + 60)?.closest('article')?.querySelector('strong')?.textContent
    })
    assert.equal(await visible(), first)
    await shot('selected')
    const grip = p.locator('.sheet-grip')
    const track = p.locator('.sheet-track')
    const dragTo = async (y, stop) => {
      const { x, width, y: start } = await grip.boundingBox()
      const center = x + width / 2
      await p.mouse.move(center, start + 14)
      await p.mouse.down()
      await p.mouse.move(center, y, { steps: 14 })
      // Verify the grip follows the pointer before release, not just the endpoint.
      assert(Math.abs((await grip.boundingBox()).y + 14 - y) < 4)
      await p.mouse.up()
      await p.waitForFunction(level => current().sheetStop === level &&
        !document.querySelector('.sheet-track').style.scrollSnapType, stop)
    }
    const peek = (await grip.boundingBox()).y
    assert(peek > 550)
    await dragTo(395, 1)
    await dragTo(25, 2)
    await track.evaluate(el => { el.scrollTop = el.scrollHeight })
    assert(await track.evaluate(el => el.scrollTop > el.querySelector('.restaurant-sheet').offsetTop))
    await dragTo(394, 1)
    const half = (await grip.boundingBox()).y
    assert(half > 300 && half < 440)
    await deck.evaluate(el => { el.scrollLeft = el.scrollWidth })
    await p.waitForFunction(() => name(store(s.selected)) ===
      document.querySelector('.map-deck .venue:last-child strong').textContent)
    const last = await visible()
    assert.notEqual(last, first)
    assert.equal(last, await currentPin())
    await deck.locator('.venue').last().locator('.detailBtn').tap()
    await tap('返回')
    await p.waitForTimeout(350)
    assert.equal(await visible(), last)
    assert.equal(await currentPin(), last)
    assert(Math.abs((await grip.boundingBox()).y - half) < 2)
    await dragTo(peek + 12, 0)
    await tap('列表')
    assert.equal(await p.locator('.venue strong').first().textContent(), last)
    await p.getByText('南岸小馆', { exact: true }).first().tap()
    assert.equal(await p.getByRole('searchbox').count(), 0)
    await tap('店内搜菜')
    const search = p.getByRole('searchbox', { name: '店内搜菜' })
    assert(await search.evaluate(el => document.activeElement === el))
    assert.equal(await p.locator('.dish-picks').count(), 0)
    await search.fill('鸡饭')
    assert.match(await p.locator('.m-dish:visible').first().innerText(), /鸡饭/)
    await shot('find-dish')
    await tap('收起搜菜')
    assert.equal(await search.count(), 0)
    assert.equal(await p.locator('.dish-picks').count(), 0)
    assert.equal(await p.locator('[data-add="bay-nasi"]').count(), 1)
    assert(await p.locator('.m-dish .signature-tag').count())
    assert(await p.locator('.m-dish:visible').count() > 1)
    assert.deepEqual(errors, [])
    console.log('PASS dark appearance, sorting, map selection, swipe, return, list and menu search')
  } finally {
    await browser.close()
  }
})().catch(e => { console.error(e); process.exitCode = 1 })
