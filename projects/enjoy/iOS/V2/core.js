const pages = {},
  key = !rehearsal ? 'enjoy.review.v2' :
    window.enjoyAtlas === true ? 'enjoy.rehearsal.atlas.v2' : 'enjoy.rehearsal.v2',
  uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
// Keep local menu processing separate from the public review API. A public
// web deployment must never receive the reader's private camera roll.
const macMenu=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&
  document.querySelector('meta[name=enjoy-local-menu]')?.content==='mac'
if(macMenu)window.enjoyMenuTranslation=window.enjoyFX=true
async function deviceRequest(message){
  if(!macMenu)return window.webkit.messageHandlers.enjoyMedia.postMessage(message)
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),message.action==='read'?44000:14500)
  try{
    const result=await fetch('/api/device',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
      headers:{'Content-Type':'application/json','X-Enjoy-Client':'1'},body:JSON.stringify(message),signal:controller.signal})
    if(!result.ok)throw Error('Local service unavailable')
    return await result.json()
  }finally{clearTimeout(timer)}
}
let storageBlocked = false, libraryRevision = null, libraryConflict = false
function readState() {
  try {
    libraryRevision=localStorage.getItem(key)
    const data = privatePhotos.decode(libraryRevision ?? '{}')
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error()
    // Keep surviving records readable without normalising damaged input back
    // over its original bytes. A later reload can pick up a repaired library.
    const record=x=>x&&typeof x==='object'&&!Array.isArray(x)
    function array(o,k,valid){
      if(!(k in o))return
      if(!Array.isArray(o[k])){delete o[k];storageBlocked=true;return}
      const rows=o[k].filter(valid)
      if(rows.length!==o[k].length){o[k]=rows;storageBlocked=true}
    }
    const text=x=>typeof x==='string'
    const items=x=>Array.isArray(x.items)&&x.items.every(record)
    for(const k of ['tables','meals','templates'])
      array(data,k,x=>record(x)&&items(x)&&(k!=='meals'||text(x.date)))
    const pages=x=>Array.isArray(x.shots)&&x.shots.every(shot=>record(shot)&&
      Array.isArray(shot.rows)&&shot.rows.every(record))
    array(data,'formDrafts',x=>record(x)&&text(x.id)&&record(x.value)&&
      (!x.id.startsWith('scan-review:')||pages(x.value)))
    array(data,'captureDrafts',x=>record(x)&&text(x.id)&&pages(x))
    array(data,'extraStores',x=>record(x)&&(!x.scan||record(x.scan)&&pages(x.scan)))
    for(const k of ['lists','messages','people','plans','extraDishes','contributions'])
      array(data,k,x=>record(x)&&(k!=='plans'||text(x.date))&&(k!=='lists'||Array.isArray(x.stores)&&Array.isArray(x.dishes)))
    for(const k of ['favStores','favDishes','seenAwards','ignored','hiddenLikes'])array(data,k,text)
    for(const k of ['profile','filter','community','reviewOrigins','publicOrigins']){
      if(k in data&&!record(data[k])){delete data[k];storageBlocked=true}
    }
    if(data.community){
      const c=data.community
      for(const k of ['follows','likes'])array(c,k,text)
      array(c,'posts',x=>record(x)&&text(x.id)&&text(x.dish)&&text(x.text)&&Array.isArray(x.photos)&&x.photos.every(text))
      for(const k of ['posts','follows','likes'])c[k]??=[]
      for(const k of ['comments','drafts']){
        if(k in c&&!record(c[k])){delete c[k];storageBlocked=true}
        c[k]??={}
      }
      for(const id of Object.keys(c.comments))array(c.comments,id,text)
      for(const [id,draft] of Object.entries(c.drafts)){
        if(!record(draft)||!text(draft.text)||!Array.isArray(draft.photos)||!draft.photos.every(text)){
          delete c.drafts[id]
          storageBlocked=true
        }
      }
    }
    return data
  } catch {
    // Never replace an unreadable library with an empty one.
    storageBlocked = true
    return {}
  }
}
let s = {
  lang: navigator.language.startsWith('zh') ? 'zh' : 'en',
  offline: false,
  appearance: 'cinema',
  user: '',
  profile: { avoid: '', taste: '' },
  people: [],
  tables: [],
  active: '',
  meals: [],
  favStores: [],
  favDishes: [],
  ignored: [],
  hiddenLikes: [],
  formDrafts: [],
  captureDrafts: [],
  plans: [],
  lists: [],
  templates: [],
  contributions: [],
  messages: [],
  extraStores: [],
  extraDishes: [],
  city: 'sg',
  filter: {},
  ...readState(),
}
// Retire old review switches without deleting meals, plans, profiles or menus.
// A previous map search is not a location preference.
delete s.bounds
delete s.viewport
delete s.selected
if (!s.manualCity) s.city = 'sg'
// Older profiles stored their budget in the then-preferred currency.
for (const profile of [s.profile, ...s.people]) {
  if (profile.budget && !profile.budgetCurrency) profile.budgetCurrency = s.currency || 'SGD'
}
if (!s.currency && window.enjoyCurrency) s.currency = window.enjoyCurrency
delete s.map // Retire the old list/map preference without touching filters or saved places.
s.offline = false
s.messages = s.messages.filter(m => !m.sample && !['M02','M05','S04'].includes(m.route) &&
  !['聚餐邀请已过期', '查看用餐计划', '记下刚吃过的菜'].includes(m.name))
