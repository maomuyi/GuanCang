// Exercise the delivered file in an isolated WebKit profile. No device access.
const assert=require('node:assert/strict')
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve,join}=require('node:path')
const [file,out]=process.argv.slice(2)
;(async()=>{
 const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 const errors=[]
 try{
  const p=await browser.newPage({viewport:{width:1520,height:1020},locale:'zh-SG',hasTouch:true,offline:true,reducedMotion:'reduce'})
  p.setDefaultTimeout(5200)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(new URL(r.url()).hostname)})
  const app=p.frameLocator('#webview'),loc=s=>app.locator(s).first(),read=fn=>loc('body').evaluate(fn)
  const wait=()=>p.waitForTimeout(210)
  const shot=async key=>{if(out)await p.locator('#hardware').screenshot({path:join(out,key+'.png')})}
  const tap=async s=>{await loc(s).tap();await wait()}
  const name=async label=>{await app.getByRole('button',{name:label,exact:true}).first().tap();await wait()}
  const jump=async id=>{await p.locator('[data-directory]:visible').first().click();await p.locator('#routes [data-jump="'+id+'"]').click();await wait()}
  const mode=async id=>{
   await p.locator('[data-size='+(id==='duoTurn'?'duoFold':id.replace(/Turn$/,''))+']').click()
   if(id.endsWith('Turn'))await p.locator('[data-rotate]').first().click()
   await wait()
  }
  const checkTouch=async s=>{
   const box=await loc(s).evaluate(el=>{
    const r=el.getBoundingClientRect()
    return [r.top,r.bottom,innerHeight,el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
   })
   assert(box[0]>=-1&&box[1]<=box[2]+1&&box[3],s+' '+box)
  }
  await p.goto(pathToFileURL(resolve(file)).href,{timeout:35000})
  await p.locator('.case.ready').waitFor({timeout:25000})
  await jump('D02')
  for(const id of ['slab','slabMax','slabTurn','slabMaxTurn','duoFold','duoTurn','duoOpen','duoPort']){
   await mode(id)
   await shot('menu-'+id)
   for(const [step,i] of [0,1,2,3,4,5,4,3,2,1,0].entries()){
    assert.equal(await loc('.page-selector select').inputValue(),String(i))
    await checkTouch('.page-selector select')
    await checkTouch('.original-dock .m-main')
    if(i!==5)await checkTouch('.original-pages button:last-child')
    if(i!==0)await checkTouch('.original-pages button:first-child')
    if(i===1)await shot('page2-'+id)
    if(step<10)await name(step<5?'下一页':'上一页')
   }
   console.log('PASS menu',id)
  }
  await mode('duoOpen')
  await jump('Resume')
  await p.locator('#appearance').click();await wait()
  await shot('resume-light')
  const styles=await read(()=>[getComputedStyle(document.querySelector('.meal-return b')).color,document.documentElement.dataset.bars])
  assert.equal(styles[1],'dark');assert.notEqual(styles[0],'rgb(255, 255, 255)')
  await checkTouch('#current-meal .meal-return')
  await tap('#current-meal .meal-return')
  assert.equal(await read(()=>current().id),'T01')
  await mode('slab')
  await jump('L03')
  const pair=await read(()=>{const a=current().p.draft,d=dish(a.wish);return [a.store,d.store,d.kind,d.price]})
  assert.deepEqual(pair,['sg-jumbo-jr-058282','sg-jumbo-jr-058282','market',null])
  await shot('plan')
  assert.doesNotMatch(await loc('#app').innerText(),/河畔店|9\.00 \/ 100/)
  await jump('H02')
  assert.match(await loc('.filter-options').innerText(),/仅收录新加坡/)
  await name('东京');await tap('.filter-apply button')
  assert.match(await loc('#app').innerText(),/东京暂无门店目录/)
  await shot('city')
  await name('输入菜单')
  await loc('.manual-menu textarea').fill('Tea 3.50')
  await tap('.manual-menu button[type=submit]')
  await loc('#scan-0-price').waitFor()
  assert.equal(Number(await loc('#scan-0-price').inputValue()),3.5)
  await shot('manual')
  await jump('H02');await name('新加坡');await tap('.filter-apply button')
  console.log('PASS rail, plan, city and manual menu')
  await jump('M09');assert.match(await loc('#app').innerText(),/演示资料不参与同步/);await shot('cloud')
  await jump('M11');assert.match(await loc('#app').innerText(),/离线演示不连接/);await shot('updates')
  await jump('M06');assert.doesNotMatch(await loc('#app').innerText(),/打开系统设置/)
  await jump('M12');assert.match(await loc('#app').innerText(),/刷新/);await shot('privacy')
  await jump('F02');assert.match(await loc('#app').innerText(),/刷新后清空/)
  await loc('.review-paper textarea').fill('演示范围复验')
  await shot('draft');await name('存到发现')
  assert.match(await loc('#app').innerText(),/演示范围复验/)
  assert.match(await loc('#notice').innerText(),/刷新后清空/);await shot('save')
  await jump('C01');await shot('party')
  assert.doesNotMatch(await loc('#app').innerText(),/朋友扫码|可信 Wi-Fi|有效 2 小时/)
  await name('模拟邀请');await loc('.preview-guest button').waitFor();await shot('invite')
  await tap('.preview-guest button');await p.frameLocator('#guest').locator('#nick').waitFor()
  assert.deepEqual(await p.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
  assert.deepEqual(errors,[])
  console.log('PASS persistence, device boundaries and guest switch')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,780));process.exitCode=1})
