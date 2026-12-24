// End-to-end checks for the isolated, interactive example directory.
// node tools/preview/details-check.cjs preview.html output-dir [slab|duoOpen|...] [example,...]
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const [file,out,mode='slab',subset='']=process.argv.slice(2)
const url=file.startsWith('http')?file:pathToFileURL(path.resolve(file)).href
if(out)fs.mkdirSync(out,{recursive:true})
const dims={slab:[402,874],slabTurn:[874,402],slabMax:[440,956],slabMaxTurn:[956,440],duoFold:[466,678],duoTurn:[678,466],duoOpen:[951,669],duoPort:[669,951]}
;(async()=>{
  const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const p=await b.newPage({viewport:{width:1440,height:944},reducedMotion:'reduce',locale:'zh-SG',hasTouch:true})
  const errors=[],entries=[]
  p.setDefaultTimeout(5400)
  p.on('pageerror',e=>errors.push(e.message.slice(0,174)))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,164))})
  p.on('request',r=>{if(/^https?:/.test(r.url()) && r.url().split('#')[0]!==url.split('#')[0])errors.push('unexpected URL '+r.url().slice(0,106))})
  const first=sel=>p.locator(sel).first()
  const view=()=>p.frameLocator('#example-view').locator('body')
  const inspect=async()=>{
    return view().evaluate(async()=>{
      const box=document.documentElement
      const visible=el=>{
        const r=el.getBoundingClientRect()
        return r.width>3 && r.height>3 && r.top<innerHeight && r.left<innerWidth && r.right>0 && r.bottom>0
      }
      const imgs=Array.from(document.images).filter(visible)
      await Promise.all(imgs.map(img=>img.decode().catch(()=>null)))
      const what=document.querySelector('dialog[open]') || document.body
      const text=what.innerText.replace(/\s+/g,' ').trim()
      const signature=[text,scrollY,...Array.from(what.querySelectorAll('button[aria-pressed=true],button[aria-current=true],input,textarea,.premiere[aria-hidden=false],details[open],img[src]'))
        .filter(visible).map(el=>[el.getAttribute('aria-label'),el.dataset.feature,el.value,el.scrollLeft,el.getAttribute('src')?.slice(0,90),el.className,el.innerText?.slice(0,40)].join('|'))].join('/')
      const dlg=what.tagName==='DIALOG'?what.getBoundingClientRect():null
      return {route:tour.current(),title:text.slice(0,47),size:[innerWidth,innerHeight],wide:box.scrollWidth>innerWidth+1,
        broken:imgs.filter(el=>!el.naturalWidth).map(el=>el.src.slice(0,45)),overflow:!!dlg&&(dlg.left< -1 || dlg.top< -1 || dlg.right>innerWidth+1 || dlg.bottom>innerHeight+1),
        appearance:box.dataset.appearance,signature}
    })
  }
  async function ready(id){
    await p.locator('#example-view[data-ready="'+id+'"]').waitFor()
    await p.waitForTimeout(105)
  }
  const capture=async id=>{if(out)await first('#hardware').screenshot({path:path.join(out,id+'.png')})}
  try{
    await p.goto(url)
    await first('.case.ready').waitFor()
    await first('[data-size='+(mode==='duoTurn'?'duoFold':mode.replace(/Turn$/,''))+']').click()
    if(mode.endsWith('Turn'))await first('[data-rotate]').click()
    const app=p.frameLocator('#webview')
    await first('[data-directory]:visible').click()
    await first('#routes [data-jump="M07"]').click()
    await app.locator('textarea').first().fill('draft remains here')
    await first('[data-mode=moments]').click()
    const dirs=await p.locator('#detailRoutes [data-example]').evaluateAll(nodes=>nodes.map(el=>el.dataset.example))
    assert.equal(dirs.length,27)
    assert.equal(new Set(dirs).size,dirs.length)
    await ready('Meals')
    if(!process.env.DARK){
      await first('#appearance').click()
      await ready('Meals')
    }
    const keys=subset?subset.split(','):dirs
    for(const id of keys){
      try{
        await first('[data-directory]:visible').click()
        await first('#detailRoutes [data-example="'+id+'"]').click()
        await ready(id)
        const {signature,...start}=await inspect()
        await capture(id)
        const title=await first('#context h1').innerText()
        const action=await first('#context [data-try]').innerText()
        const bad=!title || !action || !start.title || start.wide || start.broken.length || start.overflow ||
          start.appearance!==(process.env.DARK?'night':'day') || String(start.size)!==String(dims[mode])
        if(bad)errors.push([id,start])
        await first('#context [data-try]').click()
        if(id==='Light')await p.frameLocator('#example-view').locator('.scan-summary').waitFor({timeout:11000})
        await p.waitForTimeout(185)
        const {signature:changed,...finish}=await inspect()
        const madeChange=signature!==changed || start.route!==finish.route
        if(!madeChange || finish.wide || finish.overflow || finish.broken.length)errors.push([id,action,madeChange,finish])
        if(!madeChange || process.env.BOTH)await capture(id+'-action')
        entries.push({id,title,action,start,finish,madeChange})
        console.log(id,start.route,finish.route,madeChange?'ok':'unchanged',bad?'layout':'')
      }catch(e){
        errors.push([id,e.message.slice(0,150)])
        console.log(id,e.message.slice(0,120))
        if(out)await p.screenshot({path:path.join(out,id+'-error.png')})
        if(await first('#directory').isVisible())await first('#directory [data-close]').click()
      }
    }
    await first('.mode [data-mode=tour]').click()
    assert.equal(await app.locator('textarea').first().inputValue(),'draft remains here')
    assert.equal(await p.locator('#example-view').count(),0)
    const issues=await p.evaluate(()=>studio.issues())
    errors.push(...issues.warnings,...issues.misses)
    if(!subset){
      await p.goto('about:blank')
      await p.setViewportSize({width:390,height:844})
      await p.goto(url+'#Split@'+mode)
      await ready('Split')
      assert.deepEqual((await inspect()).size,dims[mode])
      await first('#mobileNext').click()
      await first('#jumpMenu').click()
      await first('.search-dir input').fill('改时间')
      await first('.search-dir input').press('Enter')
      await ready('Change')
      if(out)await p.screenshot({path:path.join(out,'mobile.png')})
      const linked=await p.evaluate(()=>studio.issues())
      errors.push(...linked.warnings,...linked.misses)
    }
    console.log('screens',entries.length,mode,'issues',JSON.stringify(errors).slice(0,1900))
    if(out)fs.writeFileSync(path.join(out,'details.json'),JSON.stringify({entries,errors},null,2))
    assert.deepEqual(errors,[])
    console.log('PASS isolated examples, actions, local assets, screen bounds, mobile links and retained main draft')
  }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,535),e.stack?.split('\n').slice(-5));process.exitCode=1})
