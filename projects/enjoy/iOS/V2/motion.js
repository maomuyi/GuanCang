// State changes share one timing scale. Navigation is directional; repeated
// edits keep the actual controls, scroll containers and images mounted.
const motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const timing = { tap: 96, change: 160, travel: 230, ease: 'cubic-bezier(.2,.72,.22,1)' }
  for (const [k, v] of Object.entries(timing))
    document.documentElement.style.setProperty('--motion-' + k, typeof v === 'number' ? v + 'ms' : v)
  const active = new WeakMap()
  function play(el, frames, duration = timing.change) {
    if (!el || !el.isConnected || reduce.matches || document.hidden) return
    const old = active.get(el)
    if (old?.playState === 'running') {
      const css = getComputedStyle(el)
      for (const k of ['translate', 'scale', 'opacity']) if (k in frames[0]) frames[0][k] = css[k]
      old.cancel()
    }
    const a = el.animate(frames, { duration, easing: timing.ease })
    active.set(el, a)
    return a
  }
  function settle() {
    document.getAnimations().forEach((a) => {
      if (a instanceof CSSAnimation || a instanceof CSSTransition || active.get(a.effect?.target) === a)
        a.cancel()
    })
  }
  reduce.addEventListener('change', settle)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) settle()
  })
  const visible = (r) =>
    r.width > 0 &&
    r.height > 0 &&
    r.top < innerHeight &&
    r.bottom > 0 &&
    r.left < innerWidth &&
    r.right > 0
  function reveal(el, dy = 4) {
    return play(el, [
      { opacity: 0.45, translate: '0 ' + dy + 'px' },
      { opacity: 1, translate: '0 0' },
    ])
  }
  // Limit motion to live values. A numeral in a restaurant, date, address,
  // historic receipt or dish name is not a change to the same measurement.
  const reports = '.jgrid strong,.visit-overview b,.disk-usage strong,.storage-line>span,.energy-value strong,.macro-row strong,.coverage-ring strong'
  const totals = '[data-value],.d-hero,.d-total strong,.scan-qty b,.d-row>strong,.line-price,.d-price strong,' +
    '.cart-amount small,.cart-amount>b,.set-amount strong,.over-budget,.bill-share strong,.bill-budget strong,' +
    '.split-sheet output strong,.host-quote>div>span,.estimate-row>b,.paired-price b,.added-price b,' +
    '.time-part,[data-qty]+strong,.fx-ref,.m-fx,.ai-cost b,.charge-options output,.overview-cost>span,' +
    'section[data-section] output,.visit-index>span,.set-qty,.capture-meta small,.cart-copy small,.split-sheet output span,' +
    '.table-budget>span,.quote-budget,.tasting-caution,.review-count,#feedback-count'
  const reactions = '.feed-actions .reaction-count,.post-thread h2,.meal-count,.direct-count,.taste-quiz>summary,.cam-album b'
  const results = '[data-result-count],.browse-title h1 small,#result-places h2,.visit-match-count,.filter-apply button,.list-heading .poster-meta button'
  let remote = false
  function incoming(update) {
    const prior = remote
    remote = true
    try { return update() } finally { remote = prior }
  }
  function kind(el) {
    const explicit = el.dataset.figureMode
    if (explicit) return remote && explicit === 'slide' ? 'odometer' : explicit
    if (el.matches(reactions)) return 'pop'
    if (el.matches(reports + ',' + results)) return 'count'
    if (el.matches('.dish-heading strong')) return 'blur'
    if (el.matches('.rate-settings b,#scan-rate,.scan-price-fx,.party-selection strong,.party-person summary>span:first-child')) return 'odometer'
    if (el.matches(totals)) return remote ? 'odometer' : 'slide'
  }
  // A whole section may be rebuilt (recap calendar, estimate, cart sheet).
  // Match only explicitly related values, never the row at the same index.
  const snapshots = new WeakMap()
  const read = el => el instanceof HTMLInputElement ? el.value : el.textContent
  const snapshot = node => new Map(Array.from(node.querySelectorAll('[data-figure-key]'),
    el => [el.dataset.figureKey,read(el)]))
  const entrySelector = reports + ',[data-figure-enter]'
  const insertion = '[data-figure-mode],.scan-qty>b,.cart-icon>[data-value],.cart-total strong,.d-total strong'
  const waiting = new Set()
  const onScreen = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected || !waiting.has(target)) continue
      unwatch(target)
      if (!target.querySelector('enjoy-figure')) figures.change(target,'',kind(target)||'count')
    }
  })
  function unwatch(el) {
    if (waiting.delete(el)) onScreen.unobserve(el)
  }
  function clearPending() {
    onScreen.disconnect()
    waiting.clear()
  }
  reduce.addEventListener('change',clearPending)
  function enter(el) {
    if (reduce.matches || document.hidden || !el.isConnected || el.querySelector('enjoy-figure')) return
    if (visible(el.getBoundingClientRect()) && (el.closest('summary') || !el.closest('details:not([open])'))) {
      figures.change(el,'',kind(el)||'count')
    } else {
      // Hidden totals count once when first revealed, including disclosure sheets.
      waiting.add(el)
      onScreen.observe(el)
    }
  }
  function collect(root, selector, run) {
    if (root.matches(selector)) run(root)
    if (root.childElementCount) for (const child of root.querySelectorAll(selector)) run(child)
  }
  function updateNumbers(node, before, changes) {
    for (const el of waiting) if (!el.isConnected) unwatch(el)
    const added = el => {
      if (changes.numbers.has(el)) return
      const mode = kind(el)
      if (!mode) return
      if (el.matches(entrySelector)) enter(el)
      else if (el.matches(insertion) && mode !== 'count' && !el.matches('.meal-return small')) changes.numbers.set(el,['',mode])
    }
    for (const el of changes.appear) {
      if (el.isConnected) collect(el,insertion+','+entrySelector,child => {
        if (!before.has(child.dataset.figureKey)) added(child)
      })
    }
    if (before.size) for (const el of node.querySelectorAll('[data-figure-key]')) {
      const key = el.dataset.figureKey, mode = kind(el)
      if (!mode || !before.has(key)) continue
      const value = before.get(key)
      if (read(el)===value) changes.numbers.delete(el)
      else if (changes.numbers.get(el)?.[0]!==value) changes.numbers.set(el,[value,mode])
    }
    for (const [el,args] of changes.numbers) {
      if (!el.isConnected) continue
      if (waiting.has(el) && !visible(el.getBoundingClientRect())) continue
      unwatch(el)
      figures.change(el,...args)
    }
  }
  function tick(el, sign = 1) {
    if (!el || reduce.matches) return
    play(
      el,
      [
        { opacity: 0.62, translate: '0 ' + sign * 3 + 'px' },
        { opacity: 1, translate: '0 0' },
      ],
      timing.tap,
    )
  }
  function pulse(el) {
    play(el, [{ scale: '.91' }, { scale: '1.035', offset: 0.62 }, { scale: '1' }], timing.change)
  }
  // Move the selected symbol along the actual axis of the bottom bar or
  // folded side rail. The button itself stays under the finger.
  function selectTab(button, previous) {
    const icon = button.querySelector('.ic')
    if (!icon || !previous || previous === button) return
    const axis = document.documentElement.dataset.edge
    const forward = previous.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING
    const start = forward ? -5 : 5
    play(icon, [
      { translate:axis==='left'||axis==='right'?'0 '+start+'px':start+'px 0', scale:'.92' },
      { translate:'0 0', scale:'1.07', offset:.64 },
      { translate:'0 0', scale:'1' },
    ], timing.travel)
  }
  const identity = (n) =>
    n.nodeType === 1
      ? n.dataset.motionKey ||
        n.id ||
        [
          'm-dock',
          'd-bar',
          'topbar',
          'cam-strip',
          'cam-finder',
          'scan-paper',
          'm-side',
          'm-cols',
          'mapbox',
          'map-plane',
        ].find((k) => n.classList.contains(k)) ||
        ''
      : ''
  const compatible = (a, b) =>
    a?.nodeName === b.nodeName && a.namespaceURI === b.namespaceURI && identity(a) === identity(b)
  function attrs(a, b) {
    const keepOpen =
      a.tagName === 'DETAILS' && a.open && !b.hasAttribute('open') && !b.hasAttribute('ontoggle')
    for (const key of a.getAttributeNames())
      if (!b.hasAttribute(key) && !(keepOpen && key === 'open')) a.removeAttribute(key)
    for (const key of b.getAttributeNames())
      if (a.getAttribute(key) !== b.getAttribute(key)) a.setAttribute(key, b.getAttribute(key))
  }
  // All event handlers in this prototype are delegated or inline. Refresh their
  // attributes too: journal callback indices and table row indices can change.
  function patch(a, b, changes) {
    if (a.nodeType !== 1) {
      if (a.nodeValue !== b.nodeValue) {
        const parent = a.parentElement
        if (parent && !reduce.matches && /\d/.test(a.nodeValue + b.nodeValue)) {
          const mode = kind(parent)
          if (mode) changes.numbers.set(parent, [a.nodeValue, mode, null, a])
        }
        a.nodeValue = b.nodeValue
      }
      return
    }
    const form = a.matches('input,textarea,select')
    const dirty = form && a === document.activeElement
    const labelChanged =
      a.tagName === 'BUTTON' && a.childElementCount === 0 && a.textContent !== b.textContent
    const changedChoice =
      a.matches('button') &&
      (a.className !== b.className ||
        a.getAttribute('aria-selected') !== b.getAttribute('aria-selected') ||
        a.getAttribute('aria-pressed') !== b.getAttribute('aria-pressed'))
    const image = a.tagName === 'IMG' && a.getAttribute('src') !== b.getAttribute('src')
    const check = a.tagName === 'INPUT' && a.checked !== b.checked
    const valueChanged = form && a.getAttribute('value') !== b.getAttribute('value')
    const changedMetric = a.dataset.figureKey !== b.dataset.figureKey
    if (valueChanged && !dirty && a.value !== b.value && a.matches('.place-count,.party-count input,.plan-guests input,input[type=number][data-figure-mode]'))
      changes.numbers.set(a, [a.value, kind(a)||'slide'])
    attrs(a, b)
    if (!dirty || a.tagName !== 'TEXTAREA') children(a, b, changes)
    if (changedMetric) changes.numbers.delete(a)
    if (form) {
      if (a.tagName === 'INPUT' && /^(checkbox|radio)$/.test(a.type)) a.checked = b.checked
      else if (a.tagName === 'SELECT') {
        const option = a.querySelector('option[selected]')
        if (option) a.selectedIndex = option.index
      } else if (!dirty && valueChanged && a.type !== 'file') a.value = a.getAttribute('value') || ''
    }
    if (labelChanged && !changes.numbers.has(a)) changes.labels.add(a)
    if (check || changedChoice) changes.choices.add(a)
    if (image) changes.appear.add(a)
  }
  function children(parent, source, changes) {
    if (!parent.firstChild && !source.firstChild) return
    const keyed = new Map()
    for (const child of parent.children) {
      const k = identity(child)
      if (k) keyed.set(k, child)
    }
    let cursor = parent.firstChild
    for (const next of Array.from(source.childNodes)) {
      // A temporary input overlay lives next to its field, outside the template.
      if (cursor?.nodeName === 'ENJOY-FIGURE' && cursor.hasAttribute('data-field')) cursor = cursor.nextSibling
      let interrupted
      if (cursor?.nodeName === 'ENJOY-FIGURE') {
        if (next.nodeType === 3 && cursor.textContent === next.data) {
          cursor = cursor.nextSibling
          continue
        }
        interrupted = figures.unwrap(cursor)
        cursor = interrupted?.text || cursor
      }
      let old = keyed.get(identity(next)) || cursor
      if (!compatible(old, next)) {
        // Keep a neighbouring sibling mounted when a conditional label disappears.
        if (compatible(cursor?.nextSibling, next) && !identity(cursor)) {
          const gone = cursor
          cursor = old = cursor.nextSibling
          gone.remove()
        } else {
          parent.insertBefore(next, cursor)
          if (next.nodeType === 1) changes.appear.add(next)
          if (next.nodeType === 3 && /\d/.test(next.data) && parent.matches(insertion+',.reaction-count,.meal-count'))
            changes.numbers.set(parent, ['', kind(parent), null, next])
          continue
        }
      }
      if (old !== cursor) parent.insertBefore(old, cursor)
      patch(old, next, changes)
      if (interrupted && changes.numbers.has(parent)) changes.numbers.get(parent)[2]=interrupted
      cursor = old.nextSibling
    }
    while (cursor) {
      const next = cursor.nextSibling
      cursor.remove()
      cursor = next
    }
  }
  const tracked =
    '[data-motion-key]:not([data-add]),.seg .on,.m-tabs [aria-selected=true],#tabs .selected,.scan-cats .chosen,.d-bar,.m-dock,.cam-strip,.d-controls,.d-hero'
  function positions(node) {
    const map = new Map()
    if (reduce.matches) return map
    for (const el of node.querySelectorAll(tracked)) {
      // After sorting, the selected map pin must open the new first card immediately.
      // Translating entire rows across each other leaves the old restaurant under the finger.
      if (el.matches('.nearby-feed > .venue')) continue
      const r = el.getBoundingClientRect()
      if (visible(r)) map.set(el, r)
    }
    return map
  }
  function sync(node, html, { track = true, after } = {}) {
    const previousTab = node.id==='tabs' && node.querySelector('.selected')
    const template = document.createElement('template')
    template.innerHTML = html
    const before = track ? positions(node) : new Map()
    const values = reduce.matches ? null : snapshot(node)
    const changes = { numbers: new Map(), choices: new Set(), appear: new Set(), labels: new Set() }
    children(node, template.content, changes)
    after?.()
    if (reduce.matches) return
    const moves = []
    for (const el of before.keys()) {
      const a = active.get(el)
      if (a?.playState === 'running' && a.effect.getKeyframes().some((k) => 'translate' in k)) a.cancel()
    }
    for (const [el, old] of before) {
      if (!el.isConnected) continue
      const r = el.getBoundingClientRect()
      if (!visible(r)) continue
      const dx = old.left - r.left,
        dy = old.top - r.top
      if (Math.abs(dx) + Math.abs(dy) > 1 && Math.abs(dy) < innerHeight * 0.7) moves.push([el, dx, dy])
    }
    const entering = [...changes.appear]
      .filter(
        (el) =>
          el.isConnected &&
          el.matches(
            '.card,.d-block,.d-note,.m-warning,.scan-alert,.cam-strip,article,section,img,[data-motion-key],.jbox',
          ) &&
          visible(el.getBoundingClientRect()),
      )
      .slice(0, 6)
    const offsets = new Map(moves.map(([el, x, y]) => [el, [x, y]]))
    for (const [el, x, y] of moves) {
      let parent = el.parentElement
      while (parent && !offsets.has(parent)) parent = parent.parentElement
      const [px, py] = offsets.get(parent) || [0, 0],
        dx = x - px,
        dy = y - py
      if (Math.abs(dx) + Math.abs(dy) < 1) continue
      // The measured rectangle already includes the interrupted translation.
      active.get(el)?.cancel()
      play(el, [{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }])
    }
    for (const el of entering) {
      if (!el.matches('[data-figure-mode]') && !el.closest('.cart-quantity,.scan-qty')) reveal(el)
    }
    updateNumbers(node,values,changes)
    for (const el of changes.labels) if (!el.querySelector('enjoy-figure')) tick(el)
    for (const el of changes.choices) {
      if (node.id==='tabs' && el.matches('.selected')) selectTab(el,previousTab)
      else if (el.matches('.feed-like,.feed-save,.salon-save,.meal-heart,.preview-lock,.staff-check,[data-favorite]')) continue
      else if (el.matches('.seg .on,.m-tabs [aria-selected=true],.feed-switch [aria-pressed=true]'))
        play(el,[{scale:'.967'},{scale:'1'}],timing.change)
      else if (el.matches('input,.on,.chosen,.saved,[aria-pressed=true],[aria-selected=true],.selected') &&
          !el.querySelector('enjoy-figure'))
        pulse(el.querySelector('.ic') || el)
    }
  }
  let previous, lastLanguage,
    phase = '',
    revision = 0
  function edgeState() {
    window.webkit?.messageHandlers?.edgeState?.postMessage({
      language: s.lang,
      light: document.documentElement.dataset.bars==='dark',
      enabled: picker.open || optionsDialog.open || assistant.open || historyV2.length > 1 ||
        !!current().p.findVisits || !!current().p.searchOpen,
      presenting: ['T05','G01'].includes(current().id) || (current().id==='X05' && !!current().p.phrase),
      revision,
    })
  }
  function edgeProgress(value,progress){
    if(value!==revision)return
    if(progress<0)transitions.endEdge()
    else transitions.setEdge(progress)
  }
  function edgeBack(value) {
    if(value!==revision)return
    transitions.endEdge(false)
    back()
  }
  const layers = new MutationObserver(() => {
    revision++
    edgeState()
  })
  for (const layer of document.querySelectorAll('dialog')) layers.observe(layer, { attributeFilter: ['open'] })
  function draw(node, html, bar, nav, y) {
    const entry = current(),
      nextPhase = entry.p.processing ? 'reading' : entry.p.problem ? 'error' : ''
    const route = previous !== entry
    const fresh = route && !visited.has(entry)
    visited.add(entry)
    const stage = phase !== nextPhase
    const first = !previous
    if (route || stage || lastLanguage !== s.lang) {
      lastLanguage = s.lang
      revision++
      edgeState()
    }
    if (route && previous && !reduce.matches) snapshots.set(previous,snapshot(node))
    previous = entry
    phase = nextPhase
    const restore = () => {
      if (Math.abs(scrollY - y) > 0.5) scrollTo(0, y)
    }
    // Apply the bar before focus and scroll restoration. Its old marker is
    // hidden in both appearances; the live selected icon carries feedback.
    if(bar.dataset.page!==entry.id || bar.dataset.lang!==s.lang){
      sync(bar,nav,{track:false})
      bar.dataset.page=entry.id
      bar.dataset.lang=s.lang
    }
    if (route || stage) {
      figures.settle()
      node.innerHTML = html
      restore()
      clearPending()
      if (!reduce.matches && !nextPhase) {
        const values = snapshots.get(entry)
        if (!fresh && values?.size) updateNumbers(node,values,{appear:[],numbers:new Map()})
        else if (fresh && !y) for (const el of node.querySelectorAll(entrySelector)) enter(el)
      }
      // A route change removes the previous VoiceOver cursor, including the scan status.
      // Leave in-place updates and restored scroll positions alone.
      if (!first && !y && !nextPhase && !picker.open) {
        const heading = node.querySelector('.scan-summary h1') ||
          node.querySelector('.topbar [role="heading"], .cam-screen header [role="heading"]')
        if (heading) {
          heading.tabIndex = -1
          heading.focus({ preventScroll: true })
        }
      }
      if(stage && !route && !first)reveal(node,5)
    } else sync(node, html, { after: restore })
  }
  const visited = new WeakSet()
  // Direct DOM updates (recognition errors and album selection)
  // bypass the page renderer. Observe only those small, visible feedback targets.
  const feedback = new MutationObserver((records) => {
    if (reduce.matches) return
    const seen = new Set()
    for (const record of records) {
      const el = record.target.nodeType === 1 ? record.target : record.target.parentElement
      const target = el?.closest('#m-error,[role=alert],.cam-album button,.m-original-focus')
      if (!target?.isConnected || seen.has(target) || target.matches('[data-figure-mode]') ||
          el.closest('enjoy-figure') || target.querySelector('enjoy-figure') ||
          Array.from(record.removedNodes).some(n=>n.nodeName==='ENJOY-FIGURE')) continue
      seen.add(target)
      if (target.matches('.cam-album button')) pulse(target.querySelector('b') || target)
      else if (target.textContent) tick(target)
    }
  })
  for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('toggle',()=>{
    if (dialog.open) {
      for (const el of dialog.querySelectorAll(entrySelector)) enter(el)
    } else {
      for (const el of waiting) if (dialog.contains(el) || !el.isConnected) unwatch(el)
    }
  })
  for (const id of ['app', 'picker', 'options'])
    feedback.observe(document.getElementById(id), { subtree: true, childList: true, characterData: true })
  return { draw, sync, play, tick, pulse, reveal, reduce, timing, edgeBack, edgeProgress, edgeState, incoming }
})()
