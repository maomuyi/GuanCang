// Run against a V2 source folder's parent, a packaged .app, or the standalone HTML.
// All reservations stay inside a disposable offline WebKit context.
const assert=require('node:assert/strict')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {mkdirSync}=require('node:fs')
const {webkit}=require('playwright')
const input=resolve(process.argv[2]||__dirname),shell=input.toLowerCase().endsWith('.html')
const url=pathToFileURL(shell?input:join(input,'V2/index.html')).href
const output=process.argv[3]
if(output)mkdirSync(output,{recursive:true})
;(async()=>{
 const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 const errors=[]
 async function visit(name,job){
  const p=await b.newPage({locale:'zh-SG',timezoneId:'Asia/Singapore',offline:true,reducedMotion:'reduce',
   hasTouch:true,isMobile:!shell,viewport:shell?{width:1480,height:1010}:{width:402,height:874}})
  const screen=shell?p.frameLocator('#webview'):p
  const first=sel=>screen.locator(sel).first(),read=fn=>first('body').evaluate(fn)
  const tap=async el=>{await el.tap();await p.waitForTimeout(95)}
  const button=label=>tap(screen.getByRole('button',{name:label,exact:true}).first())
  const ask=async q=>{await first('#dn-question').fill(q);await tap(first('.ai-send'));await first('.advice-view').waitFor()}
  const search=async q=>{await first('input[name=q]').fill(q);await first('input[name=q]').press('Enter');await p.waitForTimeout(220)}
  const shot=async label=>{
   if(!output)return
   await p.waitForTimeout(250)
   await (shell?p.locator('.case'):p).screenshot({path:join(output,name+'-'+label+'.png')})
  }
  const quote=()=>read(()=>{const a=current().p.draft
   return [+a.count,+a.children||0,+a.reception.vegetarian,hosting.quote(a)?.amount??null]})
  const enterPlan=async()=>{await tap(first('[data-cmd=plan]'));await first('#plan-count').waitFor()}
  const note=async()=>{await tap(first('.host-enquiry summary'));return first('.host-enquiry p').innerText()}
  p.setDefaultTimeout(5500)
  p.on('pageerror',e=>errors.push(name+': '+e.message))
  await p.route(/^https?:/,r=>r.abort())
  await p.clock.setFixedTime(new Date('2026-12-25T09:30:00Z'))
  try{
   await p.goto(url,{timeout:30000})
   if(shell)await p.locator('.case.ready').waitFor({timeout:30000})
   else await p.addStyleTag({content:':root{--safe:62px;--bottom:34px;font-size:17px}'})
   await first('.premiere[aria-hidden=false]').waitFor()
   await job({p,screen,first,read,tap,button,ask,search,enterPlan,quote,note,shot})
   console.log('PASS',name)
  }catch(e){
   console.error('FAIL',name,e.message.slice(0,320))
   errors.push(name+': '+e.message.slice(0,320))
   await shot('failure').catch(()=>{})
  }finally{await p.close()}
 }
 try{
  for(const route of ['calendar','details'])await visit('01-'+route,async({p,first,button,tap,search,quote,shot})=>{
   await button('搜索餐厅');await search('Odette 明晚四位，一位吃素')
   await tap(first('.salon-result'))
   const veg='.salon-course:has-text("Nature & Découverte")'
   if(route==='calendar')await tap(first(veg+' .salon-fast'))
   else{await tap(first(veg+' .salon-menu-item'));await button('按这份安排')}
   assert.deepEqual(await quote(),[4,0,1,1892])
   assert.match(await first('.host-quote').innerText(),/Épicure × 3.*Nature & Découverte × 1/s)
   await shot('mixed')
   const select=first('.host-courses select')
   const target=await first('.host-courses option:has-text("Nature & Découverte")').getAttribute('value')
   for(const accept of [false,true]){
    let message
    p.once('dialog',d=>{message=d.message();return accept?d.accept():d.dismiss()})
    await select.selectOption(target)
    assert.match(message,/4 份.*1592.*300/)
    assert.deepEqual(await quote(),accept?[4,0,4,1592]:[4,0,1,1892])
   }
  })
  await visit('02-date',async({first,read,button,search,tap,shot})=>{
   await button('搜索餐厅');await search('Odette 2月30日晚七点，四位')
   if(await read(()=>current().id)==='H04')await tap(first('.salon-result'))
   assert.match(await first('#app').innerText(),/日期待确认/)
   await button('安排用餐');await shot('pending')
   const plans=await read(()=>s.plans.length)
   await button('增加人数');await button('给客人看');await button('保存计划')
   assert.deepEqual(await read(()=>[current().id,s.plans.length]),['L03',plans])
   assert.equal(await first('.host-enquiry').count(),0)
   await tap(first('.calendar-leaf[data-date="2026-12-26"]'))
   await button('给客人看')
   assert.match(await first('.guest-invite').innerText(),/12月26日.*19:00/s)
   await shot('corrected')
   const days=await read(()=>['2028年2月29日','2027年2月29日','1月5号'].map(day=>{const r=parseRequest(day);return r.dateUnconfirmed?'invalid':r.day}))
   assert.deepEqual(days,['2028-02-29','invalid','2027-01-05'])
  })
  await visit('03-kids',async({button,ask,first,enterPlan,quote,shot})=>{
   await button('餐饮顾问')
   await ask('Odette 明晚四位');await ask('再加一个孩子')
   assert.match(await first('.advice-brief').innerText(),/5 人.*1 名儿童/)
   await ask('不带孩子了');await shot('cancel')
   assert.match(await first('.advice-brief').innerText(),/4 人/)
   assert.match(await first('.advice-reason').innerText(),/取消儿童席位.*4 位成人/)
   assert.doesNotMatch(await first('.advice-view').innerText(),/蛋糕|72 小时|10 岁/)
   assert.match(await first('.estimate').innerText(),/1992/)
   await ask('再加一个孩子');await ask('五位都是成人')
   await enterPlan();assert.deepEqual(await quote(),[5,0,0,2490])
  })
  await visit('03-clarify',async({button,ask,first,enterPlan,quote})=>{
   await button('餐饮顾问')
   await ask('Odette 明晚四位');await ask('再加一个孩子');await ask('没有小孩')
   assert.match(await first('.advice-view').innerText(),/一共几位/)
   assert.equal(await first('.estimate').count(),0)
   await ask('4');await enterPlan()
   assert.deepEqual(await quote(),[4,0,0,1992])
  })
  await visit('04-20-budget',async({first,button,search,shot})=>{
   await button('搜索餐厅')
   await search('Odette 明晚两大一小，总预算1100新币')
   assert.match(await first('.salon-result').innerText(),/成人小计.*996.*儿童.*税费/)
   assert.doesNotMatch(await first('#app').innerText(),/已超出|366\.67/)
   await shot('family')
   await search('Odette 两大一小，总预算1100新币')
   assert.match(await first('.salon-result').innerText(),/成人小计.*儿童.*税费/)
   await search('Odette 明晚四位 一位吃素 人均420新币')
   assert.match(await first('.salon-results').innerText(),/1892.*已超出.*212/s)
   assert.equal(await first('.salon-result').count(),0)
   await shot('mixed')
   await search('Odette 明晚四位 一位吃素 人均473新币')
   assert.match(await first('.salon-result').innerText(),/1892/)
  })
  await visit('07-all',async({first,button,ask,enterPlan,quote,note,shot})=>{
   await button('餐饮顾问');await ask('Odette 明晚六位，都吃素')
   await ask('改为四位，时间推迟半小时')
   assert.match(await first('.advice-brief').innerText(),/19:30.*4 人.*4 位素食/)
   await shot('smaller');await enterPlan()
   assert.deepEqual(await quote(),[4,0,4,1592])
   await button('增加人数');await button('增加人数')
   assert.deepEqual(await quote(),[6,0,6,2388])
   await button('减少素食人数')
   assert.deepEqual(await quote(),[6,0,5,2488])
   const letter=await note()
   assert.match(letter,/5 位吃素.*1 × Épicure.*5 × Nature & Découverte/s)
   await first('.host-enquiry').evaluate(el=>el.scrollIntoView({block:'center'}))
   await shot('aligned')
  })
  await visit('07-fixed',async({first,button,ask})=>{
   await button('餐饮顾问');await ask('Odette 明晚六位，其中五位吃素');await ask('改成四位')
   assert.match(await first('.advice-view').innerText(),/素食人数超过/)
   assert.equal(await first('[data-cmd=plan]').count(),0)
  })
  for(const via of ['search','advisor'])await visit('08-'+via,async({first,read,button,ask,search,tap,enterPlan,quote,shot})=>{
   const q='Odette 明天上午九点 三位'
   if(via==='search'){
    await button('搜索餐厅');await search(q)
    if(await read(()=>current().id)==='H04'){
     assert.match(await first('.salon-results').innerText(),/09:00.*时段.*确认/s)
     await tap(first('.salon-result'))
    }
    assert.equal(await first('.salon-menu-item').count(),0)
    assert.equal(await first('.salon-chapters').count(),0)
    await shot('restaurant');await button('安排用餐')
   }else{
    await button('餐饮顾问');await ask(q)
    assert.match(await first('.advice-view').innerText(),/09:00.*时段.*确认/s)
    assert.equal(await first('.estimate').count(),0)
    await shot('no-quote');await enterPlan()
   }
   assert.deepEqual(await quote(),[3,0,0,null])
   assert.equal(await first('input[type=time]').inputValue(),'09:00')
   assert.match(await first('.host-plan').innerText(),/时段.*确认/)
   await shot('host');await button('给客人看')
   assert.match(await first('.guest-invite').innerText(),/09:00/)
  })
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
