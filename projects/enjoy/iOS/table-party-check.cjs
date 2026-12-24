// A disposable relay, one packaged host and two isolated browser guests.
// Only the Swift relay/QR bridge is simulated. No device library or public endpoint is used.
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { mkdir } = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { webkit } = require('playwright')
const seedExchangeRates = require('./exchange-fixture.cjs')
const [app, out] = process.argv.slice(2)
const qr = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const tap = (page, name) => page.getByRole('button', { name, exact: true }).tap()
const shot = (page, label) => out && page.screenshot({ path: path.join(out, label + '.png') })

async function bridge(page, base, signal) {
  await page.exposeFunction('sendToRelay', async payload => {
    const res = await fetch(base + '/host', {
      method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload), signal,
    })
    return res.ok ? res.json() : { error: res.status === 410 ? 'closed' : 'network' }
  })
  await page.addInitScript(({ base, qr }) => {
    window.webkit = { messageHandlers: { enjoyMedia: { async postMessage(body) {
      if (body.action === 'roomRelayInfo') return base
      if (body.action === 'roomRelay') return window.sendToRelay(body.payload)
      if (body.action === 'exchangeRates') return JSON.parse(localStorage.getItem('enjoy.fx.v1'))?.quotes
      if (body.action === 'roomQR') {
        window.invitationUrl = body.url
        return { qr }
      }
    } } } }
  }, { base, qr })
}

// Inspect the actual response as well as the UI. A hidden field is still a disclosure.
async function exchange(page, op, act) {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/table') && r.request().postDataJSON()?.op === op),
    act(),
  ])
  assert.equal(response.status(), 200, op)
  const data = await response.json()
  assert(!data.error, op + ' failed: ' + data.error)
  assert(!/PRIVATE_|参巴酱另外放|"(?:token|owner|profile|memberships|staffNote|note|companions|memberLimits|formDrafts|meals|budget|party|request|log|rateManual|rateCurrency|rateDate|preferred)":/.test(JSON.stringify(data)),
    'Guest response exposed private data')
  return data
}

async function join(page, url, nick) {
  const intro = await exchange(page, 'preview', () => page.goto(url))
  assert.deepEqual(Object.keys(intro).sort(), ['count', 'currency', 'shop'])
  assert.match(intro.shop, /南岸小馆/)
  await page.fill('#nick', nick)
  const joined = await exchange(page, 'join', () => page.tap('#join'))
  assert(joined.members.includes(nick))
  await page.locator('#room').waitFor()
  assert.doesNotMatch(await page.innerText('body'), /PRIVATE_/)
  return joined
}

async function synced(page, count, amount) {
  await page.waitForFunction(([qty, total]) =>
    document.querySelector('#badge').textContent === String(qty) &&
    document.querySelector('#total').textContent === total, [count, amount])
}

