// One vertical scroll surface handles both the three stops and the long list.
// The oversized last snap area lets WebKit keep the user's scrolling momentum.
const mapSheet = (() => {
  let track, page, stops, frame, lastTop, lastControls
  const tabs = document.getElementById('tabs')
  function view({ list, results, search, nearby, notices, resumeMeal }) {
    const places = list.length > 1 ? list.map(v =>
      `<button class="line" data-map-place="${esc(v.id)}" ${v.id === s.selected ? 'hidden' : ''}
        onclick="${esc(jump('D01', {store:v.id}))}">
        ${pic(v.img)}<span class="grow">${esc(name(v))}
        <small>★ ${v.rating} · ${esc(catName(v))} · ${v.distance} km</small></span>${icon('next')}
      </button>`).join('') : ''
    return `<div class="map-explore">
      <div class="map-base">${mapPanel(filtered())}</div>
      <div class="map-toolbar">${search}</div>
      <div class="sheet-track" data-motion-key="sheet-track">
        <div class="sheet-peek"></div><div class="sheet-half"></div>
        <section class="restaurant-sheet" aria-label="${t('附近餐厅', 'Nearby restaurants')}">
          <div class="sheet-heading">
            <button class="sheet-grip" onclick="mapSheet.toggle()" aria-label="${t('调整餐厅列表高度','Change list height')}"></button>
            ${nearby}
          </div>
          ${notices}
          <div class="${list.length ? 'map-deck' : 'no-venues'}" ${list.length ? 'onscroll="previewPin(this)"' : ''}>${results}</div>
          ${resumeMeal}
          ${places ? '<h2>' + t('更多附近餐厅','More nearby') + '</h2>' + places : ''}
        </section>
      </div>
    </div>`
  }

  function geometry() {
    if (!track?.isConnected) return {}
    const top = Math.round(track.getBoundingClientRect().top + Math.max(0, stops[2] - track.scrollTop))
    const header = document.querySelector('.map-toolbar')
    const actions = document.querySelector('.map-explore .map-actions:not([hidden])')
    const controlsBottom = Math.ceil((actions || header).getBoundingClientRect().bottom)
    return { sheetTop:top, controlsBottom }
  }
  function update() {
    if (!track?.isConnected || current() !== page) return
    const layer = track.parentElement
    const { sheetTop, controlsBottom } = geometry()
    const progress = Math.min(1, Math.max(0, (sheetTop - controlsBottom) / 48))
    layer.style.setProperty('--controls', progress)
    if (layer.querySelector('.map-unavailable')) {
      layer.style.setProperty('--fallback-center', (controlsBottom + sheetTop) / 2 + 'px')
      layer.classList.toggle('compact-fallback', sheetTop - controlsBottom < 160)
    }
    layer.style.setProperty('--expanded', Math.max(0, Math.min(1, (track.scrollTop - stops[1]) / (stops[2] - stops[1]))))
    layer.classList.toggle('sheet-over-controls', progress < .5)
    const y = track.scrollTop
    page.sheetStop = nearest(y)
    page.sheetScroll = Math.max(0, y - stops[2])
    const grip = track.querySelector('.sheet-grip')
    grip.setAttribute('aria-label', page.sheetStop === 2
      ? t('收起餐厅列表','Collapse restaurants')
      : t('展开餐厅列表','Expand restaurants'))
    if (sheetTop === lastTop && controlsBottom === lastControls) return
    lastTop = sheetTop
    lastControls = controlsBottom
    if (mapSession?.page === page) nativeMaps.postMessage({
      action:'sheet', session:mapSession.session, sheetTop, controlsBottom,
    })
  }
  function schedule() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(update)
  }
  function measure() {
    if (!track?.isConnected) return
    document.documentElement.style.setProperty('--explore-tabs', tabs.offsetHeight + 'px')
    const [peek, half, sheet] = track.children
    stops = [0, half.offsetTop - peek.offsetTop, sheet.offsetTop - peek.offsetTop]
    track.scrollTop = stops[page.sheetStop || 0] + (page.sheetScroll || 0)
    update()
  }
  // Dragging the grip always moves the sheet, even deep in the list.
  // A swipe anywhere else keeps WebKit's native scroll and momentum.
  function attachGrip(scroller) {
    const grip = scroller.querySelector('.sheet-grip')
    let drag, animation, dragged = false
    function release() {
      cancelAnimationFrame(animation)
      animation = null
      scroller.style.scrollSnapType = ''
    }
    function settle(level) {
      const from = scroller.scrollTop
      const distance = stops[level] - from
      const start = performance.now()
      function tick(time) {
        if (!scroller.isConnected) return
        const progress = motion.reduce.matches ? 1 : Math.max(0, Math.min(1, (time - start) / motion.timing.travel))
        scroller.scrollTop = from + distance * (1 - (1 - progress) ** 3)
        if (progress < 1) animation = requestAnimationFrame(tick)
        else release()
      }
      animation = requestAnimationFrame(tick)
    }
    grip.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return
      cancelAnimationFrame(animation)
      dragged = false
      grip.setPointerCapture(e.pointerId)
      drag = { id:e.pointerId, start:e.clientY, last:e.clientY, time:e.timeStamp,
        top:Math.min(stops[2], scroller.scrollTop), velocity:0 }
    }
    grip.onpointermove = e => {
      if (drag?.id !== e.pointerId) return
      const delta = drag.start - e.clientY
      if (!dragged && Math.abs(delta) < 5) return
      dragged = true
      scroller.style.scrollSnapType = 'none'
      scroller.scrollTop = Math.max(0, Math.min(stops[2], drag.top + delta))
      drag.velocity = (drag.last - e.clientY) / Math.max(1, e.timeStamp - drag.time)
      drag.last = e.clientY
      drag.time = e.timeStamp
    }
    grip.onpointerup = grip.onpointercancel = e => {
      if (drag?.id !== e.pointerId) return
      if (dragged) {
        const velocity = e.timeStamp - drag.time < 90 ? drag.velocity : 0
        const projected = scroller.scrollTop + Math.max(-220, Math.min(220, velocity * 150))
        // Inertia helps a short flick, but never skips a stop already reached.
        const origin = nearest(drag.top)
        const landed = nearest(scroller.scrollTop)
        const flick = Math.max(origin - 1, Math.min(origin + 1, nearest(projected)))
        settle(landed === origin ? flick : landed)
      } else release()
      drag = null
    }
    grip.addEventListener('click', e => {
      if (dragged && e.detail) e.stopImmediatePropagation()
    }, true)
  }
  const nearest = y => y < stops[1] / 2 ? 0 : y < (stops[1] + stops[2]) / 2 ? 1 : 2
  const observer = new ResizeObserver(measure)
  function sync() {
    const next = document.querySelector('.sheet-track')
    if (track !== next) {
      observer.disconnect()
      track = next
      if (!track) return
      page = current()
      lastTop = lastControls = null
      attachGrip(track)
      track.addEventListener('scroll', schedule, {passive:true})
      observer.observe(tabs)
      observer.observe(track)
      measure()
    } else if (track) update()
  }
  function snap(level) {
    if (!track) return
    track.scrollTo({top:stops[level], behavior:motion.reduce.matches ? 'instant' : 'smooth'})
  }
  function toggle() {
    snap(page.sheetStop === 2 ? 0 : page.sheetStop + 1)
  }
  return { view, geometry, sync, snap, toggle }
})()
