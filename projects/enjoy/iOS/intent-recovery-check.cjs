// Exercise the actual search, consultation, plan, saved table and app storage in
// disposable WebKit profiles. No device library, network or external invitation.
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {webkit}=require('playwright')
const entry=pathToFileURL(join(process.argv[2]||__dirname,'V2/index.html')).href
;(async()=>{
 const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 const errors=[]
 const open=async(width=390,height=844)=>{
  const p=await browser.newPage({locale:'zh-SG',timezoneId:'Asia/Singapore',viewport:{width,height},
    hasTouch:true,isMobile:true,offline:true,reducedMotion:'reduce'})
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(5000)
  await p.clock.setFixedTime(new Date('2026-12-24T05:55:00Z'))
  await p.goto(entry)
  const tap=sel=>p.locator(sel).first().tap(),button=name=>p.getByRole('button',{name,exact:true}).first().tap()
  const ask=async text=>{await p.fill('#dn-question',text);await tap('.ai-send')}
  return {p,tap,button,ask}
 }
 try{
  {
   const {p,button,ask,tap}=await open()
   await button('餐饮顾问')
   assert.equal(await p.locator('.ai-mic:visible').count(),0,'Web with no speech bridge is text only')
   const times=await p.evaluate(()=>['中午十二点','中午一点半','午餐两点','午餐十一点半','明早九点','今晚七点','9 am','12 am','1 pm']
    .map(text=>journalInput.clockOf(text,undefined,'dinner')))
   assert.deepEqual(times,['12:00','13:30','14:00','11:30','09:00','19:00','09:00','00:00','13:00'])
   await ask('Odette 明晚两位')
   await ask('改到七点半')
   assert.match(await p.innerText('.advice-brief'),/19:30/)
   await ask('改到明早九点')
   assert.match(await p.innerText('.advice-brief'),/09:00/)
   await tap('[data-cmd=plan]')
   assert.equal(await p.inputValue('input[type=time]'),'09:00')
   await button('给客人看')
   assert.match(await p.innerText('.guest-invite'),/12月25日.*09:00/s)
   await p.close()
  }
  {
   const {p,button,ask,tap}=await open()
   await button('餐饮顾问')
   await ask('Odette 明天中午一点半，四位')
   assert.match(await p.innerText('.advice-brief'),/13:30/)
   await tap('[data-cmd=plan]')
   assert.equal(await p.inputValue('input[type=time]'),'13:30')
   await button('给客人看')
   assert.match(await p.innerText('.guest-invite'),/12月25日.*13:30/s)
   await p.close()
   console.log('PASS explicit morning, prior dinner, midday and guest invitation times')
  }
  {
   const {p,button,ask,tap}=await open()
   await button('餐饮顾问')
   await ask('Odette 下周六中午十二点，四位，预算两千新币，一位吃素')
   await ask('改到12月31日晚上七点半')
   assert.match(await p.innerText('.advice-brief'),/12月31日.*19:30/)
   await ask('改为2月30日晚上6点')
   assert.equal(await p.locator('[data-cmd=plan]').count(),0)
   assert.match(await p.innerText('.advice-view'),/确认日期|确定日期/)
   await tap('[data-cmd=undo]')
   await ask('改到1月5号晚上六点')
   await button('安排用餐')
   assert.equal(await p.inputValue('input[type=date]'),'2027-01-05')
   assert.equal(await p.inputValue('input[type=time]'),'18:00')
   await button('给客人看')
   assert.match(await p.innerText('.guest-invite'),/2027年1月5日/)
   await button('关闭')
   await p.getByText('向餐厅询位',{exact:true}).first().tap()
   assert.match(await p.innerText('.host-enquiry'),/2027年1月5日 18:00/)
   await p.close()
   console.log('PASS year boundary, invalid date, undo, guest and restaurant drafts')
  }
  {
   const {p,button,ask,tap}=await open()
   await button('餐饮顾问')
   await ask('Odette 明晚两大一小，预算1500新币')
   assert.match(await p.innerText('.advice-brief'),/3 人.*1 名儿童/)
   assert.match(await p.innerText('.estimate'),/成人小计.*S\$996/s)
   await ask('改为三大两小，时间提前半个小时')
   assert.match(await p.innerText('.advice-brief'),/18:30.*5 人.*2 名儿童/s)
   await button('安排用餐')
   assert.equal(await p.inputValue('#plan-count'),'5')
   await button('减少儿童人数')
   assert.deepEqual(await p.evaluate(()=>{const a=current().p.draft;return [a.count,a.children,hosting.quote(a).amount]}),[5,1,1992])
   await button('增加儿童人数')
   await p.getByText('向餐厅询位',{exact:true}).first().tap()
   assert.match(await p.innerText('.host-enquiry'),/5 位.*2 位儿童/s)
   await button('保存并看餐桌')
   assert.deepEqual(await p.evaluate(()=>[table().count,table().children,total(table()),seating.issue(table())]),[5,2,1494,''])
   await button('增加一份')
   assert.deepEqual(await p.evaluate(()=>[total(table()),seating.issue(table()),diningSummary(table()).value]),[1494,'','S$1494++'])
   await p.reload()
   assert.deepEqual(await p.evaluate(()=>[s.plans[0].count,s.plans[0].children,table().children,total(table())]),[5,2,2,1494])
   await p.close()
   console.log('PASS family seats, adult-only price, saving and reopening')
  }
  for(const source of ['餐饮顾问','搜索餐厅']){
   const {p,button,ask,tap}=await open()
   await button(source)
   const query='Odette 明晚六位，都吃素'
   if(source==='餐饮顾问'){
    await ask(query)
    assert.match(await p.innerText('.advice-brief'),/6 人.*6 位素食/)
    assert.match(await p.innerText('.estimate'),/2388/)
   }else{
    await p.fill('input[name=q]',query);await p.press('input[name=q]','Enter')
    assert.match(await p.innerText('.salon-results strong'),/6 人.*6 位素食/)
    await tap('.salon-result')
   }
   await button('安排用餐')
   assert.equal(await p.inputValue('#plan-count'),'6')
   assert.equal(await p.innerText('.host-veg b'),'6')
   if(source==='搜索餐厅'){
    const menu=p.locator('.host-courses option').filter({hasText:'Nature & Découverte'})
    await p.selectOption('.host-courses select',await menu.getAttribute('value'))
   }
   assert.match(await p.innerText('.host-quote'),/Nature & Découverte × 6[\s\S]*2388/)
   await button('保存并看餐桌')
   assert.deepEqual(await p.evaluate(()=>[table().count,table().items.map(d=>d.qty),total(table())]),[6,[6],2388])
   const diets=await p.evaluate(()=>['六位都吃素','六位，全都吃素','六位，其中两位都吃素',
    '六位，一位吃素','六位，都不吃素','四个大人带一个孩子，都吃素'].map(text=>{
     const q='Odette 明晚'+text,a=advisor.turn(q).intent,c=concierge.parse(q)
     return [a.count,a.vegCount,c.count,c.vegCount]
    }))
   assert.deepEqual(diets,[[6,6,6,6],[6,6,6,6],[6,2,6,2],[6,1,6,1],[6,0,6,0],[5,4,5,4]])
   await p.close()
   console.log('PASS vegetarian counts, menu and saved table via '+source)
  }
  {
   const {p,button,ask}=await open()
   await button('餐饮顾问')
   await ask('Odette 明晚4个大人带一个孩子')
   assert.match(await p.innerText('.advice-brief'),/5 人.*1 名儿童/)
   assert.match(await p.innerText('.estimate'),/成人小计.*1992/s)
   await button('安排用餐')
   assert.match(await p.innerText('.host-quote'),/Épicure × 4[\s\S]*1992/)
   await button('保存并看餐桌')
   assert.deepEqual(await p.evaluate(()=>[table().count,table().children,total(table())]),[5,1,1992])
   await p.close()
  }
  {
   const {p,button,ask}=await open()
   await button('餐饮顾问')
   await ask('Odette 明晚两位')
   for(const [change,seats,children] of [['再加一个孩子',3,1],['再加一位儿童',4,2],['减少一名小朋友',3,1]]){
    await ask(change)
    const summary=await p.innerText('.advice-brief')
    assert(summary.includes(seats+' 人')&&summary.includes(children+' 名儿童'),summary)
    assert.match(await p.innerText('.estimate'),/成人小计.*996/s)
   }
   await button('安排用餐')
   await button('保存并看餐桌')
   assert.deepEqual(await p.evaluate(()=>[table().count,table().children,total(table())]),[3,1,996])
   const subset=await p.evaluate(()=>advisor.turn('其中一个孩子',advisor.turn('Odette 明晚四位')))
   assert.deepEqual([subset.intent.count,subset.intent.children,subset.quote.amount],[4,1,1494])
   await p.close()
   console.log('PASS adults with children, extra child seats and subset corrections')
  }
  {
   const {p,button}=await open()
   await button('搜索餐厅')
   for (const word of ['今晚','明晚','明晚七点','后天','周末']){
    const query=word+'四位 人均100新币'
    await p.fill('input[name=q]',query);await p.press('input[name=q]','Enter')
    assert.equal(await p.evaluate(()=>current().p.criteria.words),'')
    assert((await p.locator('#result-places').count())>0,query)
    if(word==='明晚'){
      const link=p.locator('#result-guest .result-link')
      assert.equal(await link.innerText(),await p.innerText('#result-places h2'))
      await link.tap()
      assert.equal(await p.evaluate(()=>document.activeElement.id),'result-places')
      await p.locator('#result-places .result-link').tap()
      assert.equal(await p.evaluate(()=>document.activeElement.id),'result-guest')
    }
   }
   const query=async q=>{await p.fill('input[name=q]',q);await p.press('input[name=q]','Enter')}
   let results
   for(const evening of ['晚','晚上']){
    await query('12月31日'+evening+'七点半 4人 人均50新币')
    const state=await p.evaluate(()=>{
     const r=current().p.criteria,{hits,guestMenus}=searchMatches(r)
     return [r.day,journalInput.clockOf(r.when),r.count,r.amount,r.per,r.words,hits.length,guestMenus.length]
    })
    assert.deepEqual(state.slice(0,6),['2026-12-31','19:30',4,50,true,''])
    assert(state[6]>0&&state[7]>0)
    if(results)assert.deepEqual(state,results)
    results=state
   }
   await query('法餐 人均600新币')
   assert.equal(await p.locator('.guest-results .salon-result').count(),2)
   await query('两个人，总预算 60 新币')
   assert(await p.evaluate(()=>{
     const r=current().p.criteria,{hits,guestMenus,allHits}=searchMatches(r)
     return hits.length>0&&hits.every(v=>v.avg>0&&v.avg<=30)&&
       guestMenus.every(v=>v.avg==null&&individualMenu(v,r)?.price<=30)&&
       allHits.length===hits.length+guestMenus.length
   }))
   await query('明晚四人想吃法餐，人均300新币')
   assert.equal(await p.locator('.salon-result').count(),0,'Dinner must not use the lunch price')
   await query('明天午餐，四位，法餐，人均300新币')
   assert.equal(await p.locator('.salon-result').count(),1)
   assert.match(await p.innerText('.salon-result'),/Odette[\s\S]*午餐/)
   assert.match(await p.innerText('.salon-result'),/288/)
   await query('Odette 两人 人均30新币')
   assert.equal(await p.evaluate(()=>current().id),'H04')
   assert.equal(await p.locator('.salon-result').count(),0)
   await query('tomorrow dinner for 4 French SGD 600 per person')
   assert.deepEqual(await p.evaluate(()=>{const r=current().p.criteria;return [r.count,r.per,r.amount,r.words]}),[4,true,600,'french'])
   const people=await p.evaluate(()=>['两大一小','两位大人一位小孩','两个成人和一个孩子','3 adults and 2 kids'].map(x=>parseRequest(x).count))
   assert.deepEqual(people,[3,3,3,5])
   await p.close()
   console.log('PASS calendar keywords, Chinese and English guest counts')
  }
  {
   const {p,button,tap}=await open()
   await p.evaluate(()=>{
     window.writeOK=Storage.prototype.setItem
     Storage.prototype.setItem=function(k,v){if(k===key)throw Error('quota');return window.writeOK.call(this,k,v)}
   })
   await button('收藏 Les Amis')
   assert(await p.locator('#storage-warning').isVisible())
   assert.doesNotMatch(await p.innerText('#notice'),/已收藏/)
   await button('看菜单');await tap('[data-add]')
   assert.equal(await p.innerText('#announcement'),'')
   assert.equal(await p.locator('.dish-flight').count(),0)
   assert.deepEqual(await p.evaluate(()=>[s.tables.length,JSON.parse(localStorage.getItem(key)).tables.length]),[1,0])
   await p.evaluate(()=>Storage.prototype.setItem=window.writeOK)
   await button('重试保存')
   await p.reload()
   assert.deepEqual(await p.evaluate(()=>[s.favStores.length,s.tables.length,s.tables[0].items[0].qty]),[1,1,2])
   await p.close()
   console.log('PASS failed write, correct feedback and retry without duplicated items')
  }
  for (const [width,height] of [[812,375],[844,390],[932,430],[568,320]]){
   const {p}=await open(width,height)
   await p.addStyleTag({content:':root{font-size:17px;--bottom:21px}'})
   for(const i of [1,2,0]){
    const b=p.locator('.premiere[aria-hidden=false] .premiere-actions button').nth(i)
    const r=await b.boundingBox()
    const prior=await p.evaluate(()=>current().p.focus)
    await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
    if(i===1)assert.notEqual(await p.evaluate(()=>current().p.focus),prior)
    if(i===2)assert.equal(await p.evaluate(()=>s.favStores.length),1)
    assert.equal(await p.evaluate(()=>current().id),i===0?'D01':'H01')
   }
   await p.close()
  }
  console.log('PASS actual center touches without automatic scroll in four landscapes')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

