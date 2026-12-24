// A local bridge double exercises the shipped journal, not a map screenshot.
// No key or Google account is used, and all network access is blocked.
const {chromium,webkit}=require('playwright')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const chrome=process.argv.includes('--chrome')
const root=resolve(process.argv[2]||__dirname)
;(async()=>{
  const b=await(chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const p=await b.newPage({viewport:{width:402,height:874},locale:'zh-CN',hasTouch:true})
    const errors=[]
    p.setDefaultTimeout(4400)
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('https://**/*',r=>{errors.push('Unexpected network request');return r.abort()})
    await p.addInitScript(()=>{
      window.enjoyRehearsal=true
      window.sent=[]
      Object.defineProperty(window,'webkit',{value:{messageHandlers:{enjoyEarth3D:{
        postMessage(m){
          sent.push(structuredClone(m))
          if(m.action==='show')queueMicrotask(()=>enjoyEarthEvent(m.session,{event:'mounted'}))
        }
      }}}})
    })
    const q=s=>p.locator(s).first(),tap=s=>q(s).tap(),wait=n=>p.waitForTimeout(n)
    const active='.meal-album [aria-current=true]'
    const build=()=>p.evaluate(()=>{
      const row=(id,date,city,store='',place='')=>({
        id,date,city,store,place,items:[{name:'SECRET_DISH',qty:1,img:'images/menu-lobster.jpg',photoKind:'ai'}],
        time:'17:30',country:city==='新加坡'?'新加坡':city==='东京'?'日本':'中国',
        companions:'SECRET_GUEST',note:'SECRET_NOTE',paid:56789,photo:''
      })
      s.meals=[
        row('d-inner','2026-12-20','新加坡','sg-jumbo-jr-058282','SECRET_NICK'),
        row('d-outer','2026-12-19','新加坡','sg-jumbo-io-238801'),
        row('d-visit','2026-12-18','新加坡','sg-jumbo-jr-058282'),
        row('d-city','2026-12-17','广州','','SECRET_ADDRESS'),
        row('d-gallery','2026-12-16','新加坡','sg-odette-178957'),
        row('d-tokyo','2026-12-15','东京','','PRIVATE_ADDRESS'),
        row('d-other','2026-12-14','深圳','','SECRET_POI'),
        row('d-missing','2026-12-13','unmatched','','SECRET_MISSING')
      ]
      root('S01',{},0)
    })
    const latest=()=>p.evaluate(()=>sent.filter(e=>e.pins).at(-1))
    const state=()=>p.evaluate(()=>({
      id:current().id,area:current().p.earthScope?.name,meal:current().p.earthPhoto,
      album:[...document.querySelectorAll('.meal-album .journal-entry')].length,
      selected:document.querySelector('.meal-album [aria-current=true]')?.dataset.position,
    }))
    const event=async m=>{
      await p.evaluate(data=>{
        const msg=sent.filter(m=>m.pins).at(-1)
        enjoyEarthEvent(data.session||msg.session,{revision:msg.revision,...data})
      },m)
      await wait(120)
    }
    const pick=async query=>{
      const msg=await latest()
      const pin=msg.pins.find(pin=>pin.label.includes(query))
      assert(pin,'Missing '+query+' in '+msg.pins.map(x=>x.label))
      await event({event:'pin',id:pin.id})
    }
    const camera=(lat,lng,range)=>event({event:'camera',lat,lng,range,tilt:23,heading:0})
    const step=async (n=1)=>{await q(active).press(n===1?'ArrowRight':'ArrowLeft');await wait(145)}
    const mounted=()=>q('.globe-viewport[data-mounted=true]').waitFor()
    await p.goto(pathToFileURL(join(root,'V2/index.html')).href)
    await build()
    await mounted()
    const start=await latest()
    assert(start.camera.range>16000000)
    assert.equal(start.pins.length,3)
    assert.equal(await q('.earth-google,.earth-ball,.maps-link').count(),0)
    assert.equal((await state()).album,8)
    await pick('中国')
    assert.equal((await state()).area,'中国')
    assert.equal((await state()).album,2)
    assert(!(await latest()).pins.some(pin=>/东京|新加坡/.test(pin.label)))
    await pick('广东')
    assert.equal((await state()).album,2)
    assert((await latest()).camera.range<480000,'Frame the two cities inside Guangdong')
    assert.deepEqual((await latest()).pins.map(p=>p.label).sort(),['广州','深圳'].sort())
    await pick('广州')
    assert.equal((await state()).area,'广州')
    assert.equal((await state()).album,1)
    assert.equal((await state()).id,'S01')
    await tap('.earth-levels .plain')
    await tap('.earth-about .earth-link')
    await q('.earth-ball').waitFor()
    await tap('.live-start')
    await mounted()
    assert.equal((await state()).area,'广州')
    const resumed=(await latest()).camera
    assert(resumed.range<80000&&Math.abs(resumed.lat-23.13)<.2&&Math.abs(resumed.lng-113.26)<.2,
      'Switching from a city selection must not reopen the global camera')
    await tap('[data-tier="0"]')
    await wait(330)
    assert.equal((await state()).album,8)
    await step()
    assert.equal((await state()).meal,'d-outer')
    const exact=await latest()
    assert.equal(exact.camera.lat,1.304047)
    assert.equal(exact.camera.lng,103.831981)
    assert(exact.camera.range<500&&exact.camera.tilt>35)
    assert(exact.seconds>0)
    await event({event:'camera',revision:0,lat:88,lng:0,range:35000,tilt:0,heading:0})
    assert.equal((await state()).meal,'d-outer')
    await pick('河畔坊')
    assert.equal((await state()).selected,'1 / 8')
    assert.equal((await state()).meal,'d-inner')
    await pick('河畔坊')
    assert.equal((await state()).id,'S03')
    assert.equal(await p.evaluate(()=>current().p.meal),'d-inner')
    assert.equal(await p.evaluate(()=>sent.at(-1).action),'close')
    assert.match(await q('.meal-point').getAttribute('aria-label'),/在地球上查看/)
    await tap('.meal-point')
    await mounted()
    assert.equal((await state()).meal,'d-inner')
    assert.equal((await latest()).camera.lat,1.288907)
    assert.equal(await q('.footprint-links').count(),0)
    await tap('.globe-subject')
    await q('.meal-point').waitFor()
    await tap('.topbar button[onclick="back()"]')
    await mounted()
    assert.equal((await state()).meal,'d-inner')
    assert.notEqual((await latest()).session,start.session)
    await event({session:start.session,event:'failed'})
    await mounted()
    await step();await step()
    assert.equal((await state()).meal,'d-visit')
    assert.equal((await latest()).camera.lat,1.288907)
    await step()
    assert.equal((await state()).meal,'d-city')
    assert.equal((await latest()).camera.tilt,0)
    assert.match(await q('.globe-subject').innerText(),/仅定位到广州/)
    await step()
    assert.equal((await state()).meal,'d-gallery')
    assert.match(await q('.globe-subject').innerText(),/所在建筑/)
    assert.equal((await latest()).camera.lat,1.290301)
    await camera(1.30405,103.831982,850)
    assert.equal((await state()).meal,'d-outer')
    assert.equal((await latest()).camera,undefined,'An album update from a map drag must not start a flight')
    await camera(23.12,113.27,35000)
    assert.equal((await state()).area,'广州')
    assert.equal((await state()).album,1)
    await camera(18,96,19000000)
    assert.equal((await state()).album,8)
    await camera(1.30405,103.831982,850)
    assert.equal((await state()).meal,'d-outer')
    await tap('.earth-nav button:nth-child(2)')
    assert.equal((await latest()).camera.range,19000000)
    assert.equal((await state()).meal,undefined)
    await p.emulateMedia({reducedMotion:'reduce'})
    await step()
    assert.equal((await latest()).seconds,0)
    await tap('.earth-share')
    await q('.earth-paper canvas').waitFor()
    assert.doesNotMatch(await q('.earth-paper canvas').getAttribute('aria-label'),/SECRET|103\.8|1\.30/)
    await tap('.topbar button[onclick="back()"]')
    await mounted()
    await tap('.earth-levels .plain')
    await q('.earth-about').waitFor()
    await tap('.topbar button[onclick="back()"]')
    await mounted()
    for(const [width,height] of [[320,568],[678,466],[951,669],[402,874]]){
      await p.setViewportSize({width,height});await wait(240)
      const mismatch=await p.evaluate(()=>{
        const r=document.querySelector('.globe-viewport').getBoundingClientRect()
        const frame=sent.filter(m=>m.w).at(-1)
        return Math.max(Math.abs(frame.x-r.left),Math.abs(frame.y-r.top),Math.abs(frame.w-r.width),Math.abs(frame.h-r.height),document.documentElement.scrollWidth-innerWidth)
      })
      assert(mismatch<2,'Misplaced map '+mismatch)
    }
    await p.evaluate(()=>scrollBy(0,160));await wait(300)
    assert(await p.evaluate(()=>Math.abs(sent.filter(m=>m.w).at(-1).y-document.querySelector('.globe-viewport').getBoundingClientRect().top)<2))
    await p.evaluate(()=>choose('QA',[['Close',()=>{}]]))
    await p.waitForFunction(()=>sent.at(-1).hidden===true)
    await p.evaluate(()=>picker.close())
    await p.waitForFunction(()=>sent.at(-1).hidden===false)
    const wire=await p.evaluate(()=>JSON.stringify(sent))
    assert.doesNotMatch(wire,/SECRET|PRIVATE|56789|d-inner|d-city|d-tokyo|2026-|\.jpg|data:image/)
    await event({event:'failed'})
    await q('.earth-ball').waitFor()
    await tap('.live-start')
    await mounted()
    await tap('.earth-collapse')
    await q('.earth-expand').waitFor()
    assert.equal(await p.evaluate(()=>sent.at(-1).action),'close')
    await tap('.earth-expand')
    await mounted()
    await p.evaluate(()=>{
      const a=s.meals.find(m=>m.store==='sg-odette-178957')
      s.meals=[a,{...a,id:'d-kitchen',store:'sg-vo-nk-178957',date:'2026-12-15'}]
      root('S01',{},0)
    })
    await mounted()
    await step()
    assert.equal((await state()).meal,'d-kitchen')
    await camera(1.290301,103.851485,400)
    assert.equal((await state()).meal,'d-kitchen','Do not guess which tenant the user selected')
    await pick('2 家餐厅')
    assert.equal(await p.locator('#picker button.line').count(),2)
    await tap('#picker button.line')
    assert.equal((await state()).meal,'d-gallery')
    assert.equal((await state()).selected,'1 / 2')
    await tap('[data-tier="3"]')
    assert.equal((await state()).album,2)
    await tap('.earth-scope button')
    assert.equal((await state()).area,undefined)
    const inventory=await p.evaluate(()=>{
      const known=sgGuide.venues
      const exact=known.filter(v=>Number.isFinite(v.lat)&&Number.isFinite(v.lng))
      const addresses=Object.keys(earthBuildings)
      const invalid=addresses.filter(id=>{
        const [lat,lng]=earthBuildings[id]
        return !sgGuide.byID.has(id)||Number.isFinite(sgGuide.byID.get(id).lat)||
          !(lat>1150000&&lat<1490000&&lng>103570000&&lng<104100000)
      })
      return {all:known.length,exact:exact.length,buildings:addresses.length,invalid}
    })
    assert.deepEqual(inventory,{all:1644,exact:156,buildings:1396,invalid:[]})
    await p.evaluate(()=>{
      const a=s.meals[0]
      s.meals=[{...a,id:'d-mall',store:'sg-yakun-829911'},{...a,id:'d-phnom',store:'sg-dian-120102',date:'2026-12-13'}]
      root('S01',{},0)
    })
    await mounted()
    await step()
    assert.match(await q('.globe-subject').innerText(),/仅定位到金边/)
    assert.equal((await latest()).camera.lat,11.552)
    await step(-1)
    assert.match(await q('.globe-subject').innerText(),/所在建筑/)
    assert.equal((await latest()).camera.lat,1.414518)
    await p.evaluate(()=>{
      const a=s.meals[0]
      s.meals=[a,{...a,id:'d-sg',store:'',city:'新加坡',place:'SECRET_UNVERIFIED',date:'2026-12-12'}]
      root('S01',{},0)
    })
    await mounted()
    await step()
    assert.match(await q('.globe-subject').innerText(),/仅定位到新加坡/)
    assert.equal(await q('.earth-window').getAttribute('data-level'),'1')
    await pick('新加坡')
    assert.equal((await state()).album,2)
    assert.equal((await state()).area,'新加坡')
    assert.doesNotMatch(JSON.stringify(await latest()),/SECRET_UNVERIFIED/)
    await p.evaluate(()=>{s.meals=[];render()})
    await mounted()
    assert.equal((await latest()).pins.length,0)
    await p.evaluate(()=>window.dispatchEvent(new Event('offline')))
    await q('.earth-ball').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS',chrome?'Chrome':'WebKit','3D bridge, hierarchy, repeat visits, pin ↔ photo, privacy, reset, fallback, layout, motion and close')
  }finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,790));process.exitCode=1})
