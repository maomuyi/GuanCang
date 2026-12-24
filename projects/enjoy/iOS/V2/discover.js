const cityName = (city = s.city) =>
  ({ sg: t('新加坡', 'Singapore'), kl: t('吉隆坡', 'Kuala Lumpur'), tokyo: t('东京', 'Tokyo') })[
    city
  ] || city
const distanceNote = () => locatedCity === s.city || s.city !== 'sg' ? '' :
  t('距离从新加坡市中心算起','Distances are from central Singapore.')
const cityStores = () => (s.city === 'sg' ? sgGuide.venues : [])
const controls = (opts, value, code) =>
  `<div class="chips">${opts.map(([k, l]) => btn(esc(l), '(' + code + ')(' + arg(k) + ')', 'chip ' + (k === value ? 'on' : ''))).join('')}</div>`
// Earlier versions saved the specialty as the cuisine. Restore its parent.
const oldCuisine = sampleStores.find(v => !v.guide && v.specialties.includes(s.filter.cat))
if (oldCuisine) s.filter.cat = oldCuisine.category
const areaName = area => area.split(' · ')[s.lang==='en'?1:0] || area
const districtOptions = () => [...new Set(cityStores().map(a=>a.area))].map(x=>[x,areaName(x)])
function chooseDistrict() {
  choose(t('选择街区','Choose a district'),[['',t('全部街区','All districts')],...districtOptions()]
    .map(([area,label])=>[label,()=>filterSet('district',area)]))
}
const catName = (a) => t(a.category, a.categoryEn || a.category)
const searchBar = (q = '') =>
  `<form class="searchbox" onsubmit="event.preventDefault();searchNow(this.elements.q.value)"><button class="plain submitSearch" aria-label="${t('提交搜索', 'Submit search')}">${icon('search')}</button><input type="search" name="q" enterkeyhint="search" autocomplete="off" oninput="queueSearch(this,event.isComposing)" oncompositionend="queueSearch(this)" aria-label="${t('搜索', 'Search')}" placeholder="${t('餐厅、场合或菜名', 'Venue, occasion or dish')}" value="${esc(current().p.searchText ?? q)}"><button type="button" class="plain scan-entry" onclick="go('X03')">${icon('camera')}<span>${t('拍菜单', 'Scan menu')}</span></button></form>`
