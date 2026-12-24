// Run against an offline --atlas export, optionally with --chrome.
const {webkit,chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
  const chrome=process.argv.includes('--chrome')
  const browser=await(chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const page=await browser.newPage({viewport:{width:1440,height:990},locale:'zh-SG',offline:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.setDefaultTimeout(7000)
    const url=pathToFileURL(process.argv[2]).href
    await page.goto(url+'#S01',{timeout:30000})
    const app=page.frameLocator('#webview')
    const read=fn=>app.locator('body').evaluate(fn)
    await app.locator('.earth-ball').waitFor()
    const stats=()=>read(()=>{
      const visits=s.meals,sorted=journal.footprintMeals()
      const manual=visits.filter(m=>!m.store)
      const sg=visits.filter(m=>m.store)
      return {
        latest:visits[0]?.city,count:visits.length,venues:new Set(visits.map(journal.placeKey)).size,
        sorted:visits.every((meal,i)=>meal.id===sorted[i]?.id),
        cities:new Set(visits.map(m=>earthCities.find(m.city,m.country)?.id).filter(Boolean)).size,
        sg:sg.length,located:sg.every(m=>Number.isFinite(store(m.store).lat)&&Number.isFinite(store(m.store).lng)),
        manual:manual.every(m=>m.place&&!m.photo&&!('lat' in m)&&!('lng' in m)&&
          m.items.every(i=>i.img&&i.photoKind==='ai'&&!i.dish&&!i.photo))
      }
    })
    const expected={latest:'广州',count:13,venues:11,sorted:true,cities:6,sg:6,located:true,manual:true}
    assert.deepEqual(await stats(),expected)
    await app.locator('.earth-places').click()
    await app.locator('.earth-row').first().waitFor()
    assert.equal(await app.locator('.earth-row').count(),11)
    await app.locator('.earth-row').filter({hasText:'榕荫茶楼'}).click()
    await app.locator('.earth-history').waitFor()
    assert.equal(await app.locator('.earth-meal').count(),2)
    assert.match(await app.locator('.earth-history').innerText(),/虾饺[\s\S]*叉烧肠粉[\s\S]*流沙包[\s\S]*蛋挞/)
    await app.locator('.earth-meal').first().click()
    await app.locator('.visit-heading').waitFor()
    assert.equal(await read(()=>current().p.sequence.length),2)
    await page.locator('[data-directory]:visible').first().click()
    await page.locator('#routes [data-jump=F02]').click()
    await app.locator('.review-paper textarea').waitFor()
    assert.equal(await read(()=>current().p.dish),'bay-nasi')
    for(const mode of ['new','demo']){
      await page.locator('#reset').click()
      await page.locator('[data-start='+mode+']').click()
      await page.locator('.case.ready').waitFor()
      await page.locator('#sceneRows [data-jump=S01]').click()
      if(mode==='new'){
        await app.locator('.first-meal').waitFor()
        assert.equal(await read(()=>s.meals.length),0)
      }else{
        await app.locator('.earth-places').waitFor()
        assert.deepEqual(await stats(),expected)
      }
    }
    assert.deepEqual(await page.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    for(const [i,[hash,label]] of [['Country','中国'],['Province','广东'],['City','广州']].entries()){
      await page.goto('about:blank')
      await page.goto(url+'#'+hash,{timeout:30000})
      await app.locator('.earth-levels [data-tier="'+(i+1)+'"][aria-pressed=true]').waitFor()
      await app.locator('.earth-pins .earth-pin').filter({hasText:label}).first().waitFor()
      assert.deepEqual(await page.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    }
    assert.deepEqual(errors,[])
    console.log('PASS',chrome?'Chrome':'WebKit','six-city journal, branch coordinates, venue history, review, resets, country, province and city links')
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,1000));process.exitCode=1})
