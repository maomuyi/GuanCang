// A card is one moving hit target. The preview cannot change the selected
// venue or intercept a tap. Run with the packaged app or the offline HTML.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const {join,resolve}=require('node:path')
const assert=require('node:assert/strict')
const input=resolve(process.argv[2])
const preview=input.endsWith('.html')
const url=pathToFileURL(preview?input:join(input,'V2/index.html')).href
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const page=await browser.newPage({viewport:preview?{width:1300,height:860}:{width:402,height:874},
      hasTouch:true,locale:'zh-SG',offline:true})
    page.setDefaultTimeout(4400)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    await page.goto(preview?url+'#H01':url)
    if(preview)await page.locator('.case.ready').waitFor()
    const app=preview?page.frameLocator('#webview'):page
    const read=fn=>app.locator('body').evaluate(fn)
    const active='.premiere[aria-hidden=false]'
    const front=sel=>app.locator(active+' '+sel)
    const wait=ms=>page.waitForTimeout(ms)
    const selected=()=>read(()=>current().p.focus)
    const summary=()=>read(()=>[current().id,s.tables.length,s.plans.length,s.favStores.slice()])
    const baseline=await summary()
    const order=await read(()=>current().p.deck)
    const main=order[0],next=order[1],prev=order.at(-1)
    const pose=()=>read(async()=>{
      await new Promise(requestAnimationFrame)
      const top=document.querySelector('.premiere[aria-hidden=false]')
      const el=top.parentElement
      const matrix=new DOMMatrix(getComputedStyle(top).transform)
      const beneath=el.querySelector('[data-depth="1"]')
      return {x:matrix.e,turn:matrix.b,width:el.clientWidth,behind:beneath?.dataset.feature,
        nextWidth:beneath?.getBoundingClientRect().width,
        live:el.querySelectorAll('.premiere:not([inert])').length,overflow:document.documentElement.scrollWidth>innerWidth}
    })
    const hold=async(selector='.premiere-photo',fx=.76,fy=.42)=>{
      const rect=await front(selector).boundingBox()
      const bounds=await app.locator('.premiere-reel').boundingBox()
      const x=rect.x+rect.width*fx,y=rect.y+rect.height*fy
      await page.mouse.move(x,y)
      await page.mouse.down()
      return async(fraction,dy=0,steps=6)=>page.mouse.move(x+fraction*bounds.width,y+dy,{steps})
    }
    async function settle(){
      await page.mouse.up()
      await wait(430)
      const state=await pose()
      assert(Math.abs(state.x)<1&&Math.abs(state.turn)<.001&&state.live===1&&!state.overflow,JSON.stringify(state))
    }
    const rest=await pose()
    // A touch gives the photo implicit capture. During transfer this event
    // bubbles from the old target, unlike ordinary WebKit mouse input.
    await front('.premiere-photo').evaluate(photo=>{
      photo.addEventListener('pointerdown',e=>{photo.dataset.testPointer=e.pointerId},{once:true})
    })
    const half=await hold()
    await half(-.12)
    await front('.premiere-photo').evaluate(photo=>{
      photo.dispatchEvent(new PointerEvent('lostpointercapture',{
        pointerId:Number(photo.dataset.testPointer),pointerType:'touch',bubbles:true
      }))
      delete photo.dataset.testPointer
    })
    await half(-.45)
    const mid=await pose()
    assert(mid.x<-mid.width*.39&&mid.turn<-.04&&mid.nextWidth>rest.nextWidth&&mid.live===1)
    assert.equal(mid.behind,next)
    assert.equal(await selected(),main)
    await half(-.028)
    await settle()
    assert.equal(await selected(),main)
    const little=await hold()
    await little(-.07)
    await settle()
    assert.equal(await selected(),main)
    const previous=await hold('.premiere-photo',.22)
    await previous(.38)
    const right=await pose()
    assert(right.turn>.03&&right.behind===prev)
    await settle()
    assert.equal(await selected(),prev)
    const across=await hold('.salon-save',.5,.5)
    await across(-.4)
    await settle()
    assert.equal(await selected(),main)
    assert.deepEqual(await summary(),baseline)
    console.log('PASS capture transfer, whole card, opposing tilt, preview isolation, reversal, short drag and wrap')
    // One coalesced flick can finish before the next animation frame.
    // Its flight should still start on screen instead of cutting to the next card.
    const fast=await read(()=>{
      const top=document.querySelector('.premiere[aria-hidden=false]')
      const target=top.querySelector('.premiere-photo')
      const rect=target.getBoundingClientRect()
      for(const [type,x] of [['pointerdown',.82],['pointermove',.16],['pointerup',.16]]){
        target.dispatchEvent(new PointerEvent(type,{pointerId:727,pointerType:'touch',isPrimary:true,
          clientX:rect.x+rect.width*x,clientY:rect.y+rect.height*.35,bubbles:true}))
      }
      const fly=top.getAnimations().find(a=>a.effect.getKeyframes()[0].transform)
      return fly&&[new DOMMatrix(getComputedStyle(top).transform).e,top.inert,current().p.focus]
    })
    assert.deepEqual(fast,[0,true,next])
    await wait(400)
    await page.keyboard.press('ArrowLeft')
    await wait(400)
    assert.equal(await selected(),main)
    console.log('PASS single-frame flick starts on screen')
    await front('.premiere-deal').focus()
    await page.keyboard.press('Enter')
    assert.equal(await selected(),next)
    assert(await read(()=>document.activeElement.matches('.premiere[aria-hidden=false] .premiere-deal')))
    await page.keyboard.press('ArrowLeft')
    await wait(405)
    assert.equal(await selected(),main)
    assert.deepEqual(await summary(),baseline)
    const rect=await front('.premiere-photo').boundingBox()
    await page.mouse.move(rect.x+rect.width*.55,rect.y+rect.height*.37)
    for(const dx of [51,60,73,48,33,21,13,8,5,3])await page.mouse.wheel(dx,0)
    await wait(480)
    assert.equal(await selected(),next)
    await page.mouse.wheel(-25,1)
    await wait(500)
    assert.equal(await selected(),next)
    await page.mouse.wheel(-192,0)
    await wait(450)
    assert.equal(await selected(),main)
    console.log('PASS keyboard focus, one restaurant per trackpad gesture and wheel spring back')
    const flight=await hold()
    await flight(-.52)
    await page.mouse.up()
    await front('.premiere-action').tap()
    assert.equal(await read(()=>guides.get(current().p.store)?.key),next)
    await read(()=>back())
    await wait(445)
    assert.equal(await selected(),next)
    await page.emulateMedia({reducedMotion:'reduce'})
    await wait(100)
    const quiet=await hold()
    await quiet(-.42)
    assert.equal((await pose()).x,0)
    await page.mouse.up()
    assert.equal(await selected(),order[2])
    assert.equal(await app.locator('[data-away]').count(),0)
    assert.deepEqual(await summary(),baseline)
    if(!preview){
      await read(()=>{s.profile.avoid='素食';render()})
      assert.equal(await app.locator('.premiere').count(),1)
      const single=await hold()
      await single(-.3)
      await page.mouse.up()
      assert.deepEqual(await summary(),baseline,'swiping the last restaurant opened it')
    }
    assert.deepEqual(errors,[])
    console.log('PASS immediate menu, back, reduced motion and no side effects')
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,500),e.stack?.split('\n').slice(-4));process.exitCode=1})
