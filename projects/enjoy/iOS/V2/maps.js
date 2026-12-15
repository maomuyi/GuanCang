// Maps URLs are user-initiated handoffs. No API key, profile or meal data leaves the app.
function googleMapsLink(mode, query, title) {
  const directions = mode === 'dir'
  const url = new URL('https://www.google.com/maps/' + (directions ? 'dir/' : 'search/'))
  url.searchParams.set('api', '1')
  url.searchParams.set(directions ? 'destination' : 'query', query)
  return `<a class="maps-link" href="${esc(url.href)}">${icon('map')}${esc(title)}${icon('next')}</a>`
}
function venueMapLinks(id) {
  const v = sampleStores.find(place => place.id === id)
  if (!v) return
  const query = [v.en, v.address, 'Singapore'].join(', ')
  picker.innerHTML = `<div class="between"><h2>Google Maps</h2>${ib('close', t('关闭','Close'), 'picker.close()')}</div>
    <p>${esc(name(v))}<br><small>${esc(v.address)}</small></p>
    <p class="muted">${t('出发前请核对分店地址。', 'Check the branch address before travelling.')}</p>
    ${googleMapsLink('search', query, t('查看地点', 'View place'))}
    ${googleMapsLink('dir', query, t('查看路线', 'Get directions'))}`
  picker.showModal()
}

const nativeMaps = window.webkit?.messageHandlers?.enjoyMap
let mapFallback = false
let mapSession = null
let mapFrame
function nativePanel(list, select, pinText) {
  const pins = list.filter(v => Number.isFinite(v.lat) && Number.isFinite(v.lng))
    .map(v => ({ id: v.id, lat: v.lat, lng: v.lng, name: name(v), label: pinText(v),
      // Only pass bundled restaurant artwork to the local renderer.
      ...(select === 'journal.selectVisit' && /^\.\.\/sg-[a-z-]+\.jpg$/.test(v.img) ? { photo:v.img.slice(3) } : {}) }))
  const page = current()
  if (page.mapSelect !== select) {
    page.mapSelect = select
    delete page.mapToken
  }
  page.mapToken ??= uid()
  mapSession = { session: page.mapToken, page, pins, select }
  return `<div class="mapbox native-map" aria-label="Google Maps"></div>
    <div class="map-actions" ${page.mapMoved ? '' : 'hidden'}>
      ${btn(t('重置地图','Reset map'), 'resetNativeMap()', 'plain')}
      ${select === 'selectPin' && !page.areaApplied ? btn(t('搜索此区域','Search this area'), 'searchGoogleArea()', 'plain search-area') : ''}
    </div>`
}
function resetNativeMap() {
  delete current().mapMoved
  delete current().areaApplied
  delete current().googleCamera
  delete current().mapToken
  resetMap()
}
function showMapError() {
  mapFallback = true
  resetNativeMap()
}
function searchGoogleArea() {
  const camera = current().googleCamera
  if (!camera) return
  current().areaApplied = true
  delete s.filter.district
  s.bounds = { ...camera }
  s.selected = ''
  render()
}
function receiveMapEvent(token, data) {
  if (!mapSession || mapSession.session !== token || mapSession.page !== current()) return
  if (data.event === 'failed') {
    showMapError()
    toast(t('Google 地图加载超时，请稍后重试。','Google Maps timed out. Try again later.'))
  } else if (data.event === 'locationError') {
    if (discoveryMap() && data.denied) {
      locationVersion++
      refreshDistances('')
      locationIssue = 'denied'
      render()
    }
    toast(data.denied
      ? t('请在系统设置中允许 ENJOY 使用位置','Allow location access for ENJOY in Settings.')
      : t('暂时无法定位，请稍后重试','Location unavailable. Try again later.'))
  } else if (data.event === 'located') {
    const page = current()
    // Keep this session alive so the SDK animation and blue dot survive a list refresh.
    page.googleCamera = {lat:data.lat, lng:data.lng, zoom:data.zoom}
    page.mapMoved = true
    page.areaApplied = true
    if (discoveryMap()) {
      locationVersion++
      s.bounds = null
      const city = cityForLocation(data)
      if (city) {
        locationIssue = ''
        refreshDistances(city, data)
        delete s.filter.district
        s.city = city
        s.manualCity = false
      } else {
        showOutsideArea(data)
        toast(t('附近暂无收录城市，列表仍显示' + cityName(),'No coverage here. Showing ' + cityName() + ' places.'))
      }
    }
    render()
  } else if (data.event === 'camera') {
    current().googleCamera = data
    if (data.moved && (!current().mapMoved || current().areaApplied)) {
      current().mapMoved = true
      current().areaApplied = false
      render()
    }
  } else if (data.event === 'pin' && mapSession.pins.some(pin => pin.id === data.id)) {
    if (mapSession.select === 'selectPin') {
      if (s.bounds && current().googleCamera) s.bounds = { ...current().googleCamera }
      selectPin(data.id)
    } else if (mapSession.select === 'openPinned') openPinned(data.id)
    else if (mapSession.select === 'journal.selectVisit') journal.selectVisit(data.id)
  }
}
function syncGoogleMap() {
  if (!nativeMaps) return
  cancelAnimationFrame(mapFrame)
  const box = document.querySelector('.native-map')
  if (!box || !mapSession) {
    if (mapSession) nativeMaps.postMessage({ action: 'close' })
    mapSession = null
    return
  }
  mapFrame = requestAnimationFrame(() => {
    if (!box.isConnected || !mapSession) return
    const { session, pins, select } = mapSession
    // Use layout coordinates so navigation animations do not shift the native map.
    let x = 0, y = 0
    for (let el = box; el; el = el.offsetParent) {
      x += el.offsetLeft
      y += el.offsetTop
    }
    nativeMaps.postMessage({
      ...(discoveryMap() ? cityCenters[s.city] : {}), ...current().googleCamera, action: 'show', session, pins,
      locationLabel: t('回到我的位置','Center on my location'),
      id: select === 'selectPin' ? s.selected || '' : select === 'journal.selectVisit' ? journal.selectedVisit() || '' : '',
      x, y, w: box.offsetWidth, h: box.offsetHeight,
      ...mapSheet.geometry(),
      hidden: picker.open || assistant.open || document.hidden,
    })
  })
}
if (nativeMaps) {
  const visibility = new MutationObserver(syncGoogleMap)
  for (const layer of [picker, assistant]) visibility.observe(layer, { attributeFilter: ['open'] })
  // The top safe area arrives after the first layout on a cold launch.
  new ResizeObserver(syncGoogleMap).observe(document.querySelector('#app'), { box: 'border-box' })
  window.addEventListener('pageshow', syncGoogleMap)
  window.visualViewport?.addEventListener('resize', syncGoogleMap)
  document.addEventListener('visibilitychange', syncGoogleMap)
}
