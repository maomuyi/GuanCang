const assert = require('node:assert/strict'),
  { webkit } = require('playwright')
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }),
      errors = []
    p.setDefaultTimeout(2500)
    p.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    p.on('dialog', (d) => d.accept())
    await p.goto(
      require('node:url').pathToFileURL(require('node:path').join(process.argv[2], 'V2/index.html')).href,
    )
    const click = (x) => p.getByText(x, { exact: true }).first().click(),
      run = (f) => p.evaluate(f),
      btn = (x) => p.getByRole('button', { name: x, exact: true }).first().click()
    await run(() => {
      s.favDishes = ['bay-nasi']
      root('S01',{shelf:'want'})
    })
    await click('安排用餐')
    assert.equal(await run(() => current().p.draft.store), 'bay')
    await p.locator('[type=datetime-local]').fill('2035-01-01T19:30')
    await click('保存计划')
    assert.equal(await run(() => s.tables.length), 0)
    await click('提前选菜')
    assert.equal(await run(() => current().id), 'D03')
    assert.equal(await run(() => s.tables[0].items.length), 0)
    await click('加入这一桌')
    assert.equal(await run(() => table().items[0].dish), 'bay-nasi')
    await run(() => {
      const a = s.plans[0]
      s.plans.push(
        { ...a, id: 'b', table: '', date: '2035-01-01T12:00', wish: '' },
        { ...a, id: 'c', table: '', date: '2020-01-01T12:00', wish: '' },
      )
      root('S01',{shelf:'plans'})
    })
    assert.deepEqual(await p.locator('time').allTextContents(), ['12:00', '19:30', '12:00'])
    await click('打开这一桌')
    assert.equal(await run(() => s.tables.length), 1)
    await btn('返回')
    await p.locator('summary').first().click()
    await click('补记这一顿')
    assert.equal(await run(() => s.meals.length), 0)
    await click('确认吃过，保存记录')
    await run(() => {
      root('S01', { shelf:'plans', showPast:true })
    })
    assert.equal(await run(() => mealForPlan(s.plans[2]).planId), 'c')
    if (process.argv[3])
      await p.screenshot({
        path: require('node:path').join(process.argv[3], 'itinerary.png'),
        fullPage: true,
      })
    await click('看用餐记录')
    assert.equal(await run(() => current().id), 'S03')
    await run(() => {
      root('S01', { shelf:'plans', showPast:true })
      newTable('bay')
    })
    await click('提前选菜')
    await click('另开一桌')
    assert.equal(await run(() => s.tables.length), 3)
    await p.setViewportSize({ width: 320, height: 700 })
    for (const lang of ['en', 'zh'])
      assert(
        await p.evaluate((lang) => {
          s.lang = lang
          root('S01', { shelf:'plans', showPast:true })
          return document.documentElement.scrollWidth <= innerWidth
        }, lang),
      )
    assert.deepEqual(errors, [])
    console.log(
      'PASS itinerary, planned dish, date grouping, actual confirmation, linked table, duplicate choice and bilingual narrow layouts',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
