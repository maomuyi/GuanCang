// Real pointer drags and accessible alternatives in offline WebKit.
// Run: node reservation-check.cjs /path/to/ENJOY.app
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const url=pathToFileURL(join(process.argv[2],'V2/index.html')).href
;(async()=>{
  const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const errors=[]
  async function open(w=402,h=874,lang='zh',day=false,reduce=false){
    const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,offline:true,
      locale:lang+'-SG',reducedMotion:reduce?'reduce':'no-preference'})
    p.on('pageerror',e=>errors.push(e.message))
    p.setDefaultTimeout(6000)
    await p.clock.setFixedTime(new Date('2026-12-20T09:30:00Z'))
    await p.addInitScript(()=>{
      window.enjoyDetents=true
      window.ticks=[]
      window.webkit={messageHandlers:{enjoyMedia:{postMessage:async m=>{
        if(m.action==='detent')ticks.push(performance.now())
      }}}}
    })
    await p.goto(url)
    await p.addStyleTag({path:join(__dirname,'tools/preview/insets.css')})
    if(day)await p.evaluate(()=>plating.select('day'))
    const tap=sel=>p.locator(sel).first().tap()
    const btn=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const read=fn=>p.evaluate(fn)
    const state=()=>read(()=>[current().p.draft.date,current().p.draft.count,hosting.quote(current().p.draft)?.amount])
    return {p,tap,btn,read,state}
  }
  try{
    {
      const {p,tap,btn,read,state}=await open()
      const wait=ms=>p.waitForTimeout(ms)
      await read(()=>root('H01',{focus:'gallery'},0))
      await tap('.premiere-action')
      await tap('.salon-chapters button:first-child')
      await tap('.salon-menu-item')
      assert.equal(await p.innerText('.tasting-book h1'),'Delight')
      await tap('.tasting-turn')
      assert.equal(await p.innerText('.tasting-book h1'),'Indulgence')
      await tap('.tasting-dock .primary')
      await wait(450)
      assert.deepEqual(await state(),['2026-12-21T12:00',2,936])
      await tap('.calendar-leaf:nth-child(4)')
      assert.equal(await read(()=>document.querySelectorAll('.calendar-glint').length),7)
      await wait(550)
      assert.equal(await read(()=>document.querySelectorAll('.calendar-glint,.glass-flash').length),0)
      assert.equal(await p.locator('.crown,.cylinders,.needle').count(),0)
      const fields=await p.locator('.timepiece :is(.visit-clock,.guest-stepper)').evaluateAll(nodes=>
        nodes.map(node=>{const r=node.getBoundingClientRect();return [r.right,r.width,r.height]}))
      assert.equal(fields.length,3)
      assert(fields.every(([x,w,h])=>x===fields[0][0]&&w===fields[0][1]&&h>=44))
      const adjust=async (steps,hold)=>{
        const r=await p.locator('[data-wheel=guests] .fewer').boundingBox()
        const x=r.x+r.width/2,y=r.y+r.height/2
        await p.mouse.move(x,y)
        await p.mouse.down()
        await p.mouse.move(x+24*steps,y,{steps:12})
        if(hold)await hold()
        await p.mouse.up()
        await wait(395)
      }
      await btn('增加人数')
      await btn('减少人数')
      assert.equal((await state())[1],2)
      await p.locator('#plan-count').fill('5')
      await btn('增加人数')
      assert.deepEqual(await state(),['2026-12-23T12:00',6,2808])
      await p.locator('#plan-count').fill('2')
      await adjust(4,async()=>{
        assert.equal(await p.locator('#plan-count').inputValue(),'6')
        assert.match(await p.innerText('.host-subtotal'),/2808/)
        assert.equal((await state())[1],2)
      })
      assert.deepEqual(await state(),['2026-12-23T12:00',6,2808])
      await adjust(-3,async()=>{
        await p.evaluate(()=>window.dispatchEvent(new Event('enjoy-layout')))
      })
      assert.deepEqual(await state(),['2026-12-23T12:00',6,2808])
      assert.equal(await p.locator('#plan-count').inputValue(),'6')
      await btn('增加素食人数')
      assert.deepEqual(await state(),['2026-12-23T12:00',6,2688])
      const drag=async (part,dy)=>{
        const r=await p.locator('[data-wheel='+part+']').boundingBox()
        const x=r.x+r.width/2,y=r.y+r.height/2
        await p.mouse.move(x,y)
        await p.mouse.down()
        await p.mouse.move(x,y+dy,{steps:10})
        await wait(95)
        await p.mouse.up()
        await wait(376)
      }
      await drag('minute',-72)
      assert.equal((await state())[0],'2026-12-23T12:10')
      await drag('hour',-144)
      assert.deepEqual(await state(),['2026-12-23T16:10',6,2888])
      await drag('hour',144)
      assert.deepEqual(await state(),['2026-12-23T12:10',6,2688])
      assert.equal(await read(()=>dish(current().p.draft.reception.menu).en),'Indulgence')
      await p.locator('.reservation input[type=date]').fill('2026-12-31')
      await p.locator('.reservation input[type=time]').fill('23:55')
      const minute=p.locator('[data-wheel=minute]')
      await minute.press('ArrowUp')
      await wait(380)
      // A midnight carry must not silently quote the previous lunch menu.
      assert.deepEqual(await state(),['2027-01-01T00:00',6,undefined])
      assert.match(await p.innerText('.host-plan'),/时段.*确认/)
      assert.equal(await p.locator('.host-subtotal').count(),0)
      await minute.press('ArrowDown')
      await wait(380)
      assert.deepEqual(await state(),['2026-12-31T23:55',6,2888])
      await p.locator('.reservation input[type=time]').fill('19:07')
      await minute.evaluate(el=>new Promise(resolve=>{
        const observer=new MutationObserver(()=>{
          observer.disconnect()
          window.dispatchEvent(new Event('enjoy-layout'))
          resolve()
        })
        observer.observe(el,{childList:true})
        el.dispatchEvent(new KeyboardEvent('keydown',{key:'PageUp',bubbles:true}))
      }))
      assert.equal(await minute.textContent(),'07')
      assert.equal((await state())[0],'2026-12-31T19:07')
      await minute.press('ArrowUp')
      await minute.press('ArrowUp')
      await minute.press('ArrowUp')
      await wait(385)
      assert.deepEqual(await state(),['2026-12-31T19:22',6,2888])
      assert.match(await p.innerText('.host-subtotal'),/2888/)
      assert(await read(()=>ticks.length>1))
      assert.equal(await read(()=>s.plans.length+s.tables.length),0)
      await btn('保存并看餐桌')
      await btn('改人数')
      await p.locator('.resize-party .more').tap()
      assert.equal(await read(()=>current().p.scale.count),7)
      assert.equal(await read(()=>table().count),6)
      await btn('取消')
      assert.deepEqual(await read(()=>[table().count,total(table())]),[6,2888])
      await p.close()
      console.log('PASS menu switch, date glints, guest preview, cancel, drag, carry, year boundary and resize')
    }
    for(const [w,h,lang,day] of [[320,640,'en',true],[375,812,'zh',false],[466,678,'en',false],[678,466,'zh',true],[951,669,'en',true],[669,951,'zh',false]]){
      const {p,tap,read}=await open(w,h,lang,day,true)
      const audit=async sel=>{
        const issues=await p.locator(sel).first().evaluate(el=>{
          const nodes=Array.from(el.querySelectorAll('button,.reservation,.timepiece,.estimate-row,.guest-stepper,.time-part,.place-count,.edit-budget,textarea'))
          const x=el.id==='app'?{left:0,right:innerWidth}:el.getBoundingClientRect()
          return nodes.filter(node=>{
            const r=node.getBoundingClientRect()
            return r.width>0&&r.height>0&&!node.closest('.advisor-questions')&&
              (r.left<x.left-2||r.right>x.right+2||node.scrollWidth>node.clientWidth+3)
          }).map(node=>[node.tagName,node.className,node.clientWidth,node.scrollWidth])
        })
        assert.deepEqual(issues,[],w+' '+sel+' overflow '+JSON.stringify(issues))
        assert(await read(()=>document.documentElement.scrollWidth<=innerWidth+1))
      }
      await tap('#tabs button:nth-child(3)')
      const input=p.locator('#dn-question')
      await input.fill(lang==='en'?'Odette tomorrow dinner, six guests, one vegetarian':'Odette 明晚六位，一位吃素')
      await tap('.ai-send')
      await audit('.advice-view')
      await tap('.advice-brief')
      await tap('#picker .calendar-leaf:nth-child(4)')
      await tap('#picker .more')
      await audit('.advisor-editor')
      assert.equal(await read(()=>ticks.length+document.querySelectorAll('.calendar-glint,.glass-flash').length),0)
      await tap('#picker [data-cmd=apply]')
      await tap('[data-cmd=plan]')
      assert.deepEqual(await read(()=>[current().p.draft.count,hosting.quote(current().p.draft).amount]),[7,3386])
      await audit('#app')
      await tap('.host-guest')
      await tap('.guest-language')
      await audit('#app')
      assert.equal(await read(()=>s.lang),lang)
      await p.close()
      console.log('PASS reduced motion and dimensions',w,h,lang,day?'day':'night')
    }
    assert.deepEqual(errors,[])
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
