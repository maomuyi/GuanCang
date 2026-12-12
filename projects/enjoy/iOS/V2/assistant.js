// The assistant floats above the current tab. Only the chosen task navigates.
;(() => {
  const find = selector => assistant.querySelector(selector)
  const bridge = rehearsal || window.webkit?.messageHandlers?.enjoyMedia
  let token, pause, viewport, input, target, mic, send, hint
  let threads = new Map()

  function fit() {
    if (!assistant.open) return
    assistant.style.height = (viewport?.height || innerHeight) + 'px'
    assistant.style.top = (viewport?.offsetTop || 0) + 'px'
    assistant.classList.toggle('typing', innerHeight - (viewport?.height || innerHeight) > 100)
    if (find('.voice-seat')) refresh()
  }
  function refresh() {
    const hasText = !!input.value.trim()
    assistant.classList.toggle('composing', hasText)
    send.hidden = !hasText || !!token
    mic.hidden = !send.hidden
    mic.setAttribute('aria-label', token ? t('停止语音输入', 'Stop listening') : t('语音输入', 'Voice input'))
    const seat = find('.voice-seat')
    if (seat) {
      const hero = !assistant.classList.contains('in-chat') && !assistant.classList.contains('typing') && (!hasText || !!token)
      find('.plan-voice').hidden = !hero
      const parent = hero ? seat : find('.ai-input')
      if (mic.parentElement !== parent) parent.append(mic)
      find('.voice-title').textContent = token ? t('我在听…','Listening…') : t('这桌想怎么吃？','What would you like?')
    }
    input.placeholder = assistant.classList.contains('listening')
      ? t('我在听…', 'Listening…')
      : seat ? t('也可以打字告诉我','Type your request') : t('打字或点麦克风', 'Type or tap mic')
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
    const task = thread().task
    const context = rehearsal && task ? {intent:task.id, placed:!!task.venue, proposed:!!task.meal} : null
    bridge.postMessage({action:'speech', mode:'start', token:id, ...(context && {context})}).catch(() => {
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
      if (state === 'final' && !text.trim() && !input.value.trim()) {
        stop()
        return showHint(t('没听清，可以再说一次或打字。','Try speaking again or type your request.'))
      }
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

  function thread() {
    if (!threads.has(target.value)) threads.set(target.value, {entries:[]})
    return threads.get(target.value)
  }

  function button(label, action, cls = '') {
    const el = document.createElement('button')
    el.type = 'button'
    el.className = cls
    el.textContent = label
    el.onclick = action
    return el
  }

  function placeRow(place, action) {
    const row = button('', action, 'ai-place')
    const details = [
      venueDistance(place),
      place.area?.split(' · ')[s.lang === 'en' ? 1 : 0],
      place.avg ? averagePrice(place) : '',
      place.open == null ? '' : place.open ? t('营业中','Open') : t('休息中','Closed'),
    ]
    row.innerHTML = pic(place.img) + '<span><b>' + esc(name(place)) + '</b><small>' +
      esc(details.filter(Boolean).join(' · ')) + '</small></span>' + icon('next')
    return row
  }

  function suggestionCard(meal) {
    const box = document.createElement('div')
    box.className = 'ai-meal'
    const {preview, summary} = meal
    box.innerHTML = preview.map(item => '<div>' + pic(item.img) +
      '<span>' + esc(name(item)) + (item.qty > 1 ? ' × ' + item.qty : '') +
      '<small>' + esc(item.reason || t('已选','Selected')) + '</small></span><b>' +
      esc(money(item.price == null ? null : item.price * item.qty,store(meal.store).currency)) +
      '</b></div>').join('') + '<footer>' + esc(summary.label) + '<b>' + esc(summary.value) + '</b></footer>'
    return box
  }

  function displayThread() {
    const log = find('.ai-log')
    const {entries, task} = thread()
    const selected = table(target.value)
    if (thread().planning) find('.plan-venue small').textContent = planContext(thread().base,task.request)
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
        summary.textContent = name(entry.match.place)
        card.append(summary)
      }
      if (entry === entries.at(-1)) {
        if (entry.meal) card.append(suggestionCard(entry.meal))
        if (entry.match && !entry.waiting) {
          const {place, criteria} = entry.match
          card.append(placeRow(place, () => go('D01', {store:place.id, criteria})))
        }
        for (const [label, id, params] of entry.links || []) {
          card.append(button(label, () => go(id, params)))
        }
        if (entry.places) {
          const list = document.createElement('div')
          list.className = 'ai-places'
          const appendPlace = place => list.append(placeRow(place, () => submit(name(place), place)))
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
      log.append(card)
    }
    log.scrollTop = Math.min(log.scrollHeight, log.lastElementChild?.offsetTop || 0)
  }

  function toggleTables() {
    stop()
    input.blur()
    const list = find('.ai-tables')
    list.hidden = !list.hidden
    target.setAttribute('aria-expanded', String(!list.hidden))
    if (list.hidden) return displayThread()
    find('.ai-log').hidden = find('.ai-examples').hidden = true
    list.replaceChildren()
    for (const a of [null, ...activeTables()]) {
      const id = a?.id || ''
      const label = a ? tableLabel(a) : t('不限餐桌','Any table')
      const option = button(label, () => {
        const pending = thread().entries.at(-1)
        target.value = id
        toggleTables()
        if (a && pending?.chooseTable) submit(pending.q)
        target.focus()
      })
      option.setAttribute('aria-pressed', String(id === target.value))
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
    stop()
    input.blur()
    if (rehearsal) return go('X03', captureTarget(venue))
    const file = find('input[type=file]')
    file.captureTarget = captureTarget(venue)
    file.click()
  }

  const commands = [
    ['scan', /拍菜单|扫菜单|识别菜单|菜单照片|scan (the |a )?menu/i],
    ['C01', /多人点|一起点|轮流点|一起选菜|大家点|group (order|dining)|order together/i],
    ['S02', /记录用餐|记一顿|记这顿|记录这顿|记下这顿|补记|记一餐|记一下|记录一下|记下这餐|log (a |this )?meal|record (a |this )?meal/i],
    ['L01', /我的餐桌|所有餐桌|全部餐桌|my tables|all tables/i],
    ['T01', /继续点菜|看看这桌菜|打开这一桌|resume (my )?order/i],
    ['X05', /翻译|问店员|和店员|translate|talk to staff/i],
    ['T02', /帮我点|帮我配菜|plan a meal/i],
    ['D01', /点菜|点单|开始选菜|start (an? )?order/i],
  ]
  const normalize = text => text.toLowerCase().replace(/[\s·]/g, '')

  // Normalize spoken numbers only in the meal conversation, never in venue names.
  function spokenRequest(raw) {
    const digits = '零一二三四五六七八九'
    const text = raw.replace(/[零一二两三四五六七八九十百]+(?=\s*(?:大|小|个?人|位|成人|儿童|元|块|新币|新元|$|[，,。]))/g, word => {
      let value = 0, digit = 0
      for (const ch of word.replaceAll('两','二')) {
        if (ch === '百' || ch === '十') {
          value += (digit || 1) * (ch === '百' ? 100 : 10)
          digit = 0
        } else digit = digits.indexOf(ch)
      }
      return String(value + digit)
    })
    const party = text.match(/(\d+)\s*(?:个?大人?|成人|adults?)\s*[,，和加+]?\s*(\d+)\s*(?:个?小孩?|儿童|kids?|children|child)/i)
    const request = parseRequest(text)
    if (party) Object.assign(request,{explicitCount:true,count:+party[1] + +party[2],children:+party[2]})
    return request
  }

  function planContext(base, request) {
    const count = request.explicitCount ? request.count : base.count
    const kids = Math.min(count,request.children ?? base.children ?? 0)
    const currency = store(base.store)?.currency
    const budget = request.amount && currency === 'SGD' ? request.amount * (request.per ? count : 1)
      : base.per ? base.budget * count / base.count : base.budget
    return [kids ? t((count-kids)+' 大 '+kids+' 小',(count-kids)+' adult(s), '+kids+' child(ren)') : partyText(count),
      budget && t('预算 ','Budget ') + money(budget,currency,true),
      base.items.length && t('已选 ' + base.items.length + ' 道菜',base.items.length + ' selected')].filter(Boolean).join(' · ')
  }

  function mergeRequest(prior, next) {
    if (!prior) return next
    return {...prior,
      ...(next.explicitCount && {count:next.count, explicitCount:true, children:next.children ?? prior.children}),
      ...(next.amount && {amount:next.amount, per:next.per}),
      mild:prior.mild || next.mild,
    }
  }

  function requestDetails(r, currency = 'SGD') {
    return [
      r.explicitCount && partyText(r.count),
      r.amount && currency === 'SGD' && (r.per ? t('人均 ','Each ') : t('总预算 ','Budget ')) + money(r.amount,'SGD',true),
      r.mild && t('不辣','Not spicy'),
    ].filter(Boolean)
  }

  function taskTurn(task, options, unknown) {
    const {id, venue, a, request:r} = task
    const record = id === 'S02'
    const actions = []
    if (!venue && !a) {
      if (!options.length) return {
        reply:t('这里还没有收录门店。','No venues listed here yet.'),
        actions:record ? [[t('手动填写','Enter manually'), () => go('S02')]] :
          [[t('选择菜单照片','Choose menu photos'), () => scan()]],
      }
      const details = requestDetails(r)
      if (!record && !unknown && details.length)
        return {reply:details.join(' · ') + t('。在哪家店吃？',' · Which restaurant?'), places:options}
      if (record) actions.push([t('手动填写','Enter manually'), () => go('S02')])
      return {
        reply: unknown ? t('没找到这家店，再试试店名或分店。','Try a different venue or branch name.') :
          record ? t('这顿在哪家吃的？','Where did you eat?') :
          id === 'C01' ? t('大家在哪家店吃？可以一起告诉我人数。','Where are you eating, and how many are coming?') :
          t('想在哪家点菜？可以直接说店名、人数和预算。','Which restaurant? You can include party size and budget.'),
        places:options, actions,
      }
    }
    const details = [a && id !== 'T02' ? tableLabel(a) : name(venue)]
    if (a && id === 'T02' && !r.explicitCount) details.push(partyText(a.count))
    if (!record && (!a || id === 'T02')) details.push(...requestDetails(r, venue?.currency))
    if (!a && details.length === 1 && venue?.area) details.push(venue.area.split(' · ')[s.lang === 'en' ? 1 : 0])
    const note = record ? t('核对吃过的菜再保存。','Check what you ate before saving.') :
      !a && !r.explicitCount ? t('几个人吃？可以再说说预算和口味。','How many guests? Include a budget or taste preference if you like.') : ''
    const labels = {
      S02:t('核对记录','Review meal'), C01:t('设置同行人','Set up group'),
      T01:t('查看这一桌','View table'), T02:t('核对配菜要求','Review preferences'),
      D01:t('查看菜单','View menu'),
    }
    actions.push([labels[id], () => {
      if (record) return go(id, a?.items.length ? {table:a.id} : {store:venue?.id})
      if (a) return go(id, id === 'T02' ? {table:a.id, request:r} : {table:a.id})
      startAtVenue(venue, id, r)
    }])
    actions.push([t('换家店','Change venue'), () => submit(t('换家店','Change venue'))])
    return {reply:details.join(' · '), note, actions}
  }

  function resolveTask(id, prior, selected, place, request, change) {
    const existing = prior ? prior.a : selected
    const reuse = existing && !change && (!place || place.id === existing.store) &&
      id !== 'D01' && (id !== 'C01' || canManageTable(existing))
    const a = reuse ? existing : null
    return {
      id:id === 'T01' && !a ? 'D01' : id, request, a,
      venue:change ? null : place || prior?.venue || store(a?.store),
    }
  }

  function submit(raw, picked) {
    stop()
    const q = raw.trim()
    if (!q) return
    if (!find('.ai-tables').hidden) toggleTables()
    input.blur()
    input.value = ''
    showHint()
    refresh()

    const state = thread()
    const selected = table(target.value)
    const prior = state.task
    const last = state.entries.at(-1)?.match
    const query = normalize(q)
    const options = [...cityStores(), ...s.extraStores].filter(v => !s.offline || locallyAvailable(v.id))
    const named = stores().filter(v => [v.name, v.en].some(label => label && query.includes(normalize(label))))
    const brands = options.filter(v => [v.name, v.en].some(label => label && query.includes(normalize(label.split(' · ')[0]))))
    const venue = picked || named.sort((a,b) => name(b).length - name(a).length)[0] ||
      (brands.length === 1 ? brands[0] : undefined)
    const command = state.planning ? 'T02' : !picked && commands.find(([,pattern]) => pattern.test(q))?.[0]
    const next = command === 'T02' || prior?.id === 'T02' ? spokenRequest(q) : parseRequest(q)
    if (state.planning && next.explicitCount && (next.count < 1 || next.count > 100)) {
      state.entries.push({q,reply:t('请核对用餐人数，或在手动配置中填写。','Check the party size or edit it manually.')})
      return displayThread()
    }
    if (state.planning && ((venue && venue.id !== prior.venue.id) || /换家店|换一家|change venue/i.test(q))) {
      state.entries.push({q, reply:t('当前正在为' + name(prior.venue) + '点菜。换店请先返回菜单。','Return to the menu to switch restaurants.')})
      return displayThread()
    }
    const change = /换家店|换一家|change venue/i.test(q)
    const follow = prior && !command && !/上次|历史|吃过|history|last|食材|附近|nearby|推荐|找餐厅/i.test(q)
    const id = command || (follow && prior.id)
    const a = venue && selected?.store !== venue.id ? null : selected
    state.task = null
    let entry
    if (id === 'scan') {
      const place = venue || prior?.venue || last?.place
      state.task = prior
      entry = {reply:t('选择菜单照片，可以一次选多页。','Choose one or more menu photos.'),
        actions:[[t('选择照片','Choose photos'), () => scan(place)]]}
    } else if (id === 'L01' || id === 'X05') {
      entry = id === 'L01' ? {reply:t('查看已保存和进行中的餐桌。','Browse saved and active tables.'),
        links:[[t('我的餐桌','My tables'), id]]} :
        {reply:t('核对原文后，再给店员看。','Check the text before showing staff.'),
          links:[[t('查看翻译','Review translation'), id, {table:a?.id, raw:q.replace(/^(帮我)?(翻译|问店员|translate)[：:，, ]*/i,'')}]]}
    } else if (id) {
      const carry = follow || (prior && id !== 'S02' && prior.id !== 'S02' && id !== 'T01')
      const fromSearch = !prior && !venue && ['D01','C01','T02'].includes(id) ? last : null
      const request = mergeRequest(carry ? prior.request : fromSearch?.criteria, next)
      if (/过敏|忌口|不能吃|不吃|不要辣|不要放|不加|忌食|allerg|avoid|intoleran|no spice/i.test(q))
        request.restriction = [request.restriction,q].filter(Boolean).join(' · ')
      const adjust = !!request.restriction || id === 'T02' && /便宜|省一点|换一道|换一套|swap|try again|再加|多一|少一|加一|减一|过敏|忌口|不吃|不能吃|cheap|less expensive|more|another|one less|remove|allerg|avoid/i.test(q)
      const partial = !adjust && !venue && follow && !change && !next.explicitCount && !next.amount && !next.mild
      const matches = partial ? options.filter(v => [v.name,v.en,v.area].some(x => x && normalize(x).includes(query))) : []
      const place = venue || (fromSearch?.hits.length === 1 ? fromSearch.place : null) || (matches.length === 1 ? matches[0] : undefined)
      const reset = change || (partial && !place)
      const task = state.task = resolveTask(id, carry && prior, fromSearch ? null : selected, place, request, reset)
      const choices = matches.length ? matches : brands.length ? brands : fromSearch?.hits || options
      entry = state.planning ? {actions:[], reply:planContext(state.base,request)}
        : taskTurn(task, choices, partial && !matches.length)
      if ((rehearsal || state.planning) && task.venue && !['S02','C01'].includes(id)) {
        if (id === 'T02') {
          const meal = !request.restriction && !(request.amount && task.venue.currency !== 'SGD') && chatMeal(task, q, prior?.meal)
          if (meal) {
            if (state.planning) entry.reply = prior.meal
              ? t('调整后共 ' + meal.preview.length + ' 道菜','Updated selection · ' + meal.preview.length + ' dishes')
              : t('这桌可以这样点','Here’s a suggestion')
            task.meal = entry.meal = meal
            const before = prior?.meal?.summary
            const diff = before && !before.uncertain && !meal.summary.uncertain && prior.venue?.id === task.venue.id ?
              Math.round((before.total-meal.summary.total)*100)/100 : 0
            entry.note = meal.unchanged ? t('暂时没有合适的替换，保留上一套搭配。','No suitable replacement. Your previous choices are unchanged.') :
              diff > 0 ? t('比上一套省 ','Save ') + money(diff,task.venue.currency) :
              before && /便宜|cheap/i.test(q) && diff === 0 ? t('按这些条件暂时找不到更便宜的搭配。','No cheaper match for these preferences.') : ''
            entry.actions.unshift([t('预览搭配','Preview meal'),meal.show])
          } else if (request.restriction || request.mild || hasLimits(task.a)) {
            entry.note = t('有饮食限制，请先核对要求，再向店员确认。','Check your restrictions with staff before ordering.')
          } else if (state.planning) {
            entry.note = task.a && hasDiningDraft(task.a)
              ? t('有未保存的配置，请先核对，避免覆盖之前的选择。','Check your unsaved preferences first.')
              : t('暂时无法自动搭配，请核对人数、预算和已有设置。','Review the party size, budget and current settings.')
          }
          if (state.planning && !meal) entry.actions.push([t('核对要求','Review preferences'), manualPlan])
        } else {
          entry.actions.splice(1,0,[t('帮我点菜','Plan a meal'), () => submit(t('帮我点菜','Plan a meal'))])
        }
      }
      if (task.a && ['T01','C01'].includes(task.id) && (request.explicitCount || request.amount || request.mild)) {
        entry.reply += t('。保留原桌设置，修改前请先核对。',' · Your existing table is unchanged.')
        if (canManageTable(task.a)) entry.actions.splice(1, 0, [t('核对配菜要求','Review preferences'),
          () => go('T02', {table:task.a.id, request})])
      }
    } else {
      const refine = last && !venue && (next.amount || next.explicitCount || next.open || next.km || next.mild) &&
        !next.words.replace(/改成|改为|只看|再看|[，。！]/g, '').trim()
      const criteria = refine ? {...mergeRequest(last.criteria, next),
        open:last.criteria.open || next.open, km:next.km || last.criteria.km} : next
      entry = diningAnswer(q, a, venue, !!selected?.guestView, criteria)
      if (entry.match && (criteria.km || s.filter.km || s.filter.sort === 'distance')) entry.note = distanceNote()
      if (entry.chooseTable && activeTables().length)
        entry.actions = [[t('选一桌','Choose table'), toggleTables]]
    }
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
      }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 60 : 720)
      return
    }
    state.entries.push({q, ...entry})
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
    if (backdropPress && outside(e.target) && !thread().entries.length) assistant.close()
    backdropPress = false
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden && assistant.open) stop() })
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
    assistant.classList.remove('in-chat')
    threads = new Map()
    const tables = activeTables()
    assistant.classList.toggle('planning', !!plan)
    const recent = plan ? plan.a : recentTables()[0]
    const examples = [
      recent ? ['food', t('继续点菜', 'Resume order')] : ['food', t('开始点菜', 'Start an order')],
      ['people', t('一起点菜', 'Order together')],
      ['star', t('记一顿', 'Log a meal')],
    ]
    assistant.setAttribute('aria-label', t('AI 助手', 'AI assistant'))
    assistant.innerHTML = `
      <div class="ai-stage" tabindex="-1" autofocus>
        <button type="button" class="ai-close" aria-label="${t('关闭助手','Close assistant')}">${icon('close')}</button>
        <div class="ai-intro">
          <strong>${t('今天想吃点什么？','What are you in the mood for?')}</strong>
          <span>${t('说说人数、预算，或者拍下眼前的菜单。','Tell me your budget and party size, or scan a menu.')}</span>
        </div>
        <div class="ai-log" role="log" hidden></div>
        <div class="ai-examples">${examples.map(([glyph,label]) =>
          '<button type="button">' + icon(glyph) + '<span>' + label + '</span></button>').join('')}</div>
        <div class="ai-tables" id="ai-tables" hidden></div>
        <button type="button" class="ai-context" id="dn-target" aria-expanded="false" aria-controls="ai-tables" ${tables.length ? '' : 'hidden'}>
          ${icon('food')}<span class="ai-table-name">${esc(recent ? tableLabel(recent) : t('不限餐桌','Any table'))}</span>⌄
        </button>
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
    if (plan) {
      const {venue,a} = plan
      const base = a || tableDraft(venue.id)
      const state = thread()
      state.planning = true
      state.task = {id:'T02', venue, a, request:{}}
      state.base = base
      target.hidden = true
      find('.ai-photo').hidden = true
      find('.ai-examples').hidden = true
      find('.ai-intro').outerHTML = `
        <button class="plan-manual" type="button">${t('手动配置','Edit manually')}</button>
        <div class="plan-venue">${pic(venue.img)}<div><b>${esc(name(venue))}</b><small>${esc(planContext(base,{}))}</small></div></div>
        <section class="plan-voice">
          <div class="voice-seat"></div>
          <h2 class="voice-title"></h2>
          <p>${t('试着说「三个人，人均 30，来点招牌菜」','Try “Three people, $30 each, local favourites”')}</p>
          <button class="plan-now" type="button">${t('按当前条件搭配','Use current preferences')}</button>
        </section>`
      find('.plan-manual').onclick = manualPlan
      find('.plan-now').onclick = () => submit(find('.plan-now').textContent)
    }
    viewport = window.visualViewport
    find('.ai-close').onclick = () => assistant.close()
    find('.ai-photo').onclick = () => scan(thread().task?.venue)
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
    target.onclick = toggleTables
    mic.onclick = () => token ? stop() : start()
    input.onfocus = () => { stop(); showHint(); if (!find('.ai-tables').hidden) toggleTables() }
    input.oninput = refresh
    refresh()
    document.body.classList.add('assistant-active')
    assistant.showModal()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    fit()
  }
})()