for (const a of [...s.tables, ...s.lists]) {
  if (a.guestView && a.owner !== false) { a.guestView = false; a.actor = '' }
  if (a.pending) { a.pending = 0; delete a.conflicts; delete a.offlineBase }
}
if (!s.langMode || s.langMode === 'system') s.lang = navigator.language.startsWith('zh') ? 'zh' : 'en'
const t = (cn, en) => (s.lang === 'en' ? en : cn),
  esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    ),
  arg = (v) => JSON.stringify(v),
  name = (o) => (o ? t(o.name, o.en || o.name) : '')

// Every amount displayed or split uses the same smallest payable unit.
function moneyScale(code) {
  return code === 'JPY' || code === 'KRW' ? 1 : 100
}
function moneyShare(total, count, code) {
  const scale = moneyScale(code)
  return Math.round(Math.round(total * scale) / count) / scale
}
function moneyInput(code) {
  return moneyScale(code) === 1 ? 'step="1" inputmode="numeric"' : 'step="0.01" inputmode="decimal"'
}
function validPrice(value, code) {
  if (value == null || value === '') return true
  const scale = moneyScale(code)
  return Number.isFinite(+value) && +value >= 0 && Math.round(value * scale) / scale === +value
}
function priceHint(code) {
  return moneyScale(code) === 1
    ? t(code + ' 金额请填非负整数。', 'Enter a nonnegative whole amount in ' + code + '.')
    : t('金额不能为负，最多两位小数。', 'Enter a nonnegative amount with up to two decimals.')
}
// In Singapore the menu uses a single dollar sign. Keep foreign prices
// explicit and identify the local currency once in the restaurant header.
function money(value, currency = 'SGD', compact = false) {
  if (value == null || value === '' || !Number.isFinite(+value)) return t('待询价', 'Ask price')
  const digits = moneyScale(currency) === 1 || (compact && Number.isInteger(+value)) ? 0 : 2
  return (currency === 'SGD' ? '$' : currency + ' ') + Number(value).toFixed(digits)
}
// Use only the values saved with this serving. Editing a menu must not reprice
// calories in a past visit. Never manufacture an interval from a point estimate.
function hasNutritionBasis(item) {
  // Older snapshots did not preserve the portion used to calculate their numbers.
  return !item.noServing && !!item.nutritionBasis
}
function energyFor(items, people=1) {
  let low=0, high=0
  const omitted=[]
  for (const item of items) {
    const range=item.kcalRange
    const from=range ? range[0] : item.kcal
    const to=range ? range[1] : item.kcal
    if (!Number.isFinite(from) || !Number.isFinite(to) || from<0 || to<from ||
        !Number.isFinite(+item.qty) || +item.qty<=0 || !hasNutritionBasis(item)) {
      omitted.push(item)
      continue
    }
    low+=from*item.qty
    high+=to*item.qty
  }
  const known=items.length-omitted.length
  const interval=high>low
  const format=(divisor,digits=0)=> {
    if (!known || !(divisor>0)) return '—'
    return interval ? Math.floor(low/divisor)+'–'+Math.ceil(high/divisor) : (low/divisor).toFixed(digits)
  }
  const total=format(1)
  const label=known && people>0 ?
    t('已计 '+known+'/'+items.length+' 道，均分约 '+format(people)+' kcal/人',
      known+'/'+items.length+' dishes, shared equally ≈ '+format(people)+' kcal each') :
    t('营养数据不足','Nutrition unavailable')
  return {known,omitted,format,total,label}
}
function averagePrice(venue) {
  if (venue.plateFrom && venue.avg==null) {
    const value=money(venue.plateFrom,venue.currency,true)
    return t('每盘 '+value+' 起','From '+value+' per plate')
  }
  if (venue.guide) {
    if (venue.avg!=null) return t('主餐中位价 ','Median main ') + money(venue.avg,venue.currency,true)
    const q=venue.menuQuote
    if (!q) return t('价格待核','Check prices')
    if (q.kind==='partial') return t('部分菜品有标价','Some items priced')
    if (q.kind==='listed') return t('查看菜单价格','Prices on menu')
    const value=money(q.price,venue.currency,true)
    if (q.kind==='stick') return t('每串 '+value+' 起','From '+value+' per skewer')
    if (q.kind==='sushi') return t('寿司 '+value+' 起','Sushi from '+value)
    if (q.kind==='guest') {
      const cost=guides.get(venue.id) ? guides.cost(q) : value
      return q.afternoon ? t('下午场 '+cost+'/位起','Afternoons from '+cost+' pp') :
        t('每位 '+cost+' 起','From '+cost+' per guest')
    }
    return q.size ? t(q.size+' 人套餐 '+value+' 起','Sets for '+q.size+' from '+value) :
      t('套餐 '+value+' 起','Sets from '+value)
  }
  if (venue.currency === 'SGD') return t('人均 ' + venue.avg + ' 新元', 'SGD ' + venue.avg + ' pp')
  return t('人均 ', '') + money(venue.avg, venue.currency, true) + t('', ' pp')
}
function priceUnit(d) {
  if (d.price == null) return ''
  if (d.kind === 'weight') return t(' / 100 克', ' / 100 g')
  if (d.kind === 'buffet') return t(' / 成人', ' / adult')
  return ''
}
function displayPrice(d) {
  if (d.price == null && d.kind === 'market') return t('时价', 'Market price')
  return money(d.price, d.currency || store(d.store)?.currency) + priceUnit(d)
}
// Previously saved venues remain editable even when absent from discovery.
const stores = () => [...sgGuide.venues, ...s.extraStores, ...sgGuide.legacy.filter(v=>
    !sgGuide.venues.includes(v) && locallyAvailable(v.id))],
  dishes = () => [...sampleDishes,...sgGuide.venues.filter(v=>v.guide).flatMap(v=>sgGuide.menu(v.id)),...s.extraDishes],
  store = id => sgGuide.byID.get(id) || s.extraStores.find(x=>x.id===id),
  dish = id => sgGuide.find(id) || s.extraDishes.find(x=>x.id===id),
  menuFor = id => {
    const listed=sgGuide.menu(id)
    if (listed && !s.extraDishes.length) return listed
    const personal=s.extraDishes.filter(d=>d.store===id)
    return listed ? (personal.length ? listed.concat(personal) : listed) : personal
  },
  table = (id = s.active) => s.tables.find((x) => x.id === id)