function postAsGuest(page, command) {
  return page.evaluate(async body => {
    const res = await fetch('/table', {
      method: 'POST', referrerPolicy: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    return res.json()
  }, command)
}

async function main() {
  if (!app) throw Error('Pass the built ENJOY.app folder')
  if (out) await mkdir(out, { recursive: true })
  const relay = spawn(process.execPath, [path.join(__dirname, 'tools/table-relay.mjs')], {
    env: { PORT: '0', ENJOY_TABLE_ORIGIN: '' }, stdio: ['ignore', 'pipe', 'inherit'],
  })
  const stop = new AbortController()
  let browser
  try {
    const [line] = await once(relay.stdout, 'data', { signal: AbortSignal.timeout(5000) })
    const port = /listening on 127\.0\.0\.1:(\d+)/.exec(String(line))?.[1]
    assert(port, 'The loopback relay did not start')
    const base = 'http://127.0.0.1:' + port
    browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
    const errors = []
    async function newPage(width, locale = 'zh-CN') {
      const page = await browser.newPage({
        locale, viewport: { width, height: 844 }, hasTouch: true, reducedMotion: 'reduce',
      })
      page.setDefaultTimeout(10000)
      page.on('pageerror', e => errors.push(e.message))
      return page
    }
    const host = await newPage(390)
    const a = await newPage(390)
    const b = await newPage(320, 'en-SG')
    for (const guest of [a, b]) guest.on('request', request => {
      const { origin, pathname } = new URL(request.url())
      if (origin !== base || !/^\/(?:table|images\/[^/]+)?$/.test(pathname)) errors.push('Unexpected guest request')
    })
    const press = name => tap(host, name)
    host.on('dialog', d => {
      if (d.type() === 'confirm' && /移除阿周|邀请失效并停止同步/.test(d.message())) return d.accept()
      errors.push('Unexpected host dialog')
      return d.dismiss()
    })
    await bridge(host, base, stop.signal)
    await host.goto(pathToFileURL(path.join(app, 'V2/index.html')).href)
    await host.evaluate(() => {
      const a = newTable('bay')
      a.count = 3
      s.currency = 'CNY'
      Object.assign(a, { rateManual: true, rateCurrency: 'CNY', rate: 6.25, rateDate: 'PRIVATE_rate' })
      a.staffNote = 'PRIVATE_staff'
      a.companions = 'PRIVATE_people'
      a.items = [{ ...menuItem(dish('bay-nasi')), note: '参巴酱另外放' }]
      s.extraDishes.push({...dish('bay-nasi'), id:'scan-fixed', name:'手工鱼丸', en:'Fish balls',
        price:6.5, spec:'每份 6 颗', kind:'custom', img:''})
      s.profile.taste = 'PRIVATE_taste'
      s.meals = [{ id: 'private', store: 'bay', date: '2026-01-01', items: [], note: 'PRIVATE_journal' }]
      root('T01', { table: a.id })
    })
    await press('一起点菜')
    await press('生成邀请')
    await host.locator('.party-qr img').waitFor()
    const url = await host.evaluate(() => window.invitationUrl)
    assert(new URL(url).origin === base && /^#key=[0-9a-f]{32}$/.test(new URL(url).hash), 'Invalid invite')
    // Start with no public quotes. The host's manual rate must never reach a guest.
    assert.equal((await join(a, url, '小林')).fx, null)
    assert(await a.isHidden('#currency'))
    await a.tap('#menu-search')
    await a.fill('#guest-query','鱼丸')
    assert.equal(await a.locator('#menu article:visible').count(),1)
    assert.match(await a.locator('#menu article:visible').innerText(),/Fish balls/)
    await a.fill('#guest-query','no-such-plate')
    assert(await a.isVisible('#no-match'))
    await a.tap('#end-search')
    assert(!(await a.isVisible('#no-match')))
    assert(await a.locator('#menu article:visible').count()>1)
    assert.equal(await a.innerText('#total'), '$12.00')
    assert.equal(await a.innerText('#total-fx'), '')
    await host.evaluate(seedExchangeRates)
    await host.evaluate(async () => { window.enjoyFX = true; await enjoyRates.refresh(true) })
    await a.locator('#currency').waitFor()
    assert.equal(await a.inputValue('#currency'), 'CNY')
    assert.equal(await a.innerText('#total-fx'), '≈ CNY 62.40')
    assert.equal(await a.locator('#menu article').filter({hasText:'椰浆鸡饭'}).locator('.fx').innerText(), '≈ CNY 62.40')
    assert.equal(await a.locator('#menu article').filter({hasText:'今日鲜鱼'}).locator('.fx').innerText(), '')
    await a.selectOption('#currency', '')
    assert.equal(await a.innerText('#total-fx'), '')
    assert.equal(await a.innerText('#fx-date'), '')
    await a.selectOption('#currency', 'CNY')
    const { fx } = await join(b, url, '阿周')
    assert.deepEqual(Object.keys(fx).sort(), ['cached', 'date', 'rates'])
    assert.equal(Object.keys(fx.rates).length, 9)
    assert.equal(fx.rates.CNY, 5.2)
    assert.equal(fx.cached, false)
    assert.equal(await b.inputValue('#currency'), '')
    assert.equal(await b.innerText('#total-fx'), '')
    await b.selectOption('#currency', 'USD')
    await b.tap('#lang')
    assert.equal(await b.innerText('#total-fx'), '≈ USD 8.88')
    assert.equal(await a.innerText('#fx-date'), '参考汇率 ' + fx.date)
    await a.locator('#members').getByText(/阿周/).waitFor()
    await b.locator('#members').getByText(/小林/).waitFor()

    const addSatay = async page => {
      const [request] = await Promise.all([
        page.waitForRequest(r => r.url().endsWith('/table') && r.postDataJSON().op === 'add'),
        exchange(page, 'add', () => page.tap('#menu [data-add="bay-satay"]')),
      ])
      return request.postDataJSON()
    }
    const [first, second] = await Promise.all([addSatay(a), addSatay(b)])
    assert(first.token !== second.token && first.requestId !== second.requestId)
    // Simulate retrying the exact add after a lost reply.
    const retry = await postAsGuest(a, first)
    assert.equal(retry.total, 32)
    await Promise.all([synced(a, 3, '$32.00'), synced(b, 3, '$32.00')])
    assert.equal(await host.evaluate(() => table().items.filter(i => i.dish === 'bay-satay')
      .reduce((n, i) => n + i.qty, 0)), 2)
    await shot(a, 'guest-menu')
    await a.tap('#menu [data-add="scan-fixed"]')
    assert.match(await a.innerText('#options'),/每份 6 颗/)
    const fixed = await exchange(a, 'add', () => a.tap('#m-submit'))
    assert(fixed.items.some(i=>i.dish==='scan-fixed' && i.mine && i.spec==='每份 6 颗' && i.price===6.5))
    await a.tap('#cart-open')
    await exchange(a, 'change', () => a.locator('#lines article').filter({hasText:'手工鱼丸'}).locator('[data-step="-1"]').tap())
    await a.tap('#continue')
    await synced(a,3,'$32.00')
    const cover = a.locator('#menu .photo').first()
    await cover.tap()
    await a.tap('#photo-view #zoom')
    assert.equal(await a.getAttribute('#zoom','aria-pressed'), 'true')
    assert.equal(await a.getAttribute('#zoom img','src'), await cover.locator('img').getAttribute('src'))
    await a.tap('#photo-view .close')
    await a.tap('#menu [data-add="bay-fish"]')
    assert.equal(await a.innerText('#m-cost'), '待询价')
    assert.equal(await a.innerText('#m-fx'), '')
    await a.tap('#options .close')
    await a.tap('#menu [data-add="bay-crab"]')
    await a.fill('#options [name=grams]', '800')
    assert.equal(await a.innerText('#m-cost'), '≈ $72.00')
    assert.equal(await a.innerText('#m-fx'), '≈ CNY 374.40')
    await a.tap('#options .close')
    await a.tap('#menu [data-add="bay-set"]')
    assert(await a.isDisabled('#options[open] #m-submit'))
    await a.check('#options [name=main][value="2"]')
    await a.check('#options [name=drink][value="1"]')
    assert.equal(await a.innerText('#m-cost'), '$23.00')
    // A failed refresh must mark cached rates without replacing the open options form.
    await host.evaluate(async () => { localStorage.removeItem('enjoy.fx.v1'); await enjoyRates.refresh(true) })
    await a.waitForFunction(() => document.querySelector('#fx-date').textContent.includes('缓存'))
    assert(await a.isChecked('#options [name=main][value="2"]'))
    assert(await a.isChecked('#options [name=drink][value="1"]'))
    assert.equal(await a.innerText('#m-fx'), '≈ CNY 119.60')
    await shot(a, 'guest-options')
    const added = await exchange(a, 'add', () => a.tap('#m-submit'))
    assert(added.items.some(i => i.dish === 'bay-set' && i.mine && i.price === 23 && /海鲜叻沙.*咖啡/.test(i.spec)))
    await synced(b, 4, '$55.00')
    await Promise.all([a.tap('#cart-open'), b.tap('#cart-open')])
    assert.equal(await a.innerText('#cart-total'), '$55.00')
    assert.equal(await a.innerText('#cart-fx'), '≈ CNY 286.00')
    assert.equal(await b.innerText('#cart-fx'), '≈ USD 40.70')
    const satay = page => page.locator('#lines article').filter({ hasText: '鸡肉沙爹' })
    await satay(a).first().locator('.photo').tap()
    assert.equal(await a.innerText('#photo-name'), '鸡肉沙爹')
    assert.equal(await a.getAttribute('#zoom','aria-pressed'), 'false')
    await shot(a, 'guest-photo')
    await a.tap('#photo-view .close')
    assert(await a.isVisible('#cart[open]'))
    assert.equal(await satay(a).count(), 2)
    assert.equal(await satay(a).first().locator('.fx').innerText(), '≈ CNY 52.00')
    assert.equal(await satay(b).count(), 2)
    const other = satay(b).filter({ hasText: '小林' })
    assert.equal(await other.locator('[data-step]').count(), 0)
    const otherLine = await other.getAttribute('data-id')
    assert(otherLine)
    // Exercise server-side ownership even when a guest submits another participant's row ID.
    const rejected = await postAsGuest(b, {
      key: second.key, token: second.token, op: 'change', id: otherLine, delta: -1,
      requestId: require('node:crypto').randomBytes(16).toString('hex'),
    })
    assert(rejected.error, 'Guest changed another guest’s dish')
    assert.equal(await host.evaluate(() => bill(table())), 55)
    await shot(b, 'guest-cart')
    await press('回到这一桌')
    await host.locator('.d-total').tap()
    await press('我的摄入')
    // While a diner is typing, removing another diner's earlier line must not move the amount.
    await host.fill('#dn-portion3','0.5')
    await a.tap('#mine')
    assert.equal(await satay(a).count(), 1)
    assert.equal(await a.innerText('#cart-fx'), '≈ CNY 171.60')
    // A guest can zoom the photo while another diner removes that very line.
    await other.locator('.photo').tap()
    await b.tap('#zoom')
    await exchange(a, 'change', () => satay(a).locator('[data-step="-1"]').tap())
    await synced(b, 3, '$45.00')
    assert.equal(await b.getAttribute('#photo-view[open] #zoom','aria-pressed'),'true')
    await b.tap('#photo-view .close')
    assert.equal(await b.innerText('#cart-total'),'$45.00')
    assert.equal(await satay(b).count(), 1)
    assert.match(await satay(b).innerText(), /阿周/)
    await Promise.all([a.tap('#continue'), b.tap('#continue')])
    assert.equal(await host.inputValue('#dn-portion2'), '0.5')
    await press('更新个人估算')
    assert.deepEqual(await host.evaluate(() => table().items.map(i => portionFor(table(),i))), [0,0,0.5])
    await press('返回')
    const rice = host.getByRole('group', { name: '椰浆鸡饭' })
    await rice.getByRole('button', { name: '增加一份' }).tap()
    await Promise.all([synced(a, 4, '$57.00'), synced(b, 4, '$57.00')])
    assert.equal(await a.innerText('#total-fx'), '≈ CNY 296.40')
    assert.equal(await b.innerText('#total-fx'), '≈ USD 42.18')
    await shot(host, 'host-table')
    await press('一起点菜')
    await host.locator('.party-activity').filter({ hasText: '成员和操作记录' }).tap()
    assert.match(await host.innerText('main'), /操作记录/)
    const events = await host.locator('.party-event').allInnerTexts()
    assert(events.some(x => /小林.*−1 鸡肉沙爹/.test(x)))
    assert(events.some(x => /阿周.*\+1 鸡肉沙爹/.test(x)))
    await shot(host, 'members')
    const remove = host.getByRole('button', { name: '移除', exact: true })
    assert.equal(await remove.count(), 2)
    await host.locator('.party-person').filter({ hasText: '阿周' }).getByRole('button', { name: '移除' }).tap()
    assert.equal(await remove.count(), 1)
    await b.locator('#room').waitFor({ state: 'hidden' })
    assert.match(await b.innerText('#shop'), /不在|离开|失效/)
    await a.waitForFunction(() => !document.querySelector('#members').textContent.includes('阿周'))
    assert(await a.isVisible('#room'))
    await press('返回')
    await press('结束一起点菜')
    await host.waitForFunction(() => current().id === 'T01')
    await a.locator('#room').waitFor({ state: 'hidden' })
    assert.match(await a.innerText('#shop'), /失效/)
    await Promise.all([a.reload(), b.reload()])
    await a.getByText('邀请已失效', { exact: true }).waitFor()
    await b.getByText('This invitation has expired', { exact: true }).waitFor()
    assert.equal(await b.isVisible('#room'), false)
    assert.equal(await host.evaluate(() => table().shared), false)
    assert.equal(await host.evaluate(() => bill(table())), 57)
    assert(!await host.evaluate(() => localStorage.getItem(key).includes(window.invitationUrl.split('=')[1])))
    for (const name of ['gallery','amis']) {
      await host.evaluate(id=>{
        const g=guides.list().find(v=>v.key===id)
        const menu=guides.menus(g).find(m=>id==='gallery'?m.en==='Épicure':m.price===420)
        const a=newTable(g.id)
        Object.assign(a,{count:3,children:1,date:'2027-01-09T19:00',items:[{...menuItem(menu),qty:2}]})
        root('T01',{table:a.id})
      },name)
      await press('一起点菜')
      await press('生成邀请')
      await host.locator('.party-qr img').waitFor()
      const invite=await host.evaluate(()=>window.invitationUrl)
      await a.goto('about:blank')
      await exchange(a,'preview',()=>a.goto(invite))
      await a.fill('#nick','林林')
      const [request,data]=await Promise.all([
        a.waitForRequest(r=>r.url().endsWith('/table')&&r.postDataJSON().op==='join'),
        exchange(a,'join',()=>a.tap('#join'))
      ])
      assert.equal(data.childQuote,true)
      assert.equal(data.menuOnly,true)
      assert.equal('children' in data,false)
      assert.match(await a.innerText('#menu-fees'),/儿童费用待餐厅确认/)
      assert.match(await a.innerText('#summary'),/已知小计/)
      assert.equal(await a.innerText('#total'),name==='gallery'?'S$996++':'S$840++')
      await a.waitForFunction(()=>Array.from(document.querySelectorAll('#menu img')).slice(0,2).every(i=>i.complete))
      await shot(a,name+'-guest-menu')
      if(name==='gallery'){
        const course=a.locator('#menu article').filter({hasText:'Épicure'}).first()
        assert(await course.locator('.plus').isDisabled())
        assert.equal(await a.getByText('Delight',{exact:true}).count(),0)
        const {key,token}=request.postDataJSON()
        const rejected=await postAsGuest(a,{op:'add',key,token,requestId:'8'.repeat(32),
          dish:data.menu.find(d=>d.en==='Épicure').id,options:{}})
        assert.match(rejected.error,/每位已有菜单/)
        assert.equal(await host.evaluate(()=>seating.covers(table()).reduce((n,i)=>n+i.qty,0)),2)
      }else{
        assert.equal(await a.locator('#menu article .plus').count(),0)
        await a.tap('#cart-open')
        assert.equal(await a.innerText('#cart-total'),'S$840++')
        await shot(a,'whole-table-subtotal')
        await tap(a,'关闭清单')
      }
      await press('结束一起点菜')
      await host.waitForFunction(()=>current().id==='T01')
    }
    console.log('PASS guest tasting prices, service and tax notes, adult cover limit, whole-table setup')
    assert.deepEqual(errors, [])
    console.log('PASS loopback relay, two guests, simultaneous picks, options, ownership, privacy, live updates, removal and closure')
  } finally {
    stop.abort()
    relay.kill()
    await browser?.close()
  }
}
main().catch(error => {
  console.error(String(error.stack || error).replace(/[a-f0-9]{32,}/gi, '[redacted]'))
  process.exitCode = 1
})
