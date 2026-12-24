// Only simulated bridge replies and synthetic history. No credentials required.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const {welcomeRequest}=await import('./tools/welcome.mjs')
 const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 try{
  const p=await b.newPage({offline:true,locale:'zh-SG',hasTouch:true,viewport:{width:402,height:874}})
  p.setDefaultTimeout(3500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.clock.setFixedTime(new Date('2026-03-03T12:30:00+08:00'))
  await p.addInitScript(()=>{
    window.enjoyCloud=!sessionStorage.getItem('noBridge')
    window.requests=[]
    window.webkit={messageHandlers:{enjoyMedia:{postMessage:async m=>{
      if(m.action==='enjoyCloud'&&m.request.action==='welcome'){
        requests.push(m.request)
        return new Promise(r=>window.finishCard=r)
      }
      return null
    }}}}
  })
  await p.goto(pathToFileURL(join(process.argv[2]||__dirname,'V2/index.html')).href)
  const tap=async q=>p.locator(q).first().tap()
  const open=()=>tap('#tabs button:nth-child(3)')
  const close=()=>tap('.ai-close')
  const count=()=>p.evaluate(()=>requests.length)
  const title=()=>p.innerText('.voice-title')
  await open()
  assert.equal(await count(),0)
  await close()
  await tap('#tabs button:nth-child(5)')
  await tap('.jrow:has-text("设置与隐私")')
  await tap('.jrow:has-text("数据与权限")')
  await p.evaluate(()=>{
    s.plans=['2026-02-21','2026-02-23','2026-02-27','2026-03-09'].map((date,i)=>({id:String(i),date:date+'T18:00',count:i===3?6:3,people:'private',note:'secret',store:'sg-odette-178957',party:[]}))
    save()
  })
  p.once('dialog',d=>d.accept())
  await tap('.jrow:has-text("顾问开场白")')
  assert(await p.evaluate(()=>window.enjoyWelcomeEnabled))
  assert.equal(await count(),1)
  // Cold start with persisted authorization, no cached answer and a delayed model.
  await p.reload()
  await p.waitForFunction(()=>requests.length===1)
  assert.equal(await p.evaluate(()=>current().id),'H01')
  assert.equal(await p.locator('#assistant').isVisible(),false)
  const request=await p.evaluate(()=>requests[0])
  assert.deepEqual(request.context,{city:'sg',month:3,period:2,weekend:false,habit:3,returning:false,task:'room',guests:3})
  await open()
  assert.equal(await title(),'晚餐需要包间吗？')
  assert.equal(await count(),1)
  const payload=welcomeRequest(request.context)
  assert.equal(payload.model,'deepseek-v4.1-flash')
  assert.equal(payload.enable_thinking,false)
  assert(!JSON.stringify(payload).includes('secret'))
  await p.evaluate(()=>finishCard({title:'今晚想找个安静的地方吗？',caption:'今晚三位，找个安静的包间'}))
  await p.waitForFunction(()=>localStorage.getItem(key+'.greetings.v1')?.includes('今晚想找'))
  assert.equal(await title(),'晚餐需要包间吗？')
  await close();await open()
  assert.equal(await count(),1)
  assert.equal(await title(),'今晚想找个安静的地方吗？')
  await tap('.plan-voice p')
  await p.locator('.advice-view').waitFor()
  assert.match(await p.innerText('.advice-brief'),/3 人/)
  await close()
  await p.clock.setFixedTime(new Date('2026-03-03T15:30:00+08:00'))
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  assert.equal(await count(),2)
  await open()
  assert.equal(await count(),2)
  await p.fill('#dn-question','未发送的草稿')
  await p.evaluate(()=>finishCard({title:'响应来得太晚了',caption:'今晚六位，吃法餐'}))
  assert.equal(await p.inputValue('#dn-question'),'未发送的草稿')
  assert.notEqual(await title(),'响应来得太晚了')
  // A reload must reuse a valid card even without the bridge. The original
  // action must be rebuilt from local data, not restored from the network.
  await p.clock.setFixedTime(new Date('2026-03-03T13:40:00+08:00'))
  await p.evaluate(()=>sessionStorage.setItem('noBridge','yes'))
  await p.reload()
  await p.evaluate(()=>{
    s.offline=true
    s.plans=[1,2].map(id=>({id:String(id),date:'2026-02-18T11:00',count:3}))
  })
  await open()
  assert.equal(await title(),'今晚想找个安静的地方吗？')
  assert.equal(await count(),0)
  await close()
  await p.evaluate(()=>{
    s.offline=false
    window.enjoyCloud=true
    window.enjoyWelcomeEnabled=true
    window.webkit.messageHandlers.enjoyMedia.postMessage=async m=>{
      if(m.request?.action==='welcome'){requests.push(m.request);throw Error('offline')}
    }
  })
  await p.evaluate(()=>window.dispatchEvent(new Event('online')))
  await open()
  assert.equal(await title(),'今晚想找个安静的地方吗？')
  assert.equal(await count(),1)
  await close()
  await p.clock.setFixedTime(new Date('2026-03-11T12:30:00+08:00'))
  await p.evaluate(()=>window.dispatchEvent(new Event('online')))
  await open()
  assert.equal(await title(),'晚餐需要包间吗？')
  assert.equal(await count(),2)
  await close()
  await p.evaluate(()=>{s.plans=[];setWelcomeEnabled(false)})
  await open()
  assert.equal(await title(),'晚餐需要包间吗？')
  await close()
  await p.evaluate(()=>sessionStorage.removeItem('noBridge'))
  await p.reload()
  assert.equal(await count(),0)
  await open()
  assert.equal(await count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS opt-in, sanitized history, model selection, cache, three-person suggestion and pending draft')
 }finally{await b.close()}
})()
