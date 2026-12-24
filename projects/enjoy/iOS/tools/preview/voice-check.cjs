// Verify the exported rehearsal, including actual AudioBuffer scheduling. No mic or network.
const {webkit,chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
;(async()=>{
  const chrome=process.argv.includes('--chrome')
  const browser=chrome?await chromium.launch({channel:'chrome'}):await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const p=await browser.newPage({viewport:{width:1440,height:944},locale:'zh-SG',offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',e=>{if(/^https?:/.test(e.url()))errors.push(e.url())})
  p.setDefaultTimeout(9100)
  try{
    await p.addInitScript(()=>{
      const original=AudioBufferSourceNode.prototype.start
      const stop=AudioBufferSourceNode.prototype.stop
      window.starts=[]
      window.cancelled=[]
      AudioBufferSourceNode.prototype.start=function(...args){
        starts.push({duration:this.buffer?.duration,rate:this.playbackRate.value,state:this.context.state})
        return original.apply(this,args)
      }
      AudioBufferSourceNode.prototype.stop=function(...args){
        cancelled.push(this.buffer?.duration)
        return stop.apply(this,args)
      }
    })
    await p.clock.setFixedTime(new Date('2026-12-20T09:30:00Z'))
    await p.goto(pathToFileURL(resolve(process.argv[2])).href)
    const f=p.frameLocator('#webview')
    const one=q=>f.locator(q).first()
    const btn=sel=>one(sel).click()
    const read=fn=>one('body').evaluate(fn)
    const jump=key=>p.locator('#sceneRows [data-jump="'+key+'"]').click()
    const act=name=>p.locator('#context [data-act="'+name+'"]').click()
    await one('#assistant[open]').waitFor()
    // Store observed transitions in order. On a busy machine a synthetic
    // tap can resolve after the short thinking animation has already ended.
    await read(()=>{
      const dialog=document.querySelector('#assistant')
      window.voicePhases=[dialog.dataset.phase]
      new MutationObserver(()=>{
        const state=dialog.dataset.phase
        if(voicePhases.at(-1)!==state)voicePhases.push(state)
      }).observe(dialog,{attributeFilter:['data-phase']})
    })
    const frame=await (await p.locator('#webview').elementHandle()).contentFrame()
    const phase=word=>frame.waitForFunction(state=>{
      const at=voicePhases.indexOf(state)
      if(at<0)return false
      voicePhases.splice(0,at+1)
      return true
    },word)
    await phase('idle')
    assert(await read(()=>!assistant.classList.contains('listening')))
    const records=()=>read(()=>[s.plans.length,s.tables.length,JSON.stringify(s.profile)])
    const start=await records()
    await act('listen')
    await phase('listening')
    await one('.spoken-brief span').first().waitFor()
    assert(await read(()=>starts.some(clip=>clip.duration>0&&clip.state==='running')),
      'The first guest recording must be playing while the orb is visible')
    const mark=()=>one('.voice-seat').evaluate(n=>n.getBoundingClientRect().y)
    const center=await mark()
    await phase('review')
    assert(Math.abs(center-await mark())<3)
    assert.match(await one('.spoken-brief').innerText(),/6 人[\s\S]*1 位素食[\s\S]*3000/)
    await phase('thinking')
    await phase('speaking')
    assert.match(await one('.estimate-total').innerText(),/2888/)
    await one('.advice-reason[data-speaking]').waitFor()
    const booked=await read(()=>starts)
    assert(booked.length>=4&&booked.every(x=>x.duration>0&&x.state==='running'))
    // Price-only repeat is a local playback preference. It must not add
    // a third proposal to the history or change the displayed quote.
    if(await p.locator('#context [data-act="priceSample"]').count()){
      const priceAgain=async()=>{
        const before=await read(()=>starts.length)
        await act('priceSample')
        await phase('listening')
        await phase('speaking')
        await one('.estimate-total[data-speaking]').waitFor()
        const clips=await read(()=>starts)
        assert.equal(clips.length-before,3)
        assert.match(await one('.estimate-total').innerText(),/2888/)
        const quote=clips.at(-2)
        return quote.duration/quote.rate
      }
      const slow=await priceAgain()
      const regular=await priceAgain()
      assert(slow>regular*1.08)
    }
    await act('listen')
    await phase('listening')
    await phase('review')
    await phase('thinking')
    await one('.proposal-diff').waitFor()
    assert.match(await one('.advice-brief').innerText(),/19:30.*8 人.*1 位素食/)
    assert.match(await one('.estimate-total').innerText(),/3884/)
    assert.match(await one('.proposal-diff').innerText(),/996[\s\S]*2888/)
    await one('.advice-brief[data-speaking]').waitFor()
    const second=await read(()=>[starts.length,cancelled.length])
    assert(second[0]>booked.length&&second[1]>=booked.length,'old answer must be cancelled')
    await btn('#assistant .ai-input .ai-mic')
    await phase('listening')
    await phase('review')
    await phase('speaking')
    await one('[data-private-figures] .advice-brief[data-speaking]').waitFor()
    assert.match(await one('.advice-brief').innerText(),/19:30.*6 人/)
    assert.match(await one('.estimate-total').innerText(),/2888/)
    const third=await read(()=>[starts.length,cancelled.length])
    assert.equal(third[0]-second[0],3,'one guest, party and time only')
    assert.equal(await p.locator('#context [data-act="priceSample"]').count(),0)
    assert(third[1]>=second[0])
    await act('voiceUndo')
    assert.match(await one('.estimate-total').innerText(),/3884/)
    await act('voiceUndo')
    assert.match(await one('.estimate-total').innerText(),/2888/)
    assert.deepEqual(await records(),start)
    await jump('X01')
    await btn('#assistant .ai-input .ai-mic')
    await phase('listening')
    await one('.spoken-brief span').waitFor()
    await act('voicePause')
    await phase('held')
    await p.waitForTimeout(2000)
    assert.equal(await one('.advice-view').count(),0)
    await act('voiceMore')
    await phase('listening')
    await btn('.voice-quiet')
    await phase('review')
    await btn('.ai-send')
    await phase('thinking')
    await phase('idle')
    assert.match(await one('.advice-brief').innerText(),/7 人/)
    assert(await read(()=>assistant.querySelector('.ai-hint').innerText.includes('仅显示文字')))
    await jump('Present')
    const shown=one('.present-copy')
    await shown.waitFor()
    const a=await shown.innerText()
    const drag=async(dx,check)=>{
      const box=await shown.boundingBox(),x=box.x+box.width*.72,y=box.y+box.height/2
      await p.mouse.move(x,y)
      await p.mouse.down()
      try{
        await p.mouse.move(x+dx,y,{steps:8})
        if(check)assert(await shown.evaluate(n=>n.style.transform.includes('translateX')))
      }finally{await p.mouse.up()}
    }
    await p.waitForTimeout(440)
    await drag(-20,true)
    assert.equal(await shown.innerText(),a)
    await p.waitForTimeout(350)
    await drag(-135,true)
    assert.notEqual(await shown.innerText(),a)
    assert.match(await one('.presenter footer').innerText(),/2 \/ 3/)
    await btn('.present-language [data-language=zh]')
    assert.doesNotMatch(await shown.innerText(),/\$|费用|预算|备注/)
    await btn('.presenter header>.plain')
    await jump('Quiz')
    const item=await one('.taste-question h2').innerText()
    await btn('.taste-quiz .jchoices button')
    assert.notEqual(await one('.taste-question h2').innerText(),item)
    assert.equal(await one('.taste-progress i.answered').count(),1)
    await jump('M04')
    await btn('[data-look=day]')
    assert.equal(await one('html').getAttribute('data-appearance'),'day')
    await btn('[data-look=cinema]')
    await p.waitForTimeout(660)
    assert.equal(await one('.look-rim,.seat-imprint,.glass-flash,.calendar-glint').count(),0)
    assert.deepEqual(errors,[])
    assert.deepEqual(await p.evaluate(()=>studio.issues()),{warnings:[],misses:[]})
    console.log('PASS exported voice turns, pace, interruption, revision, quiet mode, manual release, staff drag, quiz and settings')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