// The local menu uses lunch before 16:00 and dinner from 16:00, in venue local time.
function plannedPeriod(a) {
  if (!a?.date?.includes('T')) return ''
  return Number(a.date.split('T')[1].slice(0, 2)) < 16 ? 'lunch' : 'dinner'
}
const defaultGuests = 2
function applyMealRequest(a, r) {
  if (r?.explicitCount && r.count > 0 && r.count <= 100) { a.count = r.count; a.countSet = true }
  if (r?.children != null && r.explicitCount) a.children = Math.min(a.count, r.children)
  if (r?.amount && !r.explicitCount && !a.countSet && !a.items.length) a.count = requestGuests(r)
  const local = a.currency || store(a.store)?.currency || 'SGD'
  const amount = enjoyRates.budgetValue(r,local,a)
  if (amount > 0) {
    a.budget = +(amount * (r.per ? a.count : 1)).toFixed(2)
    a.budgetCurrency = r.amountCurrency || local
    a.per = r.per
    a.budgetSet = true
  }
  if (r?.scene && sceneNames()[r.scene]) {
    a.occasion = sceneNames()[r.scene]
    if (!r.explicitCount && !a.countSet && !a.items.length) a.count=requestGuests(r)
  } else if (r?.explicitCount && r.count===1) a.occasion=sceneNames().solo
  else if (r?.explicitCount && a.occasion===sceneNames().solo) a.occasion=''
  if (r?.when) a.requestedTime = r.when
  if (r?.mild || r?.restriction) a.request = [...new Set([a.request,r.mild && t('不辣','Not spicy'),r.restriction].filter(Boolean))].join(' · ')
}
function tableDraft(storeId = '') {
  const a = {
    id: uid(),
    store: storeId,
    items: [],
    count: defaultGuests,
    budget: 0,
    status: 'draft',
    date: '',
    members: [],
    log: [],
    owner: true,
    shared: false,
  }
  // Only a newly created table reached directly from this search inherits the request.
  for (let i = historyV2.length - 1; i >= 0; i--) {
    const { id, p } = historyV2[i]
    const direct = id === 'D01' && p.store === storeId && p.criteria
    if (direct || ['H01','H03','H04'].includes(id)) {
      if (s.filter.scene==='solo') a.count=1
      else if (s.filter.guests) a.count = s.filter.guests
      if (s.filter.scene) a.occasion = sceneNames()[s.filter.scene]
    }
    if (id === 'H04' || direct) {
      applyMealRequest(a, p.criteria)
      break
    }
    if (!['D01','D02','D03'].includes(id) || p.store !== storeId) break
  }
  return a
}
function newTable(storeId) {
  const a = tableDraft(storeId)
  s.tables.unshift(a)
  s.active = a.id
  save()
  return a
}
const total = (a) => a.items.reduce((sum, i) => sum + (+i.price || 0) * i.qty, 0)
function showLibraryConflict(){
  libraryConflict=true
  clearNotice()
  document.getElementById('announcement').textContent=''
  const warning=document.getElementById('storage-warning')
  warning.hidden=false
  warning.innerHTML=t('另一页已更新记录。本页修改尚未保存，请先复制需要保留的内容。','Records changed in another tab. Copy any unsaved work first.')+
    btn(t('查看最新版本','Load latest'),'loadLatestLibrary()')
  return false
}
function loadLatestLibrary(){
  if(confirm(t('重新载入会放弃本页未保存的修改。确定继续？','Reload and discard unsaved changes on this page?')))location.reload()
}
function retryLibrarySave() {
  if (save()) toast(t('已保存到本机','Saved on this device'))
}
const save = (next = s, retry = 'journal.retryMeal()') => {
  if (privatePhotos.pending)return false
  if (next === s) window.tableParty?.sync()
  if (next === s) window.keepFormDraft?.()
  const warning = document.getElementById('storage-warning')
  if (storageBlocked) {
    clearNotice()
    warning.hidden = false
    warning.innerHTML = t('部分记录无法读取。已保留原数据，当前为只读模式。', 'Local records unavailable. Existing data is untouched. Changes will not be saved.') +
      btn(t('重新读取', 'Reload'), 'location.reload()')
    return false
  }
  try {
    // Do not persist the automatic city or the map camera (which can be a GPS fix).
    const {raw:serialized,refs}=privatePhotos.encode({...next,bounds:undefined,viewport:undefined,selected:undefined,
      city:next.manualCity ? next.city : undefined})
    const stored=localStorage.getItem(key)
    // Rendering or polling a background tab must never write its stale library
    // back over a save performed in the foreground.
    if(stored!==libraryRevision&&stored!==serialized)return showLibraryConflict()
    if(stored!==serialized)localStorage.setItem(key,serialized)
    libraryRevision=serialized
    privatePhotos.committed(refs)
    libraryConflict=false
    warning.hidden = true
    return true
  } catch {
    clearNotice()
    document.querySelector('#announcement').textContent = ''
    warning.hidden = false
    const capture = current().id === 'X03' && current().p.shots?.length
    warning.innerHTML = capture
      ? t('菜单还没存好。请保留此页，或缩小照片后重试。', 'Menu not saved. Keep this open or reduce photo size.') +
        btn(t('缩小照片并保存', 'Reduce and save'), 'cam.reducePhotos()')
      : t(
        '修改还没保存。请先不要关闭，检查本机存储后重试。',
        'Changes are unsaved. Keep this open and check device storage.',
      ) + btn(t('重试保存', 'Retry saving'), next === s ? 'retryLibrarySave()' : retry)
    if(privatePhotos.available(next)){
      let attempt=warning.querySelector('button')
      if(capture){
        warning.insertAdjacentHTML('beforeend',btn(t('重试保存','Retry saving'),'retryLibrarySave()'))
        attempt=warning.lastElementChild
      }
      const organize=document.createElement('button')
      organize.textContent=t('整理照片并重试','Move photos and retry')
      organize.onclick=()=>privatePhotos.move(organize,next,attempt)
      warning.append(organize)
    }
    return false
  }
}
const btn = (label, action, cls = '') =>
  `<button class="${cls}" onclick="${esc(action)}">${label}</button>`
