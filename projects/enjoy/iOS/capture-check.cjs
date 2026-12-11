const media = require('./media-fixture.cjs')
const { webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path')
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }),
      errors = []
    p.setDefaultTimeout(5000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('dialog', (d) => d.accept())
    const click = (x) => p.getByText(x, { exact: true }).first().click(),
      button = (x) => p.getByRole('button', { name: x, exact: true }).first().click(),
      run = (f) => p.evaluate(f)
    const shot = async (n) => {
      if (process.argv[3]) await p.screenshot({ path: path.join(process.argv[3], n + '.png') })
    }
    await media.bridge(p)
    const result = () => p.locator('.scan-summary').waitFor()
    await p.goto(require('node:url').pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
    await button('拍菜单')
    await shot('01-camera')
    await media.upload(p, 2)
    await shot('02-pages')
    await run(() => { window.visionQueue = [new Promise(resolve => window.deliver = resolve)] })
    await button('识别菜单')
    await shot('03-reading')
    await click('取消识别')
    await run(() => { window.deliver('Ignored $90'); window.visionQueue = ['Seafood Laksa $12.00\nTea $4', 'Soup $10'] })
    assert.equal(await p.locator('.capture-thumb').count(), 2)
    assert.equal(await run(() => s.extraStores.length), 0)
    await button('识别菜单')
    await result()
    assert.equal(await p.locator('.m-sheet-row').count(), 3)
    assert.doesNotMatch(await p.innerText('main'), /Ignored/)
    await shot('04-result')
    await p.locator('.m-add').first().click()
    await button('减少 Seafood Laksa')
    assert.equal(await run(() => table().items.length), 0)
    await p.locator('.m-add').first().click()
    const id = await run(() => current().p.store)
    await button('核对菜单')
    assert.equal(await p.locator('.capture-preview').getAttribute('src'), await run(() => current().p.draft.shots[0].photo))
    assert.equal(await p.inputValue('#scan-0-name'), '')
    await p.locator('#scan-0-en').fill('Laksa')
    await p.locator('#scan-0-price').fill('17')
    await button('返回')
    await button('核对菜单')
    assert.equal(await p.locator('#scan-0-price').inputValue(), '17')
    assert.match(await p.locator('main').innerText(), /已恢复上次核对/)
    await click('使用已核对菜单')
    assert.equal(await run(() => current().p.store), id)
    assert.equal(await run(() => s.extraDishes[0].name), 'Laksa')
    assert.equal(await run(() => table().items[0].price), 12)
    await click('继续拍')
    await media.upload(p)
    await run(() => { window.visionQueue = ['', 'Chicken $14.50'] })
    await button('识别菜单')
    await result()
    await shot('05-partial')
    await click('重试此页')
    await result()
    assert.equal(await p.locator('.m-sheet-row').count(), 4)
    assert.equal(await run(() => s.extraStores.length), 1)
    await button('回首页')
    await button('拍菜单')
    await media.upload(p)
    await run(() => { window.visionQueue = ['', '', 'Beef Rendang $12'] })
    await button('识别菜单')
    await click('返回补拍')
    await button('识别菜单')
    await click('重试识别')
    await result()
    assert.equal(await run(() => store(current().p.store).original[0][0].en), 'Beef Rendang')
    await button('回首页')
    await button('拍菜单')
    await click('记录')
    await p.locator('#picker .m-full').first().click()
    await result()
    for (const [width, height] of [
      [320, 568],
      [430, 932],
    ]) {
      await p.setViewportSize({ width, height })
      for (const lang of ['zh', 'en']) {
        const widths = await runPage(lang)
        assert.deepEqual(widths, [])
      }
    }
    async function runPage(lang) {
      return p.evaluate((lang) => {
        s.lang = lang
        const bad = []
        for (const [id, params] of [
          ['D01', { store: s.extraStores[0].id }],
          ['X03', {}],
        ]) {
          root(id, params)
          if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(id)
        }
        return bad
      }, lang)
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS capture, cancel, automatic results, selection, correction, partial recovery, ordered album, failed states and history',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
