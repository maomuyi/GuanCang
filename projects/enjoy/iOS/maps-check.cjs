// WebKit checks only. A bridge double exercises callbacks without a Cloud account.
const { webkit } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  const url = pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href
  try {
    const errors = []
    for (const bridge of [false, true]) {
      const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 } })
      p.setDefaultTimeout(4000)
      p.on('pageerror', e => errors.push(e.message))
      if (bridge) await p.addInitScript(() => {
        window.sent = []
        Object.defineProperty(window, 'webkit', { value: { messageHandlers: {
          enjoyMap: { postMessage: m => sent.push(m) },
        } } })
      })
      await p.goto(url)
      await require('./sample-catalog.cjs')(p, 'H03')
      const click = label => p.getByText(label, { exact: true }).first().click()
      assert.equal(await p.evaluate(()=>current().sheetStop),1)
      assert.equal(await p.locator('a.maps-link').count(), 0)
      if (bridge) {
        await p.waitForFunction(() => sent.some(m => m.action === 'show'))
        const map = await p.evaluate(() => sent.find(m => m.action === 'show'))
        assert.equal(map.locationLabel, '回到我的位置')
        assert.equal(map.pins.length, 8)
        assert(map.pins.every(pin => /^\$\d+$/.test(pin.label)))
        assert.equal(await p.locator('.map-actions').isVisible(), false)
        assert(map.w > 0 && map.h > 0)
        assert(map.sheetTop > map.controlsBottom && map.sheetTop < map.h)
        await p.evaluate(token => {
          receiveMapEvent('stale', { event: 'pin', id: 'song' })
          receiveMapEvent(token, { event: 'pin', id: 'jumbo' })
        }, map.session)
        assert.equal(await p.evaluate(() => s.selected), 'jumbo')
        assert(map.sheetTop < 320)
        await p.waitForFunction(()=>current().sheetStop===0 && document.querySelector('.map-deck')?.scrollLeft>0)
        await p.evaluate(token => receiveMapEvent(token, { event: 'camera', moved: true, north: 1.285,
          south: 1.28, west: 103.857, east: 103.859, zoom: 15, lat: 1.283, lng: 103.858 }), map.session)
        await click('搜索此区域')
        assert.equal(await p.locator('.venue').count(), 1)
        await p.evaluate(token => {
          receiveMapEvent('stale', {event:'located',lat:35.681,lng:139.767,zoom:15})
          receiveMapEvent(token, {event:'locationError', denied:true})
        },map.session)
        assert.match(await p.innerText('#notice'), /系统设置/)
        assert.equal(await p.locator('.venue').count(),1)
        await p.evaluate(token => {
          s.filter = {max:30,open:true}
          receiveMapEvent(token,{event:'located',lat:1.3044,lng:103.8318,zoom:15})
        },map.session)
        assert.deepEqual(await p.evaluate(()=>[s.city,s.bounds,s.filter,store('bay').distance,current().mapToken]),
          ['sg',null,{max:30,open:true},3.8,map.session])
        assert.equal(await p.locator('.venue').count(),4)
        assert.equal(await p.getByText('搜索此区域').count(),0)
        assert.equal(await p.evaluate(()=>localStorage.getItem(key).includes('103.8318')),false)
        await p.evaluate(token => receiveMapEvent(token,{event:'camera',lat:1.31,lng:103.82,moved:true,zoom:15}),map.session)
        assert(await p.getByText('搜索此区域').isVisible())
        await p.evaluate(token => receiveMapEvent(token,{event:'located',lat:35.681,lng:139.767,zoom:15}),map.session)
        assert.equal(await p.evaluate(()=>s.city),'tokyo')
        assert.equal(await p.locator('.venue').count(),0)
        await p.evaluate(token => receiveMapEvent(token, { event: 'failed' }), map.session)
        await p.locator('.map-unavailable').waitFor()
        await click('重试')
        await p.locator('.native-map').waitFor()
        await p.getByRole('button',{name:'返回',exact:true}).click()
        assert.equal(await p.evaluate(() => sent.at(-1).action), 'close')
        await p.evaluate(() => {
          s.meals = [{id:'m',store:'bay',items:[],date:'2026-12-11'}]
          root('S01')
        })
        assert.equal(await p.evaluate(()=>mapSession),null)
        await p.getByRole('button',{name:'足迹地图',exact:true}).click()
        await p.locator('.native-map').waitFor()
        await p.evaluate(() => {
          receiveMapEvent(mapSession.session,{event:'located',lat:1.286,lng:103.86,zoom:15})
        })
        assert.deepEqual(await p.evaluate(()=>[s.city,current().id,s.meals.length]),['tokyo','S01',1])
        await click('重置地图')
        assert.equal(await p.evaluate(()=>current().googleCamera),undefined)
        await p.getByRole('button',{name:'返回清单',exact:true}).click()
        assert.equal(await p.locator('.native-map').count(),0)
        assert.equal(await p.evaluate(()=>sent.at(-1).action),'close')
      } else {
        await click('南岸小馆')
        await click('详情')
        await click('Google 地图 · 导航')
        assert.match(await p.locator('#picker').innerText(), /核对分店地址/)
        for (const [mode, param] of [['dir', 'destination'], ['search', 'query']]) {
          const link = new URL(await p.locator('#picker a[href*="/' + mode + '/"]').getAttribute('href'))
          assert.equal(link.origin + link.pathname, 'https://www.google.com/maps/' + mode + '/')
          assert.deepEqual([...link.searchParams.keys()], ['api', param])
          assert.equal(link.searchParams.get('api'), '1')
          assert.equal(link.searchParams.get(param), 'South Bank Kitchen, 8 Bayfront Walk, Singapore')
        }
        if (process.argv[3]) {
          await p.waitForTimeout(350)
          await p.screenshot({ path: process.argv[3] })
        }
      }
      await p.close()
    }
    assert.deepEqual(errors, [])
    console.log('PASS Google Maps URLs, address check, simulated native selection, location, denial, bounds, timeout, retry and close')
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
