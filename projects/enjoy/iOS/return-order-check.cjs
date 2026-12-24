// Return visits, order estimates and reversal on an isolated iPhone-sized page.
const {webkit} = require('playwright')
const {pathToFileURL} = require('node:url')
const assert = require('node:assert/strict')
const record = !!process.env.ENJOY_RECORD, out = process.argv[3]
;(async()=>{
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const size = {width:390,height:844}
    const page = await browser.newPage({viewport:size,hasTouch:true,locale:'zh-CN',
      ...(record ? {recordVideo:{dir:out,size}} : {})})
    const errors = []
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
    page.setDefaultTimeout(4500)
    const run = fn=>page.evaluate(fn)
    const tap = name=>page.getByRole('button',{name,exact:true}).first().tap()
    const text = name=>page.getByText(name,{exact:true}).first().tap()
    const receipt = page.locator('.table-receipt')
    const reviewTable = async () => {
      await receipt.tap()
      await page.locator('#picker .cart-review').tap()
    }
    const shot = async name=>{
      await page.waitForTimeout(380)
      if(out)await page.screenshot({path:out+'/'+name+'.png'})
      if(record)await page.waitForTimeout(1350)
      console.log(name)
    }
    await page.addInitScript(()=>window.enjoyRehearsal=true)
    await page.goto(pathToFileURL(process.argv[2]+'/V2/index.html').href)
    await shot('01-home')
    await require('./sample-catalog.cjs')(page,'H04')
    const search = page.getByRole('searchbox')
    await search.fill('两个人，总预算60元')
    await search.press('Enter')
    await shot('02-results')
    await text('南岸小馆')
    await shot('03-menu')
    assert.equal(await page.innerText('[data-motion-key=dish-bay-nasi] .taste-tag'),'想再点')
    await text('椰浆鸡饭')
    await tap('加入这一桌')
    await shot('04-dish')
    assert.match(await receipt.innerText(),/预算余 \$48/)
    await tap('看菜单')
    assert.equal(await run(()=>historyV2.filter(x=>x.id==='D01').length),1)
    await tap('加入或选择规格 海鲜叻沙')
    await shot('05-total')
    assert.match(await receipt.innerText(),/预算余 \$34/)
    await tap('加入或选择规格 海鲜叻沙')
    await tap('加入或选择规格 海鲜叻沙')
    await tap('加入或选择规格 海鲜叻沙')
    await shot('06-over')
    assert.match(await receipt.innerText(),/超预算 \$8/)
    await reviewTable()
    await shot('07-table')
    await page.locator('.d-qty').first().getByRole('button',{name:'减少一份'}).tap()
    await shot('08-undo')
    await page.locator('#notice button').tap()
    assert.equal(await run(()=>total(table())),68)
    await shot('09-restored')
    if(!record){
      await tap('返回')
      await tap('减少 海鲜叻沙')
      await tap('加入或选择规格 今日鲜鱼')
      await tap('加入这一桌')
      assert.match(await receipt.innerText(),/待询价/)
      assert.doesNotMatch(await receipt.innerText(),/预算余/)
      await run(()=>{
        s.meals[0].items[0].again='no'
        s.favDishes.push('bay-nasi')
        render()
      })
      assert.match(await page.innerText('[data-motion-key=dish-bay-nasi]'),/上次选了不再点/)
      assert.equal(await page.locator('[data-motion-key=dish-bay-nasi] .signature-tag').count(),0)
      await run(()=>{s.selected='branch';save()})
      await page.reload()
      assert(await run(()=>!s.selected && current().id==='H01' && !document.querySelector('.mapbox')))
      await tap('发现')
      await page.locator('[data-motion-key=post-katong] .feed-dish button').tap()
      await page.locator('.post-detail .feed-dish button').tap()
      await reviewTable()
      assert.equal(await run(()=>table().store),'bay')
      await page.setViewportSize({width:320,height:568})
      for(const lang of ['zh','en']){
        await page.evaluate(l=>{s.lang=l;root('D03',{dish:'bay-fish',store:'bay'})},lang)
        assert(await run(()=>document.documentElement.scrollWidth<=innerWidth))
      }
      const target = await run(()=>{
        const a=table()
        const other=newTable('bay')
        other.items=[menuItem(dish('bay-tea'))]
        s.lang='zh'
        root('D01',{store:'bay',forTable:a.id})
        return a.id
      })
      await text('椰浆鸡饭')
      await reviewTable()
      assert.equal(await run(()=>current().p.table),target)
      await run(()=>{
        s.extraStores.push({...store('bay'),id:'scan-demo',private:true,publicId:'bay'})
        s.extraDishes.push({...dish('bay-satay'),id:'scan-satay',store:'scan-demo',publicDish:'bay-satay'})
        s.meals.unshift({id:'match',store:'scan-demo',date:'2026-12-12',
          items:[{...menuItem(dish('scan-satay')),again:'no'}]})
        root('D01',{store:'bay'})
      })
      assert.equal(await run(()=>journal.affinity(dish('bay-satay'))),-2)
      assert.equal(await run(()=>journal.affinity(dish('branch-satay'))),0)
      assert.match(await page.innerText('[data-motion-key=dish-bay-satay]'),/不再点/)
      await run(()=>{s.hiddenLikes=['dish:bay-satay'];render()})
      assert.doesNotMatch(await page.innerText('[data-motion-key=dish-bay-satay]'),/不再点/)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
