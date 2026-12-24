// Isolated WebKit. Only Vision replies and the on-device rate cache are fixtures.
const { webkit } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const media = require('./media-fixture.cjs')
const seedRates = require('./exchange-fixture.cjs')
const [app, out] = process.argv.slice(2)
const url = pathToFileURL(path.join(app,'V2/index.html')).href
const tap = (page,name) => page.getByRole('button',{ name, exact:true }).first().tap()
const badge = '.scan-summary .scan-currency'
const currency = '.review-currency select'
const shot = async (page,name) => {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1),name)
  if (out) await page.screenshot({ path:path.join(out,name+'.png') })
}
const firstCurrency = page => page.evaluate(() => s.extraStores[0]?.currency)
const prices = page => page.evaluate(() => s.extraDishes.map(d => d.price))
async function scan(page, pages, late = false) {
  await tap(page,'拍菜单')
  await media.upload(page,pages.length)
  await page.evaluate(({pages,late}) => {
    window.visionQueue = pages.map(rows => rows.map(text => ({text,confidence:.99})))
    if (late) {
      const last = visionQueue.pop()
      visionQueue.push(new Promise(resolve => { window.releasePage = () => resolve(last) }))
    }
  },{pages,late})
  await tap(page,'识别菜单')
}
;(async () => {
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const errors = []
  async function open({withRates = true, preferred = 'CNY', width = 390} = {}) {
    const page = await browser.newPage({locale:'zh-CN',hasTouch:true,reducedMotion:'reduce',
      viewport:{width,height:width === 320 ? 568 : 844}})
    page.setDefaultTimeout(6000)
    page.on('pageerror',e => errors.push(e.message))
    page.on('request',req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
    await media.bridge(page)
    if (withRates) await page.addInitScript(seedRates)
    await page.addInitScript(code => { window.enjoyCurrency = code },preferred)
    await page.goto(url)
    return page
  }
  try {
    // An actual preference change must affect only the reference currency.
    const p = await open({preferred:'SGD'})
    assert.deepEqual(await p.evaluate(()=>{
      const shot={}
      scanMoney.read(shot,['DINNER / SGD','Rice S$8.00','Dinner Set','Soup / SGD'].map(text=>({text,confidence:1})))
      return [shot.printed,shot.rows.map(d=>[d.en,d.price,d.uncertain])]
    }),[['SGD'],[['Rice',8,false],['Dinner Set',null,true],['Soup / SGD',null,true]]])
    await tap(p,'我的')
    await p.getByText('设置与隐私',{exact:true}).tap()
    await p.getByLabel('常用货币').selectOption('CNY')
    await tap(p,'回首页')
    await scan(p,[['Nasi Lemak HK$40'],['Jasmine Tea 20 HKD']])
    await p.locator(badge).waitFor()
    await p.locator('.scan-pending').waitFor({state:'detached'})
    assert.match(await p.innerText(badge),/HKD/)
    assert.equal(await firstCurrency(p),'HKD')
    assert.deepEqual(await prices(p),[40,20])
    const rows = p.locator('.m-sheet-row')
    assert.match(await rows.first().innerText(),/CNY 36\.24/)
    assert.match(await rows.last().innerText(),/CNY 18\.12/)
    await shot(p,'01-hkd')
    await p.locator(badge).tap()
    await p.selectOption(currency,'USD')
    assert.equal(await p.inputValue('#scan-0-price'),'40')
    assert.match(await p.innerText('#scan-0-fx'),/CNY 281\.08/)
    await p.fill('#scan-0-price','37')
    assert.match(await p.innerText('#scan-0-fx'),/CNY 260\.00/)
    await p.locator('#scan-0-price').blur()
    await tap(p,'返回')
    assert.equal(await firstCurrency(p),'HKD')
    await p.locator(badge).tap()
    assert.equal(await p.inputValue(currency),'USD')
    assert.equal(await p.inputValue('#scan-0-price'),'37')
    // A change of currency applies to the whole scan without repricing its items.
    for (const i of [1,2]) {
      await p.getByRole('tab',{name:'第 '+i+' 页',exact:true}).tap()
      assert.equal(await p.inputValue(currency),'USD')
      assert.equal(await p.inputValue('#scan-0-price'),i === 1 ? '37' : '20')
      if (await p.locator('#scan-0-verified').count()) await p.check('#scan-0-verified')
    }
    await tap(p,'使用已核对菜单')
    await p.locator(badge).waitFor()
    assert.match(await rows.first().innerText(),/USD 37\.00[\s\S]*CNY 260\.00/)
    await shot(p,'02-usd')
    await p.locator('.m-add').first().tap()
    await p.locator(badge).tap()
    await p.selectOption(currency,'HKD')
    await tap(p,'另存为新菜单')
    await p.locator(badge).waitFor()
    assert.deepEqual(await p.evaluate(()=>[store(current().p.store).currency,store(table().store).currency,
      table().items[0].price,s.extraStores.length]),['HKD','USD',37,2])
    await p.reload()
    assert.equal(await firstCurrency(p),'USD')
    assert.deepEqual(await prices(p),[37,20,37,20])
    assert.equal(await p.evaluate(() => s.currency),'CNY')
    assert.equal(await p.evaluate(() => s.captureDrafts.length),0)
    await p.close()

    // A lone yen/yuan sign cannot be resolved from the user's preferred currency.
    const y = await open({width:320})
    await scan(y,[['Tofu ¥800']])
    await y.locator(currency).waitFor()
    assert.equal(await y.inputValue('#scan-0-price'),'')
    await y.selectOption(currency,'JPY')
    assert.equal(await y.inputValue('#scan-0-price'),'800')
    assert.match(await y.innerText('#scan-0-fx'),/CNY 37\.77/)
    await y.check('#scan-0-verified')
    await tap(y,'使用已核对菜单')
    await y.locator(badge).waitFor()
    assert.equal(await firstCurrency(y),'JPY')
    assert.deepEqual(await prices(y),[800])
    await shot(y,'03-jpy-narrow')
    await y.close()

    const batch = await open()
    await scan(batch,[['Bento ￥1,200','Soup ¥500']])
    await batch.selectOption(currency,'JPY')
    await tap(batch,'按 JPY 确认这 2 个价格')
    await tap(batch,'使用已核对菜单')
    await batch.locator(badge).waitFor()
    assert.deepEqual(await prices(batch),[1200,500])
    // Local OCR, typed rows and the cloud adapter share one printed-unit vocabulary.
    const cases = [
      ['SGD','Tea S$ 4.50',4.5],['USD','Tea US$14',14],['CNY','米饭 18人民币',18],
      ['HKD','Tea 20 HKD',20],['EUR','Tea € 12,50',12.5],['GBP','Tea 3.20 GBP',3.2],
      ['MYR','Tea RM 9.50',9.5],['THB','Tea ฿150',150],['JPY','牛丼 1,200円',1200],
      ['KRW','Rice ₩12,000',12000],['JPY','うどん ¥800',800],
      ['CNY','面条 ¥18元',18],
    ]
    assert.deepEqual(await batch.evaluate(cases => cases.map(([,text]) => {
      const shot = {}, draft = {shots:[shot]}
      scanMoney.read(shot,[{text,confidence:.99}])
      scanMoney.resolve(draft,shot)
      return [draft.currency,shot.rows[0].price]
    }),cases), cases.map(([code,,value])=>[code,value]))
    assert.deepEqual(await batch.evaluate(() => {
      const a={},b={},draft={shots:[a]}
      scanMoney.read(a,'Prices in USD\nToast $8')
      scanMoney.resolve(draft,a)
      draft.saved = 'locked'
      draft.shots.push(b)
      scanMoney.read(b,'Rice 12.00\nTea $6\nAll prices in HKD')
      scanMoney.resolve(draft,b)
      return [draft.currency,a.rows[0].price,...b.rows.map(row=>[row.price, row.currencyCheck])]
    }),['USD',8,[null,true],[null,true]])
    await batch.close()

    const header = await open()
    await scan(header,[['All prices in HKD','Dumplings $58.00','Rice 16.00']])
    await header.locator(badge).waitFor()
    assert.equal(await firstCurrency(header),'HKD')
    assert.deepEqual(await prices(header),[58,16])
    await header.locator(badge).tap()
    await header.fill('#scan-0-price','57')
    await header.evaluate(async () => {
      const {quotes}=JSON.parse(localStorage.getItem('enjoy.fx.v1'))
      quotes.find(row=>row.quote==='HKD').rate = 5.2
      window.enjoyFX = true
      window.webkit.messageHandlers.enjoyMedia.postMessage = async () => quotes
      await enjoyRates.refresh(true)
    })
    assert.equal(await header.inputValue('#scan-0-price'),'57')
    assert.match(await header.innerText('#scan-0-fx'),/CNY 57\.00/)
    await header.close()

    for (const withRates of [false,true]) {
      const x = await open({preferred:withRates ? 'USD' : 'CNY',withRates})
      await scan(x,[['Coffee 12 USD']])
      await x.locator(badge).waitFor()
      assert.equal(await firstCurrency(x),'USD')
      assert.deepEqual(await prices(x),[12])
      assert.match(await x.innerText('.m-sheet-row'),/USD 12\.00/)
      assert.doesNotMatch(await x.innerText('.m-sheet-row'),/≈|CNY/)
      await x.close()
    }

    // A conflicting second page must not relabel an already-selected dish.
    const q = await open()
    await scan(q,[['Nasi Lemak US$12'],['Salad EUR 14']],true)
    await q.locator('.scan-pending').waitFor()
    await q.locator('.m-add').first().tap()
    await q.evaluate(() => releasePage())
    await q.locator('.scan-pending').waitFor({state:'detached'})
    assert.equal(await firstCurrency(q),'USD')
    assert.deepEqual(await prices(q),[12])
    assert.deepEqual(await q.evaluate(() => [table().items.length,bill(table())]),[1,12])
    assert.deepEqual(errors,[])
    console.log('PASS scanned currency, cross-rates, two-page corrections, reload, ambiguous yen, no rates, same currency and late mixed prices')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 })
