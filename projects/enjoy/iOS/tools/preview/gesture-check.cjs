// Exercise the built document with networking disabled. Derive coordinates
// from the scaled glass so a real pointer, including a quick follow-up tap,
// traverses the same bounds that a reviewer sees on a desktop.
const {webkit}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 const p=await b.newPage({viewport:{width:1436,height:853},locale:'zh-SG',hasTouch:true,reducedMotion:'no-preference',offline:true})
 p.setDefaultTimeout(5500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,250)))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,130))})
 let key='#webview'
 const point=async(selector,x,y)=>p.evaluate(([id,q,x,y])=>{
   const f=document.querySelector(id),frame=f.getBoundingClientRect(),w=f.contentWindow,b=w.document.querySelector(q)
   if(!b)throw Error(q)
   const r=b.getBoundingClientRect()
   return [frame.x+(r.x+x*r.width)*(frame.width/w.innerWidth),frame.y+(r.y+y*r.height)*(frame.height/w.innerHeight)]
 },[key,selector,x,y])
 const drag=async(q,from,to)=>{
   const [x1,y1]=await point(q,...from),[x2,y2]=await point(q,...to)
   await p.mouse.move(x1,y1)
   await p.mouse.down()
   try{await p.mouse.move(x2,y2,{steps:13})}finally{await p.mouse.up()}
 }
 const click=async q=>p.mouse.click(...await point(q,.5,.5))
 const hero='.premiere[aria-hidden=false] .premiere-photo'
 const check=async(q,word)=>p.waitForFunction(([k,q,w])=>{
   const element=document.querySelector(k).contentWindow.document.querySelector(q)
   return element && element.textContent.includes(w)
 },[key,q,word])
 const slide=async()=>{
   const next=await p.evaluate(k=>{
    const w=document.querySelector(k).contentWindow
    return w.document.querySelector('.premiere[data-depth="1"]').dataset.feature
   },key)
   assert(next)
   await drag(hero,[.79,.53],[.14,.51])
   await p.waitForFunction(([k,val])=>{
    const w=document.querySelector(k).contentWindow
    const strip=w.document.querySelector('.premiere-reel')
    return strip.querySelector('.premiere[aria-hidden=false]')?.dataset.feature===val && !strip.querySelector('[data-away]')
   },[key,next])
   return next
 }
 try{
  // Each preview has its own draw order. Check the card we actually swiped to.
  await p.clock.setFixedTime(new Date('2026-12-16T10:30:00Z'))
  await p.goto(pathToFileURL(process.argv[2]).href+'#H01')
  await p.locator('.case.ready').waitFor()
  await check(hero,'')
  const chosen=await slide()
  const chosenName=await p.frameLocator(key).locator('[data-feature="'+chosen+'"] h2').textContent()
  await p.locator('#appearance').click()
  await check('.premiere[aria-hidden=false]',chosenName)
  await p.locator('.mode [data-mode=moments]').click()
  await p.locator('#example-view[data-ready=Meals]').waitFor()
  key='#example-view'
  const example=await slide()
  const exampleName=await p.frameLocator(key).locator('[data-feature="'+example+'"] h2').textContent()
  await drag('.premiere[aria-hidden=false] .premiere-pull',[.6,.48],[.6,-.33])
  await check('.salon-lead',exampleName)
  await drag('.salon-grabber',[.51,.5],[.52,5.8])
  await check('.premiere[aria-hidden=false]',exampleName)
  // The legacy serving editor remains independently accessible in the demo.
  await p.frameLocator(key).locator('body').evaluate(()=>go('H07',{idea:'gallery'}))
  await check('.set-mast','国家厨房')
  // Do not wait for the meal's entrance transition. Adjusting a dish
  // needs to stop that animation before measuring or tapping quantity.
  await click('.meal-adjust')
  await check('.course-row:first-child','干拌叻沙')
  assert.equal(await p.frameLocator(key).locator('.meal-items').evaluate(el=>
    el.getAnimations().some(a=>a.playState==='running')),false)
  await click('.course-row:first-child .meal-step button:last-child')
  await check('.meal-total','$103')
  await p.locator('[data-size=duoOpen]').click()
  await check('.meal-total','$103')
  await p.locator('#appearance').click()
  await check('.meal-poster','国家厨房')
  await check('.meal-total','$103')
  await p.locator('#appearance').click()
  await check('.set-mast','国家厨房')
  await click('.meal-actions .tonight-main')
  await check('.dining .order-line','干拌叻沙')
  await click('.order-edit')
  await check('.line-editor','干拌叻沙')
  await p.frameLocator(key).locator('#dn-note').fill('不加香菜')
  await p.locator('[data-size=duoFold]').click()
  await p.locator('[data-rotate]').click()
  await p.waitForFunction(()=>document.getElementById('hardware').dataset.device==='duoTurn')
  await p.locator('#appearance').click()
  await p.locator('#appearance').click()
  assert.equal(await p.frameLocator(key).locator('#dn-note').inputValue(),'不加香菜')
  await click('.swap-open')
  await check('.swap-panel','干拌叻沙')
  await click('.swap-panel header button')
  await check('.line-editor','干拌叻沙')
  assert.equal(await p.frameLocator(key).locator('#dn-note').inputValue(),'不加香菜')
  await p.locator('.mode [data-mode=tour]').click()
  assert.equal(await p.locator('#example-view').count(),0)
  assert.equal(await p.frameLocator('#webview').locator('body').getAttribute('data-screen'),'H01')
  assert.deepEqual(await p.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
  assert.deepEqual(errors,[])
  console.log('PASS archived offline dark drag, whole meal switch, portions, device and appearance change, swap cancellation, note and isolation')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,470));process.exitCode=1})