const pic = (src, cls = 'thumb') => (src ? `<img class="${cls}" alt="" src="${esc(src)}">` : '')
const glyph = {
  deal:'m7 6 8-2 3 12-8 2zM4 7l-2 10 5 1M18 3l3 16-11 2',
  cloche: 'M2 18h20M4 15a8 8 0 0 1 16 0H4ZM12 7V4m-1.4 0h2.8',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v3m-7 4h3m4-1v1h-1',
  wallet: 'M20 7H5a2 2 0 0 1-.5-4L17 2v5M3 5v13a3 3 0 0 0 3 3h14V7M21 12h-5a2 2 0 0 0 0 4h5ZM16 14h.2',
  flame: 'M13 2c1 6-5 7-3 11 2-1 3-3 3-5 4 3 7 5 6 9a7.5 7.5 0 0 1-14-1C3 10 9 8 8 5l2 2c2-1 3-3 3-5Z',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.3',
  replace: 'M3 7h17m-5-5 5 5-5 5M21 17H4m5-5-5 5 5 5',
  speaker: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  compare: 'M3 5h7v14H3zM14 5h7v14h-7zM6 9h1M17 9h1m-12 4h1m10 0h1',
  restore: 'M3 4v6h6M3 10a9 9 0 1 1 1.8 8',
  cart: 'M2 3h2.6l2.6 12h11.5l2.8-9H5.4M10 20a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0Zm9 0a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0Z',
  cloud: 'M6 19a5 5 0 0 1-1-9.9A7 7 0 0 1 18.7 9 5 5 0 1 1 19 19Z',
  storage: 'M3 13L6 5H18L21 13V19H3ZM3 13H21M7 16H8',
  update: 'M4 10A8 8 0 1 1 5 17M4 4V10H10M12 16V9M9 12L12 9L15 12',
  document: 'M5 3H15L19 7V21H5ZM9 11H15M9 15H15',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9A3 3 0 1 1 14 11L12 13V14M12 17h.1',
  unlock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0m-4 7v3',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  directions: 'M12 2 22 12 12 22 2 12ZM8 15v-4h8m-3-3 3 3-3 3',
  outward: 'M5 19 19 5M6 5h13v13',
  history: 'M3 5v5h5M3 10a9 9 0 1 1 .8 6M12 7v5l3.5 2',
  photo: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 16l5-5 4 4 3-3 6 6M16 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16.5 7.5l-3 6-6 3 3-6Z',
  comment: 'M21 11.5a9 8.5 0 0 1-12.5 7.9L3 21l1.5-5A9 8.5 0 1 1 21 11.5Z',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 15h3',
  minus: 'M5 12h14',
  center:
    'M12 2v4m0 12v4M2 12h4m12 0h4M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  shrink: 'M10 4v6H4m10-6v6h6m0 4h-6v6M4 14h6v6',
  edit: 'm4 16 12-12 4 4-12 12H4Zm10-10 4 4',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  check: 'm5 12 4 4L19 6',

  more: 'M5 12h.2M12 12h.2M19 12h.2',
  rows: 'M4 6h16M4 12h16M4 18h16',
  home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
  list: 'M5 3h14v18l-7-5-7 5Z',
  plus: 'M4 12h16M12 4v16',
  star: 'm12 2 3 7 7 .6-5.4 4.9 1.7 7L12 18l-6.3 3.5 1.7-7L2 9.6 9 9Z',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  heart: 'M20 5c-3-3-6-1-8 1-2-2-5-4-8-1s-2 6 1 9l7 7 7-7c3-3 4-6 1-9Z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  map: 'm2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3Zm7-3v17m6-14v17',
  bell: 'M5 16h14l-1.5-3V9a5.5 5.5 0 0 0-11 0v4ZM10 20q2 2 4 0',
  pages: 'M5 5V3h11v2m-9 3V6h12v12h-2M3 9h12v12H3ZM7 13h4m-4 4h4',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  filter: 'M3 7h5m4 0h9M8 5h4v4H8ZM3 17h9m4 0h5m-9-2h4v4h-4Z',
  spark: 'm10 3 2.5 7 6 2.5-6 2.5-2.5 7-2.5-7-6-2.5 6-2.5ZM19 2v6m-3-3h6',
  people: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21a7 7 0 0 1 14 0M17 5q5 3 0 6m1 4q4 1 4 6',
  food: 'M5 3v7h6V3M8 3v18m11 0V3q-5 3-5 11h5',
  mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4',
  send: 'M12 20V4m-7 7 7-7 7 7',
  share: 'M8 9H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-3M12 15V2m-4 4 4-4 4 4',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  close: 'm6 6 12 12M18 6 6 18',
}
function icon(k) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" class="ic"><path d="${glyph[k] || glyph.next}"/></svg>`
}
const ib = (k, label, action, cls = '') =>
  `<button type="button" aria-label="${esc(label)}" class="plain ${cls}" onclick="${esc(action)}">${icon(k)}</button>`
