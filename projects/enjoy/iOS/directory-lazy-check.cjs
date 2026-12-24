// node directory-lazy-check.cjs /path/to/ENJOY.app-or-preview.html [--chrome] [--full]
// All interactions use an isolated offline profile and the public catalogue.
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {webkit,chromium}=require('playwright')

;(async()=>{
  const input=process.argv[2],html=input.endsWith('.html'),chrome=process.argv.includes('--chrome')
  const browser=await(chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const page=await browser.newPage({offline:true,locale:'zh-SG',hasTouch:true,reducedMotion:'reduce',
      viewport:html?{width:1480,height:1080}:{width:402,height:874}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,180)))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.setDefaultTimeout(6000)
    if(!html)await page.addInitScript(()=>window.enjoyRehearsal=true)
    await page.goto(pathToFileURL(html?input:join(input,'V2/index.html')).href+'#H01',{timeout:30000})
    const view=html?page.frameLocator('#webview'):page
    const first=selector=>view.locator(selector).first()
    const read=fn=>first('body').evaluate(fn)
    const paint=()=>read(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    const enter=async query=>{
      const field=first('input[name=q]')
      await field.fill(query)
      await field.press('Enter')
    }
    const venues=view.locator('#app article.venue')
    const branches=view.locator('#app .branch-choice')
    const dishes=view.locator('#app .search-dish')
    const keys=()=>venues.evaluateAll(nodes=>nodes.map(row=>row.dataset.motionKey))
    const targets=rows=>rows.evaluateAll(nodes=>nodes.map(row=>row.getAttribute('onclick')))
    const noMore=async()=>{
      assert.equal(await view.locator('#app .results-more').count(),0)
      assert.doesNotMatch(await first('main').innerText(),/查看更多|Show more/i)
    }
    const roll=async delta=>{
      // Use the middle of the actual scrollport, independent of the outer
      // preview's device scale. The document element grows with the list.
      const origin=html?await page.locator('#webview').boundingBox():{x:0,y:0,...page.viewportSize()}
      await page.mouse.move(origin.x+origin.width*.55,origin.y+origin.height*.60)
      await page.mouse.wheel(0,delta)
    }
    const grow=async rows=>{
      const before=await rows.count()
      const distance=await read(()=>document.documentElement.scrollHeight-scrollY-innerHeight)
      await roll(distance+32)
      await rows.nth(before).waitFor()
      await paint()
      await noMore()
      return rows.count()
    }
    const finish=async(rows,total)=>{
      while(await rows.count()<total){
        const old=await rows.count()
        await rows.last().evaluate(row=>row.scrollIntoView({block:'center'}))
        await rows.nth(old).waitFor()
      }
      await rows.last().scrollIntoViewIfNeeded()
      await page.waitForTimeout(170)
      assert.equal(await rows.count(),total)
      await noMore()
    }

    await first('.salon-directory').tap()
    await first('.directory-filters').waitFor()
    const all=await read(()=>cityStores().map(v=>'venue-'+v.id))
    assert.equal(all.length,1644)
    await noMore()
    assert.equal(await venues.count(),18)
    const initial=await keys()
    for(const count of [36,54]){
      const old=await keys()
      assert.equal(await grow(venues),count)
      const next=await keys()
      assert.deepEqual(next.slice(0,old.length),old)
      assert.equal(new Set(next).size,count)
    }
    const loaded=await keys()
    const chosen=venues.nth(41).locator('.detailBtn')
    await chosen.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}))
    await chosen.tap({trial:true})
    await paint()
    const y=await read(()=>scrollY)
    assert(y>1000)
    await chosen.tap()
    await first('body[data-screen=D01]').waitFor()
    assert.equal(await read(()=>'venue-'+current().p.store),loaded[41])
    await first('.topbar [onclick="back()"],button[aria-label="返回"]').tap()
    await first('.directory-filters').waitFor()
    await page.waitForTimeout(180)
    assert.deepEqual(await keys(),loaded)
    const restored=await read(()=>scrollY)
    assert(Math.abs(restored-y)<5,'Returning from a venue lost the list position ('+y+' → '+restored+')')

    if(process.argv.includes('--full')){
      await finish(venues,all.length)
      assert.deepEqual(new Set(await keys()),new Set(all))
      console.log('PASS',all.length,'distinct venues through the last batch')
    }
    await first('.directory-filters').scrollIntoViewIfNeeded()
    await view.getByRole('button',{name:'只看收藏和清单',exact:true}).tap()
    const saved=await read(()=>[...savedPlaceIDs()])
    assert(await read(()=>s.filter.saved))
    assert((await keys()).every(k=>saved.includes(k.slice(6))))
    await noMore()
    await view.getByRole('button',{name:'只看收藏和清单',exact:true}).tap()
    assert.deepEqual(await keys(),initial,'Changing filters must restart from the first batch')
    await view.getByRole('button',{name:'综合排序 ⌄',exact:true}).tap()
    await view.getByRole('button',{name:'主餐价格',exact:true}).tap()
    assert.deepEqual(await keys(),await read(()=>filtered().slice(0,18).map(v=>'venue-'+v.id)))
    assert.equal(await grow(venues),36)
    assert.deepEqual(await keys(),await read(()=>filtered().slice(0,36).map(v=>'venue-'+v.id)))
    await enter('星巴克')
    assert.equal(await branches.count(),18)
    const total=await read(()=>current().p.branches.length)
    const originals=await targets(branches)
    assert.equal(await grow(branches),36)
    await finish(branches,total)
    const complete=await targets(branches)
    assert.deepEqual(complete.slice(0,18),originals)
    assert.equal(new Set(complete).size,total)
    await enter('鸡饭')
    await first('#result-dishes').waitFor()
    await noMore()
    // Focus and scroll the result link before measuring. Chrome may still
    // be adjusting the viewport after leaving the long branch list.
    await first('#result-dishes .result-link').tap({trial:true})
    const topDishes=await targets(dishes)
    await first('#result-dishes .result-link').tap()
    await page.waitForTimeout(180)
    const gap=await first('#result-places').evaluate(el=>el.getBoundingClientRect().top-parseFloat(getComputedStyle(el).scrollMarginTop))
    assert(Math.abs(gap)<3,'Jumping to Places should keep the selected heading in view')
    assert.deepEqual(await targets(dishes),topDishes,'The jump inserted dishes above the selected heading')
    await first('#result-places .result-link').tap()
    await first('#result-dishes').waitFor()
    await paint()
    const n=await read(()=>searchMatches(current().p.criteria,1).foodCount)
    assert(n>5)
    await finish(dishes,n)
    assert.equal(new Set(await targets(dishes)).size,n)
    const placeCount=await venues.count()
    assert(placeCount>0&&placeCount<40)
    assert.equal(await grow(venues),placeCount+18)
    const hits=await keys()
    assert.equal(new Set(hits).size,hits.length)
    await enter('xyz-no-such-restaurant-987')
    await page.waitForTimeout(150)
    assert.equal(await venues.count()+await branches.count()+await dishes.count(),0)
    await noMore()
    assert.deepEqual(errors,[])
    if(html)assert.deepEqual(await page.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    console.log('PASS',chrome?'Chrome':'WebKit',html?'preview':'app','18/36/54, return, filter, sort,',total,'branches,',n,'dishes, mixed and empty results')
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,1200));process.exitCode=1})
