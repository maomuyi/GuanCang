// Run against a local V2 bundle. Demo data, quotes and browser storage are isolated.
const { webkit } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const page = await browser.newPage({
      locale: 'zh-CN', viewport: {width:390,height:844}, hasTouch:true, reducedMotion:'reduce',
    })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(4000)
    await page.addInitScript(require('./exchange-fixture.cjs'))
    await page.addInitScript(() => {
      window.enjoyRehearsal = true
      window.enjoyCurrency = 'CNY'
    })
    const run = fn => page.evaluate(fn)
    const tap = name => page.getByRole('button',{name,exact:true}).first().tap()
    const shot = async name => {
      assert(await run(() => document.documentElement.scrollWidth <= innerWidth), name)
      if (process.argv[3]) await page.screenshot({path:path.join(process.argv[3],name+'.png')})
    }
    await page.goto(pathToFileURL(path.join(process.argv[2],'V2/index.html')).href)
    await tap('食旅星图')
    await run(() => {
      const a = newTable('bay')
      a.items = [menuItem(dish('bay-nasi'))]
      save()
    })
    await tap('记一顿')
    const choosePlace = async label => {
      await page.locator('.meal-place .choose-venue').tap()
      if (label==='南岸小馆') await page.locator('.picker-query input').fill(label)
      await page.locator('.venue-picker').getByRole('button',{name:label,exact:true}).first().tap()
    }
    const manual = page.locator('.meal-place input')
    const unit = page.getByLabel('实付币种')
    assert.equal(await manual.count(), 0)
    assert(await run(() => document.querySelector('.payment-row').getBoundingClientRect().bottom <
      document.querySelector('.sticky').getBoundingClientRect().top))
    await shot('meal')
    await tap('从餐桌导入')
    await page.locator('#picker .line').filter({hasText:'椰浆鸡饭'}).first().tap()
    assert.equal(await run(() => current().p.draft.items[0].dish), 'bay-nasi')
    await tap('返回')
    await tap('只记得月份')
    assert.equal(await page.locator('.meal-date input').getAttribute('type'),'month')
    await tap('填写具体日期')
    await tap('手填菜名')
    await page.getByLabel('菜名',{exact:true}).fill('云吞')
    await choosePlace('手填店名')
    await manual.fill('海边食堂')
    await unit.selectOption('HKD')
    await page.fill('#paid-value','58')
    await shot('typed')
    await tap('返回')
    await page.reload()
    await tap('食旅星图')
    await tap('记一顿')
    assert.equal(await manual.inputValue(),'海边食堂')
    assert.equal(await unit.inputValue(),'HKD')
    assert.equal(await page.inputValue('#paid-value'),'58')
    page.once('dialog', dialog => dialog.dismiss())
    await choosePlace('南岸小馆')
    assert.equal(await manual.inputValue(),'海边食堂')
    assert.equal(await run(() => current().p.draft.items[0].name),'云吞')
    page.once('dialog', dialog => dialog.accept())
    await choosePlace('南岸小馆')
    assert.equal(await manual.count(),0)
    assert.equal(await run(() => current().p.draft.items.length),0)
    await choosePlace('不指定')
    assert.equal(await unit.inputValue(),'HKD')
    await tap('确认吃过，保存记录')
    assert.deepEqual(await run(() => [s.meals[0].store,s.meals[0].paid,s.meals[0].paidCurrency]),['','58','HKD'])

    await tap('返回')
    await tap('想吃')
    await tap('筛选想吃的店')
    const more = page.locator('.saved-tools summary')
    const near = page.getByRole('button',{name:'3 公里内'})
    assert(!await near.isVisible())
    await shot('filters')
    await tap('还没去')
    await more.tap()
    await near.tap()
    await tap('还没安排')
    await shot('more')
    await more.tap()
    assert.match(await more.innerText(),/还没安排.*3 km/)
    await tap('保存条件')
    await page.locator('#picker .inline-edit input').fill('附近想吃')
    await page.locator('#picker .inline-edit .primary').tap()
    assert.deepEqual(await run(() => {
      const f = s.smartViews.at(-1).filter
      return [f.visit, f.near, f.plan]
    }),['new', true, 'free'])
    await tap('重置')
    await page.getByLabel('筛选关键词').fill('没去过，人均130人民币')
    await tap('查找')
    assert.match(await page.innerText('.savedRules'),/还没去.*≤ \$25/)
    await tap('我的')
    await tap('设置与隐私')
    await page.getByText('关于 ENJOY',{exact:true}).tap()
    await tap('版本与更新')
    await shot('updates')
    const latest = await page.locator('.release-notes').first().innerText()
    assert(await page.locator('.release-notes li').first().isVisible())
    const versions = await page.locator('.release-notes b').allTextContents()
    assert.equal(versions.length,new Set(versions).size)
    assert.equal(await page.locator('.release-history').count(), Number(versions.length > 1))
    await tap('返回')
    assert.equal(await run(() => current().id),'M08')
    await run(() => go('M15'))
    assert.equal(await page.locator('.release-notes').first().innerText(),latest)
    await page.setViewportSize({width:320,height:568})
    for (const lang of ['zh','en']) {
      await page.evaluate(lang => {
        s.lang = lang
        document.documentElement.style.fontSize='20px'
        root('S02')
      },lang)
      await shot(lang+'-meal')
      await choosePlace(lang==='zh'?'手填店名':'Enter a name')
      await shot(lang+'-manual')
      await run(() => root('S01',{shelf:'want', saved:{expanded:true}}))
      await shot(lang+'-filters')
      await more.tap()
      await shot(lang+'-more')
      await run(() => root('M11'))
      await shot(lang+'-updates')
    }
    assert.deepEqual(errors,[])
    console.log('PASS table import, draft recovery, place changes, payment, filters, version notes and bilingual 320px layout')
  } finally {
    await browser.close()
  }
})().catch(e=>{console.error(e); process.exitCode=1})
