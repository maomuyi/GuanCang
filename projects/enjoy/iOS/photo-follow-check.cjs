// node photo-follow-check.cjs /path/to/--atlas-preview.html [--chrome]
// The review iframe uses temporary in-memory data. Never open the user's journal.
const {webkit,chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const chrome=process.argv.includes('--chrome')
;(async()=>{
  const browser=await(chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const page=await browser.newPage({viewport:{width:1620,height:1170},hasTouch:true,offline:true,locale:'zh-SG',reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,180)))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.setDefaultTimeout(6000)
    const url=pathToFileURL(process.argv[2]).href
    await page.goto(url+'#S01',{timeout:30000})
    const app=page.frameLocator('#webview'),q=selector=>app.locator(selector).first()
    const read=(fn,arg)=>q('body').evaluate(fn,arg),pause=ms=>page.waitForTimeout(ms)
    const photos=app.locator('.meal-album .library-feature')
    const active=app.locator('.meal-album .library-feature[aria-current=true]')
    const pin=q('.earth-restaurant')
    const screen=()=>read(()=>current().id)
    const ids=()=>read(()=>journal.footprintMeals(current().p.filters,current().p.earthScope).map(m=>m.id))
    const titles=()=>photos.locator('strong').allTextContents()
    const touch=chrome?await page.context().newCDPSession(page):null
    async function swipe(direction=1){
      const hero=await active.count()?active:photos.first()
      await hero.scrollIntoViewIfNeeded()
      const r=await hero.boundingBox(),y=r.y+r.height*.39
      const x=i=>r.x+r.width*(.5+direction*(.3-.6*i/10))
      if(touch){
        const send=(type,i)=>touch.send('Input.dispatchTouchEvent',{type,
          touchPoints:i==null?[]:[{x:x(i),y,id:1}]})
        await send('touchStart',0)
        for(let i=1;i<=10;i++)await send('touchMove',i)
        await send('touchEnd')
      }else{
        await page.mouse.move(x(0),y)
        await page.mouse.down()
        await page.mouse.move(x(10),y,{steps:10})
        await page.mouse.up()
      }
    }
    async function vertical(direction){
      const r=await active.boundingBox()
      const distance=await active.evaluate((card,sign)=>{
        const next=sign>0?card.nextElementSibling:card.previousElementSibling
        return next.offsetTop-card.offsetTop
      },direction)
      await page.mouse.move(r.x+r.width*.5,r.y+r.height*.45)
      await page.mouse.wheel(0,distance)
    }
    async function linked(place,precision,order){
      assert.equal(await screen(),'S01','A drag must not open a visit')
      await active.filter({hasText:place}).waitFor()
      await app.locator('.earth-restaurant[data-precision="'+precision+'"]').filter({hasText:place}).waitFor()
      assert.equal(await active.count(),1)
      assert.deepEqual(await ids(),order,'A photo move must not filter the album')
      assert.equal(await photos.count(),order.length)
      assert.equal(await q('.visit-overview b').innerText(),String(order.length))
      const inView=await active.evaluate(card=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect()
        const map=rect('.earth-restaurant'),top=rect('.list-tabs').bottom
        const area=card.getBoundingClientRect(),bottom=rect('#tabs').top
        return map.top>=top&&map.bottom<=area.top&&
          Math.min(area.bottom,bottom)-Math.max(area.top,rect('.visit-tools').bottom)>55
      })
      assert(inView,'Both the restaurant marker and the selected photo must be on screen')
      if(precision==='city')assert.match(await pin.innerText(),/仅定位到.*广州/)
      if(precision==='venue'){
        const delta=await read((_,title)=>{
          const meal=journal.footprintMeals().find(m=>m.store&&name(store(m.store))===title)
          const branch=store(meal.store),eye=current().p.eye
          return Math.hypot(branch.lat-eye.lat,branch.lng-eye.lng)
        },place)
        assert(delta<.00001,'The map must centre on the visited branch rather than the city')
        const canvas=await q('.earth-ball').boundingBox(),target=await pin.locator('.earth-target').boundingBox()
        assert(target&&Math.hypot(canvas.x+canvas.width/2-target.x-target.width/2,
          canvas.y+canvas.height/2-target.y-target.height/2)<4,'The target must sit over the geographic point')
      }
    }
    async function openAndBack(button,order,index,next=false){
      await button.tap()
      await q('.visit-heading').waitFor()
      assert.deepEqual(await read(()=>[current().id,current().p.meal,current().p.sequence]),['S03',order[index],order])
      if(next){
        await q('.visit-stepper button:last-child').tap()
        assert.equal(await read(()=>current().p.meal),order[index+1])
      }
      await q('.topbar button[onclick="back()"]').tap()
      await active.waitFor()
    }
    await q('.earth-pin').waitFor()
    const original=await read(()=>JSON.stringify(s.meals))
    const globalOrder=await ids(),initial=await titles()
    assert.equal(globalOrder.length,13)
    assert.deepEqual(initial.slice(0,3),['榕荫茶楼','西关云吞铺','南岸小馆'])
    await swipe();await linked(initial[1],'city',globalOrder)
    await swipe();await linked(initial[2],'venue',globalOrder)
    await q('.earth-share').tap()
    const share=await q('.earth-paper canvas').getAttribute('aria-label')
    assert.match(share,/6 点亮城市.*11 到访餐厅.*13 记录餐数/)
    assert.doesNotMatch(share,/南岸小馆|榕荫茶楼|西关云吞铺|103\.858|1\.283/)
    await q('.topbar button[onclick="back()"]').tap()
    await linked(initial[2],'venue',globalOrder)
    await openAndBack(pin,globalOrder,2);await linked(initial[2],'venue',globalOrder)
    await vertical(1);await linked(initial[3],'venue',globalOrder)
    await vertical(-1);await linked(initial[2],'venue',globalOrder)
    await swipe();await linked(initial[3],'venue',globalOrder)
    await swipe(-1);await linked(initial[2],'venue',globalOrder)
    await swipe(-1);await linked(initial[1],'city',globalOrder)
    await openAndBack(active,globalOrder,1,true);await linked(initial[2],'venue',globalOrder)
    await swipe(-1);await linked(initial[1],'city',globalOrder)
    await swipe(-1);await linked(initial[0],'city',globalOrder)
    assert.deepEqual(await titles(),initial)
    assert.equal(await read(()=>JSON.stringify(s.meals)),original)
    await q('.earth-places').tap()
    await q('.earth-window[data-level="0"] .earth-pin').waitFor()
    assert.equal(await pin.count(),0)
    assert.deepEqual(await titles(),initial)

    // A map decision narrows the album. Moving within it must preserve that
    // decision and the visit sequence, including two visits to the same shop.
    await q('[data-tier="3"]').tap()
    await app.locator('.earth-scope').filter({hasText:'广州'}).waitFor()
    const gz=await ids()
    assert.deepEqual(gz,[globalOrder[0],globalOrder[1],globalOrder[9]])
    await swipe();await linked(initial[1],'city',gz)
    await swipe();await linked(initial[0],'city',gz)
    await openAndBack(active,gz,2)
    await q('.earth-scope button').tap()
    await photos.nth(12).waitFor()
    await q('.visit-toggle').tap()
    await app.getByRole('combobox',{name:'城市',exact:true}).selectOption('广州')
    await q('.visit-toggle').tap()
    await swipe();await linked(initial[1],'city',gz)
    assert.equal(await read(()=>current().p.filters.city),'广州')
    assert.equal(await read(()=>JSON.stringify(s.meals)),original)

    // Last, deliberately remove geographic information in this isolated
    // test profile. Its meal should stay readable without a fabricated pin.
    await read(()=>{
      s.meals=[s.meals[2],{...s.meals[9],city:'Atlantis',country:'',place:'未收录小馆'}]
      root('S01',{},0)
    })
    await photos.nth(1).waitFor()
    const missing=await ids()
    await swipe();await linked('未收录小馆','unknown',missing)
    assert.equal(await app.locator('.earth-restaurant .earth-target:visible').count(),0)
    await openAndBack(pin,missing,1)
    await pause(120)
    assert.deepEqual(errors,[])
    assert.deepEqual(await page.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    console.log('PASS',chrome?'Chrome touch':'WebKit drag','photo → map, both scroll axes, branch accuracy, city fallback, sharing, visit and return, chronology, selection, filters, unlocated meal')
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,1300));process.exitCode=1})
