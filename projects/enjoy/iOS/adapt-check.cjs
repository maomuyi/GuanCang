const { webkit } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  let b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    let p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }),
      errors = []
    p.setDefaultTimeout(2000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('dialog', (d) => d.accept())
    await p.goto(
      require('node:url').pathToFileURL(require('node:path').join(process.argv[2], 'V2/index.html')).href,
    )
    const run = (fn) => p.evaluate(fn),
      click = (label) => p.getByRole('button', { name: label, exact: true }).first().click(),
      text = () => p.locator('main').innerText()
    await run(() => {
      let a = newTable('bay')
      a.count = 2
      a.per = true
      a.budget = 60
      a.items = [
        menuItem(dish('bay-nasi')),
        { ...menuItem(dish('bay-satay')), locked: false, suggested: true },
        menuItem(dish('bay-fish')),
      ]
      s.plans = [{ id: 'p', table: a.id, count: 2 }]
      go('T01', { table: a.id })
    })
    await click('更多')
    await click('按人数调整份数')
    await p.fill('#dn-newCount', '4')
    await click('预览份数')
    assert.equal(await run(() => table().count), 2)
    if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '/resize.png' })
    await click('应用到这一桌')
    const snapshot = () =>
      run(() => [table().count, table().budget, s.plans[0].count, ...table().items.map((i) => i.qty)])
    assert.deepEqual(await snapshot(), [4, 120, 4, 1, 2, 1])
    await click('撤销人数调整')
    assert.deepEqual(await snapshot(), [2, 60, 2, 1, 1, 1])
    await click('给店员看')
    await click('标记已告知')
    await click('只看待沟通')
    assert(!/Nasi Lemak/.test(await text()))
    await click('显示全部')
    await run(() => {
      table().items[0].qty = 3
      render()
    })
    await click('只看待沟通')
    assert.match(await text(), /\+2 × Nasi/)
    await click('标记已告知')
    await run(() => {
      table().items.shift()
      render()
    })
    assert.match(await text(), /confirm removal · Nasi/)
    if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '/staff.png' })
    await p.getByRole('button', { name: '标记已告知' }).last().click()
    assert(!/Nasi Lemak/.test(await text()))
    await run(() => {
      go('T06', { table: s.active })
    })
    await click('保存当前搭配')
    await click('换人数再用')
    await p.fill('#dn-newCount', '6')
    await click('预览份数')
    await click('按预览新建一桌')
    assert.deepEqual(
      await run(() => [table().count, table().items[0].qty, s.templates[0].count, s.tables[1].count]),
      [6, 3, 2, 2],
    )
    for (let lang of ['en', 'zh']) {
      await p.setViewportSize({ width: 320, height: 710 })
      assert.deepEqual(
        await p.evaluate((lang) => {
          s.lang = lang
          let bad = []
          for (const [id, p] of [
            ['T01', { resize: true, table: s.active }],
            ['T05', { table: s.active }],
            ['T06', { template: s.templates[0].id, resize: true }],
          ]) {
            go(id, p)
            if (document.documentElement.scrollWidth > innerWidth) bad.push(id)
          }
          return bad
        }, lang),
        [],
      )
    }
    assert.deepEqual(errors, [])
    console.log('PASS resize preview, lock, budget, plan, undo, staff marks/add/remove, template, widths')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
