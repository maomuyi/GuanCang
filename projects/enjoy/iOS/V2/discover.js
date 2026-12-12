const cityName = (city = s.city) =>
  ({ sg: t('新加坡', 'Singapore'), kl: t('吉隆坡', 'Kuala Lumpur'), tokyo: t('东京', 'Tokyo') })[
    city
  ] || city
const distanceNote = () => locatedCity === s.city || s.city !== 'sg' ? '' :
  t('距离从新加坡市中心算起','Distances are from central Singapore.')
const cityStores = () => (s.city === 'sg' ? sampleStores : [])
const controls = (opts, value, code) =>
  `<div class="chips">${opts.map(([k, l]) => btn(esc(l), '(' + code + ')(' + arg(k) + ')', 'chip ' + (k === value ? 'on' : ''))).join('')}</div>`
// Earlier versions saved the specialty as the cuisine. Restore its parent.
const oldCuisine = sampleStores.find(v => v.specialties.includes(s.filter.cat))
if (oldCuisine) s.filter.cat = oldCuisine.category
const catName = (a) => t(a.category, a.categoryEn || a.category)
const searchBar = (q = '') =>
  `<form class="searchbox" onsubmit="event.preventDefault();searchNow(this.elements.q.value)"><button class="plain submitSearch" aria-label="${t('提交搜索', 'Submit search')}">${icon('search')}</button><input type="search" name="q" oninput="current().p.searchText=this.value" aria-label="${t('搜索', 'Search')}" placeholder="${t('搜餐厅、菜品或需求', 'Places, dishes or requests')}" value="${esc(current().p.searchText ?? q)}"><button type="button" class="plain scan-entry" onclick="go('X03')">${icon('camera')}${t('拍菜单', 'Scan menu')}</button></form>`
