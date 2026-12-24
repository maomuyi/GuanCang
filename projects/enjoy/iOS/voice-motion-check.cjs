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
        if(matchMedia('(prefers-reduced-motion:reduce)').matches){
          const original=HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            return type==='webgl2'?null:original.call(this,type,...args)
          }
        }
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
      await tap('餐饮顾问')
      await p.locator('.advisor-art .voice-light').waitFor()
      assert.equal(await p.locator('.advisor-art canvas').count(),1)
      await tap('语音输入')
      await say('listening')
      await wait(720)
      await snapshot('listen')
      assert.equal(await p.locator('.ai-brand,.voice-seat .ic:visible').count(),0)
      assert.equal(await p.locator('.voice-toggle').innerText(),'')
      assert.equal(await p.locator('.voice-seat .voice-light').count(),1)
      assert.equal(await p.locator('.advisor-art canvas:visible').count(),0)
      const shape=await p.locator('.voice-seat .voice-light').evaluate(el=>{
        const width=el.width,height=el.height,box=el.getBoundingClientRect()
        const sample=document.createElement('canvas')
        sample.width=width;sample.height=height
        const c=sample.getContext('2d')
        c.drawImage(el,0,0)
        const pixels=c.getImageData(0,0,width,height).data
        let top=height,bottom=0,left=width,right=0
        for(let i=3;i<pixels.length;i+=4){
          if(pixels[i]<105)continue
          const at=i>>2,x=at%width,y=Math.floor(at/width)
          top=Math.min(top,y);bottom=Math.max(bottom,y)
          left=Math.min(left,x);right=Math.max(right,x)
        }
        const center=((height>>1)*width+(width>>1))*4
        return {width:(right-left)/width,height:(bottom-top)/height,
          square:Math.abs(box.width-box.height)<1,
          lit:Math.max(...pixels.slice(center,center+3))>110,
          centered:Math.abs(left+right-width)<width*.14&&Math.abs(top+bottom-height)<height*.14}
      })
      assert(shape.square&&shape.lit&&shape.centered&&Math.min(shape.width,shape.height)>.55&&
        Math.abs(shape.width-shape.height)<.15,'Expected a centered, illuminated orb: '+JSON.stringify(shape))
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
