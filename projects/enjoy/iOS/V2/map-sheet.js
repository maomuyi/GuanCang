// One vertical scroll surface handles both the three stops and the long list.
// The oversized last snap area lets WebKit keep the user's scrolling momentum.
const mapSheet = (() => {
  let track, page, stops, frame, lastTop, lastControls, measuredHeight
  const tabs = document.getElementById('tabs')
  const split=()=>document.documentElement.dataset.device==='duoOpen'
  function view({ list, results, search, nearby, notices, resumeMeal }) {
    const cards = current().sheetStop === 0 && list.length > 0
    return `<div class="map-explore${cards ? ' map-browsing' : ''}">
      <div class="map-base">${mapPanel(filtered())}</div>
      <div class="map-toolbar">${search}</div>
      <div class="sheet-track" data-motion-key="sheet-track">
        <div class="sheet-peek"></div><div class="sheet-half"></div>
        <section class="restaurant-sheet" aria-label="${t('附近餐厅', 'Nearby restaurants')}">
          <div class="sheet-heading">
            <button class="sheet-grip" onclick="mapSheet.toggle()" aria-label="${t('调整餐厅列表高度','Change list height')}"></button>
            ${nearby}
          </div>
          <div class="list-context">${notices}${resumeMeal}</div>
          <div class="${list.length ? 'place-results ' + (cards ? 'map-deck' : 'nearby-feed') : 'no-venues'}" data-motion-key="places"
            onscroll="previewPin(this)">${results}</div>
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
    return { sheetTop:split()?track.parentElement.clientHeight:top, controlsBottom }
  }
  // Fit the selected demo marker in the same exposed band used by the native map.
  function framePin({sheetTop, controlsBottom} = geometry()) {
    const map = track?.parentElement?.querySelector('.map-base .rehearsal-map')
    if (!map) return
    const group = map.querySelector('.rehearsal-pins')
    if (track.closest('.journal-map')) {
      // Keep the demo pins within the visible map as the drawer moves.
      group.style.bottom = Math.max(0,map.clientHeight - sheetTop) + 'px'
      group.hidden = sheetTop - controlsBottom < 120
      return
    }
    const top = group.offsetTop
    const pin = group.querySelector('[aria-pressed=true]')
    const center = pin ? top + pin.offsetTop : 0
    const shift = Math.max(sheetTop - map.clientHeight, Math.min(0, (controlsBottom + sheetTop) / 2 - center))
    map.style.setProperty('--map-shift', shift + 'px')
    const occupied=[]
    // The demo's top-level projection assumes the full window. A split
    // viewport can put two pins under the same finger. Reserve the active
    // marker first and keep every place accessible in the accompanying list.
    const labels=[...group.children].sort((a,b)=>Number(b===pin)-Number(a===pin))
    for (const label of labels) {
      const y = top + shift + label.offsetTop + (label.matches('button') ? 0 : label.offsetHeight / 2)
      const margin = label.offsetHeight / 2 + 2
      let hide=y < controlsBottom + margin || y > sheetTop - margin
      if (!hide && split() && label.matches('button')) {
        const x=label.offsetLeft, width=label.offsetWidth/2
        hide=occupied.some(box=>Math.abs(x-box.x)<box.width+width+4 && Math.abs(y-box.y)<box.margin+margin)
        if (!hide) occupied.push({x,y,width,margin})
      }
      label.style.visibility = hide ? 'hidden' : ''
    }
  }
  function update() {
    if (!track?.isConnected || current() !== page) return
    // Resize can deliver a scroll event before ResizeObserver recalculates the stops.
    if (track.clientHeight !== measuredHeight) return measure()
    const layer = track.parentElement
    const { sheetTop, controlsBottom } = geometry()
    if (rehearsal) framePin({sheetTop,controlsBottom})
    const progress = Math.min(1, Math.max(0, (sheetTop - controlsBottom) / 48))
    layer.style.setProperty('--controls', progress)
    if (layer.querySelector('.map-unavailable')) {
      layer.style.setProperty('--fallback-center', (controlsBottom + sheetTop) / 2 + 'px')
      layer.classList.toggle('compact-fallback', sheetTop - controlsBottom < 160)
    }
    layer.classList.toggle('sheet-over-controls', progress < .5)
    const y = track.scrollTop
    if (!split()) page.sheetStop = nearest(y)
    // One set of restaurant controls, with a different scroll axis at the map stop.
    const results = track.querySelector('.place-results')
    const cards = !split() && page.sheetStop === 0 && !!results
    layer.classList.toggle('map-browsing', cards)
    if (results && !results.classList.contains(cards ? 'map-deck' : 'nearby-feed')) {
      results.classList.toggle('map-deck', cards)
      results.classList.toggle('nearby-feed', !cards)
      restoreDeck()
    }
    page.sheetScroll = Math.max(0, y - stops[2])
    const grip = track.querySelector('.sheet-grip')
    if (layer.classList.contains('journal-map')) {
      layer.classList.toggle('journal-full',!split() && page.sheetStop === 2)
      grip.setAttribute('aria-label', page.sheetStop === 2
        ? t('收起清单','Collapse list') : t('展开清单','Expand list'))
    } else grip.setAttribute('aria-label', page.sheetStop === 2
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
    document.documentElement.style.setProperty('--explore-tabs', (duo.hasRail() ? 0 : tabs.offsetHeight) + 'px')
    const toolbar = track.parentElement.querySelector('.map-toolbar')
    document.documentElement.style.setProperty('--fallback-height', (toolbar.offsetHeight + 68) + 'px')
    measuredHeight = track.clientHeight
    const [peek, half, sheet] = track.children
    if (track.closest('.journal-map')) {
      const height = Math.min(track.clientHeight * .48, sheet.querySelector('.sheet-heading').offsetHeight)
      track.style.setProperty('--peek-height', height + 'px')
    }
    stops = split() ? [0,0,0] : [0, half.offsetTop - peek.offsetTop, sheet.offsetTop - peek.offsetTop]
    // The middle stop is the home entry. Zero is an intentional pull-down.
    track.scrollTop = stops[page.sheetStop ?? 1] + (page.sheetScroll || 0)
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
    if (track !== next || (next && page !== current())) {
      observer.disconnect()
      track = next
      if (!track) return
      page = current()
      lastTop = lastControls = null
      if (!track.querySelector('.sheet-grip').onpointerdown) attachGrip(track)
      track.addEventListener('scroll', schedule, {passive:true})
      observer.observe(tabs)
      observer.observe(track)
      observer.observe(track.parentElement.querySelector('.map-toolbar'))
      measure()
    } else if (track) measure()
    if (track) restoreDeck()
  }
  function snap(level) {
    if (!track) return
    track.scrollTo({top:stops[level], behavior:motion.reduce.matches ? 'instant' : 'smooth'})
  }
  function toggle() {
    snap(page.sheetStop === 2 ? 0 : page.sheetStop + 1)
  }
  return { view, geometry, sync, snap, toggle, framePin }
})()
