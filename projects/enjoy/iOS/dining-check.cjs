const { webkit } = require('playwright'),
  assert = require('node:assert/strict')
const seedExchangeRates = require('./exchange-fixture.cjs')

// Mock only the native invitation transport. The host handles the real guest join.
async function checkInvite(p, press, {remove = false, stop = false} = {}) {
  const host = await p.evaluate(() => {
    window.webkit ??= {}
    const handlers = window.webkit.messageHandlers ??= {}
    const original = handlers.enjoyMedia
    const bridge = handlers.enjoyMedia ??= {}
    const post = bridge.postMessage
    bridge.postMessage = async body => {
      if (body.action === 'roomRelayInfo') return ''
      if (body.action === 'roomStart') {
        window.testKey = body.key
        return {
          url: 'http://127.0.0.1:8414/#key=' + body.key,
          qr: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        }
      }
      if (body.action === 'roomStop') return true
      return post?.call(bridge, body)
    }
    window.restoreRoomBridge = () => {
      if (original) bridge.postMessage = post
      else delete handlers.enjoyMedia
      delete window.testKey
      delete window.restoreRoomBridge
    }
    return [table().id, table().actor, table().guestView]
  })
  try {
    await press('一起点菜')
    await press('生成邀请')
    await p.locator('.party-qr img').waitFor()
    await p.evaluate(() => window.tableParty.receive({
      op: 'join', key: window.testKey, nick: '小林', token: 'a'.repeat(32),
    }))
    assert.deepEqual(await p.evaluate(() => [table().id, table().actor, table().guestView]), host)
    await press('成员和操作记录')
    assert.equal(await p.evaluate(() => current().id), 'C02')
    assert.match(await p.innerText('main'), /小林/)
    assert(await p.getByRole('button', { name: '移除', exact: true }).first().isEnabled())
    if (remove) {
      await press('移除')
      assert.equal(await p.locator('.party-person').filter({ hasText: '小林' }).count(), 0)
      assert.equal(await p.evaluate(() => tableParty.receive({
        op: 'view', key: window.testKey, token: 'a'.repeat(32),
      }).code), 'removed')
    }
    await press('返回')
    await press(stop ? '结束一起点菜' : '回到这一桌')
    await p.waitForFunction(() => current().id === 'T01')
  } finally {
    await p.evaluate(() => window.restoreRoomBridge())
  }
}
exports.checkInvite = checkInvite

