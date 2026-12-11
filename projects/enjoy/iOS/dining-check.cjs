const { webkit } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }),
      err = []
    p.setDefaultTimeout(1800)
    p.on('pageerror', (e) => {
      err.push(e.message)
      console.log(e.message)
    })
    p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'guest' : undefined))
    await p.goto('file://' + process.argv[2] + '/V2/index.html')
    const click = (label) => p.getByRole('button', { name: label, exact: true }).first().click()
    const body = () => p.locator('main').innerText()
    const run = (fn) => p.evaluate(fn)
    await run(() => {
      s.lang = 'zh'
      s.profile = { taste: '小笼包', goal: '秘密目标', avoid: '' }
      s.people = [{ name: '隐私', id: 'p', avoid: '花生' }]
      s.currency = 'CNY'
      let a = newTable('bay')
      a.items = [menuItem(dish('bay-nasi'))]
      go('T02', { table: a.id })
    })
    await p.selectOption('#dn-budgetCurrency', 'CNY')
    await p.fill('#dn-budget', '260')
    await click('预览一套搭配')
    assert.equal(await run(() => table().budget), 0)
    assert.match(await body(), /小笼包/)
    await click('用这套搭配')
    assert.equal(await run(() => table().budget), 50)
    assert.equal(await run(() => table().items[0].dish), 'bay-nasi')
    await p.getByRole('button', { name: /费用与营养明细/ }).click()
    assert.equal(await p.locator('#dn-portion0').isVisible(), false)
    await p.getByText('营养与个人摄入', { exact: true }).click()
    await p.locator('#dn-portion0').waitFor({ state: 'visible' })
    assert.match(await body(), /CNY/)
    assert.match(await body(), /— kcal/)
    await p.fill('#dn-portion0', '0.5')
    await click('更新个人估算')
    assert.match(await body(), /310.0 kcal/)
    await click('返回')
    await click('给店员看')
    await click('中文')
    assert.match(await body(), /椰浆鸡饭/)
    await click('沟通')
    await p.fill('#dn-phrase', '我对虾过敏')
    await click('查看双语表达')
    await click('加入店员展示')
    assert.match(await body(), /allergic to shrimp/)
    await run(() => {
      table().party = ['p']
      go('T01', { table: s.active })
    })
    assert.match(await body(), /可能冲突/)
    await click('更多')
    await click('一起点菜')
    await p.fill('#dn-member', '小林')
    await click('添加同行人')
    assert.equal(await run(() => table().actor), '小林')
    assert.equal(await run(() => table().guestView), false)
    await click('成员与记录')
    assert.match(await body(), /小林/)
    const v = await run(() => [
      diningEstimate([{ price: 40, qty: 1 }], 2, { service: 10, tax: 5 }).total,
      diningEstimate([{ price: 40, qty: 1 }], 2, { service: 10, tax: 5, excludeServiceTax: true }).total,
      diningEstimate([{ price: 40, qty: 1 }], 2, { service: 10, tax: 5, included: true }).total,
      diningEstimate([{ price: null, qty: 1 }], 2).uncertain,
    ])
    assert.deepEqual(v, [4620, 4600, 4400, true])
    for (const width of [320, 430]) {
      await p.setViewportSize({ width, height: 780 })
      const bad = await run(() => {
        const r = []
        for (const lang of ['zh', 'en'])
          for (const id of 'T01 T02 T03 T04 T05 T06 C01 C02 X05'.split(' ')) {
            s.lang = lang
            root(id, { table: s.active })
            if (document.documentElement.scrollWidth > innerWidth + 1) r.push(id)
          }
        return r
      })
      assert.deepEqual(bad, [])
    }
    assert.deepEqual(err, [])
    console.log(
      'PASS: taste, locked pick, budget conversion, calories, staff language/allergy phrase, local companion, fee bases, 36 layouts',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
