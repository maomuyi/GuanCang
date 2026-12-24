// Run against the built ENJOY.app in an isolated WebKit context.
const { webkit } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')

;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const page = await browser.newPage({ viewport: { width: 393, height: 852 }, hasTouch: true, locale: 'zh-CN' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(4500)
    await page.goto(pathToFileURL(process.argv[2] + '/V2/index.html').href)
    const tap = name => page.getByRole('button', { name, exact: true }).first().tap()
    const add = name => tap('加入或选择规格 ' + name)
    const cart = page.locator('.table-receipt')
    const sheet = page.locator('#picker[open] .cart-sheet')
    const lines = sheet.locator('.cart-line')
    const step = (row, delta) => lines.nth(row).locator('[data-step="' + delta + '"]').tap()
    const total = async (price, count) => {
      for (const target of [cart, sheet.locator('footer')]) {
        assert.equal(await target.locator('.cart-total strong').innerText(), price)
        assert.equal(await target.locator('.cart-icon span').innerText(), String(count))
      }
    }
    const clear = async accept => {
      const dialog = page.waitForEvent('dialog').then(async d => {
        assert.match(d.message(), /清空购物车/)
        await (accept ? d.accept() : d.dismiss())
      })
      await Promise.all([dialog, sheet.locator('.cart-clear').tap()])
    }
    await page.evaluate(() => go('D01', {store:'bay'}))
    assert(await cart.isDisabled())
    assert.equal(await page.evaluate(() => s.tables.length), 0)
    await add('椰浆鸡饭')
    await add('椰浆鸡饭')
    await add('海鲜叻沙')
    await tap('主食')
    await page.waitForTimeout(420)
    const firstDish = page.locator('[data-motion-key=dish-bay-nasi]')
    const before = await firstDish.boundingBox()
    await cart.tap()
    await total('$38.00', 3)
    assert.equal(await lines.count(), 2)
    assert.match(await lines.first().innerText(), /\$24.00/)
    await step(1, 1)
    await total('$52.00', 4)
    await step(1, -1)
    await step(1, -1)
    await total('$24.00', 2)
    await sheet.locator('.cart-undo').tap()
    await total('$38.00', 3)
    await sheet.locator('.cart-collapse').tap()
    assert(Math.abs(before.y - (await firstDish.boundingBox()).y) < 2)
    await cart.tap()
    await clear(false)
    await total('$38.00', 3)
    await clear(true)
    assert(await cart.isDisabled())
    assert.equal(await page.locator('.m-dish .m-less').count(), 0)
    await page.locator('#notice button').tap()
    assert.equal(await page.locator('.m-dish .m-less').count(), 2)
    await cart.tap()
    await total('$38.00', 3)
    await clear(true)
    await add('今日鲜鱼')
    await tap('加入这一桌')
    await cart.tap()
    await total('待询价', 1)
    await step(0, -1)
    assert(await cart.isDisabled())
    await page.locator('#notice button').tap()
    for (const index of [0, 2]) {
      await add('牛肉面')
      await page.locator('[name=size]').nth(index).check()
      await tap('加入这一桌')
    }
    await cart.tap()
    await total('$20.00', 3)
    assert.match(await cart.innerText(), /已知小计[\s\S]*待询价/)
    assert.match(await lines.nth(1).innerText(), /小份/)
    assert.match(await lines.nth(2).innerText(), /大份/)
    await step(2, 1)
    await total('$32.00', 4)
    await sheet.locator('.cart-review').tap()
    assert.deepEqual(await page.evaluate(() => [current().id, ...table().items.map(i => i.qty)]), ['T01', 1, 1, 2])

    // A pinned menu must not edit the last active table for the same venue.
    const pinned = await page.evaluate(() => {
      const a = table()
      const other = newTable('bay')
      other.items = [menuItem(dish('bay-nasi'))]
      root('D01', { store: 'bay', forTable: a.id })
      return a.id
    })
    await cart.tap()
    await step(1, 1)
    await total('$40.00', 5)
    assert.equal(await page.evaluate(() => total(table())), 12)
    await page.keyboard.press('Escape')
    await sheet.waitFor({ state: 'hidden' })
    await page.evaluate(id => { table(id).shared = true; render() }, pinned)
    await cart.tap()
    assert.equal(await sheet.locator('.cart-clear, [data-step]').count(), 0)
    await sheet.locator('.cart-review').tap()
    assert.equal(await page.evaluate(() => current().p.table), pinned)

    await page.setViewportSize({ width: 320, height: 568 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => {
      s.lang = 'en'
      document.documentElement.style.fontSize = '21px'
      const a = newTable('bay')
      a.items = dishes().filter(d => d.store === 'bay' && d.price != null).map(menuItem)
      root('D01', { store: 'bay', forTable: a.id })
    })
    await cart.tap()
    assert(await sheet.locator('ul').evaluate(list => list.scrollHeight > list.clientHeight))
    await step(-1, 1)
    assert(await sheet.evaluate(el => el.scrollWidth <= innerWidth &&
      el.querySelector('footer').getBoundingClientRect().bottom <= innerHeight + 1))
    await page.touchscreen.tap(8, 10)
    await sheet.waitFor({ state: 'hidden' })
    assert.deepEqual(errors, [])
    console.log('PASS cart quantities, scroll, clear/undo, unknown prices, variants, pinned and shared tables, compact layout')
  } finally {
    await browser.close()
  }
})().catch(error => { console.error(error); process.exitCode = 1 })
