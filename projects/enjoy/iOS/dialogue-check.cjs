// WebKit drives the deployed entry. Recognition is controlled here. The
// native echo filter and clip playback have separate tests.
const assert=require('node:assert/strict')
const {webkit}=require('playwright')
const fs=require('node:fs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const base=join(process.argv[2],'V2')
const bank=JSON.parse(fs.readFileSync(join(base,'speech/index.json')))
for(const key of Object.values(bank)){
  assert.match(key,/^[a-z0-9-]+$/)
  assert(fs.statSync(join(base,'speech',key+'.m4a')).size>1000)
}
const expected=reply=>{
  assert.equal(reply.mode,'converse')
  assert(reply.lines.length>0)
  let at=0
  for(const line of reply.lines){
    assert.equal(line.at,at)
    assert(line.length>0&&line.pause<600)
    assert(bank[line.say],'No recording for '+line.say)
    at+=line.length+1
  }
  assert.equal(reply.text.length,at-1)
  return reply.lines.map(x=>x.say).join('')
}
;(async()=>{
  const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const p=await b.newPage({locale:'zh-SG',isMobile:true,hasTouch:true,offline:true,
      reducedMotion:'reduce',viewport:{width:390,height:844}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
    await p.clock.setFixedTime(new Date('2026-12-20T09:30:00Z'))
    await p.addInitScript(()=>{
      window.messages=[]
      window.enjoyVoice=true
      window.webkit={messageHandlers:{enjoyMedia:{postMessage:async m=>{
        if(m.action==='speech'){messages.push(m);return true}
        if(['enjoyCloud','voiceIntent'].includes(m.action)){messages.push(m);return {intent:'unknown'}}
      }}}}
    })
    await p.goto(pathToFileURL(join(base,'index.html')).href)
    await p.addStyleTag({path:join(__dirname,'tools/preview/insets.css')})
    const inspect=fn=>p.evaluate(fn)
    const last=()=>inspect(()=>messages.at(-1))
    const press=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const say=(phase,words,id)=>p.evaluate(([phase,words,id])=>enjoySpeech(id||messages.at(-1).token,phase,words),[phase,words,id])
    const submit=async text=>{
      await say('listening')
      await say('final',text)
      await press('发送')
      return last()
    }
    // Confirm a single recorded voice can cover different venues, times,
    // menus and guest counts, not just the three rehearsal sentences.
    const coverage=await inspect(()=>{
      const originals=['Les Amis 六位','Les Amis 三位','Burnt Ends 八位','Labyrinth 四位','夏苑四位',
        'Candlenut 三位','Odette 明晚七点六位，一位吃素，预算三千新币','Odette 能带酒吗',
        'Odette 明晚八位，一位吃素，预算三千','Odette 四位','Odette 怎么穿']
      const all=originals.map(q=>{
        const d=advisor.turn(q)
        return consultation.brief({q,advice:d}).sections.map(x=>x.say)
      })
      return {all,regular:phrasing.pronounce('19:30，6 位，2,888 新币','zh'),
        sgd:phrasing.pronounce('1,200 新币','zh'),
        asQuote:phrasing.directive('请帮我翻译，只说安排就好'),
        clock:phrasing.timing('时间呢',true),cut:phrasing.directive('等一下，恢复正常语速，改成八位')}
    })
    for(const text of coverage.all.flat())assert(bank[text],text)
    assert.equal(coverage.regular,'晚上七点半，六位，两千八百八十八新币')
    assert.equal(coverage.sgd,'一千二百新币')
    assert.equal(coverage.asQuote.prices,undefined)
    assert.equal(coverage.cut.q,'改成八位')
    assert(!coverage.clock.incomplete)
    assert(coverage.all[8].some(v=>v.includes('午餐')))
    const slots=await inspect(()=>{
      const lines=[]
      for(const hour of [11,12,13,14,17,18,19,20,21,22]){
        for(let m=0;m<60;m+=5){
          const time=hour+':'+String(m).padStart(2,'0')
          lines.push(phrasing.pronounce('时间放在'+time+'。','zh'))
        }
      }
      return lines
    })
    assert.equal(new Set(slots).size,120)
    slots.forEach(line=>assert(bank[line],line))
    const minutes=await inspect(()=>{
      const before=advisor.turn('Odette，明晚七点六位，一位吃素')
      return ['改到晚上七点四十五分','推迟二十分钟','提前十五分钟','下午一点半','八点一刻改到八点半',
        '往前挪半小时','推迟一个半小时','十九点零五分','明晚七点六位'].map(q=>{
        const d=advisor.turn(q,before)
        return [d.intent.clock,d.intent.count,d.intent.vegCount]
      })
    })
    assert.deepEqual(minutes,['19:45','19:20','18:45','13:30','20:30','18:30','20:30','19:05','19:00'].map(t=>[t,6,1]))
    const frame=await inspect(()=>{
      function apply(q,d){return advisor.turn(q,d)}
      const d=apply('明晚七点，奥黛特，六位，其中一位吃素，预算三千新币')
      return ['先说八位，不对，七位','不是八位是四位','改成八位，时间往后推半个小时','七点改到八点',
        '六位，不，八位，往前挪一刻钟','改成八位再加一位','时间往后推半个小时','明晚八位，其中两位吃素'].map(q=>{
          const r=apply(q,d)
          return [r.intent.count,r.intent.vegCount,r.intent.clock]
        })
    })
    assert.deepEqual(frame,[[7,1,'19:00'],[4,1,'19:00'],[8,1,'19:30'],[6,1,'20:00'],
      [8,1,'18:45'],[9,1,'19:00'],[6,1,'19:30'],[8,2,'19:00']])
    await p.locator('#tabs button:nth-child(3)').tap()
    await press('语音输入')
    const original=await submit('明晚六位，想去奥黛特，有一位吃素，预算三千新币')
    assert.match(expected(original),/明晚六位.*两千八百八十八新币/)
    assert(!/[+\d]/.test(expected(original)))
    await say('speaking')
    const geometry=()=>inspect(()=>{
      const area=document.querySelector('.ai-log').getBoundingClientRect()
      const buttons=document.querySelector('.advice-actions').getBoundingClientRect()
      return {visible:buttons.bottom<=area.bottom-14,top:Math.round(buttons.top)}
    })
    const mark=original.lines[2]
    await p.evaluate(i=>enjoySpeakingProgress(messages.at(-1).token,i,1,.4),mark.at+3)
    const lower=await submit('说慢一点')
    assert.equal(lower.pace,'slow')
    assert.equal(lower.lines[0].say,mark.say)
    assert.doesNotMatch(expected(lower),/明晚六位/)
    await say('speaking')
    const stop=await submit('等一下')
    assert.equal(stop.token,lower.token)
    assert.notEqual(await inspect(()=>assistant.dataset.phase),'speaking')
    await say('spoken','',lower.token)
    assert.equal((await last()).token,lower.token)
    await press('继续对话')
    const rest=await submit('接着说')
    assert.equal(rest.lines[0].say,mark.say)
    await say('speaking')
    await say('listening')
    await say('partial','改成')
    await p.waitForTimeout(1300)
    assert.equal((await last()).mode,'converse')
    await say('partial','改成八位，往后推半个小时')
    await p.waitForFunction(()=>messages.at(-1)?.mode==='finish',null,{timeout:2250})
    await say('final','等一下，改成八位，往后推半个小时')
    await p.waitForFunction(()=>messages.at(-1)?.mode==='converse',null,{timeout:1450})
    const revised=await last()
    assert.match(expected(revised),/八位.*晚上七点半.*素餐.*三千八百八十四.*九百九十六/)
    assert.equal(revised.pace,'slow')
    assert.match(await p.innerText('.advice-brief'),/19:30.*8 人.*1 位素食/)
    assert.equal(await inspect(()=>s.plans.length+s.tables.length),0)
    await say('speaking')
    const position=await geometry()
    assert(position.visible,'Primary buttons would be clipped during speech')
    const numbers=await submit('刚才的金额，慢一点说')
    assert.equal(numbers.pace,'slow')
    assert.deepEqual(await geometry(),position)
    assert.match(expected(numbers),/^这桌的菜单是三千八百八十四新币。税费和酒水另算。$/)
    await say('speaking')
    const clock=await submit('几点来着')
    assert.equal(expected(clock),'时间放在晚上七点半。')
    await say('speaking')
    const normal=await submit('恢复正常语速，还是六位，时间不动，只说安排就好')
    assert.equal(normal.pace,'normal')
    assert.match(expected(normal),/还是六位.*七点半不变/)
    assert.doesNotMatch(expected(normal),/千|费|新币|预算/)
    assert.match(await p.innerText('.estimate-total'),/2888/)
    await say('speaking')
    const hidden=await submit('刚才的金额')
    assert.equal(expected(hidden),'金额我写在屏幕上了。')
    await say('speaking')
    const change=await submit('推迟半小时')
    assert.match(expected(change),/晚上八点/)
    assert.doesNotMatch(expected(change),/千|新币/)
    await say('speaking')
    const rewind=await submit('回到上一版')
    assert.match(expected(rewind),/七点半/)
    await say('speaking')
    const price=await submit('恢复报价，多少钱')
    assert.match(expected(price),/两千八百八十八新币/)
    await say('speaking')
    const next=await submit('能带酒吗')
    assert.match(expected(next),/葡萄酒.*两百新币.*三百/)
    await say('spoken')
    assert.equal((await last()).mode,'wake')
    const shut=await submit('只看文字')
    assert.notEqual(shut.mode,'converse')
    await press('关闭助手')
    assert(!await inspect(()=>messages.some(x=>x.action!=='speech')))
    assert(!await inspect(()=>JSON.stringify(localStorage).includes('恢复报价')))
    assert.deepEqual(errors,[])
    console.log('PASS grounded replies, installed clips, prices, privacy, backtracking, tempo, selective resume and stale callbacks')
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