function searchNow(q) {
  q = q.trim()
  delete current().p.searchText
  if (current().id === 'H04') {
    delete current().p.editedCriteria
    delete current().p.criteria
    delete current().p.chosen
    delete current().p.compare
    delete current().p.anchor
    current().p.q = q
    render(0)
  } else go('H04', { q })
}
const reasons = new Map()
function discoveryReason(a) {
  if (!reasons.has(a.id)) reasons.set(a.id, computeReason(a))
  return reasons.get(a.id)
}
function computeReason(a) {
  const local = sampleDishes.filter((d) => d.store === a.id)
  const liked = !hasLimits(null) && local.find(d => menuPickReason(d) && !dishConflict(null,d) && journal.affinity(d) > 0)
  if ((journal.placeAffinity?.(a) || 0) < 0)
    return { rank: -3, text: t('你上次不太喜欢这家店', 'You marked this place as disliked') }
  if (liked) return { rank: 4, dish: liked, text: menuPickReason(liked) }
  if ((journal.placeAffinity?.(a) || 0) > 0)
    return { rank: 3, text: journal.placeAffinity(a) === 1 ? t('你来过不止一次', 'Visited more than once') : t('你喜欢过这家店', 'A place you enjoyed') }
  const saved = local.find(d => s.favDishes.includes(d.id) && menuPickReason(d))
  if (saved && !hasLimits(null)) return { rank: 2, dish: saved, text: t('已收藏到「想吃」', 'Saved to Want to try') }
  if (s.favStores.includes(a.id)) return { rank: 1, text: '' }
  const terms = String(s.profile.taste || '')
    .toLowerCase()
    .split(/[,，、\s]+/)
    .filter((x) => x.length > 1)
  const hit = terms.find((x) =>
    [a.category, a.categoryEn, ...a.specialties, ...local.flatMap((d) => [d.name, d.en, d.ingredients, d.ingredientsEn])]
      .join(' ')
      .toLowerCase()
      .includes(x),
  )
  return hit
    ? { rank: 1, text: t('你喜欢的', 'You like') + ' · ' + hit }
    : { rank: 0, text: '' }
}
function conversion(value, from = 'SGD', unit = '') {
  if (value == null || !s.currency || s.currency === from) return ''
  const fx = window.reviewRate?.(from, s.currency)
  return fx
    ? '<small>≈ ' +
        esc(money(value * fx.rate, s.currency) + unit) +
        ' · ' +
        t('参考汇率 ', 'Reference rate ') +
        esc(fx.date) +
        '</small>'
    : ''
}
function venue(a) {
  const reason = discoveryReason(a)
  const eligible = sampleDishes.filter(x=>x.store===a.id && !x.soldOut &&
    journal.affinity(x)>=0 && !dishConflict(null,x))
  const d = reason.dish || eligible.find(x=>x.img===a.img) || eligible[0]
  const saved = s.favStores.includes(a.id),
    open = jump('D01', { store: a.id })
  const status = {
    complete: t('完整菜单', 'Full menu'),
    partial: t('部分菜单', 'Partial menu'),
    old: t('菜单待复核', 'Check menu date'),
    none: t('暂无菜单', 'No menu'),
  }[a.coverage]
  const info =
    '<strong>' +
    esc(name(a)) +
    '</strong><small><b class="score">★ ' +
    a.rating +
    '</b>　' +
    esc(catName(a)) +
    ' · ' +
    averagePrice(a) +
    '</small>' +
    conversion(a.avg, a.currency) +
    '<small>' +
    (a.open ? t('营业中', 'Open') : t('休息中', 'Closed')) +
    ' · ' +
    (locatedCity === s.city ? a.distance + ' km · ' : '') +
    esc(a.area.split(' · ')[s.lang === 'en' ? 1 : 0]) +
    '</small><span class="coverage">' +
    status +
    '</span>' +
    (reason.text && !reason.dish ? '<small class="why">' + esc(reason.text) + '</small>' : '')
  return (
    '<article class="venue" data-motion-key="venue-' +
    a.id +
    '">' +
    '<button class="photoBtn" aria-label="' + esc(name(a)) + '" onclick="' + esc(open) + '">' + pic(d ? menuPhoto(d)?.src || a.img : a.img, 'foodshot') + '</button>' +
    '<div>' +
    btn(info, open, 'detailBtn') +
    ib(
      'heart',
      saved ? t('取消收藏', 'Unsave') : t('收藏', 'Save'),
      "favorite('store'," + arg(a.id) + ')',
      'saveBtn ' + (saved ? 'saved' : ''),
    ) +
    '<div class="dishline">' +
    (reason.dish ? '<small class="why">' + esc(reason.text) + '</small>' : '') +
    (d
      ? btn(esc(name(d)) + ' · ' + displayPrice(d), jump('D03', { store: a.id, dish: d.id }), 'dishJump')
      : btn(t('拍摄现场菜单', 'Scan the menu'), jump('X03', { store: a.id }), 'dishJump')) +
    '</div></div></article>'
  )
}
function dishRow(d) {
  const photo =
    window.menuPhoto?.(d) ||
    (!window.menuPhoto && d.img ? { src: d.img, label: '' } : null)
  return btn(
    pic(photo?.src) +
      '<span class="grow">' +
      esc(name(d)) +
      '<small>' +
      esc(name(store(d.store))) +
      (photo?.label ? ' · ' + esc(photo.label) : '') +
      '</small></span><span>' +
      displayPrice(d) +
      conversion(d.price, store(d.store)?.currency, priceUnit(d)) +
      '</span>',
    jump('D03', { store: d.store, dish: d.id }),
    'line',
  )
}
function clearDiscoveryFilters() {
  const { sort } = s.filter
  s.filter = sort ? { sort } : {}
  s.selected = ''
  s.bounds = null
  render(0)
}
function filterChips() {
  const f = s.filter
  const chip = (k, text, value = true) =>
    `<button class="chip${f[k] ? ' on' : ''}" aria-pressed="${!!f[k]}" onclick="filterSet('${k}',${f[k] ? 'false' : value})">${esc(text)}</button>`
  const category = sampleStores.find(v => v.category === f.cat)
  return btn(icon('filter') + ' ' + t('筛选', 'Filters'), "go('H02')", 'chip') +
    btn(esc(cityName()) + ' ⌄', "go('H02')", 'chip') +
    (category ? chip('cat', catName(category) + ' ×') : '') +
    (f.guests ? chip('guests', partyText(f.guests) + ' ×') : '') +
    (f.scene ? chip('scene', sceneNames()[f.scene] + ' ×') : '') +
    (f.match ? chip('match', t('符合偏好 ×', 'Preferences ×')) : '') +
    chip('saved', t('只看收藏和清单', 'Saved places only')) +
    chip('local', t('当地特色', 'Local picks')) +
    chip('open', t('营业中', 'Open now')) +
    (f.km ? chip('km', t('附近 ', 'Within ') + f.km + ' km ×') : '') +
    (f.max ? chip('max', t('人均 ', 'Up to ') + money(f.max, 'SGD', true) + t(' 内 ×', ' pp ×')) : '')
}
function updateFilter(k, v) {
  s.selected = ''
  if (k === 'guests' && ((v > 1 && s.filter.scene === 'solo') || (v === 1 && ['group','date'].includes(s.filter.scene)))) delete s.filter.scene
  if (k === 'scene' && ((v === 'solo' && s.filter.guests > 1) || (v && v !== 'solo' && s.filter.guests === 1))) delete s.filter.guests
  s.filter[k] = v
}
function filterSet(k, v) {
  updateFilter(k,v)
  render()
}
function locallyAvailable(id) {
  return (
    store(id)?.private ||
    s.favStores.includes(id) ||
    s.favDishes.some((k) => dish(k)?.store === id) ||
    s.tables.some((b) => !b.left && b.store === id) ||
    s.plans.some((p) => p.store === id) ||
    s.lists.some(
      (l) => !l.left && (l.stores.includes(id) || l.dishes.some((k) => dish(k)?.store === id)),
    ) ||
    s.meals.some((m) => m.store === id)
  )
}
function filtered(guests = s.filter.guests) {
  const f = s.filter
  const list = cityStores().filter(
    (a) =>
      (!s.offline || locallyAvailable(a.id)) &&
      (!f.saved || savedPlaceIDs().has(a.id)) &&
      (!f.cat || a.category === f.cat) &&
      (!f.open || a.open) &&
      (!f.max || a.avg <= +f.max) &&
      (!f.km || a.distance <= +f.km) &&
      fitsScene(a, f.scene) &&
      fitsScene(a, guests === 1 ? 'solo' : guests >= 3 ? 'group' : '') &&
      (!f.local || localPicks.includes(a.id)) &&
      (!f.match || discoveryReason(a).rank > 0),
  )
  return list.sort((a, b) =>
    f.sort === 'rating'
      ? b.rating - a.rating
      : f.sort
        ? a[f.sort] - b[f.sort]
        : Number(!!b.open) - Number(!!a.open) ||
          discoveryReason(b).rank - discoveryReason(a).rank,
  )
}
const cityCenters = {
  sg: {lat:1.298, lng:103.868},
  kl: {lat:3.139, lng:101.687},
  tokyo: {lat:35.681, lng:139.767}
}
function kmBetween(a,b) {
  const rad = Math.PI / 180
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2
  return 12742 * Math.asin(Math.sqrt(Math.min(1,h)))
}
// Keep location out of persisted state, including the map viewport.
let locating = false, locatedCity = '', locationVersion = 0, locationIssue = ''
let resumeLocation = false, outsideCity = ''
async function showOutsideArea(point) {
  refreshDistances('')
  locationIssue = 'outside'
  const known = cityForLocation(point)
  outsideCity = known ? cityName(known) : ''
  const bridge = window.webkit?.messageHandlers?.enjoyMedia
  if (!bridge || known) return
  const version = locationVersion
  const query = {action:'discoveryCity',lat:+point.lat.toFixed(2),lng:+point.lng.toFixed(2)}
  try {
    const name = await bridge.postMessage(query)
    if (version !== locationVersion || locationIssue!=='outside' || typeof name!=='string' || !name) return
    outsideCity = name
    if (discoveryMap() || current().id==='H02') render()
  } catch { /* City lookup is optional. Keep the coverage notice. */ }
}
function outsideMessage() {
  const region = outsideCity || t('附近','your area')
  return esc(t(region+'暂无收录，正在浏览'+cityName(),'No listings in '+region+'. Showing '+cityName()+'.'))
}
function startDiscoveryLocation() {
  // Prompt once on the first visible discovery screen. Foreground refreshes are silent.
  const start = () => {
    if (document.hidden) return
    document.removeEventListener('visibilitychange',start)
    if (discoveryMap()) locateCity(true,true)
    document.addEventListener('visibilitychange',()=>{
      if (document.hidden || locating) return
      if (resumeLocation || discoveryMap() || current().id==='H02') {
        const retry = resumeLocation
        resumeLocation = false
        locateCity(false,!retry)
      }
    })
  }
  if (document.hidden) document.addEventListener('visibilitychange',start)
  else start()
}
async function locationSettings() {
  const bridge = window.webkit?.messageHandlers?.enjoyMedia
  resumeLocation = true
  try {
    if (await bridge?.postMessage({action:'locationSettings'})) return
  } catch {}
  resumeLocation = false
  toast(t('请在系统设置中允许 ENJOY 使用位置','Allow location access for ENJOY in Settings.'))
}
function cityForLocation(point) {
  return Object.keys(cityCenters).find(key => kmBetween(point,cityCenters[key]) <= 35)
}
function refreshDistances(city, point) {
  locatedCity = city
  // All current catalog entries are in Singapore. Never retain a previous fix
  // when location switches to a city outside the catalog.
  const origin = city === 'sg' ? point : cityCenters.sg
  for (const place of sampleStores) place.distance = +kmBetween(origin, place).toFixed(1)
}
refreshDistances('')
const venueDistance = v => locatedCity === 'sg' ? v.distance + ' km' : ''
async function locateCity(prompt = true, automatic = false) {
  if (locating || (automatic && (s.manualCity || s.bounds || current().mapMoved))) return
  const bridge = window.webkit?.messageHandlers?.enjoyMedia || rehearsal
  if (!bridge && automatic) return
  const version = ++locationVersion
  locating = true
  if (current().id === 'H02') render()
  try {
    const point = await bridge?.postMessage({action:'discoveryLocation', prompt})
    if (version !== locationVersion || (automatic && (s.manualCity || s.bounds || current().mapMoved))) return
    if (!Number.isFinite(point?.lat) || !Number.isFinite(point?.lng) ||
        Math.abs(point.lat)>90 || Math.abs(point.lng)>180) throw Error()
    const city = cityForLocation(point)
    if (city !== 'sg') {
      showOutsideArea(point)
      if (!automatic) toast(t('附近暂无收录城市，请手动选择','No cities nearby. Choose a city below.'))
      return
    }
    locationIssue = ''
    refreshDistances(city, point)
    if (!automatic || city !== s.city) changeCity(city, false, false)
  } catch (error) {
    if (version !== locationVersion) return
    refreshDistances('')
    locationIssue = /denied/i.test(String(error)) ? 'denied' : 'unavailable'
    if (!automatic && prompt) toast(locationIssue === 'denied'
      ? t('定位未开启，可手动选择地区','Location off. Choose a city manually.')
      : t('无法定位，请手动选择地区','Location unavailable. Choose a city below.'))
  } finally {
    locating = false
    if (current().id==='H02' || discoveryMap() || current().id==='H04') render()
  }
}
function changeCity(c, manual = true, redraw = true) {
  if (manual) {
    locationVersion++
    resumeLocation = false
    refreshDistances('')
    if (locationIssue !== 'denied') locationIssue = ''
  }
  s.manualCity = manual
  s.city = c
  s.bounds = null
  s.selected = ''
  for (const page of historyV2) {
    if (!['H01','H03'].includes(page.id)) continue
    delete page.googleCamera
    delete page.mapToken
    delete page.mapMoved
    delete page.areaApplied
  }
  if (redraw && (discoveryMap() || current().id === 'H02')) render()
  else save()
}

