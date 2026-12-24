// Test the two opt-in paths without contacting Google, enabling billing,
// reading a key, or using a real account. Pass ENJOY.app or an atlas HTML.
const {webkit,chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {join,resolve}=require('node:path')
const assert=require('node:assert/strict')
const input=resolve(process.argv[2]),html=input.endsWith('.html')
const chrome=process.argv.includes('--chrome')
;(async()=>{
  const browser=await (chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const p=await browser.newPage({viewport:html?{width:1630,height:1120}:{width:390,height:844},hasTouch:true,offline:true,locale:'zh-SG',reducedMotion:'reduce'})
    const errors=[]
    p.setDefaultTimeout(5400)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    if(!html)await p.addInitScript(()=>{
      window.sent=[]
      Object.defineProperty(window,'webkit',{value:{messageHandlers:{enjoyMap:{postMessage:m=>sent.push(m)}}}})
    })
    await p.goto(pathToFileURL(html?input:join(input,'V2/index.html')).href+(html?'#S01':''),{timeout:30000})
    if(!html)await p.evaluate(()=>{
      const dinner=(id,day,store,city,place,country)=>({id,store,date:'2026-12-'+day,time:'17:00',place,city,country,
        photo:'',paid:34567,note:'PRIVATE_NOTE',companions:'PRIVATE_GUEST',items:[]})
      s.meals=[
        dinner('a',19,'','广州','PRIVATE_PLACE','中国'),
        dinner('b',18,'','广州','PRIVATE_SHOP','中国'),
        dinner('c',17,'bay','新加坡','','新加坡'),
        dinner('d',16,'','成都','PRIVATE_NAME','中国'),
        dinner('e',15,'','UNKNOWN','PRIVATE_STORE',''),
        dinner('f',14,'sg-coco-br-199546','新加坡','PRIVATE_ALIAS','新加坡')
      ]
      root('S01',{},0)
    })
    const f=html?p.frameLocator('#webview'):p,q=s=>f.locator(s).first(),tap=s=>q(s).tap(),read=fn=>q('body').evaluate(fn)
    const show=async()=>{
      if(!html)return tap('.earth-google')
      await tap('.earth-restaurant')
      await tap('.meal-point')
    }
    const close=()=>tap('.footprint-links header button')
    const globe=()=>q('.earth-pins:not(.turning) .earth-pin').waitFor()
    const snap=async name=>{
      if(!process.env.MAP_PROOF)return
      await p.waitForTimeout(320)
      await p.screenshot({path:join(process.env.MAP_PROOF,'map-'+name+'.png'),clip:html?await p.locator('#hardware').boundingBox():undefined})
    }
    const step=async precision=>{
      await q('.meal-album [aria-current=true]').press('ArrowRight')
      await q('.earth-restaurant[data-precision="'+precision+'"]').waitFor()
    }
    const links=async count=>{
      await q('.footprint-links a').waitFor()
      const hrefs=await f.locator('.footprint-links a').evaluateAll(all=>all.map(a=>a.href))
      assert.equal(hrefs.length,count)
      const urls=hrefs.map(href=>new URL(href))
      for(const url of urls){
        assert.equal(url.origin,'https://www.google.com')
        assert.equal(url.searchParams.get('api'),'1')
        assert.doesNotMatch(decodeURIComponent(url.href),/PRIVATE_|金钱|榕荫|云吞|小馆|\b34567\b|key=/)
      }
      assert.equal(urls.at(-1).searchParams.get('basemap'),'satellite')
      return urls
    }
    const message=async()=>{
      await p.waitForFunction(()=>sent.some(m=>m.action==='show'&&m.session===mapSession?.session))
      const show=await p.evaluate(()=>sent.filter(m=>m.action==='show').at(-1))
      assert.doesNotMatch(JSON.stringify(show),/PRIVATE_|34567|UNKNOWN/)
      assert(show.w>0&&show.sheetTop>0)
      return show
    }
    await globe()
    const original=await read(()=>JSON.stringify(s.meals))
    await snap('globe')
    if(html){
      // The globe itself never routes out to an external map. The map
      // links below remain an explicit action inside an offline journal.
      assert.equal(await q('.earth-window a[href*="google.com/maps"]').count(),0)
      await tap('[data-tier="2"]');await q('.earth-scope button').waitFor()
      assert.equal(await read(()=>current().id),'S01')
      assert.match(await q('.earth-scope').innerText(),/广东/)
      await snap('province');await tap('[data-tier="0"]');await globe()
    }else{
      assert.deepEqual(await read(()=>sent),[])
      await show()
      const world=await message()
      assert.equal(world.zoom,2)
      assert.equal(world.pins.length,4)
      assert(!world.pins.some(pin=>pin.id==='sg-coco-br-199546'),'Never fabricate a branch pin from a postal address')
      assert.equal(world.pins.filter(pin=>pin.name==='广州').length,1)
      assert.equal(world.satellite,false)
      await tap('.earth-layer')
      await p.waitForFunction(()=>sent.some(m=>m.action==='show'&&m.satellite))
      assert.equal((await message()).session,world.session)
      await tap('.earth-layer')
      await p.waitForFunction(()=>!sent.filter(m=>m.action==='show').at(-1).satellite)
      await tap('.earth-map-heading button')
    }
    await step('city')
    await snap('city-pin')
    await show()
    if(!html){
      const city=await message()
      assert.equal(city.zoom,12)
      assert(city.id.startsWith('city:'))
      assert.equal(await f.locator('.visit-results .jrow').count(),2)
      await tap('.earth-map-heading button:last-child')
    }
    const city=await links(2)
    assert.match(await q('.directions-intro').innerText(),/广州.*[\s\S]*仅定位到城市/)
    assert.equal(city[0].searchParams.get('zoom'),'12')
    assert.match(city[0].searchParams.get('center'),/^23\.\d+,113\./)
    await snap('city');await close()
    if(!html)await tap('.earth-map-heading button')
    else await tap('.topbar button[onclick="back()"]')
    await step('venue')
    const coords=await read(()=>[current().p.eye.lat,current().p.eye.lng].map(v=>v.toFixed(6)).join(','))
    const before=await read(()=>[current().p.earthPhoto,current().p.eye,Math.round(scrollY)])
    await snap('venue-pin')
    await show()
    if(!html){
      const branch=await message()
      assert.equal(branch.zoom,17)
      assert.equal(branch.id,'bay')
      assert.equal(branch.pins.find(pin=>pin.id===branch.id).lat,branch.lat)
      await tap('.earth-map-heading button:last-child')
    }
    const venue=await links(4)
    for(const [i,key] of ['query','destination','viewpoint','center'].entries())assert.equal(venue[i].searchParams.get(key),coords)
    assert.equal(venue[1].pathname,'/maps/dir/')
    assert.equal(venue[2].searchParams.get('map_action'),'pano')
    await snap('venue');await close()
    if(html)await tap('.topbar button[onclick="back()"]')
    if(!html){
      await p.evaluate(()=>{
        const id=mapSession.pins.find(pin=>pin.name==='广州').id
        receiveMapEvent(mapSession.session,{event:'pin',id})
      })
      assert.equal(await f.locator('.visit-results .jrow').count(),2)
      await p.evaluate(()=>receiveMapEvent(mapSession.session,{event:'failed'}))
      await q('.map-unavailable').waitFor()
      await tap('.map-unavailable button')
      assert.equal((await message()).zoom,17)
      await tap('.earth-map-heading button')
      assert.equal(await read(()=>sent.at(-1).action),'close')
    }
    await q('.earth-restaurant[data-precision=venue]').waitFor()
    await p.waitForTimeout(230)
    const after=await read(()=>[current().p.earthPhoto,current().p.eye,Math.round(scrollY)])
    assert.deepEqual(before.slice(0,2),after.slice(0,2))
    assert(Math.abs(before[2]-after[2])<=2,'Album scroll position restored')
    if(!html){
      for(const [width,height] of [[320,568],[466,678],[678,466],[390,844]]){
        await p.setViewportSize({width,height});await p.waitForTimeout(240)
        assert(await read(()=>{
          const rect=selector=>document.querySelector(selector).getBoundingClientRect()
          const box=rect('.earth-callout'),maps=rect('.earth-google'),nav=rect('.earth-nav')
          const apart=(a,b)=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top
          return apart(box,maps)&&apart(maps,nav)&&apart(box,rect('.earth-share'))&&
            apart(box,rect('.earth-collapse'))&&maps.width>=44&&maps.height>=44
        }),'Map and target controls must not obscure each other at '+width+'×'+height)
      }
      await step('city');await step('unknown')
      await step('city');await show()
      const query=new URL(await q('.route-sheet a[href*="/search/"]').getAttribute('href')).searchParams.get('query')
      assert.match(query,/269 Beach Road 199546/)
      assert.doesNotMatch(query,/PRIVATE_|103\.\d+/)
      assert.equal(await f.locator('.route-sheet a[href*="pano"]').count(),0)
      await tap('.route-sheet header button')
      await q('.route-sheet').waitFor({state:'detached'})
      await q('.meal-album [aria-current=true]').press('ArrowLeft')
      await q('.earth-restaurant[data-precision="unknown"]').waitFor()
      assert.match(await q('.earth-google').innerText(),/补充地点/)
      await show();assert.equal(await read(()=>current().id),'S02')
      assert.equal(await f.locator('.maps-link').count(),0)
    }
    assert.equal(await read(()=>JSON.stringify(s.meals)),original)
    assert.deepEqual(errors,[])
    console.log('PASS',chrome?'Chrome':'WebKit',html?'atlas links':'iOS map bridge double','city, branch, privacy, scoped pins, street view, return')
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,760));process.exitCode=1})
