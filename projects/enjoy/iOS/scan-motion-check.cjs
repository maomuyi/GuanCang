// These WebKit tests exercise the interactive renderer. Camera, Translation
// and ImageCreator are fixtures here; system Vision runs in the iOS harness.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const url=pathToFileURL(join(process.argv[2],'V2/index.html')).href
;(async()=>{
 const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 const errors=[]
 async function open(mode){
  const p=await b.newPage({viewport:{width:402,height:874},locale:'zh-CN',
    isMobile:true,hasTouch:true,reducedMotion:mode==='reduce'?'reduce':'no-preference'})
  p.setDefaultTimeout(6400)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,75))})
  await p.addInitScript(type=>{
   window.enjoyRehearsal=true
   window.probe={actions:[],unavailable:false}
   if(type==='flat'){
    const context=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
     if(/^webgl/.test(kind))return null
     return context.call(this,kind,...args)
    }
   }
   if(type==='reduce'){
    window.enjoyMenuTranslation=true
    window.enjoyLocalArtwork=true
    window.webkit={messageHandlers:{enjoyMedia:{postMessage:async message=>{
     const {action}=message
     if(action==='translateMenu'){
      probe.actions.push(message)
      if(probe.pause)await new Promise(resolve=>{probe.resume=resolve})
      return probe.unavailable?{installed:false}:{installed:true,lines:message.lines.map(()=>'茶香烤梨')}
     }
     if(action==='illustrateDish'){
      probe.actions.push(message)
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=44
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#e8c86b'
      ctx.fillRect(0,0,44,44)
      await new Promise(r=>setTimeout(r,230))
      return canvas.toDataURL('image/jpeg',.82)
     }
     return null
    }}}}
   }
  },mode)
  await p.goto(url)
  await p.locator('.tonight-top .scan-entry').tap()
  await p.locator('.rehearsal-lens img').evaluate(x=>x.decode())
  return p
 }
 async function hold(p,selector){
  const box=await p.locator(selector).boundingBox()
  await p.mouse.move(box.x+box.width*.43,box.y+box.height*.5)
  await p.mouse.down()
  await p.waitForSelector(selector+'.show-paper')
  await p.waitForTimeout(160)
  assert.equal(await p.locator(selector+' .live-labels').evaluate(x=>getComputedStyle(x).opacity),'0')
  await p.mouse.up()
  await p.waitForTimeout(185)
  assert.equal(await p.locator(selector+' .live-labels').evaluate(x=>getComputedStyle(x).opacity),'1')
 }
 try{
  for(const mode of (process.env.SCAN_MODES||'auto,flat,reduce').split(',')){
   const p=await open(mode)
   const select=q=>p.locator(q).first()
   const run=fn=>p.evaluate(fn)
   await select('.capture-camera').tap()
   if(mode!=='reduce'){
    await select('.scan-optics').waitFor()
    assert(!/\d+%/.test(await select('.scan-progress').innerText()))
    if(mode==='flat')assert(await select('.scan-optics').evaluate(x=>x.classList.contains('use-fallback')))
    await select('.scan-cancel').tap()
    await select('.read-menu').waitFor()
    assert.deepEqual(await run(()=>[current().id,current().p.processing,current().p.shots.length]),['X03',false,1])
    assert.equal(await p.locator('.scan-optics').count(),0)
    await select('.read-menu').tap()
   }
   await select('.scan-summary').waitFor()
   if(mode==='reduce')assert.equal(await p.locator('.scan-optics').count(),0)
   assert.equal(await run(()=>current().id),'D01')
   await select('.scan-original-link').tap()
   assert.equal(await p.locator('.scan-optics').count(),0)
   const before=await run(()=>store(current().p.store).scan.shots[0].rows.map(x=>[x.en,x.price]))
   assert.equal(before.length,5)
   const pairs=()=>p.locator('#original-paper .paper-line').evaluateAll(rows=>rows.map(row=>[
     row.firstElementChild.firstChild.textContent,row.querySelector('small')?.textContent,row.querySelector('b').textContent]))
   const expected=['海鲜叻沙','椰浆鸡饭','鸡肉沙爹','仁当牛肉','冰柠檬茶']
     .map((name,i)=>[name,before[i][0],'$'+Number(before[i][1]).toFixed(2)])
   assert.deepEqual(await pairs(),expected)
   assert.equal(await p.locator('#original-paper b').count(),5)
   assert.doesNotMatch(await select('#original-paper').innerText(),/未绑定门店/)
   await select('.original-page').tap()
   assert.equal(await p.locator('.menu-zoom .paper-line small').count(),5)
   await select('.menu-zoom').tap()
   assert.match(await select('.menu-zoom').innerText(),/海鲜叻沙[\s\S]*Seafood Laksa/)
   await select('.viewer-toggle').tap()
   await select('.menu-zoom img').waitFor()
   await select('.viewer-toggle').tap()
   assert.equal(await p.locator('.menu-zoom .paper-line small').count(),5)
   await run(()=>back())
   await p.locator('#picker .menu-viewer').waitFor({state:'detached'})
   await select('.original-dock .m-main').tap()
   await select('.scan-original img').waitFor()
   await select('.translate-photo').tap()
   await select('.original-page .live-labels').waitFor()
   const ink=await run(()=>{
    const canvas=document.querySelector('.live-labels')
    const left=Math.ceil(canvas.width*462/640)
    const pixels=(x,n)=>canvas.getContext('2d').getImageData(x,0,n,canvas.height).data.some(v=>!!v)
    return [pixels(0,left),pixels(left,canvas.width-left),document.querySelector('.original-page').getAttribute('aria-description')]
   })
   assert(ink[0] && !ink[1],'labels must never cover the printed prices')
   assert.match(ink[2],/海鲜叻沙/)
   await hold(p,'.original-page')
   assert.equal(await run(()=>picker.open),false)
   const targets=p.locator('.caption-links button')
   assert.equal(await targets.count(),5)
   const chosen=await targets.nth(1).getAttribute('data-dish')
   await targets.nth(1).tap()
   assert.deepEqual(await run(()=>[current().id,current().p.dish,current().p.fromPhoto]),['D03',chosen,true])
   assert.match(await select('.dish-heading').innerText(),/椰浆鸡饭/)
   await run(()=>back())
   await select('.live-labels').waitFor()
   assert.equal(await run(()=>current().p.annotation),true)
   await p.setViewportSize({width:678,height:466})
   await p.waitForTimeout(285)
   assert.equal(await targets.count(),0,'skip rows too close for separate hits')
   const rail=p.locator('.caption-rail button')
   assert.equal(await rail.count(),5)
   await rail.first().tap()
   assert.equal(await run(()=>current().id),'D03')
   await run(()=>back())
   await p.setViewportSize({width:402,height:874})
   await p.locator('.caption-rail').waitFor({state:'hidden'})
   await targets.first().waitFor()
   await select('.original-page img').evaluate(x=>x.decode())
   await select('.original-page').tap()
   await select('.menu-zoom .live-labels').waitFor()
   await select('.menu-zoom').tap()
   assert(await select('.menu-zoom').evaluate(n=>n.classList.contains('magnified')))
   await hold(p,'.menu-zoom')
   const place=()=>run(()=>{const v=picker.querySelector('.menu-viewport');return [v.scrollTop,v.scrollLeft,v.firstElementChild.style.transform]})
   const anchor=await place()
   await select('.viewer-toggle').tap()
   assert.equal(await p.locator('.menu-zoom .live-labels').count(),0)
   assert.deepEqual(await place(),anchor)
   await select('.viewer-toggle').tap()
   await select('.menu-zoom .live-labels').waitFor()
   assert.deepEqual(await place(),anchor)
   await run(()=>back())
   await p.locator('#picker .menu-viewer').waitFor({state:'detached'})
   assert.deepEqual(await run(()=>store(current().p.store).scan.shots[0].rows.map(x=>[x.en,x.price])),before)
   await select('.translate-photo').tap()
   assert.equal(await p.locator('.live-labels').count(),0)
   console.log('PASS',mode,'scan, interruption, original comparison, price pixels, zoom and return')
   if(mode!=='reduce'){await p.close();continue}
   assert.deepEqual(await run(()=>probe.actions),[])
   await run(()=>{s.lang='en';render()})
   assert.equal(await select('.translate-photo').innerText(),'Show Chinese')
   await select('.original-dock .m-main').tap()
   assert.deepEqual(await pairs(),expected.map(([zh,en,price])=>[en,zh,price]))
   await select('.original-dock .m-main').tap()
   await select('.translate-photo').tap()
   await select('.live-labels').waitFor()
   assert.match(await select('.original-page').getAttribute('aria-description'),/海鲜叻沙/)
   await select('.translate-photo').tap()
   await run(()=>{s.lang='zh';render()})
   const english=await run(()=>mn.scanLabel({en:'海鲜叻沙',name:'海鲜叻沙'},'en'))
   assert.equal(english,'Seafood Laksa')
   assert.deepEqual(await run(()=>probe.actions),[])
   await run(()=>{
    const row=store(current().p.store).scan.shots[0].rows[0]
    row.en=row.name='Orchard roasted pear in tea'
    probe.unavailable=true
   })
   await select('.translate-photo').tap()
   await select('.live-labels').waitFor()
   assert.doesNotMatch(await select('.original-page').getAttribute('aria-description'),/茶香烤梨/)
   const message=await run(()=>probe.actions.at(-1))
   assert.deepEqual(message,{action:'translateMenu',source:'en',target:'zh-Hans',lines:['Orchard roasted pear in tea']})
   await select('.translate-photo').tap()
   await run(()=>{probe.unavailable=false;probe.pause=true})
   await select('.translate-photo').tap()
   await p.waitForFunction(()=>!!probe.resume)
   await select('.original-dock .m-main').tap()
   await run(()=>{probe.pause=false;probe.resume()})
   await p.waitForTimeout(80)
   assert.equal(await p.locator('.live-labels').count(),0)
   assert.equal(await run(()=>current().p.cn),true)
   await select('.original-dock .m-main').tap()
   await select('.translate-photo').tap()
   await select('.live-labels').waitFor()
   assert.match(await select('.original-page').getAttribute('aria-description'),/茶香烤梨/)
   await select('.original-dock .m-main').tap()
   assert.deepEqual((await pairs())[0],['茶香烤梨','Orchard roasted pear in tea','$14.00'])
   await select('.original-dock .m-main').tap()
   await select('.translate-photo').tap()
   await select('.live-labels').waitFor()
   await select('.translate-photo').tap()
   await select('.translate-photo').tap()
   assert.equal(await run(()=>probe.actions.length),3)
   console.log('PASS unavailable language, stale result, explicit retry, local translation reuse')
   await run(()=>{
    const at=current().p,rows=store(at.store).scan.shots[0].rows
    rows.shift()
    Object.assign(at,{originPage:0,line:2})
    Object.assign(rows[0],{en:'海鲜叻沙',name:'海鲜叻沙'})
    Object.assign(rows[1],{name:'沙爹鸡串',price:11.80})
    Object.assign(rows[2],{en:'Special of the day',name:'Special of the day',price:null,uncertain:true})
    Object.assign(rows[3],{en:'Tea with dessert pear',name:'Tea with dessert pear',imageBand:null})
    probe.pause=true;delete probe.resume
   })
   await select('.original-dock .m-main').tap()
   await p.waitForFunction(()=>!!probe.resume)
   assert.deepEqual((await pairs()).slice(0,3),[
    ['海鲜叻沙','Seafood Laksa','$12.00'],['沙爹鸡串','Chicken Satay','$11.80'],['Special of the day',undefined,'待询价']])
   assert.match(await select('.paper-line.m-original-focus').innerText(),/沙爹鸡串/)
   await select('.original-page').tap()
   await run(()=>{probe.pause=false;probe.resume()})
   await p.waitForFunction(()=>document.querySelector('#preview-paper')?.innerText.includes('茶香烤梨'))
   assert.deepEqual((await pairs())[3],['茶香烤梨','Tea with dessert pear','$4.00'])
   assert.deepEqual(await run(()=>probe.actions.at(-1).lines),['Tea with dessert pear'])
   await run(()=>back())
   await p.locator('#picker .menu-viewer').waitFor({state:'detached'})
   console.log('PASS reverse lookup, corrected row focus, uncertain price and late bilingual result without coordinates')
   const item=await run(()=>{
    // All published menus now have art. Exercise the on-device fallback
    // with an unillustrated local addition to the scanned menu.
    const d={id:'local-test-pear',store:current().p.store,en:'Orchard roasted pear in tea',
      name:'茶香烤梨',category:'甜品',price:14,img:''}
    s.extraDishes.push(d)
    if(menuPhoto(d))throw Error('Expected an unpublished dish without artwork')
    go('D03',{store:d.store,dish:d.id})
    return {id:d.id,venue:d.store,en:d.en||d.name}
   })
   assert.equal(await run(()=>probe.actions.length),4)
   await select('.local-art').tap()
   await select('.image-working').waitFor()
   await select('.dish-lead .m-hero img').waitFor()
   const created=await run(()=>probe.actions.filter(a=>a.action==='illustrateDish'))
   assert.deepEqual(created,[{action:'illustrateDish',dish:item.en}])
   const reused=await p.evaluate(async item=>{
    const d=dish(item.id),same={...d,store:'different-restaurant',id:'same-dish-test'}
    const entry=await artLibrary.obtain(same,()=>{throw Error('a repeated dish triggered generation')})
    return [!!entry?.src,entry.src===menuPhoto(d).src,entry.temporary||false]
   },item)
   assert.deepEqual(reused,[true,true,false])
   await p.reload()
   await p.evaluate(item=>go('D03',{store:item.venue,dish:item.id}),item)
   await select('.dish-lead .m-hero img').waitFor()
   assert.equal(await p.locator('.local-art').count(),0)
   assert.deepEqual(await run(()=>probe.actions),[])
   console.log('PASS explicit device artwork and cross-restaurant reuse after reload')
   await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack||e.message);process.exitCode=1})
