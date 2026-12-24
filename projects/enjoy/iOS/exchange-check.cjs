// WebKit integration in an isolated library. Only the native rate transport is simulated.
const { webkit } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const seed = require('./exchange-fixture.cjs')

;(async () => {
  const browser = await webkit.launch({ executablePath:process.env.WEBKIT_BIN })
  const errors = []
  try {
    const p = await browser.newPage({locale:'zh-CN',hasTouch:true,reducedMotion:'reduce',
      viewport:{width:390,height:844}})
    p.on('pageerror', e => errors.push(String(e)))
    p.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
    p.setDefaultTimeout(4000)
    const run = (fn,value) => p.evaluate(fn,value)
    const tap = name => p.getByRole('button',{name,exact:true}).first().tap()
    const shot = async name => {
      assert(await run(() => document.documentElement.scrollWidth <= innerWidth))
      if (process.argv[3]) await p.screenshot({path:process.argv[3]+'/'+name+'.png'})
    }
    await p.addInitScript(seed)
    await p.addInitScript(() => {
      window.enjoyCurrency = 'CNY'
      window.enjoyFX = true
      window.calls = []
      window.webkit = {messageHandlers:{enjoyMedia:{postMessage:async msg => {
        if (msg.action !== 'exchangeRates') return false
        calls.push(msg)
        return new Promise(resolve => { window.deliver = resolve })
      }}}}
    })
    await p.goto(pathToFileURL(process.argv[2]+'/V2/index.html').href)
    await require('./sample-catalog.cjs')(p, 'H03')
    await p.locator('.nearby-feed .venue').first().waitFor()
    const update = async (cny, bad = '') => run(async ([cny,bad]) => {
      const pending = enjoyRates.refresh(true)
      const {quotes} = JSON.parse(localStorage.getItem('enjoy.fx.v1'))
      quotes.find(x => x.quote === 'CNY').rate = cny
      if (bad === 'expired') quotes[0].date = '2000-01-01'
      if (bad === 'duplicate') quotes[2] = quotes[0]
      if (bad === 'missing') quotes.pop()
      if (bad === 'future') quotes[0].date = '2099-01-01'
      if (bad === 'base') quotes[0].base = 'USD'
      deliver(quotes)
      await pending
    },[cny,bad])
    assert.equal(await run(() => calls.length),0)
    assert.equal(await run(() => enjoyRates.get('SGD','SGD')),null)
    assert.equal(await run(() => enjoyRates.get('GBP','ABC')),null)
    assert.equal(await run(() => enjoyRates.get('USD','CNY').rate),5.2 / .74)
    assert.equal(await run(() => money(12.86,'KRW')),'KRW 13')
    assert.equal(await run(() => money(123.45,'JPY')),'JPY 123')
    await tap('南岸小馆')
    await tap('加入或选择规格 椰浆鸡饭')
    await tap('加入或选择规格 椰浆鸡饭')
    await tap('加入或选择规格 海鲜叻沙')
    await tap('主食')
    const cart = p.locator('.table-receipt')
    assert.match(await cart.innerText(),/CNY 197.60/)
    await cart.tap()
    await run(() => { enjoyRates.refresh(true); enjoyRates.refresh(true) })
    assert.deepEqual(await run(() => calls),[{action:'exchangeRates'}])
    await update(5.149)
    assert.match(await p.innerText('#picker .cart-copy'),/CNY 195.66/)
    assert.match(await p.innerText('#picker .cart-line:first-child'),/CNY 123.58/)
    assert.equal(await p.innerText('#picker .cart-total strong'),'$38.00')
    await p.locator('.cart-collapse').tap()
    assert.match(await p.innerText('[data-motion-key=dish-bay-nasi]'),/CNY 61.79/)
    await shot('menu')
    await tap('加入或选择规格 海南鸡饭')
    await p.locator('#options input[type=checkbox]').first().check()
    await p.locator('#options input[name=note]').fill('酱汁单放')
    await update(5)
    assert.equal(await p.inputValue('#options input[name=note]'),'酱汁单放')
    assert.equal(await p.innerText('#options .option-amount .m-fx'),'≈ CNY 40.00')
    await shot('options')
    await tap('关闭规格')
    await cart.tap()
    await p.locator('#picker .cart-review').tap()
    await p.locator('.d-total').tap()
    const overview = () => p.innerText('.cost-overview')
    assert.match(await overview(),/CNY 190.00/)
    const charges = async () => {
      if (!await p.locator('#dn-rate').isVisible()) await p.locator('.charge-options summary').tap()
    }
    await charges()
    await p.fill('#dn-tax','10')
    await update(5.1)
    assert.equal(await p.inputValue('#dn-tax'),'10')
    await tap('重新计算')
    assert(!await run(() => table().rateManual))
    assert.match(await overview(),/CNY 213.18/)
    await charges()
    await p.fill('#dn-rate','0')
    await tap('重新计算')
    assert.match(await p.innerText('.amount-error'),/汇率须大于/)
    await p.fill('#dn-rate','6')
    await tap('重新计算')
    await update(5.2)
    assert.match(await overview(),/CNY 250.80/)
    assert.match(await overview(),/手填汇率/)
    assert.equal(await run(() => enjoyRates.publicRates('SGD').rates.CNY),5.2)
    await charges()
    await tap('恢复自动汇率')
    await tap('重新计算')
    assert.match(await overview(),/CNY 217.36/)
    assert(!await run(() => table().rateManual))
    for (const bad of ['duplicate','missing','expired','base','future','zero','negative']) {
      await update(bad === 'negative' ? -1 : bad === 'zero' ? 0 : 7,bad)
      assert.match(await overview(),/CNY 217.36/)
      assert.match(await overview(),/缓存/)
    }
    await run(() => go('T02',{table:table().id}))
    assert.equal(await p.isVisible('#dn-budgetCurrency'), false)
    await p.fill('#dn-budget','260')
    assert.equal(await p.isVisible('#dn-budgetCurrency'), true)
    await p.selectOption('#dn-budgetCurrency','CNY')
    await update(5)
    assert.equal(await p.inputValue('#dn-budget'),'260')
    assert.equal(await p.inputValue('#dn-budgetCurrency'),'CNY')
    assert.match(await p.innerText('#party-summary'),/52.00/)
    await run(() => { s.currency='JPY'; render() })
    assert.equal(await p.inputValue('#dn-budgetCurrency'),'CNY')
    await run(() => {
      const now = Date.now()
      Date.now = () => now + 8 * 86400000
      render()
    })
    await tap('预览一套搭配')
    assert.equal(await run(() => current().id),'T02')
    assert.match(await p.innerText('#notice'),/汇率不可用/)
    await run(() => go('T04',{table:table().id}))
    await charges()
    await p.fill('#dn-tax','0')
    await tap('重新计算')
    assert(!await run(() => table().rateManual))
    assert.match(await overview(),/汇率不可用/)
    assert.doesNotMatch(await overview(),/≈ JPY/)
    assert.equal(await run(() => table().items[0].price),12)
    await run(() => go('M04'))
    await p.setViewportSize({width:320,height:568})
    assert.equal(await p.locator('.jr select').last().locator('option').count(),10)
    await p.locator('.jr select').last().selectOption('CNY')
    await tap('刷新汇率')
    assert(await p.isDisabled('.rate-settings button'))
    await run(() => {
      const {quotes} = JSON.parse(localStorage.getItem('enjoy.fx.v1'))
      for (const row of quotes) row.date = new Date(Date.now()).toISOString().slice(0,10)
      deliver(quotes)
    })
    await p.waitForFunction(() => !enjoyRates.loading)
    assert.match(await p.innerText('.rate-settings'),/1 SGD ≈ 5 CNY/)
    assert.match(await p.innerText('#notice'),/最新参考汇率/)
    await shot('settings-320')
    // Start without a cache, then recover while the menu is already open.
    const fresh = await browser.newPage({locale:'zh-CN',reducedMotion:'reduce',
      viewport:{width:320,height:568}})
    fresh.setDefaultTimeout(4000)
    fresh.on('pageerror',e=>errors.push(String(e)))
    const quotes = await run(() => JSON.parse(localStorage.getItem('enjoy.fx.v1')).quotes)
    await fresh.addInitScript(rows => {
      window.enjoyCurrency = 'CNY'
      window.enjoyFX = true
      window.tries = 0
      window.webkit = {messageHandlers:{enjoyMedia:{postMessage:async msg => {
        if (msg.action !== 'exchangeRates') return false
        if (++tries === 1) throw Error('offline')
        return rows.map(row => ({...row,date:new Date().toISOString().slice(0,10)}))
      }}}}
    },quotes)
    await fresh.goto(p.url())
    await fresh.evaluate(()=>go('D01',{store:'bay'}))
    const nasi = fresh.locator('[data-motion-key=dish-bay-nasi]')
    assert.doesNotMatch(await nasi.innerText(),/CNY/)
    await fresh.evaluate(() => window.dispatchEvent(new Event('online')))
    await nasi.locator('.m-fx').waitFor()
    assert.match(await nasi.innerText(),/CNY 60.00/)
    await fresh.evaluate(() => {
      const now = Date.now()
      Date.now = () => now + 3601000
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await fresh.waitForFunction(() => tries === 3 && !enjoyRates.loading)
    assert(await fresh.evaluate(() => !!localStorage.getItem('enjoy.fx.v1')))
    // The next page has a real clock again. Simulate a quote last fetched two hours ago.
    await fresh.evaluate(() => {
      const data = JSON.parse(localStorage.getItem('enjoy.fx.v1'))
      data.fetchedAt = new Date().getTime() - 2 * 3600000
      for (const row of data.quotes) row.date = new Date().toISOString().slice(0,10)
      localStorage.setItem('enjoy.fx.v1', JSON.stringify(data))
    })
    await fresh.reload()
    await fresh.waitForFunction(() => !enjoyRates.loading)
    assert.equal(await fresh.evaluate(() => tries),1)
    await fresh.locator('.tonight-top button').first().click()
    assert.match(await fresh.innerText('main'),/缓存汇率/)
    assert.deepEqual(errors,[])
    console.log('PASS automatic FX, cache validation, live options/cart, tax, overrides, draft budget and recovery')
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode=1 })
