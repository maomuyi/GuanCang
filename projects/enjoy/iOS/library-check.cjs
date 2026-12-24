// Validate the connected library on a clean rehearsal profile and after edits.
const {webkit} = require('playwright')
const {pathToFileURL} = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')
const out = process.argv[3]
const recording = !!process.env.ENJOY_RECORD
;(async()=>{
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const url = pathToFileURL(path.join(process.argv[2],'V2/index.html')).href
    const size = {width:390,height:844}
    const p = await browser.newPage({viewport:size,locale:'zh-CN',hasTouch:true,
      ...(recording ? {recordVideo:{dir:out,size}} : {})})
    const errors = []
    p.on('pageerror',e=>errors.push(e.message))
    p.setDefaultTimeout(5000)
    await p.addInitScript(()=>window.enjoyRehearsal=true)
    const run = fn=>p.evaluate(fn)
    const tap = name => p.getByRole('button',{name,exact:true}).first().tap()
    const shot = async label => {
      await p.waitForTimeout(380)
      assert.doesNotMatch(await p.innerText('main'),/示例|模拟|演示|位置示意|mock|sample data|demo data/i)
      assert(await run(()=>[...document.images].every(img=>img.naturalWidth>0 || (img.loading==='lazy' && (img.getBoundingClientRect().left>=innerWidth || img.getBoundingClientRect().top>=innerHeight)))))
      if(out) await p.screenshot({path:path.join(out,label+'.png')})
      if(recording) await p.waitForTimeout(1560)
      console.log(label)
    }
    await p.goto(url)
    assert.deepEqual(await run(()=>[s.meals.length,s.plans.length,s.people.length,s.tables.length]),[6,2,2,0])
    await shot('20-home')
    await tap('发现')
    await shot('21-feed')
    const post = p.locator('[data-motion-key=post-katong]')
    await post.locator('.feed-follow').tap()
    await post.locator('.feed-save').tap()
    await shot('22-saved')
    await tap('食旅星图')
    await shot('23-visits')
    await tap('足迹地图')
    await p.locator('[data-rehearsal-pin=bay]').tap()
    assert.equal(await p.locator('.jblock .jrow').count(),2)
    assert.equal(await p.locator('[data-rehearsal-pin=bay]').getAttribute('aria-pressed'),'true')
    await shot('24-place')
    await tap('显示全部门店')
    await tap('想吃')
    await shot('25-wishlist')
    assert(await run(()=>s.favDishes.includes('bay-laksa')))
    await p.locator('.wish-row').filter({hasText:'珍宝海鲜'}).getByText('查看计划').tap()
    assert.deepEqual(await run(()=>{
      const a=current().p.draft
      return [a.store,dish(a.wish)?.store,dish(a.wish)?.kind]
    }),['sg-jumbo-jr-058282','sg-jumbo-jr-058282','market'])
    await shot('26-dinner')
    await tap('返回')
    await tap('计划')
    await shot('27-plans')
    await tap('我的')
    await shot('28-profile')
    await p.locator('.recent-meal').tap()
    assert(await run(()=>current().p.meal===s.meals[0].id))
    await shot('29-recent')
    await tap('回首页')
    await tap('消息')
    await shot('30-inbox')
    const upcoming=p.locator('.inbox-row').first()
    assert(await upcoming.locator('time').count()===1)
    assert((await upcoming.innerText()).includes(await run(()=>s.plans[0].date.slice(11,16))))
    await upcoming.tap()
    assert(await run(()=>current().p.plan===s.plans[0].id))
    await tap('回首页')
    assert.equal(await p.locator('.has-unread').count(),0)
    if (!recording) {
      await tap('发现')
      await post.locator('.feed-save').tap()
      await p.reload()
      assert.deepEqual(await run(()=>[s.meals.length,s.plans.length,s.favDishes.includes('bay-laksa'),
        s.messages.some(m=>!m.read),localStorage.getItem('enjoy.review.v2')]),[6,2,false,false,null])
      await tap('餐饮顾问')
      const ask = async q=>{
        await p.locator('#dn-question').fill(q)
        await tap('发送')
        await p.locator('.ai-meal').waitFor()
        return p.locator('.ai-meal > div span').allTextContents()
      }
      const initial = await ask('南岸小馆滨海湾两个人预算60元帮我点菜')
      const revised = await ask('换一道')
      assert.equal(initial.length,2)
      assert.equal(initial[0],revised[0])
      assert.notEqual(initial[1],revised[1])
      assert.equal(await run(()=>s.tables.length),0)
      await tap('关闭助手')
      await p.setViewportSize({width:320,height:568})
      for(const lang of ['zh','en']) {
        await p.evaluate(l=>s.lang=l,lang)
        for(const [id,params] of [['S01',{}],['S01',{shelf:'want'}],['S01',{shelf:'plans'}],['M01',{}],['H05',{}],['F01',{}]]) {
          await p.evaluate(([id,params])=>root(id,params),[id,params])
          assert(await run(()=>document.documentElement.scrollWidth<=innerWidth),lang+' '+id)
        }
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
    console.log('PASS rehearsal library and linked actions')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