// Keep the actual input mounted during composition. Typing never opens a
// venue or follows a link. A deliberate submit can still open an exact match.
function openSearch() {
  go('H04')
  document.querySelector('.searchbox input')?.focus({preventScroll:true})
}
let searchTimer
function queueSearch(input,composing=false) {
  clearTimeout(searchTimer)
  const entry=current()
  entry.p.searchText=input.value
  if (composing || entry.id!=='H04') return
  const update=()=>{
    if (current()===entry && input.isConnected && !document.querySelector('dialog[open]'))
      searchNow(input.value,true)
  }
  if (!input.value.trim()) update()
  else searchTimer=setTimeout(update,150)
}
function searchNow(q,preview=false) {
  clearTimeout(searchTimer)
  if (!preview) document.querySelector('.searchbox input')?.blur()
  q = q.trim()
  // Resolve an explicit venue before applying general discovery filters. Never open a pasted URL.
  const link = /https?:\/\//i.test(q)
  const request = parseRequest(link ? q.replace(/https?:\/\/\S+/ig, ' ') : q)
  const match = agentTools.resolve(link ? q : request.words, false)
  const specific = match.venue
  const direct = specific && !match.ambiguous && (link ||
    [specific.name, specific.en, specific.address, ...[specific.name,specific.en].map(label => label?.split(' · ')[0])]
      .some(label => label && agentTools.normalize(label) === match.query) ||
    match.brands.some(v => v.id === specific.id && [v.address, ...(v.area || '').split(' · ')]
      .some(label => label && match.query.includes(agentTools.normalize(label)))))
  // A name with a budget or opening-hours requirement is still a query.
  // The direct shortcut must not skip the price check on Enter.
  const checkConditions=!link&&!!(request.amount||request.km||request.open)
  const openExact = direct && !preview && !s.offline && !checkConditions
  delete current().p.searchText
  const branches = checkConditions?null:direct && cityStores().includes(specific) ? [specific.id] :
    match.ambiguous && (link || match.brands.some(v=>
    [v.name,v.en].some(label=>agentTools.normalize(label.split(' · ')[0])===match.query))) ?
    match.brands.map(v=>v.id) : null
  const params = { q, criteria:request, branches, linkError:link && !specific && !branches }
  if (link && (branches || specific)) request.words = (specific || match.brands[0]).name.split(' · ')[0]
  if (current().id === 'H04') {
    delete current().p.fullSearch
    delete current().p.venueLimit
    delete current().p.guestLimit
    delete current().p.foodLimit
    delete current().p.branchLimit
    delete current().p.editedCriteria
    delete current().p.chosen
    delete current().p.compare
    delete current().p.anchor
    if (preview) current().p.searchText=document.querySelector('.searchbox input').value
    Object.assign(current().p,params)
    // A fast submit can beat the delayed preview. Commit the parent results
    // before pushing the venue so Back cannot show the previous query.
    if (openExact) {
      const parent=current()
      go('D01',{store:specific.id,criteria:request})
      parent.y=0
      return
    }
    render(0)
  } else if (openExact) go('D01',{store:specific.id,criteria:request})
  else go('H04', params)
}
const reasons = new Map()
function discoveryReason(a) {
  if (!reasons.has(a.id)) reasons.set(a.id, computeReason(a))
  return reasons.get(a.id)
}
function computeReason(a) {
  // Read shared menu templates for ranking. Matching free-text tastes must
  // not instantiate every branch menu in the country on each keystroke.
  const rows=sgGuide.rows(a.id)
  const visited=s.meals.some(m=>(store(m.store)?.publicId || m.store)===a.id)
  const hasSavedDish=s.favDishes.some(id=>dish(id)?.store===a.id)
  const hasVote=s.profile.tasting && rows.some(d=>agentTools.memory.preference(d)>0)
  if (!s.profile.taste && !visited && !hasSavedDish && !hasVote)
    return s.favStores.includes(a.id) ? {rank:1,text:t('已加入想吃','On your saved list')} : {rank:0,text:''}
  const limited=hasLimits(null)
  const key=d=>d.id || a.id+'-'+d.token
  const affinity=d=>visited ? journal.affinity({id:key(d)}) : 0
  const local=rows.filter(d=>!d.soldOut && agentTools.memory.preference(d)>=0 &&
    affinity(d)>=0 && (!limited || !dishConflict(null,d)))
  const placeRank=visited ? journal.placeAffinity(a) : 0
  if (placeRank<0) return {rank:-3,text:t('你上次不太喜欢这家店','You marked this place as disliked')}
  const liked=!limited && visited && local.find(d=>affinity(d)>0 && menuPickReason(sgGuide.atVenue(a.id,d)))
  if (liked) {
    const d=sgGuide.atVenue(a.id,liked)
    return {rank:4,dish:d,text:menuPickReason(d)}
  }
  if (placeRank>0) return {rank:3,text:placeRank===1 ? t('你来过不止一次','Visited more than once') : t('你喜欢过这家店','A place you enjoyed')}
  const vote=!limited && hasVote && local.find(d=>agentTools.memory.preference(d)>0)
  if (vote) return {rank:2,dish:sgGuide.atVenue(a.id,vote),text:t('口味测试中喜欢过','Liked in your taste quiz')}
  const saved=!limited && hasSavedDish && local.find(d=>s.favDishes.includes(key(d)) && menuPickReason(sgGuide.atVenue(a.id,d)))
  if (saved) return {rank:2,dish:sgGuide.atVenue(a.id,saved),text:t('已收藏到「想吃」','Saved to Want to try')}
  if (s.favStores.includes(a.id)) return { rank: 1, text: t('已加入想吃','On your saved list') }
  const terms = String(s.profile.taste || '')
    .toLowerCase()
    .split(/[,，、\s]+/)
    .filter(x => x.length>1 && !/^(不|避免|讨厌|avoid|dislike)/i.test(x))
  const about = [a.category,a.categoryEn,...a.specialties].join(' ').toLowerCase()
  const hit = terms.find(x=>about.includes(x) || local.some(d=>
    [d.name,d.en,d.ingredients,d.ingredientsEn].join(' ').toLowerCase().includes(x)))
  return hit
    ? { rank: 1, text: t('你喜欢的', 'You like') + ' · ' + hit }
    : { rank: 0, text: '' }
}
function conversion(value, from = 'SGD', unit = '') {
  if (value == null || !s.currency || s.currency === from) return ''
  const fx = enjoyRates.get(from, s.currency)
  return fx
    ? '<small>≈ <span data-figure-mode="odometer">' +
        esc(money(value * fx.rate, s.currency) + unit) +
        '</span> · ' +
        (fx.cached ? t('缓存 ', 'Cached ') : t('参考汇率 ', 'Reference rate ')) +
        esc(fx.date) +
        '</small>'
    : ''
}
// The same menu evidence explains a choice in the list and in the assistant.
// Personal reasons must stay out of a guest's results and never imply dietary suitability.
function venueAdvice(a, request = {}, guest = false, matches) {
  const scene = requestScene(request)
  const limited = request.restriction || request.mild || (!guest && hasLimits(null))
  const reason = limited || guest ? {} : discoveryReason(a)
  const available = sgGuide.rows(a.id).filter(d => !d.soldOut)
  const visited=!guest && s.meals.some(m=>(store(m.store)?.publicId || m.store)===a.id)
  const eligible = limited ? [] : available.filter(d => guest ||
    (agentTools.memory.preference(d)>=0 &&
      (!visited || journal.affinity({id:d.id || a.id+'-'+d.token})>=0)))
  const main = eligible.find(d => d.signature && ['主食','汤品'].includes(d.category))
  const shareable = d => d.category==='小食' || d.category==='海鲜'
  const shared = eligible.find(d=>d.imageKind==='ai' && shareable(d)) ||
    eligible.find(d=>d.img && shareable(d)) || eligible.find(shareable)
  const needsCompany = scene==='group' || scene==='date'
  const cover = eligible.find(d => a.img && d.img===a.img)
  const matched = matches?.find(d=>eligible.includes(d))
  const selected = matches ? sgGuide.atVenue(a.id,matched) : reason.dish ||
    sgGuide.atVenue(a.id,(needsCompany && cover?.signature && cover) ||
      (needsCompany && shared?.img && shared) || (scene==='solo' && main) ||
      cover || (needsCompany && shared) || eligible[0])
  const budget = request.amount ? enjoyRates.budgetValue(request,a.currency)/(request.per?1:requestGuests(request)) : s.filter.max
  const choices = available.length
  const categoryCount = new Set(available.map(d=>d.category)).size
  let why = reason.dish && reason.dish.id!==selected?.id ? '' : reason.text
  if (!why && limited && choices) why=t('需逐道核对配料','Check ingredients with staff')
  if (!why && a.coverage==='old') why=t('菜单较早，先核价','Check older prices')
  if (!why && selected?.kind==='weight') why=t('称重计价，先问重量','Check weight before ordering')
  if (!why && needsCompany && selected && shareable(selected)) {
    const size = selected.serving?.[2] && t(selected.serving[2],selected.serving[3])
    why = size ? t(size+'，可分食',size+' to share') : t('可分食','Good for sharing')
  }
  if (!why && scene==='solo' && main && selected?.en===main.en) why=t('可单点','Available à la carte')
  if (!why && budget && a.avg!=null && a.avg<=budget) why=t('主餐参考价在预算内','Median main fits your budget')
  if (!why && !choices) why=t('到店可拍菜单','Scan the menu when you arrive')
  if (!why && selected?.serving?.[2]) why=t(selected.serving[2],selected.serving[3])
  if (!why && selected?.serving) why=t(...selected.serving)
  const menuCountOnly = !why && choices>0
  if (menuCountOnly) why=a.highlights ? t('代表菜','Highlights') : t('收录 '+choices+' 项',choices+' menu items')
  return {selected,why,menuCountOnly,rank:reason.rank||0,sceneScore:scene==='solo' ? (main?2:0) :
    needsCompany ? (shared?2:0)+(scene==='group'?Math.min(categoryCount,4)/4:0) : 0}
}
// The review catalogue has a single home currency. Show its rate date once for the list.
function usualBudget() {
  const amount=Number(s.profile.budget)
  return amount>0?enjoyRates.budgetValue({amount,amountCurrency:s.profile.budgetCurrency||'SGD'}):0
}
// Only explicit individual menus belong in the per-guest section. A plate,
// a skewer, a fixed-price group set or a child rate cannot stand for dinner.
function individualMenu(v,r={}) {
  if(!v?.guide)return
  const when=r.when||''
  const day=r.day&&new Date(r.day+'T12:00Z').getUTCDay()
  const weekend=day!=null&&day!==''?day===0||day===6:/周末|weekend/i.test(when)?true:null
  const clock=journalInput.clockOf(when)
  const service=clock?reservation.service(clock):/晚|dinner|evening|night/i.test(when)?'dinner':/午市|午餐|中午|lunch/i.test(when)?'lunch':''
  if(service==='unlisted')return
  const menus=sgGuide.rows(v.id).filter(d=>{
    if(d.category!=='套餐'||!(d.price>0)||d.soldOut||!/\b(?:1|per) pax\b/i.test(d.spec)||/儿童|child|kids/i.test(d.spec+d.name))return false
    if(weekend===true&&/工作日|周一至五|weekday/i.test(d.spec))return false
    if(weekend===false&&/周末|weekend/i.test(d.spec))return false
    if(service&&/下午场/.test(d.spec))return false
    return !service||!guides.period(d)||guides.period(d)===service
  })
  return menus.sort((a,b)=>a.price-b.price)[0]
}
function individualPrice(v,menu){
  const amount=guides.get(v.id)?guides.cost(menu):money(menu.price,'SGD',true)
  const period=guides.period(menu)
  const slot=/下午场/.test(menu.spec)?t('下午场','Afternoon'):period==='lunch'?t('午餐','Lunch'):period==='dinner'?t('晚餐','Dinner'):''
  return [slot,guides.isVeg(menu)?t('素食','Vegetarian'):'',t('每位 '+amount+' 起','From '+amount+' per guest')].filter(Boolean).join(' · ')
}
function individualSection(places,criteria,link=''){
  if(!places.length)return ''
  const title=t('按位套餐','Per-guest menus')
  return '<section class="guest-results"><div class="between result-title" id="result-guest" tabindex="-1"><h2>'+title+' · '+places.length+'</h2>'+link+'</div>'+
    '<small class="venue-basis">'+t('按每位起价筛选，税费与供应时段请向分店核实。','Filtered by starting price per guest. Check fees and hours.')+'</small>'+
    resultsPage(places,'guestLimit',v=>{
      const menu=individualMenu(v,criteria),service=guides.period(menu)
      const open=jump('D01',{store:v.id,criteria,salonService:service,featured:[menu.token]})
      return btn('<span class="salon-print">'+pic(menu.img||v.img)+'</span><span class="grow"><b>'+esc(name(v))+
        '</b><small>'+esc(individualPrice(v,menu))+'</small></span>'+icon('next'),open,'line salon-result')
    })+'</section>'
}
function venueBasis() {
  const fx = enjoyRates.get('SGD',s.currency)
  return '<small class="venue-basis">'+t('价格和营业时间以分店为准','Check prices and hours with the branch')+
    (fx ? ' · '+(fx.cached ? t('缓存汇率 ','Cached rate ') : t('参考汇率 ','Rate '))+esc(fx.date) : '')+'</small>'
}
function venuePhoto(a,d) {
  // A restaurant's editorial cover may illustrate its tasting menu. An
  // unrelated menu item must never stand in for a named dish.
  if (!d || (a?.img?.startsWith('images/salon-') && d.category==='套餐')) return menuPhoto(a)
  return menuPhoto(d)
}
function venue(a,layout,matches) {
  const request = current().id === 'H04' ? current().p.criteria : null
  const {selected:d,why,menuCountOnly} = venueAdvice(a,request || {},false,matches)
  const saved = s.favStores.includes(a.id)
  const open = jump('D01',request ? {store:a.id,criteria:request} : {store:a.id})
  const distance = !Number.isFinite(a.distance) ? '' : locatedCity===s.city ? a.distance+' km' :
    t('距市中心 ', 'From centre ')+a.distance+' km'
  const hours = a.open==null ? '' : a.guide || request?.when ? a.hours : a.open ? t('营业中','Open') : t('休息中','Closed')
  const fx = enjoyRates.get(a.currency,s.currency)
  const converted = fx && a.avg != null ? ' ≈ <span data-figure-mode="odometer">'+esc(money(a.avg*fx.rate,s.currency,true))+'</span>' : ''
  const area = areaName(a.area)
  const location = [a.guide && (name(a).includes(area) || area===t('新加坡','Singapore')) ? '' : esc(area),
    distance && '<span data-figure-mode="odometer">'+esc(distance)+'</span>',esc(hours)].filter(Boolean)
  const featured=layout==='poster'
  const offer=matches && d && a.guide && d.category!=='套餐'
  const info = '<strong>'+esc(featured?cinema.restaurant(a):name(a))+'</strong>'+
    '<small class="venue-price">'+esc(featured?cinema.branch(a):catName(a))+(offer ? '' : ' · '+averagePrice(a)+converted)+
    (a.highlights?t(' · 仅招牌菜',' · Highlights only'):'')+
    (s.filter.sort==='rating' && a.rating!=null ? ' · <b class="score">★ '+a.rating+'</b>' : '')+'</small>'+
    (location.length ? '<small class="venue-location">'+location.join(' · ')+'</small>' : '')
  const photo = venuePhoto(a,d)
  const hasMenu = a.coverage!=='none'
  const action = d ? jump('D03',{store:a.id,dish:d.id}) : hasMenu ? open : jump('X03',{store:a.id})
  const dishLabel = d ? [name(d),offer && sgGuide.portion(d).spec].filter(Boolean).join(' · ') :
    hasMenu ? t('查看菜单','View menu') : t('拍菜单','Scan menu')
  const dishPrice=offer ? '<span class="offer-price">'+esc(displayPrice(d))+conversion(d.price,a.currency,priceUnit(d))+'</span>' : ''
  const detail = !hasMenu && !d ? t('暂无菜单','No menu') :
    a.guide && (menuCountOnly || (saved && why===t('已加入想吃','On your saved list'))) ? '' : why
  return '<article class="venue" data-motion-key="venue-'+a.id+'">'+
    '<button class="photoBtn" aria-label="'+esc([offer && dishLabel,name(a),a.guide && photo?.label].filter(Boolean).join(' · '))+
    '" onclick="'+esc(offer ? action : open)+'">'+
    (photo ? (a.guide ? guideThumbnail(photo.src,photo.kind,photo.label,'','foodshot') :
      pic(photo.src,'foodshot')+'<span class="origin">'+esc(photo.label)+'</span>') : '<span class="venue-no-art">'+icon('food')+'</span>')+
    '</button><div>'+btn(info,open,'detailBtn')+
    ib('heart',saved?t('取消收藏','Unsave'):t('收藏','Save'),"favorite('store',"+arg(a.id)+')','saveBtn '+(saved?'saved':''))+
    btn('<span>'+esc(dishLabel)+'</span>'+dishPrice+(detail ? '<span class="why"> · '+esc(detail)+'</span>' : ''),
      action,'dishJump')+'</div></article>'
}
function dishRow(d) {
  const photo =
    window.menuPhoto?.(d) ||
    (!window.menuPhoto && d.img ? { src: d.img, label: '' } : null)
  return btn(
    (photo?.kind==='ai' ? '<span class="search-photo">'+
      guideThumbnail(photo.src,photo.kind,photo.label,'','thumb')+'</span>' : pic(photo?.src)) +
      '<span class="grow">' +
      '<b>'+esc(name(d))+'</b>'+
      (d.ambiguousName && d.en!==name(d)?'<small>'+esc(d.en)+'</small>':'')+
      '<small>'+esc([sgGuide.portion(d).spec,name(store(d.store))].filter(Boolean).join(' · '))+'</small></span>'+
      '<span class="price">'+displayPrice(d) +
      conversion(d.price, store(d.store)?.currency, priceUnit(d)) +
      '</span>',
    jump('D03', { store: d.store, dish: d.id }),
    'line search-dish',
  )
}
function clearDiscoveryFilters() {
  const { sort } = s.filter
  s.filter = sort ? { sort } : {}
  s.selected = ''
  s.bounds = null
  render(0)
}
function filterChips(sortLabel) {
  const f = s.filter
  const chip = (k, text, value = true) =>
    `<button class="chip${f[k] ? ' on' : ''}" aria-pressed="${!!f[k]}" onclick="filterSet('${k}',${f[k] ? 'false' : value})">${esc(text)}</button>`
  const category = cityStores().find(v => v.category === f.cat)
  const controls = sortLabel
    ? '<button class="chip" aria-label="'+esc(t('筛选','Filters')+' · '+cityName())+'" onclick="go(\'H02\')">'+
      icon('filter')+' '+esc(cityName())+'</button>'+btn(esc(sortLabel)+' ⌄','chooseOrder()','chip')
    : btn(icon('filter')+' '+t('筛选', 'Filters'),"go('H02')",'chip')+btn(esc(cityName())+' ⌄',"go('H02')",'chip')
  return controls +
    (f.district ? chip('district',areaName(f.district)+' ×') : '') +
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
  if (k==='district') s.bounds=null
  if (k === 'guests' && ((v > 1 && s.filter.scene === 'solo') || (v === 1 && ['group','date'].includes(s.filter.scene)))) delete s.filter.scene
  if (k === 'scene' && v === 'solo') s.filter.guests=1
  if (k === 'scene' && v && v !== 'solo' && s.filter.guests===1) delete s.filter.guests
  s.filter[k] = v
}
function filterSet(k, v) {
  if(k==='district' && current().id==='H02')delete current().p.districtQuery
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
function filtered(guests = s.filter.guests, scene = s.filter.scene, includeMenus=false) {
  const f = s.filter
  const list = cityStores().filter(
    (a) =>
      (!s.offline || locallyAvailable(a.id)) &&
      (!f.saved || savedPlaceIDs().has(a.id)) &&
      (!f.district || a.area===f.district) &&
      (!f.cat || a.category === f.cat) &&
      (!f.open || a.open) &&
      (!f.max || (a.avg!=null && a.avg <= +f.max) || (includeMenus&&a.avg==null&&individualMenu(a)?.price<=+f.max)) &&
      (!f.km || (Number.isFinite(a.distance) && a.distance <= +f.km)) &&
      fitsScene(a, scene) &&
      fitsScene(a, guests === 1 ? 'solo' : guests >= 3 ? 'group' : '') &&
      (!f.local || localPicks.has(a.id)) &&
      (!f.match || discoveryReason(a).rank > 0),
  )
  list.sort((a, b) =>
    f.sort === 'rating'
      ? b.rating - a.rating
      : f.sort
        ? (a[f.sort]??Infinity) - (b[f.sort]??Infinity)
        : Number(!!b.open) - Number(!!a.open) ||
          discoveryReason(b).rank - discoveryReason(a).rank ||
          (scene ? venueAdvice(b,{scene}).sceneScore-venueAdvice(a,{scene}).sceneScore : 0) ||
          (locatedCity===s.city ? (a.distance??Infinity)-(b.distance??Infinity) : 0),
  )
  // Keep explicit distance and price ordering intact. In the default feed,
  // show a different restaurant before a second branch of the same chain.
  if (f.sort==='distance') {
    // Unmapped branches tie at the end, not as a long run of one chain.
    const firstUnknown=list.findIndex(v=>!Number.isFinite(v.distance))
    return firstUnknown<0 ? list : list.slice(0,firstUnknown).concat(brandsFirst(list.slice(firstUnknown)))
  }
  if (f.sort || !list.some(x=>x.guide)) return list
  return brandsFirst(list)
}
function brandsFirst(list) {
  const seen = new Set(), first = [], other = []
  for (const venue of list) {
    const brand=venue.brand || venue.id
    if (seen.has(brand)) other.push(venue)
    else { seen.add(brand); first.push(venue) }
  }
  return first.concat(other)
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
  // Refresh silently. Only a direct location action may request permission.
  const start = () => {
    if (document.hidden) return
    document.removeEventListener('visibilitychange',start)
    if (discoveryMap()) locateCity(false,true)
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
  for (const place of sampleStores) place.distance = Number.isFinite(place.lat) && Number.isFinite(place.lng)
    ? +kmBetween(origin, place).toFixed(1) : undefined
}
refreshDistances('')
const venueDistance = v => locatedCity === 'sg' && Number.isFinite(v.distance) ? v.distance + ' km' : ''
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
  if (current().id==='H02' && c!==s.city)delete current().p.districtQuery
  if (c!==s.city || !manual) delete s.filter.district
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
    target.animate([{backgroundColor:'#2447d032'}, {backgroundColor:'transparent'}],{duration:450})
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
  const from=historyV2.at(-2)
  const label=t('查看结果','Show results')
  if (from?.id==='H04' && from.p.q) return label
  const map=from?.id==='H03'
  const rows=filtered().filter(v=>(!map || Number.isFinite(v.lat)) && inside(v,s.bounds))
  return label+' · '+rows.length
}
function resetFilters() {
  if(current().id==='H02')delete current().p.districtQuery
  const before={filter:{...s.filter},bounds:s.bounds,selected:s.selected}
  const changed=!!s.bounds || Object.values(s.filter).some(Boolean)
  s.filter={}
  s.bounds=null
  s.selected=null
  render()
  if (changed) toast(t('已重置筛选','Filters reset'),()=>{Object.assign(s,before);render()})
}
function slideFilter(input) {
  const key = input.name, n = +input.value, section = input.closest('section')
  updateFilter(key, n || '')
  const label = n ? filterRanges[key].text(n) : t('不限','Any')
  figures.write(section.querySelector('output'),label)
  // Keep the selected value in the category rail in sync while dragging,
  // without replacing the slider under the finger.
  const tab = document.querySelector('.filter-rail [data-key="'+key+'"]')
  const detail = tab.querySelector('small')
  tab.dataset.applied = String(!!n)
  if (!n) detail?.remove()
  else {
    const value = detail || document.createElement('small')
    if (!detail) {
      value.dataset.figureMode = 'slide'
      tab.append(value)
    }
    figures.write(value,label)
  }
  input.setAttribute('aria-valuetext', label)
  for (const b of section.querySelectorAll('button')) b.setAttribute('aria-pressed', +b.value === n)
  figures.write(document.querySelector('.filter-apply button'),filterResultLabel(),'count')
}
function searchDistricts(input){
  current().p.districtQuery=input.value
  const terms=input.value.trim().toLowerCase().split(/\s+/)
  const section=input.closest('section')
  let count=0
  for(const b of section.querySelectorAll('.chip')){
    b.hidden=!!(b.value&&!terms.every(word=>b.value.toLowerCase().includes(word)))
    if(b.value&&!b.hidden)count++
  }
  section.querySelector('[role=status]').hidden=count>0
}
pages.H02 = (p = {}) => {
  const f = s.filter, all = ['', t('不限', 'Any')]
  const sections = []
  function group(key,label,options,lead = '') {
    const value = key === 'city' ? s.city : f[key] || ''
    const range = filterRanges[key]
    const shown = range && value ? range.text(value) : all[1]
    const input = range ? `<output data-figure-mode="slide">${shown}</output></h2>
      <input type="range" name="${key}" aria-label="${label}" aria-valuetext="${shown}"
       min="0" max="${range.max}" step="${range.step}" value="${value || 0}"
       oninput="slideFilter(this)" onchange="render()">` : '</h2>'
    const choices = options.map(([v,text]) => {
      const action = key === 'city' ? 'changeCity('+arg(v)+')' : "filterSet('"+key+"',"+arg(v)+")"
      const hide=key==='district' && v && p.districtQuery && !p.districtQuery.toLowerCase().trim().split(/\s+/).every(x=>String(v).toLowerCase().includes(x))
      return `<button class="chip" value="${esc(v)}" aria-pressed="${v === value}" ${hide?'hidden':''} onclick="${esc(action)}">${esc(text)}</button>`
    }).join('')
    const selected=options.find(([v])=>v===value)?.[1] || shown
    sections.push({key,label,detail:value&&key!=='city'?selected:'',html:`<section data-section="${key}"><h2>${label}${input}${lead}<div class="chips">${choices}</div></section>`})
  }
  const denied = locationIssue==='denied'
  const locateLabel = locating ? t('定位中…','Locating…')
    : denied ? t('去设置开启定位','Enable location in Settings')
    : locatedCity === s.city && !s.manualCity ? t('当前定位 · ','Located · ')+cityName()
    : t('使用当前位置','Use my location')
  group('city',t('地区','Area'),[['sg',t('新加坡','Singapore')],['kl',t('吉隆坡','Kuala Lumpur')],['tokyo',t('东京','Tokyo')]],
    `<button class="plain filter-locate" onclick="${denied?'locationSettings()':'locateCity()'}" ${locating?'disabled':''}>
      ${icon('center')}${esc(locateLabel)}</button>` +
    (locationIssue==='outside' ? '<small>'+outsideMessage()+'</small>' : '')+
    '<small>'+t('目录仅收录新加坡 '+sgGuide.venues.length+' 家门店。其他城市可拍照或输入菜单。',
      'The directory covers '+sgGuide.venues.length+' places in Singapore. Scan or type a menu in other cities.')+'</small>')
  const districts=districtOptions()
  if(districts.length)group('district',t('街区','District'),[all,...districts],districts.length>12?
    '<label class="district-query">'+icon('search')+'<input type="search" aria-label="'+
    t('搜索街区','Find district')+'" placeholder="'+t('搜索街区','Find district')+'" value="'+esc(p.districtQuery||'')+
    '" oninput="searchDistricts(this)"></label><small role="status" hidden>'+t('没有匹配的街区','No matching districts')+'</small>':'')
  group('cat',t('菜系','Cuisine'),[all,...new Map(cityStores().map(a => [a.category,catName(a)]))])
  for (const [key,label] of [['guests',t('人数','Guests')],['km',t('距离','Distance')],['max',t('主餐参考价上限','Median main up to')]]) {
    const range = filterRanges[key]
    group(key,label,[all,...range.picks.map(n => [n,range.text(n)])],
      key === 'km' && distanceNote() ? '<small>'+distanceNote()+'</small>' : '')
  }
  group('open',t('营业状态','Hours'),[all,[true,t('营业中','Open now')]])
  group('scene',t('场合','Occasion'),[all,...Object.entries(sceneNames())])
  if (f.match || cityStores().some(v => discoveryReason(v).rank > 0))
    group('match',t('个人偏好','Preferences'),[all,[true,t('符合个人偏好','Matches my preferences')]])
  group('sort',t('排序','Sort'),[['',t('综合','Default')],['distance',t('距离','Distance')],['avg',t('价格','Price')]])
  const symbols={city:'map',district:'directions',cat:'food',guests:'people',km:'compass',max:'wallet',open:'clock',scene:'calendar',match:'heart',sort:'filter'}
  const rail = sections.map(({key,label,detail}) =>
    `<button data-key="${key}" data-applied="${!!f[key]}" aria-label="${esc(label)}" aria-current="${key === (p.section || 'city')}" onclick="showFilterSection('${key}')">${icon(symbols[key])}<span>${label}</span>${detail?'<small'+(filterRanges[key]?' data-figure-mode="slide"':'')+'>'+esc(detail)+'</small>':''}</button>`).join('')
  return title(t('城市与筛选','City & filters'),btn(t('重置','Reset'),'resetFilters()', 'plain')) +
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
  return current().id === 'H03'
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
    '<p>' + t('地图暂不可用', 'Map unavailable') + '</p>' +
    (mapFallback && !s.offline ? btn(t('重试', 'Retry'), 'mapFallback=false;resetNativeMap()', 'plain') :
      discoveryMap() && cityStores().length ? btn(t('选择街区','Choose district'),'chooseDistrict()','plain') : '') + '</div>'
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
function focusVenue(id,move=true) {
  if (move && mapSession && s.selected !== id) nativeMaps.postMessage({ action: 'focus', session: mapSession.session, id })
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
  // Filtering the list must not drag a user's map to the first result.
  focusVenue(selected.dataset.motionKey.slice('venue-'.length),results.classList.contains('map-deck')&&!current().areaApplied)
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
  ['avg', t('主餐价格', 'Main price')],
]
function chooseOrder() {
  choose(t('餐厅排序', 'Sort restaurants'), discoveryOrders().map(([key, label]) =>
    [label + (key === (s.filter.sort || '') ? '  ✓' : ''), () => filterSet('sort', key)]))
}
pages.H03 = (p = {}) => {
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

  const list = filtered().filter(a => Number.isFinite(a.lat) && inside(a, s.bounds))
  const sortLabel = discoveryOrders().find(([key]) => key === (s.filter.sort || ''))?.[1] || discoveryOrders()[0][1]
  const results = list.map(v=>venue(v)).join('') || empty(s.city !== 'sg'
    ? t('这座城市还没有收录门店。可以直接拍菜单。', 'No venues in this city yet. Scan a menu instead.')
    : t('当前范围没有符合条件的门店', 'No places match in this area')) + (hasDiscoveryFilters() ? btn(t('清除筛选和范围', 'Clear filters and area'), 's.filter={};s.bounds=null;s.selected=null;render(0)', 'primary') : '') + line(t('调整城市或筛选', 'Change city or filters'), "go('H02')") + line(t('直接拍菜单', 'Scan a menu'), "go('X03')")
  const search = `<div class="discovery-head"><div class="map-return">${ib('back',t('返回','Back'),'back()')}${searchBar()}</div><div class="rail">${filterChips()}</div></div>`
  const nearby = `<div class="between browse-title">
    <h1>${locatedCity === s.city ? t('附近餐厅', 'Nearby') : t('探索餐厅', 'Restaurants')} <small>${list.length}</small></h1>
    ${btn('<span>'+sortLabel+' ⌄</span>'+icon('filter'), 'chooseOrder()', 'plain sort-order')}${ib('bell', t('消息', 'Messages'), "go('H05')", s.messages.some(m=>!m.read) ? 'has-unread' : '')}
  </div>`
  const notices = (list.length && !s.offline ? venueBasis() : '') +
    (!s.manualCity && !locating && locationIssue==='outside' ?
      '<p class="muted">'+outsideMessage()+'</p>' : '') +
    ((s.filter.km || s.filter.sort === 'distance') && distanceNote() ? '<p class="muted">'+distanceNote()+'</p>' : '') +
    (list.length>0 && list.length<3 && (s.filter.km || s.filter.district)
      ? btn(t('扩大搜索范围','Widen search area'), "delete s.filter.district;filterSet('km',0)", 'chip widen-area') : '') +
    (s.bounds ? btn(t('清除地图范围', 'Clear map area'), 's.bounds=null;render()', 'chip') : '') +
    (s.offline ? '<p class="kicker">' + t('已保存在本机 · 营业状态和价格可能变化', 'Saved on device · Hours and prices may change') + '</p>' : '')
  const resumeMeal = ''
  return mapSheet.view({ list, results, search, nearby, notices, resumeMeal })
}

// Parse only supported criteria. Unrecognised food terms remain visible and editable.
function parseRequest(raw) {
  const input = raw.normalize('NFKC').replace(/我们俩|我俩/g,'2人')
  const date=journalInput.calendar(input,localPlanDay(),true)
  const noDate=date.raw?input.replace(date.raw,' '):input
  const clock=noDate.match(/(?:(?:早上?|中午|晚上?|下午|晚餐|午餐)\s*)?(?:[一二两三四五六七八九十]{1,3}点半?|\d{1,2}(?:点半?|:\d\d(?:\s*(?:am|pm))?|\s*(?:am|pm)))/i)?.[0]||''
  const mealSlot=noDate.replace(clock,' ').match(/(?:午市|晚市|午餐(?!肉|套餐)|晚餐(?!套餐)|中午|傍晚|晚上|\b(?:lunch|dinner|evening|night)\b)/i)?.[0]||''
  const when=[date.raw,mealSlot,clock].filter(Boolean).join(/[\da-z]/i.test(date.raw+mealSlot)?' ':'')
  const quiet = /安静|聊天|quiet/i.test(input)
  const economy = /不要太贵|别太贵|不太贵|便宜点|实惠|affordable|inexpensive/i.test(input)
  const text = scanMoney.spoken(noDate.replace(clock,' ').replace(mealSlot,' '))
  const party = text.match(/(\d+)\s*(?:(?:个|位|名)?(?:大人?|成人)|adults?)\s*(?:[,，、和加+&]|带着?|and|with)?\s*(\d+)\s*(?:(?:个|位|名)?(?:小朋友|小孩?|儿童|孩子)|kids?|children|child)/i)
  let terms = party ? text.replace(party[0], (+party[1] + +party[2]) + '人') : text
  const price = scanMoney.budget(terms)
  if (price) terms = terms.replace(price.raw,' '+price.value+' SGD ')
  const request = parseCriteria(terms)
  if (price) request.amountCurrency = price.currency
  if (party) Object.assign(request,{explicitCount:true,count:+party[1] + +party[2],children:+party[2]})
  request.when = when
  if(date.day)request.day=date.day
  if(date.uncertain||date.day&&date.day<localPlanDay())request.dateUnconfirmed=true
  request.quiet = quiet
  request.economy = economy
  request.words = request.words
    .replace(/今晚|晚上|今天|明天|想要|希望|不要太贵|别太贵|不太贵|便宜点|实惠|要安静|安静|改成|改为|换成|切换到|改吃|换吃|只看|再看|换个口味|能聊天|聊聊天|找家|找个|找店|去哪吃|吃什么|^[要想]|[，、！]|\b(?:quiet|tonight|affordable|inexpensive|at)\b/gi,' ').trim()
  return request
}

function parseCriteria(raw) {
  const limits = []
  // Separate quantities first so a restriction cannot swallow a neighbouring budget.
  const q = raw.toLowerCase()
    .replace(/\btotal\s+budget\b/g,'budget')
    .replace(/\b(?:table\s+)?for\s+(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,3})\b(?!\s*(?:people|pax|guests?|persons?|km|sgd|usd|dollars?))/g,'$1 guests')
    .replace(/(\d+(?:\.\d+)?\s*(?:个?人(?!均)|位))(?=[^,\s])/g,'$1 ')
    .replace(/(总预算|预算|人均|每人)(?=\s*\d)/g,' $1')
    .replace(/不吃辣(?!椒)|不要辣(?!椒)|no spice\b/g,'不辣')
    .replace(/有1位\s*(?=[^,\s]+过敏)/g,'')
    .replace(/(?:我|有人)?(?:不能吃|不能碰|不吃|不要放|不加|忌食|忌口[:：]?)\s*[^,。!?\s]+|[^,。!?\s]+过敏|纯素(?:食)?|素食|清真|无麸质|\b(?:vegan|vegetarian|halal|kosher|gluten[- ]free|(?:avoid|allergic to|no)\s+[a-z]+(?: nuts)?)\b/g, value => {
      limits.push(value.trim())
      return ' '
    })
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
    four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  }
  const party = q.match(
    /(\d+|[一两二三四五六七八九十]|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:个?人(?!均)|位|people|pax|guests?|persons?)/,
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
  let amountValue = Number(amount?.[1] || amount?.[2] || 0)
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
  // Only interpret a bare amount when it is the sole term left after a party size.
  const inferred = !!party && !amount && !distance && /^\d{1,5}(?:\.\d{1,2})?$/.test(rest) && +rest > 0
  if (inferred) {
    amountValue = +rest
    rest = ''
  }
  return {
    inferred, restriction:limits.join(' · '),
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
  if(k==='when'){
    const d=journalInput.calendar(v,localPlanDay(),true)
    r.day=d.day
    r.dateUnconfirmed=d.uncertain||!!(d.day&&d.day<localPlanDay())
  }
  if (k==='words') current().p.branches = null
  if (k==='scene') {
    if (v==='solo') Object.assign(r,{explicitCount:true,count:1,children:0})
    else if (v && requestGuests(r)===1) Object.assign(r,{explicitCount:false,count:defaultGuests,children:0})
  }
  if (k==='count') {
    if (r.children>v) r.children=v
    r.explicitCount = true
    if ((r.scene==='solo' && v!==1) || (r.scene!=='solo' && v===1)) r.scene=''
  }
  if (k === 'amount' || k === 'per') r.inferred = false
  current().p.editedCriteria = true
  delete current().p.searchText
  render(0)
  document.querySelector('.searchbox input').value = ''
}
function editRequest(k, label) {
  const r = current().p.criteria
  const numeric = !['words','when'].includes(k),
    count = k === 'count'
  picker.innerHTML =
    '<form onsubmit="event.preventDefault();applyRequest(this)"><div class="between"><h2>' +
    esc(label) +
    '</h2>' +
    ib('close', t('关闭', 'Close'), 'picker.close()') +
    '</div>' +
    (k==='amount' ? '<select name="budgetUnit" aria-label="'+t('预算币种','Budget currency')+'" required>'+
      (r.amountCurrency==='?' ? '<option value="" selected disabled>'+t('请选择币种','Choose currency')+'</option>' : '')+
      enjoyRates.codes.map(code=>'<option'+(code===(r.amountCurrency || 'SGD')?' selected':'')+'>'+code+'</option>').join('')+
      '</select>' : '') +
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
        (count ? 'required max="100"' : '')
      : 'type="search"') +
    ' value="' +
    esc(count ? requestGuests(r) : r[k] || '') +
    '">' +
    '<div class="between">' +
    (count
      ? ''
      : '<button type="button" class="plain" onclick="this.form.elements.criterion.value=&quot;&quot;;applyRequest(this.form)">' +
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
  if (k==='amount') current().p.criteria.amountCurrency = +value ? form.elements.budgetUnit.value : undefined
  picker.close()
  changeRequest(k, ['words','when'].includes(k) ? value : Number(value))
}
const sceneNames = () => ({
  date: t('约会', 'Date night'),
  solo: t('独自用餐', 'Solo'),
  group: t('聚餐', 'Group'),
})
const fitsScene = (a, v) =>
  !v || (v==='date'||v==='group') && !!guides.get(a.id) || (a.guide ? (v==='solo' ? !['jumbo','lab','kek'].includes(a.brand) :
    v==='date' ? ['coco','candle','violet','lab','jumbo','dtf','shack'].includes(a.brand) :
    !['咖啡茶点','甜品店','快餐'].includes(a.category) && sgGuide.rows(a.id).length+s.extraDishes.filter(d=>d.store===a.id).length>=4) :
  {
    date: ['bay', 'jumbo', 'coconut'],
    group: ['bay', 'jumbo', 'din', 'branch'],
    solo: ['song', 'stall', 'coconut', 'bay'],
  }[v]?.includes(a.id))
const localPicks = new Set(sgGuide.venues.filter(v=>['新加坡菜','马来菜','娘惹菜'].includes(v.category) ||
  v.specialties.includes('新加坡菜')).map(v=>v.id))
function chooseSearchScene() {
  choose(t('用餐场合','Occasion'), [['',t('不限','Any')],...Object.entries(sceneNames())]
    .map(([id,label])=>[label,()=>changeRequest('scene',id)]))
}
function requestControls(r) {
  const edit = (k, label, value) => {
    const text=['count','amount','km'].includes(k)?
      '<span data-figure-key="request-'+k+'" data-figure-mode="slide">'+esc(value)+'</span>':esc(value)
    return btn(text + ' ' + icon('edit'), 'editRequest(' + arg(k) + ',' + arg(label) + ')', 'chip')
  }
  const remove = (k, value) => btn(esc(value) + ' ×', "changeRequest('" + k + "',false)", 'chip')
  return (
    '<div class="chips request">' +
    (r.explicitCount || r.amount ? edit('count', t('人数', 'Guests'), partyText(requestGuests(r))) : '') +
    (r.amount || r.explicitCount || current().p.editedCriteria ? edit(
      'amount',
      t('用餐预算', 'Meal budget'),
      r.amount ? (r.amountCurrency==='?' ? r.amount+t(' · 选币种',' · Currency') : money(r.amount,r.amountCurrency)) : t('不限预算', 'Any budget'),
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
    (r.when ? edit('when', t('用餐时间','Meal time'), r.when) : '') +
    (r.words ? edit('words', t('关键词', 'Keywords'), r.words) : '') +
    (r.open ? remove('open', t('营业中', 'Open now')) : '') +
    (r.scene ? btn(sceneNames()[r.scene]+' ⌄', 'chooseSearchScene()', 'chip') : '') +
    (r.quiet ? remove('quiet',t('安静','Quiet')) : '') +
    (r.economy ? remove('economy',t('低价优先','Lower price first')) : '') +
    (r.local ? remove('local', t('当地特色', 'Local picks')) : '') +
    (r.restriction ? remove('restriction', r.restriction + t(' · 待确认',' · verify')) : '') +
    (r.mild ? remove('mild', t('不辣 · 待确认', 'Mild · verify')) : '') +
    btn(t('更多筛选', 'Filters'), "go('H02')", 'chip') +
    '</div>'
  )
}
const hasDiscoveryFilters = () => !!s.bounds || Object.entries(s.filter).some(([key, v]) => key !== 'sort' && v)
function requestGuests(r) {
  if (r.explicitCount) return r.count
  if (r.scene==='solo') return 1
  if (r.scene && s.filter.guests===1) return defaultGuests
  return s.filter.guests || defaultGuests
}
function requestScene(r) {
  if (r.scene) return r.scene
  if (r.explicitCount && r.count===1) return 'solo'
  return r.explicitCount && s.filter.scene==='solo' ? '' : s.filter.scene
}
function searchMatches(r, visibleDishes=Infinity) {
  const local = enjoyRates.budgetValue(r)
  const matches=new Map()
  if (local == null) return {limit:null,food:[],foodCount:0,hits:[],allHits:[],guestMenus:[],matches}
  const limit = local / (r.per ? 1 : requestGuests(r))
  const normalize = x=>x.toLowerCase().replace(/[’‘']/g,'')
  const query = normalize(r.words).trim()
  const terms = query.split(/\s+/).filter(Boolean)
  const match = (x,keys=terms) => {
    const text=normalize(x)
    return keys.every(k=>text.includes(k))
  }
  const artKey = query && dishArt.identity({en:query})
  const guests = r.explicitCount || r.scene ? requestGuests(r) : s.filter.guests
  // An exact cuisine request describes the restaurant. A dish with the
  // word "seafood" in its title does not turn every café into a seafood shop.
  const isCuisine = a => [a.category,a.categoryEn].some(x=>x?.toLowerCase()===query)
  const cuisine = a => isCuisine(a) || a.specialties.some(x=>x.toLowerCase()===query)
  const categoryOnly = !!query && cityStores().some(a=>a.guide ? isCuisine(a) : cuisine(a))
  const ceiling=Math.min(limit||Infinity,+s.filter.max||Infinity)
  const candidates = filtered(guests, requestScene(r),true).filter(
    (a) =>
      (!categoryOnly || cuisine(a)) && inside(a, s.bounds) &&
      (!r.km || (Number.isFinite(a.distance) && a.distance <= r.km)) &&
      (ceiling===Infinity || (a.avg!=null ? a.avg<=ceiling : individualMenu(a,r)?.price<=ceiling)) &&
      (!r.open || a.open) &&
      (!r.local || localPicks.has(a.id)),
  )
  const offers=[], seen=new Set(), menus=new Map(), keys=new Map()
  // A broad search can hit thousands of menu entries. Search a shared menu
  // once, keep the exact total, and give IDs only to dishes being displayed.
  let hits=candidates.filter(a=>{
    if (!terms.length) return true
    const about=[a.name,a.en,a.area,a.address,a.category,a.categoryEn,...a.specialties].join(' ')
    const menu=sgGuide.rows(a.id)
    let result=menus.get(menu)
    if (!result) {
      const brand=a.guide && [a.guide.zh,a.guide.en].map(normalize).find(k=>query.includes(k))
      const rest=brand && query.replace(brand,' ').trim()
      if (rest && !keys.has(rest)) keys.set(rest,dishArt.identity({en:rest}))
      const localKey=rest ? keys.get(rest) : artKey
      const names=rest ? rest.split(/\s+/) : terms
      const dishes=menu.filter(d=>match(d.name+' '+d.en,names) || (localKey && d.artKey===localKey))
      // Rank shared templates once. Do not assign a different branch's
      // prices or item IDs, even when the offers list deduplicates them.
      const relevance=d=>([normalize(d.name),normalize(d.en)].includes(rest || query)?8:d.artKey===localKey?4:0)+
        (d.img?2:0)+(d.price!=null?1:0)
      if (dishes.length>1) dishes.sort((a,b)=>relevance(b)-relevance(a))
      result={dishes, combinations:new Map()}
      menus.set(menu,result)
      if (visibleDishes) for (const d of dishes) {
        const signature=[a.brand,d.en,d.spec,d.price].join('|')
        if (seen.has(signature)) continue
        seen.add(signature)
        // Exact names beat partial matches. For ties, prefer a quoted price
        // and a matching photo. Preserve the directory's order otherwise.
        const exact=normalize(d.en)===query || normalize(d.name)===query
        const rank=(exact?8:d.artKey===localKey?4:0)+(d.price!=null?2:0)+(d.img?1:0)
        offers.push({venue:a.id,d,rank})
      }
    }
    if (result.dishes.length) {
      matches.set(a.id,result.dishes)
      return true
    }
    if (match(about)) return true
    // Terms may span an address, a brand and one dish. All dish terms
    // must still describe the same menu item.
    if (terms.length<2) return false
    const location=normalize(about)
    const missing=terms.filter(word=>!location.includes(word))
    if (missing.length===terms.length) return false
    const key=missing.join(' ')
    if (!result.combinations.has(key))
      result.combinations.set(key,menu.filter(d=>match(d.name+' '+d.en,missing)).sort((a,b)=>!!b.img-!!a.img))
    const combined=result.combinations.get(key)
    if (combined.length) matches.set(a.id,combined)
    return combined.length>0
  })
  if (r.economy) hits.sort((a,b)=>(a.avg??Infinity)-(b.avg??Infinity))
  else if (visibleDishes && matches.size && !s.filter.sort && !locatedCity && !r.km && !s.filter.km) {
    // Keep explicit ranking and nearby searches intact. For a dish query,
    // lead with illustrated matches before variations without a photograph.
    const hasPhoto=v=>!!matches.get(v.id)?.[0]?.img
    hits.sort((a,b)=>hasPhoto(b)-hasPhoto(a))
    if (hits.some(v=>v.guide)) hits=brandsFirst(hits)
  }
  if (!s.filter.sort) offers.sort((a,b)=>b.rank-a.rank)
  const foodRange=(start,end)=>offers.slice(start,end).map(({venue,d})=>sgGuide.atVenue(venue,d))
  // Keep the main list contract stable for median-based filtering. The
  // advisor can match both groups, while search labels each price basis.
  const allHits=hits
  const guestMenus=ceiling===Infinity?[]:allHits.filter(a=>a.avg==null)
  if(guestMenus.length)hits=allHits.filter(a=>a.avg!=null)
  return {limit,food:foodRange(0,visibleDishes),foodRange,foodCount:offers.length,hits,allHits,matches,guestMenus}

}
// Only the current screen retains its result arrays. Keep the amount already
// shown on the navigation entry, so Back can restore the same scroll offset.
const resultStream=(()=>{
  const queries=new WeakMap(),batches=new Map()
  let observer,controller
  function begin(y){
    observer?.disconnect()
    controller?.abort()
    batches.clear()
    const page=current(),p=page.p
    if(page.id==='H04'){
      const key=JSON.stringify([p.q,p.editedCriteria&&p.criteria,s.city,s.filter,s.bounds,s.offline])
      const previous=queries.get(p)
      queries.set(p,key)
      if(previous!=null&&previous!==key){
        delete p.venueLimit
        delete p.branchLimit
        delete p.foodLimit
        page.y=0
        return 0
      }
    }
    return y
  }
  function tail(field,count,step,total,draw){
    if(count>=total)return ''
    batches.set(field,{count,step,total,draw})
    return '<div data-result-tail="'+field+'" aria-hidden="true" style="height:1px;pointer-events:none"></div>'
  }
  function observe(){
    if(!batches.size)return
    const page=current()
    controller=new AbortController()
    const {signal}=controller
    function append(node){
      if(signal.aborted||current()!==page||!node.isConnected)return
      const field=node.dataset.resultTail,batch=batches.get(field)
      if(!batch)return
      const {count,step,total,draw}=batch
      const end=Math.min(total,count+step)
      // A fast flick may reach the new end before another intersection
      // sample. Re-arm for each batch, even if the tail never left view.
      observer.unobserve(node)
      node.insertAdjacentHTML('beforebegin',draw(count,end))
      page.p[field]=batch.count=end
      if(end===total){
        batches.delete(field)
        node.remove()
      }else if(field!=='foodLimit')observer.observe(node)
    }
    observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting)append(entry.target)
    },{root:document,rootMargin:'0px 0px 420px 0px'})
    for(const node of document.querySelectorAll('#app [data-result-tail]')){
      if(node.dataset.resultTail!=='foodLimit'){
        observer.observe(node)
        continue
      }
      // Dishes precede the places section and can already fit on screen.
      // Extend them only while reading down, never above a jump to Places.
      let last=scrollY,loadedAt=last,jumping=false
      document.getElementById('result-places')?.addEventListener('focus',()=>{jumping=true},{signal})
      const read=()=>{
        const down=scrollY>last
        last=scrollY
        if(!down){jumping=false;loadedAt=Math.min(loadedAt,scrollY);return}
        // Ignore the few pixels of residual momentum after submitting a
        // search. A reader must actually advance before another dish batch.
        if(jumping||!node.isConnected||scrollY-loadedAt<48)return
        const y=node.getBoundingClientRect().top
        if(y>innerHeight*.35&&y<innerHeight+160){
          loadedAt=scrollY
          append(node)
        }
        if(!node.isConnected)window.removeEventListener('scroll',read)
      }
      const fillShortPage=()=>{
        if(signal.aborted||!node.isConnected||document.documentElement.scrollHeight>innerHeight+48)return
        append(node)
        if(node.isConnected)requestAnimationFrame(fillShortPage)
      }
      requestAnimationFrame(fillShortPage)
      window.addEventListener('resize',fillShortPage,{signal})
      window.addEventListener('scroll',read,{signal,passive:true})
    }
  }
  return {begin,observe,tail}
})()
function resultsPage(rows, field, draw, step = 18) {
  const count=Math.min(rows.length,current().p[field]||step)
  const range=(start,end)=>rows.slice(start,end).map(draw).join('')
  return range(0,count)+resultStream.tail(field,count,step,rows.length,range)
}
// Adjacent matches can use one illustration. The target and the displayed
// price always belong to the individual branch and serving in that row.
function foodGroup(rows) {
  const sections=[]
  for (const d of rows) {
    const image=menuPhoto(d), last=sections.at(-1)
    if (image && last && d.artKey && d.artKey===last.d.artKey && image.src===last.image?.src)
      last.rows.push(d)
    else sections.push({image,d,rows:[d]})
  }
  const groups=sections.map(({image,d,rows})=>{
    if (rows.length===1) return dishRow(d)
    const same=rows.every(x=>name(x)===name(d))
    return '<section class="dish-offers">'+
      '<header>'+cinema.art(image,'',false)+cinema.credit(image)+
      (same?'<h3>'+esc(name(d))+'</h3>':'')+'</header>'+
      rows.map(x=>{
        const venue=store(x.store)
        const detail=[same?'':name(x),x.ambiguousName && x.en!==name(x)?x.en:'',sgGuide.portion(x).spec].filter(Boolean).join(' · ')
        return btn('<span class="grow"><b>'+esc(name(venue))+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+
          '</span><span class="price">'+displayPrice(x)+conversion(x.price,venue.currency,priceUnit(x))+'</span>'+icon('next'),
          jump('D03',{store:x.store,dish:x.id}),'line search-dish')
      }).join('')+'</section>'
  }).join('')
  return groups
}
function foodResults(rows,total,foodRange) {
  // Use identical group boundaries after a visit so row heights stay stable.
  const step=5
  let html=''
  for(let i=0;i<rows.length;i+=step)html+=foodGroup(rows.slice(i,i+step))
  return html+resultStream.tail('foodLimit',rows.length,step,total,(start,end)=>foodGroup(foodRange(start,end)))
}
// Saving a place updates its recommendation score. Respect new filter
// membership, but keep the cards in place for this visit and query only.
const resultOrders=new WeakMap()
function orderedPlaces(p,list) {
  const key=JSON.stringify([p.q,p.criteria,s.city,s.filter,s.bounds,s.offline,locatedCity,locationVersion])
  const last=resultOrders.get(p)
  if (last?.key===key) {
    list.sort((a,b)=>(last.order.get(a.id)??Infinity)-(last.order.get(b.id)??Infinity))
  } else resultOrders.set(p,{key,order:new Map(list.map((v,i)=>[v.id,i]))})
  return list
}
function directory(p) {
  if(s.city!=='sg'&&!cityStores().length)return '<div class="directory-filters">'+btn(icon('filter')+' '+esc(cityName()),"go('H02')",'chip')+'</div>'+
    empty(t(cityName()+'暂无门店目录。可以直接用菜单点菜。','No directory for '+cityName()+' yet. Start with a menu.'))+
    line(t('直接拍菜单','Scan menu'),"go('X03')",'camera')+
    line(t('输入菜单','Enter menu'),"go('X03');cam.writeMenu()",'edit')+
    line(t('查看新加坡餐厅','Browse Singapore'),"changeCity('sg');render(0)",'food')
  const list=orderedPlaces(p,filtered().filter(v=>inside(v,s.bounds)))
  const slots=s.filter.max?filtered(undefined,undefined,true).filter(v=>v.avg==null&&inside(v,s.bounds)):[]
  // Keep filtered or sorted results in a single ranked list. On entry only,
  // the first illustrated places occupy a shelf instead of repeating below.
  const featured=!hasDiscoveryFilters() && !s.filter.sort ? list.slice(0,4).filter(v=>v.guide && v.img &&
    venuePhoto(v,venueAdvice(v).selected)) : []
  const picks=cinema.shelf('places',t('餐厅精选','Featured restaurants'),featured.map(v=>venue(v,'poster')).join(''))
  const label=discoveryOrders().find(([key])=>key===(s.filter.sort || ''))?.[1] || t('排序','Sort')
  const more=hasDiscoveryFilters() ? '<div class="between"><strong data-result-count>'+t(list.length+' 家餐厅',list.length+(list.length===1?' restaurant':' restaurants'))+
    '</strong>'+btn(t('清除筛选','Clear filters'),'clearDiscoveryFilters()','plain')+'</div>' : ''
  const distance=s.filter.sort==='distance' && list.length ?
    list.some(v=>Number.isFinite(v.distance)) ? distanceNote() : t('这些门店暂无距离信息','Distances unavailable for these places') : ''
  return '<div class="directory-filters">'+filterChips(label)+'</div>'+more+
    (distance?'<small class="venue-basis">'+distance+'</small>':'')+
    individualSection(slots,{})+
    (list.length ? venueBasis()+picks+resultsPage(list,'venueLimit',v=>featured.includes(v)?'':venue(v)) : slots.length?'':
      empty(s.filter.open?t('未找到确认营业的门店。可关闭「营业中」查看营业时间未知的餐厅。','No confirmed open venues. Turn off Open now to include unknown hours.'):
        t('当前条件下没有收录的餐厅。','No matching restaurants.')))+
    (s.city!=='sg' ? line(t('查看新加坡餐厅','Browse Singapore'),"changeCity('sg');render(0)",'food') : '')
}
pages.H04 = (p) => {
  if (p.anchor) {
    const d = dish(p.anchor)
    if (d)
      return showComparison(relatedDishes(d))
  }
  const q = (p.q || '').trim(),
    base = title(t('搜索', 'Search'), !q && s.city==='sg' && !s.offline && nativeMaps && !rehearsal ?
      ib('map',t('查看有坐标的餐厅','Map available locations'),"go('H03')") : '') + searchBar(p.editedCriteria ? '' : q)
  if (s.offline && !cityStores().some(a => locallyAvailable(a.id)))
    return (
      base +
      empty(
        t(
          '本机暂无可搜索的门店，可直接拍菜单。',
          'No saved venues here. Scan a menu instead.',
        ),
      ) +
      line(t('查看想吃','View saved'), "root('S01',{shelf:'want'})") +
      line(t('直接拍菜单','Scan menu'), "go('X03')", 'camera') +
      line(t('返回已有菜单', 'Continue a saved table'), "go('L01')")
    )
  if (!q) return base+(s.city==='sg' && !p.all && !s.offline && !hasDiscoveryFilters() && !s.filter.sort && !s.bounds ?
    concierge.directory():directory(p))
  const r = (p.criteria ??= parseRequest(q))
  if (p.linkError) return base +
    empty(t('链接里没有可匹配的门店。请粘贴店名或地址。','No matching place in this link. Enter its name or address.')) +
    line(t('输入店名','Enter place name'), "document.querySelector('.searchbox input').select()", 'search') +
    line(t('直接拍菜单','Scan menu'), "go('X03')", 'camera')
  const selected=!p.fullSearch&&!p.editedCriteria&&!p.compare&&!p.branches&&concierge.results(q,r)
  if (selected) return base+selected
  if (p.branches) {
    const matches = new Set(p.branches)
    const branches = filtered().filter(v=>matches.has(v.id) && inside(v,s.bounds))
    const exact=p.branches.length===1 && branches[0]
    if (exact?.guide && exact.img) {
      const photo=menuPhoto(exact)
      const meta=[catName(exact),averagePrice(exact)].join(' · ')
      return base+btn(cinema.art(photo)+cinema.credit(photo)+
        '<strong>'+esc(name(exact))+'</strong><span>'+esc(meta)+'</span>'+
        '<span class="exact-menu">'+t('看菜单','View menu')+icon('next')+'</span>',
        jump('D01',{store:exact.id,criteria:r}),'branch-choice exact-place')+
        line(exact.address,'venueMapLinks('+arg(exact.id)+')','map')
    }
    return base + '<h2>'+t('选择分店','Choose a branch')+'</h2>' +
      (s.offline ? '<p class="muted">'+t('仅搜索已保存的门店','Saved venues only')+'</p>' : '') +
      (branches.length ? '' : empty(t('当前筛选下没有分店','No branches match the filters'))+
        btn(t('清除筛选','Clear filters'),'clearDiscoveryFilters()','chip'))+
      resultsPage(branches,'branchLimit',v => btn(icon('map')+'<span class="grow">'+
        esc(v.area && !name(v).includes(areaName(v.area)) ? name(v)+' · '+areaName(v.area) : name(v))+'<small>'+
        [esc(v.address),venueDistance(v) && '<span data-figure-mode="odometer">'+esc(venueDistance(v))+'</span>'].filter(Boolean).join(' · ')+'</small></span>'+icon('next'),
        jump('D01',{store:v.id,criteria:r}),'line branch-choice')) +
      line(t('换个店名','Try another place'), "document.querySelector('.searchbox input').select()", 'search')
  }
  const { limit, food, foodRange, foodCount, hits, matches, guestMenus } = searchMatches(r,p.compare ? Infinity : p.foodLimit || 5)
  if (limit == null) return base + requestControls(r) + empty(enjoyRates.budgetWarning(r))
  if (p.compare) return showComparison(food)
  const jumpBetween=food.length>2 && hits.length>0
  const jumpButton=(id,label)=>btn('<span data-result-count>'+esc(label)+'</span>'+icon('next'),'experience.jumpTo("'+id+'")','plain result-link')
  return (
    base +
    (s.offline ? '<p class="muted">'+t('仅搜索已保存的门店，营业状态和价格可能变化。','Saved venues only. Hours and prices may change.')+'</p>' : '') +
    (r.explicitCount || r.amount || r.km || r.open || r.scene || r.local || r.mild || r.restriction || r.when || r.quiet || r.economy || p.editedCriteria
      ? requestControls(r) : '') +
    (r.when || r.quiet ? '<p class="muted check-at-venue">'+esc([
      r.when && t('请确认 '+r.when+' 是否营业','Check hours for '+r.when),
      r.quiet && t('安静程度需向店家确认','Ask the restaurant about noise levels'),
    ].filter(Boolean).join(' · '))+'</p>' : '') +
    (hasDiscoveryFilters()
      ? btn(t('清除筛选和范围 ×', 'Clear filters and area ×'), 'clearDiscoveryFilters()', 'chip inherited-filters')
      : '') +
    ((r.km || s.filter.km || s.filter.sort === 'distance') && distanceNote() ? '<p class="muted">'+distanceNote()+'</p>' : '') +
    (limit && (!r.per || r.amountCurrency && r.amountCurrency!=='SGD')
      ? '<p class="muted">' + t('主餐中位价 ≤ ', 'Median main ≤ ') + '<span data-figure-key="main-limit" data-figure-mode="slide">'+money(limit)+'</span></p>'
      : '') +
    (r.inferred ? '<p class="muted">'+t('暂按总预算估算，可切换为人均。','Assuming a total budget. Switch to per person if needed.')+'</p>' : '') +
    (r.mild || r.restriction || s.profile.avoid
      ? '<p class="caution">' +
        t(
          '口味和忌口仍需逐道确认。以下结果只匹配可核对的找店条件。',
          'Check spice and dietary restrictions dish by dish. Results match venue criteria only.',
        ) +
        '</p>'
      : '') +
    (food.length ? '<div class="between result-title" id="result-dishes" tabindex="-1"><h2>'+t('菜品','Dishes')+'</h2>'+
      (jumpBetween ? jumpButton('result-places',t('门店','Places')+' · '+hits.length) : '')+
      (foodCount>1 ? btn(t('对比菜品','Compare dishes'),jump('H04',{...p,compare:true}),'plain') : '')+
      '</div>'+foodResults(food,foodCount,foodRange) : '') +
    (hits.length < 3 && (s.bounds || s.filter.district || s.filter.km || r.km) ?
      btn(t('扩大搜索范围','Widen search area'), 's.bounds=null;s.selected=null;delete s.filter.district;delete s.filter.km;changeRequest("km",0)', 'chip widen-area') : '') +
    individualSection(guestMenus,r,hits.length?jumpButton('result-places',t('门店','Places')+' · '+hits.length):'')+
    (hits.length
      ? '<div class="between result-title" id="result-places" tabindex="-1"><h2>' + t('门店', 'Places') + ' · ' + hits.length +
        '</h2>'+(jumpBetween ? jumpButton('result-dishes',t('菜品','Dishes')+' · '+foodCount) :
          guestMenus.length?jumpButton('result-guest',t('按位套餐','Per-guest menus')+' · '+guestMenus.length):'')+'</div>' +
        (s.offline ? '' : venueBasis()) + resultsPage(orderedPlaces(p,hits),'venueLimit',v=>venue(v,'',matches.get(v.id)))
      : guestMenus.length?'':empty(s.offline ? t('已保存的门店中没有匹配结果','No matches in saved places') : t('没有符合条件的餐厅', 'No matches. Edit the criteria or scan a menu.')) +
        (r.words&&r.explicitCount?btn(t('仅保留人数和预算','Keep party and budget'),"changeRequest('words','')",'chip'):'') +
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
