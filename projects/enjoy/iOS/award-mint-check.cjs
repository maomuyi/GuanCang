// Works against the built iOS resources or the self-contained awards + atlas preview.
// Only synthetic meals and a browser download. No OS share or Photos access.
const {webkit,chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve,join}=require('node:path')
const assert=require('node:assert/strict')
const file=resolve(process.argv[2]),html=file.endsWith('.html'),chrome=process.argv.includes('--chrome')
;(async()=>{
  const b=await (chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const p=await b.newPage({locale:'zh-SG',viewport:html?{width:1650,height:1160}:{width:402,height:874},
      offline:true,hasTouch:true,reducedMotion:'no-preference'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    p.setDefaultTimeout(6500)
    if(!html)await p.addInitScript(()=>window.enjoyRehearsal=true)
    await p.goto(pathToFileURL(html?file:join(file,'V2/index.html')).href+(html?'#Awards':''),{timeout:30000})
    const f=html?p.frameLocator('#webview'):p,q=s=>f.locator(s).first(),tap=s=>q(s).tap(),wait=n=>p.waitForTimeout(n)
    const read=(fn,arg)=>q('body').evaluate(fn,arg)
    const back=()=>tap('.topbar [onclick="back()"]')
    const shot=async(name,ms=0)=>{
      await wait(ms)
      if(process.env.MINT_PROOF)await p.screenshot({path:join(process.env.MINT_PROOF,'mint-'+name+'.png'),clip:html?await p.locator('#hardware').boundingBox():undefined})
    }
    if(!html){
      await tap('#tabs button[aria-label="食旅星图"]')
      await tap('.award-tab')
    }
    await q('.case-model').waitFor();await wait(910)
    const initial=await read(()=>JSON.stringify(s.meals))
    const active=()=>q('.badge-stage').getAttribute('data-selected')
    const id=await active()
    const source=await read((_,id)=>awardRules.milestone(id),id)
    assert(source)
    assert.equal(await f.locator('.case-token').count(),60)
    assert.equal(await f.locator('.award-tile').count(),60)
    assert.equal(await read(()=>document.querySelector('.award-tile:last-child .award-medal')?.isConnected),true)
    assert(await read(()=>[...document.querySelectorAll('.award-tile .award-medal')].filter(el=>el.painted).length<30))
    await shot('cabinet')
    const coin=q('.case-medal')
    await tap('.case-loupe')
    await q('.badge-stage[data-inspect=true]').waitFor()
    await shot('loupe',490)
    const area=await coin.boundingBox()
    await p.mouse.move(area.x+area.width*.55,area.y+area.height*.29)
    await p.mouse.down();await p.mouse.move(area.x+area.width*.48,area.y+area.height*.74,{steps:10})
    await shot('detail',220);await p.mouse.up()
    assert(await coin.evaluate(el=>parseFloat(el.style.getPropertyValue('--inspect-y'))>20))
    await tap('.case-loupe')
    await tap('.case-turn')
    await q('.case-medal[data-face=back]').waitFor()
    await shot('reverse',650)
    await tap('.case-moment')
    await q('.visit-heading').waitFor()
    assert.deepEqual(await read(()=>[current().id,current().p.meal]),['S03',source])
    await q('.visit-badges').waitFor()
    await shot('meal',350)
    await tap('.meal-point')
    await q('.footprint-links').waitFor()
    await tap('.footprint-links header button')
    await tap('.visit-badges')
    await q('.case-medal[data-face=back]').waitFor()
    await tap('.case-replay');await wait(1170)
    assert.equal(await coin.getAttribute('data-face'),'front')
    await tap('.case-name')
    await q('.award-print-view').waitFor()
    await shot('card',1210)
    await tap('.award-revisit')
    assert.equal(await read(()=>current().p.meal),source)
    await back()
    await tap('.award-themes button:nth-child(2)')
    await shot('ivory',930)
    await tap('.award-themes button:nth-child(3)')
    await shot('jade',930)
    await tap('.topbar [onclick="awards.examine()"]')
    assert.equal(await active(),id)
    await tap('.award-hero')
    await shot('collection',1120)
    await back()
    await tap('[data-award="months-6"]')
    assert.equal(await f.locator('.award-share').count(),0)
    await tap('.topbar [onclick="awards.examine()"]')
    assert.equal(await active(),'months-6')
    await shot('locked',950)
    await tap('.case-medal');await wait(760)
    assert.match(await q('.case-hint').innerText(),/\d+ \/ \d+/)
    assert.equal(await q('.case-moment').isVisible(),false)
    const ids=await read(()=>[...document.querySelectorAll('.award-tile')].map(b=>b.dataset.award))
    // Exercise virtualized rows after large jumps in each direction.
    const faceprints=[]
    for(let i=0;i<ids.length;i+=6){
      const row=f.locator('.award-series').nth(i/6)
      await row.scrollIntoViewIfNeeded()
      const info=await row.evaluate(async el=>{
        const models=[...el.querySelectorAll('canvas')]
        for(let n=0;n<90&&models.some(c=>!c.painted);n++)await new Promise(requestAnimationFrame)
        return models.map(c=>{
          if(c.painted!==c.dataset.emblem)return 0
          const raw=c.getContext('2d').getImageData(0,0,c.width,c.height).data
          let stamp=0
          for(let j=0;j<raw.length;j+=44)stamp=((stamp<<5)-stamp+raw[j])|0
          return stamp
        })
      })
      faceprints.push(...info)
    }
    assert(!faceprints.includes(0))
    assert.equal(new Set(faceprints).size,60)
    await read(()=>scrollTo(0,0));await wait(300)
    await p.emulateMedia({reducedMotion:'reduce'})
    await tap('.award-controls .seg button:nth-child(2)')
    await wait(240)
    const first=await active()
    await tap('.case-medal')
    await q('.case-medal[data-face=back]').waitFor()
    await tap('.case-loupe');await tap('.case-medal')
    assert.equal(await q('.case-loupe').getAttribute('aria-pressed'),'false')
    assert.equal(await active(),first)
    assert.equal(await read(()=>JSON.stringify(s.meals)),initial)
    if(!html){
      await read(()=>{
        const id=current().p.display
        const meal=awardRules.milestone(id)
        s.meals=s.meals.filter(m=>m.id!==meal);render()
      })
      const valid=await read(()=>awardRules.milestone(current().p.display))
      assert(!valid||await read((_,id)=>s.meals.some(m=>m.id===id),valid))
    }
    assert.deepEqual(errors,[])
    if(html)assert.deepEqual(await p.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    console.log('PASS',chrome?'Chrome':'WebKit',html?'HTML':'V2','60 distinct dies, incremental shelf, loupe, reverse, correct meal, share themes, locked, reduced motion')
  }finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,700));process.exitCode=1})
