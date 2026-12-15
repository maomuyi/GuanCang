// Packaged WebKit flow with deterministic voice/model callbacks. No microphone or network.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const [app,out]=process.argv.slice(2)
;(async()=>{
  const b=await webkit.launch()
  try {
    const size={width:390,height:844},errors=[]
    for(const reduced of [false,true]) {
      const recording=out && process.env.ENJOY_RECORD && !reduced
      const p=await b.newPage({locale:'zh-CN',viewport:reduced?{width:320,height:568}:size,hasTouch:true,
        reducedMotion:reduced?'reduce':'no-preference',
        ...(recording?{recordVideo:{dir:out,size}}:{})})
      p.setDefaultTimeout(6000)
      p.on('pageerror',e=>errors.push(e.message))
      await p.addInitScript(()=>{
        window.enjoyVoice=true
        window.webkit={messageHandlers:{enjoyMedia:{async postMessage(m){
          if(m.action==='speech'){window.message=m;return true}
          if(m.action==='voiceIntent') {
            await new Promise(resolve=>setTimeout(resolve,1250))
            return m.text.includes('餐厅')?{intent:'order',steps:['search','choose','compose'],keyword:'',guests:2}:{intent:'unknown'}
          }
        }}}}
      })
      const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
      const wait=ms=>p.waitForTimeout(ms)
      const say=(status,text)=>p.evaluate(([status,text])=>enjoySpeech(message.token,status,text),[status,text])
      const snapshot=async name=>{
        assert(await p.evaluate(()=>[...document.querySelectorAll('.ai-stage,.ai-input,.ai-log,.plan-voice')].every(x=>x.scrollWidth<=x.clientWidth+1)),name)
        if(out)await p.screenshot({path:out+'/'+(reduced?'small-':'')+name+'.png'})
      }
      const hash=()=>p.evaluate(()=>document.querySelector('.voice-light').toDataURL().slice(0,20000))
      await p.goto(pathToFileURL(app+'/V2/index.html').href)
      await tap('AI 助手')
      await say('listening')
      await wait(720)
      await snapshot('listen')
      assert.equal(await p.locator('.ai-brand,.voice-seat .ic').count(),0)
      assert.equal(await p.locator('.voice-toggle').innerText(),'')
      assert.equal(await p.locator('.voice-seat .voice-light').count(),1)
      assert(await p.evaluate(()=>+getComputedStyle(assistant,'::after').opacity>0))
      const a=await hash()
      await wait(650)
      assert.equal(a===await hash(),reduced)
      if (!reduced) {
        await p.evaluate(()=>{let i=0;const timer=setInterval(()=>{
          enjoyVoiceLevel(message.token,.48+.32*Math.sin(i*.68));if(++i>26)clearInterval(timer)
        },85)})
      }
      await say('partial','两个人')
      await wait(630)
      await snapshot('talk')
      await say('partial','两个人，人均五十')
      await wait(720)
      await say('final','两个人，人均五十，找家餐厅配一桌')
      await wait(510)
      await snapshot('review')
      await p.locator('[data-phase="thinking"]').waitFor()
      await wait(460)
      await snapshot('thinking')
      await p.locator('.ai-place').first().waitFor()
      await say('speaking')
      await wait(860)
      await snapshot('choices')
      await wait(1200)
      await say('spoken')
      await say('listening')
      await wait(740)
      await say('final','第一家')
      await p.locator('.ai-meal').waitFor()
      await say('speaking')
      await wait(720)
      await snapshot('answer')
      assert(await p.locator('.ai-input .voice-light').isVisible())
      assert.equal(await p.locator('.voice-light').count(),1)
      await wait(1150)
      await say('spoken')
      await say('listening')
      await wait(700)
      await tap('暂停对话')
      await wait(450)
      await snapshot('paused')
      assert.equal(await p.evaluate(()=>+getComputedStyle(assistant,'::after').opacity),0)
      assert(await p.getByRole('button',{name:'继续对话',exact:true}).isVisible())
      await tap('关闭助手')
      assert.equal(await p.locator('.voice-light').count(),0)
      if(recording) console.log(await p.video().path())
      await p.close()
    }
    assert.deepEqual(errors,[])
    console.log('PASS motion, reduced motion, voice states, meal selection, cleanup')
  } finally {await b.close()}
})()
