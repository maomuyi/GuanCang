// Run against the packaged app or a single-file preview. All actions stay
// in a disposable offline context. No route or restaurant link is followed.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {resolve,join}=require('node:path')
const {pathToFileURL}=require('node:url')
const input=resolve(process.argv[2])
const preview=input.endsWith('.html')
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const page=await browser.newPage({locale:'zh-SG',offline:true,hasTouch:true,isMobile:!preview,
      viewport:preview?{width:1368,height:895}:{width:402,height:874}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    page.setDefaultTimeout(5000)
    await page.goto(pathToFileURL(preview?input:join(input,'V2/index.html')).href)
    if(preview){
      await page.locator('.case.ready').waitFor()
      const start=await page.locator('html').getAttribute('data-venue')
      if(start){
        const menu=page.frameLocator('#webview')
        await menu.locator('.salon-dock').waitFor()
        assert.equal(await menu.locator('.salon-intro h2').getAttribute('data-face'),start)
        await menu.locator('.topbar button').first().tap()
      }
    }
    else await page.addStyleTag({path:join(__dirname,'tools/preview/insets.css')})
    const app=preview?page.frameLocator('#webview'):page
    const read=fn=>app.locator('body').evaluate(fn)
    const tap=sel=>app.locator(sel).first().tap()
    const wait=ms=>page.waitForTimeout(ms)
    const end=()=>read(()=>scrollTo(0,document.documentElement.scrollHeight))
    const controls='.salon-detail-actions'
    const check=async(stage,last=false)=>{
      const r=await read(async()=>{
        await new Promise(requestAnimationFrame)
        const bounds=el=>el.getBoundingClientRect()
        const dock=document.querySelector('.salon-dock'), b=bounds(dock)
        const actions=document.querySelector('.salon-detail-actions')
        const hit=el=>{
          const r=bounds(el)
          return r.width>=43.9&&r.height>=43.9&&r.left>=-1&&r.right<=innerWidth+1&&
            el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }
        const refs=[...document.querySelectorAll('.salon-references a')]
        return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
          safe:parseFloat(getComputedStyle(dock).paddingBottom),
          below:innerHeight-bounds(actions).bottom,edge:innerHeight-b.bottom,
          bounce:getComputedStyle(document.documentElement).overscrollBehaviorY,
          controls:[...actions.children].map(hit),links:refs.every(el=>bounds(el).bottom<=b.top+1&&hit(el)),
          open:document.querySelector('.salon-facts').open}
      })
      const label=stage+' '+JSON.stringify(r)
      assert.equal(r.bounce,'none',label)
      assert(r.overflow<=1&&Math.abs(r.edge)<2&&Math.abs(r.below-r.safe)<2,label)
      assert.deepEqual(r.controls,[true,true,true],label)
      if(last)assert(r.links,label)
      return r
    }
    const active='.premiere[aria-hidden=false]'
    await page.emulateMedia({reducedMotion:'reduce'})
    for(let i=0;i<6&&await read(()=>current().p.focus!=='candle');i++)await tap(active+' .premiere-deal')
    await tap(active+' .premiere-action')
    assert.equal(await read(()=>guides.get(current().p.store).key),'candle')
    assert.equal((await check('first')).open,false)
    assert.equal(await app.locator('.salon-dishes .m-dish').count(),18)
    await read(()=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*.5))
    await check('middle')
    const y=await read(()=>scrollY)
    const saved=await app.locator(controls+' .salon-save').getAttribute('aria-pressed')
    await tap(controls+' .salon-save')
    assert.notEqual(await app.locator(controls+' .salon-save').getAttribute('aria-pressed'),saved)
    await tap(controls+' .salon-save')
    assert(Math.abs(await read(()=>scrollY)-y)<3)
    await tap(controls+' .salon-ask')
    assert.match(await app.locator('#assistant[open]').innerText(),/Candlenut/)
    await tap('#assistant .ai-close')
    await check('after advisor')
    await end()
    await check('end',true)
    await tap('.salon-address')
    assert.match(await app.locator('#picker[open] .directions-intro').innerText(),/17A Dempsey Road/)
    await tap('#picker .route-sheet header button')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await tap('.salon-facts summary')
    await wait(820)
    assert(await read(()=>{
      const group=document.querySelector('.salon-facts')
      return group.open&&group.getBoundingClientRect().bottom<=document.querySelector('.salon-dock').getBoundingClientRect().top+1
    }),'Opened notes are under the actions')
    const facts=await app.locator('.salon-facts').innerText()
    assert.match(facts,/Malcolm Lee[\s\S]*Ah-ma-kase[\s\S]*报价/)
    assert.doesNotMatch(facts,/花蟹咖喱|四角豆沙拉/)
    await end()
    await check('notes',true)
    await tap(controls+' .premiere-action')
    assert.equal(await read(()=>current().p.draft.store),'sg-candle-249676')
    await tap('#app>.topbar button')
    await wait(400)
    assert((await check('back')).open)
    console.log('PASS menu, pinned actions, favourite, advisor, directions, notes and plan return')
    await page.emulateMedia({reducedMotion:'reduce'})
    await read(()=>scrollTo(0,0))
    await tap('.salon-dishes .m-add')
    await check('with cart')
    await end()
    await check('cart at end',true)
    await tap('.salon-cart .menu-direct')
    assert.equal(await read(()=>current().id),'T01')
    if(!preview){
      for(const [width,height] of [[320,568],[466,678],[678,466],[951,669],[669,951],[430,1050]]){
        await page.setViewportSize({width,height})
        await page.evaluate(width=>{
          s.lang=width===320||width===951?'en':'zh'
          s.appearance=width%2?'cinema':'day'
          root('H01',{focus:width===430?'dempsey':'candle'},0)
        },width)
        await tap(active+' .premiere-action')
        await wait(100)
        await check('resized top')
        await end()
        await check('resized end',true)
      }
    }
    assert.deepEqual(errors,[])
    console.log('PASS receipt and footer hit targets, safe area and last link')
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,720));process.exitCode=1})
