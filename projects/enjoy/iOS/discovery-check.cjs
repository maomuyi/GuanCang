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
    await require('./sample-catalog.cjs')(p, 'H03')
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark')
    await p.locator('#app').evaluate(el=>Promise.allSettled(el.getAnimations().map(a=>a.finished)))
    await tap('综合排序 ⌄')
    await tap('主餐价格')
    const costs = await p.locator('.venue .detailBtn').allTextContents()
    const values = costs.map(text => Number(text.match(/人均 (\d+) 新元/)[1]))
    assert.deepEqual(values, [...values].sort((a, b) => a - b))
    assert.equal(await p.locator('.view-switch').count(),0)
    assert.equal(await p.evaluate(()=>current().sheetStop),1)
    const currentPin = () => p.evaluate(() => name(store(s.selected)))
    const first = await p.locator('.nearby-feed .venue strong').first().textContent()
    const deck = p.locator('.map-deck')
    const visible = () => p.locator('.place-results').evaluate(el => {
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
    const initial = (await grip.boundingBox()).y
    // With no native map, collapse the unused space but keep the failure message visible.
    const fallback = await p.locator('.map-unavailable').boundingBox()
    const toolbar = await p.locator('.map-toolbar').boundingBox()
    assert(fallback.y >= toolbar.y + toolbar.height && fallback.y + fallback.height <= initial)
    assert(initial > 150 && initial < 210)
    await dragTo(595, 0)
    const peek = (await grip.boundingBox()).y
    assert(peek > 550)
    await shot('map')
    await dragTo(initial + 14, 1)
    await dragTo(25, 2)
    await track.evaluate(el => { el.scrollTop = el.scrollHeight })
    assert(await track.evaluate(el => el.scrollTop > el.querySelector('.restaurant-sheet').offsetTop))
    await dragTo(initial + 14, 1)
    const half = (await grip.boundingBox()).y
    assert(Math.abs(half-initial) < 2)
    assert.equal(await p.locator('.nearby-feed .venue').count(),8)
    await dragTo(peek + 12, 0)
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
    assert(Math.abs((await grip.boundingBox()).y - peek) < 2)
    await dragTo(24, 2)
    assert.equal(await visible(),last)
    await dragTo(peek + 12, 0)
    await deck.evaluate(el => { el.scrollLeft = 0 })
    await p.waitForFunction(()=>s.selected===document.querySelector('.map-deck .venue').dataset.motionKey.slice(6))
    await dragTo(initial + 14, 1)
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
