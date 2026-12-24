// The real text (including the final price) is always present exactly once.
// A short-lived, aria-hidden layer paints the transition using generated glyphs.
// This file is also inlined into the standalone guest menu.
const figures = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const active = new Map()
  const ease = 'cubic-bezier(.2,.74,.19,1)'
  const style = document.createElement('style')
  style.textContent = `
    enjoy-figure, enjoy-digits, enjoy-ink {
      display:inline-block; position:relative; pointer-events:none; white-space:pre;
      font-variant-numeric:tabular-nums; text-indent:0
    }
    enjoy-figure:not([data-field]) { display:inline; white-space:inherit }
    enjoy-digits { -webkit-text-fill-color:transparent; text-shadow:none }
    /* Only generated glyphs paint. Empty positioned boxes otherwise add
       line breaks when copying inline amounts or a staff instruction. */
    enjoy-ink { visibility:hidden; -webkit-text-fill-color:currentColor; vertical-align:top }
    enjoy-ink[data-ink]::before { visibility:visible; content:attr(data-ink) }
    enjoy-ink[aria-hidden] {
      position:absolute; inset:0; display:block; text-align:center;
      user-select:none; -webkit-user-select:none
    }
    enjoy-ink[data-cell] { height:100%; overflow:hidden; width:1ch }
    enjoy-ink[data-face] { position:absolute; inset:0; text-align:center }
    enjoy-ink[data-pair] > enjoy-ink {
      position:absolute; top:0; left:50%; translate:-50% 0; width:max-content
    }
    enjoy-figure[data-field] { position:absolute; display:grid; place-items:center }
    input:has(+ enjoy-figure[data-field]) { -webkit-text-fill-color:transparent }
  `
  document.head.append(style)
  const token = /\d+(?:,\d{3})*(?:\.\d+)?/g
  const unit = /\b(?:SGD|CNY|USD|EUR|JPY|THB|MYR|HKD|GBP|KRW|km|m|KB|MB|GB|B)\b/g
  const pattern = str => str.replace(token,'#')
    .replace(/\b(guest|serving|plate|piece|person|portion|meal|place|restaurant)s\b/gi,'$1')
    .replace(/\bpeople\b/gi,'person').replace(/\bdishes\b/gi,'dish')
  const value = str => Number(str.replaceAll(',', ''))
  const blocked = () => reduce.matches || document.hidden || !Element.prototype.animate
  const element = name => document.createElement('enjoy-' + name)
  function ink(parent, text) {
    const node = element('ink')
    if (text != null) node.dataset.ink = text
    parent.append(node)
    return node
  }
  function stop(el) {
    const job = active.get(el)
    if (!job) return
    active.delete(el)
    cancelAnimationFrame(job.frame)
    for (const a of job.effects) a.cancel()
    if (job.text) job.shell.replaceWith(job.text)
    else job.shell.remove()
  }
  function settle() { for (const el of active.keys()) stop(el) }
  reduce.addEventListener('change', settle)
  document.addEventListener('visibilitychange', settle)
  document.addEventListener('focusin', e => {
    if (e.target instanceof HTMLInputElement) stop(e.target)
  })

  // A copied menu, photo or staff ticket must never capture half a transition.
  function copy(el) {
    const node = el.cloneNode(true)
    for (const shell of node.querySelectorAll('enjoy-figure')) shell.replaceWith(shell.textContent)
    return node
  }
  function resetFields() {
    for (const job of active.values()) if (job.field) stop(job.el)
  }
  window.addEventListener('resize',resetFields)
  window.addEventListener('enjoy-layout',resetFields)
  window.addEventListener('pagehide',settle)

  // Match each changed value independently. Keep the other text (price
  // labels, separators and units) in normal flow, even on narrow screens.
  function parts(before, after, mode) {
    if (mode === 'flip') {
      if (!/^\d+:\d{2}$/.test(before) || before.length !== after.length || after === '00:00') return []
      return [{from:before,to:after,start:0,mode}]
    }
    const prev = [...before.matchAll(token)], next = [...after.matchAll(token)]
    if (!next.length) {
      if (!prev.length || !after.trim() || after.length>22 || mode==='pop') return []
      // Never leave an old quote visible behind an error or unknown price.
      return [{from:'',to:after,start:0,mode:'blur'}]
    }
    if (before && !prev.length && mode!=='count' && mode!=='pop' && before.length<=22 && after.length<=26)
      return [{from:before,to:after,start:0,mode:'blur'}]
    const sameFormat = pattern(before) === pattern(after)
    if (!sameFormat && prev.length && mode !== 'pop') {
      // A change of quote currency must not look like a gain or loss.
      // Keep the attribution and source date outside the transition.
      if (String(before.match(unit)) !== String(after.match(unit))) {
        const quote = str => str.split(' · ')[0]
        const from = quote(before), to = quote(after)
        if (from !== to && Math.max(from.length,to.length)<=26)
          return [{from,to,start:0,mode:'blur'}]
      }
      // Switch only the amount and its unit when surrounding text is fixed.
      // Long notices and dated rate sources should stay readable.
      if (next.length === 1 && after.length <= 26 && before.length <= 26)
        return [{from:before,to:after,start:0,mode:'blur'}]
      if (next.length !== prev.length) return []
    }
    const runs = []
    for (let i=0; i<next.length; i++) {
      const start = next[i].index, to = next[i][0]
      const from = prev[i]?.[0] || (mode==='count' ? '0' : '')
      if (to === from || (!from && +to===0) || (!before && /\/\s*$/.test(after.slice(0,start)))) continue
      // Date suffixes are metadata, never counters.
      if (/\d{4}-\d\d-\d\d/.test(after.slice(Math.max(0,start-8),start+10))) continue
      const effect = mode==='odometer' && from.includes('.')!==to.includes('.') ? 'blur' : mode
      runs.push({from,to,start,mode:effect})
    }
    return runs
  }

  function count(job, runs) {
    const counters = runs.map(({layer,from,to,start}) => {
      const places = to.split('.')[1]?.length || 0
      const format = new Intl.NumberFormat('en-US',{useGrouping:to.includes(','),
        minimumFractionDigits:places, maximumFractionDigits:places})
      const a = value(job.resume?.get(start) || from), b = value(to)
      return {layer, a, b, start, format}
    })
    const begin = performance.now(), duration = job.interrupted ? 300 : 860
    const step = now => {
      if (active.get(job.el)!==job) return
      if (!job.shell.isConnected) return stop(job.el)
      const t = Math.min(1, Math.max(0, (now-begin)/duration))
      let changing = false
      for (const {layer,a,b,start,format} of counters) {
        const current = format.format(b+(a-b)*(1-t)**3)
        job.current.set(start,current)
        if (layer.dataset.ink !== current) layer.dataset.ink = current
        if (value(current) !== b) changing = true
      }
      if (changing && t < 1) job.frame = requestAnimationFrame(step)
      else stop(job.el)
    }
    step(begin)
  }
  function roll(layer, from, to, animate) {
    const up = value(to) > value(from)
    // Match places from the decimal point, not from the left edge.
    const decimals = str => str.split('.')[1]?.length || 0
    const offset = from.length - to.length + decimals(to) - decimals(from)
    let delay = 0
    for (let i = to.length-1; i >= 0; i--) {
      const end = to[i], first = from[i+offset]
      if (!/\d/.test(end) || first === end) {
        layer.prepend(ink(layer, end))
        continue
      }
      const cell = ink(layer)
      layer.prepend(cell)
      cell.dataset.cell = ''
      const strip = ink(cell)
      const begin = /\d/.test(first) ? Number(first) : 0
      const n = ((Number(end)-begin)*(up?1:-1)+10)%10
      for (let j=0; j<=n; j++) {
        const glyph = ink(strip, String((begin+(up?j:-j)+10)%10))
        glyph.style.display = 'block'
        if (!up) strip.prepend(glyph)
      }
      const start = up ? 0 : -100*n/(n+1), finish = up ? -100*n/(n+1) : 0
      animate(strip, [
        {transform:'translateY('+start+'%)'},
        {transform:'translateY(calc('+finish+'% '+(up?'-':'+')+' .09em))',offset:.74},
        {transform:'translateY('+finish+'%)'}
      ], 530, delay, 'cubic-bezier(.32,.05,.24,1)')
      delay = Math.min(delay+34,136)
    }
  }
  function flip(layer, from, to, animate) {
    for (let i=0; i<to.length; i++) {
      if (from[i] === to[i]) { ink(layer, to[i]); continue }
      const cell = ink(layer)
      cell.dataset.cell = ''
      const face = (text, top) => {
        const half = ink(cell,text)
        half.dataset.face = ''
        half.style.clipPath = top ? 'inset(0 0 50% 0)' : 'inset(50% 0 0 0)'
        return half
      }
      const top = face(to[i],true)
      const bottom = face(from[i],false)
      const front = face(from[i],true), back = face(to[i],false)
      const turn = (degrees, shade) => ({
        transform:'perspective(300px) rotateX('+degrees+'deg)',filter:'brightness('+shade+')'
      })
      // Reveal only the part uncovered by the moving leaf, even on a
      // transparent timer over the voice artwork.
      animate(top,[{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 50% 0)'}],280,0,'ease-in')
      animate(front,[turn(0,1),turn(-90,.55)],280,0,'ease-in')
      animate(bottom,[{clipPath:'inset(50% 0 0 0)'},{clipPath:'inset(100% 0 0 0)'}],280,280,'ease-out')
      animate(back,[turn(90,.55),turn(0,1)],280,280,'ease-out')
    }
  }
  function paint(job, {slot, layer, from, to, mode}) {
    const animate = (node, frames, duration, delay=0, easing=ease) => {
      const a = node.animate(frames,{duration, delay, easing, fill:'both'})
      job.effects.push(a)
    }
    if (mode === 'flip') flip(layer,from,to,animate)
    else if (mode === 'odometer' && from) roll(layer,from,to,animate)
    else if (mode === 'pop') {
      layer.dataset.ink = to
      animate(layer,[{scale:'.94'},{scale:'1.21',offset:.35},{scale:'.99',offset:.78},{scale:'1'}],job.interrupted?185:345)
    } else if (!from) {
      layer.dataset.ink = to
      if (mode==='blur') animate(layer,[{opacity:.5,filter:'blur(2px)'},{opacity:1,filter:'blur(0)'}],168)
      else animate(layer,[{opacity:.25,transform:'translateY(38%)'},{opacity:1,transform:'none'}],195)
    } else {
      const blur = mode === 'blur'
      let delta = value(to) - value(from)
      // Crossing midnight or xx:55 must continue in the direction of the wheel.
      const cycle = job.el.dataset.wheel === 'hour' ? 24 : job.el.dataset.wheel === 'minute' ? 60 : 0
      if (cycle && Math.abs(delta)>cycle/2) delta = -delta
      const direction = delta > 0 ? 1 : -1
      const distance = blur ? 0 : direction*(job.interrupted ? 49 : 70)
      const old = ink(layer,from), next = ink(layer,to)
      // An empty grid or flex overlay inserts a newline in WebKit's innerText.
      // Keep the animated number inline with its dish name when copied.
      layer.dataset.pair = ''
      if (!blur) layer.style.clipPath = 'inset(0 -0.24em)'
      const clear = {transform:'translateY(0)', opacity:1, filter:'blur(0px)'}
      const faded = y => ({transform:'translateY('+y+'%)', opacity:0, filter:blur?'blur(4px)':job.interrupted?'none':'blur(min(1.5px,.08em))'})
      const duration = job.interrupted ? 168 : 310
      animate(old,[clear,faded(-distance)],blur ? 228 : duration,0,blur?'ease-in':'cubic-bezier(.22,.72,.2,1)')
      animate(next,[faded(distance),clear],blur ? 228 : duration,blur ? 94 : 0)
      if (!job.field && from.length !== to.length) {
        const w = old.offsetWidth, end = next.offsetWidth
        if (w && end && w !== end) animate(slot,[{width:w+'px'},{width:end+'px'}],blur ? 322 : duration)
      }
    }
  }
  function change(el, previous, mode='slide', interrupted, source) {
    if (!el?.isConnected || blocked()) return
    const field = el instanceof HTMLInputElement
    const prior = active.get(el) || interrupted
    stop(el)
    const text = field ? null : source?.parentNode === el ? source :
      Array.from(el.childNodes).find(n => n.nodeType === 3 && /\d/.test(n.data)) ||
      (el.childNodes.length===1 && el.firstChild.nodeType===3 ? el.firstChild : null)
    const next = field ? el.value : text?.data
    if (!next || next === previous || (field && el === document.activeElement)) return
    // Refresh underlying data immediately, without animating the obscured
    // menu a second time while the cart or a price editor is on top.
    if (!el.closest('dialog') && document.querySelector('dialog:modal')) return
    const runs = parts(String(previous ?? ''),next,mode)
    if (!runs.length) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight ||
        rect.right <= 0 || rect.left >= innerWidth) return
    const shell = element('figure')
    shell.dataset.figure = runs[0].mode
    const job = {el,shell,text,field,effects:[],interrupted:!!prior,resume:prior?.current,current:new Map()}
    active.set(el,job)
    let at = 0
    for (const run of runs) {
      if (!field && run.start>at) shell.append(next.slice(at,run.start))
      const slot = run.slot = element('digits')
      if (!field) slot.textContent = run.to
      run.layer = ink(slot)
      run.layer.setAttribute('aria-hidden','true')
      shell.append(slot)
      at = run.start+run.to.length
    }
    if (field) {
      shell.dataset.field = ''
      shell.setAttribute('aria-hidden','true')
      const css = getComputedStyle(el)
      Object.assign(shell.style, {fontFamily:css.fontFamily,fontSize:css.fontSize,fontWeight:css.fontWeight,
        color:css.color, left:el.offsetLeft+'px', top:el.offsetTop+'px',
        width:el.offsetWidth+'px',height:el.offsetHeight+'px'})
      runs[0].slot.style.cssText = 'width:'+Math.max(String(previous).length,next.length)+'ch;height:1.2em;line-height:1.2'
      el.after(shell)
    } else {
      if (at<next.length) shell.append(next.slice(at))
      text.replaceWith(shell)
    }
    if (runs[0].mode==='count') return count(job,runs)
    for (const run of runs) paint(job,run)
    const done = () => { if (active.get(el)===job) stop(el) }
    Promise.all(job.effects.map(a=>a.finished)).then(done,done)
  }
  function write(el, next, mode='slide') {
    const field = el instanceof HTMLInputElement
    const before = field ? el.value : el.textContent
    if (before === String(next)) return
    const prior = active.get(el)
    stop(el)
    if (field) el.value = next
    else el.textContent = next
    change(el,before,mode,prior)
  }
  // Reconcile a transient figure like the plain text node it replaced.
  function unwrap(shell) {
    const el = shell.parentElement, job = active.get(el)
    stop(el)
    return job
  }
  return { change, write, stop, settle, unwrap, copy }
})()
