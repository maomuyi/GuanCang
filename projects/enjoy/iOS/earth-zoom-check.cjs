// Run against a --compact --earth --atlas export. All gestures use a separate
// offline Playwright profile, never the user's actual meal history.
const {webkit,chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const chrome=process.argv.includes('--chrome')
;(async()=>{
  const b=await(chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const p=await b.newPage({viewport:{width:1620,height:1170},hasTouch:true,offline:true,locale:'zh-SG',reducedMotion:'reduce'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message.slice(0,150)))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    p.setDefaultTimeout(5900)
    await p.goto(pathToFileURL(process.argv[2]).href+'#S01',{timeout:30000})
    const f=p.frameLocator('#webview'),q=sel=>f.locator(sel).first(),read=(fn,a)=>q('body').evaluate(fn,a)
    const pause=n=>p.waitForTimeout(n),tap=s=>q(s).tap()
    const back=async()=>{await tap('.topbar button[onclick="back()"]');await pause(160)}
    const tier=async n=>{
      await q('.earth-window[data-level="'+n+'"] .earth-pins:not(.turning) .earth-pin').waitFor()
      assert.equal(await q('[data-tier="'+n+'"]').getAttribute('aria-pressed'),'true')
    }
    const name=()=>q('.earth-pin').getAttribute('aria-label')
    const coords=()=>read(()=>({...current().p.eye}))
    const photos=f.locator('.visit-results .meal-album .library-feature')
    const heading='.visit-heading h2'
    const gallery=async (area,count,expected)=>{
      assert.equal(await read(()=>current().id),'S01','Map selection must stay in the journal')
      assert.equal(await f.locator('.earth-directory,.earth-history').count(),0)
      if(area)await f.locator('.earth-scope').filter({hasText:area}).first().waitFor()
      await photos.nth(count-1).waitFor()
      assert.equal(await photos.count(),count,area||'World')
      if(expected)assert.deepEqual(await photos.locator('strong').allTextContents(),expected)
      const counters=(await f.locator('.visit-overview b').allTextContents()).map(Number)
      assert.equal(counters[0],count,'Header meal total must follow the album')
      if(expected)assert.equal(counters[1],new Set(expected).size,'Each named demo restaurant counts once')
    }
    const follow=async()=>{
      const shown=await photos.first().locator('.library-caption').evaluate(el=>{
        const r=el.getBoundingClientRect(),bottom=document.querySelector('#tabs')?.getBoundingClientRect().top||innerHeight
        return r.top>=0&&r.bottom<=bottom
      })
      assert(shown,'The selected restaurant and dishes should be visible above the tab bar')
    }
    const swipe=async()=>{
      const r=await q('.visit-cover').boundingBox(),y=r.y+.74*r.height
      await p.mouse.move(r.x+.8*r.width,y)
      await p.mouse.down();await p.mouse.move(r.x+.2*r.width,y,{steps:8});await p.mouse.up()
    }
    const gz=['榕荫茶楼','西关云吞铺','榕荫茶楼'],gd=[...gz.slice(0,2),'海风小灶',gz[2]]
    await tier(0)
    const original=await read(()=>JSON.stringify(s.meals))
    await gallery('',13)
    assert.match(await name(),/中国.*4 城/)
    await tap('.earth-pin span');await tier(1)
    await gallery('中国',6,[...gd,'锦里小厨','湖畔蒸点'])
    await tap('.earth-pin span');await tier(2)
    assert.match(await name(),/广东.*2 城/)
    for(const place of ['广东','浙江','四川'])await q('.earth-pin[aria-label^="'+place+'"]').waitFor()
    await gallery('广东',4,gd)
    await tap('.earth-places');await gallery('广东',4,gd);await follow()
    // The coloured area itself should select the same region as its label.
    async function point(lng,lat){
      await q('.earth-ball').scrollIntoViewIfNeeded()
      const r=await q('.earth-ball').boundingBox()
      const [x,y]=await read((_,[lng,lat])=>{
        const el=document.querySelector('.earth-ball'),w=el.clientWidth,h=el.clientHeight
        const cam=current().p.eye,u=earthArt.project({lng,lat},cam),r=earthAtlas.radius(w,h)*cam.zoom
        return [.5+u.x*r/w,.5+u.y*r/h]
      },[lng,lat])
      return [r.x+r.width*x,r.y+r.height*y]
    }
    await p.mouse.click(...await point(115.85,23.55));await tier(3)
    assert.match(await name(),/广州.*3 餐/)
    await gallery('广州',3,gz)
    await p.mouse.click(...await point(113.18,23.50))
    await gallery('广州',3,gz);await follow()
    const close=await coords()
    assert(close.zoom>20)
    await photos.first().tap()
    await q(heading).waitFor()
    assert.equal(await read(()=>current().id),'S03')
    assert.deepEqual(await read(()=>current().p.sequence),
      await read(()=>journal.footprintMeals().filter(m=>m.city==='广州').map(m=>m.id)))
    assert.match(await q('.jr[data-page="S03"]').innerText(),/虾饺[\s\S]*叉烧肠粉/)
    await swipe()
    assert.equal(await q(heading).innerText(),'西关云吞铺')
    await swipe()
    assert.equal(await q(heading).innerText(),'榕荫茶楼')
    assert(await q('.visit-stepper button:last-child').isDisabled())
    await pause(380)
    await back();await tier(3);await gallery('广州',3,gz)
    assert.deepEqual(await coords(),close)
    await tap('.earth-share')
    const summary=await q('.earth-paper canvas').getAttribute('aria-label')
    assert.match(summary,/广州.*2 家餐厅.*3 记录餐数|广州.*2 到访餐厅.*3 记录餐数/)
    assert.doesNotMatch(summary,/深圳|新加坡|榕荫茶楼|海风小灶/)
    await back();await tier(3)
    await tap('.visit-find')
    assert.equal(await f.locator('.visit-matches .journal-entry').count(),3)
    await tap('.visit-search .plain');await tier(3)
    await tap('.visit-recap')
    assert.match(await q('.review-scope').innerText(),/广州/)
    assert.doesNotMatch(await q('.jr[data-page="S05"]').innerText(),/深圳|海风小灶|南岸小馆/)
    await back();await tier(3)
    await tap('.visit-time')
    await q('.visit-results .visit-copy').waitFor()
    assert.deepEqual(await f.locator('.visit-results .visit-copy b').allTextContents(),gz)
    await tap('.visit-time');await tier(3);await gallery('广州',3,gz)
    assert.deepEqual(await coords(),close)
    await tap('.earth-pin[aria-label^="深圳"] span')
    await gallery('深圳',1,['海风小灶']);await follow()
    await photos.first().tap();await q(heading).waitFor()
    assert.equal(await q(heading).innerText(),'海风小灶')
    assert.equal(await read(()=>current().p.sequence.length),1)
    await back();await tier(3);await gallery('深圳',1,['海风小灶'])
    await tap('.earth-pin[aria-label^="广州"] span');await gallery('广州',3,gz)
    await tap('.earth-nav button:last-child');await pause(130)
    assert.match(await q('.earth-levels').innerText(),/规划区/)
    const district=await photos.locator('strong').allTextContents()
    assert(district.length>0&&district.length<6)
    assert(!district.some(title=>gd.includes(title)))
    await tap('.earth-places')
    await gallery('',district.length,district);await follow()
    await tap('.earth-pin span')
    await gallery('',district.length,district)
    await tap('[data-tier="2"]');await tier(2)
    assert.match(await name(),/中区.*6 餐/)
    await gallery('中区',6)
    await tap('.earth-levels button.plain')
    const hosts=await f.locator('.earth-about a').evaluateAll(links=>links.map(a=>a.hostname))
    assert.deepEqual([...hosts].sort(),[
      'www.naturalearthdata.com','www.naturalearthdata.com','data.gov.sg','data.gov.sg',
      'doi.org','creativecommons.org','www.google.com','policies.google.com',
      'github.com','github.com','www.onemap.gov.sg','www.onemap.gov.sg'
    ].sort())
    await back();await gallery('中区',6)
    await tap('.earth-scope button');await gallery('',13)
    await tap('[data-tier="0"]');await tier(0);await gallery('',13)
    const canvas=q('.earth-ball')
    await canvas.scrollIntoViewIfNeeded()
    await canvas.focus()
    await canvas.press('+');await tier(1)
    await canvas.press('-');await tier(0)
    const r=await canvas.boundingBox()
    const mid=[r.x+r.width*.5,r.y+r.height*.5]
    await p.mouse.dblclick(mid[0]-.19*r.width,mid[1]-.12*r.height)
    await pause(200)
    assert((await coords()).zoom>1)
    await tap('[data-tier="0"]');await tier(0)
    await p.mouse.move(...mid)
    await p.mouse.wheel(0,-100);await pause(330)
    assert((await coords()).zoom>1.1)
    await tap('[data-tier="0"]');await tier(0)
    if(chrome){
      const pivot=await coords()
      const client=await p.context().newCDPSession(p)
      const pinch=(type,distance)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:distance?[-1,1].map((s,i)=>({x:mid[0]+s*distance,y:mid[1],id:i+1})):[]})
      await pinch('touchStart',23)
      for(let n=26;n<=117;n+=7)await pinch('touchMove',n)
      await pinch('touchEnd',0)
      await pause(160)
      const cam=await coords()
      assert(cam.zoom>4&&cam.zoom<6)
      assert(Math.abs(cam.lat-pivot.lat)<.15&&Math.abs(cam.lng-pivot.lng)<.15,'pinch pivot moved '+JSON.stringify([pivot,cam]))
    }
    assert.equal(await read(()=>JSON.stringify(s.meals)),original)
    assert.deepEqual(errors,[])
    assert.deepEqual(await p.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    console.log('PASS',chrome?'Chrome including two-finger pinch':'WebKit','country, province, city, polygon and pin, inline gallery, scoped swipes, one-shop city, return camera, scope reset, double click, keyboard and wheel')
  }finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,1250));process.exitCode=1})
