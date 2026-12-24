// Exercise the actual grip and mock pins on a cold launch, on return and with
// both values of the old map preference. Never change a user's local library.
const {webkit} = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const out = process.argv[3], record = !!process.env.ENJOY_RECORD

;(async () => {
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const size = {width:390,height:844}
    const p = await browser.newPage({locale:'zh-CN',hasTouch:true,viewport:size,
      ...(record ? {recordVideo:{dir:out,size}} : {})})
    p.setDefaultTimeout(4000)
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.addInitScript(()=>{window.enjoyRehearsal=true})
    const grip = p.locator('.sheet-grip')
    const stop = async level => {
      await p.waitForFunction(n => current().sheetStop===n &&
        !document.querySelector('.sheet-track').style.scrollSnapType, level)
      await p.waitForTimeout(record ? 1100 : 100)
    }
    const drag = async (y,level) => {
      const r = await grip.boundingBox()
      await p.mouse.move(r.x+r.width/2,r.y+14)
      await p.mouse.down()
      await p.mouse.move(r.x+r.width/2,y,{steps:record ? 42 : 12})
      await p.mouse.up()
      await stop(level)
    }
    const checkHome = async () => {
      await stop(1)
      const box = await grip.boundingBox()
      const list = p.locator('.nearby-feed')
      assert.equal(await p.locator('.map-deck').count(),0)
      assert(await list.evaluate(el=>el.closest(".sheet-track").scrollWidth<=innerWidth &&
        el.children[1].offsetLeft===el.children[0].offsetLeft && el.children[1].offsetTop!==el.children[0].offsetTop))
      assert(box.y > 230 && box.y < 310)
      assert.equal(await p.locator('.view-switch').count(),0)
      assert.equal(await p.getByRole('button',{name:/^(地图|列表)$/}).count(),0)
      const pin = p.locator('[data-rehearsal-pin][aria-pressed=true]')
      const mark = await pin.boundingBox()
      const toolbar = await p.locator('.map-toolbar').boundingBox()
      assert(mark && mark.y > toolbar.y + toolbar.height && mark.y+mark.height < box.y)
      return box.y+14
    }
    await p.goto(pathToFileURL(path.join(process.argv[2],'V2/index.html')).href)
    await require('./sample-catalog.cjs')(p, 'H03')
    const middle = await checkHome()
    await drag(22,2)
    assert.equal(await p.locator('.nearby-feed .venue').count(),8)
    await drag(610,0)
    const deck=p.locator('.map-deck')
    assert(await deck.evaluate(el=>el.scrollWidth>el.clientWidth && el.children[1].offsetLeft>el.children[0].offsetLeft))
    await p.locator('[data-rehearsal-pin=jumbo]').tap()
    await stop(0)
    assert.equal(await p.evaluate(()=>s.selected),'jumbo')
    await deck.evaluate(el=>el.scrollTo({left:el.querySelector('[data-motion-key="venue-song"]').offsetLeft-el.children[0].offsetLeft,behavior:'smooth'}))
    await p.waitForFunction(()=>s.selected==='song')
    await stop(0)
    await drag(middle,1)
    assert.match(await p.locator('.nearby-feed .lead strong').innerText(),/松发/)
    await checkHome()
    if (!record) {
      await p.getByRole('button',{name:'消息',exact:true}).tap()
      assert.equal(await p.evaluate(()=>current().id),'H05')
      await p.getByRole('button',{name:'返回',exact:true}).tap()
      await checkHome()
      for (const old of [false,true]) {
        await p.evaluate(value=>{s.map=value;save()},old)
        await p.reload()
        await require('./sample-catalog.cjs')(p, 'H03')
        await checkHome()
        assert(await p.evaluate(()=>!('map' in s)))
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
    console.log('PASS unified home, pull down, select, pull up, return and old preferences')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
