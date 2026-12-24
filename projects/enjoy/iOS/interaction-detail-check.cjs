// Observe actual Web Animations on the current controls. No asset or timer stubs.
// The two paper readings below exercise the review UI with known low confidence.
const {webkit}=require('playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const media=require('./media-fixture.cjs')
const root=pathToFileURL(join(process.argv[2],'V2/index.html')).href
;(async()=>{
 const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 const errors=[]
 try{
  for(const reduced of [false,true]){
   const p=await browser.newPage({locale:'zh-SG',viewport:{width:390,height:844},isMobile:true,hasTouch:true,
     reducedMotion:reduced?'reduce':'no-preference',offline:true})
   p.setDefaultTimeout(7000)
   p.on('pageerror',e=>errors.push(e.message))
   await media.bridge(p)
   await p.clock.setFixedTime(new Date('2026-12-24T05:55:00Z'))
   await p.goto(root)
   const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
   const hit=sel=>p.locator(sel).first().tap()
   await p.evaluate(()=>{
     window.moments=[]
     new MutationObserver(rows=>{
       for(const row of rows)for(const node of row.addedNodes){
         if(node.matches?.('.price-guide,.cart-delta,.award-unlock,.dish-flight'))
           moments.push({name:node.className,text:node.textContent})
       }
     }).observe(document.body,{childList:true})
   })
   await tap('餐饮顾问')
   await p.fill('#dn-question','Odette 12月29日午餐，四位')
   await hit('.ai-send')
   await p.locator('.advice-view').waitFor()
   await p.fill('#dn-question','改到12月31日晚上七点半')
   const changed=await p.evaluate(()=>{
     document.querySelector('.ai-send').click()
     return [...document.querySelectorAll('.advice-value')].filter(el=>el.getAnimations()
       .some(a=>a.id==='request-change')).map(el=>el.dataset.fieldKey)
   })
   assert.deepEqual(changed,reduced?[]:['time'])
   assert.match(await p.innerText('.date-change'),/12月29日.*→.*12月31日/)
   await tap('关闭助手')
   await tap('食旅星图')
   await tap('记一顿')
   await p.fill('#meal-party-size','3')
   await hit('.meal-extras summary')
   await p.locator('.meal-extras textarea').first().fill('今晚吃的叻沙。')
   await hit('.sticky .primary')
   await p.locator('.visit-badges').waitFor()
   await p.waitForTimeout(750)
   assert.equal(await p.evaluate(()=>moments.filter(m=>m.name==='award-unlock').length),reduced?0:1)
   assert.equal(await p.locator('.award-unlock').count(),0)
   assert.equal(await p.evaluate(()=>s.seenAwards.length),3)
   await tap('回首页')
   await tap('拍菜单')
   await tap('试试这份菜单')
   const add=p.locator('.m-sheet-row [data-add]').first()
   await add.scrollIntoViewIfNeeded()
   await p.waitForTimeout(650)
   await add.evaluate(el=>{
     for(let i=0;i<5;i++)el.click()
     for(let i=0;i<2;i++)document.querySelector('.m-less').click()
   })
   await p.waitForTimeout(230)
   assert.equal(await p.evaluate(()=>table().items[0].qty),3)
   assert.deepEqual(await p.evaluate(()=>moments.filter(a=>a.name==='cart-delta').map(a=>a.text)),reduced?[]:['+3'])
   await hit('.table-receipt')
   await p.waitForTimeout(420)
   assert.equal(await p.locator('.cart-delta,.dish-flight').count(),0)
   await tap('关闭购物车')
   await tap('回首页')
   await tap('拍菜单')
   await media.upload(p)
   await p.evaluate(()=>{
     window.visionQueue=[[{text:'Soup S$95',confidence:.4,imageBand:[.35,.39]},
       {text:'Tea S$4',confidence:.5,imageBand:[.52,.56]}]]
   })
   await tap('识别菜单')
   await p.locator('#review-item-0.price-check').waitFor()
   assert.equal(await p.inputValue('#scan-0-price'),'')
   await p.fill('#scan-0-price','10')
   await p.check('#scan-0-verified')
   await p.locator('#review-item-1.price-check').waitFor()
   assert.equal(await p.inputValue('#scan-0-price'),'10')
   assert.equal(await p.evaluate(()=>document.activeElement.id==='scan-1-price'),false)
   if(reduced)assert.deepEqual(await p.evaluate(()=>moments),[])
   await p.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS typed field changes, one medal per save, rapid changes +5 −2, review focus, reduced motion')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
