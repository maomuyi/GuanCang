// Direct use and editable preview must apply the same meal. Local sample menu and rates only.
const { webkit } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const seed = require('./exchange-fixture.cjs')

;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const errors = []
    const url = pathToFileURL(process.argv[2] + '/V2/index.html').href
    const fresh = async (width = 390, height = 844) => {
      const page = await browser.newPage({ viewport:{width,height}, locale:'zh-CN', hasTouch:true, reducedMotion:'reduce' })
      page.setDefaultTimeout(4500)
      page.on('pageerror', err => errors.push(err.message))
      await page.addInitScript(seed)
      await page.addInitScript(() => { window.enjoyRehearsal = true; window.enjoyCurrency = 'CNY' })
      await page.goto(url)
      await require('./sample-catalog.cjs')(page)
      return page
    }
    let p = await fresh()
    const tap = name => p.getByRole('button', { name, exact:true }).first().tap()
    const ask = async text => {
      await p.fill('#dn-question', text)
      await p.press('#dn-question', 'Enter')
    }
    const shot = async name => {
      if (process.argv[3]) await p.screenshot({ path:process.argv[3] + '/' + name + '.png' })
    }
    const state = () => p.evaluate(() => {
      const a = table()
      return [a.count, a.budget, a.budgetCurrency, a.items.map(i => [i.dish, i.qty, i.price]), bill(a)]
    })
    const route = () => p.evaluate(() => [assistant.open, historyV2.map(x => x.id), s.tables.length])
    const prompt = '两人总预算260人民币，帮我点菜'
    const recommend = async (text = prompt) => {
      await tap('AI 帮我点')
      await ask(text)
      await p.locator('.ai-meal-actions').waitFor()
    }
    await p.evaluate(() => go('D01', {store:'bay'}))
    await recommend()
    await shot('assistant-offer')
    assert.deepEqual(await route(), [true,['H01','D01'],0])
    await tap('关闭助手')
    assert.deepEqual(await route(), [false,['H01','D01'],0])

    await recommend()
    const oldButton = await p.locator('.ai-meal-actions button').first().elementHandle()
    await tap('用这套搭配')
    await oldButton.evaluate(button => button.click())
    assert.deepEqual(await route(), [false,['H01','D01','T01'],1])
    const applied = await state()
    assert.deepEqual(applied.slice(0,3), [2,50,'CNY'])
    assert(applied[3].length && applied[4] <= 50)
    assert.equal(await p.evaluate(() => table().undo.length),1)
    await shot('assistant-applied')

    await recommend('三人，人均 30 新币，帮我点菜')
    await tap('用这套搭配')
    assert.deepEqual(await route(), [false,['H01','D01','T01'],1])
    assert.deepEqual((await state()).slice(0,2), [3,90])
    await tap('撤销搭配')
    assert.deepEqual(await state(), applied)

    await tap('调整')
    await p.fill('#dn-unit','13.25')
    await p.check('#dn-keep')
    await tap('保存修改')
    await recommend()
    await tap('用这套搭配')
    assert.deepEqual(await route(), [false,['H01','D01','T01'],1])
    assert.equal((await state())[3][0][2],13.25)

    // An incoming edit invalidates the old answer. A follow-up must retain the new pick.
    await recommend()
    await p.evaluate(() => table().items.push({...menuItem(dish('bay-tea')), locked:true, pickedBy:'小林'}))
    const changed = await state()
    await tap('用这套搭配')
    assert.match(await p.innerText('.ai-hint'), /失效/)
    assert.deepEqual(await state(), changed)
    await ask('再加一道')
    await tap('用这套搭配')
    assert(await p.evaluate(() => table().items.some(i => i.dish === 'bay-tea' && i.pickedBy === '小林')))
    await tap('返回')
    assert.deepEqual(await route(), [false,['H01','D01'],1])
    await p.close()

    p = await fresh()
    await p.evaluate(() => go('D01', {store:'bay'}))
    await recommend()
    await tap('预览搭配')
    assert.deepEqual(await route(), [false,['H01','D01','T03'],1])
    assert.equal(await p.evaluate(() => table().items.length),0)
    await tap('用这套搭配')
    assert.deepEqual(await state(),applied)
    await recommend()
    await tap('预览搭配')
    await tap('增加一份')
    assert.deepEqual(await state(),applied)
    await tap('用这套搭配')
    assert.equal((await state())[3][0][1],applied[3][0][1]+1)
    await tap('撤销搭配')
    assert.deepEqual(await state(),applied)

    for (const update of [
      () => { dish(table().items[0].dish).soldOut = true },
      () => { table().owner = false },
      () => { s.formDrafts.push({id:'dining:' + JSON.stringify([table().id,false,'']), value:{budget:'80'}}) },
      () => { s.profile.avoid = '花生' },
      () => { table().status = 'ended' },
    ]) {
      await recommend()
      await p.evaluate(update)
      const before = await p.evaluate(() => JSON.stringify(s))
      await tap('用这套搭配')
      assert.match(await p.innerText('.ai-hint'),/失效/)
      assert.equal(await p.evaluate(() => JSON.stringify(s)),before)
      await tap('关闭助手')
      await p.reload()
      await p.evaluate(() => root('T01',{table:s.tables[0].id}))
    }
    await tap('AI 帮我点')
    await ask('两人，有人花生过敏，帮我点菜')
    await p.getByText(/有饮食限制/).first().waitFor()
    assert.equal(await p.locator('.ai-meal-actions').count(),0)
    await p.close()

    p = await fresh(320,568)
    await tap('餐饮顾问')
    await ask('南岸小馆滨海湾，' + prompt)
    await p.locator('.ai-meal-actions').waitFor()
    assert(await p.evaluate(() => [...assistant.querySelectorAll('.ai-stage,.ai-log,.ai-meal-actions')]
      .every(el => el.scrollWidth <= el.clientWidth)))
    await shot('assistant-compact')
    await tap('用这套搭配')
    assert.deepEqual(await route(), [false,['H01','T01'],1])
    assert.deepEqual(await state(),applied)
    // The menu opened from a table must resume it, without another table entry or a leftover dialog.
    await tap('继续选菜')
    await recommend()
    await tap('用这套搭配')
    assert.deepEqual(await route(), [false,['H01','T01'],1])
    assert.deepEqual(await state(),applied)
    assert.deepEqual(errors,[])
    console.log('PASS direct suggestion, preview parity, edits, cancellation, undo, stale picks, restrictions and compact mode')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