const destinations = [
    ['H01', 'home', '首页', 'Home'],
    ['F01', 'compass', '发现', 'Discover'],
    ['S01', 'star', '食旅星图', 'Journal'],
    ['M01', 'user', '我的', 'Me']
  ],
  tabs = destinations.map(([id]) => id),
  historyV2 = [{ id: 'H01', p: {} }],
  current = () => historyV2.at(-1)
function title(label, right = '') {
  return tabs.includes(current().id)
    ? `<div class="between"><h1>${label}</h1>${right}</div>`
    : `<header class="topbar">${ib('back', t('返回', 'Back'), 'back()')}<strong class="grow" role="heading" aria-level="1">${journey.heading(label)}</strong>${right}${ib('home', t('回首页', 'Home'), "root('H01')")}</header>`
}
let timer
let noticeAction
function clearNotice() {
  clearTimeout(timer)
  noticeAction = null
  const el = document.querySelector('#notice')
  el.classList.remove('show')
  el.replaceChildren()
}
function toast(msg, action, actionLabel) {
  // Avoid acknowledging a write while the library is still waiting for retry.
  if (!document.getElementById('storage-warning').hidden &&
      /^(已收藏|已取消收藏|已保存|已加入|已添加|已更新|已删除|已为\s|Saved\b|Added\b|Removed\b|Menus selected)/i.test(msg)) return
  const el = document.querySelector('#notice')
  el.textContent = msg
  noticeAction = action
  if (action) {
    const button = document.createElement('button')
    button.textContent = actionLabel || t('撤销', 'Undo')
    button.onclick = () => {
      if (noticeAction !== action) return
      clearNotice()
      action()
    }
    el.append(button)
  }
  clearTimeout(timer)
  el.classList.add('show')
  timer = setTimeout(() => {
    el.classList.remove('show')
    timer = setTimeout(() => (el.textContent = ''), motion.reduce.matches ? 0 : 180)
  }, action ? 7000 : 2200)
}
function render(y = scrollY) {
  y=resultStream.begin(y)
  reasons.clear()
  transitions.before()
  plating.before()
  plating.tone()
  experience.before()
  const { id, p } = current(),
    tab = tabs.includes(id),
    bar = document.querySelector('#tabs')
  document.documentElement.lang = s.lang
  document.body.dataset.screen = id
  document.body.classList.toggle('tabbed', tab)
  document.body.classList.toggle('cinema', id==='H01' && !p.state)
  const html =
    (s.offline
      ? `<div class="offline">${t('离线 · 仅本机内容', 'Offline · On this device')}</div>`
      : '') + journal.renderPage(pages[id],p)
  // The advisor opens a dialog over the current page and never joins tab history.
  const advisor = document.getElementById('advisor-action')
  document.getElementById('page-controls').hidden = bar.hidden = advisor.hidden = !tab
  if (tab && advisor.lang !== s.lang) {
    advisor.lang = s.lang
    advisor.title = t('打开餐饮顾问', 'Ask the concierge')
    advisor.setAttribute('aria-label', t('餐饮顾问', 'Concierge'))
    advisor.querySelector('span').textContent = t('问问 ENJOY', 'Ask ENJOY')
  }
  duo.sync(false)
  const nav = tab ? destinations.map(([v, glyph, zh, en]) => {
    const label = t(zh, en)
    const selected = v === id ? 'aria-current="page" class="selected"' : ''
    return `<button type="button" aria-label="${label}" ${selected} onclick="openTab('${v}')">${icon(glyph)}${label}</button>`
  }).join('') : ''
  document.body.classList.toggle('exploring', (discoveryMap() && !p.state) || (id === 'S01' && html.includes('<div class="map-explore journal-map">')))
  cinema.prepare(html, Number(y) || 0)
  motion.draw(document.querySelector('#app'), html, bar, nav, Number(y) || 0)
  community.syncReviews()
  publicReviews.schedule()
  awards.paint()
  foodEarth.sync()
  cinema.restore()
  // Prepare after the first render and on return to a tab with changed local data.
  if(tab)queueMicrotask(window.prepareWelcome)
  if (id==='H01') {
    tonight.sync()
    premieres.restore()
  }
  scanFlow.sync()
  mapSheet.sync()
  syncGoogleMap()
  if (id === 'T02') restoreDiningDraft(table(p.table))
  experience.after()
  journey.rendered()
  scanLens.sync()
  libraryTools.rendered()
  plating.after()
  transitions.after()
  resultStream.observe()
  return save()
}
const positions = {}
const tabState = {}
function openTab(id) {
  // A deliberate new route starts fresh. Switching tabs resumes its own scroll and filters.
  if (id===current().id && historyV2.length===1 && !document.body.classList.contains('exploring')) {
    scrollTo({top:0,behavior:motion.reduce.matches?'instant':'smooth'})
    return
  }
  const resume=id!==current().id && tabState[id]
  root(id,resume || {},resume ? positions[id] : 0)
}
function go(id, p = {}) {
  dishFlight.endRun()
  if (assistant.open) assistant.close()
  if (picker.open) picker.close()
  if (optionsDialog.open) optionsDialog.close()
  clearNotice()
  if (tabs.includes(id)) return root(id, p)
  current().y = scrollY
  if (p.table && table(p.table)) s.active = p.table
  historyV2.push({ id, p })
  render(0)
}
function root(id, p = {}, offset) {
  dishFlight.endRun()
  if (assistant.open) assistant.close()
  clearNotice()
  if (picker.open) picker.close()
  if (optionsDialog.open) optionsDialog.close()
  if (historyV2.length === 1) positions[current().id] = scrollY
  else positions[historyV2[0].id] = historyV2[0].y || 0
  const prev = historyV2[0]
  if (['H01','F01','S01'].includes(prev.id)) tabState[prev.id] = prev.p
  // The Home shortcut and the tab bar should return to the same card.
  if(id==='H01' && !p.state && !p.focus && tabState.H01?.deck){
    const {deck,focus,budgetKey,previousPick}=tabState.H01
    p={...p,deck,focus,budgetKey,previousPick}
  }
  historyV2.splice(0, historyV2.length, { id, p })
  render(offset ?? (['F01','S01'].includes(id) ? 0 : positions[id] || 0))
}
function back() {
  const layer=experience.topDialog()
  if (layer) return experience.dismiss(layer)
  if (current().id === 'D01' && current().p.searchOpen) return mn.findDish()
  if (current().id === 'S01' && current().p.findVisits) return journal.closeSearch()
  if (current().id === 'S01' && current().p.earthMap) return journal.closeEarthMap()
  if (current().id === 'X03' && current().p.album) {
    current().p.album = false
    return render()
  }
  clearNotice()
  if (current().id === 'X03' && (current().p.processing || current().p.problem)) return mn.cancelScan()
  if (historyV2.length < 2) return root('H01')
  returnTo(historyV2.length-2)
}
function returnTo(index) {
  dishFlight.endRun()
  if (!Number.isInteger(index) || index<0 || index>=historyV2.length-1) return
  clearNotice()
  const [departed]=historyV2.splice(index+1)
  if (current().p.table && table(current().p.table)) s.active = current().p.table
  render(current().y || 0)
  window.restoreAdvice?.(departed,current())
}
function favorite(kind, id) {
  const a = kind === 'store' ? s.favStores : s.favDishes
  const i = a.indexOf(id)
  if (i < 0) a.push(id)
  else a.splice(i, 1)
  // Updating the heart alone leaves the dish explanation and filtered lists stale.
  if (!render()) return
  if (i < 0) toast(t('已收藏到「想吃」', 'Saved to Want to try'))
  else toast(t('已取消收藏', 'Removed from favourites'), () => {
    if (!a.includes(id)) a.splice(i, 0, id)
    render()
  })
}
const picker = document.querySelector('#picker')
const optionsDialog = document.querySelector('#options')
const assistant = document.querySelector('#assistant')
let choices = []
function choose(label, rows) {
  choices = rows
  picker.innerHTML =
    `<div class="between"><h2>${esc(label)}</h2>${ib('close', t('关闭', 'Close'), 'picker.close()')}</div>` +
    rows.map(([l], i) => btn(esc(l), `picker.close();choices[${i}][1]()`, 'line')).join('')
  if (!picker.open) picker.showModal()
}
const activeTables = () => s.tables.filter((a) => a.status !== 'ended' && !a.left)
// Only untouched drafts may be reused. Keep resumption and creation in sync.
function blankVisit(a) {
  return a.status === 'draft' && !a.items.length && !a.date && !a.shared &&
    !a.members?.length && !a.log?.length && !a.countSet && a.count === 2 &&
    !a.budget && !a.budgetSet && !a.request && !a.party?.length && !a.undo?.length &&
    !a.staffNote && !a.companions && !a.limit && !a.localLimit && !a.taste &&
    !hasDiningDraft(a) && !s.plans.some(plan => plan.table === a.id) && canManageTable(a)
}
const recentTables = () =>
  activeTables()
    .filter(a => !blankVisit(a))
    .sort((a, b) => Number(b.id === s.active) - Number(a.id === s.active))
