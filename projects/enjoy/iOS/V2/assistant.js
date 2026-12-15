// The assistant floats above the current tab. Only the chosen task navigates.
;(() => {
  const find = selector => assistant.querySelector(selector)
  const native=window.webkit?.messageHandlers?.enjoyMedia
  const voiceEnabled=!!(window.enjoyVoice && native)
  const bridge=voiceEnabled ? native : rehearsal || native
  let voiceDraft=false, reviewing=false, finishing=false, cloudConsent
  let continuous=false, speaking=false, idleTimer, playbackTimer
  let keyboard=false, press=null, hold, modeButton
  let soundFrames=0
  let gapTimer,slowTimer,breathing=false,slow=false,prefix='',lastSound=0,partialAt=0
  let token, pause, viewport, input, target, mic, send, hint
  let light, thinking='', lightTurn=0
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
    const incomplete=/(还有|然后|以及|但是|我想|比如|预算|人均|不要|\b(?:and|but|also|with|under))[，,、… ]*$/i.test(text)
    const check=()=>{
      if (token!==id || finishing || press) return
      const now=performance.now()
      if (now-lastSound<650 && now-partialAt<4100) {
        pause=setTimeout(check,320)
        return
      }
      finishSpeech()
    }
    pause=setTimeout(check,incomplete?3800:2300)
  }

  function waitControls(phase,hasText) {
    const bar=find('.voice-wait')
    if (!bar) return
    const sayDone=phase==='breath'
    const more=phase==='review' || phase==='transcribing' && hasText
    const edit=slow && phase==='thinking' && !!thinking
    const visible=!!(sayDone || more || edit) && !press && !keyboard
    bar.hidden=!visible
    assistant.classList.toggle('has-wait',visible)
    if (!visible) return
    const label=edit ? t('还在处理，可以先修改','Still working. You can edit') :
      sayDone ? t('可以继续说','You can keep talking') :
      reviewing ? t('稍后自动发送','Sending automatically') : t('还想补充？','Anything else?')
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
      else if (more && (finishing || reviewing)) {
        const saved=input.value.trim()
        stop()
        start('wake',saved)
      }
    }
  }

  function refresh() {
    const hasText = !!input.value.trim()
    assistant.classList.toggle('composing', hasText)
    send.hidden = !hasText || !!token
    const useHold=voiceEnabled && !keyboard && !reviewing && (!hasText || !!token || !!press)
    if (voiceEnabled) {
      input.hidden=useHold
      hold.hidden=!useHold
      modeButton.hidden=!useHold && !keyboard
      modeButton.setAttribute('aria-label',keyboard ? t('切换到语音输入','Switch to voice') : t('切换到键盘输入','Switch to keyboard'))
      assistant.classList.toggle('keyboard-mode',keyboard)
      assistant.classList.toggle('holding',!!press)
      assistant.classList.toggle('cancel-hold',!!press?.cancel)
      const live=assistant.classList.contains('listening')
      hold.querySelector('span').textContent=press ?
        (press.cancel ? t('松开取消','Release to cancel') : t('松开结束，上滑取消','Release to finish · Slide up to cancel')) :
        finishing ? t('已停止收音','Mic off') : speaking ? t('按住打断并说话','Hold to interrupt') :
        thinking ? t('思考中…','Thinking…') : live ? (soundFrames===3 && !hasText ? t('已听到声音','Sound detected') : t('直接说话','Speak now')) :
        token ? t('正在开麦…','Starting mic…') : t('按住说话','Hold to talk')
      hold.disabled=finishing || !!thinking || (token && !live && !speaking && !press)
      hold.setAttribute('aria-pressed',String(!!press))
    }
    mic.hidden = !send.hidden || keyboard
    const toggle=find('.voice-toggle')
    if (toggle) {
      toggle.hidden=keyboard || (!continuous && (hasText || input===document.activeElement))
      toggle.setAttribute('aria-label',continuous ? t('暂停对话','Pause voice') : t('继续对话','Resume voice'))
      assistant.classList.toggle('voice-active',continuous)
    }
    mic.setAttribute('aria-label', speaking ? t('打断播报','Interrupt speech') : token ? t('停止语音输入', 'Stop listening') : t('语音输入', 'Voice input'))
    const seat = find('.voice-seat')
    if (seat) {
      const hero = !assistant.classList.contains('in-chat') && !target.matches('[aria-expanded=true]') &&
        (keyboard || (!assistant.classList.contains('typing') && (!hasText || !!token || reviewing)))
      const plan=assistant.classList.contains('planning')
      const phase=thinking || thread().entries.at(-1)?.waiting ? 'thinking' :
        speaking ? 'speaking' : reviewing ? 'review' : finishing ? 'transcribing' :
        breathing ? 'breath' : assistant.classList.contains('listening') ? 'listening' :
        voiceEnabled && !continuous && !hasText ? 'paused' : 'idle'
      assistant.dataset.phase=phase
      waitControls(phase,hasText)
      assistant.classList.toggle('compact-voice',!hero)
      find('.plan-voice').hidden = !hero
      const edit=find('.ai-transcript-edit')
      edit.hidden=!hero || !hasText || !reviewing
      if (voiceEnabled && useHold && !hero && finishing && !hasText)
        hold.querySelector('span').textContent=t('正在转写…','Transcribing…')
      if (voiceEnabled && useHold && !hero && hasText && !press)
        hold.querySelector('span').textContent=input.value
      const revision=++lightTurn
      queueMicrotask(()=>{
        if (revision===lightTurn && assistant.open) light?.update(phase,!hero)
      })
      const parent = hero ? seat : find('.ai-input')
      if (mic.parentElement !== parent) parent.append(mic)
      find('.voice-title').textContent = thinking ? t('让我想想','Thinking') : reviewing ? t('听到了','Got it') :
        finishing ? t('正在转写…','Transcribing…') :
        token ? (assistant.classList.contains('listening') ? (breathing ? t('我还在听','Still listening') : t('我在听','Listening')) : t('正在打开麦克风…','Starting microphone…')) :
        plan && thread().focusDish ? t('想了解这道菜吗？','What would you like to know?') :
        plan ? t('这桌想怎么吃？','What would you like?') : t('今天想吃点什么？','What are you in the mood for?')
      const caption=find('.plan-voice p')
      caption.textContent=thinking || ((reviewing || token) && hasText ? input.value :
        finishing ? t('正在确认最后几个字','Checking the last words') :
        soundFrames===3 && token ? t('慢慢说，文字会显示在这里','Your words will appear here') :
        phase==='paused' && !keyboard ? t('也可轻触光球恢复聆听','Tap the orb to resume') :
        plan && thread().focusDish ? t('可以问口味、配料，也可以直接配一桌','Ask about ingredients or plan a meal') :
        plan ? t('试着说「三个人，人均 30，来点招牌菜」','Try “Three people, $30 each, local favourites”') :
        t('试着说「两个人，人均 50，附近吃什么？」','Try “Find a place for two, $50 each”'))
      seat.hidden=false
      if (hasText && token) caption.scrollTop=caption.scrollHeight
    }
    input.placeholder = keyboard ? t('输入用餐需求','Type your request') :
      speaking ? t('正在播报…','Speaking…') : thinking ? t('思考中…','Thinking…') : assistant.classList.contains('listening')
      ? t('我在听…', 'Listening…')
      : seat ? t('也可以打字告诉我','Type your request') : t('打字或点麦克风', 'Type or tap mic')
  }
  function stop() {
    press=null
    clearTimeout(gapTimer)
    clearTimeout(slowTimer)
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
  function showHint(text = '') {
    const log=find('.ai-log')
    const atBottom=log && !log.hidden && log.scrollHeight-log.scrollTop-log.clientHeight<3
    hint.textContent = text
    hint.hidden = !text
    if (atBottom) log.scrollTop=log.scrollHeight
  }
  function pauseVoice(message='') {
    continuous=false
    stop()
    showHint(message)
  }

  function start(mode='start',previous='') {
    if (!find('.ai-tables').hidden) toggleTables()
    keyboard=false
    continuous=voiceEnabled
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
    const context = !voiceEnabled && rehearsal && task ? {intent:task.id, placed:!!task.venue, proposed:!!task.meal} : null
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

  function speak(entry) {
    if (!continuous || !assistant.open || document.hidden || token || input.value || input===document.activeElement) return
    const text=Array.from(spokenReply(entry).replaceAll(' · ', ', ')).slice(0,260).join('')
    const translated=entry.links?.some(([,id,p])=>id==='X05' && p?.machine)
    const lang=translated ? (/[一-鿿]/.test(entry.reply) ? 'zh' : 'en') : s.lang
    const id=token=uid()
    speaking=true
    refresh()
    showHint(t('正在播报','Speaking'))
    playbackTimer=setTimeout(()=>{if (id===token) pauseVoice(t('语音已暂停','Voice paused'))},47000)
    bridge.postMessage({action:'speech',mode:'converse',text,lang,token:id}).catch(()=>{
      if (id===token) pauseVoice(t('暂时无法播报，请点麦克风继续。','Speech unavailable. Tap the mic to resume.'))
    })
  }

  function finishSpeech(force=false) {
    if (!token || finishing) return
    if (speaking) {
      stop()
      return start('wake')
    }
    if (!voiceEnabled || (!force && !input.value.trim())) return pauseVoice()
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
    const phrase=input.value.trim().replace(/[。！.!]+$/,'')
    if (/^(结束对话|关闭助手|end conversation|close assistant)$/i.test(phrase)) return assistant.close()
    if (/^(暂停|暂停对话|暂停语音|停止聆听|别听了|pause|pause voice|stop listening)$/i.test(phrase)) {
      input.value=''
      voiceDraft=false
      return pauseVoice(t('语音已暂停','Voice paused'))
    }
    keyboard=false
    continuous=true
    stop()
    if (voiceEnabled && window.enjoyCloud && !s.offline && cloudConsent===undefined) {
      cloudConsent=confirm(t('本次对话中，语音转写完成后将自动把文字发给千问分析，可能产生费用。不会上传录音。取消则仅在本机处理。','Automatically send voice transcripts to Qwen while this assistant is open? Charges may apply. Audio stays on device. Cancel for local processing.'))
    }
    if (assistant.open && !document.hidden) submit(input.value,null,'voice')
  }

  window.enjoySpeech = (id, state, text = '') => {
    if (!assistant.open || id !== token || !token) return
    if (['spoken','speaking','speakingOnly'].includes(state) && !speaking) return
    clearTimeout(pause)
    if (state==='speaking' || state==='speakingOnly') {
      showHint(state==='speaking' ? t('正在播报，可以直接说话打断','Speaking · Talk to interrupt') :
        t('播报后自动续听，点麦克风可打断','Listening resumes after speech. Tap to interrupt.'))
      return
    }
    if (state==='spoken') {
      token=null
      stop()
      if (continuous && !document.hidden) start('wake')
      return
    }
    if (state === 'listening') {
      clearTimeout(playbackTimer)
      speaking=false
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
        token=null
        stop()
        if (!text.trim() && input.value.trim()) return pauseVoice(t('未收到完整转写，请核对文字后发送。','Incomplete transcript. Review before sending.'))
        if (!input.value.trim()) return pauseVoice(t('没听清，可以再说一次或打字。','Try speaking again or type your request.'))
        if (!voiceEnabled) return submit(input.value)
        reviewing=true
        refresh()
        showHint()
        pause=setTimeout(sendTranscript,1800)
      } else if (input.value.trim() && !finishing && !press) {
        if (voiceEnabled) scheduleFinish(id,text)
        else pause=setTimeout(()=>{if (id===token) submit(input.value)},1550)
      }
      return
    }
    token=null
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
    modeButton.onclick=()=>{
      if (!keyboard) {
        voiceDraft=false
        return useKeyboard()
      }
      if (input.value.trim()) thread().typedDraft=input.value
      input.value=''
      start()
    }
    hold.oncontextmenu=e=>e.preventDefault()
    hold.onpointerdown=e=>{
      if (press || !e.isPrimary || e.button!==0 || hold.disabled) return
      e.preventDefault()
      hold.setPointerCapture(e.pointerId)
      if (speaking) stop()
      if (!token) start()
      if (!token) return
      clearTimeout(pause)
      clearTimeout(gapTimer)
      breathing=false
      press={id:e.pointerId,y:e.clientY,time:performance.now(),cancel:false}
      refresh()
    }
    hold.onpointermove=e=>{
      if (press?.id!==e.pointerId) return
      const cancel=press.y-e.clientY>54
      if (cancel!==press.cancel) { press.cancel=cancel; refresh() }
    }
    const release=e=>{
      if (press?.id!==e.pointerId) return
      const gesture=press
      press=null
      if (gesture.cancel || e.type!=='pointerup') {
        input.value=prefix
        voiceDraft=!!prefix
        return pauseVoice(t('已取消本次语音','Voice input cancelled'))
      }
      if (gesture.final!==undefined) return window.enjoySpeech(token,'final',gesture.final)
      if (performance.now()-gesture.time<240) {
        refresh()
        if (input.value.trim() && input.value!==prefix) scheduleFinish(token,input.value)
        return
      }
      if (!assistant.classList.contains('listening')) return pauseVoice(t('麦克风尚未就绪，请再试一次。','Microphone not ready. Try again.'))
      finishSpeech(true)
    }
    hold.onpointerup=hold.onpointercancel=hold.onlostpointercapture=release
    // VoiceOver and keyboard activation do not produce pointer events.
    hold.onclick=e=>{
      if (e.detail===0 && !press) token ? finishSpeech() : start()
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
    const photo = menuPhoto(selected) || menuPhoto(place)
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
      enjoyRates.hint(place.avg,place.currency,{unit:t('/人',' pp')}) + '</span>' + icon('next')
    return row
  }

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
      (item.img ? '<figure class="ai-cover">'+pic(item.img)+'<figcaption>'+esc(itemPhotoLabel(item))+'</figcaption></figure>' : '') +
      '<span>' + esc(name(item)) + (item.qty > 1 ? ' × ' + item.qty : '') +
      '<small>' + esc(item.suggested ? item.reason || t('推荐','Suggested') : t('自选 · 已保留','Your pick · Kept')) + '</small></span>' +
      cost(money(item.price == null ? null : item.price * item.qty,currency),item.price == null ? null : item.price * item.qty) +
      '</div>').join('') + '<footer>' + esc(summary.label) +
      cost(summary.value, ['unknown','empty'].includes(summary.state) ? null : summary.total) + '</footer>' +
      '<small class="meal-coverage">'+esc(partyText(count)+' · '+coverage)+'</small>'
    return box
  }

  function planTitle(state) {
    const venue=state.task.venue
    if (state.focusDish && !state.task.meal) return name(state.focusDish)
    return venue.scan && !venue.publicId && venue.scan.target!=='private' ? t('现场菜单','Scanned menu') : name(venue)
  }

  function displayThread() {
    const log = find('.ai-log')
    const {entries, task} = thread()
    const selected = table(target.value)
    if (thread().planning) {
      const state=thread()
      find('.plan-venue small').textContent = planContext(state.base,task.request)
      if (task.venue.scan) {
        find('.plan-venue b').textContent=planTitle(state)
        find('.plan-venue img')?.remove()
        find('.plan-venue').insertAdjacentHTML('afterbegin',pic(!task.meal && state.focusDish?.img || task.venue.img))
      }
    }
    find('.ai-table-name').textContent = task && !task.a ? t('切换餐桌','Switch table') :
      selected ? tableLabel(selected) : t('不限餐桌','Any table')
    find('.ai-examples span').textContent = selected ? t('继续点菜','Resume order') : t('开始点菜','Start an order')
    log.replaceChildren()
    log.hidden = !entries.length
    find('.ai-examples').hidden = !!entries.length
    assistant.classList.toggle('in-chat', !!entries.length)
    refresh()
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
        for (const v of entry.branches || []) card.append(placeRow(v,()=>entry.select(v),v.address))
        if (entry.places) {
          const list = document.createElement('div')
          list.className = 'ai-places'
          const appendPlace = place => {
            const row=placeRow(place, () => submit(name(place),place))
            row.dataset.position=list.children.length+1
            list.append(row)
          }
          entry.places.slice(0,3).forEach(appendPlace)
          if (entry.places.length > 3) {
            const more = button(t('更多门店','More venues'), () => {
              more.remove()
              entry.places.slice(3).forEach(appendPlace)
              list.children[3].focus()
            })
            list.append(more)
          }
          card.append(list)
        }
        for (const [label, run] of entry.actions || []) card.append(button(label, run, 'ai-action'))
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
        if (voiceEnabled && keyboard && !voiceDraft && target.value!==id) {
          thread().typedDraft=input.value
          input.value=agentTools.memory.thread(threads,id).typedDraft || ''
          delete agentTools.memory.thread(threads,id).typedDraft
        }
        if (voiceDraft) {
          input.value=''
          voiceDraft=false
        }
        target.value = id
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

  const agent=createMealAgent({submit,scan,manualPlan,toggleTables})
  const {planContext}=agent
  async function submit(raw,picked,hint) {
    const q=raw.trim()
    if (!q) return
    stop()
    if (!find('.ai-tables').hidden) toggleTables()
    const state=thread(), selected=table(target.value), revision=++state.turn
    input.blur()
    input.value=''
    voiceDraft=false
    showHint()
    refresh()
    const voice=hint==='voice'
    const cloud=hint==='cloud' || (voice && cloudConsent && !s.offline)
    const active=()=>assistant.open && thread()===state && revision===state.turn && find('.ai-tables').hidden
    let fallback=''
    if (voice || cloud) {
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
      if (voice && !hint?.intent) {
        try { hint=await agentTools.voiceIntent(q) } catch {}
        if (!active()) return
        if (!hint?.intent) fallback=t('AI 暂不可用，已按本机规则处理。','AI unavailable. Used local rules.')
      }
      clearTimeout(slowTimer)
      slow=false
      thinking=''
      showHint()
    }
    const entry=agent.run(state,selected,q,picked,hint)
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
    if (active()) speak(entry)
  }

  function close() {
    if (assistant.open) return
    pauseVoice()
    viewport?.removeEventListener('resize', fit)
    viewport?.removeEventListener('scroll', fit)
    document.body.classList.remove('assistant-active')
    light?.destroy()
    light=null
    assistant.replaceChildren()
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
  function openAssistant(plan) {
    if (assistant.open) return
    clearNotice()
    light?.destroy()
    thinking=''
    assistant.classList.remove('in-chat')
    threads = new Map()
    keyboard=continuous=speaking=voiceDraft=reviewing=finishing=false
    cloudConsent=undefined
    const tables = activeTables()
    assistant.classList.toggle('planning', !!plan)
    const recent = plan ? plan.a : recentTables()[0]
    const examples = [
      recent ? ['food', t('继续点菜', 'Resume order')] : ['food', t('开始点菜', 'Start an order')],
      ['people', t('一起点菜', 'Order together')],
      ['star', t('记一顿', 'Log a meal')],
      ['user',t('口味测试','Taste quiz')],
    ]
    assistant.setAttribute('aria-label', t('AI 助手', 'AI assistant'))
    assistant.innerHTML = `
      <div class="ai-stage" tabindex="-1" autofocus>
        ${window.enjoyCloud && !s.offline ? '<button class="ai-cloud" type="button">'+icon('spark')+t('用千问分析','Ask Qwen')+'</button>' : ''}
        ${voiceEnabled ? '<button type="button" class="voice-toggle"></button>' : ''}
        <button type="button" class="ai-close"  aria-label="${t('关闭助手','Close assistant')}">${icon('close')}</button>
        <section class="ai-intro plan-voice">
          <div class="voice-seat"></div>
          <h2 class="voice-title" aria-live="polite"></h2>
          <p></p>
        </section>
        <div class="ai-log" role="log" hidden></div>
        <div class="ai-examples">${examples.map(([glyph,label]) =>
          '<button type="button">' + icon(glyph) + '<span>' + label + '</span></button>').join('')}</div>
        <div class="ai-tables" id="ai-tables" hidden></div>
        ${voiceEnabled ? '<div class="voice-wait" hidden><div role="status"><i></i><i></i><i></i><span></span></div><button type="button"></button></div>' : ''}
        <button type="button" class="ai-context" id="dn-target" aria-expanded="false" aria-controls="ai-tables" ${tables.length ? '' : 'hidden'}>
          ${icon('food')}<span class="ai-table-name">${esc(recent ? tableLabel(recent) : t('不限餐桌','Any table'))}</span>⌄
        </button>
        <div class="ai-hint" role="status" hidden></div>
        <form class="ai-input">
          <button class="ai-photo" type="button" aria-label="${t('拍菜单','Scan menu')}">${icon('camera')}</button>
          <input type="file" multiple accept="image/*" hidden>
          <span class="ai-transcript-edit" aria-hidden="true" hidden>${t('点此修改文字','Edit transcript')}</span>
          ${voiceEnabled ? '<button type="button" class="ai-hold"><span></span></button>' : ''}
          <input id="dn-question" aria-label="${t('问问 ENJOY','Ask ENJOY')}" autocomplete="off" enterkeyhint="send">
          <button class="ai-mic" type="button"></button>
          ${voiceEnabled ? '<button type="button" class="ai-mode"><svg aria-hidden="true" class="ic" viewBox="0 0 24 24"><rect x="1.5" y="4.5" width="21" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 9h.1m4.2 0h.1m4.2 0h.1m4.2 0h.1M5.5 12h.1m4.2 0h.1m4.2 0h.1m4.2 0h.1M8 15.5h8"/></svg>'+icon('mic')+'</button>' : ''}
          <button class="ai-send" type="submit" aria-label="${t('发送','Send')}" hidden>${icon('send')}</button>
        </form>
      </div>`
    input = find('#dn-question')
    target = find('#dn-target')
    target.value = recent?.id || ''
    mic = find('.ai-mic')
    send = find('.ai-send')
    hint = find('.ai-hint')
    hold=find('.ai-hold')
    modeButton=find('.ai-mode')
    if (voiceEnabled) bindVoiceBar()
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
        <div class="plan-venue">${pic(state.focusDish?.img || venue.img)}<div><b>${esc(planTitle(state))}</b><small>${esc(planContext(base,{}))}</small></div>
          <button class="plan-manual" type="button">${icon('filter')}${t('手动配置','Edit manually')}</button></div>
        <section class="plan-voice">
          <div class="voice-seat"></div>
          <h2 class="voice-title" aria-live="polite"></h2>
          <p>${t('试着说「三个人，人均 30，来点招牌菜」','Try “Three people, $30 each, local favourites”')}</p>
          <button class="plan-now" type="button">${t('按当前条件搭配','Use current preferences')}</button>
        </section>`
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
      if (voiceEnabled && voiceDraft) sendTranscript()
      else submit(input.value)
    }
    find('.plan-voice p').onclick=()=>{if (voiceDraft) voiceEnabled ? useKeyboard() : input.focus()}
    for (const button of assistant.querySelectorAll('.ai-examples button')) {
      button.onclick = () => submit(button.textContent)
    }
    target.onclick = toggleTables
    mic.onclick = () => token ? finishSpeech() : start()
    const toggle=find('.voice-toggle')
    if (toggle) toggle.onclick=()=>{
      if (continuous) {
        pauseVoice(t('语音已暂停','Voice paused'))
      } else start()
    }
    input.onfocus = () => { keyboard=voiceEnabled; pauseVoice(); if (!find('.ai-tables').hidden) toggleTables() }
    input.onblur = refresh
    input.oninput = () => {
      if (token || reviewing) pauseVoice()
      if (!input.value.trim()) voiceDraft=false
      refresh()
    }
    refresh()
    document.body.classList.add('assistant-active')
    assistant.showModal()
    light=createVoiceLight(assistant)
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    fit()
    if (voiceEnabled && !document.hidden) start()
  }
})()
