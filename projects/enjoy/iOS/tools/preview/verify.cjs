// Offline acceptance for a built one-file preview. Save only artificial
// rehearsal data and screenshots to the optional output directory.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const [file,out,mode='slab',subset='']=process.argv.slice(2)
const url=file.startsWith('http')?file:pathToFileURL(path.resolve(file)).href
if(out)fs.mkdirSync(out,{recursive:true})
;(async()=>{
  const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const p=await b.newPage({viewport:{width:1440,height:944},reducedMotion:'reduce',locale:'zh-SG',hasTouch:true})
  const errors=[],entries=[]
  p.setDefaultTimeout(4800)
  p.on('pageerror',e=>errors.push(e.message.slice(0,174)))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,164))})
  p.on('request',r=>{if(/^https?:/.test(r.url()) && r.url().split('#')[0]!==url.split('#')[0])errors.push('unexpected URL '+r.url().slice(0,106))})
  const first=sel=>p.locator(sel).first()
  const app=p.frameLocator('#webview')
  async function jump(id) {
    await first('[data-directory]:visible').click()
    await first('#routes [data-jump="'+id+'"]').click()
    if(['Read','X04'].includes(id))await app.locator('.scan-summary,#m-review-issues').waitFor({timeout:8500})
    if(id==='Guest')await p.frameLocator('#guest').locator('#nick').waitFor()
    await p.waitForTimeout(118)
  }
  async function check(id){
    const d=await p.evaluate(async()=>{
      const guest=!document.querySelector('#guest').hidden
      const f=document.querySelector(guest?'#guest':'#webview').contentWindow
      const doc=f.document
      const wrap=document.getElementById('hardware').getBoundingClientRect()
      const view=guest?'Guest':f.tour.current()
      const pic=Array.from(doc.images).filter(el=>{
        const r=el.getBoundingClientRect()
        return r.width>5&&r.height>5&&r.top<f.innerHeight&&r.left<f.innerWidth&&r.right>0&&r.bottom>0
      })
      await Promise.all(pic.map(el=>el.decode().catch(()=>null)))
      return {id:view,visible:doc.documentElement.scrollWidth<=f.innerWidth+1 && wrap.top>40 && wrap.bottom<=innerHeight+1 && wrap.left>0 && wrap.right<=innerWidth+1,
        title:document.querySelector('#context h1')?.textContent,broken:pic.filter(el=>!el.naturalWidth).map(el=>el.src.slice(0,55)),
        page:doc.body.innerText.trim().slice(0,50),action:document.querySelector('#context .action')?.dataset.act}
    })
    if(d.id!==id||!d.title||!d.visible||d.broken.length||!d.page) errors.push([id,d])
    entries.push(d)
    if(out)await p.screenshot({path:path.join(out,id+'.png')})
  }
  try {
    // The one-file review embeds the entire offline menu library. Allow
    // parsing at startup without relaxing individual interaction timeouts.
    await p.goto(url,{timeout:30000})
    await first('.case.ready').waitFor()
    const dirs=await p.locator('#routes [data-jump]').evaluateAll(nodes=>nodes.map(el=>el.dataset.jump))
    const ids=await p.evaluate(()=>Object.keys(document.querySelector('#webview').contentWindow.tour).length)
    assert(ids>5)
    // M15 still handles historical links, but currently renders M11.
    const screens=dirs.filter(key=>/^[A-Z]\d\d$/.test(key)&&key!=='X01')
    assert.equal(screens.length,44)
    assert(screens.includes('F03'))
    assert.equal(new Set(dirs).size,dirs.length)
    const actual=await app.locator('body').evaluate(()=>Object.keys(pages).filter(key=>key!=='Widgets').sort())
    assert(actual.includes('M15'))
    assert.deepEqual(screens.slice().sort(),actual.filter(key=>key!=='M15'))
    await first('[data-size='+(mode==='duoTurn'?'duoFold':mode.replace(/Turn$/,''))+']').click()
    if(mode.endsWith('Turn'))await first('[data-rotate]').click()
    const keys=subset?subset.split(','):dirs
    for(const id of keys){
      try{
        await jump(id)
        await check(id)
      }catch(error){
        errors.push([id,error.message.slice(0,186)])
        if(out)await p.screenshot({path:path.join(out,id+'-error.png')})
        if(await first('#directory').isVisible())await first('#directory [data-close]').click()
      }
    }
    console.log('screens',entries.length,mode,'issues',JSON.stringify(errors).slice(0,1800))
    if(!subset){
      if(dirs.includes('Widgets')) {
        for(const [index,route] of ['X03','H04','S02','S01'].entries()){
          await jump('Widgets')
          await app.locator('.sample-widget.medium button').nth(index).click()
          await app.locator('body[data-screen='+route+']').waitFor()
        }
      }
      await jump('Guest')
      const guest=p.frameLocator('#guest')
      await guest.locator('#nick').fill('小南')
      await guest.locator('#join').click()
      await guest.locator('#menu article').first().waitFor()
      const picks=guest.locator('#menu article button').filter({hasText:'+'})
      const add=picks.first()
      await add.click()
      await guest.locator('#badge:not(:empty)').waitFor()
      await p.waitForTimeout(130)
      if(out)await p.screenshot({path:path.join(out,'joined.png')})
      await first('#context .action').click()
      await app.locator('.party-activity').click()
      const diner=app.locator('.party-person').filter({hasText:'小南'})
      await diner.locator('summary').click()
      if(out)await p.screenshot({path:path.join(out,'member-open.png')})
      await diner.locator('details[open] .party-selection').first().waitFor()
      assert.match(await app.locator('.party-person').filter({hasText:'小南'}).innerText(),/× 1/)
      if(out)await p.screenshot({path:path.join(out,'party.png')})
      await first('.mode [data-mode=study]').click()
      let refs=0
      for(let i=0;i<7;i++){
        await first('[data-chapter="'+i+'"]').click()
        refs+=await p.locator('.study-card a[href^=https]').count()
        if(out)await p.screenshot({path:path.join(out,'chapter-'+i+'.png')})
      }
      assert.equal(refs,22)
      await first('#study-receipt [data-example=Light]').click()
      await p.locator('#example-view[data-ready=Light]').waitFor()
      await first('.mode [data-mode=study]').click()
      await first('#chapterList [data-chapter="5"]').click()
      await first('.study-lead [data-jump]').click()
      await app.locator('#m-review-issues').waitFor({timeout:8000})
      await first('#reset').click()
      await first('[data-start=new]').click()
      await first('.case.ready').waitFor()
      await first('#sceneRows [data-jump=S01]').click()
      await app.locator('.first-meal h2').waitFor()
      assert.match(await app.locator('.first-meal h2').innerText(),/第一顿/)
      await first('#reset').click()
      await first('[data-start=demo]').click()
      await first('.case.ready').waitFor()
    }
    const issues=await p.evaluate(()=>studio.issues())
    errors.push(...issues.warnings,...issues.misses)
    // Follow the same link a phone receives from the comparison sheet.
    // Starting in portrait must not silently switch a selected Duo layout.
    if(!subset){
      const dims={slab:[402,874],slabTurn:[874,402],slabMax:[440,956],slabMaxTurn:[956,440],duoFold:[466,678],duoTurn:[678,466],duoOpen:[951,669],duoPort:[669,951]}
      await p.goto('about:blank')
      await p.setViewportSize({width:390,height:844})
      await p.goto(url+'#H01@'+mode)
      await first('.case.ready').waitFor()
      await p.waitForFunction(name=>document.querySelector('#hardware').dataset.device===name,mode)
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
      assert.deepEqual(await app.locator('body').evaluate(()=>[innerWidth,innerHeight]),dims[mode])
      assert.equal(await app.locator('.premiere[aria-hidden=false]').getAttribute('data-feature'),'amis')
      if(mode==='duoOpen')assert.equal(await first('#hardware').getAttribute('data-edge'),'right')
      if(out)await p.screenshot({path:path.join(out,'mobile-link.png')})
      const linked=await p.evaluate(()=>studio.issues())
      errors.push(...linked.warnings,...linked.misses)
    }
    if(out)fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({entries,errors},null,2))
    assert.deepEqual(errors,[])
    console.log('PASS routes, local assets, screen bounds'+(!subset?', guest/host actions, 22 references and two reset paths':''))
  }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,660),e.stack?.split('\n').slice(-5));process.exitCode=1})
