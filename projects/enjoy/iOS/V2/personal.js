// Journal photos stay separate from menu illustrations and public content.
const journal = (() => {
  const css = `<style>
  .jr { overflow-wrap:anywhere }
  .jr .jblock { margin:0 0 20px; }
  .jr .jblock>h3 { font-size:1.07em; margin:0 0 9px }
  .jr .jbox { background:var(--paper,#fff); color:inherit; padding:15px; border-radius:16px; margin-bottom:12px }
  .jr .jrow { display:flex; align-items:center; gap:12px; padding:13px 0; width:100%; text-align:start; background:transparent; color:inherit; border:none; border-bottom:1px solid #7773; border-radius:0; white-space:normal; min-height:48px }
  .jr .jrow:last-child { border-bottom:0 }
  .jr .jrow span:first-of-type { flex:1; min-width:0 }
  .jr .jrow small,.jr .jcaption { display:block; font-weight:400; line-height:1.5; font-size:.87em; opacity:.73; margin-top:4px }
  .jr .jphoto { width:68px;height:68px;object-fit:cover;border-radius:12px }
  .jr .jhero { width:100%;height:186px;object-fit:cover;border-radius:16px }
  .jr .jgrid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; margin:16px 0 }
  .jr .jgrid strong { display:block; font-size:1.7em; font-variant-numeric:tabular-nums }
  .jr .jfield { display:block; margin:12px 0; font-size:.93em; font-weight:550; min-width:0 }
  .jr .jfield input,.jr .jfield select,.jr .jfield textarea { display:block; width:100%; max-width:100%; box-sizing:border-box; color:inherit; background:transparent; border:1px solid #8887; border-radius:11px; padding:10px; min-height:45px; font:inherit; font-size:max(16px,1em); margin-top:6px }
  .jr .jfield textarea { min-height:88px }
  .jr .jtick { display:flex; align-items:center; gap:10px; min-height:47px; cursor:pointer }
  .jr .jtick input { width:20px;height:20px;flex:none;accent-color:var(--action) }
  .jr .jchoices { display:flex; flex-wrap:wrap; gap:6px; margin:10px 0 }
  .jr .jchoices button { min-height:44px; padding:7px 13px; border-radius:22px; border:1px solid #8886; background:transparent; color:inherit }
  .jr .jchoices button[aria-pressed=true] { background:var(--action);color:var(--on-action);border-color:var(--focus) }
  .jr .pin { background:var(--action);color:var(--on-action) }
  .jr summary { min-height:44px; padding:10px 0; cursor:pointer }
  .jr .jchoices button.primary { background:var(--action);color:var(--on-action) }
  .jr .jbrand { font-weight:800; letter-spacing:.15em; font-size:.85em }
  .jr .jdanger { color:#ff8d82 }
  @media(prefers-color-scheme:dark){.jr .jbox{background:#242425;color:#fff}.jr .jdanger{color:#ff8d82}}
  </style>`
  const uid = () => 'jr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  const copy = (v) => JSON.parse(JSON.stringify(v))
  const today = () => {
    const d = new Date()
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  }
  const catalog = id => store(id)
  const food = id => dish(id)
  const mealName = (m) =>
    m.place || (catalog(m.store) && name(catalog(m.store))) || t('未命名的一顿', 'Untitled meal')
  const cardinal = (list) => [...new Set(list.filter(Boolean))]
  let events = []
  const invoke = (f) => 'journal.run(' + (events.push(f) - 1) + ',this)'
  const run = (i, node) => {
    if (node.isConnected) return events[i]?.(node)
  }
  const action = (label, f, cls = '') => btn(esc(label), invoke(f), cls)
  const cap = (text) => '<div class="jcaption">' + esc(text) + '</div>'
  const box = (html) => '<div class="jbox">' + html + '</div>'
  const block = (label, html) =>
    '<section class="jblock"><h3>' + esc(label) + '</h3>' + html + '</section>'
  const foot = (html) => '<div class="sticky">' + html + '</div>'
  const portrait = (src, cls = 'jphoto') =>
    src ? '<img class="' + cls + '" alt="" src="' + esc(src) + '">' : ''
  const row = (text, sub, f, img = '', symbol = '', counter = '') => {
    const attrs = counter ? ' data-figure-key="'+esc(counter)+'" data-figure-mode="pop"' : ''
    const detail = sub ? '<small'+attrs+'>'+esc(sub)+'</small>' : ''
    return `<button class="jrow" data-symbol="${esc(symbol)}" onclick="${invoke(f)}">${symbol ? icon(symbol) : portrait(img)}<span><b>${esc(text)}</b>${detail}</span><span aria-hidden="true">›</span></button>`
  }
  const choices = (opts, val, f, segmented = false) =>
    '<div class="jchoices">' +
    opts
      .map(
        ([k, l]) =>
          `<button aria-label="${esc(l)}" aria-pressed="${k === val}" onclick="${invoke(() => f(k))}">${!segmented && k === val ? '✓ ' : ''}${esc(l)}</button>`,
      )
      .join('') +
    '</div>'
  const tick = (label, val, f) =>
    `<label class="jtick"><input type="checkbox" ${val ? 'checked' : ''} onchange="${invoke((el) => f(el.checked))}">${esc(label)}</label>`
  const field = (label, val, f, type = 'text', hint = '') => {
    const attrs = `placeholder="${esc(hint)}" oninput="${invoke((el) => f(el.value))}"`
    return `<label class="jfield">${esc(label)}${type === 'area' ? `<textarea ${attrs}>${esc(val ?? '')}</textarea>` : `<input type="${type}" ${attrs} ${type === 'number' ? 'min="0" step="any" inputmode="decimal"' : ''} value="${esc(val ?? '')}">`}</label>`
  }
  const select = (label, opts, val, f) =>
    `<label class="jfield">${esc(label)}<select onchange="${invoke((el) => f(el.value))}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`
  const edit =
    (obj, k, draw = true) =>
    (v) => {
      obj[k] = v
      if (draw) render()
      else save()
    }
  const categoryLabels = () => [
    ['group', t('协作', 'Collaboration')],
    ['plan', t('用餐提醒', 'Reminders')],
    ['saved', t('收藏动态', 'Saved places')],
    ['system', t('系统', 'System')],
  ]
  const mood = () => [
    ['yes', t('喜欢', 'Liked')],
    ['ok', t('一般', 'Okay')],
    ['no', t('不喜欢', 'Disliked')],
  ]
  const repeat = (dish) => [
    ['yes', dish ? t('想再点', 'Order again') : t('愿意再来', 'Visit again')],
    ['no', dish ? t('不再点', 'Skip next time') : t('不再来', 'Would not return')],
  ]
  const placeRating = o =>
    choices(repeat(false), o.again, (k) => edit(o, 'again')(k === o.again ? '' : k)) +
    '<details class="meal-extras"><summary>' +
    esc(mood().find(([k]) => k === o.like)?.[1] || t('评价、手记和照片', 'Rating, notes and photos')) +
    '</summary>' +
    ratingFields(o) + '</details>'
  const ratingFields = o =>
    choices(mood(), o.like, (k) => edit(o, 'like')(k === o.like ? '' : k)) +
    field(t('私人感受', 'Private note'), o.note, edit(o, 'note', false), 'area') +
    photoPicker(o)
  const photoPicker = obj => {
    const choose = invoke(async input => {
      const file = input.files?.[0]
      if (!file) return
      const page = current()
      try {
        const photo = await localPhoto(file, 900)
        if (current() === page) edit(obj, 'photo')(photo)
      } catch {
        toast(t('照片无法读取，请换一张。', 'Cannot read this photo. Choose another.'))
      }
    })
    return (obj.photo ? mn.photo(obj.photo,t('我的照片','My photo'),'','jhero') +
      action(t('移除照片', 'Remove photo'), () => {
        const previous = obj.photo
        edit(obj, 'photo')('')
        toast(t('照片已移除', 'Photo removed'), () => { if (!obj.photo) edit(obj, 'photo')(previous) })
      }) : '') +
      (rehearsal ? action(obj.photo ? t('换一张','Replace photo') : t('添加照片','Add photo'),
        () => rehearsal.pickPhoto(edit(obj,'photo')), 'photo-input') :
      `<label class="photo-input">${icon('camera')}${obj.photo ? t('换一张','Replace photo') : t('添加照片','Add photo')}<input type="file" accept="image/*" onchange="${choose}"></label>`)
  }
  const amount = (v, id) =>
    money(v, catalog(id)?.currency || 'SGD')
  const hasPayment = m => m.paid != null && m.paid !== ''
  const paidUnit = m => m.paidCurrency || m.currency || catalog(m.store)?.currency ||
    (hasPayment(m) ? 'SGD' : s.currency || 'SGD')
  const paymentText = m => money(m.paid,paidUnit(m))
  function refreshPaid(mode='odometer') {
    const output = document.getElementById('paid-reference')
    if (!output) return
    const m = current().p.draft
    figures.write(output,enjoyRates.reference(m.paid,paidUnit(m),{today:true}),mode)
  }
  function paymentField(d) {
    const unit = paidUnit(d)
    const changeAmount = invoke(input => {
      d.paidCurrency = unit
      d.paid = input.value
      save()
      refreshPaid('slide')
    })
    return '<div class="meal-paid"><div class="payment-row"><label for="paid-value">'+t('实付','Paid')+'</label>'+
      '<select aria-label="'+t('实付币种','Payment currency')+'" onchange="'+invoke(el=>edit(d,'paidCurrency')(el.value))+'">'+
      enjoyRates.codes.map(code=>'<option'+(code===unit?' selected':'')+'>'+code+'</option>').join('')+'</select>'+
      '<input id="paid-value" type="number" min="0" '+moneyInput(unit)+' aria-label="'+
      esc(t('实付','Paid')+' · '+unit)+'" value="'+esc(d.paid)+'" placeholder="'+t('选填','Optional')+
      '" oninput="'+changeAmount+'"></div><output id="paid-reference" for="paid-value" class="fx-ref" data-figure-mode="blur">'+
      esc(enjoyRates.reference(d.paid,unit,{today:true}))+'</output></div>'
  }
  const summary = (list, interactive = false) =>
    '<div class="jgrid">' +
    [
      [list.length, t('顿饭', 'Meals')],
      [placeCount(list), t('家店', 'Places')],
      [citiesOf(list).length, t('座城市', 'Cities')],
    ]
      .map(([n, l], index) => {
        const content = '<strong data-figure-key="summary-'+index+'" data-figure-mode="count" data-figure-enter>' + n + '</strong>' + esc(l)
        if (!interactive) return '<div>' + content + '</div>'
        const target = [{ view: 'time' }, { view: 'map' }, { view: 'time', filterOpen: true }][index]
        return (
          '<button class="journal-stat" aria-label="' +
          esc(n + ' ' + l) +
          '" onclick="' +
          invoke(() => {
            root('S01', target)
            scrollTo(0, 0)
          }) +
          '">' +
          content +
          '</button>'
        )
      })
      .join('') +
    '</div>'
  const photoOf = (m) => m.photo || m.items.find((i) => !i.skip && i.photo)?.photo || ''
  // Menu illustrations stay separate from the diner's own photos.
  function dishThumb(i) {
    const image = i.photo || itemImage(i)
    if (!image) return '<span class="meal-picture no-picture" aria-hidden="true"></span>'
    return '<span class="meal-picture"><img alt="" class="meal-thumb" src="' + esc(image) +
      '" onerror="this.parentElement.classList.add(\'no-picture\')">' +
      (i.photo ? '' : '<small>' + esc(itemPhotoLabel(i)) + '</small>') + '</span>'
  }
  function visitLine(m, title=mealName(m), meta, frequency=false) {
    const dishes = m.items.filter(i=>!i.skip)
    const photo = photoOf(m)
    const thumb = photo ? portrait(photo) : menuThumbnail(dishes.find(itemImage)) || icon('food')
    const when = meta || [m.date, m.occasion || cityLabel(m.city), m.again==='yes' && t('想再去','Visit again')].filter(Boolean).join(' · ')
    const names = dishes.map(name).join(' · ')
    const attrs = frequency ? ' data-figure-key="visits-'+esc(placeKey(m))+'" data-figure-mode="count" data-figure-enter' : ''
    return thumb + '<span class="visit-copy"><b>'+esc(title)+'</b>'+
      (when ? '<small'+attrs+'>'+esc(when)+'</small>' : '') +
      (names && title!==names ? '<span class="visit-dishes">'+esc(names)+'</span>' : '')+
      '</span>'+icon('next')
  }
  function visitRow(m, open, title, meta, frequency) {
    return btn(visitLine(m,title,meta,frequency),invoke(open),'jrow journal-entry')
  }
  const entries = list => list.map(m=>visitRow(m,()=>openVisit(m,list))).join('') ||
    cap(t('还没有符合条件的记录。', 'No matching meals yet.'))
  const byTime = () =>
    [...s.meals].sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')))
  const guests = (value) =>
    cardinal(
      String(value || '')
        .split(/[,，、;；]/)
        .map((x) => x.trim()),
    )
  const publicPlace = id => catalog(id)?.publicId || catalog(id)?.privateParent || id
  const canonical = text => String(text || '').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
  const cityKey = text => {
    const key=canonical(text)
    return ['singapore','新加坡'].includes(key) ? 'singapore' : key
  }
  // IDs distinguish branches. Hand-entered names only match in the same city;
  // scanning a menu with no venue is evidence of a meal, not a new restaurant.
  function placeKey(meal) {
    const id=publicPlace(meal.store)
    const v=catalog(id)
    if (id && !(v?.private && v.scan?.target==='skip')) return 'venue:'+id
    const key=canonical(meal.place)
    return key && JSON.stringify(['manual',cityKey(meal.country),cityKey(meal.city),key])
  }
  const cityLabel = city => cityKey(city)==='singapore' ? cityName('sg') : String(city || '').trim()
  const citiesOf = list => [...new Map(list.filter(m=>cityKey(m.city))
    .map(m=>[cityKey(m.city),cityLabel(m.city)])).values()]
  const placeCount = list => cardinal(list.map(placeKey)).length
  // Count separate confirmed visits. A shared selection or a skipped item is never evidence.
  function signals() {
    const facts = new Map()
    const collect = (key, item, meal, label) => {
      if (!key) return
      const fact = facts.get(key) || { key, label, visits: new Set(), vote: 0, date: '', reason: '' }
      fact.visits.add(meal.id)
      if (!fact.vote && (item.like || item.again)) {
        fact.vote =
          item.again === 'no' || item.like === 'no'
            ? -2
            : item.again === 'yes' || item.like === 'yes'
              ? 2
              : -1
        fact.date = meal.date
        fact.reason = [
          mood().find((x) => x[0] === item.like)?.[1],
          repeat(key.startsWith('dish:')).find((x) => x[0] === item.again)?.[1],
        ]
          .filter(Boolean)
          .join(' · ')
      }
      facts.set(key, fact)
    }
    for (const m of byTime()) {
      const id = publicPlace(m.store)
      if (id) collect('place:' + id, m, m, name(catalog(id)) || mealName(m))
      for (const i of m.items) {
        if (!i.dish || i.skip) continue
        const matched = dish(dish(i.dish)?.publicDish)
        const dishId = matched && matched.store===id ? matched.id : i.dish
        if (dishId!==i.dish && s.hiddenLikes?.includes('dish:'+i.dish)) continue
        collect('dish:' + dishId, i, m, name(i) + ' · ' + mealName(m))
      }
    }
    return [...facts.values()]
      .map((f) => ({ ...f, score: f.vote === -1 ? 0 : f.vote || (f.visits.size >= 2 ? 1 : 0) }))
      .filter((f) => f.score)
  }
  // The same view may ask for each dish's score several times. Never reuse
  // the index across edits, switches of diner or a new render.
  let scores
  function withSignals(read) {
    if (scores!==undefined) return read()
    scores=null
    try { return read() } finally { scores=undefined }
  }
  const renderPage=(page,params)=>withSignals(()=>page(params))
  function affinityFor(key) {
    if (s.hiddenLikes?.includes(key)) return 0
    if (scores === undefined) return signals().find(f=>f.key===key)?.score || 0
    scores ??= new Map(signals().map(f=>[f.key,f.score]))
    return scores.get(key) || 0
  }
  const affinity = d => {
    if (!d || s.hiddenLikes?.includes('dish:'+d.id)) return 0
    const match = d.publicDish && food(d.publicDish)
    return affinityFor('dish:' + (match && match.store===publicPlace(d.store) ? match.id : d.id))
  }
  const placeAffinity = (v) => affinityFor('place:' + v?.id)
  function learned() {
    const facts = signals(),
      visible = facts.filter((f) => !s.hiddenLikes.includes(f.key))
    if (!visible.length && !s.hiddenLikes.length) return ''
    return block(
      t('从我的用餐记录学习', 'Learned from my meals'),
      box(
        cap(
          t(
            '只参考你确认吃过的菜和到过的店。最近一次评价优先。忽略一项不会删除记录，也不会改动忌口。',
            'Uses confirmed visits and dishes only. Latest feedback takes priority. Ignoring a signal leaves your history and restrictions intact.',
          ),
        ) +
          (visible
            .map((f) =>
              row(
                f.label,
                [
                  f.score < 0
                    ? t('少推荐', 'Less often')
                    : f.score === 1
                      ? t('多次选择', 'Repeated choice')
                      : t('偏好', 'Preferred'),
                  f.reason,
                  f.date,
                  f.visits.size + t(' 次 · 点此忽略', ' visits · Tap to ignore'),
                ]
                  .filter(Boolean)
                  .join(' · '),
                () => {
                  s.hiddenLikes.push(f.key)
                  render()
                },
              ),
            )
            .join('') ||
            cap(
              t(
                '暂无可用偏好。记下喜欢、不喜欢或是否愿意再点后，会显示在这里。',
                'No signals yet. Rate a meal or dish to begin.',
              ),
            )) +
          (visible.length
            ? action(t('忽略以上全部', 'Ignore all above'), () => {
                s.hiddenLikes = cardinal([...s.hiddenLikes, ...visible.map((f) => f.key)])
                render()
              })
            : '') +
          (s.hiddenLikes.length
            ? action(t('恢复已忽略的偏好', 'Restore ignored preferences'), () => {
                s.hiddenLikes = []
                render()
              })
            : ''),
      ),
    )
  }
  const limited = (list, filters) =>
    list.filter((m) =>
      Object.entries(filters).every(
        ([k, v]) => !v || (k === 'companions' ? guests(m.companions).includes(v) : lookup(m, k) === v),
      ),
    )
  const lookup = (m, k) =>
    k === 'year'
      ? m.date.slice(0, 4)
      : k === 'month'
        ? m.date.slice(5, 7)
        : k === 'store'
          ? publicPlace(m.store)
          : ['city','country'].includes(k) && cityKey(m[k])==='singapore' ? 'Singapore' : m[k]
  function selectedVisit() {
    const p = current().p
    if(p.earthMap)return p.earthMap.pin
    return (p.shelf === 'want' || p.shelf === 'plans' ? p[p.shelf+'Pin'] : p.filters?.store) || ''
  }
  function selectVisit(id) {
    const page = current(), p = page.p
    const next = id === selectedVisit() ? '' : id
    if(p.earthMap)p.earthMap.pin=next
    else if (p.shelf === 'want' || p.shelf === 'plans') p[p.shelf+'Pin'] = next
    else { p.filters.store = next; p.filterOpen = false }
    page.sheetStop = 1
    page.sheetScroll = 0
    render(0)
  }
  const located = v => v && Number.isFinite(v.lat) && Number.isFinite(v.lng) && !v.private
  const showingMap = p => !!p.earthMap || (p.showMap ?? p.view==='map')
  function resetEarthCamera(page){
    delete page.mapToken
    delete page.googleCamera
    delete page.mapMoved
    page.sheetStop=1
    page.sheetScroll=0
  }
  function openEarthMap({camera,selected}){
    const page=current()
    page.p.earthMap={camera,pin:selected,y:scrollY}
    resetEarthCamera(page)
    render(0)
  }
  function closeEarthMap(){
    const page=current()
    const y=page.p.earthMap?.y||0
    delete page.p.earthMap
    resetEarthCamera(page)
    render(y)
  }
  function earthMapView(p,list){
    const map=foodEarth.mapData(p,list)
    const {pins,source,heading,selected}=map
    p.earthMap.pin=selected
    const focus=pins.get(selected)
    const shown=focus?source.filter(m=>focus.meals.has(m.id)):source
    const subtitle=focus&&!focus.exact?t('仅定位到城市','City only'):t(shown.length+' 餐',shown.length===1?'1 meal':shown.length+' meals')
    const changeLayer=invoke(()=>{
      p.earthMap.satellite=!p.earthMap.satellite
      reservation.tick()
      render()
    })
    const header='<div class="visit-head earth-map-heading">'+
      ib('back',t('返回地球','Back to globe'),'journal.closeEarthMap()','glass-icon')+
      '<div><h1>'+esc(heading)+'</h1><small>'+esc(subtitle)+'</small></div>'+
      (!mapFallback&&!s.offline?'<button type="button" class="plain glass-icon earth-layer" aria-pressed="'+
        !!p.earthMap.satellite+'" aria-label="'+t('卫星图','Satellite layer')+'" onclick="'+changeLayer+'">'+
        '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg></button>':'')+
      ib(map.branch?'directions':'map',t('在 Google 地图打开','Open in Google Maps'),invoke(()=>footprintLinks(map)),'glass-icon')+'</div>'
    const content=(focus&&source.length!==shown.length?
      action(t('查看选区全部记录','All meals in this area'),()=>selectVisit(''),'chip'):'')+
      '<section class="jblock visit-results">'+box(entries(shown))+'</section>'
    return journalMap(p,[...pins.values()].map(pin=>pin.location),header,content,v=>{
      const pin=pins.get(v.id)
      return pin.exact?'★ '+pin.meals.size:name(v)
    })
  }
  function libraryBar(p,venues=[],list) {
    const map=showingMap(p)
    const toggle=()=>{
      p.showMap=!map
      current().sheetStop=1
      current().sheetScroll=0
      render(0)
    }
    const location = venues.length && !(list&&!map&&earthLive.ready()&&!p.hideEarth&&p.view!=='time') ? ib(map?'rows':'map',
      map?t('返回清单','Back to library'):t('足迹地图','Map'),invoke(toggle),'glass-icon') : ''
    const search=list && !map ? ib('search',t('搜索用餐记录','Search meals'),invoke(()=>{
      p.beforeFind=scrollY
      p.findVisits=true
      render(0)
      document.getElementById('find-meal')?.focus({preventScroll:true})
    }),'visit-find glass-icon') : ''
    const add = list ? ib('plus',t('记一顿','Add meal'),invoke(()=>go('S02')),'journal-log glass-icon') : ''
    return '<div class="visit-head"><div><h1>'+t('食旅星图','Food map')+'</h1>'+
      (list ? visitOverview(list) : '')+'</div>'+search+location+add+'</div>'+journalTabs(p.shelf)
  }
  // Carry only the ordered IDs into a detail. Edits and deletions always
  // read the current meal; notes and filters never enter the shared search.
  function openVisit(m,list) {
    const params={meal:m.id, sequence:list.map(x=>x.id)}
    if (current().id!=='S03') return go('S03',params)
    current().p.meal=m.id
    const origin=historyV2.at(-2)
    if(current().p.fromAlbum&&origin?.id==='S01')origin.p.earthReturn=m.id
    delete current().p.confirmedDeletion
    render(0)
  }
  function visitSequence(p) {
    if (!p.sequence) return byTime()
    const lookup=new Map(s.meals.map(x=>[x.id,x]))
    return cardinal(p.sequence).map(id=>lookup.get(id)).filter(Boolean)
  }
  function visitList(list,selected,title=t('用餐记录','Meals')) {
    if (!list.length) return
    if (!selected && list.length===1) return openVisit(list[0],list)
    const page=current()
    const rows=list.map((m,n)=>{
      const photo=photoOf(m)
      const detail=[m.time, m.companions].filter(Boolean).join(' · ')
      return '<button type="button" data-visit="'+n+'"'+(m===selected?' aria-current="true"':'')+'>'+
        '<span class="memory-thumbnail">'+(photo ? '<img loading="lazy" alt="" src="'+esc(photo)+'">' : icon('food'))+'</span>'+
        '<span class="grow"><time>'+esc(m.date)+'</time><b>'+esc(mealName(m))+'</b>'+
        (detail?'<small>'+esc(detail)+'</small>':'')+'</span>'+
        (m===selected?icon('check'):icon('next'))+'</button>'
    }).join('')
    const panel=journey.sheet(title,'<div class="task-body">'+rows+'</div>','visit-list',element=>{
      element.onclick=e=>{
        const button=e.target.closest('button[data-visit]')
        if(!button||current()!==page||!picker.open)return
        const m=list[Number(button.dataset.visit)]
        picker.close()
        if(m && m!==selected && s.meals.includes(m))openVisit(m,list)
      }
    },t('关闭','Close'))
    if(panel && selected)requestAnimationFrame(()=>{
      const node=panel.querySelector('[aria-current=true]')
      if(!node || !panel.isConnected)return
      const parent=node.parentNode
      parent.scrollTop=node.offsetTop-(parent.clientHeight-node.offsetHeight)/2
    })
  }
  function photosFor(source){
    const page=current()
    const fromBranch=page.id==='D01' && source.matches('.visit-photo')
    if(fromBranch || page.id==='S03' && source.matches('.visit-picture')){
      const id=fromBranch?source.closest('[data-visit-id]')?.dataset.visitId:page.p.meal
      const m=s.meals.find(x=>x.id===id)
      if(!m)return
      // Only photos attached to this exact meal. Even another visit to the
      // same restaurant is outside this album.
      const images=new Map()
      const add=(src,title)=>{if(src && !images.has(src))images.set(src,{src,title,meta:m.date})}
      add(m.photo,mealName(m))
      for(const item of m.items)if(!item.skip)add(item.photo,name(item))
      const start=fromBranch?Array.from(source.parentElement.children).indexOf(source):0
      return {images:[...images.values()],start}
    }
    if(page.id==='S05' && source.matches('.year-picture')){
      const list=periodMeals(page.p)
      const images=list.filter(photoOf).map(m=>({
        src:photoOf(m),title:mealName(m),meta:m.date,
        visit:()=>{if(current()===page && s.meals.includes(m))openVisit(m,list)}
      }))
      const start=Array.from(source.parentNode.children).indexOf(source)
      return {images,start}
    }
  }
  function periodMeals(p){
    return scopedVisits(limited(byTime(),p.filters || {}),p).filter(m=>m.date.startsWith(p.date))
  }
  function reviewCover(list,p,monthly,showDate){
    const dates=new Map()
    for(const m of list){
      if(!dates.has(m.date))dates.set(m.date,[])
      dates.get(m.date).push(m)
    }
    const photos=list.map(photoOf).filter(Boolean).slice(0,3)
    const heading=showDate?'<h2>'+esc(p.date)+'</h2>':''
    const collage=photos.length ? '<div class="memory-cover">'+photos.map(src=>
      mn.photo(src,p.date,'year-picture','jhero')).join('')+'</div>':''
    if(!monthly || !dates.size || !/^\d{4}-\d{2}$/.test(p.date) || !list.some(m=>m.date.length===10))return collage+heading
    const [year,month]=p.date.split('-').map(Number)
    const count=new Date(Date.UTC(year,month,0)).getUTCDate()
    const offset=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7
    const weekdays=t(['一','二','三','四','五','六','日'],['M','T','W','T','F','S','S'])
    let grid=weekdays.map(day=>'<small aria-hidden="true">'+day+'</small>').join('')+
      '<span aria-hidden="true"></span>'.repeat(offset)
    for(let n=1;n<=count;n++){
      const date=p.date+'-'+String(n).padStart(2,'0')
      const meals=dates.get(date)
      if(!meals){grid+='<span aria-hidden="true">'+n+'</span>';continue}
      const photo=meals.map(photoOf).find(Boolean)
      const label=[date,...meals.map(mealName)].join(' · ')
      const action=meals.length===1 ? ()=>openVisit(meals[0],list) : ()=>visitList(meals,null,date)
      grid+='<button type="button" aria-label="'+esc(label)+'" onclick="'+invoke(action)+'">'+
        (photo?pic(photo,''):'')+'<b>'+n+'</b>'+(meals.length>1?'<i></i>':'')+'</button>'
    }
    return (showDate?'<h2 class="calendar-label">'+esc(p.date)+'</h2>':'')+
      '<div class="memory-days" role="group" aria-label="'+esc(p.date)+'">'+grid+'</div>'
  }
  function searchVisits(p,list) {
    const norm=x=>canonical(x).normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    const index=list.map(m=>{
      const place=catalog(m.store)
      return norm([mealName(m),place?.name,place?.en,m.date,m.occasion,cityLabel(m.city),m.companions,m.note,
        ...m.items.filter(i=>!i.skip).flatMap(i=>[i.name,i.en,i.note])].filter(Boolean).join(' '))
    })
    const matches=q=>{
      const terms=norm(q).split(/\s+/).filter(Boolean)
      return list.filter((_,i)=>terms.every(k=>index[i].includes(k)))
    }
    const text=n=>n?t(n+' 顿饭',n+(n===1?' meal':' meals')):t('没有符合条件的记录','No matching meals')
    const filter=el=>{
      p.visitText=el.value
      const hits=matches(el.value),selected=new Set(hits)
      const results=document.querySelector('.visit-matches')
      Array.from(results.children).forEach((row,i)=>row.hidden=!selected.has(list[i]))
      figures.write(document.querySelector('.visit-match-count'),text(hits.length),'count')
      if (scrollY>1) scrollTo(0,0)
    }
    const filtered=matches(p.visitText), selected=new Set(filtered)
    const rows=list.map(m=>'<div '+(selected.has(m)?'':'hidden')+'>'+
      visitRow(m,()=>openVisit(m,matches(p.visitText)))+'</div>').join('')
    return '<div class="visit-search"><label class="visit-search-field">'+icon('search')+
      '<input type="search" id="find-meal" value="'+esc(p.visitText || '')+'" autocomplete="off" autocorrect="off" enterkeyhint="search" aria-label="'+
      t('搜索用餐记录','Search meals')+'" placeholder="'+t('餐厅、菜名、同行人或手记','Places, food, people or notes')+
      '" oninput="'+invoke(filter)+'" onkeydown="if(event.key===&quot;Enter&quot; &amp;&amp; !event.isComposing)this.blur()"></label>'+
      action(t('取消','Cancel'),closeSearch,'plain')+'</div>'+
      '<p class="visit-match-count" role="status" data-figure-key="meal-search" data-figure-mode="count" data-figure-enter>'+text(filtered.length)+'</p>'+
      '<section class="visit-results visit-matches">'+rows+'</section>'
  }
  function closeSearch() {
    const p=current().p
    delete p.findVisits
    delete p.visitText
    render(p.beforeFind || 0)
    document.querySelector('.visit-find')?.focus({preventScroll:true})
  }
  // Map focus narrows the album, never the set of places drawn on the globe.
  function scopedVisits(list,p){
    if(!p.earthScope||showingMap(p))return list
    const ids=new Set(p.earthScope.visits)
    return list.filter(m=>ids.has(m.id))
  }
  function openAlbum(index){
    const {id,p}=current()
    if(id!=='S01')return
    const list=scopedVisits(limited(byTime(),p.filters||{}),p)
    if(!list[index])return
    if(p.earthPhoto&&p.earthPhoto!==list[index].id)p.earthReturn=list[index].id
    go('S03',{meal:list[index].id,sequence:list.map(m=>m.id),fromAlbum:!!p.earthPhoto})
  }
  function areaButton(p){
    if(!p.earthScope||showingMap(p))return ''
    const label=esc(p.earthScope.name)
    return '<button type="button" aria-label="'+t('清除地图选区','Clear map selection')+' · '+label+
      '" onclick="foodEarth.clear()"><b>'+label+'</b>'+icon('close')+'</button>'
  }
  function updateAlbum(p,source){
    if(current().p!==p)return
    const box=document.querySelector('#app .visit-results > .jbox')
    const scope=document.querySelector('#app .earth-scope')
    if(!box||!scope)return
    const list=scopedVisits(source,p)
    scope.innerHTML=areaButton(p)
    box.innerHTML=libraryEntries(list,p)
    const counts=visitStats(list)
    document.querySelectorAll('#app .visit-overview b').forEach((b,i)=>{
      figures.write(b,counts[i][0],'count')
      b.nextSibling.textContent=' '+counts[i][1]
    })
    if(!motion.reduce.matches)box.animate([{opacity:.45,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
      {duration:235,easing:'cubic-bezier(.22,.8,.3,1)'})
  }
  function libraryEntries(list,p) {
    if (p.view==='time' || showingMap(p) || !list.length) return entries(list)
    // Keep chronological order, including visits that have no image.
    // Never fill a meal with arbitrary art or another guest's photo.
    return '<div class="meal-album">'+list.map((m,index)=>{
      // This wall can change many times between page renders. Keep its
      // handlers independent of the page's array of temporary callbacks.
      const open='journal.openAlbum('+index+')'
      const image=cinema.mealArt(m)
      if (!image) return btn(visitLine(m),open,'jrow journal-entry')
      const dishes=m.items.filter(i=>!i.skip).map(name).join(' · ')
      const date=[m.date,(!index||!p.hideEarth)&&(m.occasion||cityLabel(m.city))].filter(Boolean).join(' · ')
      return btn(cinema.art(image,'',index<3)+cinema.credit(image)+
        '<span class="library-caption"><small>'+esc(date)+'</small>'+
        '<strong>'+esc(mealName(m))+'</strong>'+(dishes && dishes!==mealName(m)?'<span>'+esc(dishes)+'</span>':'')+'</span>'+
        (index?'':icon('next')),open,
        'jrow journal-entry library-feature'+(index?' album-tile':''))
    }).join('')+'</div>'
  }
  function selection(label) {
    return '<div class="visit-selection"><b>'+esc(label)+'</b>' +
      action(t('显示全部门店','Show all places'), () => selectVisit(''),'plain') + '</div>'
  }
  function journalMap(p, venues, header, content, pinText) {
    if ((!venues.length&&!p.earthMap) || !showingMap(p)) return header + content
    // Without a map the 68px fallback strip competes with the list's scroll snap.
    // Use normal document scrolling and retain the existing retry action.
    if (!rehearsal && (!nativeMaps || s.offline || mapFallback))
      return header + '<div class="journal-offline">'+mapPanel(venues,'journal.selectVisit',pinText)+'</div>' + content
    const page = current()
    page.sheetStop ??= p.view === 'time' && !['want','plans'].includes(p.shelf) ? 2 : 1
    const map = mapPanel(venues, 'journal.selectVisit', pinText)
    return `<div class="map-explore journal-map">
      <div class="map-base">${map}</div>
      <div class="map-toolbar"></div>
      <div class="sheet-track" data-motion-key="journal-track">
        <div class="sheet-peek"></div><div class="sheet-half"></div>
        <section class="restaurant-sheet" aria-label="${t('食旅清单','Food journal')}">
          <div class="sheet-heading">
            <button class="sheet-grip" onclick="mapSheet.toggle()" aria-label="${t('调整清单高度','Change list height')}"></button>
            ${header}
          </div>
          ${content}
        </section>
      </div>
    </div>`
  }
  function savedShelf(p) {
    const want = p.shelf === 'want'
    const ids = want ? [...savedPlaceIDs()] : s.plans.map(plan => plan.store)
    const venues = cardinal(ids).map(catalog).filter(located)
    const selected = venues.find(v => v.id === selectedVisit())
    if (want && savedState().expanded) return libraryBar(p) + wishList()
    const header = libraryBar(p,venues)
    const content = selected ? selection(name(selected)) + (want
      ? savedItem(selected,selected.address) + s.favDishes.map(food).filter(d=>d?.store === selected.id)
          .map(d=>savedItem(d,name(selected),d.id)).join('')
      : s.plans.filter(plan=>plan.store === selected.id).sort((a,b)=>a.date.localeCompare(b.date))
          .map(plan=>'<h3>'+esc(plan.date.slice(0,10))+'</h3>'+itineraryRow(plan,localPlanDay())).join(''))
      : want ? wishList() : planShelf()
    return journalMap(p, venues, header, content, () => want ? '♥' : t('计划','Plan'))
  }
  function clearVisitScope(p) {
    p.filters={}
    delete p.earthScope
    delete p.eye
    delete p.earthPhoto
    delete p.earthOverview
    delete p.earthReturn
  }
  function visitTools(p, all, f) {
    const dimensions = [
      ['country', t('国家', 'Country')], ['city', t('城市', 'City')],
      ['year', t('年份', 'Year')], ['month', t('月份', 'Month')],
      ['companions', t('同行人', 'With')], ['occasion', t('场合', 'Occasion')],
    ]
    const display = (k,x) => ['city','country'].includes(k) ? cityLabel(x) : x
    const fields = dimensions.map(([key,label]) => {
      const source = key==='city' && f.country ? limited(all,{country:f.country}) : all
      const values = source.flatMap(m => key === 'companions' ? guests(m.companions) : [lookup(m,key)])
      const options = cardinal([...values, f[key]])
      if (!f[key] && (!options.length || (options.length === 1 && source===all && all.every(m =>
        key === 'companions' ? guests(m.companions).length : lookup(m,key))))) return ''
      return select(label, [['',t('全部','All')], ...options.map(x => [x,display(key,x)])], f[key] || '', edit(f,key))
    }).join('')
    const active = dimensions.filter(([key]) => f[key])
    const modeLabel=p.view==='time'&&!showingMap(p)?t('照片视图','Gallery'):t('时间列表','Timeline')
    const modes = '<button class="visit-time" aria-label="'+modeLabel+'" onclick="' + invoke(el => {
      if (el.closest('.journal-map')) mapSheet.snap(2)
      else {
        p.showMap=false
        p.view=p.view==='time'?'album':'time'
        render(0)
      }
    }) + '">'+(p.view==='time' && !showingMap(p)?icon('photo'):icon('rows'))+'<span>'+modeLabel+'</span></button>' +
      '<button class="visit-map" onclick="mapSheet.snap(1)">'+icon('map')+t('足迹地图','Map')+'</button>' +
      '<button class="visit-recap" aria-label="'+t('月度与年度回顾','Monthly & yearly')+'" onclick="'+
        invoke(()=>go('S05',{filters:{...f},earthScope:showingMap(p)?null:p.earthScope,period:f.month?'month':'year'}))+'">'+icon('calendar')+'<span>'+t('回顾','Recap')+'</span></button>'
    const toggle = fields ? `<button class="visit-toggle" aria-expanded="${!!p.filterOpen}"
      onclick="${invoke(() => { p.filterOpen = !p.filterOpen; render() })}">${icon('filter')}${t('筛选记录','Filters')}</button>` : ''
    const tags = active.map(([key,label]) =>
      action(label + ' ' + display(key,f[key]) + ' ×', () => edit(f,key)(''), 'chip')).join('')
    const area=showingMap(p)?'':'<div class="earth-scope" aria-live="polite">'+areaButton(p)+'</div>'
    return '<div class="visit-tools">' + area + modes + toggle + '</div>' +
      (fields && p.filterOpen ? '<div class="visit-filter">' + fields + '</div>' : '') +
      (tags ? '<div class="visit-tags">' + tags +
        action(t('清除筛选','Clear filters'), () => { clearVisitScope(p); render() },'plain') + '</div>' : '')
  }
  function visitStats(list) {
    const places = placeCount(list)
    const cities = citiesOf(list).length
    return [
      [list.length,t('顿饭',list.length === 1 ? 'meal' : 'meals')],
      [places,t('家店',places === 1 ? 'place' : 'places')],
      [cities,t('座城市',cities === 1 ? 'city' : 'cities')],
    ]
  }
  function visitOverview(list) {
    const stats=visitStats(list).map(([n,label],i) => '<span><b data-figure-mode="count" data-figure-key="footprint-'+i+'" data-figure-enter>'+n+'</b> '+label+'</span>').join('')
    return '<div class="visit-overview" aria-live="polite">'+stats+'</div>'
  }
  function stars(p) {
    p.filters ??= {}
    const all = byTime()
    if (p.query) {
      const query = p.query.toLowerCase()
      const matches = all.filter(m => [mealName(m),m.date,m.companions,m.occasion,...m.items.flatMap(i=>[i.name,i.en])]
        .some(x=>String(x || '').toLowerCase().includes(query)))
      return title(t('搜索用餐记录','Search meals')) + journalTabs(p.shelf) +
        action(p.query+' ×',()=>root('S01',{view:'time'}),'chip') + box(entries(matches))
    }
    const f = p.filters
    // Keep a valid city when changing country. A stale combination would
    // also hide visits from the recap and the exported map.
    if (f.country && f.city && !all.some(m=>lookup(m,'country')===f.country && lookup(m,'city')===f.city))
      delete f.city
    const visible = limited(all, { ...f, store: '' })
    // A date or companion change can remove the selected pin.
    if (f.store && !visible.some(m => publicPlace(m.store) === f.store)) f.store = ''
    const list = f.store ? limited(visible, { store:f.store }) : visible
    if(p.earthMap)return earthMapView(p,list)
    if (!showingMap(p))foodEarth.prepare(p,list)
    const displayed=scopedVisits(list,p)
    if (p.findVisits) return searchVisits(p,displayed)
    const unfinished = new Set((s.formDrafts || []).filter(x => x.finishing).map(x => x.value?.table))
    const pending = s.tables.filter(a => !a.left && !a.journalDismissed && !all.some(m => m.table === a.id) &&
      (a.status === 'ended' || (a.status === 'dining' && unfinished.has(a.id) && canFinishRecorded({table:a.id}) && !a.shared)))
    const resumeMeals = pending.length
      ? block(
          t('待记录', 'Ready to record'),
          box(
            pending
              .map((a) =>
                visitRow(a,()=>go('S02', { table: a.id, finish: a.status === 'dining' }),
                  name(store(a.store)) || t('这一桌','This meal'), a.startedLocal?.slice(0,10) || partyText(a.count)),
              )
              .join(''),
          ),
        )
      : ''
    const venues = cardinal(visible.map(m => publicPlace(m.store))).map(catalog).filter(located)
    const header = libraryBar(p,venues,all.length ? displayed : null)
    const globe = !showingMap(p) && p.view!=='time' ? foodEarth.globe(p,list) : ''
    if (!all.length && pending.length)
      return (
        header + globe +
        resumeMeals +
        '<div class="visit-actions">' +
        action(t('另记一顿', 'Add another meal'), () => go('S02')) +
        '</div>'
      )
    if (!all.length)
      return (
        header + globe +
        '<section class="first-meal">' +
        '<h2>' +
        t('记下第一顿饭', 'Your first meal') +
        '</h2>' +
        action(t('记一顿', 'Add meal'), () => go('S02'), 'primary') +
        '</section>'
      )
    const missing = visible.filter(m => !venues.some(v => v.id === publicPlace(m.store))).length
    return journalMap(p, venues, header,
      globe + visitTools(p, all, f) + (f.store ? selection(mealName(list[0])) : resumeMeals) +
      (missing && !f.store && !globe && !p.earthScope ? '<div class="jcaption" data-figure-mode="count" data-figure-key="unlocated">'+
        t(missing+' 顿缺少门店坐标',missing+' meals without venue coordinates')+'</div>' : '') +
      '<section class="jblock visit-results" aria-label="'+t('我的用餐','My meals')+'">' +
        box(libraryEntries(displayed,p)) + '</section>',
      v => '★ ' + visible.filter(m => publicPlace(m.store) === v.id).length)
  }
  function review(p) {
    const filters = p.filters || {}
    const scope = Object.entries(filters).filter(([,v])=>v).map(([key,value])=>
      key === 'store' ? name(catalog(value)) : ['city','country'].includes(key) ? cityLabel(value) : key === 'month' ? t(value+' 月','Month '+value) : value)
    if(p.earthScope&&!scope.includes(p.earthScope.name))scope.unshift(p.earthScope.name)
    const all = scopedVisits(limited(byTime(),filters),p),
      monthly = p.period === 'month'
    const periods = cardinal(all.map((m) => m.date.slice(0, monthly ? 7 : 4)))
    if (!periods.includes(p.date)) p.date = periods.find(x=>x.slice(0,4)===p.date?.slice(0,4)) || periods[0] || today().slice(0, monthly ? 7 : 4)
    const list = all.filter((m) => m.date.startsWith(p.date))
    const groups = cardinal(list.map(placeKey))
      .map(key=>({visits:list.filter(m => placeKey(m)===key)}))
      .sort((a, b) => b.visits.length - a.visits.length)
    // Most recent explicit preference wins within the same branch.
    const ratings = new Map()
    for (const m of list) for (const i of m.items) {
      const key = JSON.stringify([placeKey(m) || m.id,food(i.dish)?.publicDish || i.dish || i.name])
      if (i.again && !ratings.has(key)) ratings.set(key,{i,m})
    }
    const repeats = [...ratings.values()].filter(({i})=>i.again==='yes')
    const periodStep=(delta,symbol,label)=>{
      const target=periods[periods.indexOf(p.date)+delta]
      return '<button class="plain" aria-label="'+label+'" '+
        (target ? 'onclick="'+invoke(()=>{p.date=target;render(0)})+'"' : 'disabled')+'>'+icon(symbol)+'</button>'
    }
    return (
      title(t('食旅回顾', 'Your highlights')) +
      (scope.length ? '<div class="review-scope">'+esc(scope.join(' · ')) +
        action(t('全部记录','All visits'),()=>{
          clearVisitScope(p)
          const origin=historyV2.at(-2)
          if(origin?.id==='S01')clearVisitScope(origin.p)
          render(0)
        },'plain')+'</div>' : '') +
      choices(
        [
          ['year', t('年度', 'Year')],
          ['month', t('月度', 'Month')],
        ],
        p.period || 'year',
        edit(p, 'period'), true,
      ) +
      (periods.length > 1 ? '<div class="period-picker">'+
        periodStep(1,'back',t('上一期','Earlier period'))+
        select(t('回顾时间', 'Period'),periods.map((x) => [x, x]),p.date,edit(p,'date'))+
        periodStep(-1,'next',t('下一期','Later period'))+'</div>' : '') +
      box(
        reviewCover(list,p,monthly,periods.length<=1) +
          summary(list) +
          cap(citiesOf(list).join(' · ')),
      ) +
      (groups.some(g => g.visits.length > 1)
        ? block(
            t('常去的店', 'Frequent stops'),
            box(
              groups
                .filter(g => g.visits.length > 1)
                .slice(0, 5)
                .map((g) =>
                  visitRow(g.visits[0], () => visitList(g.visits,null,mealName(g.visits[0])),
                    mealName(g.visits[0]), g.visits.length + t(' 次', ' visits'),true),
                )
                .join(''),
            ),
          )
        : '') +
      (repeats.length
        ? block(
            t('还想再点', 'Would order again'),
            box(
              repeats
                .slice(0, 5)
                .map(({ i, m }) => visitRow({items:[i]}, () => openVisit(m,list), name(i), mealName(m)))
                .join(''),
            ),
          )
        : '') +
      block(t('用餐记录','Meals'),box(entries(list)))
    )
  }
  function newMeal(p) {
    const existing = s.meals.find((m) => m.id === p.meal || (p.table && m.table === p.table))
    if (existing) {
      p.meal = existing.id
      return copy(existing)
    }
    const table = p.table && s.tables.find((v) => v.id === p.table)
    const id = table?.store || p.store || '',
      venue = catalog(id)
    // Membership and requests identify a line on the shared table. Keep the
    // selected amount per line until we have summed this diner's servings.
    const groups=mealLineGroups(table?.items || [])
    p.hasIntake=groups.some(group=>group.some(item=>portionFor(table,item)!=null))
    const picks=groups.map(group=>{
      const item=copy(group[0])
      const amounts=group.map(i=>portionFor(table,i))
      const measured=amounts.some(v=>v!=null)
      const qty=measured ? group.reduce((n,i,index)=>n+Math.min(i.qty,amounts[index]??0),0) :
        group.length>1 ? group.reduce((n,i)=>n+Number(i.qty),0) : 1
      if(item.note && groups.some(other=>other!==group && other[0].dish===item.dish))item.orderNote=item.note
      delete item.note
      delete item.optionsChosen
      delete item.bilingual
      delete item.partyMember
      delete item.pickedBy
      return {...item,skip:!measured||!qty,qty}
    })
    return {
      id: uid(),
      table: p.table || '',
      store: id,
      date: table?.startedLocal?.slice(0,10) ||
        (table?.date && table.date.slice(0,10) <= today() ? table.date.slice(0,10) : today()),
      time: table?.startedLocal?.slice(11,16) || '',
      count: table && (table.countSet || Number(table.count)!==defaultGuests) ? table.count || '' : '',
      companions: table?.guestView
        ? ''
        : cardinal([
            ...guests(table?.companions),
            ...s.people.filter((o) => table?.party?.includes(o.id)).map((o) => o.name),
          ]).join('、'),
      occasion: table?.occasion || '',
      party: table?.guestView ? [] : [...(table?.party || [])],
      country: venue && (!venue.private || venue.publicId) ? 'Singapore' : '',
      city: venue && (!venue.private || venue.publicId) ? 'Singapore' : '',
      items: picks,
      ...copy(p.candidate || {}),
    }
  }
  // Keep unfinished edits separate from confirmed meals and dietary restrictions.
  function beginDraft(p, id) {
    if (p.formKey) return
    p.formKey = id
    p.initial = JSON.stringify(p.draft)
    const saved = s.formDrafts?.find((x) => x.id === id)
    if (saved) {
      p.draft = copy(saved.value)
      p.resumed = true
    }
  }
  function forgetDraft(p) {
    s.formDrafts = (s.formDrafts || []).filter((x) => x.id !== p.formKey)
    delete p.formKey
    delete p.resumed
  }
  window.keepFormDraft = () => {
    if (current().id==='X04' && current().p.fromCapture) return mn.saveReview()
    const p = current().p
    if (!p.formKey || !p.draft) return
    s.formDrafts = (s.formDrafts || []).filter((x) => x.id !== p.formKey)
    if (JSON.stringify(p.draft) !== p.initial)
      s.formDrafts.push({ id: p.formKey, value: p.draft, ...(p.finish && !p.mergeKey ? {finishing:true} : {}) })
  }
  function draftNotice(p) {
    if (!p.resumed) return ''
    return (
      cap(t('已接着上次填写，保存后才生效。', 'Unfinished changes restored. Save to apply.')) +
      action(t('放弃草稿', 'Discard draft'), () => {
        if (!confirm(t('放弃未保存的修改？', 'Discard unsaved changes?'))) return
        forgetDraft(p)
        delete p.draft
        delete p.manualPlace
        delete p.duplicate
        render()
      })
    )
  }
  const sameVisit = (a,b) => (a.source && a.source===b.source) ||
    (a.table && a.table===b.table) || (a.planId && a.planId===b.planId)
  function possibleDuplicate(d,editing) {
    const other = s.meals.filter(x=>x.id!==d.id)
    const linked = other.find(x=>sameVisit(d,x))
    if (linked || editing) return linked
    if (d.date.length===7) return
    const key=placeKey(d)
    return key && other.find(x=>d.date===x.date && key===placeKey(x))
  }
  function duplicateNotice(p, prior) {
    const d = p.draft
    const describe = (label,m) => '<div><b>'+label+'</b><span>'+esc([m.date,m.time].filter(Boolean).join(' · '))+
      '</span><small>'+esc(m.items.filter(i=>!i.skip).map(name).join(' · ') || t('未选菜品','No dishes'))+'</small></div>'
    const incompatible = ['planId','table','source'].some(k=>d[k] && prior[k] && d[k]!==prior[k])
    const openMerge = () => {
      if (possibleDuplicate(d,p.meal)!==prior) {
        delete p.duplicate
        render()
        return toast(t('记录已更新，请重新核对。','The meal changed. Check it again.'))
      }
      const existing = copy(prior)
      const key = 'meal:'+JSON.stringify([prior.id,null,null,null])
      const unfinished = s.formDrafts?.some(x=>x.id===key || x.id.startsWith(key+':plan:'))
      if (unfinished) return toast(t('这顿还有未保存的修改，请先查看已有记录并处理草稿。','Finish editing the existing meal before merging.'))
      // Only fill missing personal details. A menu image, the original
      // portion and its price all belong to the saved line.
      const conflicts = new Set()
      const rating = t('评价','Ratings')
      const fields = {photo:t('照片','Photos'),note:t('手记','Notes'),like:rating,again:rating}
      const fillMemory = (saved,incoming) => {
        for (const key of Object.keys(fields)) {
          if (!incoming[key]) continue
          if (!saved[key]) saved[key] = incoming[key]
          else if (incoming[key]!==saved[key]) conflicts.add(fields[key])
        }
      }
      fillMemory(existing,d)
      for (const item of d.items.filter(i=>!i.skip)) {
        const match = existing.items.find(i=>(i.dish && item.dish ? i.dish===item.dish : name(i)===name(item)) &&
          (i.spec||'')===(item.spec||''))
        if (match) fillMemory(match,item)
        else existing.items.push(copy(item))
      }
      if (conflicts.size && !confirm(t(
        [...conflicts].join('、')+'不同。合并时保留原记录中的内容，继续吗？',
        'Conflicting entries ('+[...conflicts].join(', ')+'). Keep the saved values and merge?'
      ))) return
      if (!hasPayment(existing) && hasPayment(d)) {
        existing.paid = d.paid
        existing.paidCurrency = paidUnit(d)
      }
      for (const k of ['source','table','planId','time','count','companions','occasion','city','country']) {
        if ((existing[k]==null || existing[k]==='') && d[k]!=null) existing[k]=d[k]
      }
      go('S02',{meal:prior.id,draft:existing,mergeKey:p.formKey,reviewAfter:p.reviewAfter,
        finish:p.finish,finishStamp:p.finishStamp})
    }
    return '<section class="duplicate-visit" role="region" aria-label="'+t('核对重复记录','Compare meals')+'"><h3>'+
      t('可能已经记过这一顿','Possible duplicate')+'</h3><strong>'+esc(mealName(prior))+'</strong>'+
      describe(t('已有','Saved'),prior)+describe(t('本次','New'),d)+
      action(t('查看已有记录','View existing meal'),()=>go('S03',{meal:prior.id}),'plain')+
      action(t('返回修改','Keep editing'),()=>{delete p.duplicate;render(0)},'plain')+
      (!incompatible ? action(t('合并到已有记录','Merge into existing meal'),openMerge,'merge-visit') : '')+
      (!sameVisit(d,prior) ? action(t('这是另一顿','Separate meal'),()=>saveMeal(p,prior.id),'plain') : '')+'</section>'
  }
  // Ending a private table and logging the meal are one write. A failed save leaves the table editable.
  function saveMeal(p, separateId) {
    const d = p.draft
    const source = p.finish && d.table && table(d.table)
    const finished = source && diningTableStamp(source) === p.finishStamp && finishedTable(source)
    if (p.finish && !finished)
      return toast(t('餐桌已变动，请返回核对', 'The table changed. Go back and check.'))
    const date = d.date?.length===7 ? d.date+'-01' : d.date
    if (!d.date || d.date > today() || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date)
      return toast(t('请选择已用餐的日期', 'Choose a date on or before today'))
    const size=document.getElementById('meal-party-size')
    if (size?.validity.badInput || (d.count!=null && d.count!=='' &&
        (!Number.isInteger(+d.count) || +d.count<1 || +d.count>1000))) {
      size?.focus()
      return toast(t('请输入 1 至 1000 的整数人数','Enter a whole number from 1 to 1,000'))
    }
    if (document.getElementById('paid-value')?.validity.badInput || !validPrice(d.paid,paidUnit(d))) {
      document.querySelector('.meal-paid input')?.focus()
      return toast(priceHint(paidUnit(d)))
    }
    if (
      !d.store &&
      !d.place?.trim() &&
      !d.items.some((i) => !i.skip) &&
      !d.note?.trim() &&
      !d.photo &&
      !d.city &&
      !d.companions &&
      !d.occasion &&
      !d.paid
    )
      return toast(t('填个店名、加道菜或写下感受，就能保存。', 'Add a place, dish or note to save.'))
    const m = copy(d)
    if (m.count) m.count=Number(m.count)
    else delete m.count
    if (hasPayment(m)) m.paidCurrency = paidUnit(m)
    else delete m.paidCurrency
    if (catalog(m.store)?.currency) m.currency ??= catalog(m.store).currency
    for (const k of ['place','city','country','occasion']) if (m[k]) m[k]=m[k].trim()
    if (m.date.length===7) m.time=''
    m.items = m.items.filter((i) => !i.skip)
    if (!m.items.length && d.items.length) {
      // Choosing “Separate meal” resolves the duplicate, not a second visit-only decision.
      if (!(separateId && p.visitOnlyConfirmed) &&
          !confirm(t('还没选择实际吃过的菜。只记录这次到店？', 'No dishes selected. Save only the visit?'))) return
      p.visitOnlyConfirmed = true
    } else delete p.visitOnlyConfirmed
    const invalid = m.items.findIndex(i => !i.name?.trim() || !Number.isFinite(+i.qty) || +i.qty <= 0)
    if (invalid >= 0) {
      const row = document.querySelectorAll('.meal-portion')[invalid]?.closest('.jbox')
      const input = row?.querySelector(m.items[invalid].name?.trim() ? '.meal-portion input' : 'input[type=text]')
      input?.focus()
      input?.scrollIntoView({block:'center'})
      return toast(t('请填写菜名和实际份量', 'Add dish names and positive portions'))
    }
    m.items.forEach(i=>{i.qty=+i.qty;delete i.orderNote})
    m.party = s.people.filter((o) => guests(m.companions).includes(o.name)).map((o) => o.id)
    const duplicate = possibleDuplicate(m,p.meal)
    if (duplicate && (duplicate.id!==separateId || sameVisit(m,duplicate))) {
      p.duplicate = duplicate.id
      render()
      document.querySelector('.duplicate-visit')?.scrollIntoView({block:'center'})
      return
    }
    const next = {
      ...s,
      ...(finished ? {tables:s.tables.map(a => a === source ? finished : a)} : {}),
      meals: [m, ...s.meals.filter(x => x.id !== m.id)],
      messages: s.messages.filter(x => !(m.table && x.afterMeal && x.p?.table === m.table)),
      formDrafts: (s.formDrafts || []).filter(x => x.id !== p.formKey && x.id !== p.mergeKey),
    }
    if (!save(next)) return
    const priorAwards=awards.unlocked()
    Object.assign(s, next)
    delete p.formKey
    delete p.draft
    const previous = historyV2.at(-2)
    if (previous?.id === 'S03' && previous.p.meal === m.id) back()
    else {
      root('S01')
      go('S03', { meal: m.id })
    }
    const review = p.reviewAfter && community.mealParams(m)
    if (review) go('F02', review)
    awards.celebrate(priorAwards)
  }
  // The sheet uses the same journal callbacks as the page. Rebind them after an in-place render.
  function mealTools(i, n, editing) {
    const again = t('想再点','Order again')
    return '<button class="meal-heart plain" aria-label="' + again + '" aria-pressed="' +
      (i.again === 'yes') + '" onclick="' + invoke(() => edit(i,'again')(i.again === 'yes' ? '' : 'yes')) +
      '">' + icon('heart') + (editing ? '' : '<span>' + again + '</span>') + '</button>' +
      ib('more',t('评价和照片 ','Rate or add photos to ') + name(i),invoke(() => keepsakes.rate(i,n,editing,repeat(true),mood())),'meal-more')
  }
  function dishGrid(items, draw) {
    const gallery = items.length > 1 && items.some(i => i.photo || itemImage(i))
    return '<div class="eaten-list' + (gallery ? ' gallery' : '') + '">' + items.map(draw).join('') + '</div>'
  }
  function selectMealItem(i,checked) {
    if (checked && i.qty===0) i.qty=1
    i.skip=!checked
  }
  function mealPick(p, i, n) {
    const d = p.draft
    const label = name(i) || t('新菜品','New dish')
    const currency = d.currency || catalog(d.store)?.currency || 'SGD'
    const info = [sgGuide.portion(food(i.dish),null,i.spec || '').spec,i.orderNote, i.price != null ? money(i.price,currency) + (i.qty != 1 ? t('/份',' each') : '') : ''].filter(Boolean)
    if (i.skip) info.unshift(i.qty + t(' 份', i.qty == 1 ? ' serving' : ' servings'))
    const pick = '<div class="meal-pick"><label class="jtick">' + dishThumb(i) +
      '<span class="meal-name"><b>' + esc(label) + '</b><small>' + esc(info.join(' · ')) + '</small>' +
      enjoyRates.hint(i.price,currency,{unit:i.qty!=1 ? t('/份',' each') : ''}) + '</span>' +
      '<input type="checkbox" aria-label="' + esc(label) + '" ' + (!i.skip?'checked ':'') +
      'onchange="' + invoke(el=>{selectMealItem(i,el.checked);render()}) + '"></label></div>'
    if (i.skip) return box(pick)
    const custom = !i.dish ? field(t('菜名','Dish'),i.name,v => {
      i.name = i.en = v
      save()
    }) : ''
    const portion = '<div class="meal-portion"><label><input type="number" data-figure-mode="slide" inputmode="decimal" min="0" step="any" ' +
      'aria-label="' + t('实际份数','My portions') + '" onfocus="this.select()" value="' + esc(i.qty ?? '') + '" oninput="' +
      invoke(el => edit(i,'qty',false)(el.value)) + '">' + t('份','×') + '</label>' + mealTools(i,n,true) + '</div>'
    return box(pick + custom + portion + (!i.dish ? action(t('移除','Remove'), () => {
      p.removedFood = { n, item: d.items.splice(n, 1)[0] }
      render()
    },'plain') : ''))
  }
  function mealFooter(p, selectedCount) {
    const d = p.draft
    const all = p.finish && !p.hasIntake && !selectedCount && !p.mergeKey && d.items.length && d.items.every(i=>i.dish)
    const primary = p.hasIntake ? (selectedCount ?
      t((p.finish?'结束并保存':'保存')+' '+selectedCount+' 道菜',(p.finish?'Finish & save ':'Save ')+selectedCount+(selectedCount===1?' dish':' dishes')) :
      t('只记录到店','Save visit only')) : all ? t('全部吃过，结束并保存','Ate all · Finish & save') :
      p.finish ? t('结束并保存','Finish & save') : p.meal ? t('保存修改','Save changes') : t('确认吃过，保存记录','Confirm and save')
    const saveAndReview = community.mealParams(d) ? action(t('保存并写短评','Save & review'), () => {
      p.reviewAfter = true
      saveMeal(p)
    },'save-review') : ''
    return foot((p.finish ? '<small class="finish-hint">' + icon('lock') +
      t('保存后，这一桌不能再改菜', 'Saving ends the table. Dishes will be read-only.') + '</small>' : '') +
      saveAndReview + action(primary, () => {
        p.reviewAfter = false
        if (all) {
          for (const i of d.items) i.skip = false
          render()
        }
        saveMeal(p)
      },'primary'))
  }
  // A diner may go back and add dishes while a partially filled journal entry is open.
  function resumePicks(draft, currentItems) {
    const pending = [...draft.items]
    draft.items = currentItems.map(item => {
      const index = pending.findIndex(old => old.dish === item.dish && old.spec === item.spec &&
        (!old.motionId || old.motionId === item.motionId))
      if (index < 0) return item
      const [prior] = pending.splice(index, 1)
      return { ...prior, price:item.price, motionId:item.motionId }
    })
    // Keep explicitly logged dishes and handwritten additions, even if removed from the table.
    draft.items.push(...pending.filter(i => !i.motionId || !i.skip))
  }
  function mealPlace(p, d, venue) {
    const manual = !venue && (p.manualPlace || d.place)
    const selected=manual ? '@manual' : d.store || ''
    const loose=t('不指定','None'), typed=t('手填店名','Enter a name')
    const placeSelect = !p.table && !p.meal ? venuePicker.field(
      t('用餐门店','Place'),manual ? typed : venuePicker.label(d.store,loose),
      invoke(()=>venuePicker.open({value:selected,extras:[['',loose],['@manual',typed]],accept:value=>{
        const id = value === '@manual' ? '' : value
        // Switching between a typed name and no venue keeps hand-entered dishes.
        if ((d.store || '') !== id) {
          if (d.items.length && !confirm(t('换店会清空本次菜品，继续吗？', 'Change place and clear these dishes?')))
            return render()
          if (hasPayment(d)) d.paidCurrency = paidUnit(d)
          else delete d.paidCurrency
          d.store = id
          delete p.removedFood
          d.items = []
          d.country = d.city = id && !catalog(id).private ? 'Singapore' : ''
        }
        p.manualPlace = value === '@manual'
        if (!p.manualPlace) d.place = ''
        render()
        if (p.manualPlace) document.querySelector('.meal-place input')?.focus()
      }}))
    ) : ''
    const label = placeSelect ? t('店名', 'Name') : t('店名（选填）', 'Place (optional)')
    return '<div class="meal-place">' + placeSelect +
      (!venue && (manual || !placeSelect) ? field(label, d.place, edit(d, 'place', false)) : '') + '</div>'
  }
  function editMeal(p) {
    p.draft ??= newMeal(p)
    // Older drafts used only the venue. Move them by their actual plan, never by the page being opened.
    const base = 'meal:' + JSON.stringify([p.meal, p.table, p.store, p.candidate?.source]) + (p.fromDish ? ':dish:' + p.fromDish : '')
    const legacy = s.formDrafts?.find(x => x.id === base && x.value.planId)
    if (legacy) legacy.id = base + ':plan:' + legacy.value.planId
    const plan = p.candidate?.planId || p.draft.planId
    const currentItems = p.finish && !p.mergeKey && !p.formKey && p.draft.items
    beginDraft(p, plan ? base + ':plan:' + plan : base)
    const d = p.draft,
      venue = catalog(d.store)
    if (p.finish) p.finishStamp ??= diningTableStamp(table(d.table))
    if (currentItems && p.resumed) resumePicks(d, currentItems)
    const duplicate = p.duplicate && possibleDuplicate(d,p.meal)
    const add = (i) => {
      d.items.push(i)
      render()
    }
    const monthOnly=d.date?.length===7
    const dateField=field(monthOnly?t('月份','Month'):t('日期','Date'),d.date,edit(d,'date',false),monthOnly?'month':'date')
    const selectedCount = d.items.filter(i => !i.skip).length
    const options = menuFor(d.store)
    const standalone = !p.table && !p.meal && !p.candidate
    const recordable = standalone ? s.tables.filter(v => !v.left && (v.items.length || v.status !== 'draft')) : []
    const importTable = recordable.length ? action(t('从餐桌导入', 'From table'), () =>
      choose(t('选择餐桌', 'Choose a table'), recordable.map(v => [
        [catalog(v.store) && name(catalog(v.store)), tableIdentifier(v), v.items.map(name).join(', ')]
          .filter(Boolean).join(' · ') || t('未命名的一桌', 'Untitled table'),
        () => go('S02', { table: v.id }),
      ])), 'plain meal-import') : ''
    const precision = !p.table && !d.planId ? action(monthOnly?t('填写具体日期','Use exact date'):t('只记得月份','Only know the month'),()=>{
      if (monthOnly) d.date=p.preciseDate?.startsWith(d.date+'-') ? p.preciseDate : ''
      else {p.preciseDate=d.date;d.date=(d.date || today()).slice(0,7)}
      render()
    },'plain precision-switch') : ''
    return (
      title(p.meal ? t('编辑这一顿', 'Edit meal') : t('记一顿', 'Log a meal'),
        p.finish && !p.mergeKey ? ib('more',t('更多记录方式','Other ways to finish'), invoke(() =>
          choose(t('结束用餐','Finish meal'), [
            [t('结束，稍后记','Finish and log later'), () => finishLater(p.table)],
            ...(!selectedCount ? [[t('只记到店','Save visit only'), () => { p.reviewAfter = false; saveMeal(p) }]] : []),
          ]))) : importTable) +
      draftNotice(p) +
      (p.mergeKey ? cap(t('已补入缺少的菜品和空白信息，同名同规格的菜保留原份数。请核对后保存。',
        'Missing details added. Matching dishes keep their original portions. Review before saving.')) : '') +
      (standalone ? journalInput.view(p) : '') +
      (venue && (p.table || p.meal || p.fromDish)
        ? '<div class="meal-when"><b>' + esc(name(venue)) + '</b>' + dateField + '</div>' + precision
        : '<div class="jbox meal-where">' + mealPlace(p, d, venue) +
          '<div class="meal-date">' + dateField + precision + '</div></div>') +
      '<section class="jblock meal-selection"><div class="between"><h3>' +
        t('吃过的菜','What I ate') + '</h3>' +
        (d.items.length ? '<span class="meal-count" role="status" data-figure-key="meal-selection" data-figure-mode="pop">' +
          (selectedCount ? selectedCount + ' / ' + d.items.length : '') + '</span>' : '') +
        (d.items.length > 1 ? action(selectedCount === d.items.length ? t('取消全选','Deselect all') : t('全选','Select all'), () => {
          const skip = selectedCount === d.items.length
          for (const i of d.items) selectMealItem(i,!skip)
          render()
        }, 'plain') : '') + '</div>' +
        dishGrid(d.items, (i,n) => mealPick(p,i,n)) +
          (p.removedFood
            ? action(t('撤销移除', 'Undo removal'), () => {
                d.items.splice(p.removedFood.n, 0, p.removedFood.item)
                delete p.removedFood
                render()
              })
            : '') +
          (d.items.length ? '<details class="meal-extras"><summary>' + t('补记菜品','Add other dishes') + '</summary>' : '') +
          (options.length ? btn(icon('food')+'<span class="grow">'+t('从本店菜单添加','Add from menu')+'</span>'+icon('next'),invoke(()=>
            venuePicker.menu({store:d.store,multiple:true,chosen:d.items.filter(i=>!i.skip).map(i=>i.dish),
              accept:items=>{
                for (const item of items) {
                  const previous=d.items.find(i=>i.dish===item.id)
                  if (previous) selectMealItem(previous,true)
                  else d.items.push(menuItem(item))
                }
                render()
              }})),'line add-menu-dishes') : '')+
          action(t('手填菜名', 'Enter a dish'), () => add({ name: '', qty: 1 })) +
          (d.items.length ? '</details>' : '') + '</section>' +
      box(
        paymentField(d) +
          '<div class="meal-party-size"><label for="meal-party-size">'+t('用餐人数','Party size')+
          '<small>'+t('含自己','Including you')+'</small></label>'+
          '<input id="meal-party-size" type="number" data-figure-mode="slide" inputmode="numeric" min="1" max="1000" step="1" value="'+esc(d.count ?? '')+
          '" placeholder="'+esc(awardRules.partySize(d) || t('选填','Optional'))+'" oninput="'+invoke(el=>edit(d,'count',false)(el.value))+'"></div>'+
          '<details class="meal-extras" ' + (d.note || d.photo ? 'open' : '') + '><summary>' +
          t('手记和照片', 'Notes and photos') + '</summary>' +
          field(t('私人手记', 'Private note'), d.note, edit(d, 'note', false), 'area') +
          photoPicker(d) + '</details>' +
          '<details class="meal-extras" ' +
          (p.extraOpen ? 'open' : '') +
          ' ontoggle="' +
          invoke((el) => (p.extraOpen = el.open)) +
          '"><summary>' +
          t('同行人、时间和地点', 'Companions, time and location') +
          '</summary>' +
          field(t('时间（选填）', 'Time (optional)'), d.time, edit(d, 'time', false), 'time') +
          '<div class="journal-pair">' +
          field(t('国家', 'Country'), d.country, edit(d, 'country', false)) +
          field(t('城市', 'City'), d.city, edit(d, 'city', false)) +
          '</div>' +
          field(t('同行人', 'With'), d.companions, edit(d, 'companions', false)) +
          (s.people.length
            ? s.people
                .map((o) =>
                  tick(o.name, guests(d.companions).includes(o.name), (on) => {
                    const list = guests(d.companions).filter((x) => x !== o.name)
                    if (on) list.push(o.name)
                    d.companions = list.join('、')
                    d.party = s.people.filter((x) => list.includes(x.name)).map((x) => x.id)
                    render()
                  }),
                )
                .join('')
            : '') +
          field(t('场合', 'Occasion'), d.occasion, edit(d, 'occasion', false)) +
          '</details>',
      ) +
      (duplicate ? duplicateNotice(p,duplicate) : '') +
      (duplicate ? '' : mealFooter(p, selectedCount))
    )
  }
  function mealItem(item, meal, index) {
    const storeId = meal.store
    const code = meal.currency || catalog(storeId)?.currency || 'SGD'
    const meta = [sgGuide.portion(food(item.dish),null,item.spec || '').spec, item.price != null ? t('单价 ', 'Unit price ') + money(item.price,code) : '']
      .filter(Boolean).join(' · ')
    const line = item.motionId || [item.dish || name(item),index]
    const content = dishThumb(item) + '<span class="grow meal-name"><b>' + esc(name(item)) + ' × ' +
      '<span data-figure-mode="slide" data-figure-key="portion-'+esc(JSON.stringify([meal.id,line]))+'">'+
      esc(item.qty) + '</span></b>' + (meta ? '<small>' + esc(meta) + '</small>' : '') +
      enjoyRates.hint(item.price,code) + '</span>'
    if (!food(item.dish)) return '<div class="meal-item">' + content + '</div>'
    return btn(content + icon('next'), jump('D03',{store:storeId, dish:item.dish}), 'meal-item')
  }
  function retryDeletion() {
    const {id,p}=current()
    const m=s.meals.find(meal=>meal.id===p.meal)
    if (id!=='S03' || !m || p.confirmedDeletion!==m.id) return
    const next = {...s, meals:s.meals.filter(x=>x.id!==m.id),
      tables:s.tables.map(a=>a.id===m.table ? {...a,journalDismissed:true} : a),
      formDrafts:(s.formDrafts || []).filter(x=>!x.id.startsWith('meal:') || x.value?.id!==m.id),
      messages:s.messages.filter(x=>x.p?.meal!==m.id)}
    if (!save(next,'journal.retryDeletion()')) return
    Object.assign(s,next)
    root('S01')
  }
  function visitNext(m) {
    if (!catalog(m.store)) return ''
    const id = publicPlace(m.store)
    const again = m.items.find(i => i.again === 'yes' && food(i.dish)?.store === id)
    return '<div class="visit-next">' +
      btn(icon('rows') + t('查看菜单', 'Menu'), jump('D01', { store:id })) +
      savedPlanButton(id, again?.dish || '', 'calendar') +
      '<button aria-label="' + t('帮我配下一桌','Suggest a new meal') + '" onclick="' +
        invoke(() => openMealAssistant(id)) + '">' + icon('spark') + t('AI 配菜','Suggest') + '</button>' +
      btn(icon('plus') + t('再开一桌', 'New table'), invoke(() => {
        const a = newTable(id)
        go('D01', { store:id, table:a.id, forTable:a.id })
      })) + '</div>'
  }
  function visitStepper(p,m) {
    const list=visitSequence(p)
    const i=list.indexOf(m)
    if (i<0 || list.length<2) return ''
    const step=(k,label,symbol)=>'<button type="button" class="plain" aria-label="'+label+'" '+
      (list[k] ? 'onclick="'+invoke(()=>openVisit(list[k],list))+'"' : 'disabled')+'>'+icon(symbol)+'</button>'
    return '<div class="visit-stepper">'+step(i-1,t('下一次用餐','Newer visit'),'back')+
      '<button class="visit-index" type="button" aria-haspopup="dialog" aria-label="'+
      t('浏览这 '+list.length+' 顿饭','Browse these '+list.length+' meals')+'" onclick="'+invoke(()=>visitList(list,m))+
      '"><span aria-live="polite" data-figure-mode="slide" data-figure-key="meal-index">'+(i+1)+' / '+list.length+'</span></button>'+
      step(i+1,t('上一次用餐','Earlier visit'),'next')+'</div>'
  }
  function detail(p) {
    const m = s.meals.find((v) => v.id === p.meal)
    if (!m) return title(t('用餐记录', 'Meal')) + cap(t('这条记录已删除。', 'This meal was removed.'))
    const partySize=awardRules.partySize(m)
    const energy = energyFor(m.items)
    const point=foodEarth.mealPoint(m)
    const location=point?
      '<button class="meal-point" aria-label="'+esc((earthLive.ready()?t('在地球上查看','Show on globe'):t('在 Google 地图查看','Open in Google Maps'))+' · '+point.heading)+
        '" onclick="'+invoke(()=>earthLive.ready()?foodEarth.locateVisit(m.id):footprintLinks(point))+'">'+icon('map')+esc(cityLabel(m.city)||point.heading)+icon('next')+'</button>':
      m.city?'<span>'+icon('map')+esc(cityLabel(m.city))+'</span>':''
    return (
      title(
        t('这一顿', 'My meal'),
        action(t('编辑', 'Edit'), () => go('S02', { meal: m.id }), 'plain'),
      ) +
      '<section class="visit-cover"'+(photoOf(m)?' data-cover':'')+'>' + mn.photo(photoOf(m),mealName(m),'visit-picture','jhero') +
      '<div class="visit-heading"><div class="visit-date"><span>'+esc([m.date,m.time].filter(Boolean).join('  ·  '))+'</span>'+visitStepper(p,m)+'</div>' +
      '<h2>' + esc(mealName(m)) + '</h2></div></section>' +
      '<div class="visit-meta">' +
      location +
      (m.companions || m.occasion || partySize ? '<span>'+icon('people')+
        esc([partySize ? partyText(partySize) : '',m.companions,m.occasion].filter(Boolean).join(' · '))+'</span>' : '') +
      (hasPayment(m) ? '<div class="visit-paid"><small>'+t('实付','Paid')+'</small> <b data-figure-mode="slide" data-figure-key="paid-'+esc(m.id)+'">'+esc(paymentText(m))+'</b>' +
        enjoyRates.hint(m.paid,paidUnit(m),{today:true})+'</div>' : '') +
      '</div>' +
      (m.note ? '<p class="private-memory"><small>'+icon('lock')+t('私人手记','Private note')+'</small>'+esc(m.note)+'</p>' : '') +
      (window.canFinishRecorded(m)
        ? box(
            row(
              t('结束这一桌', 'Finish this table'),
              t('用餐已记录，点菜清单仍可修改', 'Meal saved. The table is still open.'),
              () => window.finishRecorded(m),
            ),
          )
        : '') +
      (!m.items.length
        ? ''
        : block(
            t('我吃过的菜', 'What I ate'),
            (energy.known ? '<div class="jcaption">'+t('约 ','Approx. ')+
              '<span data-figure-mode="count" data-figure-key="energy-'+esc(m.id)+'">'+energy.total+'</span> kcal'+
              (energy.omitted.length ? t(' · 未计入 ',' · Excludes ')+esc(energy.omitted.map(name).join('、')) : '')+'</div>' : '') +
            dishGrid(m.items, (i, n) => box(mealItem(i, m, n) +
              (i.again === 'no' || i.like || i.note ? '<small class="dish-memory">' +
                esc([i.again === 'no' && t('不再点','Skip next time'), mood().find(([k])=>k===i.like)?.[1], i.note].filter(Boolean).join(' · ')) + '</small>' : '') +
              '<div class="meal-feedback">' + mealTools(i,n,false) + '</div>')),
          )) +
      awards.mealEntry(m.id) + community.mealAction(m) +
      visitNext(m) +
      (placeKey(m) && byTime().some(x=>x.id!==m.id && placeKey(x)===placeKey(m)) ?
        block(t('同店其他用餐', 'Other visits here'),
          box(entries(byTime().filter(x=>x.id!==m.id && placeKey(x)===placeKey(m))))) : '') +
      (placeKey(m) ? block(t('门店评价 · 仅自己可见', 'Private place review'), box(placeRating(m))) :
        box(btn(icon('map')+esc(t('补充门店','Add venue')),jump('S02',{meal:m.id}),'plain complete-venue'))) +
      action(
        t('删除这一顿', 'Delete meal'),
        () => {
          if (confirm(t('删除记录并更新星图？', 'Delete this meal and update your map?'))) {
            p.confirmedDeletion=m.id
            retryDeletion()
          }
        },
        'danger',
      )
    )
  }
  function messageContext(m) {
    const a = m.p?.table && table(m.p.table)
    const list = m.p?.list && s.lists.find(l => l.id === m.p.list && !l.left)
    const place = catalog(m.p?.store || (a && !a.left && a.store))
    const source = name(place) || list?.name || categoryLabels().find(([k]) => k === m.kind)?.[1]
    const stamp = m.createdAt ? new Date(m.createdAt).toLocaleString(t('zh-CN','en-GB'),
      {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}) : ''
    return [source,stamp].filter(Boolean).join(' · ')
  }
  function inboxRow(m,onOpen) {
    const scheduled=s.plans.find(x=>x.id===m.p?.plan)
    const source=catalog(scheduled?.store || m.p?.store || s.tables.find(x=>x.id===m.p?.table)?.store)
    const art=menuPhoto(dish(scheduled?.wish)) || (source && menuPhoto(source))
    if(art && source && scheduled && m.kind==='plan' && scheduled.date && !mealForPlan(scheduled)){
      const stamp=new Date(scheduled.date+'Z')
      const when=Number.isFinite(+stamp)?stamp.toLocaleDateString(t('zh-CN','en-GB'),{
        month:'short',day:'numeric',weekday:'short',timeZone:'UTC'})+' · '+scheduled.date.slice(11,16):scheduled.date
      return btn(cinema.art(art)+cinema.credit(art)+
        '<span class="plan-alert">'+(m.read?'':'<i aria-hidden="true"></i><span class="visually-hidden">'+t('未读，','Unread, ')+'</span>')+
        esc(name(m))+'</span><time>'+esc(when)+'</time><strong>'+esc(name(source))+icon('next')+'</strong>',
        invoke(onOpen),'inbox-row scheduled-message'+(m.read?' seen':''))
    }
    const symbol={group:'people',plan:'calendar',saved:'heart'}[m.kind] || 'bell'
    const context=messageContext(m)
    return btn('<span class="inbox-art">'+(art ? pic(art.src) : icon(symbol))+
      (m.read?'':'<i aria-hidden="true"></i>')+'</span><span><b>'+
      (m.read?'':'<span class="visually-hidden">'+t('未读，','Unread, ')+'</span>')+esc(name(m))+'</b>'+
      (context?'<small>'+esc(context)+'</small>':'')+'</span>'+icon('next'),invoke(onOpen),'jrow inbox-row'+(m.read?' seen':''))
  }
  function inbox(p) {
    const categories = categoryLabels().filter(([k]) => s.messages.some(m => m.kind === k))
    const activity=publicReviews.inbox()
    if(!s.messages.length&&activity)return title(t('消息中心','Inbox'))+activity
    if (!s.messages.length) return title(t('消息中心','Inbox')) +
      '<section class="first-meal">' + icon('bell') + '<h2>' + t('暂无消息','No messages') + '</h2></section>'
    if (categories.length < 2 || !categories.some(([k]) => k === p.cat)) p.cat = ''
    if (p.unread && !s.messages.some(m=>!m.read)) p.unread = false
    const rows = s.messages.filter((m) => (!p.cat || m.kind === p.cat) && (!p.unread || !m.read))
    return (
      title(t('消息中心', 'Inbox')) + activity+
      (categories.length > 1 ? choices([['', t('全部', 'All')], ...categories], p.cat, edit(p, 'cat'),true) : '') +
      (p.unread || (s.messages.some(m => m.read) && s.messages.some(m => !m.read))
        ? tick(t('仅看未读', 'Unread only'), p.unread, edit(p, 'unread')) : '') +
      (rows.length
        ? box(
            rows
              .map((m) =>
                inboxRow(m,() => {
                    m.read = true
                    save()
                    if (
                      !pages[m.route] ||
                      (m.p?.table && (!table(m.p.table) || table(m.p.table).left)) ||
                      (m.p?.meal && !s.meals.some(x => x.id === m.p.meal)) ||
                      (m.p?.plan && !s.plans.some((x) => x.id === m.p.plan)) ||
                      (m.p?.list && !s.lists.some((x) => x.id === m.p.list && !x.left)) ||
                      (m.p?.store && !catalog(m.p.store))
                    ) {
                      render()
                      toast(t('原内容已失效', 'This item is no longer available'))
                      return
                    }
                    if (m.route === 'L01' && m.p?.section !== 1)
                      return root('S01',{shelf:m.p?.section === 2 ? 'plans' : 'want'})
                    go(m.route, { ...m.p })
                  },
                ),
              )
              .join(''),
          )
        : cap(p.unread ? t('没有未读消息','No unread messages') : t('暂无消息', 'No messages'))) +
      (rows.some(m => !m.read)
        ? action(p.cat ? t('将此类标为已读','Mark category as read') : t('全部标为已读', 'Mark all as read'), () => {
            const unread = rows.filter(m => !m.read)
            unread.forEach(m => m.read = true)
            render()
            toast(t('已标为已读','Marked as read'), () => {
              unread.forEach(m => m.read = false)
              render()
            })
          })
        : '')
    )
  }
  function me() {
    const latest = byTime()[0]
    const image = cinema.mealArt(latest)
    const answers=s.profile.tasting
    const quizDishes=agentTools.memory.quizIDs(answers).map(food).filter(Boolean)
    const likes=quizDishes.filter(d=>answers?.[d.id]==='like')
    const poster=likes[0] || quizDishes.find(d=>!answers?.[d.id]) || quizDishes[0]
    const personal=likes.length?menuPhoto(poster):{src:'images/salon-pavilion.jpg'}
    const recent = latest ? btn(
      (image ? pic(image.src,'recent-photo'):icon('food'))+
      '<span><small>'+t('最近一顿','Last meal')+' · '+esc(latest.date)+'</small><b>'+
      esc(mealName(latest))+'</b><span>'+esc(latest.items.filter(i=>!i.skip).map(name).join(t('、',', ')))+'</span></span>'+icon('next'),
      jump('S03',{meal:latest.id}), 'recent-meal') : ''
    const pendingQuiz=s.formDrafts?.find(x=>x.id==='profile:quiz')
    const quiz = btn(icon('spark')+(pendingQuiz?t('继续测试','Resume quiz'):t('口味测试','Taste quiz')),jump('M03',{quiz:true}),'taste-entry')
    return (
      '<div class="profile-menu">'+
      '<div class="profile-hero">'+cinema.art(personal)+cinema.title(t('我的','Me'))+
      '<div class="profile-quiz">'+quiz+'</div></div>'+
      (latest ? summary(s.meals,true) : '')+
      awards.entry()+
      (publicReviews.enabled?box(row(t('发现账号','Discover account'),publicReviews.me?.name||t('登录或注册','Sign in or join'),
        ()=>publicReviews.account(),'','user')):'')+
      box(
        row(t('我的饮食档案', 'My food profile'), s.profile.taste || likes.map(name).join(' · '), () => go('M03'), '', 'food') +
          row(t('同行人', 'Dining companions'), s.people.map((o) => o.name).join(' · '), () =>
            go('M03', { people: true }), '', 'people',
          ),
      ) +
      box(
        row(
          t('消息中心', 'Inbox'),
          publicReviews.unread||s.messages.some((m) => !m.read)
            ? (publicReviews.unread+s.messages.filter((m) => !m.read).length) + t(' 条未读', ' unread')
            : '',
          () => go('H05'), '', 'bell', 'unread',
        ) +
          row(t('设置与隐私', 'Settings & privacy'), '', () => go('M04'), '', 'filter'),
      ) + recent +
      '</div>'
    )
  }
  function commitProfile(p, changes, removing = false) {
    let drafts=(s.formDrafts || []).filter(x=>x.id!==p.formKey)
    if (p.quizOnly) {
      // Carry the explicit vote into an unsaved profile without committing
      // or discarding its allergies, exclusions, spending limit or name.
      drafts=drafts.map(item=>item.id==='profile:self' ?
        {...item,value:{...item.value,tasting:changes.profile.tasting}} : item)
    } else if (changes.profile && (p.changedQuiz || removing)) {
      drafts=drafts.filter(item=>item.id!=='profile:quiz')
    }
    const next = {...s, ...changes, formDrafts:drafts}
    if (!save(next, removing ? 'journal.retryProfile(true)' : 'journal.retryProfile(false)')) return
    Object.assign(s, next)
    delete p.formKey
    back()
    if (!removing) toast(t('档案已保存', 'Profile saved'))
  }
  function retryProfile(removing) {
    if (current().id !== 'M03') return
    document.querySelector(removing ? '.jr button.danger' : '.jr .sticky .primary')?.click()
  }
  function tasteQuiz(p,o) {
    const selected=o.tasting || {}
    const samples=agentTools.memory.quizIDs(selected).map(food).filter(Boolean)
    const count=samples.filter(v=>selected[v.id]).length
    const done=count===samples.length && !p.revise
    const index=Math.min(p.sample ?? Math.max(0,samples.findIndex(d=>!selected[d.id])),samples.length-1)
    const d=samples[index]
    if (!d) return ''
    const options=[['like',t('喜欢','Like')],['dislike',t('不喜欢','Dislike')],
      ['unknown',t('没吃过','Not tried')],['depends',t('看场合','Depends')]]
    const show=i=>{
      p.sample=Math.min(Math.max(i,0),samples.length-1)
      p.revise=true
      render(0)
      finishingTouches.tasting(index,p.sample)
    }
    const vote=value=>{
      p.changedQuiz=true
      o.tasting={...selected}
      if (selected[d.id]===value) {
        delete o.tasting[d.id]
        return render()
      }
      o.tasting[d.id]=value
      p.revise=false
      // Continue from the current dish, even when a previous answer was edited.
      for (let step=1;step<samples.length;step++) {
        const n=(index+step)%samples.length
        if (!o.tasting[samples[n].id]) {p.sample=n;break}
      }
      render(0)
      finishingTouches.tasting(index,p.sample)
    }
    const image=menuPhoto(d)
    const summary=(p.quiz?t('已选','Answered'):t('口味测试','Taste quiz'))+' · '+count+' / '+samples.length
    const progress='<div class="taste-progress" aria-hidden="true">'+samples.map((sample,n)=>
      '<i class="'+(n===index?'current':selected[sample.id]?'answered':'')+'"></i>').join('')+'</div>'
    const hero=p.quiz && !done ? '<div class="poster taste-question" data-motion-key="taste-'+esc(d.id)+'" data-cover>'+
      cinema.art(image)+cinema.credit(image)+'<h2 aria-live="polite" aria-atomic="true">'+
      esc(d.artKey==='salmon-nigiri'?t('三文鱼握寿司','Salmon nigiri'):name(d))+'</h2>'+progress+'</div>' : ''
    const answers=done ? '<div class="taste-check">'+samples.map((sample,i)=>{
      const answer=options.find(([k])=>k===selected[sample.id])?.[1]
      const image=menuPhoto(sample)
      return btn((image ? '<span class="result-photo">'+pic(image.src,'')+
        (image.label?'<small>'+esc(image.label)+'</small>':'')+'</span>':'')+
        '<span class="vote-text"><b>'+esc(name(sample))+'</b><small>'+
        (selected[sample.id]==='like'?icon('heart'):'')+esc(answer)+icon('next')+'</small></span>',invoke(()=>show(i)),
        'jrow taste-result vote-'+esc(selected[sample.id]))
    }).join('')+'</div>' : ''
    const refresh=action(t('重测','Reset'),()=>{
      const answers=o.tasting
      p.changedQuiz=true
      delete o.tasting
      p.sample=0
      p.revise=false
      render(0)
      toast(t('已重置本次选择','Choices cleared'),()=>{
        if (p!==current().p) return
        o.tasting=answers
        delete p.sample
        render(0)
      })
    },'plain quiz-reset')
    const prev=index ? action(t('上一道','Previous'),()=>show(index-1),'plain') : '<span></span>'
    const next=index<samples.length-1 ? action(t('下一道','Next'),()=>show(index+1),'plain') :
      action(t('回到未选','First unanswered'),()=>show(samples.findIndex(d=>!selected[d.id])),'plain')
    const progressAttrs='data-figure-key="taste-progress" data-figure-mode="pop"'
    return hero+(p.quizOnly?'<section class="taste-quiz direct-quiz" open><div class="direct-count" role="status" '+progressAttrs+'>'+summary+'</div>' :
      '<details class="taste-quiz" '+(p.quiz?'open':'')+' ontoggle="'+invoke(el=>{
      if (!!p.quiz===el.open) return
      p.quiz=el.open
      render(0)
    })+'"><summary '+progressAttrs+'>'+summary+'</summary>')+
      (done ? answers+refresh :
        choices(options,selected[d.id],vote,true)+
        '<div class="between taste-controls">'+prev+
        (selected[d.id] ? action(t('撤回这道选择','Undo this choice'),()=>vote(selected[d.id]),'plain quiz-undo') :
          count ? refresh : '')+
        (count===samples.length ? action(t('完成','Done'),()=>{p.revise=false;render(0)},'plain') :
          next)+'</div>')+(p.quizOnly?'</section>':'</details>')
  }
  // Only explicit companion IDs count. Matching a typed name could show
  // the wrong person's meals, even within a single device.
  const mealsTogether = id=>id ? byTime().filter(meal=>meal.party?.includes(id)) : []
  function companionListing(list){
    const privacy=t('档案仅你可见。选择档案不会发出邀请。','Profiles are private. Choosing a profile sends no invitation.')
    const rows=list.map(person=>{
      const first=Array.from(person.name.trim())[0]?.toUpperCase() || '·'
      const meals=mealsTogether(person.id)
      const art=cardinal(meals.map(photoOf)).slice(0,3)
      return btn('<span aria-hidden="true" class="initial">'+esc(first)+'</span>'+
        '<span><b>'+esc(person.name)+'</b>'+(person.taste?'<small>'+esc(person.taste)+'</small>':'')+'</span>'+
        (art.length?'<span class="companion-moments" aria-hidden="true">'+art.reverse().map(src=>pic(src,'')).join('')+'</span>':'')+
        icon('next'),invoke(()=>go('M03',{person:person.id})),'jrow companion-link')
    }).join('')
    return title(t('同行人','Companions')) + '<div class="companions">'+
      (list.length ? box(rows) : '<div class="portrait-pair">'+icon('people')+'</div>')+
      btn(icon('plus')+t('添加同行人','Add companion'),invoke(()=>go('M03',{person:'new'})),'companion-add')+
      '<div class="profile-privacy">'+icon('lock')+esc(privacy)+'</div></div>'
  }
  function profileCover(self,o){
    const meals=self ? [] : mealsTogether(o.id)
    const liked=self && Object.keys(o.tasting||{}).find(id=>o.tasting[id]==='like' && menuPhoto(food(id)))
    const photo=self ? (liked?menuPhoto(food(liked)):{src:'images/salon-pavilion.jpg'}) : {src:meals.map(photoOf).find(Boolean)}
    const browse=meals.length ? btn('<span data-figure-mode="count" data-figure-enter>'+
      t('一起吃过 '+meals.length+' 顿',meals.length+(meals.length===1?' meal together':' meals together'))+'</span>'+icon('next'),
      invoke(()=>visitList(meals,null,t('一起吃过','Meals together'))),'with-visits'):''
    const avatar=!self ? '<span class="companion-portrait" aria-hidden="true">'+
      (o.name?.trim()?esc(Array.from(o.name.trim())[0]?.toUpperCase()):icon('user'))+'</span>':''
    return '<div class="taste-cover poster'+(self?'':' friend-cover')+'" data-cover>'+cinema.art(photo)+cinema.credit(photo)+
      '<div>'+avatar+'<h2>'+(self?t('我的口味','My tastes'):esc(o.name || t('同行人档案','Companion profile')))+'</h2>'+
      '<div class="friend-meta"><div class="profile-privacy">'+icon('lock')+t('仅自己可见','Only visible to you')+
      '</div>'+browse+'</div></div></div>'
  }
  function profileField(o,key,label,hint,options,area=false){
    const change=edit(o,key,false)
    const write=value=>{change(value);sync()}
    function input(){return document.querySelector('.trait[data-key="'+key+'"] :is(textarea,input)')}
    function sync(){
      const control=input()
      if(!control)return
      const picked=control.value.split(/[、，,;；\n]/).map(canonical)
      for(const b of control.closest('.trait').querySelectorAll('button'))b.setAttribute('aria-pressed',String(picked.includes(canonical(b.value))))
    }
    const toggle=value=>{
      const control=input()
      if(!control)return
      const raw=control.value
      const parts=raw.split(/([、，,;；\n])/)
      const match=parts.findIndex((s,i)=>i%2===0&&canonical(s)===canonical(value))
      if(match<0)control.value=raw.trim() ? raw.replace(/[、，,;；\s]+$/u,'')+t('、',', ')+value : value
      else{
        parts.splice(match>0?match-1:0,2)
        control.value=parts.join('').trim()
      }
      write(control.value)
      control.focus({preventScroll:true})
    }
    const selected=String(o[key]||'').split(/[、，,;；\n]/).map(canonical)
    return '<div class="trait" data-key="'+key+'">'+field(label,o[key],write,area?'area':'text',hint)+
      '<div class="trait-options" role="group" aria-label="'+t('常用选项','Suggestions')+'">'+options.map(choice=>
        '<button type="button" value="'+esc(choice)+'" aria-pressed="'+selected.includes(canonical(choice))+
        '" onmousedown="event.preventDefault()" onclick="'+invoke(()=>toggle(choice))+'">'+esc(choice)+'</button>').join('')+'</div></div>'
  }
  function profiles(p) {
    if (p.people && !p.person)return companionListing(s.people)
    const self = !p.person
    p.quizOnly ??= self && !!p.quiz
    if (p.quizOnly) {
      p.draft ??= copy({tasting:s.profile.tasting})
      beginDraft(p,'profile:quiz')
      const o=p.draft
      return title(t('口味测试','Taste quiz'))+tasteQuiz(p,o)+
        foot(action(t('保存档案','Save profile'),()=>{
          const profile={...s.profile}
          if (o.tasting && Object.keys(o.tasting).length) profile.tasting=copy(o.tasting)
          else delete profile.tasting
          commitProfile(p,{profile})
        },'primary'))
    }
    p.draft ??= copy(self ? s.profile : s.people.find((v) => v.id === p.person) || { id: uid() })
    p.draft.exclusions ??= p.draft.avoid || ''
    beginDraft(p, 'profile:' + (p.person || 'self'))
    const o = p.draft
    const budgetUnit = o.budgetCurrency || s.currency || 'SGD'
    return (
      title(p.quiz?t('口味测试','Taste quiz'):t('饮食档案','Food profile')) +
      (self && p.quiz ? '' : profileCover(self,o)) +
      (self ? tasteQuiz(p,o) : '') +
      draftNotice(p) +
      box(
        (self ? '' : field(t('称呼', 'Name'), o.name, value=>{
          edit(o,'name',false)(value)
          const first=Array.from(value.trim())[0]
          const avatar=document.querySelector('.companion-portrait')
          if(avatar && first)avatar.textContent=first.toUpperCase()
          else if(avatar)avatar.innerHTML=icon('user')
          const heading=document.querySelector('.friend-cover h2')
          if(heading)heading.textContent=value.trim()||t('同行人档案','Companion profile')
        })) +
          profileField(o,'taste',t('口味、菜系和食材','Taste, cuisines and ingredients'),
            t('如：喜欢酸辣，偏爱清蒸鱼','e.g. Tangy, spicy food and steamed fish'),
            t(['清淡','微辣','酸辣','鲜味','炭烤','清蒸'],['Light','Mild','Tangy','Savoury','Grilled','Steamed']),true),
      ) +
      box(
          '<div class="profile-limits">' +
          profileField(o,'allergy',t('食物过敏','Food allergies'),t('如：花生、虾','e.g. peanuts, shrimp'),
            t(['花生','虾','鱼','牛奶','鸡蛋','坚果','小麦'],['Peanuts','Shrimp','Fish','Milk','Egg','Tree nuts','Wheat']))+
          profileField(o,'exclusions',t('明确忌口','Foods to exclude'),t('如：香菜','e.g. coriander'),
            t(['香菜','葱','蒜','姜','辣椒','牛肉'],['Coriander','Onion','Garlic','Ginger','Chilli','Beef']))+
          profileField(o,'diet',t('宗教及其他饮食限制','Religious and other dietary restrictions'),t('如：纯素','e.g. vegan'),
            t(['纯素','蛋奶素','清真','不吃猪肉'],['Vegan','Vegetarian','Halal','No pork'])) + '</div>' +
          cap(
            t(
              '以上限制都优先于口味。点菜前仍需向店员确认食材与交叉接触。',
              'All three take priority over taste. Check ingredients and cross-contact with staff.',
            ),
          ) +
          '<details class="meal-extras"><summary>' +
          t('食量、预算和其他偏好', 'Appetite, budget and more') + '</summary>' +
          field(
            t('做法与尝新偏好', 'Preparation and trying new food'),
            o.style,
            edit(o, 'style', false),
          ) +
          field(t('食量', 'Appetite'), o.appetite, edit(o, 'appetite', false)) +
          field(
            t('常用人均预算', 'Usual budget per person') + ' · ' + budgetUnit,
            o.budget,
            value => {
              if (value) o.budgetCurrency = budgetUnit
              else delete o.budgetCurrency
              edit(o, 'budget', false)(value)
            },
            'number',
          ) +
          field(t('常见场合', 'Occasions'), o.occasion, edit(o, 'occasion', false)) +
          field(t('饮食目标', 'Nutrition goals'), o.goal, edit(o, 'goal', false)) + '</details>',
      ) +
      (self ? learned() : '') +
      ((!self && p.person === 'new') || (self && !Object.values(s.profile).some(Boolean))
        ? ''
        : action(
            self ? t('清空手填偏好', 'Clear preferences') : t('删除档案', 'Delete profile'),
            () => {
              if (
                !confirm(
                  self
                    ? t(
                        '清空手填的口味、忌口和过敏信息？用餐记录会保留。',
                        'Clear manually entered preferences and allergies? Meal history stays.',
                      )
                    : t(
                        '删除「' + o.name + '」的同行人档案？已有用餐记录会保留。',
                        'Delete the profile for ' + o.name + '? Meal history stays.',
                      ),
                )
              )
                return
              commitProfile(p, self ? {profile:{avoid:'', taste:''}} :
                {people:s.people.filter(v=>v.id!==o.id)}, true)
            },
            'danger',
          )) +
      foot(
        action(
          t('保存档案', 'Save profile'),
          () => {
            if (!self && !o.name?.trim()) {
              document.querySelector('.jfield input')?.focus()
              return toast(t('请输入称呼', 'Enter a name'))
            }
            const budget = document.querySelector('.jr[data-page=M03] .meal-extras input[type=number]')
            if (budget && (!budget.checkValidity() || budget.valueAsNumber > 9999999)) {
              budget.closest('details').open = true
              budget.focus()
              return toast(t('预算请填 0 到 9999999 之间的金额','Enter a budget between 0 and 9999999'))
            }
            const profile = copy(o)
            if(!self)profile.name=profile.name.trim()
            profile.avoid = cardinal([o.allergy, o.exclusions, o.diet].map(v=>v?.trim())).join('、')
            const exists = s.people.some(person=>person.id===profile.id)
            commitProfile(p, self ? {profile} : {people:exists ?
              s.people.map(person=>person.id===profile.id ? profile : person) : [...s.people,profile]})
          },
          'primary',
        ),
      )
    )
  }
  const studio = '悟空造物'
  function rateSettings() {
    const from = store(table()?.store)?.currency || 'SGD'
    const preferred = s.currency || 'SGD'
    const to = preferred !== from ? preferred : from !== 'SGD' ? 'SGD' : t('CNY','USD')
    const fx = enjoyRates.get(from, to)
    const title = fx ? '1 ' + from + ' ≈ ' + Number(fx.rate.toPrecision(6)) + ' ' + to :
      t('参考汇率', 'Reference rates')
    const status = enjoyRates.label(fx || enjoyRates.publicRates(from))
    const refresh = window.enjoyFX ? '<button class="plain" ' + (enjoyRates.loading ? 'disabled' : '') +
      ' onclick="enjoyRates.refreshNow()">' + (enjoyRates.loading ? t('刷新中…','Updating…') : t('刷新汇率','Refresh rates')) +
      '</button>' : ''
    return '<div class="between rate-settings"><span aria-live="polite"><b>' + esc(title) + '</b>' +
      cap(status) + '</span>' + refresh + '</div>'
  }
  // Both previews use the same sample, independent of a person's records.
  function appearancePicker() {
    const choice=(mode,label,active)=>{
      return '<button type="button" data-look="'+mode+'" aria-pressed="'+active+
        '" onclick="plating.select(&quot;'+mode+'&quot;)">'+
        '<span class="look-sample" aria-hidden="true"><img src="images/salon-gallery.jpg" alt=""><i></i></span>'+
        '<span class="look-name">'+label+icon('check')+'</span></button>'
    }
    return '<section class="appearance-picker" aria-label="'+t('外观','Appearance')+'">'+
      choice('day',t('浅色','Light'),plating.day())+
      choice('cinema',t('深色','Dark'),!plating.day())+'</section>'
  }
  function settings() {
    return (
      title(t('设置与隐私', 'Settings & privacy')) +
      box(
        select(
          t('界面语言', 'App language'),
          [
            ['system', t('跟随系统', 'System')],
            ['zh', '简体中文'],
            ['en', 'English'],
          ],
          s.langMode || 'system',
          (v) => {
            s.langMode = v
            s.lang = v === 'system' ? (navigator.language.startsWith('zh') ? 'zh' : 'en') : v
            render()
          },
        ) +
          select(
            t('常用货币', 'Preferred currency'),
            enjoyRates.codes.map((x) => [x, x]),
            s.currency || 'SGD',
            edit(s, 'currency'),
          ) + rateSettings(),
      ) +
      appearancePicker() +
      systemGroup((publicReviews.web?'':systemRow(t('iCloud 同步','iCloud Sync'),'M09','cloud')) +
        systemRow(t('存储空间','Storage'),'M10','storage') +
        systemRow(t('数据与权限','Data & permissions'),'M06','lock')) +
      helpLinks() +
      systemGroup('<button class="jrow brand-row" onclick="'+invoke(()=>go('M08'))+'">' +
        portrait('logo.png') + '<span><b>'+t('关于 ENJOY','About ENJOY')+'</b><small>'+studio+'</small></span>' +
        '<span class="brand-version">'+esc(window.enjoyApp?.version)+'</span><span aria-hidden="true">›</span></button>')
    )
  }
  function systemRow(label,route,glyph,detail='') {
    return row(label,detail,()=>go(route),'',glyph)
  }
  function systemGroup(content) {
    return '<div class="system-group">'+content+'</div>'
  }
  function helpLinks() {
    return systemGroup(systemRow(t('常见问题','Help'),'M14','help') +
      systemRow(t('意见反馈','Feedback'),'M07','edit'))
  }
  function legalLinks() {
    return systemGroup(systemRow(t('隐私政策','Privacy Policy'),'M12','lock') +
      systemRow(t('用户协议','Terms of Use'),'M13','document'))
  }
  function storagePage() {
    const {size:bytes,amount:format}=libraryTools
    let stored, data
    try {
      stored = localStorage.getItem(key) || '{}'
      data = JSON.parse(stored)
      if (!data || storageBlocked) throw Error('Unreadable library')
    } catch {
      return title(t('存储空间','Storage')) + cap(t('暂时读不到本机数据，请重新打开后再试。','Local records unavailable. Reopen the app to retry.'))
    }
    const groups = [
      [t('用餐记录','Meals'),['meals']],
      [t('门店与菜单','Menus & venues'),['extraStores','extraDishes']],
      [t('草稿','Drafts'),['captureDrafts','formDrafts']],
      [t('餐桌与计划','Tables & plans'),['tables','plans','templates']],
    ]
    const usage = groups.map(([label,keys])=>[label,keys.reduce((n,k)=>n+(data[k]?.length ? bytes(JSON.stringify(data[k])) : 0),0)])
    const reviews=community.reviewDrafts(data)
    if(reviews.length)usage[2][1]+=bytes(JSON.stringify(Object.fromEntries(reviews)))
    const photoBytes=privatePhotos.bytes
    const total = bytes(stored)+photoBytes
    if(photoBytes)usage.push([t('单独存储的照片','Local photos'),photoBytes])
    usage.push([t('其他数据','Other data'),Math.max(0,total-usage.reduce((n,x)=>n+x[1],0))])
    async function clear(all) {
      if (diningCloud.busy) return toast(t('同步结束后再试','Wait for sync to finish'))
      if (storageBlocked || privatePhotos.busy) return
      if (libraryConflict || localStorage.getItem(key)!==libraryRevision) return showLibraryConflict()
      if (!confirm(all ? t('删除这台设备上的全部 ENJOY 记录、照片、草稿和设置？此操作无法撤销，不会删除 iCloud 数据。','Delete all local records, photos, drafts and settings? This cannot be undone. iCloud data will remain.') :
        t('删除所有未完成的菜单、表单和短评草稿？已保存的内容不受影响。','Delete all menu, form and review drafts? Saved items will remain.'))) return
      if (all) {
        try {
          await artLibrary.clear()
          if(localStorage.getItem(key)!==libraryRevision)return showLibraryConflict()
          localStorage.setItem(key, JSON.stringify({libraryInitialized:true}))
          await privatePhotos.clear()
        }
        catch { return toast(t('删除失败，请重试','Could not delete. Try again.')) }
        location.reload()
      } else {
        if(!libraryTools.saveDrafts({captureDrafts:[],formDrafts:[]},{}))return
        render()
        toast(t('草稿已删除','Drafts removed'))
      }
    }
    const colors=['#4088ed','#9671df','#ffac45','#38b69b','#96969e']
    let end=0
    const meter='<div class="usage-meter" aria-hidden="true">'+usage.map(([,size],i)=>{
      const part=size/Math.max(total,1)*100
      const start=end
      end+=part
      return '<i style="width:'+part+'%;--start:'+start+'%;--end:'+end+'%;--tone:'+colors[i]+'"></i>'
    }).join('')+'</div>'
    return title(t('存储空间','Storage')) +
      '<div class="storage-total"><div class="disk-usage">'+meter+'<strong>'+format(total)+'</strong></div>'+cap(t('本机记录估算大小，不含 App 和系统缓存。','Estimated local data, excluding the app and system caches.'))+'</div>' +
      systemGroup(usage.map(([label,n],i)=>'<div class="storage-line"><i aria-hidden="true" style="background:'+colors[i]+'"></i>'+label+'<span>'+format(n)+'</span></div>').join('')) +
      (s.captureDrafts?.length || s.formDrafts?.length || reviews.length ? '<div class="storage-drafts">'+
        btn(t('整理草稿','Manage drafts')+icon('next'),'libraryTools.drafts()','plain')+
        action(t('清空草稿','Clear drafts'),()=>clear(false),'delete-data')+'</div>' : '') +
      action(t('删除本机全部数据','Delete all local data'),()=>clear(true),'delete-data')
  }
  function cloudPage(p) {
    if (window.enjoyPreviewBar || (rehearsal && window.enjoyApp)) {
      return title(t('iCloud 同步','iCloud Sync'))+
        '<section class="sync-top">'+icon('cloud')+'<h2>'+t('演示资料不参与同步','Demo data stays separate')+'</h2>'+
        cap(t('要同步个人资料，请在 iPhone 的 ENJOY 普通模式中登录 iCloud。','To sync personal records, use ENJOY outside demo mode on an iPhone signed in to iCloud.'))+'</section>'+
        action(t('查看演示资料','View demo data'),()=>go('M10'),'plain')
    }
    const state = p.syncState
    const status = {
      working:t('正在同步…','Syncing…'),
      unavailable:t('当前设备无法连接 iCloud，请检查 iCloud 登录状态和 App 权限。','iCloud is unavailable. Check your account and app permissions.'),
      account:t('iCloud 账号已变更，请换回原账号后重试。','Switch back to your previous iCloud account to sync.'),
      changed:t('本机内容有变化，请重新同步。','Local edits detected. Sync again.'),
      error:t('同步未完成。请检查网络和存储空间后重试。','Sync incomplete. Check your network and available storage, then retry.'),
      done:t('已同步','Synced')
    }
    const conflictCount='<span data-figure-mode="count" data-figure-enter data-figure-key="conflict-total">'+esc(p.count)+'</span>'
    return title(t('iCloud 同步','iCloud Sync')) +
      '<section class="sync-top" aria-busy="'+(state==='working')+'">'+icon('cloud')+
        '<h2>'+t('手动同步','Sync on demand')+'</h2>'+
        (s.cloud?.time ? cap(t('上次同步 ','Last synced ')+new Date(s.cloud.time).toLocaleString()) : '')+
        cap(t('在每台设备上登录同一 Apple 账户，再分别点「立即同步」。','Use the same Apple Account and tap Sync Now on each device.'))+'</section>'+
      '<div class="sync-details">'+
      block(t('私人 iCloud','Private iCloud'),cap(t('合并饮食档案、收藏、用餐记录和已保存的菜单，可能包含照片、同行人姓名和忌口。已同步的记录删除后，下次同步时生效。','Profiles, favorites, meals and saved menus merge, including photos, companion names and dietary preferences. Deletions take effect on the next sync.'))) +
      block(t('仅留在本机','Only on this device'),cap(t('草稿、餐桌、计划和同行人档案。','Drafts, tables, plans and companion profiles.')))+'</div>'+
      (state === 'conflict' ? box(libraryTools.conflict(p)+'<div class="jcaption">'+
        t('有 '+conflictCount+' 项在两台设备上都改过。请选择保留哪一边的冲突项，其他内容会合并。',conflictCount+' conflicting items. Choose which edits to keep. Other items will merge.')+'</div>' +
        action(t('保留本机修改','Keep local edits'),()=>diningCloud.sync(p,'local'),'plain') +
        action(t('保留 iCloud 修改','Keep iCloud edits'),()=>diningCloud.sync(p,'remote'),'plain') +
        action(t('取消','Cancel'),()=>{delete p.remote;delete p.local;delete p.account;delete p.conflicts;delete p.syncState;render()},'plain')) :
        (status[state] ? '<p role="status">'+esc(status[state])+'</p>' : '') +
        (state==='working' ? '' : action(t('立即同步','Sync Now'),()=>{
          if (!s.cloud && !confirm(t('将上述数据与当前 Apple 账户的 iCloud 合并？','Merge these items with iCloud for the current Apple Account?'))) return
          diningCloud.sync(p)
        },'primary')))
  }
  function updatePage(p) {
    const check = async () => {
      if (p.check === 'busy') return
      p.check = 'busy'
      render()
      try {
        const result = await window.webkit.messageHandlers.enjoyMedia.postMessage({action:'checkUpdate'})
        p.check = result.state
        p.listing = result
      } catch { p.check = 'error' }
      if (current().p === p) render()
    }
    const messages = {busy:t('正在检查…','Checking…'),current:t('已是最新版本','You’re up to date'),
      unlisted:t('当前地区的 App Store 尚无此应用的版本信息。','No listing found in your regional App Store.'),
      error:t('暂时无法检查更新，请稍后重试。','Could not check for updates. Try again later.'),
      new:t('可更新至 ','Available version ')+ (p.listing?.version || '')}
    const [latest, ...earlier] = releases()
    return title(t('版本与更新','App updates')) +
      box('<div class="update-brand"><img src="logo.png" alt=""><strong>ENJOY '+esc(versionLabel())+'</strong></div>' + (messages[p.check] ? '<div role="status">'+cap(messages[p.check])+'</div>' : '') +
        (window.enjoyPreviewBar?cap(t('离线演示不连接 App Store。打开新版演示文件即可查看更新。','This offline demo does not connect to the App Store. Open a newer demo file to see updates.')):
        publicReviews.web?cap(t('浏览器会在下次打开时载入更新。','Reopen this page to load updates.')):p.check === 'new' ? action(t('前往 App Store','View in App Store'),async()=>{
          try { if (await window.webkit.messageHandlers.enjoyMedia.postMessage({action:'openStore',id:p.listing.storeID})) return } catch {}
          toast(t('无法打开 App Store','Could not open the App Store'))
        },'plain') : p.check === 'busy' ? '' : action(t('检查更新','Check for updates'),check,'plain'))) +
      block(t('新功能','What’s new'),box(releaseNotes(latest))) +
      (earlier.length ? '<details class="release-history"' + (current().id === 'M15' ? ' open' : '') +
        '><summary>' + t('以往版本','Previous versions') + '</summary>' +
        earlier.map(releaseNotes).join('') + '</details>' : '')
  }

  // Newest first. Build metadata identifies the installed app, not the publication history.
  function releases() {
    return [{
      version:'0.1 (5)', date:'2026-12-25',
      summary:t('一把叉子，一把勺子，连起来是一道微笑。','A fork and a spoon meet in a smile.'),
      details:[
        t('新图标会随主屏幕的外观变化。','The new icon adapts to your Home Screen appearance.')
      ]
    },{
      version:'0.1 (4)', date:'2026-12-25',
      summary:t('随时问顾问，聊完接着逛。','Ask the concierge and pick up where you left off.'),
      details:[
        t('轻点独立的声波按钮打开顾问，关闭后回到刚才的位置。','Tap the waveform to ask a question. Close it to return to the same spot.'),
        t('ENJOY 换上了酒红色的新图标。','ENJOY has a new burgundy icon.')
      ]
    },{
      version:'0.1 (3)', date:'2026-12-25',
      summary:t('从选餐到发请柬，人数、套餐和预算一起核对。','Check the guest count, menus and budget before sharing an invitation.'),
      details:[
        t('修改人数时，儿童席位和全桌素食会一起调整。','Child seats and vegetarian menus follow changes to the party.'),
        t('同桌客人也能展开总额，查看服务费和税。','Guests can see the service charge and tax in the bill breakdown.'),
        t('改进了浅色外观、菜单翻页和折叠屏的照片浏览。','Clearer light mode, menu paging and photo browsing across display sizes.')
      ]
    },{
      version:'0.1', date:'2026-12-13',
      summary:t('从桌面拍菜单、找餐厅或记一顿。找店时填写的人数、预算和忌口可以带到新餐桌。','Scan, search or log a meal from the Home Screen. Party size, budget and dietary requests carry into new tables.'),
      details:[
        t('勾选想告诉店员的要求，给店员看之前可以随时取消。','Choose which requests to show staff and change your selection before handing over your phone.'),
        t('记下想再点的菜，下次打开同一家店就能看到。','Mark dishes you would order again and find them on your next visit.'),
        t('在设置里查看存储空间、清理草稿，或手动同步到 iCloud。','Check storage, clear drafts or sync manually with iCloud in Settings.'),
        t('笑脸小笼包成了 ENJOY 的新图标。','A smiling soup dumpling is the new face of ENJOY.')
      ]
    }]
  }
  function releaseNotes(release) {
    const date = new Intl.DateTimeFormat(s.lang==='en'?'en-US':'zh-CN',
      {year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(release.date))
    return '<article class="release-notes"><header><b>'+t('版本 ','Version ')+esc(release.version)+'</b>'+
      '<time datetime="'+release.date+'">'+esc(date)+'</time></header><p>'+esc(release.summary)+'</p>'+
      '<ul>'+release.details.map(text=>'<li>'+esc(text)+'</li>').join('')+'</ul></article>'
  }

  function documentPage(name, sections, dated = true) {
    const feedback=systemGroup(systemRow(t('意见反馈','Feedback'),'M07','edit'))
    if (!dated) {
      const next=s.plans.filter(x=>x.date?.slice(0,10)>=localPlanDay()&&!mealForPlan(x)).sort((a,b)=>a.date.localeCompare(b.date))[0]
      const links=[
        [t('拍菜单','Scan menu'),'X03'],[t('搜索餐厅','Find a restaurant'),'H04'],null,
        [t('我的餐桌','My tables'),'L01',{section:1}],[t('iCloud 同步','iCloud Sync'),'M09'],
        [t('饮食档案','Food profile'),'M03'],[t('数据与权限','Data & permissions'),'M06'],
        [t('存储空间','Storage'),'M10'],[next?t('最近的计划','Next meal'):t('新建用餐计划','New meal plan'),'L03',next?{plan:next.id}:{}],
        [t('拍菜单','Scan menu'),'X03']
      ]
      const p=current().p
      const lookup='<label class="help-lookup">'+icon('search')+'<input type="search" autocomplete="off" placeholder="'+
        t('搜索问题','Search help')+'" aria-label="'+t('搜索问题','Search help')+'" value="'+
        esc(p.helpQuery || '')+'" oninput="libraryTools.searchHelp(this.value)"></label>'
      return title(name)+lookup+'<section class="answers">'+sections.map(([heading,body],i)=>{
        const [label,id,params]=links[i]||[]
        return '<details data-topic="'+i+'"><summary>'+esc(heading)+'</summary><p>'+esc(body)+'</p>'+
          (id?btn(esc(label)+icon('next'),jump(id,params || {}),'plain help-link'):'')+'</details>'
      }).join('')+'</section><p class="help-empty" role="status" hidden>'+t('没有匹配的问题','No matching questions')+'</p>'+feedback
    }
    const index=sections.map(([heading],n)=>'<button type="button" class="line" data-chapter="'+n+
      '" onclick="libraryTools.chapter('+n+')">'+esc(heading)+icon('next')+'</button>').join('')
    const contents=ib('rows',t('目录','Contents'),invoke(()=>libraryTools.contents(name,index)))
    return title(name,contents)+'<div class="reading-area"><aside class="chapter-list" aria-label="'+t('目录','Contents')+'">'+index+'</aside>'+
      '<article class="policy">' +
      '<small>'+(window.enjoyPreviewBar&&name===t('隐私政策','Privacy Policy')?t('悟空造物 · 演示版','悟空造物 · Demo'):
        t('悟空造物 · 更新于 2026 年 12 月 13 日','悟空造物 · Updated December 13, 2026'))+'</small>' +
      sections.map(([heading,body],i)=>'<h2 tabindex="-1" id="chapter-'+i+'">'+esc(heading)+'</h2><p>'+esc(body)+'</p>').join('') +
      '</article></div>'+feedback
  }
  function privacy() {
    if(window.enjoyPreviewBar)return documentPage(t('隐私政策','Privacy Policy'),[
      [t('本次演示','This demo'),t('本页中的短评、照片、手记和用餐安排仅供本次体验。刷新、关闭或重置演示后，输入的内容会清空。','Reviews, photos, notes and plans are temporary. Reloading, closing or resetting the demo clears your edits.')],
      [t('分享和保存','Sharing and saving'),t('本页不会向餐厅下单、公开发布短评或同步到 iCloud。你主动下载或分享的副本会保留在所选位置。','This demo does not place orders, publish reviews or sync with iCloud. Copies you download or share remain where you save or send them.')],
      [t('地图和链接','Maps and links'),t('开启实景或打开外部链接会连接相应服务。实景地图仅使用浏览区域和地点，不发送你的手记和照片。','Live maps and external links connect to their providers. Live maps use locations and the viewing area, not your notes or photos.')]
    ])
    return documentPage(t('隐私政策','Privacy Policy'),[
      [t('你保存在 ENJOY 的内容','Your information'),t(
        '悟空造物提供 ENJOY。门店、收藏、菜单、用餐记录、照片、计划和同行人资料默认保存在本机。我们利用这些内容展示用餐历史、推荐餐厅和搭配菜品。填写同行人信息或使用他人照片前，请先取得对方同意。',
        '悟空造物 provides ENJOY. Places, favorites, menus, meal logs, photos, plans and companion details are stored locally by default. They support your history and meal suggestions. Ask permission before adding information about others or using their photos.')],
      [t('口味与忌口','Dietary preferences'),t(
        '过敏和忌口可能涉及健康信息，均可不填。ENJOY 根据菜单文字提示可能的冲突。你可以在饮食档案中修改或清空这些信息。给店员看的内容由你选择。',
        'Optional allergies and restrictions may reveal health information. ENJOY checks menu text for potential conflicts. Edit or clear these details in your food profile. You choose which requests to show staff.')],
      [t('权限与第三方服务','Permissions and services'),t(
        '拍菜单和记一顿会使用你拍摄或选取的照片。菜单文字和语音请求在设备上识别。你可拒绝相机、照片、麦克风和语音识别权限，改用文字或店内菜单。主动使用定位并授权后，ENJOY 可根据你的位置找店和估算距离。你可以在系统设置中撤回授权。',
        'We use photos you capture or select for menus and meal logs. Menu text and voice requests are recognized on device. You can use text and listed menus without granting camera, photo, microphone or speech access. When you request location and grant permission, ENJOY can use it to find places and estimate distances. Revoke access in Settings.')],
      [t('菜单翻译和菜图','Menu translations and images'),t(
        '原图翻译先查本机菜名，必要时使用已安装的系统语言包。支持本机生图的设备只在你点选后生成示意图。相同菜式优先复用已有图片。清除数据或卸载 App 可能移除缓存。',
        'Photo translation uses the local dish list and installed language packs. Supported devices create illustrations only when you ask. ENJOY reuses matching images. Clearing data or removing the app can erase cached illustrations.')],
      ...(window.enjoyCloud ? [[t('可选的云端处理','Optional cloud processing'),t(
        '仅在你确认使用云端功能后，调试服务才会把对应的文字、菜单照片或菜名和分类发送到阿里云百炼，可能产生费用。云端生成的菜图会缓存在本机和调试电脑上。发送前请移除私人信息。',
        'When you confirm a cloud action, the local debug service sends the current text, pending menu photos or dish names and categories to Alibaba Cloud Model Studio. Charges may apply. Generated images are cached on this device and the development computer for reuse. Remove private details before sending.')]] : []),
      [t('地图与版本查询','Maps and updates'),t(
        '使用分店地图时，Apple 或 Google 可能接收地图区域、设备和网络信息。打开导航时会传递目的地。识别所在城市时可能把大致位置交给 Apple。检查更新时会向 Apple 查询应用标识和地区对应的版本。',
        'Apple or Google may receive the map area, device and network information when you use branch maps. Directions include your destination. Apple may receive an approximate location to identify your city. Update checks send the app identifier and region to Apple.')],
      [t('汇率换算','Currency conversion'),t(
        'ENJOY 向 Frankfurter 查询固定币种的公开参考汇率。服务商会收到网络连接信息。价格换算在设备上完成，查询不包含门店、菜品、金额或你的常用货币设置。',
        'ENJOY requests public rates for a fixed set of currencies from Frankfurter. The service receives network connection information. Prices are converted on your device. Requests exclude places, dishes, amounts and your currency preference.')],
      [t('发现与反馈','Discover and feedback'),publicReviews.enabled?t(
        '公开发布会向发现服务发送你选择的菜品、文字、评价和照片，并展示账号昵称。关注、点赞和评论与账号关联，短评可撤回，账号可在发现页注销。反馈服务只接收你确认发送的文字和版本号。私人手记、同行人和饮食档案不会随短评自动发送。',
        'Publishing shares the dish, review, verdict and selected photos with your public name. Follows, likes and replies use your account. You can withdraw posts or delete your account. Submitted feedback includes the message and app version. Private notes, guests and preferences are not automatically included.'):
        t('短评保存在本机，反馈可复制后自行发送。','Reviews stay on this device. You can copy your feedback.')],
      [t('同步与反馈','Sync and feedback'),t(
        '只有点「立即同步」才会将饮食档案、收藏、已保存菜单和用餐记录发送到当前 Apple 账户的私人 iCloud 空间，其中可能含照片、忌口和同行人姓名。复制反馈时，文字和版本号会写入剪贴板。',
        'Only Sync Now sends your profile, favorites, saved menus and meals to your private iCloud space. This can include photos, restrictions and companion names. Copy Feedback puts your message and app version on the clipboard.')],
      [t('保存期限与删除','Retention and deletion'),t(
        '本机内容保留到你删除为止。你可在各记录中查看、修改或删除内容，也可在存储空间中清空本机数据。删除单条记录后需再次同步才能更新 iCloud。清空本机不会清除云端和他人已收到的副本。若要移除云端资料，可在 Apple 账户的 iCloud 存储设置中管理 ENJOY 数据。',
        'Local data stays until deleted. Review and edit entries in the app or clear device data in Storage. Sync after deleting an entry to apply the deletion to iCloud. Clearing local data does not delete cloud or shared copies. Manage ENJOY cloud data in your Apple Account’s iCloud storage settings.')]
    ])
  }
  function terms() {
    return documentPage(t('用户协议','Terms of Use'),[
      [t('服务范围','Service'),t('悟空造物提供 ENJOY，帮助你找店、阅读菜单、搭配菜品和记录用餐。你可以随时停止使用。','悟空造物 provides ENJOY for finding restaurants, reading menus, planning dishes and logging meals. You may stop using it at any time.')],
      [t('点菜与费用','Ordering and prices'),t('菜单、翻译、营业时间、费用和建议可能有误。请向门店核对价格、分量、税费和供应情况。展示清单或标记已告知不会提交订单、付款或预订。','Menus, translations, hours, prices and suggestions may be inaccurate. Verify availability, portions, charges and taxes with staff. Showing the list or marking it communicated does not order, pay or reserve.')],
      [t('食物过敏','Food allergies'),t('菜单可能未列出所有配料。忌口提示无法排除过敏原或交叉接触。请直接与店员确认原料和制作方式。','Menus may omit ingredients. Dietary flags cannot rule out allergens or cross-contact. Confirm ingredients and preparation with staff.')],
      [t('你的内容','Your content'),t('你保留对自己创作内容的权利。请只上传有权使用的内容，尊重他人的隐私和知识产权。请勿利用本应用冒用他人身份、传播违法内容或干扰服务。','You retain rights to your work. Upload only material you have permission to use. Respect privacy and intellectual property. Do not impersonate others, distribute unlawful material or disrupt the service.')],
      [t('第三方与服务变更','Other services and changes'),t('地图和 iCloud由相应服务商提供，使用时也适用其条款。功能和协议可能更新，重要变更会在应用内说明。本协议不限制依法享有的权利。','Maps and iCloud have their own providers and terms. Features and terms may change. Material changes will be described in the app. Your statutory rights remain unaffected.')]
    ])
  }
  function help() {
    return documentPage(t('常见问题','Help'),[
      [t('如何从桌面点菜？','How do I start faster?'),t('长按 ENJOY 图标选择「拍菜单」。也可以在桌面添加 ENJOY 小组件，点一下进入相应功能。','Touch and hold ENJOY to scan a menu, or add a widget to the Home Screen.')],
      [t('为什么没找到餐厅？','Why is a venue missing?'),t('目前仅收录部分新加坡门店。可放宽筛选，或者直接拍摄现场菜单。','Only some Singapore venues are listed. Clear filters or scan a menu at the table.')],
      [t('餐厅和菜品图片是实拍吗？','Are restaurant and dish images actual photos?'),t(
        '餐厅精选和请柬的封面是 AI 生成的示意图，并非餐厅实拍。菜品图片包括商家提供的照片、授权实拍、参考图和 AI 生成的图片。菜品的摆盘和分量以实际出品为准。',
        'Featured restaurant and invitation covers are AI illustrations. Dish images include photos from restaurants, authorized photos, reference images and AI illustrations. Plating and portions may vary.')],
      [t('怎么知道订单发出去了？','Was my order sent?'),t('ENJOY 只生成点菜清单。请把清单给店员看，并当面确认。','ENJOY creates a list. Show it to staff and confirm in person.')],
      [t('换设备后没看到记录？','Why are meals missing on another device?'),t('请在两台设备上使用同一 Apple 账户。先在原设备上点「立即同步」，完成后在另一台设备上再点一次。','Use the same Apple Account on both devices. Tap Sync Now on the first device, then on the other once it completes.')],
      [t('如何记录过敏和忌口？','How do I save dietary needs?'),t('在饮食档案里分别填写过敏、忌口和其他限制。到店后请与店员确认原料和交叉接触风险。','Use separate fields for allergies, exclusions and other needs. Confirm ingredients and cross-contact with staff.')],
      [t('能只导出用餐记录吗？','Can I export just my meals?'),t('展开「导出我的资料」，只勾选用餐记录和评价，再点「保存到文件」。私人手记和照片需要单独勾选。','In Export my data, select only Meals and ratings and tap Save to Files. Notes and photos are separate options.')],
      [t('怎样清理未完成的草稿？','How do I remove drafts?'),t('打开「整理草稿」，勾选要删除的草稿。已保存的用餐记录不会受影响。','Open Manage drafts and select the drafts to remove. Saved meals are kept.')],
      [t('怎么改用餐时间？','Can I change a meal time?'),t('点开计划，选新的时间再保存。计划只记录用餐安排，不会向餐厅订位或改期。','Open your plan, choose a new time and save. ENJOY does not make or reschedule reservations.')],
      [t('怎么对照菜单原文？','How do I compare a menu with the original?'),t(
        '拍完菜单，点「看原文」再切换译名。按住照片看原文，松手看译名。识别不清或没有译名时，可以在「核对菜单」里手动改。',
        'After scanning, tap Original and turn on translations. Hold the photo to see the original. Release to see translations. Edit unclear or missing names in Review menu.')]
    ],false)
  }

  function versionLabel() {
    const info = window.enjoyApp
    if(publicReviews.web)return t('网页版','Web')
    return info?.version ? t('版本 ', 'Version ') + info.version + (info.build ? ' (' + info.build + ')' : '') : ''
  }
  async function openPermissions() {
    try {
      if (await window.webkit?.messageHandlers?.enjoyMedia?.postMessage({action:'appSettings'})) return
    } catch {}
    toast(t('请在 iPhone 的「设置」中找到 ENJOY。','Find ENJOY in iPhone Settings.'))
  }
  function exportOptions(p) {
    const options = p.exportOptions ??= {meals:true, saved:true}
    const toggle = (key, zh, en) => libraryTools.toggleExport(key,t(zh,en),options[key],invoke(el=>{
      options[key]=el.checked
      if (!options.meals) options.privateNotes=false
      if (!options.meals && !options.menus) options.photos=false
      render()
    }))
    const download = async button => {
      if (button.disabled || storageBlocked || diningCloud.busy) return
      button.disabled=true
      const active=()=>current().p===p && button.isConnected
      try {
        const contents=libraryTools.asFile(options)
        if (libraryTools.size(contents)>libraryTools.limit)
          return toast(t('文件过大，请分开导出或取消照片。','File too large. Export fewer categories or omit photos.'))
        const bridge=window.webkit?.messageHandlers?.enjoyMedia
        if (bridge) {
          const saved=await bridge.postMessage({action:'exportRecords',contents})
          if (active() && saved===true) toast(t('已导出到文件','Saved to Files'))
        } else {
          const url=URL.createObjectURL(new Blob([contents],{type:'application/json'}))
          const link=document.createElement('a')
          link.href=url
          link.download='ENJOY-records.json'
          link.click()
          setTimeout(()=>URL.revokeObjectURL(url),30000)
        }
      } catch {
        if (active()) toast(t('导出失败，请重试。','Export failed. Try again.'))
      } finally { button.disabled=false }
    }
    return '<details class="export-records" '+(p.exportOpen?'open':'')+' ontoggle="'+invoke(el=>{
        p.exportOpen=el.open
        if(el.open)libraryTools.tally(options)
      })+'">'+
      '<summary>'+t('导出我的资料','Export my data')+'</summary>'+
      cap(t('导出文件未加密。删除 App 内记录后，文件中的副本仍会保留。',
        'This file is unencrypted. Deleting records in ENJOY leaves exported copies intact.'))+
      toggle('meals','用餐记录和评价','Meals and ratings')+
      toggle('saved','想吃和自建清单','Saved items and my lists')+
      toggle('menus','已保存的现场菜单','Saved scans')+
      toggle('profile','饮食档案，含过敏和忌口','Profile, including dietary restrictions')+
      (options.meals?toggle('privateNotes','私人手记和同行人姓名','Private notes and companion names'):'')+
      (options.meals || options.menus?toggle('photos','包含所选项目的照片','Include photos for selected items'):'')+
      libraryTools.estimates(options)+
      (storageBlocked || diningCloud.busy ? cap(t('本机数据暂不可用，请稍后再试。','Local records are unavailable. Try later.')) :
        ['meals','saved','menus','profile'].some(k=>options[k]) ?
          action(t('保存到文件','Save to Files'),download,'primary') : cap(t('请先选择要导出的资料','Choose what to export.')))+
      '</details>'
  }
  function dataAndPermissions(p) {
    return title(t('数据与权限','Data & permissions')) +
      block(window.enjoyPreviewBar?t('演示资料','Demo data'):t('本机数据','On this device'),box(cap(window.enjoyPreviewBar?
        t('刷新或关闭演示后清空。需要保留的记录可先导出。','Records are cleared when you reload or close the demo. Export any you want to keep first.'):publicReviews.web?t(
        '饮食档案、收藏、餐桌和手记保存在这个浏览器。清除网站数据前请先导出。','Meals, tables, preferences and favorites stay in this browser. Export them before clearing site data.'):t(
        '用餐记录、饮食档案、收藏和照片默认保存在本机。你可以手动同步到私人 iCloud。删除 App 可能丢失未同步的记录。',
        'Meals, preferences, saved places and photos stay on this device by default. You can sync to private iCloud manually. Deleting the app can remove unsynced records.')))) +
      (window.enjoyCloud?box(row(t('顾问开场白','Advisor greetings'),window.enjoyWelcomeEnabled?t('启动时生成','Generate at startup'):t('关闭','Off'),()=>{
        if(!window.enjoyWelcomeEnabled&&!confirm(t(
          '允许 ENJOY 在启动和用餐场景变化时向阿里云百炼发送城市、月份、时段、是否周末、用餐偏好类别和常见人数，生成中文开场白？不发送姓名、手记或餐厅名称。可能产生费用，可随时关闭。',
          'Allow Alibaba Cloud Model Studio to generate Chinese greetings at startup and when dining context changes using city, month, time of day, weekend, dining patterns and party size? No names, notes or venues are sent. Charges may apply.')))return
        window.setWelcomeEnabled(!window.enjoyWelcomeEnabled)
        render()
      },'','spark')):'')+
      box(exportOptions(p)) +
      block(t('系统权限','System permissions'),box(
        window.enjoyPreviewBar?cap(t('演示使用示例照片和预设语音，无需开启 iPhone 权限。','This demo uses sample photos and scripted speech. No iPhone permissions are needed.')):
        publicReviews.web?cap(macMenu?t('选择的菜单照片由这台 Mac 在本机识别。可以在浏览器的网站设置里管理权限。','Your Mac reads menu photos locally. Manage permissions in browser settings.'):
          t('可在浏览器的网站设置里管理权限。','Manage permissions in your browser settings.')):
          libraryTools.permissions()+row(t('打开系统设置','Open iPhone Settings'),'',openPermissions,'','filter')
      )) +
      block(t('地图与位置','Maps & location'),box(cap(publicReviews.web?t('点路线或地点链接才会打开 Google 地图。','Google Maps opens when you choose a directions or place link.'):appleMap?t(
        '分店地图使用 Apple 地图。只有点路线或地点链接才会打开 Google 地图。查询所在城市时可能会把大致位置交给 Apple。',
        'Branch maps use Apple Maps. Google Maps opens when you choose a link. Apple may receive your approximate location for city lookup.'):t(
        '地图由 Google 提供。查询所在城市时，可能会把大致位置交给 Apple。',
        'Maps are provided by Google. An approximate location may be sent to Apple to identify your city.'))))
  }
  function about() {
    return title(t('关于 ENJOY','About ENJOY')) +
      '<div class="about-brand"><img src="logo.png" alt=""><h2>ENJOY</h2><span>'+esc([studio,versionLabel()].filter(Boolean).join(' · '))+'</span></div>' +
      systemGroup(systemRow(t('版本与更新','App updates'),'M11','update') +
        systemRow(t('数据与权限','Data & permissions'),'M06','lock')) +
      legalLinks() + helpLinks() +
      block(t('使用说明','Dining information'),box(cap(t(
        '价格和营业时间以门店为准。点菜清单不会自动下单。若有食物过敏，请向店员确认用料和交叉接触风险。',
        'Check prices and hours with the restaurant. Your list does not place an order. For allergies, confirm ingredients and cross-contact risks with staff.')))) +
      (nativeMaps&&!appleMap ? row(t('Google 地图开源许可','Google Maps licenses'), '', () => nativeMaps.postMessage({action:'license'})) : '')+
      (earthLive.native ? row(t('Google 3D 地图开源许可','Google Maps 3D licenses'), '', () => earthLive.license()) : '')
  }
  function feedbackForm(p) {
    const copyFeedback = async button => {
      const raw = document.getElementById('feedback-text').value.trim()
      if (!raw || button.disabled) return
      button.disabled = true
      try {
        const text = ['ENJOY',versionLabel()].filter(Boolean).join(' · ') + '\n\n' + raw
        await navigator.clipboard.writeText(text)
        toast(t('已复制，粘贴给邀请你试用的人即可','Copied. Paste it into a message to your host.'))
      } catch (error) {
        if (current().p === p && error.name !== 'AbortError')
          toast(t('无法复制，请选中文字手动复制。','Select the text and copy it manually.'))
      } finally { button.disabled = false }
    }
    return title(t('意见反馈','Feedback')) + box(
      '<label class="jfield">'+t('想告诉我们什么？','What would you like to tell us?')+
      '<textarea id="feedback-text" maxlength="2000" placeholder="'+t('遇到了什么问题？','What happened?')+'" oninput="'+invoke(el=>{
        p.text = el.value
        document.getElementById('feedback-copy').disabled = !p.text.trim()
        const submit=document.getElementById('feedback-send')
        if(submit){
          submit.disabled=!p.text.trim()
          delete submit.dataset.delivery
          document.querySelector('.feedback-result').textContent=''
        }
        figures.write(document.getElementById('feedback-count'),p.text.length+' / 2000')
      })+'">'+esc(p.text)+'</textarea></label><div id="feedback-count">'+(p.text?.length || 0)+' / 2000</div>' +
      cap(publicReviews.enabled?t('仅发送这段文字和版本号。请勿填写私人资料。','Only this message and your app version are sent. Avoid sensitive details.'):
        t('复制后发给邀请你试用的人。只包含反馈文字和版本号。','Copy your message and version number, then send them to the person who invited you.'))) +
      (publicReviews.enabled?'<div class="feedback-submit"><button type="button" id="feedback-send" class="primary" '+
        (!p.text?.trim()?'disabled ':'')+'onclick="'+invoke(el=>publicReviews.feedback(el,p.text.trim(),versionLabel()))+'">'+t('发送反馈','Send feedback')+
        '</button><p role="status" class="feedback-result"></p></div>':'')+
      '<button id="feedback-copy" class="primary" '+(!p.text?.trim()?'disabled ':'')+'onclick="'+invoke(copyFeedback)+'">'+
      t('复制反馈','Copy feedback')+'</button>'
  }
  const routes = {
    S01: stars,
    S02: editMeal,
    S03: detail,
    S05: review,
    M01: me,
    M03: profiles,
    M04: settings,
    M08: about,
    M09: cloudPage,
    M10: storagePage,
    M11: updatePage,
    M12: privacy,
    M13: terms,
    M14: help,
    M15: updatePage, // Compatibility with existing history links.
    M06: dataAndPermissions,
    M07: feedbackForm,
    H05: inbox,
  }
  for (const [id, draw] of Object.entries(routes))
    pages[id] = (p = {}) => {
      events = []
      for (const k of ['ignored', 'hiddenLikes']) s[k] ??= []
      s.people.forEach((v) => (v.id ??= uid()))
      if (id === 'S01' && ['want','plans'].includes(p.shelf))
        return savedShelf(p)
      if (id === 'S05' && p.awards) return awards.page(p)
      if (id === 'S05' && p.footprints) return foodEarth.page(p,scopedVisits(limited(byTime(),p.filters||{}),p))
      return css + '<div class="jr" data-page="' + id + '">' + draw(p) + '</div>'
    }
  return { run, renderPage, placeKey, cityKey, photosFor, closeSearch, withSignals, refreshPaid, retryProfile, retryDeletion, retryMeal: () => current().id === 'S02' && saveMeal(current().p), selectVisit, selectedVisit, affinity, placeAffinity, beginDraft, forgetDraft,
    openAlbum,updateAlbum,openEarthMap,closeEarthMap,footprintMeals:(filters,earthScope)=>scopedVisits(limited(byTime(),filters||{}),{earthScope}) }
})()
