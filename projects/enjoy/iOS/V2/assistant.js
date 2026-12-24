// The assistant floats above the current tab. Only the chosen task navigates.
;(() => {
  const find = selector => assistant.querySelector(selector)
  const native=window.webkit?.messageHandlers?.enjoyMedia
  const voiceEnabled=!!(window.enjoyVoice && native)
  const bridge=voiceEnabled ? native : rehearsal || native
  let voiceDraft=false, reviewing=false, finishing=false, cloudConsent
  let continuous=false, speaking=false, idleTimer, playbackTimer
  let keyboard=false, press=null, pendingHold, hold, modeButton
  let soundFrames=0
  let gapTimer,slowTimer,breathing=false,slow=false,prefix='',lastSound=0,partialAt=0
  let token, pause, viewport, input, target, mic, send, hint
  let light,scene,thinking='',lightTurn=0
  let sampleVoice=false,manual=false,delivery=null,pendingTurn=0,discreet=false
  let prices=true,pace='normal',reviewDelay=1800
  const showcase=!!rehearsal&&!voiceEnabled
  const supportsSpeech=voiceEnabled||showcase
  window.enjoyVoiceLevel=(id,value)=>{
    if (!token || id!==token || !assistant.open || speaking || !Number.isFinite(value)) return
    light?.meter(value)
    // A level is evidence of sound, not of a successful transcription.
    if (soundFrames<3 && !finishing && !input.value && assistant.classList.contains('listening')) {
      soundFrames=value>.36 ? soundFrames+1 : 0
      if (soundFrames===3) refresh()
    }
    if (value>.42 && !finishing && !press && voiceDraft && partialAt) {
      lastSound=performance.now()
      if (breathing && lastSound-partialAt<3500) {
        breathing=false
        refresh()
        signalGap(id)
      }
    }
  }
  let threads = new Map()
  // Unsent keyboard input belongs to this context only. Never retain spoken
  // transcripts, sent prompts, guest sessions or a cloud consent decision.
  const drafts=new Map()
  let draftScope=''
  function draftKey() {
    const id=target?.value || ''
    const a=id && table(id)
    if (id && (!a || a.guestView || a.left || a.status==='ended')) return ''
    return JSON.stringify([draftScope,id])
  }
  function rememberDraft(text) {
    const key=draftKey()
    if (!key) return
    drafts.delete(key)
    if (!text.trim()) return
    drafts.set(key,text)
    if (drafts.size>10) drafts.delete(drafts.keys().next().value)
  }
  function restoreDraft() {
    const key=draftKey()
    const value=key && drafts.get(key)
    input.value=value || ''
    if (value && voiceEnabled) keyboard=true
    return !!value
  }
  window.addEventListener('pagehide',()=>drafts.clear())

  function fit() {
    if (!assistant.open) return
    assistant.style.height = (viewport?.height || innerHeight) + 'px'
    assistant.style.top = (viewport?.offsetTop || 0) + 'px'
    assistant.classList.toggle('typing', innerHeight - (viewport?.height || innerHeight) > 100)
    if (find('.voice-seat')) refresh()
  }
  function signalGap(id) {
    clearTimeout(gapTimer)
    gapTimer=setTimeout(()=>{
      if (token!==id || !voiceDraft || press || finishing || !assistant.classList.contains('listening')) return
      if (performance.now()-lastSound<450 && performance.now()-partialAt<3500) return signalGap(id)
      breathing=true
      refresh()
    },680)
  }

  // Native partial results replace each other. After “keep talking” only the
  // new segment changes; the previous segment is held locally until submission.
  function scheduleFinish(id,text) {
    partialAt=performance.now()
    lastSound=0
    signalGap(id)
    const {silence}=phrasing.timing(text,!!thread().entries.at(-1)?.advice)
    const check=()=>{
      if (token!==id || finishing || press) return
      const now=performance.now()
      if (now-lastSound<650 && now-partialAt<4100) {
        pause=setTimeout(check,320)
        return
      }
      finishSpeech()
    }
    pause=setTimeout(check,silence)
  }

  function waitControls(phase,hasText) {
    const bar=find('.voice-wait')
    if (!bar) return
    const sayDone=phase==='breath'
    const held=phase==='held'
    const more=held||phase==='review'||phase==='transcribing'&&hasText
    const edit=slow && phase==='thinking' && !!thinking
    const visible=!!(sayDone || more || edit) && !press && (!keyboard||edit)
    bar.hidden=!visible
    assistant.classList.toggle('has-wait',visible)
    if (!visible) return
    const label=held?t('尚未发送','Not sent'):edit ? t('还在处理，可以先修改','Still working. You can edit') :
      sayDone ? t('可以继续说','You can keep talking') :
      reviewing ? t('将自动发给顾问','Auto-send to advisor') : t('还想补充？','Anything else?')
    const status=bar.querySelector('span')
    if (status.textContent!==label) status.textContent=label
    const button=bar.querySelector('button')
    button.textContent=edit ? t('修改问题','Edit request') : sayDone ? t('说完了','Done') : t('接着说','Keep talking')
    button.onclick=()=>{
      if (edit && thinking) {
        thread().turn++
        input.value=thinking
        voiceDraft=false
        useKeyboard()
      } else if (sayDone && breathing) finishSpeech()
      else if (more && (finishing || reviewing || held)) {
        const saved=input.value.trim()
        stop()
        start('wake',saved)
      }
    }
  }

  // Keep the visible invitation stable. Late replies belong to the next visit.
  let invitation,ideas=[],ideaIndex=0
  // Keep the original suggestion and its action together. Browsing a dish
  // never submits a request, opens the microphone or changes the home deck.
  function prepareIdeas(){
    const active=table(target.value)
    const first=welcome(active)
    ideas=[first]
    ideaIndex=0
    if(canManageTable(active)){
      // Once seated, swipe through the actual order, not other restaurants.
      for(const id of new Set(active.items.map(i=>i.dish))){
        const d=dish(id)
        if(!d||d.store!==active.store)continue
        const photo=menuPhoto(d)
        if(!photo?.src)continue
        ideas.push({title:name(d),art:photo.src,credit:photo.label,caption:t('本桌已选 · 看详情','On this table · Details'),
          open:()=>{
            const a=table(active.id)
            if(!a||!canManageTable(a)||!a.items.some(i=>i.dish===id)){
              prepareIdeas();refresh()
              return showHint(t('餐桌已更新','The order has changed'))
            }
            go('D03',{store:d.store,dish:d.id,forTable:a.id})
          }})
      }
    }else if(!target.value&&s.city==='sg'){
      const candidates=guides.recommended()
      const focused=current().p.focus
      candidates.sort((a,b)=>Number(b.key===focused)-Number(a.key===focused))
      for(const g of candidates){
        const dishes=salon.picks(g)
        if(!dishes.length)continue
        const pick=salon.specialty(g,dishes[0])
        if(!pick.src||!pick.label)continue
        ideas.push({title:g.name,art:pick.src,credit:t('AI 示意图','AI illustration'),caption:pick.label+t(' · 看菜单',' · Menu'),
          open:()=>go('D01',{store:g.id,featured:dishes.map(d=>d.token)})})
      }
    }
    invitation={...first,table:target.value}
  }
  function ideaArt(show){
    const turn=find('.idea-next')
    if(!turn)return
    const available=!!(show&&ideas.length>1)
    turn.hidden=!available
    const wrap=find('.advisor-art')
    const key=available&&invitation?.art?String(ideaIndex):''
    if((wrap.dataset.idea||'')===key)return
    wrap.dataset.idea=key
    wrap.querySelector('.idea-plate')?.remove()
    if(!key)return
    const plate=document.createElement('span')
    plate.className='idea-plate'
    plate.innerHTML='<img src="'+esc(invitation.art)+'" alt="" draggable="false">'+
      (invitation.credit?'<small>'+esc(invitation.credit)+'</small>':'')
    wrap.append(plate)
  }
  function bindIdeas(){
    const turn=find('.idea-next'),stage=find('.ai-stage'),wrap=find('.advisor-art')
    const enabled=()=>assistant.open&&!turn.hidden&&!input.value&&!token&&!thinking&&!voiceDraft&&!keyboard
    let drag
    function cycle(dir){
      if(!enabled())return
      ideaIndex=(ideaIndex+dir+ideas.length)%ideas.length
      invitation={...ideas[ideaIndex],table:target.value}
      refresh()
      reservation.tick()
      if(motion.reduce.matches)return
      for(const el of [wrap,find('.voice-title'),find('.plan-voice p')]){
        el.animate([{opacity:.22,translate:(dir*28)+'px 0'},{opacity:1,translate:'0 0'}],
          {duration:320,easing:'cubic-bezier(.18,.73,.22,1)'})
      }
    }
    turn.onclick=()=>cycle(1)
    turn.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault()
      cycle(e.key==='ArrowLeft'?-1:1)
    }
    stage.addEventListener('pointerdown',e=>{
      if(!enabled()||!e.isPrimary||e.button!==0||e.clientX<24||!outside(e.target))return
      const face=wrap.querySelector('.idea-plate')||wrap.querySelector('.voice-light')
      const r=face?.getBoundingClientRect()
      if(!r?.width||Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)>r.width*.48)return
      drag={x:e.clientX,y:e.clientY,id:e.pointerId}
      try{stage.setPointerCapture(e.pointerId)}catch{drag=null}
    })
    stage.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return
      const dx=e.clientX-drag.x
      if(!motion.reduce.matches)wrap.style.translate=(38*Math.tanh(dx/110))+'px 0'
    })
    function end(e){
      if(drag?.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      drag=null
      backdropPress=false
      const from=wrap.style.translate
      wrap.style.removeProperty('translate')
      if(e.type==='pointerup'){
        if(Math.abs(dx)>Math.max(35,Math.abs(dy)*1.15))return cycle(dx<0?1:-1)
        if(Math.hypot(dx,dy)<9&&enabled()){
          if(ideaIndex&&invitation.art)return invitation.open()
          return cycle(1)
        }
      }
      if(from&&!motion.reduce.matches)wrap.animate([{translate:from},{translate:'0 0'}],{duration:180,easing:'ease-out'})
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,end)
  }
  const cityClocks=new Map()
  // Only derived categories leave the web view. Keep the date and exact
  // plan/table actions local, including when the cloud returns late.
  const welcomeCache=new Map()
  function usualParty(day){
    const counts=s.plans.filter(p=>p.date?.slice(0,10)<day&&Number.isInteger(p.count)&&p.count>0&&p.count<=8)
      .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map(p=>p.count)
    if(counts.length<2)return 0
    return counts.find(n=>counts.filter(v=>v===n).length>counts.length/2)||0
  }
  function applyWelcome(base,card){
    if(!card)return base
    const {title,caption}=card
    const safe=text=>typeof text==='string'&&/^[\u3400-\u9fff，、。？]{5,21}$/u.test(text)&&
      !/已订|订好|预订|已安排|已为|订座|确认|你常|您常|上次|照旧|付款|下单|过敏|下雨|下雪|气温/.test(text)
    if(!safe(title)||title.length>14)return base
    const result={...base,title}
    if(!base.query||!safe(caption))return result
    const conditions=/今天午餐|明天午餐|今晚|明晚|[一两二三四五六七八九十]+位|品鉴菜单|包间|安静|法餐/g
    const anchors=base.caption.match(conditions)
    const terms=caption.match(conditions)
    if(!anchors||anchors.sort().join()!==terms?.sort().join()||!advisor.handles(caption)||
        /不要|不想|别|取消|推荐以外|改成|后天|昨天|中午|早餐|晚餐|[人元点]|不吃|忌口/.test(caption))return result
    return {...result,caption,open:()=>submit(caption)}
  }
  const welcomeStore=key+'.greetings.v1'
  function readCards(){
    try{
      const rows=JSON.parse(localStorage.getItem(welcomeStore)||'[]')
      return new Map(rows.slice(-24).filter(([,v])=>v.style===2&&v.saved<=Date.now()&&Date.now()-v.saved<7*86400000))
    }catch{return new Map()}
  }
  const savedCards=readCards()
  const consentKey=key+'.startupGreetings.v1'
  try{window.enjoyWelcomeEnabled=localStorage.getItem(consentKey)==='yes'}catch{window.enjoyWelcomeEnabled=false}
  window.setWelcomeEnabled=enabled=>{
    window.enjoyWelcomeEnabled=enabled
    try{localStorage.setItem(consentKey,enabled?'yes':'no')}catch{}
    if(enabled)prepareWelcome()
  }
  let prepared
  function personalize(base,context,day,prepare){
    if(s.lang==='en')return base
    const id=JSON.stringify(context)
    const cached=savedCards.get(id)
    const age=Date.now()-cached?.saved
    const card=age>=0&&age<7*86400000?cached:null
    const signature=[day,id,base.title,base.caption].join('|')
    if(!prepare&&prepared?.signature===signature&&prepared.card===card){
      // A different local plan can have the same time. Never reuse its navigation closure.
      return base.query?prepared.value:{...base,title:prepared.value.title}
    }
    const current=base
    const prior=applyWelcome(current,card)
    if(prepare)prepared={signature,card,value:prior}
    const samePeriod=lastContext===day+id
    if(prepare)lastContext=day+id
    if(!prepare||(prepare==='clock'&&samePeriod)||s.offline||!window.enjoyCloud||!window.enjoyWelcomeEnabled||
       (age>=0&&age<3600000)||welcomeCache.get(id)>Date.now())return prior
    if(welcomeCache.size>=24)welcomeCache.delete(welcomeCache.keys().next().value)
    welcomeCache.set(id,Date.now()+300000)
    Promise.resolve().then(()=>native.postMessage({action:'enjoyCloud',request:{action:'welcome',context}}))
      .then(card=>{
        const result=applyWelcome(current,card)
        if(result===current||!window.enjoyWelcomeEnabled)return
        savedCards.delete(id)
        if(savedCards.size>=24)savedCards.delete(savedCards.keys().next().value)
        const record={saved:Date.now(),style:2,title:result.title,caption:base.query?result.caption:''}
        savedCards.set(id,record)
        if(prepared?.signature===signature)prepared={signature,card:record,value:result}
        try{localStorage.setItem(welcomeStore,JSON.stringify([...savedCards]))}catch{}
      }).catch(()=>{})
    return prior
  }
  function welcome(selected,prepare=false){
    const zone=s.city==='tokyo'?'Asia/Tokyo':s.city==='kl'?'Asia/Kuala_Lumpur':'Asia/Singapore'
    if(!cityClocks.has(zone))cityClocks.set(zone,new Intl.DateTimeFormat('en-GB',{
      timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
    }))
    const parts=Object.fromEntries(cityClocks.get(zone).formatToParts(new Date()).map(x=>[x.type,x.value]))
    const day=parts.year+'-'+parts.month+'-'+parts.day,clock=parts.hour+':'+parts.minute
    const hour=Number(parts.hour),month=Number(parts.month)
    const weekend=[0,6].includes(new Date(day).getUTCDay())
    const usual=usualParty(day)
    const period=hour<5?0:hour<11?1:hour<14?2:hour<17?3:hour<21?4:5
    const card=(task,base,guests=0)=>personalize(base,{city:s.city,month,period,weekend,
      habit:Math.min(3,usual),returning:s.meals.length>0,task,guests},day,prepare)
    if(selected&&!selected.left&&selected.status!=='ended')return card('table',{
      title:t('还想加道菜吗？','What else shall we order?'),
      caption:t('回到这一桌','Return to this table'),open:()=>go('T01',{table:selected.id})
    })
    // Plans use Singapore wall time. Never infer a reservation from one.
    if(s.city==='sg'){
      const next=s.plans.filter(p=>p.date?.startsWith(day+'T')&&p.date.slice(11,16)>=clock&&!mealForPlan(p))
        .sort((a,b)=>a.date.localeCompare(b.date))[0]
      if(next)return card('plan',{
        title:t('要看今天的安排吗？','Review today’s plans?'),
        caption:t('查看今天 '+next.date.slice(11,16)+' 的安排','View the '+next.date.slice(11,16)+' plan'),
        open:()=>go('L03',{plan:next.id})
      })
    }
    const late=hour<5||hour>=21,morning=hour>=5&&hour<11,noon=hour>=11&&hour<14
    const returning=s.meals.length>0
    const title=hour<5?t('今天午餐吃什么？','Any plans for lunch?'):
      late?t('明天午餐去哪吃？','Lunch tomorrow?'):
      morning?t(weekend?'周末午餐去哪吃？':'午餐想吃什么？','What sounds good for lunch?'):
      noon?t('晚餐想吃什么？','Any dinner plans tonight?'):
      t('今晚去哪吃？','Where shall we eat tonight?')
    if(s.city!=='sg')return card('ask',{title,caption:t('告诉我几位、想吃什么','Tell me your group size and tastes')})
    const favourites=guides.list().filter(g=>s.favStores.includes(g.id))
    const favourite=favourites.length&&favourites[(Number(parts.day)+Math.floor(hour/6))%favourites.length]
    let caption=favourite?t(favourite.name+' 有哪些招牌菜？','What’s on the menu at '+favourite.name+'?'):
      hour<11?t('今天午餐，两位，想试试品鉴菜单','A tasting menu for two at lunch today'):
      noon?t('今晚四位，想找间安静的包间','A quiet private room for four tonight'):
      late?t('明天午餐，两位，想吃法餐','French lunch for two tomorrow'):
      hour<17?t('今晚两位，想试试品鉴菜单','A tasting menu for two tonight'):
      returning&&s.favDishes.length?t('明晚两位，想试试品鉴菜单','A tasting menu for two tomorrow evening'):
      t('明晚六位，想要安静的包间','A quiet private room for six tomorrow evening')
    const task=favourite?'saved':hour<11?'lunch':noon?'room':late?'french':hour<17?'dinner':
      returning&&s.favDishes.length?'taste':'later'
    const guests=favourite?0:usual||(task==='room'?4:task==='later'?6:2)
    if(!favourite&&usual&&s.lang!=='en')caption=caption.replace(/[两四六]位/,'一两三四五六七八'[usual-1]+'位')
    const question=favourite?t('想看看收藏的餐厅吗？','Revisit a favourite?'):
      task==='room'?t('晚餐需要包间吗？','Any dinner plans tonight?'):
      task==='taste'?t('明晚想试试哪家？','Try somewhere new tomorrow?'):
      task==='later'?t('明晚在哪儿聚？','Where shall we meet tomorrow?'):title
    return card(task,{title:question,caption,query:!favourite,open:()=>submit(caption)},guests)
  }
  let lastContext
  function prepareWelcome(reason){
    if(document.hidden||assistant.open)return
    welcome(recentTables()[0],reason==='clock'?'clock':true)
  }
  window.prepareWelcome=prepareWelcome
  document.addEventListener('visibilitychange',prepareWelcome)
  window.addEventListener('online',prepareWelcome)
  // While the app stays open, cover local mealtime changes without polling the network.
  setInterval(()=>{
    if(window.enjoyCloud&&window.enjoyWelcomeEnabled&&!s.offline)prepareWelcome('clock')
  },60000)

  function refresh() {
    const hasText = !!input.value.trim()
    if(showcase)assistant.toggleAttribute('data-quiet-prices',discreet||!prices)
    assistant.classList.toggle('composing', hasText)
    send.hidden = !hasText || !!token
    const useHold=!!press || (voiceEnabled && !keyboard && !reviewing && (!hasText || !!token))
    const prompt=t('发消息或按住说话','Message or hold to talk')
    if (supportsSpeech) {
      input.hidden=useHold
      hold.hidden=!useHold
      if(modeButton)modeButton.hidden=!keyboard&&(!useHold||!token||!!press)
      modeButton?.setAttribute('aria-label',keyboard ? t('切换到语音输入','Switch to voice') : t('切换到键盘输入','Switch to keyboard'))
      assistant.classList.toggle('keyboard-mode',keyboard)
      assistant.classList.toggle('holding',!!press)
      assistant.classList.toggle('cancel-hold',!!press?.cancel)
      const live=assistant.classList.contains('listening')
      hold.querySelector('span').textContent=press ?
        (press.cancel ? t('松开取消','Release to cancel') : t('松开结束，上滑取消','Release to finish · Slide up to cancel')) :
        finishing ? t('已停止收音','Mic off') : speaking ? (delivery?.duplex?t('直接说话可打断','Speak to interrupt'):t('按住打断并说话','Hold to interrupt')) :
        thinking ? t('思考中…','Thinking…') : live ? (soundFrames===3 && !hasText ? t('已听到声音','Sound detected') : t('直接说话','Speak now')) :
        token ? t('正在开麦…','Starting mic…') : prompt
      hold.disabled=finishing || !!thinking || (token && !live && !speaking && !press)
      hold.setAttribute('aria-pressed',String(!!press))
      if(!token&&!press)hold.setAttribute('aria-label',t('切换到键盘输入','Switch to keyboard'))
      else hold.removeAttribute('aria-label')
    }
    mic.hidden = !bridge || !send.hidden || (keyboard&&voiceEnabled) || !!press
    const toggle=find('.voice-toggle')
    if (toggle) {
      toggle.hidden=manual||keyboard||(!voiceEnabled&&!continuous)||(!continuous&&(hasText||input===document.activeElement))
      toggle.setAttribute('aria-label',continuous ? t('暂停对话','Pause voice') : t('继续对话','Resume voice'))
      assistant.classList.toggle('voice-active',continuous)
    }
    mic.setAttribute('aria-label', speaking ? t('打断播报','Interrupt speech') : token ? t('停止语音输入', 'Stop listening') : t('语音输入', 'Voice input'))
    const seat = find('.voice-seat')
    if (seat) {
      const plan=assistant.classList.contains('planning')
      const intro=!assistant.classList.contains('in-chat')&&!target.matches('[aria-expanded=true]')
      const held=!token&&!thinking&&voiceDraft&&hasText&&!reviewing&&!keyboard
      const reading=!plan&&intro&&hasText&&!thinking&&(!voiceDraft||keyboard)&&!reviewing&&!token&&!finishing
      assistant.classList.toggle('reading',reading)
      if(!plan)advisorView.composing(assistant,reading?input.value.trim():'')
      const hero=intro&&!reading&&(keyboard||held||(!assistant.classList.contains('typing')&&(!hasText||!!token||reviewing)))
      const phase=thinking || thread().entries.at(-1)?.waiting ? 'thinking' :
        speaking ? 'speaking' : reviewing ? 'review' : finishing ? 'transcribing' :
        breathing ? 'breath' : assistant.classList.contains('listening') ? 'listening' :
        held?'held':token?'starting':voiceEnabled && !continuous && !hasText ? 'paused' : 'idle'
      assistant.dataset.phase=phase
      waitControls(phase,hasText)
      assistant.classList.toggle('compact-voice',!hero)
      find('.plan-voice').hidden = !hero
      const planNow=find('.plan-now')
      if (planNow) planNow.hidden=!hero || keyboard
      const edit=find('.ai-transcript-edit')
      edit.hidden=!hasText||!((hero&&(held||reviewing))||(sampleVoice&&token&&!speaking)||(sampleVoice&&reviewing))
      edit.textContent=reviewing||held?t('点此修改文字','Edit transcript'):t('改用键盘输入','Type instead')
      if (voiceEnabled && useHold && !hero && finishing && !hasText)
        hold.querySelector('span').textContent=t('正在转写…','Transcribing…')
      if (voiceEnabled && useHold && !hero && hasText && !press)
        hold.querySelector('span').textContent=input.value
      const revision=++lightTurn
      queueMicrotask(()=>{
        if (revision===lightTurn && assistant.open) light?.update(phase,!hero,reviewDelay)
      })
      seat.hidden=!plan&&['idle','paused'].includes(phase)
      if(!plan&&intro&&!hasText&&!token&&!thinking&&invitation?.table!==target.value){
        prepareIdeas()
      }
      find('.voice-title').textContent = thinking ? t('让我想想','Thinking') : reviewing ? t('听到了','Got it') :
        finishing ? t('正在转写…','Transcribing…') :
        token ? (assistant.classList.contains('listening') ? (breathing ? t('我还在听','Still listening') : t('我在听','Listening')) : t('正在打开麦克风…','Starting microphone…')) :
        plan && thread().focusDish ? t('想了解这道菜吗？','What would you like to know?') :
        plan ? t('这餐有什么讲究？','What matters for this meal?') : invitation?.title||''
      const caption=find('.plan-voice p')
      caption.textContent=thinking || ((reviewing || token || held) && hasText ? input.value :
        finishing ? t('正在确认最后几个字','Checking the last words') :
        soundFrames===3 && token ? t('慢慢说，文字会显示在这里','Your words will appear here') :
        phase==='paused' && !keyboard && plan ? t('轻点麦克风开始说话','Tap the microphone to speak') :
        (!plan&&!keyboard&&!hasText&&['idle','paused'].includes(phase) ? invitation?.caption||'' : ''))
      if(hasText&&token)caption.scrollTop=caption.scrollHeight
      const quiet=find('.voice-quiet')
      if(quiet){
        quiet.hidden=manual||!!press||(!continuous&&(!voiceEnabled||!intro||hasText||keyboard||!!thinking))
        quiet.setAttribute('aria-pressed',String(discreet))
        quiet.setAttribute('aria-label',discreet?t('恢复语音回复','Enable spoken replies'):t('只看文字','Text replies only'))
        quiet.querySelector('span').textContent=discreet?t('只看文字','Silent'):
          sampleVoice?t('播报演示','Preview'):t('语音回复','Voice')
      }
      scene?.repaint({phase,hero,text:thinking||((token||reviewing||held)&&hasText?input.value:''),
        sample:sampleVoice,press})
      if(!plan){
        ideaArt(hero&&intro&&!keyboard&&!hasText&&!voiceDraft&&!token&&!thinking&&['idle','paused'].includes(phase))
        const actionable=(!token&&!thinking&&!keyboard&&invitation?.open&&caption.textContent===invitation.caption)||voiceDraft&&!press
        if(actionable){caption.tabIndex=0;caption.setAttribute('role','button')}
        else{caption.removeAttribute('role');caption.removeAttribute('tabindex')}
      }
      const read=find('.voice-read')
      if(read){
        read.hidden=speaking&&!manual||!thread().entries.at(-1)?.advice||!supportsSpeech||!!thinking||!!press||hasText||
          !find('.ai-tables').hidden||!!token&&!speaking
        read.setAttribute('aria-label',speaking?t('停止播报','Stop speaking'):t('听建议','Listen to advice'))
        read.setAttribute('aria-pressed',String(speaking))
      }
    }
    input.placeholder = thread().entries.at(-1)?.advice&&!token&&!thinking ? t('继续问，或直接说想怎么改','Ask or change a detail') : keyboard ? t('输入用餐需求','Type your request') :
      sampleVoice&&speaking?t('点右侧光球继续调整','Tap the orb to adjust'):
      manual&&speaking?t('正在朗读建议','Reading the suggestion'):
      speaking ? t('正在播报…','Speaking…') : thinking ? t('思考中…','Thinking…') : assistant.classList.contains('listening')
      ? t('我在听…', 'Listening…')
      : supportsSpeech ? prompt : t('问问 ENJOY','Ask ENJOY')
  }
  function clearHoldDelay(){
    clearTimeout(pendingHold?.timer)
    pendingHold=null
  }
  function stop() {
    clearHoldDelay()
    press=null
    clearTimeout(gapTimer)
    clearTimeout(slowTimer)
    clearTimeout(pendingTurn)
    pendingTurn=0
    manual=false
    delivery=null
    consultation.highlight(assistant,'')
    soundFrames=0
    breathing=slow=false
    prefix=''
    lastSound=partialAt=0
    clearTimeout(pause)
    clearTimeout(idleTimer)
    thinking=''
    find('.ai-pending')?.remove()
    clearTimeout(playbackTimer)
    speaking=reviewing=finishing=false
    const previous = token
    token = null
    if (previous) bridge?.postMessage({action:'speech', mode:'stop', token:previous}).catch(() => {})
    assistant.classList.remove('listening')
    if (input) refresh()
  }
  function showHint(text='',inComposer=false) {
    hint.toggleAttribute('data-in-composer',inComposer)
    const log=find('.ai-log')
    const atBottom=log && !log.hidden && log.scrollHeight-log.scrollTop-log.clientHeight<3
    hint.textContent = text
    hint.hidden = !text
    if (atBottom) log.scrollTop=log.scrollHeight
  }
  function pauseVoice(message='',inComposer=false) {
    if(thinking&&input&&target){
      thread().turn++
      if(!input.value&&assistant.open){
        input.value=thinking
        voiceDraft=continuous
      }
    }
    continuous=false
    sampleVoice=false
    stop()
    showHint(voiceDraft&&input.value&&message===t('语音已暂停','Voice paused')?'':message,inComposer)
  }

  function start(mode='start',previous='') {
    if (!find('.ai-tables').hidden) toggleTables()
    keyboard=false
    const state=thread()
    sampleVoice=showcase&&!state.planning&&!state.task&&s.city==='sg'&&
      (state.entries.at(-1)?.advice||!state.entries.length)&&sgGuide.venues.some(v=>guides.get(v.id))
    sampleVoice=!!sampleVoice
    continuous=voiceEnabled||sampleVoice
    thread().turn++
    prefix=previous
    voiceDraft=!!previous
    input.blur()
    showHint()
    if (!bridge) {
      showHint(t('语音暂不可用，请打字输入', 'Voice unavailable. Type your request.'))
      return
    }
    token = uid()
    const id = token
    refresh()
    const task = thread().task
    const prior=state.entries.at(-1)?.advice
    const context=sampleVoice?{intent:'host',count:prior?.intent.count,
      follow:!!prior,append:!!previous}:!voiceEnabled && rehearsal && task ? {intent:task.id, placed:!!task.venue, proposed:!!task.meal} : null
    bridge.postMessage({action:'speech', mode, token:id, ...(context && {context})}).catch(() => {
      if (token === id) window.enjoySpeech(id, 'unavailable')
    })
  }
  function spokenReply(entry) {
    const names=items=>items.slice(0,3).map(name).join(t('、',', '))
    const choices=entry.match?.ranked?.map(x=>x.v) || entry.branches || entry.places
    if (choices?.length) {
      return [entry.reply,names(choices),t('想选哪一家？','Which one would you like?')].join(' ')
    }
    if (entry.meal) {
      const {preview,summary,count,store:id}=entry.meal
      const amount=summary.uncertain ? t('部分价格待确认','Some prices need checking') :
        summary.label+' '+(store(id)?.currency==='SGD' ? t(summary.total+' 新币',summary.total+' Singapore dollars') : summary.value)
      return [name(store(id)),partyText(count),names(preview),preview.length>3 && t('等'+preview.length+'道菜',preview.length+' dishes in total'),
        amount,entry.note].filter(Boolean).join(t('，',', '))
    }
    if (entry.links?.some(([,id,p])=>id==='X05' && p?.machine)) return entry.reply
    return [entry.reply,entry.note].filter(Boolean).join(' ')
  }

  // Read-only playback never requests microphone access. The native
  // synthesizer reports the range it is actually saying, not a guessed clock.
  window.enjoySpeakingProgress=(id,from,length,level)=>{
    if(!assistant.open||id!==token||!speaking||!delivery||!Number.isInteger(from)||!Number.isInteger(length))return
    if(from<0||length<0||from>delivery.text.length)return
    const part=delivery.sections.filter(x=>x.at<=from).at(-1)
    if(part)delivery.current=delivery.base+delivery.sections.indexOf(part)
    if(part)consultation.highlight(assistant,part.zone)
    if(Number.isFinite(level))light?.meter(level)
    light?.progress((from+length)/Math.max(1,delivery.text.length))
  }
  // The bookmark belongs to one open table and one exact proposal. A new
  // request invalidates it. Keep just the line index, never any mic samples.
  function giveFloor(){
    if(!speaking||!delivery||manual)return
    const state=thread(),entry=state.entries.at(-1)
    if(entry)state.interrupted={entry,index:delivery.current||0,prices,focus:delivery.focus}
  }
  function speak(entry,once=false,relativeTo=thread().entries.at(-2)?.advice,options={}) {
    if ((!continuous&&!once)||!assistant.open||document.hidden||token||input.value||input===document.activeElement)return
    if(!once&&entry.advice&&!options.replay)consultation.offer(assistant,entry.advice,relativeTo)
    if(!once&&discreet)return pauseVoice(t('仅显示文字，已停止收音','Text only · Microphone off'))
    const translated=entry.links?.some(([,id,p])=>id==='X05'&&p?.machine)
    const lang=translated?(/[一-鿿]/.test(entry.reply)?'zh':'en'):s.lang
    const state=thread()
    const previous=state.interrupted
    const returning=options.returning||/改回|还是|回到|back to/i.test(entry.q||'')
    const focus=options.focus||(options.more&&previous?.entry===entry?previous.focus:null)
    const reply=entry.advice?consultation.brief(entry,relativeTo,{prices,returning,interrupted:!!previous,focus}):
      phrasing.plain(spokenReply(entry),lang,translated)
    if(!prices&&!entry.advice&&/(?:[$¥￥€£]|新币|人民币|元|价格|金额|预算|SGD|dollars?|costs?|budget)/i.test(reply.text))
      return pauseVoice(t('费用仅在屏幕上显示','Figures are on screen only'))
    let start=0
    if(options.more&&previous?.entry===entry&&previous.prices===prices&&previous.index<reply.sections.length)
      start=previous.index
    delete state.interrupted
    const sections=reply.sections.slice(start)
    const base=sections[0]?.at||0
    const text=reply.text.slice(base)
    if(!text)return pauseVoice()
    const id=token=uid()
    delivery={text,focus,base:start,sections:sections.map(line=>({...line,at:line.at-base})),current:start}
    const lines=delivery.sections.map(({zone,...line})=>line)
    speaking=true
    manual=once
    refresh()
    showHint(once?t('正在朗读建议','Reading the suggestion'):t('正在播报','Speaking'),true)
    playbackTimer=setTimeout(()=>{if(id===token)pauseVoice(t('语音已暂停','Voice paused'))},47000)
    bridge.postMessage({action:'speech',mode:once?'read':'converse',text,lines,pace,lang,token:id}).catch(()=>{
      if(id===token)pauseVoice(t('暂时无法播报，请查看文字。','Audio unavailable. The suggestion is shown here.'))
    })
  }

  function finishSpeech(force=false) {
    if (!token || finishing) return
    if (speaking) {
      if(manual)return pauseVoice(t('已停止播报','Playback stopped'),true)
      giveFloor()
      stop()
      return start('wake')
    }
    if ((!voiceEnabled&&!sampleVoice) || (!force && !input.value.trim())) return pauseVoice()
    clearTimeout(pause)
    clearTimeout(gapTimer)
    breathing=false
    const id=token
    finishing=true
    assistant.classList.remove('listening')
    refresh()
    bridge.postMessage({action:'speech',mode:'finish',token:id}).catch(()=>window.enjoySpeech(id,'stopped'))
  }

  function sendTranscript() {
    if (!assistant.open || document.hidden || !input.value.trim()) return
    let phrase=input.value.trim().replace(/[。！.!]+$/,'')
    // A request for discretion belongs to the session, not the restaurant or
    // the model. Only parse an explicit command, never a quoted translation.
    // Speech recognition may omit punctuation between a command and the
    // actual request. Respect a final “别念预算” even without a comma.
    const off='(?:请)?(?:只看文字|只用文字回复|文字回复|不用语音回复|(?:别|不用|不要)(?:读|念|说)(?:出来|出?(?:预算|价格|金额))|静音回复)'
    const silent=new RegExp('^(?:'+off+'|(?:text only|silent replies)\\b)[，,。 ]*','i')
    const ending=new RegExp('[，,。 ]*(?:'+off+'|\\b(?:text only|silent replies))$','i')
    if(!phrasing.directive(phrase).quoted&&(silent.test(phrase)||ending.test(phrase))){
      discreet=true
      phrase=phrase.replace(silent,'').replace(ending,'').trim()
      input.value=phrase
      if(!phrase){voiceDraft=false;return pauseVoice(t('仅显示文字，已停止收音','Text only · Microphone off'))}
    }
    const command=phrasing.directive(phrase)
    if(command.pause){
      input.value=''
      voiceDraft=false
      return pauseVoice(t('已暂停，可接着说或修改安排。','Paused. Resume or change the arrangement.'))
    }
    if(command.prices!==undefined)prices=command.prices
    if(command.pace)pace=command.pace
    const focus=thread().entries.at(-1)?.advice&&command.focus
    if(focus||command.repeat||command.more||!command.q){
      const entry=thread().entries.at(-1)
      input.value=''
      voiceDraft=false
      stop()
      if(!entry||entry.waiting)return pauseVoice()
      return speak(entry,false,undefined,{more:command.more,replay:true,focus})
    }
    phrase=command.q
    input.value=phrase
    if (/^(结束对话|关闭助手|end conversation|close assistant)$/i.test(phrase)) return assistant.close()
    if (/^(暂停|暂停对话|暂停语音|停止聆听|别听了|pause|pause voice|stop listening)$/i.test(phrase)) {
      input.value=''
      voiceDraft=false
      return pauseVoice(t('语音已暂停','Voice paused'))
    }
    keyboard=false
    continuous=true
    stop()
    if (voiceEnabled && window.enjoyCloud && !s.offline && cloudConsent===undefined &&
        (thread().planning || !advisor.handles(input.value,thread().entries.at(-1)?.advice))) {
      cloudConsent=confirm(t('本次对话中，语音转写完成后将自动把文字发给千问分析，可能产生费用。不会上传录音。取消则仅在本机处理。','Automatically send voice transcripts to Qwen while this assistant is open? Charges may apply. Audio stays on device. Cancel for local processing.'))
    }
    if (assistant.open && !document.hidden) submit(input.value,null,'voice')
  }

  window.enjoySpeech = (id, state, text = '') => {
    if (!assistant.open || id !== token || !token) return
    if (['spoken','speaking','speakingOnly'].includes(state) && !speaking) return
    clearTimeout(pause)
    if (state==='speaking' || state==='speakingOnly') {
      if(manual||sampleVoice){
        showHint(sampleVoice?t('点右侧光球可改口','Tap the orb to change the request'):
          t('正在朗读建议','Reading the suggestion'),true)
        return
      }
      showHint(state==='speaking' ? t('正在播报，可以直接说话打断','Speaking · Talk to interrupt') :
        t('播报后自动续听，点麦克风可打断','Listening resumes after speech. Tap to interrupt.'),true)
      delivery.duplex=state==='speaking'
      refresh()
      return
    }
    if(state==='silent'&&speaking){
      showHint(sampleVoice?t('语音演示 · 点右侧光球可调整','Demo · Tap the orb to adjust'):
        t('本机未提供对应语音，正在演示文字。','No local voice. Showing a text preview.'))
      return
    }
    if (state==='spoken') {
      if(manual||sampleVoice)return pauseVoice()
      token=null
      stop()
      if (continuous && !document.hidden) start('wake')
      return
    }
    if (state === 'listening') {
      if(manual)return
      giveFloor()
      clearTimeout(playbackTimer)
      speaking=false
      delivery=null
      consultation.highlight(assistant,'')
      showHint()
      clearTimeout(idleTimer)
      if (voiceEnabled) idleTimer=setTimeout(()=>{
        if (id===token && (!input.value.trim() || input.value===prefix)) pauseVoice(t('一段时间没听到声音，已暂停。','Paused after inactivity.'))
      },20000)
      assistant.classList.add('listening')
      refresh()
      return
    }
    if (state === 'partial' || state === 'final') {
      clearTimeout(gapTimer)
      breathing=false
      if (text.trim()) {
        clearTimeout(idleTimer)
        const joiner=s.lang==='en' ? ' ' : /[，。！？、]$/.test(prefix) ? '' : '，'
        input.value=prefix ? prefix+joiner+text.trim() : text
        light?.meter(.33)
        voiceDraft=true
        input.scrollLeft=input.scrollWidth
      }
      if (press && state==='final') {
        // The OS can finalize during a long pause. Never dispatch under a held finger.
        press.final=text
        clearTimeout(idleTimer)
        refresh()
        return
      }
      refresh()
      if (state==='final') {
        // After an explicit pause the guest has two parts to check. Keep the
        // full editing window even if the addition was a short correction.
        const appended=!!prefix
        token=null
        stop()
        if (!text.trim() && input.value.trim()) return pauseVoice(t('未收到完整转写，请核对文字后发送。','Incomplete transcript. Review before sending.'))
        if (!input.value.trim()) return pauseVoice(t('没听清，可以再说一次或打字。','Try speaking again or type your request.'))
        if (!voiceEnabled&&!sampleVoice) return submit(input.value)
        const timing=phrasing.timing(input.value,!!thread().entries.at(-1)?.advice)
        if(timing.incomplete&&!phrasing.directive(input.value).pause)
          return pauseVoice(t('还可以接着说，或核对后发送。','Keep talking or send when ready.'))
        reviewDelay=appended?1800:sampleVoice?(window.enjoyLineAudio?820:1800):timing.review
        reviewing=true
        refresh()
        showHint()
        pause=setTimeout(sendTranscript,reviewDelay)
      } else if (input.value.trim() && !finishing && !press) {
        if (voiceEnabled||sampleVoice) scheduleFinish(id,text)
        else pause=setTimeout(()=>{if (id===token) submit(input.value)},1550)
      }
      return
    }
    const readingOnly=manual
    token=null
    if(readingOnly)return pauseVoice(state==='unavailable'?t('无法朗读，请查看文字。','Playback unavailable. Read the suggestion here.'):t('已停止播报','Playback stopped'))
    if (voiceEnabled && ['denied','unavailable'].includes(state)) {
      keyboard=true
      if (!input.value && thread().typedDraft) {
        input.value=thread().typedDraft
        delete thread().typedDraft
      }
    }
    pauseVoice()
    if (state === 'idle') showHint(t('语音已暂停','Voice paused'))
    if (state === 'denied') showHint(t('请在设置中允许麦克风和语音识别，也可直接打字', 'Allow microphone and speech access in Settings, or type.'))
    if (state === 'unavailable') showHint(t('这台设备暂时无法识别语音，请打字输入', 'Voice unavailable. Type your request.'))
    if (state === 'recognitionFailed') showHint(input.value ? t('识别中断，请核对文字后发送。','Recognition interrupted. Review before sending.') : t('没听清，按住下方重试或切换键盘。','Hold to try again or switch to typing.'))
    if (state === 'stopped') showHint(input.value ? t('录音已停止，核对文字后发送','Recording stopped. Review before sending.') : t('语音已暂停', 'Voice paused'))
  }

  function useKeyboard() {
    keyboard=true
    pauseVoice()
    if (!input.value && thread().typedDraft) {
      input.value=thread().typedDraft
      delete thread().typedDraft
    }
    refresh()
    input.focus()
  }

  function bindVoiceBar() {
    if(modeButton)modeButton.onclick=()=>{
      if (!keyboard) {
        voiceDraft=false
        return useKeyboard()
      }
      if (input.value.trim()) thread().typedDraft=input.value
      input.value=''
      start()
    }
    // Capture on the form: the input and hold label swap during recognition.
    const bar=hold.form
    bar.oncontextmenu=e=>{
      if(press||pendingHold||e.target===hold)e.preventDefault()
    }
    bar.onpointerdown=e=>{
      if(press||pendingHold||!e.isPrimary||e.button!==0)return
      if(e.target!==hold && (e.target!==input||input.value||token||reviewing))return
      if(hold.disabled)return
      e.preventDefault()
      bar.setPointerCapture(e.pointerId)
      const gesture={id:e.pointerId,x:e.clientX,y:e.clientY,cancel:false}
      pendingHold=gesture
      gesture.timer=setTimeout(()=>{
        pendingHold=null
        if(!assistant.open||document.hidden||gesture.cancel||input.value&&!token)return
        if(speaking){giveFloor();stop()}
        if(!token)start()
        if(!token)return
        clearTimeout(pause)
        clearTimeout(gapTimer)
        breathing=false
        press=gesture
        refresh()
      },240)
    }
    bar.onpointermove=e=>{
      if(pendingHold?.id===e.pointerId&&Math.hypot(e.clientX-pendingHold.x,e.clientY-pendingHold.y)>18)
        return clearHoldDelay()
      if(press?.id!==e.pointerId)return
      const cancel=press.y-e.clientY>54
      if(cancel!==press.cancel){press.cancel=cancel;refresh()}
    }
    const release=e=>{
      if(pendingHold?.id===e.pointerId){
        clearHoldDelay()
        if(e.type==='pointerup')useKeyboard()
        return
      }
      if(press?.id!==e.pointerId)return
      const gesture=press
      press=null
      if(gesture.cancel||gesture.y-e.clientY>54||e.type!=='pointerup'){
        input.value=prefix
        voiceDraft=!!prefix
        return pauseVoice(t('已取消本次语音','Voice input cancelled'))
      }
      if(gesture.final!==undefined)return window.enjoySpeech(token,'final',gesture.final)
      if(!assistant.classList.contains('listening'))return pauseVoice(t('麦克风尚未就绪，请再试一次。','Microphone not ready. Try again.'))
      finishSpeech(true)
    }
    bar.onpointerup=bar.onpointercancel=bar.onlostpointercapture=release
    hold.onclick=e=>{
      if(e.detail===0&&!press&&!pendingHold)useKeyboard()
    }
  }

  function thread() {
    return agentTools.memory.thread(threads,target.value)
  }

  function button(label, action, cls = '') {
    const el = document.createElement('button')
    el.type = 'button'
    el.className = cls
    el.textContent = label
    el.onclick = action
    return el
  }

  function placeRow(place, action, reason, selected) {
    const photo = venuePhoto(place,selected)
    const row = button('', action, 'ai-place')
    const details = [
      !reason && place.address,
      venueDistance(place) || (place.distance != null ? t('距市中心 ','From centre ')+place.distance+' km' : ''),
      place.area?.split(' · ')[s.lang === 'en' ? 1 : 0],
      place.avg ? averagePrice(place) : '',
      place.open == null ? '' : place.open ? t('营业中','Open') : t('休息中','Closed'),
    ]
    row.innerHTML = (photo ? '<span class="ai-cover">'+pic(photo.src)+'<span>'+esc(photo.label)+'</span></span>' : '')+
      '<span class="ai-info"><b>' + esc(name(place)) + '</b>' +
      (reason?'<small class="ai-reason">'+esc(reason)+'</small>':'')+'<small>'+
      esc(details.filter(Boolean).join(' · ')) + '</small>' +
      enjoyRates.hint(place.avg,place.currency,{unit:place.guide?'':t('/人',' pp')}) + '</span>' + icon('next')
    return row
  }

  // This summary contains only the party, budget and number selected. Keep
  // these fields separate when a child count or a budget is added mid-turn.
  const planFigures=(base,request)=>planContext(base,request).split(' · ').map((part,index)=>{
    if (!index) return esc(part).replace(/\d+/g,(n,offset)=>
      '<span data-motion-key="plan-'+(offset?'children':'party')+'" data-figure-mode="slide">'+n+'</span>')
    const key=part.startsWith(t('预算 ','Budget '))?'budget':'selected'
    return '<span data-motion-key="plan-'+key+'" data-figure-mode="slide">'+esc(part)+'</span>'
  }).join(' · ')
  function suggestionCard(meal) {
    const box = document.createElement('div')
    box.className = 'ai-meal'
    const {preview, summary, count} = meal
    const currency = store(meal.store).currency
    const a = meal.tableId && table(meal.tableId)
    const cost = (label, value) => '<div class="ai-cost"><b>' + esc(label) + '</b>' +
      enjoyRates.hint(value, currency, {a}) + '</div>'
    const coverage=energyFor(preview,count).label
    box.innerHTML = preview.map(item => '<div>' +
      (itemImage(item) ? '<figure class="ai-cover">'+pic(itemImage(item))+'<figcaption>'+esc(itemPhotoLabel(item))+'</figcaption></figure>' : '') +
      '<span>' + esc(name(item)) + (item.qty > 1 ? ' × <span class="suggested-qty">' + item.qty + '</span>' : '') +
      '<small>' + esc(item.suggested ? item.reason || t('推荐','Suggested') : t('自选 · 已保留','Your pick · Kept')) + '</small></span>' +
      cost(money(item.price == null ? null : item.price * item.qty,currency),item.price == null ? null : item.price * item.qty) +
      '</div>').join('') + '<footer>' + esc(summary.label) +
      cost(summary.value, ['unknown','empty'].includes(summary.state) ? null : summary.total) + '</footer>' +
      '<small class="meal-coverage">'+esc(partyText(count)+' · '+coverage)+'</small>'
    return box
  }

  // A revision replaces the previous card with a read-only history line.
  // Compare consecutive proposals for the same table once, matching dishes
  // by identity so a swap never animates the outgoing dish's price.
  const shownMeals = new WeakSet()
  function revisedMeal(box, meal, prior) {
    if (!box || !meal || shownMeals.has(meal)) return
    shownMeals.add(meal)
    if (!prior || prior.store !== meal.store || prior.tableId !== meal.tableId || motion.reduce.matches) return
    const currency = store(meal.store).currency
    const compare = (row, label, total) => {
      figures.change(row.querySelector('.ai-cost b'), label)
      const fx = row.querySelector('.ai-cost .fx-ref')
      if (fx && total!=null) figures.change(fx, enjoyRates.reference(total,currency,{a:meal.tableId && table(meal.tableId)}))
    }
    compare(box.querySelector('footer'), prior.summary.value, prior.summary.total)
    figures.change(box.querySelector('.meal-coverage'), partyText(prior.count)+' · '+energyFor(prior.preview,prior.count).label)
    meal.preview.forEach((item,index) => {
      const before = prior.preview.find(x=>x.dish===item.dish && x.spec===item.spec)
      if (!before || before.qty===item.qty) return
      const row = box.children[index]
      figures.change(row.querySelector('.suggested-qty'), String(before.qty))
      const price = before.price==null ? null : before.price*before.qty
      compare(row, money(price,currency), price)
    })
  }

  function planTitle(state) {
    const venue=state.task.venue
    if (state.focusDish && !state.task.meal) return name(state.focusDish)
    return venue.scan && !venue.publicId && venue.scan.target!=='private' ? t('现场菜单','Scanned menu') : name(venue)
  }

  function displayThread() {
    const log = find('.ai-log')
    lazyList.clear(log.querySelector('.ai-places'))
    const {entries, task} = thread()
    const selected = table(target.value)
    if (thread().planning) {
      const state=thread()
      motion.sync(find('.plan-venue small'),planFigures(state.base,task.request),{track:false})
      if (task.venue.scan) {
        find('.plan-venue b').textContent=planTitle(state)
        find('.plan-venue img')?.remove()
        find('.plan-venue').insertAdjacentHTML('afterbegin',pic(!task.meal && state.focusDish?.img || task.venue.img))
      }
    }
    find('.ai-table-name').textContent = task && !task.a ? t('切换餐桌','Switch table') :
      selected ? tableLabel(selected) : t('不限餐桌','Any table')
    find('.ai-examples span').textContent = selected ? t('继续点菜','Resume order') : t('安排宴请','Plan a dinner')
    const latest=entries.at(-1)
    const updating=latest?.advice&&log.querySelector('.advice-view')
    if(!updating)log.replaceChildren()
    log.hidden = !entries.length
    find('.ai-examples').hidden = !!entries.length
    assistant.classList.toggle('in-chat', !!entries.length)
    assistant.classList.toggle('consulting',!!latest?.advice)
    if(latest?.advice)find('.ai-table-name').textContent=t('切换餐桌','Switch table')
    refresh()
    if(latest?.advice){
      const reply=advisorView.render(latest,entries.at(-2)?.advice,thread().origin?.store)
      if(updating){
        const photo=log.querySelector('.advice-picture')
        const reason=log.querySelector('.advice-reason')?.textContent
        motion.sync(log,reply,{track:false,after:()=>{log.scrollTop=0}})
        const answer=log.querySelector('.advice-reason')
        if(answer&&reason!==answer.textContent)motion.reveal(answer,5)
        if(photo?.isConnected&&latest.advice.delta)reservation.glint(photo)
      }else log.innerHTML=reply
      log.querySelector('.advice-view').toggleAttribute('data-voice-origin',!!latest.sampled)
      log.querySelector('.advice-view').toggleAttribute('data-private-figures',!!latest.privateFigures)
      log.scrollTop=0
      return
    }
    for (const entry of entries) {
      const card = document.createElement('article')
      card.innerHTML = '<small class="ai-query">' + esc(entry.q) + '</small><p>' + esc(entry.reply) + '</p>'
      if (entry.waiting) {
        const status = card.querySelector('p')
        status.className = 'working-label'
        status.setAttribute('role','status')
      }
      if (entry.note && entry === entries.at(-1)) {
        const note = document.createElement('small')
        note.textContent = entry.note
        card.append(note)
      }
      // Only the latest turn can commit a request. Older actions may have stale constraints.
      if (entry !== entries.at(-1) && entry.meal) {
        const summary = document.createElement('small')
        summary.textContent = entry.meal.preview.map(name).join(t('、',', ')) + ' · ' + entry.meal.summary.value
        card.append(summary)
      }
      if (entry !== entries.at(-1) && entry.match && !entry.waiting) {
        const summary = document.createElement('small')
        summary.textContent = entry.match.ranked?.map(x=>name(x.v)).join(t('、',', ')) || name(entry.match.place)
        card.append(summary)
      }
      if (entry === entries.at(-1)) {
        if (entry.meal) card.append(suggestionCard(entry.meal))
        if (entry.match && !entry.waiting) {
          const {place,criteria,ranked=[{v:place}]}=entry.match
          for (const {v,reason,selected} of ranked) card.append(placeRow(v,()=>entry.select ? entry.select(v) : go('D01',{store:v.id,criteria}),reason,selected))
        }
        for (const [label, id, params] of entry.links || []) {
          card.append(button(label, () => go(id, params),entry.match ? 'ai-results' : ''))
        }
        const venues=entry.branches || entry.places
        for (const [label, run] of entry.actions || []) {
          if (!entry.meal || run !== entry.meal.show) {
            card.append(button(label, run, 'ai-action'))
            continue
          }
          const choose = action => () => {
            if (!assistant.open || thinking || !card.isConnected || !find('.ai-tables').hidden ||
                thread().entries.at(-1) !== entry) return
            if (!action()) pauseVoice(t('这套建议已失效，请重新搭配。','Request a new suggestion.'))
          }
          if (entry.meal.apply) {
            const row = document.createElement('div')
            row.className = 'ai-meal-actions'
            row.append(button(t('用这套搭配','Use this selection'), choose(entry.meal.apply), 'ai-action'),
              button(label, choose(run), 'ai-action'))
            card.append(row)
          } else card.append(button(label, choose(run), 'ai-action'))
        }
        // Keep actions such as manual entry ahead of a potentially long list.
        if (venues) {
          const list=document.createElement('div')
          list.className='ai-places'
          card.append(list)
          lazyList.fill(list,venues,(place,i)=>{
            const row=entry.branches ? placeRow(place,()=>entry.select(place),place.address) :
              placeRow(place,()=>submit(name(place),place))
            row.dataset.position=i+1
            return row
          },{initial:entry.branches?6:3,step:9,dialog:assistant})
        }
      }
      let n=0
      for (const row of card.querySelectorAll('.ai-place')) row.dataset.position=++n
      log.append(card)
    }
    // Keep the entire answer and its action together on short screens when
    // possible. For longer answers start at the top, including any warnings.
    const last = log.lastElementChild
    const answer = last?.querySelector('.ai-meal') && last.querySelector('p')
    log.scrollTop = answer && log.scrollHeight - answer.offsetTop <= log.clientHeight
      ? log.scrollHeight : last?.offsetTop || 0
    if (latest?.meal) revisedMeal(last.querySelector('.ai-meal'),latest.meal,entries.at(-2)?.meal)
  }

  function toggleTables() {
    pauseVoice()
    input.blur()
    thread().turn++
    showHint()
    const list = find('.ai-tables')
    list.hidden = !list.hidden
    target.setAttribute('aria-expanded', String(!list.hidden))
    if (list.hidden) return displayThread()
    find('.ai-log').hidden = find('.ai-examples').hidden = true
    list.replaceChildren()
    for (const a of [null, ...activeTables()]) {
      const id = a?.id || ''
      const label = a ? '' : t('不限餐桌','Any table')
      const option = button(label, () => {
        const pending = thread().entries.at(-1)
        const switched=target.value!==id
        // Removing an explicit table constraint keeps the typed request.
        // Switching between two tables restores each one's own input.
        const general=switched && !id && !voiceDraft && (!voiceEnabled || keyboard) &&
          draftKey() && input.value && !drafts.has(JSON.stringify([draftScope,''])) ? input.value : ''
        if (general) rememberDraft('')
        if (voiceDraft) {
          input.value=''
          voiceDraft=false
        }
        target.value = id
        if (general) rememberDraft(general)
        if (switched) {
          if (voiceEnabled && !keyboard) {
            input.value=''
            thread().typedDraft=drafts.get(draftKey()) || ''
          } else {
            restoreDraft()
            delete thread().typedDraft
          }
        }
        toggleTables()
        if (a && pending?.chooseTable) submit(pending.q)
        target.focus()
      })
      option.setAttribute('aria-pressed', String(id === target.value))
      if (a) {
        option.className = 'table-preview'
        option.innerHTML = tablePreview(a)
      }
      list.append(option)
    }
  }

  function captureTarget(venue) {
    const task = thread().task
    const a = task ? task.a : table(target.value)
    if (venue && venue.id !== a?.store) return {store:venue.id}
    return a ? {store:store(a.store)?.publicId || a.store, originalTable:a.id} : {}
  }
  function scan(venue) {
    pauseVoice()
    input.blur()
    if (rehearsal) return go('X03', captureTarget(venue))
    const file = find('input[type=file]')
    file.captureTarget = captureTarget(venue)
    file.click()
  }

  // A return from an inspected venue restores just this consultation. Never
  // retain a live task, a microphone state or a cloud grant across navigation.
  const inspected=new WeakMap()
  function adviceHistory(entries){
    let start=entries.length
    while(start&&entries[start-1].advice)start--
    return entries.slice(start)
  }
  function inspect(id,params){
    const state=thread(),base=current()
    const view={base,entries:adviceHistory(state.entries),origin:state.origin,
      table:target.value,scope:draftScope,top:find('.ai-log').scrollTop,keyboard,discreet,prices,pace}
    go(id,params)
    if(current()!==base)inspected.set(current(),view)
  }
  window.restoreAdvice=(child,base)=>{
    const session=inspected.get(child)
    inspected.delete(child)
    if(!session||session.base!==base||experience.topDialog()||!session.entries.length)return
    if(session.table&&!canManageTable(table(session.table)))return
    openAssistant(null,session)
  }
  function chooseAdvice(e){
    const b=e.target.closest('[data-cmd]')
    if(!b||!b.isConnected||!assistant.open||experience.topDialog()!==assistant)return
    applyAdviceAction(b)
  }
  function applyAdviceAction(b){
    const state=thread(), entry=state.entries.at(-1), data=entry?.advice
    if(!data)return
    const id=b.dataset.valueId, cmd=b.dataset.cmd,i=data.intent
    const entries=adviceHistory(state.entries)
    const active=()=>assistant.open&&thread()===state&&state.entries.at(-1)===entry
    const replace=index=>{
      if(!active())return
      state.entries.length-=entries.length-index-1
      displayThread()
      const resumed=state.entries.at(-1)?.advice
      if(resumed&&resumed!==data)consultation.offer(assistant,resumed,data)
    }
    const append=(q,next)=>{
      if(!active())return
      state.entries.push(advisorView.turn(q,next))
      displayThread()
      consultation.offer(assistant,next,data)
    }
    ++state.turn
    pauseVoice()
    input.blur()
    if(cmd==='more')return advisorView.options(data,entries,button=>{
      if(active()&&experience.topDialog()===assistant)applyAdviceAction(button)
    })
    if(cmd==='history')return advisorView.history(entries,replace)
    if(cmd==='undo')return replace(entries.length-2)
    if(cmd==='edit')return advisorView.editor(data,patch=>{
      const revised=advisor.revise(data,patch)
      append(advisorView.changes(i,revised.intent),revised)
    })
    if(cmd==='changeMenu'){
      const next=advisor.menuOptions(guides.get(data.focus),i).find(d=>d.id===id)
      if(next)return append(b.querySelector('span').textContent,advisor.turn(guides.label(next),data))
      return
    }
    if(cmd==='service'&&['lunch','dinner'].includes(id)){
      // Switching back restores the user's earlier exact time and course.
      const next=advisor.switchService(data,entries)
      if(next?.intent.service===id)append(b.querySelector('span').textContent,next)
      return
    }
    if(cmd==='loosen'){
      const patch=id==='room'?{room:false}:{french:false,cantonese:false,tasting:false,rating:0}
      return append(b.textContent,advisor.revise({...data,locked:false},patch))
    }
    if(cmd==='compare'||cmd==='ask'){
      const key=cmd==='compare'?'compare':id
      const label=advisorView.label()[key]
      if(label)return append(label,advisor.revise(data,{},data.focus,key))
      return
    }
    if(cmd==='enquiry'&&!data.invalid&&data.focus){
      const visit={store:data.focus,intent:i,menuId:data.quote?.menu}
      return advisorView.letter({...visit,...hosting.initial(visit)},assistant)
    }
    if(cmd==='menu'){
      const d=data.quote?.rows.find(row=>row.d.id===id)?.d
      if(d)return inspect('D03',{store:d.store,dish:d.id,intent:{...i,menu:data.quote.menu},consultation:true})
      return
    }
    const g=guides.get(id)
    if(!g||!data.ids.includes(id))return
    if(cmd==='focus'){
      const chosen={...i}
      if(dish(i.menu)?.store!==id)delete chosen.menu
      return append(g.name,{...advisor.build(chosen,{focus:id,ids:data.ids}),locked:true})
    }
    const visit={store:id,intent:{...i,menu:advisor.meal(g,i)?.menu||''},consultation:true}
    if(cmd==='details')return inspect('D01',visit)
    if(cmd==='plan'&&!data.invalid&&id===data.focus){
      const pick={...visit,menuId:visit.intent.menu}
      if(state.origin&&current()===state.origin.route&&id===state.origin.store){
        const {draft}=current().p
        if(draft!==state.origin.draft||draft.store!==id)return
        const chosen=hosting.initial(pick)
        // An estimate alone must not add a new course to an existing plan.
        if(!draft.reception?.menu&&!i.menu)chosen.reception.menu=''
        assistant.close()
        return hosting.applyToDraft(chosen)
      }
      return inspect('L03',pick)
    }
  }
  window.consultVenue=(context={},kind='')=>{
    if(assistant.open||s.city!=='sg')return
    const route=current(),p=route.p
    const draft=route.id==='L03'?p.draft:null
    const g=guides.get(draft?.store||p.store||dish(p.dish)?.store)
    if(!g)return
    const order=draft?advisor.fromPlan(draft):{count:p.criteria?.explicitCount?p.criteria.count:s.filter.guests,
      ...p.intent,...context}
    const menu=order.menu?dish(order.menu):route.id==='D03'?dish(p.dish):null
    const data=advisor.seed(g,order,kind,menu)
    const origin=draft?{route,draft,store:g.id}:null
    openAssistant(null,{origin,entries:[advisorView.turn(draft?t('调整这餐','Edit this visit'):
      menu?guides.label(menu):g.name,data)],scope:'venue:'+g.id,table:''})
  }

  const agent=createMealAgent({submit,scan,manualPlan,toggleTables})
  const {planContext}=agent
  async function submit(raw,picked,hint) {
    const q=raw.trim()
    if (!q) return
    stop()
    if (!find('.ai-tables').hidden) toggleTables()
    const state=thread(), selected=table(target.value), revision=++state.turn
    if (!voiceDraft && input.value.trim()===q) {
      rememberDraft('')
      delete state.typedDraft
    }
    input.blur()
    input.value=''
    voiceDraft=false
    showHint()
    refresh()
    const previous=state.entries.at(-1)?.advice
    const voice=hint==='voice'
    if(!voice){sampleVoice=false;continuous=false;delete state.interrupted}
    // Only the active proposal can be revised by voice. Never apply, save
    // or undo a table order through a conversational correction.
    if(previous&&!picked&&/^(?:还是|请)?(?:回到上一版|用上一版|上一个方案|上一份建议|撤回上次调整|撤销刚才的调整|undo(?: that)?|previous proposal|go back to the previous (?:one|plan))[。.!！ ]*$/i.test(q)){
      const prior=state.entries.at(-2)
      if(!prior?.advice)return pauseVoice(t('这是第一份建议。','This is the first suggestion.'))
      state.entries.pop()
      displayThread()
      if(voice)speak(prior,false,previous,{returning:true})
      else consultation.offer(assistant,prior.advice,previous)
      return
    }
    const advice=!state.planning&&!picked&&advisor.handles(q,previous)?advisor.turn(q,previous):null
    const cloud=hint==='cloud' || (!advice && voice && cloudConsent && !s.offline)
    const interpret=advice?advice.unrecognised&&voiceEnabled:voice
    const active=()=>assistant.open && thread()===state && revision===state.turn && find('.ai-tables').hidden
    let fallback=''
    if(sampleVoice&&voice&&advice){
      // The preview gives its scripted states time to be inspected. Local
      // results in the app never wait for a decorative timer.
      thinking=q
      refresh()
      pendingTurn=setTimeout(()=>{
        pendingTurn=0
        if(!active())return
        thinking=''
        const entry=advisorView.turn(q,advice)
        entry.sampled=true
        entry.privateFigures=!prices
        state.entries.push(entry)
        displayThread()
        speak(entry)
      },motion.reduce.matches?260:window.enjoyLineAudio?420:1200)
      return
    }
    if (interpret || cloud) {
      hint=null
      thinking=q
      slowTimer=setTimeout(()=>{
        if (active() && thinking) {slow=true;refresh()}
      },2800)
      refresh()
      if (assistant.classList.contains('in-chat')) {
        const log=find('.ai-log')
        const pending=document.createElement('div')
        pending.className='ai-pending'
        pending.innerHTML='<small class="ai-query">'+esc(q)+'</small><i></i><i></i><i></i>'
        log.append(pending)
        log.scrollTop=log.scrollHeight
      }
      if (cloud) {
        try { hint=await agentTools.interpret(q) } catch {}
        if (!active()) return
        if (!hint?.intent) fallback=t('千问暂不可用，已在本机处理。','Qwen unavailable. Processed locally.')
      }
      if (interpret && !hint?.intent) {
        try { hint=await agentTools.voiceIntent(q) } catch {}
        if (!active()) return
        if (!advice && !hint?.intent) fallback=t('AI 暂不可用，已按本机规则处理。','AI unavailable. Used local rules.')
      }
      clearTimeout(slowTimer)
      slow=false
      thinking=''
      showHint()
    }
    const entry=advice?advisorView.turn(q,hint?.topic?advisor.turn(q,previous,hint):advice):
      agent.run(state,selected,q,picked,hint)
    if (fallback) entry.note=[fallback,entry.note].filter(Boolean).join(' ')
    // Simulated response time is scoped to one turn. Never replay a late
    // answer into a different table, closed assistant or more recent turn.
    if (rehearsal && (entry.meal || entry.match)) {
      const pending = {q, match:entry.match, waiting:true, reply:entry.match
        ? t('正在查找餐厅','Finding restaurants')
        : t('正在比较菜品和价格','Checking dishes and prices')}
      state.entries.push(pending)
      displayThread()
      setTimeout(() => {
        const index = state.entries.indexOf(pending)
        if (index < 0 || !assistant.open) return
        state.entries[index] = {q, ...entry}
        if (thread() === state && find('.ai-tables').hidden) displayThread()
        if (active()) speak(entry)
      }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 60 : 720)
      return
    }
    state.entries.push({q, ...entry})
    displayThread()
    if(!active())return
    // Typed turns don't start playback. Give them the same field-level
    // revision feedback as voice and the condition editor.
    if(!voice&&entry.advice&&previous)consultation.offer(assistant,entry.advice,previous)
    speak(entry)
  }

  function close() {
    if (assistant.open) return
    pauseVoice()
    invitation=null;ideas=[]
    viewport?.removeEventListener('resize', fit)
    viewport?.removeEventListener('scroll', fit)
    document.body.classList.remove('assistant-active')
    light?.destroy()
    scene?.destroy()
    scene=null
    light=null
    if(!assistant.classList.contains('leaving'))assistant.replaceChildren()
    threads.clear()
  }
  assistant.addEventListener('close', close)
  assistant.addEventListener('beforetoggle', e => { if (e.newState === 'closed') pauseVoice() })
  // A keyboard transition can move the background underneath a tap on the field.
  let backdropPress = false
  const outside = el => el === assistant || el.matches('.ai-stage,.ai-intro')
  assistant.addEventListener('pointerdown', e => {
    backdropPress = outside(e.target)
  })
  assistant.addEventListener('click', e => {
    if (backdropPress && outside(e.target) && !thread().entries.length) assistant.close()
    backdropPress = false
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !assistant.open) return
    pauseVoice(input.value.trim() ? t('已暂停，文字保留在输入框中，尚未发送。','Paused. Your draft has not been sent.') : t('语音已暂停','Voice paused'))
    thread().turn++
  })
  window.addEventListener('pagehide', () => { if (assistant.open) assistant.close() })

  function manualPlan() {
    stop()
    const {a,venue,request} = thread().task
    const source = a || newTable(venue.id)
    go('T02', {table:source.id, request})
  }
  window.openPlus = () => openAssistant()
  window.openMealAssistant = (id,a) => openAssistant({venue:store(id),a})
  function openAssistant(plan,session) {
    if (assistant.open) return
    clearNotice()
    light?.destroy()
    thinking=''
    sampleVoice=manual=false
    discreet=!!session?.discreet
    prices=session?.prices!==false
    pace=session?.pace||'normal'
    delivery=null
    scene?.destroy()
    scene=null
    assistant.classList.remove('in-chat','consulting','attending','sample-voice')
    threads = new Map()
    keyboard=continuous=speaking=voiceDraft=reviewing=finishing=false
    cloudConsent=undefined
    const tables = activeTables()
    assistant.classList.toggle('planning', !!plan)
    const recent = session?table(session.table):plan ? plan.a : recentTables()[0]
    const examples = [
      ['order','food',recent ? t('继续点菜','Resume order') : t('安排宴请','Plan a dinner')],
      ['group','people',t('一起点菜','Order together')],
      ['record','star',t('记一顿','Log a meal')],
      ['plans','calendar',t('用餐计划','Meal plans')],
    ]
    assistant.setAttribute('aria-label', t('餐饮顾问', 'Concierge'))
    assistant.innerHTML = `
      <div class="ai-stage" tabindex="-1" autofocus>
        ${plan?'':'<div class="advisor-art" aria-hidden="true"></div><div class="draft-reading" aria-hidden="true"></div>'}
        ${window.enjoyCloud && !s.offline ? '<button class="ai-cloud" type="button">'+icon('spark')+t('用千问分析','Ask Qwen')+'</button>' : ''}
        ${supportsSpeech ? '<button type="button" class="voice-toggle"></button><button type="button" class="voice-read" hidden>'+icon('speaker')+'</button>' : ''}
        ${supportsSpeech?'<button type="button" class="voice-quiet" hidden>'+icon('speaker')+'<span></span></button>':''}
        <button type="button" class="ai-close"  aria-label="${t('关闭助手','Close assistant')}">${icon('close')}</button>
        <section class="ai-intro plan-voice">
          <div class="voice-seat"></div>
          <h2 class="voice-title" aria-live="polite"></h2>
          <div class="idea-row"><p></p><button hidden type="button" class="idea-next" aria-label="${t('换个建议','Another suggestion')}">${icon('replace')}</button></div>
        </section>
        <div class="ai-log" role="log" hidden></div>
        <div class="ai-examples">${examples.map(([key,glyph,label]) =>
          '<button type="button" data-shortcut="'+key+'">' + icon(glyph) + '<span>' + label + '</span></button>').join('')}</div>
        <div class="ai-tables" id="ai-tables" hidden></div>
        ${supportsSpeech ? '<div class="voice-wait" hidden><div role="status"><i></i><i></i><i></i><span></span></div><button type="button"></button></div>' : ''}
        <button type="button" class="ai-context" id="dn-target" aria-expanded="false" aria-controls="ai-tables" ${tables.length ? '' : 'hidden'}>
          ${icon('food')}<span class="ai-table-name">${esc(recent ? tableLabel(recent) : t('不限餐桌','Any table'))}</span>⌄
        </button>
        <div class="ai-hint" role="status" hidden></div>
        <form class="ai-input">
          <button class="ai-photo" type="button" aria-label="${t('拍菜单','Scan menu')}">${icon('camera')}</button>
          <input type="file" multiple accept="image/*" hidden>
          <span class="ai-transcript-edit" aria-hidden="true" hidden>${t('点此修改文字','Edit transcript')}</span>
          ${supportsSpeech ? '<button type="button" class="ai-hold"><span></span></button>' : ''}
          <input id="dn-question" aria-label="${t('问问 ENJOY','Ask ENJOY')}" autocomplete="off" enterkeyhint="send">
          <button class="ai-mic" type="button">${icon('mic')}</button>
          ${voiceEnabled ? '<button type="button" class="ai-mode"><svg aria-hidden="true" class="ic" viewBox="0 0 24 24"><rect x="1.5" y="4.5" width="21" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 9h.1m4.2 0h.1m4.2 0h.1m4.2 0h.1M5.5 12h.1m4.2 0h.1m4.2 0h.1m4.2 0h.1M8 15.5h8"/></svg>'+icon('mic')+'</button>' : ''}
          <button class="ai-send" type="submit" aria-label="${t('发送','Send')}" hidden>${icon('send')}</button>
        </form>
      </div>`
    input = find('#dn-question')
    target = find('#dn-target')
    target.value = recent?.id || ''
    invitation=null
    draftScope=plan ? 'meal:'+plan.venue.id+(current().id==='D03'?':'+current().p.dish:'') : 'general'
    if(session){
      draftScope=session.scope
      thread().entries=session.entries.slice()
      thread().origin=session.origin
      keyboard=!!session.keyboard
    }
    restoreDraft()
    find('.ai-log').onclick=chooseAdvice
    mic = find('.ai-mic')
    send = find('.ai-send')
    hint = find('.ai-hint')
    hold=find('.ai-hold')
    modeButton=find('.ai-mode')
    if (supportsSpeech) bindVoiceBar()
    if (plan) {
      const {venue,a} = plan
      const base = a || tableDraft(venue.id)
      const state = thread()
      state.planning = true
      const focus=current().id==='D03' && dish(current().p.dish)
      if (focus && focus.store===venue.id && venue.scan) state.focusDish=focus
      state.task = {id:'T02', venue, a, request:{}}
      state.base = base
      target.hidden = true
      find('.ai-photo').hidden = true
      find('.ai-examples').hidden = true
      find('.ai-intro').outerHTML = `
        <div class="plan-venue">${pic(state.focusDish?.img || venue.img)}<div><b>${esc(planTitle(state))}</b><small>${planFigures(base,{})}</small></div>
          <button class="plan-manual" type="button" aria-label="${t('手动配置','Edit manually')}">${icon('filter')}<span>${t('手动配置','Edit manually')}</span></button></div>
        <section class="plan-voice">
          <div class="voice-seat"></div>
          <h2 class="voice-title" aria-live="polite"></h2>
          <p></p>
        </section>
        <button class="plan-now" type="button">${t('按当前条件搭配','Use current preferences')}</button>`
      find('.plan-manual').onclick = manualPlan
      if (state.focusDish) find('.plan-now').textContent=t('这道菜是什么味道？','What does it taste like?')
      find('.plan-now').onclick = () => submit(find('.plan-now').textContent)
    }
    viewport = window.visualViewport
    const cloud = find('.ai-cloud')
    if (cloud) cloud.onclick = () => {
      if (!input.value.trim()) return voiceEnabled ? useKeyboard() : input.focus()
      stop()
      if (confirm(t('仅将本次输入发给千问分析，可能产生费用。继续吗？','Send only this message to Qwen? Charges may apply.'))) submit(input.value,null,'cloud')
    }
    find('.ai-close').onclick = () => assistant.close()
    find('.ai-photo').onclick = () => scan(thread().task?.venue)
    find('input[type=file]').onchange = e => {
      const fileInput = e.target
      if (!fileInput.files.length || !assistant.open) return
      go('X03', fileInput.captureTarget || {})
      cam.add(fileInput)
    }
    find('form').onsubmit = e => {
      e.preventDefault()
      if ((voiceEnabled||sampleVoice) && voiceDraft) sendTranscript()
      else submit(input.value)
    }
    const example=find('.plan-voice p')
    if(!plan){
      bindIdeas()
      example.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();example.click()}
      }
    }
    example.onclick=()=>{
      if(voiceDraft)return voiceEnabled?useKeyboard():input.focus()
      if(!plan&&!thinking&&!token&&!input.value&&example.textContent===invitation?.caption)
        invitation.open?.()
    }
    for (const button of assistant.querySelectorAll('.ai-examples button')) {
      button.onclick = () => {
        // Direct shortcuts are navigation, not pre-filled chat turns.
        const selected=activeTables().find(a=>a.id===target.value)
        const shortcut=button.dataset.shortcut
        if (shortcut==='order') {
          if (selected) return go('T01',{table:selected.id})
          return s.city==='sg' && !s.offline ? go('H06',{topic:'private'}) : go('H04')
        }
        if (shortcut==='group') {
          if (canManageTable(selected)) return go('C01',{table:selected.id})
          assistant.close()
          return pickVenue('C01')
        }
        if (shortcut==='record') return go('S02',selected?.items.length ?
          {table:selected.id} : selected?.store ? {store:selected.store} : {})
        if (shortcut==='plans') return go('S01',{shelf:'plans'})
      }
    }
    target.onclick = toggleTables
    mic.onclick=()=>token?finishSpeech():start()
    const quiet=find('.voice-quiet')
    if(quiet)quiet.onclick=()=>{
      discreet=!discreet
      if(discreet&&speaking)pauseVoice(t('仅显示文字，已停止收音','Text only · Microphone off'))
      else refresh()
      reservation.tick()
    }
    const reader=find('.voice-read')
    if(reader)reader.onclick=()=>{
      if(speaking)return pauseVoice(t('已停止播报','Playback stopped'),true)
      const entry=thread().entries.at(-1)
      if(!entry?.advice||token||thinking||!find('.ai-tables').hidden)return
      input.blur()
      speak(entry,true)
    }
    const toggle=find('.voice-toggle')
    if (toggle) toggle.onclick=()=>{
      if (continuous) {
        pauseVoice(t('语音已暂停','Voice paused'),true)
      } else start()
    }
    input.onfocus = () => {
      keyboard=voiceEnabled||voiceDraft
      pauseVoice()
      if(!find('.ai-tables').hidden)toggleTables()
    }
    input.onblur=()=>{if(!voiceEnabled)keyboard=false;refresh()}
    input.oninput = () => {
      if (token || reviewing) pauseVoice()
      if (!input.value.trim()) voiceDraft=false
      if (!voiceDraft) rememberDraft(input.value)
      refresh()
    }
    refresh()
    document.body.classList.add('assistant-active')
    assistant.showModal()
    scene=consultation.make(assistant)
    light=createVoiceLight(assistant)
    if(session){
      displayThread()
      find('.ai-log').scrollTop=session.top||0
    }
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    fit()
    // At a table the user chooses when to begin listening. The mic,
    // hold-to-talk and keyboard stay available without a permission prompt.
  }
})()
