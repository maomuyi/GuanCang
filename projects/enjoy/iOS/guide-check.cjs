const media = require('./media-fixture.cjs')
const { webkit } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }),
      errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('dialog', (d) => d.accept())
    p.setDefaultTimeout(2300)
    await media.bridge(p)
    await p.goto(
      require('node:url').pathToFileURL(require('node:path').join(process.argv[2], 'V2/index.html')).href,
    )
    const click = (x) => p.getByText(x, { exact: true }).first().click(),
      back = () => p.getByRole('button', { name: '返回', exact: true }).first().click()
    await p.evaluate(() => {
      s.profile.avoid = '花生'
      go('D01', { store: 'bay' })
    })
    await click('双语图文')
    assert.equal(await p.locator('.m-sheet-row').count(), 14)
    assert.match(await p.locator('.m-sheet-row').first().innerText(), /Nasi Lemak/)
    assert.match(await p.locator('.m-sheet-row').first().innerText(), /可能涉及忌口/)
    await p.locator('.m-add').first().click()
    assert.equal(await p.evaluate(() => table().items[0].qty), 1)
    await p
      .locator('#notice')
      .filter({ hasText: '已加入这一桌' })
      .waitFor({ state: 'hidden', timeout: 4000 })
    if (process.argv[3])
      await p.screenshot({ path: require('node:path').join(process.argv[3], 'guide.png') })
    await p.getByText(/只看待询价/).click()
    assert.equal(await p.locator('.m-sheet-row').count(), 1)
    await p.evaluate(() => go('X03'))
    await p.evaluate(() => window.visionQueue = ['Rice $5', 'Soup $10\nTea $3'])
    await media.upload(p, 2)
    await click('识别菜单')
    await p.getByRole('button', { name: '核对菜单', exact: true }).click({ timeout: 5500 })
    await p.locator('.m-tabs button').nth(1).click()
    await p.locator('#scan-1-price').fill('')
    await p.locator('.m-tabs button').nth(0).click()
    await p.locator('#m-review-issues button').first().click()
    assert.equal(await p.evaluate(() => document.activeElement.id), 'scan-1-price')
    if (process.argv[3])
      await p.screenshot({ path: require('node:path').join(process.argv[3], 'issues.png') })
    await click('使用已核对菜单')
    await click('核对原文 · 第 2 页')
    assert.equal(await p.evaluate(() => current().p.index), 1)
    assert.equal(await p.locator('.scan-original img').count(), 1)
    const source = await p.evaluate(() => store(current().p.store).scan.shots[1].photo)
    const photo = p.locator('.original-page img')
    assert.equal(await photo.getAttribute('src'), source)
    assert.equal(await p.innerText('.original-dock .m-main'), '双语对照')
    await photo.click()
    const preview = p.locator('#picker[open] .menu-viewer')
    assert.equal(await preview.locator('img').getAttribute('src'), source)
    await p.getByRole('button', { name: '关闭预览', exact: true }).click()
    await p.locator('#picker').waitFor({ state: 'hidden' })
    assert.equal(await p.evaluate(() => current().p.index), 1)
    assert.equal(await photo.getAttribute('src'), source)
    await click('双语对照')
    assert.match(await p.innerText('.original-page'), /Soup/)
    assert.equal(await photo.count(), 0)
    await click('查看原图')
    assert.equal(await photo.getAttribute('src'), source)
    if (process.argv[3])
      await p.screenshot({ path: require('node:path').join(process.argv[3], 'source.png') })
    await back()
    await p.locator('.m-sheet-name').last().click()
    assert.equal(await p.evaluate(() => current().id), 'D03')
    await click('核对原文 · 第 2 页')
    assert.equal(await photo.getAttribute('src'), source)
    for (const lang of ['zh', 'en'])
      for (const width of [320, 390]) {
        await p.setViewportSize({ width, height: 750 })
        const bad = await p.evaluate((lang) => {
          s.lang = lang
          return stores()
            .filter((x) => x.coverage !== 'none')
            .flatMap((x) => {
              root('D01', { store: x.id, illustrated: true })
              return document.documentElement.scrollWidth > innerWidth + 1 ? [x.id] : []
            })
        }, lang)
        assert.deepEqual(bad, [])
      }
    assert.deepEqual(errors, [])
    console.log(
      'PASS gallery, warning, add, missing-price filter, review jump, original photo, bilingual widths',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
