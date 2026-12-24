// Maps URLs are user-initiated handoffs. They never include journal text or credentials.
function googleMapsLink(mode, query, title) {
  const directions = mode === 'dir'
  const url = new URL('https://www.google.com/maps/' + (directions ? 'dir/' : 'search/'))
  url.searchParams.set('api', '1')
  url.searchParams.set(directions ? 'destination' : 'query', query)
  return `<a class="maps-link" href="${esc(url.href)}">${icon('map')}${esc(title)}${icon('next')}</a>`
}
// Always pass an explicit centre. Opening the globe must not prompt for the
// reader's own position or land on a previously selected restaurant.
function googleMapView(camera,mode,title){
  const url=new URL('https://www.google.com/maps/@')
  const point=[camera.lat,camera.lng].map(n=>n.toFixed(6)).join(',')
  const pano=mode==='pano'
  url.searchParams.set('api','1')
  url.searchParams.set('map_action',pano?'pano':'map')
  url.searchParams.set(pano?'viewpoint':'center',point)
  if(!pano){
    url.searchParams.set('zoom',String(camera.zoom))
    url.searchParams.set('basemap',mode)
  }
  const glyph=pano?'camera':mode==='satellite'?'compass':'map'
  return '<a class="maps-link" rel="noopener noreferrer" href="'+esc(url.href)+'">'+
    icon(glyph)+esc(title)+icon('next')+'</a>'
}
function footprintLinks({heading,detail,camera,branch,addressOnly}){
  if(addressOnly)return venueMapLinks(addressOnly)
  const point=camera.lat.toFixed(6)+','+camera.lng.toFixed(6)
  const photo=branch&&menuPhoto(branch)
  const intro='<section class="directions-intro">'+(photo?pic(photo.src):icon('map'))+
    '<div class="grow"><h3>'+esc(heading)+'</h3><span>'+esc(detail)+'</span></div></section>'
  const options=branch?
    googleMapsLink('search',point,t('查看门店位置','Show location'))+
    googleMapsLink('dir',point,t('查看路线','Get directions'))+
    googleMapView(camera,'pano',t('附近街景','Nearby Street View')):
    googleMapView(camera,'roadmap',t('查看街道地图','Open road map'))
  const body='<div class="task-body">'+intro+options+
    googleMapView(camera,'satellite',t('卫星图','Satellite view'))+'</div>'
  journey.sheet('Google Maps',body,'route-sheet footprint-links',null,t('关闭','Close'))
}
function venueMapLinks(id) {
  const v = sampleStores.find(place => place.id === id)
  if (!v) return
  const query = [v.en, v.address, 'Singapore'].join(', ')
  const photo=menuPhoto(v)
  const body='<div class="task-body">'+
    '<section class="directions-intro">'+(photo?pic(photo.src):icon('map'))+
    '<div class="grow"><h3>'+esc(name(v))+'</h3><span>'+esc(v.address || v.en)+'</span></div></section>'+
    '<p>'+t('出发前请核对分店地址。', 'Check the branch address before travelling.')+'</p>'+
    googleMapsLink('dir', query, t('查看路线','Get directions'))+
    googleMapsLink('search', query, t('查看地点','View place'))+
    (v.address?'<button type="button" class="copy-address">'+icon('document')+'<span>'+
      t('复制地址','Copy address')+'</span>'+icon('next')+'</button>':'')+
    '<p role="status" hidden></p></div>'
  journey.sheet('Google Maps',body,'route-sheet',panel=>{
    const button=panel.querySelector('.copy-address')
    if(!button)return
    button.onclick=async()=>{
      const status=panel.querySelector('[role=status]')
      try{
        await navigator.clipboard.writeText(v.address)
        if(!panel.isConnected||!picker.open)return
        button.querySelector('span').textContent=t('已复制地址','Address copied')
        status.textContent=t('地址已复制','Address copied')
        status.className='visually-hidden'
      }catch{
        status.textContent=t('请长按上方地址复制。','Touch and hold the address above to copy it.')
        status.className=''
      }
      status.hidden=false
    }
  },t('关闭','Close'))
}

const nativeMaps = window.webkit?.messageHandlers?.enjoyMap
const appleMap = window.enjoyMapProvider==='apple'
let mapFallback = false
let mapSession = null
let mapFrame
function nativePanel(list, select, pinText) {
  const pins = list.filter(v => !v.private && Number.isFinite(v.lat) && Number.isFinite(v.lng))
    .map(v => {
      const pin={id:v.id,lat:v.lat,lng:v.lng,name:name(v),label:pinText(v)}
      // Use the public catalogue, never a photo from a visit or private store.
      const src=select==='journal.selectVisit' && sgGuide.byID.get(v.id)?.img
      if (src && /^images\/[a-z0-9-]{1,64}\.jpg$/.test(src)) pin.photo='V2/'+src
      else if (src && /^\.\.\/sg-[a-z-]+\.jpg$/.test(src)) pin.photo=src.slice(3)
      return pin
    })
  const page = current()
  if (page.mapSelect !== select) {
    page.mapSelect = select
    delete page.mapToken
  }
  page.mapToken ??= uid()
  mapSession = { session: page.mapToken, page, pins, select }
  return `<div class="mapbox native-map" aria-label="${appleMap?'Apple Maps':'Google Maps'}"></div>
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
    toast(t('地图暂不可用，请稍后重试。','Map unavailable. Try again later.'))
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
      ...(discoveryMap() ? cityCenters[s.city] : current().p.earthMap?.camera), ...current().googleCamera, action: 'show', session, pins,
      satellite:!!current().p.earthMap?.satellite,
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
