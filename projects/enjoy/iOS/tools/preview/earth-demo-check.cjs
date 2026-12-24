// Exercise the genuine exported UI and the sandbox channel, without sending
// a single request to Google. This is not a live imagery acceptance test.
const {chromium,webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve,join}=require('node:path')
const assert=require('node:assert/strict')
const chrome=process.argv.includes('--chrome')
const adapter=`
  class FixtureMap extends HTMLElement {
    constructor(options){
      super()
      this.setAttribute('data-mode',options.mode)
      Object.assign(this,options)
      this.setAttribute('data-start',JSON.stringify(options))
      setTimeout(()=>this.dispatchEvent(new Event('gmp-steadychange')),20)
    }
    flyCameraTo(flight){this.setAttribute('data-flight',JSON.stringify(flight));Object.assign(this,flight.endCamera)}
    stopCameraAnimation(){}
  }
  class FixturePin extends HTMLElement{
    constructor(data){super();this.textContent=data.label;this.setAttribute('data-label',data.label)}
  }
  class FixtureFace extends HTMLElement{constructor(data){super()}}
  customElements.define('fixture-map',FixtureMap)
  customElements.define('fixture-pin',FixturePin)
  customElements.define('fixture-face',FixtureFace)
  window.google={maps:{importLibrary:async key=>key==='maps3d'?
    {Map3DElement:FixtureMap,Marker3DInteractiveElement:FixturePin}:{PinElement:FixtureFace}}}
  window.loadGlobe()
`
;(async()=>{
 const b=await(chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
 try{
  const page=await b.newPage({viewport:{width:1650,height:1160},locale:'zh-SG',hasTouch:true})
  const requests=[],errors=[]
  let mode='ok'
  const token='ENJOY-LOCAL-FAKE-FOR-TEST-ONLY'
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'&&!/Failed to load resource|Load failed|err_failed|cancelled/i.test(e.text()))errors.push(e.text().slice(0,150))})
  page.setDefaultTimeout(6150)
  await page.route(/^https?:/,async route=>{
   const url=new URL(route.request().url())
   requests.push(url.origin+url.pathname)
   if(url.origin==='https://maps.googleapis.com'&&url.pathname==='/maps/api/js'&&url.searchParams.get('key')===token){
     return route.fulfill({contentType:'text/javascript',body:mode==='ok'?adapter:'window.gm_authFailure()'})
   }
   return route.abort()
  })
  await page.goto(pathToFileURL(resolve(process.argv[2])).href,{timeout:30000})
  const app=page.frameLocator('#webview'),q=s=>app.locator(s).first(),tap=s=>q(s).tap(),wait=ms=>page.waitForTimeout(ms)
  const read=fn=>q('body').evaluate(fn)
  const frame=app.frameLocator('.globe-viewport iframe'),map=frame.locator('fixture-map')
  const proof=async name=>{
    if(!process.env.EARTH_PROOF)return
    await wait(350)
    await page.screenshot({path:join(process.env.EARTH_PROOF,(chrome?'ch':'wk')+'-'+name+'.png'),clip:await page.locator('#hardware').boundingBox()})
  }
  await q('.earth-pin').waitFor()
  await proof('local')
  assert.equal(await read(()=>s.meals.length),13)
  const initial=await read(()=>JSON.stringify(s.meals))
  const fill=async()=>{
    await tap('.live-start')
    await q('#earth-demo-key').waitFor()
    await proof('key')
    await q('#earth-demo-key').fill(token)
    assert.equal(await q('.earth-connect .primary').isEnabled(),false)
    await tap('.confirm-demo input')
    await tap('.earth-connect .primary')
  }
  await tap('.live-start')
  await q('#earth-demo-key').fill('not-a-key')
  await tap('.earth-connect .confirm-demo input')
  await tap('.earth-connect .primary')
  await q('.demo-error').waitFor()
  await tap('.earth-connect header button')
  assert.equal(requests.length,0)
  await fill()
  await q('.globe-viewport[data-mounted=true]').waitFor()
  assert.equal(requests.length,1)
  assert.equal(await map.getAttribute('data-mode'),'SATELLITE')
  assert.equal(await q('.earth-ball,.earth-google,.native-map').count(),0)
  await proof('shell')
  const first=JSON.parse(await map.getAttribute('data-start'))
  assert(first.range>16000000)
  await frame.locator('fixture-pin').first().waitFor({state:'attached'})
  const visible=()=>frame.locator('fixture-pin').evaluateAll(els=>els.map(x=>x.dataset.label))
  assert((await visible()).some(l=>l.includes('中国')))
  assert.doesNotMatch((await visible()).join(' '),/云吞|榕荫|手记|2026/)
  await wait(350)
  const contains=await read(()=>document.documentElement.outerHTML)
  assert(!contains.includes(token))
  assert(!JSON.stringify(await page.context().storageState()).includes(token))
  const scoped=async (text,n)=>{
    const pin=frame.locator('fixture-pin').filter({hasText:text}).first()
    await pin.evaluate(el=>el.dispatchEvent(new Event('gmp-click')))
    await wait(360)
    assert.equal(await app.locator('.meal-album .journal-entry').count(),n)
  }
  await scoped('中国',6);await scoped('广东',4);await scoped('广州',3)
  await tap('[data-tier="0"]')
  await wait(470)
  // Drive the actual photo strip with touch in Chrome and a drag in
  // WebKit. Confirm that the viewport updates without changing the list.
  const active=q('.meal-album [aria-current=true]')
  const touch=chrome?await page.context().newCDPSession(page):null
  const swipe=async()=>{
    await active.scrollIntoViewIfNeeded()
    const r=await active.boundingBox()
    const y=r.y+r.height*.39,x=i=>r.x+r.width*(.8-.06*i)
    if(touch){
      const send=(type,i)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:i==null?[]:[{x:x(i),y,id:1}]})
      await send('touchStart',0)
      for(let i=1;i<=10;i++)await send('touchMove',i)
      await send('touchEnd')
    }else{
      await page.mouse.move(x(0),y)
      await page.mouse.down()
      await page.mouse.move(x(10),y,{steps:10})
      await page.mouse.up()
    }
    await wait(410)
  }
  await swipe()
  assert.match(await q('.globe-subject').innerText(),/仅定位到广州/)
  await swipe()
  const flight=JSON.parse(await map.getAttribute('data-flight'))
  assert.equal(flight.endCamera.center.lat,1.283)
  assert(flight.endCamera.range<500&&flight.endCamera.tilt>40)
  assert.notEqual(flight.endCamera.altitudeMode,'CLAMP_TO_GROUND')
  assert.equal(requests.length,1,'Do not reload Maps on every photo')
  const vertical=async direction=>{
    const r=await active.boundingBox()
    const delta=await active.evaluate((el,sign)=>
      (sign>0?el.nextElementSibling:el.previousElementSibling).offsetTop-el.offsetTop,direction)
    await page.mouse.move(r.x+r.width*.5,r.y+r.height*.45)
    await page.mouse.wheel(0,delta)
    await wait(480)
  }
  await vertical(1)
  assert.equal(await active.getAttribute('data-position'),'4 / 13')
  const moved=JSON.parse(await map.getAttribute('data-flight'))
  assert.notDeepEqual(moved.endCamera.center,flight.endCamera.center)
  await vertical(-1)
  assert.equal(await active.getAttribute('data-position'),'3 / 13')
  assert.deepEqual(JSON.parse(await map.getAttribute('data-flight')).endCamera.center,flight.endCamera.center)
  assert.equal(requests.length,1)
  assert.equal(await q('.globe-viewport iframe').evaluate(el=>el.sandbox.contains('allow-scripts')&&!el.sandbox.contains('allow-same-origin')),true,'Google script must be isolated from the journal')
  await proof('after-photo')
  const movable=await read(()=>!!document.body.moveBefore)
  const focus=await read(()=>current().p.earthPhoto)
  await tap('.globe-subject')
  await q('.meal-point').waitFor()
  assert.equal(await read(()=>current().p.meal),focus)
  await tap('.meal-point')
  await q('.globe-viewport[data-mounted=true]').waitFor()
  assert.equal(await read(()=>current().p.earthPhoto),focus)
  assert.equal(requests.length,movable?1:2,'Short trips to a visit reuse the active map when supported')
  await tap('.earth-share')
  await q('.earth-paper canvas').waitFor()
  assert.equal(await q('.earth-paper iframe').count(),0)
  await tap('.topbar button[onclick="back()"]')
  await q('.globe-viewport[data-mounted=true]').waitFor()
  assert.equal(requests.length,movable?1:3)
  await map.evaluate(el=>{
    el.dispatchEvent(new Event('pointerdown'))
    el.center={lat:23.1291,lng:113.2644};el.range=25000
    el.dispatchEvent(new Event('gmp-rangechange'))
  })
  await wait(410)
  assert.equal(await app.locator('.meal-album .journal-entry').count(),3)
  await tap('.earth-levels .plain')
  await tap('.earth-about .earth-link')
  await q('.earth-ball').waitFor()
  assert.equal(await read(()=>window.enjoyGlobeDemo.enabled()),false)
  mode='unavailable'
  await fill()
  await q('.live-start').waitFor()
  assert.equal(requests.length,movable?2:4)
  assert.equal(await read(()=>window.enjoyGlobeDemo.enabled()),false)
  assert.equal(await read(()=>JSON.stringify(s.meals)),initial)
  assert.equal(await q('.globe-viewport iframe').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS',chrome?'Chrome':'WebKit','unbilled demo gate, isolated transport double, one map, city and venue flow, manual gestures, zero persistence, fallback')
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,740));process.exitCode=1})
