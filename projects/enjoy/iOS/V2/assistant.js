// The assistant floats above the current tab. Only the chosen task navigates.
;(() => {
  const find = selector => assistant.querySelector(selector)
  const bridge = window.webkit?.messageHandlers?.enjoyMedia
  let token, pause, viewport, input, target, mic, send, hint
  let threads = new Map()

  function fit() {
    if (!assistant.open) return
    assistant.style.height = (viewport?.height || innerHeight) + 'px'
    assistant.style.top = (viewport?.offsetTop || 0) + 'px'
    assistant.classList.toggle('typing', innerHeight - (viewport?.height || innerHeight) > 100)
  }
  function refresh() {
    const hasText = !!input.value.trim()
    assistant.classList.toggle('composing', hasText)
    send.hidden = !hasText || !!token
    mic.hidden = !send.hidden
    mic.setAttribute('aria-label', token ? t('停止语音输入', 'Stop listening') : t('语音输入', 'Voice input'))
    input.placeholder = assistant.classList.contains('listening')
      ? t('我在听…', 'Listening…')
      : t('打字或点麦克风', 'Type or tap mic')
  }
  function stop() {
    clearTimeout(pause)
    const previous = token
    token = null
    if (previous) bridge?.postMessage({action:'speech', mode:'stop', token:previous}).catch(() => {})
    assistant.classList.remove('listening')
    if (input) refresh()
  }
  function showHint(text = '') {
    hint.textContent = text
    hint.hidden = !text
  }
  function start() {
    input.blur()
    showHint()
    if (!bridge) {
      showHint(t('语音暂不可用，请打字输入', 'Voice unavailable. Type your request.'))
      return
    }
    token = uid()
    const id = token
    refresh()
    bridge.postMessage({action:'speech', mode:'start', token:id}).catch(() => {
      if (token === id) window.enjoySpeech(id, 'unavailable')
    })
  }
  window.enjoySpeech = (id, state, text = '') => {
    if (!assistant.open || id !== token) return
    clearTimeout(pause)
    if (state === 'listening') {
      assistant.classList.add('listening')
      refresh()
      return
    }
    if (state === 'partial' || state === 'final') {
      if (text) input.value = text
      refresh()
      if (state === 'final') return submit(input.value)
      if (input.value.trim()) pause = setTimeout(() => {
        if (id === token) submit(input.value)
      }, 1550)
      return
    }
    token = null
    stop()
    if (state === 'denied') showHint(t('请在设置中允许麦克风和语音识别，也可直接打字', 'Allow microphone and speech access in Settings, or type.'))
    if (state === 'unavailable') showHint(t('这台设备暂时无法识别语音，请打字输入', 'Voice unavailable. Type your request.'))
    if (state === 'stopped' && !input.value) showHint(t('没听清，点麦克风再说一次', 'Tap the mic to try again.'))
  }

  function displayThread() {
    const log = find('.ai-log')
    const entries = threads.get(target.value) || []
    log.replaceChildren()
    log.hidden = !entries.length
    find('.ai-examples').hidden = !!entries.length
    for (const entry of entries) {
      const card = document.createElement('article')
      card.innerHTML = '<small>' + esc(entry.q) + '</small><p>' + esc(entry.reply) + '</p>'
      if (entry.match) {
        const { place, criteria } = entry.match
        const open = document.createElement('button')
        open.className = 'ai-place'
        open.innerHTML = pic(place.img) + '<span><b>' + esc(name(place)) + '</b><small>' +
          (locatedCity === s.city ? esc(place.distance) + ' km · ' : '') + esc(averagePrice(place)) +
          ' · ' + (place.open ? t('营业中', 'Open') : t('休息中', 'Closed')) + '</small></span>' + icon('next')
        open.onclick = () => go('D01', {store:place.id, criteria})
        card.append(open)
      }
      for (const [label, id, params] of entry.links) {
        const action = document.createElement('button')
        action.textContent = label
        action.onclick = () => go(id, params)
        card.append(action)
      }
      log.append(card)
    }
    log.scrollTop = log.scrollHeight
  }

  function captureTarget(venue) {
    const a = table(target.value)
    if (venue && venue.id !== a?.store) return {store:venue.id}
    return a ? {store:store(a.store)?.publicId || a.store, originalTable:a.id} : {}
  }
  function scan(venue) {
    stop()
    input.blur()
    const file = find('input[type=file]')
    file.captureTarget = captureTarget(venue)
    file.click()
  }

  function submit(raw) {
    stop()
    const q = raw.trim()
    if (!q) return
    const normalize = text => text.toLowerCase().replace(/[\s·]/g, '')
    const query = normalize(q)
    const named = stores().filter(place => [place.name, place.en].some(label =>
      label && normalize(label) && query.includes(normalize(label))))
    const brands = sampleStores.filter(place => [place.name, place.en].some(label =>
      label && query.includes(normalize(label.split(' · ')[0]))))
    const venue = named.sort((a, b) => name(b).length - name(a).length)[0] ||
      (brands.length === 1 ? brands[0] : undefined)
    const selected = table(target.value)
    const a = venue && selected?.store !== venue.id ? null : selected
    function startTable(destination) {
      const request = parseRequest(q)
      if (venue) return startAtVenue(venue, destination, request)
      assistant.close()
      pickVenue(destination, request)
    }
    input.blur()
    input.value = ''
    showHint()
    refresh()
    if (/拍菜单|扫菜单|识别菜单|菜单照片|scan (the |a )?menu/i.test(q)) {
      // Only a direct user gesture may open the system photo picker.
      return navigator.userActivation?.isActive ? scan(venue) : go('X03', captureTarget(venue))
    }
    if (/多人点|一起点|轮流点|一起选菜|大家点|group (order|dining)|order together/i.test(q)) {
      return canManageTable(a) ? go('C01', {table:a.id}) : startTable('C01')
    }
    if (/记录用餐|记一顿|记这顿|记录这顿|记下这顿|补记|记一餐|记一下|记录一下|记下这餐|log (a |this )?meal|record (a |this )?meal/i.test(q)) {
      return go('S02', a?.items.length ? {table:a.id} : {store:venue?.id})
    }
    if (/我的餐桌|所有餐桌|全部餐桌|my tables|all tables/i.test(q)) return go('L01')
    if (/继续点菜|看看这桌菜|打开这一桌|resume (my )?order/i.test(q) && a) return go('T01', {table:a.id})
    if (/开始点菜|我要点菜|我想点菜|开始选菜|start (an? )?order|^(点菜|点单|继续点菜)[。！!]?$/i.test(q) ||
        (venue && /点菜|点单|选菜/.test(q) && !/帮我点/.test(q))) return startTable('D01')
    if (/翻译|问店员|和店员|translate|talk to staff/i.test(q)) {
      return go('X05', {table:a?.id, raw:q.replace(/^(帮我)?(翻译|问店员|translate)[：:，, ]*/i,'')})
    }
    if (/帮我点菜|帮我点|帮我配菜|plan a meal/i.test(q)) {
      if (a) return go('T02', {table:a.id, request:parseRequest(q)})
      return startTable('T02')
    }
    const entries = threads.get(target.value) || []
    entries.push(diningAnswer(q, a, venue, !!selected?.guestView))
    threads.set(target.value, entries)
    displayThread()
  }

  function close() {
    if (assistant.open) return
    stop()
    viewport?.removeEventListener('resize', fit)
    viewport?.removeEventListener('scroll', fit)
    document.body.classList.remove('assistant-active')
    assistant.replaceChildren()
    threads.clear()
  }
  assistant.addEventListener('close', close)
  assistant.addEventListener('beforetoggle', e => { if (e.newState === 'closed') stop() })
  // A keyboard transition can move the background underneath a tap on the field.
  let backdropPress = false
  const outside = el => el === assistant || el.matches('.ai-stage')
  assistant.addEventListener('pointerdown', e => {
    backdropPress = outside(e.target)
  })
  assistant.addEventListener('click', e => {
    if (backdropPress && outside(e.target)) assistant.close()
    backdropPress = false
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden && assistant.open) stop() })
  window.addEventListener('pagehide', () => { if (assistant.open) assistant.close() })

  window.openPlus = () => {
    if (assistant.open) return
    clearNotice()
    threads = new Map()
    const tables = activeTables()
    const recent = recentTables()[0]
    const examples = [
      recent ? ['food', t('继续点菜', 'Resume order')] : ['food', t('开始点菜', 'Start an order')],
      ['people', t('一起点菜', 'Order together')],
      ['star', t('记一顿', 'Log a meal')],
    ]
    assistant.setAttribute('aria-label', t('AI 助手', 'AI assistant'))
    assistant.innerHTML = `
      <div class="ai-stage" tabindex="-1" autofocus>
        <button type="button" class="ai-close" aria-label="${t('关闭助手','Close assistant')}">${icon('close')}</button>
        <div class="ai-log" role="log" hidden></div>
        <div class="ai-examples">${examples.map(([glyph,label]) =>
          '<button type="button">' + icon(glyph) + '<span>' + label + '</span></button>').join('')}</div>
        <label class="ai-context" ${tables.length ? '' : 'hidden'}>${icon('food')}
          <select id="dn-target" aria-label="${t('这一桌','Table')}">
            <option value="">${t('不限餐桌','Any table')}</option>
            ${tables.map(a=>'<option value="'+esc(a.id)+'">'+esc(tableLabel(a))+'</option>').join('')}
          </select><span>⌄</span>
        </label>
        <div class="ai-hint" role="status" hidden></div>
        <form class="ai-input">
          <button class="ai-photo" type="button">${icon('camera')}${t('拍菜单','Scan menu')}</button>
          <input type="file" multiple accept="image/*" hidden>
          <input id="dn-question" aria-label="${t('问问 ENJOY','Ask ENJOY')}" autocomplete="off" enterkeyhint="send">
          <button class="ai-mic" type="button">${icon('mic')}<span class="ai-bars">${'<i></i>'.repeat(5)}</span></button>
          <button class="ai-send" type="submit" aria-label="${t('发送','Send')}" hidden>${icon('send')}</button>
        </form>
      </div>`
    input = find('#dn-question')
    target = find('#dn-target')
    target.value = recent?.id || ''
    mic = find('.ai-mic')
    send = find('.ai-send')
    hint = find('.ai-hint')
    viewport = window.visualViewport
    find('.ai-close').onclick = () => assistant.close()
    find('.ai-photo').onclick = () => scan()
    find('input[type=file]').onchange = e => {
      const fileInput = e.target
      if (!fileInput.files.length || !assistant.open) return
      go('X03', fileInput.captureTarget || {})
      cam.add(fileInput)
    }
    find('form').onsubmit = e => { e.preventDefault(); submit(input.value) }
    for (const button of assistant.querySelectorAll('.ai-examples button')) {
      button.onclick = () => submit(button.textContent)
    }
    target.onfocus = stop
    target.onchange = displayThread
    mic.onclick = () => token ? stop() : start()
    input.onfocus = () => { stop(); showHint() }
    input.oninput = refresh
    refresh()
    document.body.classList.add('assistant-active')
    assistant.showModal()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    fit()
  }
})()