const partyText = n => t(n + ' 人', n + (n === 1 ? ' guest' : ' guests'))
const filterRanges = {
  guests: {max:12, step:1, picks:[1,2,4], text:partyText},
  km: {max:20, step:0.5, picks:[1,3,5], text:n => n < 1 ? n*1000 + ' m' : n + ' km'},
  max: {max:150, step:1, picks:[15,30,60], text:n => money(n,'SGD',true)}
}
function showFilterSection(key) {
  const pane = document.querySelector('.filter-options')
  const target = pane.querySelector('[data-section="'+key+'"]')
  pane.scrollTop = target.offsetTop
  pane.dataset.destination = key
  markFilterSection(pane, key)
  if (target.offsetTop !== pane.scrollTop && !motion.reduce.matches)
    target.animate([{backgroundColor:'#ffab701c'}, {backgroundColor:'transparent'}],{duration:450})
}
function syncFilterRail(pane) {
  if (!pane.isConnected) return
  if (pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1) {
    const selected = pane.querySelector('[data-section="'+pane.dataset.destination+'"]')
    if (selected && selected.offsetTop >= pane.scrollTop - 1) return
    return markFilterSection(pane, pane.lastElementChild.dataset.section)
  }
  delete pane.dataset.destination
  const active = [...pane.children].filter(el => el.offsetTop <= pane.scrollTop + 12).at(-1) || pane.firstElementChild
  markFilterSection(pane, active.dataset.section)
}
function markFilterSection(pane, key) {
  if (current().p.section === key) return
  current().p.section = key
  const rail = pane.previousElementSibling
  for (const b of rail.children) {
    const on = b.dataset.key === key
    b.setAttribute('aria-current', on)
    if (on) {
      if (b.offsetTop < rail.scrollTop) rail.scrollTop = b.offsetTop
      if (b.offsetTop+b.offsetHeight > rail.scrollTop+rail.clientHeight)
        rail.scrollTop = b.offsetTop+b.offsetHeight-rail.clientHeight
    }
  }
}
function filterResultLabel() {
  return t('查看结果', 'Show results') + (historyV2.at(-2)?.id === 'H04' ? '' :
    ' · ' + filtered().filter(v => inside(v, s.bounds)).length)
}
function slideFilter(input) {
  const key = input.name, n = +input.value, section = input.closest('section')
  updateFilter(key, n || '')
  const label = n ? filterRanges[key].text(n) : t('不限','Any')
  section.querySelector('output').textContent = label
  input.setAttribute('aria-valuetext', label)
  for (const b of section.querySelectorAll('button')) b.setAttribute('aria-pressed', +b.value === n)
  document.querySelector('.filter-apply button').textContent = filterResultLabel()
}
pages.H02 = (p = {}) => {
  const f = s.filter, all = ['', t('不限', 'Any')]
  const sections = []
  function group(key,label,options,lead = '') {
    const value = key === 'city' ? s.city : f[key] || ''
    const range = filterRanges[key]
    const shown = range && value ? range.text(value) : all[1]
    const input = range ? `<output>${shown}</output></h2>
      <input type="range" name="${key}" aria-label="${label}" aria-valuetext="${shown}"
       min="0" max="${range.max}" step="${range.step}" value="${value || 0}"
       oninput="slideFilter(this)" onchange="render()">` : '</h2>'
    const choices = options.map(([v,text]) => {
      const action = key === 'city' ? 'changeCity('+arg(v)+')' : "filterSet('"+key+"',"+arg(v)+")"
      return `<button class="chip" value="${esc(v)}" aria-pressed="${v === value}" onclick="${esc(action)}">${esc(text)}</button>`
    }).join('')
    sections.push({key,label,html:`<section data-section="${key}"><h2>${label}${input}${lead}<div class="chips">${choices}</div></section>`})
  }
  const denied = locationIssue==='denied'
  const locateLabel = locating ? t('定位中…','Locating…')
    : denied ? t('去设置开启定位','Enable location in Settings')
    : locatedCity === s.city && !s.manualCity ? t('当前定位 · ','Located · ')+cityName()
    : t('使用当前位置','Use my location')
  group('city',t('地区','Area'),[['sg',t('新加坡','Singapore')],['kl',t('吉隆坡','Kuala Lumpur')],['tokyo',t('东京','Tokyo')]],
    `<button class="plain filter-locate" onclick="${denied?'locationSettings()':'locateCity()'}" ${locating?'disabled':''}>
      ${icon('center')}${esc(locateLabel)}</button>` +
    (locationIssue==='outside' ? '<small>'+outsideMessage()+'</small>' : ''))
  group('cat',t('菜系','Cuisine'),[all,...new Map(sampleStores.map(a => [a.category,catName(a)]))])
  for (const [key,label] of [['guests',t('人数','Guests')],['km',t('距离','Distance')],['max',t('人均上限','Per person')]]) {
    const range = filterRanges[key]
    group(key,label,[all,...range.picks.map(n => [n,range.text(n)])],
      key === 'km' && distanceNote() ? '<small>'+distanceNote()+'</small>' : '')
  }
  group('open',t('营业状态','Hours'),[all,[true,t('营业中','Open now')]])
  group('scene',t('场合','Occasion'),[all,...Object.entries(sceneNames())])
  if (f.match || cityStores().some(v => discoveryReason(v).rank > 0))
    group('match',t('个人偏好','Preferences'),[all,[true,t('符合个人偏好','Matches my preferences')]])
  group('sort',t('排序','Sort'),[['',t('综合','Default')],['rating',t('评分','Rating')],['distance',t('距离','Distance')],['avg',t('价格','Price')]])
  const rail = sections.map(({key,label}) =>
    `<button data-key="${key}" aria-current="${key === (p.section || 'city')}" onclick="showFilterSection('${key}')">${label}</button>`).join('')
  return title(t('城市与筛选','City & filters'),btn(t('重置','Reset'),"s.filter={};s.bounds=null;s.selected=null;render()", 'plain')) +
    `<div class="filter-split"><nav class="filter-rail" aria-label="${t('筛选分类','Filter sections')}">${rail}</nav>
      <div class="filter-options" onscroll="syncFilterRail(this)">${sections.map(x => x.html).join('')}</div></div>
      <div class="filter-apply">${btn(filterResultLabel(),'back()','primary')}</div>`
}
const initialMap = () => ({ lat: 1.298, lng: 103.868, z: 1 })
s.viewport ??= initialMap()
function xy(a, v) {
  return [50 + (a.lng - v.lng) * 1010 * v.z, 50 - (a.lat - v.lat) * 2200 * v.z]
}
function inside(a, v) {
  if (v?.north != null) return a.lat >= v.south && a.lat <= v.north &&
    (v.east >= v.west ? a.lng >= v.west && a.lng <= v.east : a.lng >= v.west || a.lng <= v.east)
  return !v || xy(a, v).every((x) => x >= 0 && x <= 100)
}
function discoveryMap() {
  return ['H01', 'H03'].includes(current().id)
}
function viewport() {
  return discoveryMap() ? s.viewport : (current().p.viewport ??= initialMap())
}
function resetMap() {
  if (discoveryMap()) {
    s.viewport = initialMap()
    s.bounds = null
    s.mapMoved = false
    s.selected = ''
  } else current().p.viewport = initialMap()
  render()
}
function mapPanel(list, select = 'selectPin', pinText = a => money(a.avg, a.currency, true)) {
  if (rehearsal) return rehearsal.map(list,select,pinText)
  if (nativeMaps && !s.offline && !mapFallback) return nativePanel(list, select, pinText)
  return '<div class="map-unavailable">' + icon('map') +
    '<p>' + t('地图暂时无法加载，仍可浏览门店。', 'Map unavailable. You can still browse places.') + '</p>' +
    (mapFallback && !s.offline ? btn(t('重试', 'Retry'), 'mapFallback=false;resetNativeMap()', 'plain') : '') + '</div>'
}
// Preview the closest card without sorting the list during a swipe.
function previewPin(deck) {
  if (!deck?.firstElementChild || !deck.classList.contains('map-deck')) return
  const first = deck.firstElementChild
  const step = first.nextElementSibling?.offsetLeft - first.offsetLeft
  const index = step ? Math.round(deck.scrollLeft / step) : 0
  const nearest = deck.children[Math.max(0, Math.min(index, deck.children.length - 1))]
  const id = nearest.dataset.motionKey.slice('venue-'.length)
  if (!deck.isConnected) return
  focusVenue(id)
}
function focusVenue(id) {
  if (mapSession && s.selected !== id) nativeMaps.postMessage({ action: 'focus', session: mapSession.session, id })
  if (s.selected !== id) {
    s.selected = id
    for (const pin of document.querySelectorAll('[data-rehearsal-pin]'))
      pin.setAttribute('aria-pressed', String(pin.dataset.rehearsalPin === id))
    if (rehearsal) mapSheet.framePin()
  }
}
function restoreDeck() {
  const results = document.querySelector('.place-results')
  if (!results?.firstElementChild) return
  const selected = Array.from(results.children).find(card => card.dataset.motionKey === 'venue-' + s.selected)
    || results.firstElementChild
  results.querySelector('.lead')?.classList.remove('lead')
  if (results.classList.contains('map-deck')) {
    results.scrollLeft = selected.offsetLeft - results.firstElementChild.offsetLeft
  } else {
    selected.classList.add('lead')
  }
  focusVenue(selected.dataset.motionKey.slice('venue-'.length))
}
function selectPin(id) {
  s.selected = id
  render()
  mapSheet.snap(0)
}
function resume(a) {
  if (hasDiningDraft(a))
    return line(
      t('继续填写搭配条件', 'Resume meal preferences'),
      jump('T02', { table: a.id }),
      'food',
      tableLabel(a),
    )
  if (!a.items.length && a.status === 'draft' && !a.shared && !a.told?.length && store(a.store))
    return line(t('继续选菜', 'Continue choosing'), jump('D01', { store: a.store, forTable: a.id }), 'food', tableLabel(a))
  return btn(
    icon('food') +
      `<span class="grow">${t('继续点菜', 'Continue')}<small>${esc(tableLabel(a))}</small></span>` +
      icon('next'),
    jump('T01', { table: a.id }),
    'resume',
  )
}
const discoveryOrders = () => [
  ['', t('综合排序', 'Recommended')],
  ['distance', t('距离最近', 'Nearest')],
  ['rating', t('评分最高', 'Top rated')],
  ['avg', t('人均最低', 'Lowest price')],
]
function chooseOrder() {
  choose(t('餐厅排序', 'Sort restaurants'), discoveryOrders().map(([key, label]) =>
    [label + (key === (s.filter.sort || '') ? '  ✓' : ''), () => filterSet('sort', key)]))
}
pages.H01 = (p = {}) => {
  if (p.state) {
    const content =
      p.state === 'loading'
        ? '<div role="status">' +
          t('正在查找餐厅…', 'Finding restaurants…') +
          '</div>' +
          '<div class="skeleton"></div>'.repeat(3)
        : empty(
            p.state === 'error'
              ? t(
                  '暂时连不上网络，已保存的清单仍可查看。',
                  'Connection failed. Saved lists are available.',
                )
              : t('附近没有符合条件的餐厅，试试扩大范围。', 'No nearby matches. Try a wider area.'),
          )
    return (
      '<h1>ENJOY</h1>' +
      content +
      btn(
        p.state === 'error' ? t('重试', 'Retry') : t('返回餐厅列表', 'Show restaurants'),
        "root('H01')",
        'primary',
      ) +
      line(t('查看想吃', 'View saved'), "root('S01',{shelf:'want'})")
    )
  }

  const list = filtered().filter(a => inside(a, s.bounds))
  const sortLabel = discoveryOrders().find(([key]) => key === (s.filter.sort || ''))?.[1] || discoveryOrders()[0][1]
  const results = list.map(venue).join('') || empty(s.city !== 'sg'
    ? t('这座城市还没有收录门店。可以直接拍菜单。', 'No venues in this city yet. Scan a menu instead.')
    : t('当前范围没有符合条件的门店', 'No places match in this area')) + (hasDiscoveryFilters() ? btn(t('清除筛选和范围', 'Clear filters and area'), 's.filter={};s.bounds=null;s.selected=null;render(0)', 'primary') : '') + line(t('调整城市或筛选', 'Change city or filters'), "go('H02')") + line(t('直接拍菜单', 'Scan a menu'), "go('X03')")
  const search = `<div class="discovery-head">${searchBar()}<div class="rail">${filterChips()}</div></div>`
  const nearby = `<div class="between browse-title">
    <h1>${locatedCity === s.city ? t('附近餐厅', 'Nearby') : t('探索餐厅', 'Restaurants')} <small>${list.length}</small></h1>
    ${btn(sortLabel + ' ⌄', 'chooseOrder()', 'plain sort-order')}${ib('bell', t('消息', 'Messages'), "go('H05')", s.messages.some(m=>!m.read) ? 'has-unread' : '')}
  </div>`
  const notices =
    (!s.manualCity && !locating && locationIssue==='outside' ?
      '<p class="muted">'+outsideMessage()+'</p>' : '') +
    ((s.filter.km || s.filter.sort === 'distance') && distanceNote() ? '<p class="muted">'+distanceNote()+'</p>' : '') +
    (s.bounds ? btn(t('清除地图范围', 'Clear map area'), 's.bounds=null;render()', 'chip') : '') +
    (s.offline ? '<p class="kicker">' + t('已保存在本机 · 营业状态和价格可能变化', 'Saved on device · Hours and prices may change') + '</p>' : '')
  const resumeMeal = homeMeals()
  return mapSheet.view({ list, results, search, nearby, notices, resumeMeal })
}
pages.H03 = pages.H01
// Parse only supported criteria. Unrecognised food terms remain visible and editable.
function parseRequest(raw) {
  const q = raw.toLowerCase().normalize('NFKC')
  const numberWord = {
    一: 1,
    两: 2,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
  }
  const party = q.match(
    /(\d+|[一两二三四五六七八九十]|one|two|three|four)\s*(?:个?人|位|people|pax|guests?|persons?)/,
  )
  const distance = q.match(/(\d+(?:\.\d+)?)\s*(?:公里|千米|km)/)
  const per = /人均|每人|per person|each/.test(q)
  const amount = q
    .replace(party?.[0] || '', '')
    .replace(distance?.[0] || '', '')
    .match(
      /(?:总预算|预算|人均|每人|总共|最多|budget|under|s?\$|sgd)\s*(?:不超过|在|为)?\s*(?:s?\$)?\s*(\d+(?:\.\d+)?)\s*(?:新币|新元|元|sgd|块)?|(\d+(?:\.\d+)?)\s*(?:新币|新元|元|sgd|块)/,
    )
  const count = numberWord[party?.[1]] || Number(party?.[1]) || 1
  const amountValue = Number(amount?.[1] || amount?.[2] || 0)
  const scene = /约会|date night/.test(q)
    ? 'date'
    : /聚餐|聚会|group/.test(q)
      ? 'group'
      : /独自|单人|solo/.test(q)
        ? 'solo'
        : ''
  const open = /营业中|正在营业|还开着|open now/.test(q)
  const local = /当地特色|本地特色|local specialties/.test(q)
  const mild = /不辣|免辣|non.spicy|not spicy/.test(q)
  let rest = q
  for (const token of [party?.[0], distance?.[0], amount?.[0]]) if (token) rest = rest.replace(token, ' ')
  rest = rest
    .replace(
      /不辣的?|免辣|non.spicy|not spicy|当地特色|本地特色|local specialties|营业中|正在营业|还开着|open now|约会|date night|聚餐|聚会|group|独自|单人|solo|新币|新元|人均|每人|总预算|预算|总共|不超过|以内|左右|附近|想吃|推荐|餐厅|适合|帮我找|找一家|有没有|可以吃|吃饭|的|餐馆|\b(?:budget|sgd|nearby|per person|each|under|for|restaurants?|within|find|me|a|with|food)\b|[,。?!$]/g,
      ' ',
    )
    .trim()
  return {
    words: rest,
    explicitCount: !!party || scene === 'solo',
    count,
    per,
    amount: amountValue,
    km: Number(distance?.[1] || 0),
    scene,
    open,
    local,
    mild,
  }
}
function changeRequest(k, v) {
  const r = current().p.criteria
  r[k] = v
  if (k === 'count') r.explicitCount = true
  current().p.editedCriteria = true
  delete current().p.searchText
  render(0)
  document.querySelector('.searchbox input').value = ''
}
function editRequest(k, label) {
  const r = current().p.criteria
  const numeric = k !== 'words',
    count = k === 'count'
  picker.innerHTML =
    '<form onsubmit="event.preventDefault();applyRequest(this)"><div class="between"><h2>' +
    esc(label) +
    '</h2>' +
    ib('close', t('关闭', 'Close'), 'picker.close()') +
    '</div>' +
    '<input class="request-input" name="criterion" aria-label="' +
    esc(label) +
    '" autofocus ' +
    (numeric
      ? 'type="number" inputmode="' +
        (count ? 'numeric' : 'decimal') +
        '" min="' +
        (count ? 1 : 0) +
        '" step="' +
        (count ? 1 : 'any') +
        '" ' +
        (count ? 'required' : '')
      : 'type="search"') +
    ' value="' +
    esc(r[k] || '') +
    '">' +
    '<div class="between">' +
    (count
      ? ''
      : '<button type="button" class="plain" onclick="this.form.elements.criterion.value=&quot;&quot;;this.form.requestSubmit()">' +
        t('清除', 'Clear') +
        '</button>') +
    '<button class="primary">' +
    t('完成', 'Done') +
    '</button></div></form>'
  picker.querySelector('form').dataset.key = k
  picker.showModal()
  picker.querySelector('input').select()
}
function applyRequest(form) {
  const k = form.dataset.key
  const value = form.elements.criterion.value.trim()
  picker.close()
  changeRequest(k, k === 'words' ? value : Number(value))
}
const sceneNames = () => ({
  date: t('约会', 'Date night'),
  solo: t('独自用餐', 'Solo'),
  group: t('聚餐', 'Group'),
})
const fitsScene = (a, v) =>
  !v ||
  {
    date: ['bay', 'jumbo', 'coconut'],
    group: ['bay', 'jumbo', 'din', 'branch'],
    solo: ['song', 'stall', 'coconut', 'bay'],
  }[v]?.includes(a.id)