function tableIdentifier(a) {
  if (a.date) return a.date.replace('T', ' ')
  const sameVenue = s.tables.filter(x => x.store === a.store && !x.left && !x.date && x.status === a.status)
  return sameVenue.length > 1 ? '#' + (s.tables.length - s.tables.indexOf(a)) : ''
}
function tableLabel(a) {
  return [
    name(store(a.store)) || t('临时一桌', 'Quick table'),
    tableIdentifier(a),
    partyText(a.count),
    a.items.length ? a.items.length + t(' 道菜', a.items.length===1 ? ' dish' : ' dishes') :
      a.budget ? t('预算 ', 'Budget ') + money(a.budget, store(a.store)?.currency) : '',
  ].filter(Boolean).join(' · ')
}
// A diner who chose “continue” already selected a table. Keep that choice
// through dish details and options, but never carry it across a branch change.
function menuTableId(storeId) {
  for (let n = historyV2.length - 1; n >= 0; n--) {
    const page = historyV2[n]
    if (!['D01', 'D02', 'D03'].includes(page.id) || page.p.store !== storeId) break
    if (page.p.forTable) return page.p.forTable
  }
  return ''
}
function addItem(id, item, onSuccess) {
  const apply = (a) => {
    const allocation=seating.prepare(a,item)
    if(allocation===false)return
    const period = dish(item.dish)?.period
    if (
      period &&
      plannedPeriod(a) &&
      period !== plannedPeriod(a) &&
      !confirm(
        t(
          '这道菜与计划用餐时段不同。仍要保留，稍后向门店确认？',
          'This dish is listed for a different service. Keep it for confirmation?',
        ),
      )
    )
      return
    s.active = a.id
    if (window.beforeAdd?.(a, item) === false) return
    const same = a.items.find(
      (i) =>
        !i.partyMember && i.dish === item.dish && i.spec === item.spec && i.price === item.price && (i.note || '') === (item.note || ''),
    )
    if(allocation){
      a.items=allocation
      a.preview=null
      a.editing=a.swapping=null
    } else if (same) {
      same.qty += Number(item.qty)
      same.locked = true
    } else a.items.push({ ...item, qty: Number(item.qty) || 1, locked: true })
    const saved = save()
    tonight.trackTable(a)
    // Remember a deliberate destination only for this menu visit.
    if (matches.length > 1) {
      for (let i = historyV2.length - 1; i >= 0; i--) {
        const page = historyV2[i]
        if (!['D01', 'D02', 'D03'].includes(page.id) || page.p.store !== id) break
        page.p.forTable = a.id
      }
    }
    if (typeof onSuccess === 'function') onSuccess(saved)
    if (allocation || !mn.refreshSelection(item.dish)) render()
    if (!saved || !document.getElementById('storage-warning').hidden) return
    const quantity = a.items.reduce((sum, line) => sum + (line.dish === item.dish ? line.qty : 0), 0)
    if(allocation){
      const message=seating.issue(a)||(a.children?
        t('已选 '+seating.adults(a)+' 份成人套餐，儿童费用待确认','Adult menus selected. Check child rates.'):
        t('已为 '+a.count+' 位选好菜单','Menus selected for '+a.count))
      toast(message)
    }
    document.querySelector('#announcement').textContent =
      name(item) + t('，已加入这一桌，共 ' + quantity + ' 份', ', added to table, ' + quantity + ' total')
  }
  const matches = activeTables().filter((a) => a.store === id)
  const pinned = menuTableId(id)
  if (pinned) {
    const a = matches.find((x) => x.id === pinned)
    if (!a)
      return toast(
        t(
          '原桌已结束或无法编辑，请返回重新选桌',
          'The original table is unavailable. Choose another table.',
        ),
      )
    return apply(a)
  }
  if (matches.length > 1)
    return choose(t('加入哪一桌？', 'Which table?'), [
      ...matches.map((a) => [tableLabel(a), () => apply(a)]),
      [t('另开一桌', 'New table'), () => apply(newTable(id))],
    ])
  apply(matches[0] || newTable(id))
}
const jump = (id, p = {}) => `go('${id}',${arg(p)})`
const line = (label, action, k = 'next', sub = '') =>
  btn(
    `${k === 'next' ? '' : icon(k)}<span class="grow">${esc(label)}${sub ? '<small>' + esc(sub) + '</small>' : ''}</span>${icon('next')}`,
    action,
    'line',
  )
const empty = (msg) => `<p class="muted blank">${esc(msg)}</p>`

for (const dialog of [picker, optionsDialog]) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (event.clientY < r.top || event.clientY > r.bottom || event.clientX < r.left || event.clientX > r.right)
      experience.dismiss(dialog)
  })
}
