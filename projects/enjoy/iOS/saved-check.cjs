const { webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path')
;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }),
      errors = []
    p.setDefaultTimeout(2500)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? '附近没去过' : undefined))
    const click = (x) => p.getByText(x, { exact: true }).first().click(),
      button = (x) => p.getByRole('button', { name: x, exact: true }).first().click()
    const shot = async (x) => {
      if (process.argv[3]) await p.screenshot({ path: path.join(process.argv[3], x + '.png') })
    }
    await p.goto(require('node:url').pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
    await require('./sample-catalog.cjs')(p, 'H03')
    await p.getByRole('searchbox').fill('叻沙')
    await button('提交搜索')
    await click('对比菜品')
    assert.equal(await p.locator('.compareTable th').count(), 2)
    await click('收起相同信息')
    assert.equal(await p.getByText('做法与食材').count(), 0)
    await shot('compare')
    await p.getByText('看这道菜', { exact: true }).last().click()
    const chosen = await p.evaluate(() => current().p.store)
    await click('加入这一桌')
    assert.equal(await p.evaluate(() => table().store), chosen)
    await button('回首页')
    await p.evaluate(()=>go('H03'))
    // Let the fixed map settle before WebKit scrolls the target into view.
    await p.locator('#app').evaluate(el => Promise.allSettled(el.getAnimations().map(a => a.finished)))
    await p.locator('.nearby-feed .lead').getByRole('button', { name: '收藏', exact: true }).click()
    await click('只看收藏和清单')
    assert.equal(await p.locator('.nearby-feed .venue').count(), 1)
    if(await p.evaluate(()=>current().id==='H03')) await button('返回')
    await button('食旅星图')
    await button('想吃')
    await p.getByRole('button', { name: /筛选想吃的店/ }).click()
    await click('还没去')
    await p.locator('.saved-tools summary').click()
    await click('3 公里内')
    await click('保存条件')
    await p.locator('#picker .inline-edit input').fill('附近没去过')
    await p.locator('#picker .inline-edit .primary').click()
    assert.equal(await p.evaluate(() => savedMatches(s.smartViews[0].filter).length), 1)
    await p.reload()
    await require('./sample-catalog.cjs')(p, 'H03')
    if(await p.evaluate(()=>current().id==='H03')) await button('返回')
    await button('食旅星图')
    await button('想吃')
    await click('附近没去过 · 1')
    await click('看地图')
    await shot('saved')
    await p.evaluate(() => go('S02', { store: s.favStores[0] }))
    await click('确认吃过，保存记录')
    await button('回首页')
    if(await p.evaluate(()=>current().id==='H03')) await button('返回')
    await button('食旅星图')
    await button('想吃')
    assert.equal(await p.getByText('附近没去过 · 0', { exact: true }).count(), 1)
    assert.equal(await p.evaluate(() => s.favStores.length), 1)
    await click('附近没去过 · 0')
    await click('编辑条件')
    await click('删除条件')
    assert.equal(await p.evaluate(() => s.favStores.length), 1)
    await p.setViewportSize({ width: 320, height: 780 })
    for (const lang of ['zh', 'en']) {
      assert(
        await p.evaluate((lang) => {
          s.lang = lang
          s.filter = {}
          root('S01',{shelf:'want'})
          openSaved()
          return document.documentElement.scrollWidth <= innerWidth
        }, lang),
      )
      assert(
        await p.evaluate(() => {
          compareByDish('bay-laksa')
          return (
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelectorAll('.compareTable th').length === 2
          )
        }),
      )
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS comparisons, branch isolation, saved map, persistent criteria, automatic visit updates and narrow layouts',
    )
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