const localPicks = ['bay', 'song', 'coconut', 'jumbo', 'stall', 'branch']
function requestControls(r) {
  const edit = (k, label, value) =>
    btn(esc(value) + ' ' + icon('edit'), 'editRequest(' + arg(k) + ',' + arg(label) + ')', 'chip')
  const remove = (k, value) => btn(esc(value) + ' ×', "changeRequest('" + k + "',false)", 'chip')
  return (
    '<div class="chips request">' +
    (r.explicitCount || r.amount ? edit('count', t('人数', 'Guests'), r.explicitCount ? r.count + t(' 人', ' guests') : t('人数', 'Guests')) : '') +
    (r.amount || r.explicitCount || current().p.editedCriteria ? edit(
      'amount',
      t('预算（新币）', 'Budget in SGD'),
      r.amount ? money(r.amount) : t('不限预算', 'Any budget'),
    ) : '') +
    (r.amount
      ? '<div class="seg basis">' +
        [false, true]
          .map(
            (per) =>
              '<button aria-pressed="' +
              (per === r.per) +
              '" class="' +
              (per === r.per ? 'on' : '') +
              '" onclick="changeRequest(&quot;per&quot;,' +
              per +
              ')">' +
              (per ? t('人均', 'Per person') : t('总额', 'Total')) +
              '</button>',
          )
          .join('') +
        '</div>'
      : '') +
    (r.km ? edit('km', t('距离（公里）', 'Distance in km'), r.km + ' km') : '') +
    (r.words ? edit('words', t('关键词', 'Keywords'), r.words) : '') +
    (r.open ? remove('open', t('营业中', 'Open now')) : '') +
    (r.scene ? remove('scene', sceneNames()[r.scene]) : '') +
    (r.local ? remove('local', t('当地特色', 'Local picks')) : '') +
    (r.mild ? remove('mild', t('不辣 · 待确认', 'Mild · verify')) : '') +
    btn(t('更多筛选', 'Filters'), "go('H02')", 'chip') +
    '</div>'
  )
}
const hasDiscoveryFilters = () => !!s.bounds || Object.entries(s.filter).some(([key, v]) => key !== 'sort' && v)
function searchMatches(r) {
  const limit = r.amount / (r.per ? 1 : r.explicitCount ? r.count : s.filter.guests || r.count)
  const terms = r.words.toLowerCase().split(/\s+/).filter(Boolean)
  const match = (x) => terms.every((k) => x.toLowerCase().includes(k))
  const query = r.words.toLowerCase()
  const specialty = a => a.specialties.some(term => term.toLowerCase() === query)
  const specific = sampleStores.some(specialty)
  const guests = r.explicitCount ? r.count : s.filter.guests
  const candidates = filtered(guests).filter(
    (a) =>
      (!specific || specialty(a)) &&
      inside(a, s.bounds) &&
      (!r.km || a.distance <= r.km) &&
      (!limit || a.avg <= limit) &&
      (!r.open || a.open) &&
      fitsScene(a, r.scene) &&
      (!r.local || localPicks.includes(a.id)),
  )
  const food = sampleDishes.filter(
    (d) => candidates.some((a) => a.id === d.store) && terms.length && match(d.name + ' ' + d.en),
  )
  const hits = candidates.filter(
    (a) =>
      match([a.name, a.en, a.category, a.categoryEn, ...a.specialties].join(' ')) || food.some((d) => d.store === a.id),
  )
  return { limit, food, hits }
}
pages.H04 = (p) => {
  if (p.anchor) {
    const d = dish(p.anchor)
    if (d)
      return showComparison(
        sampleDishes.filter((x) => x.name === d.name && (!s.offline || locallyAvailable(x.store))),
      )
  }
  const q = (p.q || '').trim(),
    base = title(t('搜索', 'Search')) + searchBar(p.editedCriteria ? '' : q)
  if (s.offline)
    return (
      base +
      empty(
        t(
          '实时搜索需要联网。可在星图中查看收藏。',
          'Search requires a connection. Saved items are available in Journal.',
        ),
      ) +
      line(t('查看想吃','View saved'), "root('S01',{shelf:'want'})") +
      line(t('返回已有菜单', 'Continue a saved table'), "go('L01')")
    )
  if (!q)
    return (
      base +
      [
        t('两个人，总预算 60 新币', '2 people, budget $60'),
        t('附近 3 公里营业中的海鲜餐厅', 'Seafood restaurants open now within 3 km'),
        t('适合约会的当地特色餐厅', 'Local specialties for date night'),
      ]
        .map((x) => line(x, 'searchNow(' + arg(x) + ')', 'spark'))
        .join('')
    )
  const r = (p.criteria ??= parseRequest(q))
  const { limit, food, hits } = searchMatches(r)
  if (p.compare) return showComparison(food)
  return (
    base +
    (r.explicitCount || r.amount || r.km || r.open || r.scene || r.local || r.mild || p.editedCriteria
      ? requestControls(r) : '') +
    (hasDiscoveryFilters()
      ? btn(t('清除首页筛选和范围 ×', 'Clear home filters and area ×'), 'clearDiscoveryFilters()', 'chip inherited-filters')
      : '') +
    ((r.km || s.filter.km || s.filter.sort === 'distance') && distanceNote() ? '<p class="muted">'+distanceNote()+'</p>' : '') +
    (limit && !r.per && r.explicitCount
      ? '<p class="muted">' + t('参考人均 ≤ ', 'Estimated per person ≤ ') + money(limit) + '</p>'
      : '') +
    (r.mild || s.profile.avoid
      ? '<p class="caution">' +
        t(
          '口味和忌口仍需逐道确认。以下结果只匹配可核对的找店条件。',
          'Check spice and dietary restrictions dish by dish. Results match venue criteria only.',
        ) +
        '</p>'
      : '') +
    (food.length > 1
      ? btn(t('对比菜品', 'Compare dishes'), jump('H04', { ...p, compare: true }), 'chip')
      : '') +
    (food.length ? '<h2>' + t('菜品', 'Dishes') + '</h2>' + food.map(dishRow).join('') : '') +
    (hits.length
      ? '<h2>' + t('门店', 'Places') + ' · ' + hits.length + '</h2>' + hits.map(venue).join('')
      : empty(t('没有符合条件的餐厅', 'No matches. Edit the criteria or scan a menu.')) +
        line(t('修改搜索内容', 'Edit search'), "document.querySelector('.searchbox input').select()", 'search') +
        line(t('直接拍菜单', 'Scan menu'), "go('X03')", 'camera'))
  )
}

// Recompute collision margins when the window width changes.
let mapWidth = innerWidth,
  mapResizeFrame
window.addEventListener('resize', () => {
  if (mapWidth === innerWidth) return
  mapWidth = innerWidth
  cancelAnimationFrame(mapResizeFrame)
  mapResizeFrame = requestAnimationFrame(() => {
    if (document.querySelector('.mapbox')) render()
  })
})