if (require.main === module) (async () => {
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
    await p.addInitScript(seedExchangeRates)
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
    assert.equal(await p.isVisible('#dn-budgetCurrency'), false)
    await p.fill('#dn-budget', '260')
    assert.equal(await p.isVisible('#dn-budgetCurrency'), true)
    await p.selectOption('#dn-budgetCurrency', 'CNY')
    await click('预览一套搭配')
    assert.equal(await run(() => table().budget), 0)
    assert.match(await body(), /小笼包/)
    await click('用这套搭配')
    assert.equal(await run(() => table().budget), 50)
    assert.equal(await run(() => table().items[0].dish), 'bay-nasi')
    await p.getByRole('button', { name: /费用与营养明细/ }).click()
    assert.equal(await p.locator('#dn-portion0').isVisible(), false)
    const scope = (name) => p.locator('.portion-options').getByRole('button', { name, exact: true })
    const energy = async () => (await p.innerText('.intake-result .energy-value')).replace(/\s+/g, '')
    assert.match(await body(), /CNY/)
    // Nasi Lemak has no measured serving. Only the six-piece dumpling portion counts.
    assert.equal(await scope('整桌').getAttribute('aria-pressed'), 'true')
    assert.equal(await scope('我的摄入').getAttribute('aria-pressed'), 'false')
    assert.equal(await energy(), '290kcal')
    assert.match(await p.innerText('.intake-result'), /热量未计入 · 椰浆鸡饭/)
    await scope('我的摄入').click()
    assert.equal(await scope('整桌').getAttribute('aria-pressed'), 'false')
    assert.equal(await scope('我的摄入').getAttribute('aria-pressed'), 'true')
    await p.locator('#dn-portion0').waitFor({ state: 'visible' })
    assert.equal(await energy(), '—kcal')
    await p.fill('#dn-portion0', '0.5')
    await click('更新个人估算')
    assert.equal(await energy(), '—kcal')
    await p.fill('#dn-portion1', '0.5')
    await click('更新个人估算')
    assert.equal(await energy(), '145kcal')
    await scope('整桌').click()
    assert.equal(await energy(), '290kcal')
    assert(await p.locator('#dn-portion0').isHidden())
    await scope('我的摄入').click()
    assert.equal(await energy(), '145kcal')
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
    await checkInvite(p, click, {stop:true})
    const v = await run(() => [
      diningEstimate([{ price: 40, qty: 1 }], 2, { service: 10, tax: 5 }).total,
      diningEstimate([{ price: 40, qty: 1 }], 2, { service: 10, tax: 5, excludeServiceTax: true }).total,
      diningEstimate([{ price: 40, qty: 1 }], 2, { service: 10, tax: 5, included: true }).total,
      diningEstimate([{ price: null, qty: 1 }], 2).uncertain,
    ])
    assert.deepEqual(v, [4620, 4600, 4400, true])
    const previous = await run(() => s.active)
    await run(() => {
      const a = newTable('bay')
      a.items = ['bay-nasi', 'bay-satay'].map(id => menuItem(dish(id)))
      go('T04', {table:a.id})
    })
    assert.equal(await energy(), '330kcal')
    assert.match(await p.textContent('.coverage-ring'), /1\/2/)
    assert.deepEqual(await p.locator('.macro-row strong').allTextContents(), ['27 g', '19 g', '12 g'])
    await p.locator('.bill-details summary').click()
    await p.locator('.bill-details[open] .cost-items').waitFor({state:'visible'})
    assert.match(await p.innerText('.cost-items'), /椰浆鸡饭.*12\.00.*鸡肉沙爹.*10\.00/s)
    await p.locator('.bill-details summary').click()
    await scope('我的摄入').click()
    const half = p.getByRole('button', {name:'增加半份 鸡肉沙爹'})
    const position = await half.boundingBox()
    await half.click()
    assert.equal(await energy(), '165kcal')
    assert(Math.abs((await half.boundingBox()).y - position.y) <= 2)
    assert.deepEqual(await p.locator('.macro-row strong').allTextContents(), ['13.5 g', '9.5 g', '6 g'])
    await p.locator('.charge-options summary').click()
    await p.fill('#dn-service','10')
    await click('重新计算')
    assert.equal(await p.inputValue('#dn-portion1'), '0.5')
    assert.equal(await energy(), '165kcal')
    // Two price snapshots of one dish must keep separate intake values.
    await run(() => {
      const a = table()
      a.items = [menuItem(dish('bay-satay')), {...menuItem(dish('bay-satay')), price:12}]
      go('T04', {table:a.id, personal:true})
    })
    await p.fill('#dn-portion0','0.25')
    await p.fill('#dn-portion1','0.5')
    await click('更新个人估算')
    await run(() => render(0))
    assert.equal(await energy(), '247.5kcal')
    assert.deepEqual(await run(() => table().items.map(i => portionFor(table(),i))), [0.25, 0.5])
    await run(() => {table().guestView=true; render(0)})
    assert.equal(await energy(), '—kcal')
    assert.equal(await p.locator('#dn-service').count(), 0)
    await run(() => {table().guestView=false; table().items=[menuItem(dish('bay-fish'))]; render(0)})
    assert.doesNotMatch(await p.innerText('.cost-overview'), /CNY 0|人均/)
    await p.evaluate(id => {s.active=id}, previous)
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
      'PASS: taste, locked pick, budget conversion, calories, staff language/allergy phrase, guest invitation, fee bases, 36 layouts',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
