// Browser-only rehearsal data. The real menu, options and table callbacks run unchanged.
const {webkit,chromium}=require('playwright')
const assert=require('node:assert/strict')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const file=resolve(process.argv[2]),html=file.endsWith('.html'),chrome=process.argv.includes('--chrome')
;(async()=>{
  const b=chrome?await chromium.launch({channel:'chrome'}):await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const p=await b.newPage({hasTouch:true,locale:'zh-SG',offline:true,reducedMotion:'no-preference',
      viewport:html?{width:1520,height:1140}:{width:402,height:874}})
    p.setDefaultTimeout(5200)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    if(!html)await p.addInitScript(()=>window.enjoyRehearsal=true)
    await p.goto(pathToFileURL(html?file:join(file,'V2/index.html')).href,{timeout:30000})
    if(html)await p.locator('#hardware.ready').waitFor()
    const f=html?p.frameLocator('#webview'):p,q=s=>f.locator(s).first()
    const read=(fn,o)=>q('body').evaluate(fn,o),tap=s=>q(s).tap(),wait=ms=>p.waitForTimeout(ms)
    const show=async store=>{
      await read((_,store)=>root('D01',{store},0),store)
      await wait(370)
    }
    const aim=async selector=>{
      await q(selector).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
      await wait(200)
    }
    const none=async()=>{
      await wait(80)
      assert.equal(await f.locator('.dish-flight').count(),0)
    }
    const flight=async()=>{
      const layer=q('body>.dish-flight')
      await layer.waitFor({state:'attached',timeout:1250})
      assert(await layer.evaluate(el=>getComputedStyle(el).pointerEvents==='none'&&
        el.getAttribute('aria-hidden')==='true'&&el.width>0&&el.height>0))
    }
    await show('bay')
    const plus='[data-add=bay-nasi]'
    await aim(plus)
    const y=await read(()=>scrollY)
    await tap(plus);await flight()
    await read(()=>{for(let i=0;i<3;i++)document.querySelector('[data-add=bay-nasi]').click()})
    assert.equal(await f.locator('body>.dish-flight').count(),1)
    assert.equal(await q('.cart-icon [data-value]').innerText(),'4')
    assert.equal(await read(()=>table().items[0].qty),4)
    assert(Math.abs(await read(()=>scrollY)-y)<2)
    await tap('.table-receipt');await none()
    await tap('.cart-collapse')
    await wait(330)
    await tap('.m-less');await none()
    const option='[data-add=bay-beef]'
    await aim(option);await tap(option);await none()
    assert(await q('#m-submit').isDisabled())
    await tap('#options header button');await wait(300);await none()
    await tap(option)
    await q('#options [name=size]').check()
    await tap('#m-submit');await flight()
    await q('body>.dish-flight').waitFor({state:'detached'})
    assert.equal(await read(()=>table().items.find(i=>i.dish==='bay-beef').qty),1)
    await read(()=>go('D03',{dish:'bay-laksa',store:'bay'}))
    await wait(430)
    await tap('.dish-dock .m-main');await flight()
    await read(()=>back());await none()
    // Refusal, missing art and reduced motion must not draw any copied picture.
    await aim(plus)
    const count=await read(()=>table().items[0].qty)
    await read(()=>{window.previousCheck=window.beforeAdd;window.beforeAdd=()=>false})
    await tap(plus);await none()
    assert.equal(await read(()=>table().items[0].qty),count)
    await read(()=>{
      window.beforeAdd=window.previousCheck
      document.querySelector('[data-motion-key=dish-bay-nasi] img').remove()
    })
    await tap(plus);await none()
    assert.equal(await read(()=>table().items[0].qty),count+1)
    if(!html)await p.setViewportSize({width:320,height:568})
    await show('sg-dtf-238859')
    await aim('.m-dish .m-add');await tap('.m-dish .m-add');await flight()
    await p.emulateMedia({reducedMotion:'reduce'})
    await none()
    await tap('.m-dish .m-add');await none()
    assert.equal(await read(()=>table().items[0].qty),2)
    await p.emulateMedia({reducedMotion:'no-preference'})
    if(!html)await p.setViewportSize({width:951,height:669})
    await read(()=>{s.appearance='day'})
    await show('sg-sukiya-038983')
    await aim('.portion-option .m-add')
    await tap('.portion-option .m-add');await flight()
    await read(()=>root('M01'));await none()
    assert.deepEqual(errors,[])
    if(html)assert.deepEqual(await p.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    console.log('PASS',chrome?'Chrome':'WebKit',html?'HTML':'V2','menu and detail launches, rapid taps, options, veto, missing art, portions, reduced motion and cleanup')
  }finally{await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,770));process.exitCode=1})
