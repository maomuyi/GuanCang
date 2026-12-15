// State changes share one timing scale. Navigation is directional; repeated
// edits keep the actual controls, scroll containers and images mounted.
const motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const timing = { tap: 96, change: 160, travel: 230, ease: 'cubic-bezier(.2,.72,.22,1)' }
  for (const [k, v] of Object.entries(timing))
    document.documentElement.style.setProperty('--motion-' + k, typeof v === 'number' ? v + 'ms' : v)
  for (const sheet of document.querySelectorAll('#picker, #options')) {
    let exitTimer
    function clearExit() {
      clearTimeout(exitTimer)
      sheet.classList.remove('leaving')
      sheet.inert = false
    }
    sheet.addEventListener('beforetoggle', (event) => {
      clearExit()
      if (event.newState !== 'closed' || reduce.matches || document.hidden) return
      sheet.classList.add('leaving')
      sheet.inert = true
      exitTimer = setTimeout(clearExit, timing.change + 20)
    })
    reduce.addEventListener('change', clearExit)
  }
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
  const amount = (text) => Number(text.replaceAll(',', '').match(/-?\d+(?:\.\d+)?/)?.[0])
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
        if (parent && /\d/.test(b.nodeValue || '')) {
          const el = parent.closest(
            '[data-value],.d-hero,.d-total strong,.m-dock b,.m-dock small,.scan-qty b,.price,.d-row>strong,.cam-screen header strong,.jgrid strong',
          )
          if (el) changes.numbers.set(el, amount(b.nodeValue) < amount(a.nodeValue) ? -1 : 1)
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
    attrs(a, b)
    if (!dirty || a.tagName !== 'TEXTAREA') children(a, b, changes)
    if (form) {
      if (a.tagName === 'INPUT' && /^(checkbox|radio)$/.test(a.type)) a.checked = b.checked
      else if (a.tagName === 'SELECT') {
        const option = a.querySelector('option[selected]')
        if (option) a.selectedIndex = option.index
      } else if (!dirty && valueChanged && a.type !== 'file') a.value = a.getAttribute('value') || ''
    }
    if (labelChanged) changes.numbers.set(a, 1)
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
          continue
        }
      }
      if (old !== cursor) parent.insertBefore(old, cursor)
      patch(old, next, changes)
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
    const template = document.createElement('template')
    template.innerHTML = html
    const before = track ? positions(node) : new Map()
    const changes = { numbers: new Map(), choices: new Set(), appear: new Set() }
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
            '.card,.d-block,.d-note,.m-warning,.scan-alert,.cam-strip,article,section,img,[data-motion-key],.jbox,.scan-qty b',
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
    for (const el of entering) reveal(el)
    for (const [el, n] of changes.numbers) tick(el, n)
    for (const el of changes.choices)
      if (el.matches('input,.on,.chosen,.saved,[aria-pressed=true],[aria-selected=true],.selected'))
        pulse(el.querySelector('.ic') || el)
  }
  let previous, lastLanguage,
    depth = 0,
    phase = '',
    origin,
    revision = 0
  function edgeState() {
    window.webkit?.messageHandlers?.edgeState?.postMessage({
      language: s.lang,
      enabled: picker.open || optionsDialog.open || assistant.open || historyV2.length > 1,
      revision,
    })
  }
  function edgeBack(value) {
    if (value === revision) back()
  }
  const layers = new MutationObserver(() => {
    revision++
    edgeState()
  })
  for (const layer of document.querySelectorAll('dialog')) layers.observe(layer, { attributeFilter: ['open'] })
  document.addEventListener(
    'click',
    (e) => {
      const photo = e.target.closest('button')?.querySelector('img')
      origin = photo
        ? {
            src: photo.src,
            action: photo.closest('button').getAttribute('onclick'),
            index: [...document.querySelectorAll('#app img')].indexOf(photo),
          }
        : null
    },
    true,
  )
  function draw(node, html, bar, nav, y) {
    const entry = current(),
      nextPhase = entry.p.processing ? 'reading' : entry.p.problem ? 'error' : ''
    const route = previous !== entry
    const returning = historyV2.length < depth ? previous?.photo : null
    if (route && entry.id === 'D03' && origin) entry.photo = origin
    const direction = historyV2.length < depth ? -1 : 1
    const lateral = depth === 1 && historyV2.length === 1
    const stage = phase !== nextPhase
    const first = !previous
    if (route || stage || lastLanguage !== s.lang) {
      lastLanguage = s.lang
      revision++
      edgeState()
    }
    previous = entry
    depth = historyV2.length
    phase = nextPhase
    const restore = () => {
      if (Math.abs(scrollY - y) > 0.5) scrollTo(0, y)
    }
    if (route || stage) {
      node.innerHTML = html
      restore()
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
      if (!first && !reduce.matches) {
        const dx = lateral || stage ? 0 : direction * 16
        play(
          node,
          [
            { opacity: 0.88, translate: dx + 'px ' + (stage ? 5 : 0) + 'px' },
            { opacity: 1, translate: '0 0' },
          ],
          lateral ? timing.change : timing.travel,
        )
        if (returning) {
          const target = node.querySelectorAll('img')[returning.index]
          if (
            target?.src === returning.src &&
            target.closest('button')?.getAttribute('onclick') === returning.action &&
            visible(target.getBoundingClientRect())
          )
            play(target, [
              { scale: '1.06', opacity: 0.8 },
              { scale: '1', opacity: 1 },
            ])
        }
        if (origin && entry.id === 'D03') {
          const img = node.querySelector('.m-gallery img, .m-hero img')
          // Stay inside the horizontally scrolling gallery's clipping bounds.
          if (img?.src === origin.src)
            play(
              img,
              [
                { scale: '1.025', opacity: 0.85 },
                { scale: '1', opacity: 1 },
              ],
              timing.travel,
            )
        }
      }
      origin = null
    } else sync(node, html, { after: restore })
    const old = bar.querySelector('.selected')?.offsetLeft
    if (bar.dataset.page !== entry.id || bar.dataset.lang !== s.lang) {
      sync(bar, nav)
      bar.dataset.page = entry.id
      bar.dataset.lang = s.lang
      const selected = bar.querySelector('.selected')
      if (selected) {
        const marker = document.createElement('i')
        marker.className = 'tab-mark'
        selected.append(marker)
        if (old != null)
          play(marker, [{ translate: old - selected.offsetLeft + 'px 0' }, { translate: '0 0' }])
      }
    }
  }
  // Direct DOM updates (price typing, recognition errors and album selection)
  // bypass the page renderer. Observe only those small, visible feedback targets.
  const feedback = new MutationObserver((records) => {
    if (reduce.matches) return
    const seen = new Set()
    for (const record of records) {
      const el = record.target.nodeType === 1 ? record.target : record.target.parentElement
      const target = el?.closest('#m-cost,#m-error,[role=alert],.cam-album button,.m-original-focus')
      if (!target?.isConnected || seen.has(target)) continue
      seen.add(target)
      if (target.matches('.cam-album button')) pulse(target.querySelector('b') || target)
      else if (target.textContent) tick(target)
    }
  })
  for (const id of ['app', 'picker', 'options'])
    feedback.observe(document.getElementById(id), { subtree: true, childList: true, characterData: true })
  return { draw, sync, play, tick, pulse, reveal, reduce, timing, edgeBack }
})()
