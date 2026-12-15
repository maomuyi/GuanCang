// Photos stay on this device. Only the fields in the share preview leave the journal.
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
  .jr .jpreview { border-radius:16px;padding:20px;background:#fff;color:#151515;border:1px solid #8884 }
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
  const catalog = (id) => stores().find((v) => v.id === id)
  const food = (id) => dishes().find((v) => v.id === id)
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
  const row = (text, sub, f, img = '', symbol = '') =>
    `<button class="jrow" onclick="${invoke(f)}">${symbol ? icon(symbol) : portrait(img)}<span><b>${esc(text)}</b>${sub ? '<small>' + esc(sub) + '</small>' : ''}</span><span aria-hidden="true">›</span></button>`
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
  function refreshPaid() {
    const output = document.getElementById('paid-reference')
    if (!output) return
    const m = current().p.draft
    output.textContent = enjoyRates.reference(m.paid,paidUnit(m),{today:true})
  }
  function paymentField(d) {
    const unit = paidUnit(d)
    const changeAmount = invoke(input => {
      d.paidCurrency = unit
      d.paid = input.value
      save()
      refreshPaid()
    })
    return '<div class="meal-paid"><div class="payment-row"><label for="paid-value">'+t('实付','Paid')+'</label>'+
      '<select aria-label="'+t('实付币种','Payment currency')+'" onchange="'+invoke(el=>edit(d,'paidCurrency')(el.value))+'">'+
      enjoyRates.codes.map(code=>'<option'+(code===unit?' selected':'')+'>'+code+'</option>').join('')+'</select>'+
      '<input id="paid-value" type="number" inputmode="decimal" min="0" step="any" aria-label="'+
      esc(t('实付','Paid')+' · '+unit)+'" value="'+esc(d.paid)+'" placeholder="'+t('选填','Optional')+
      '" oninput="'+changeAmount+'"></div><output id="paid-reference" for="paid-value" class="fx-ref">'+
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
        const content = '<strong>' + n + '</strong>' + esc(l)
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
  // Menu pictures can identify a dish, but never become a visit photo or a share attachment.
  function dishThumb(i) {
    const image = i.photo || i.img
    if (!image) return '<span class="meal-picture no-picture" aria-hidden="true"></span>'
    return '<span class="meal-picture"><img alt="" class="meal-thumb" src="' + esc(image) +
      '" onerror="this.parentElement.classList.add(\'no-picture\')">' +
      (i.photo ? '' : '<small>' + esc(itemPhotoLabel(i)) + '</small>') + '</span>'
  }
  function visitRow(m, open, title=mealName(m), meta, dishes=m.items.filter(i=>!i.skip)) {
    const photo = photoOf(m)
    const thumb = photo ? portrait(photo) : menuThumbnail(dishes.find(i=>i.img)) || icon('food')
    const when = meta || [m.date, m.occasion || cityLabel(m.city), m.again==='yes' && t('想再去','Visit again')].filter(Boolean).join(' · ')
    const names = dishes.map(name).join(' · ')
    return btn(thumb + '<span class="visit-copy"><b>'+esc(title)+'</b>'+
      (when ? '<small>'+esc(when)+'</small>' : '') +
      (names && title!==names ? '<span class="visit-dishes">'+esc(names)+'</span>' : '')+
      '</span>'+icon('next'),invoke(open),'jrow journal-entry')
  }
  const entries = list => list.map(m=>visitRow(m,()=>go('S03',{meal:m.id}))).join('') ||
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
    const catalogue = new Map(dishes().map(d=>[d.id,d]))
    for (const m of byTime()) {
      const id = publicPlace(m.store)
      if (id) collect('place:' + id, m, m, name(catalog(id)) || mealName(m))
      for (const i of m.items) {
        if (!i.dish || i.skip) continue
        const matched = catalogue.get(catalogue.get(i.dish)?.publicDish)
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
  function renderPage(page, params) {
    scores = null
    try { return page(params) } finally { scores = undefined }
  }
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
    return (p.shelf === 'want' || p.shelf === 'plans' ? p[p.shelf+'Pin'] : p.filters?.store) || ''
  }
  function selectVisit(id) {
    const page = current(), p = page.p
    const next = id === selectedVisit() ? '' : id
    if (p.shelf === 'want' || p.shelf === 'plans') p[p.shelf+'Pin'] = next
    else { p.filters.store = next; p.filterOpen = false }
    page.sheetStop = 1
    page.sheetScroll = 0
    render(0)
  }
  const located = v => v && Number.isFinite(v.lat) && Number.isFinite(v.lng) && !v.private
  function selection(label) {
    return '<div class="visit-selection"><b>'+esc(label)+'</b>' +
      action(t('显示全部门店','Show all places'), () => selectVisit(''),'plain') + '</div>'
  }
  function journalMap(p, venues, header, content, pinText) {
    if (!venues.length) return header + content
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
    const header = title(t('食旅星图','Food map')) + journalTabs(p.shelf)
    if (want && savedState().expanded) return header + wishList()
    const content = selected ? selection(name(selected)) + (want
      ? savedItem(selected,selected.address) + s.favDishes.map(food).filter(d=>d?.store === selected.id)
          .map(d=>savedItem(d,name(selected),d.id)).join('')
      : s.plans.filter(plan=>plan.store === selected.id).sort((a,b)=>a.date.localeCompare(b.date))
          .map(plan=>'<h3>'+esc(plan.date.slice(0,10))+'</h3>'+itineraryRow(plan,localPlanDay())).join(''))
      : want ? wishList() : planShelf()
    return journalMap(p, venues, header, content, () => want ? '♥' : t('计划','Plan'))
  }
  function visitTools(p, all, f) {
    const dimensions = [
      ['country', t('国家', 'Country')], ['city', t('城市', 'City')],
      ['year', t('年份', 'Year')], ['month', t('月份', 'Month')],
      ['companions', t('同行人', 'With')], ['occasion', t('场合', 'Occasion')],
    ]
    const display = (k,x) => ['city','country'].includes(k) ? cityLabel(x) : x
    const fields = dimensions.map(([key,label]) => {
      const values = all.flatMap(m => key === 'companions' ? guests(m.companions) : [lookup(m,key)])
      const options = cardinal([...values, f[key]])
      if (!f[key] && (!options.length || (options.length === 1 && all.every(m =>
        key === 'companions' ? guests(m.companions).length : lookup(m,key))))) return ''
      return select(label, [['',t('全部','All')], ...options.map(x => [x,display(key,x)])], f[key], edit(f,key))
    }).join('')
    const active = dimensions.filter(([key]) => f[key])
    const modes = '<button class="visit-time" onclick="' + invoke(el => {
      if (el.closest('.journal-map')) mapSheet.snap(2)
      else document.querySelector('.visit-results')?.scrollIntoView()
    }) + '">'+icon('rows')+t('时间列表','Timeline')+'</button>' +
      '<button class="visit-map" onclick="mapSheet.snap(1)">'+icon('map')+t('足迹地图','Map')+'</button>' +
      action(t('月度与年度回顾','Monthly & yearly'), () => go('S05',{filters:{...f},period:f.month?'month':'year'}),'plain')
    const toggle = fields ? `<button class="visit-toggle" aria-expanded="${!!p.filterOpen}"
      onclick="${invoke(() => { p.filterOpen = !p.filterOpen; render() })}">${icon('filter')}${t('筛选记录','Filters')}</button>` : ''
    const tags = active.map(([key,label]) =>
      action(label + ' ' + display(key,f[key]) + ' ×', () => edit(f,key)(''), 'chip')).join('')
    return '<div class="visit-tools">' + modes + toggle + '</div>' +
      (fields && p.filterOpen ? '<div class="visit-filter">' + fields + '</div>' : '') +
      (tags ? '<div class="visit-tags">' + tags +
        action(t('清除筛选','Clear filters'), () => { p.filters = {}; render() },'plain') + '</div>' : '')
  }
  function visitOverview(list) {
    const places = placeCount(list)
    const cities = citiesOf(list).length
    const stats = [
      [list.length,t('顿饭',list.length === 1 ? 'meal' : 'meals')],
      [places,t('家店',places === 1 ? 'place' : 'places')],
      [cities,t('座城市',cities === 1 ? 'city' : 'cities')],
    ].map(([n,label]) => '<span><b>'+n+'</b> '+label+'</span>').join('')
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
    const visible = limited(all, { ...f, store: '' })
    // A date or companion change can remove the selected pin.
    if (f.store && !visible.some(m => publicPlace(m.store) === f.store)) f.store = ''
    const list = f.store ? limited(visible, { store:f.store }) : visible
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
    const share = list.length ? ib('share', t('分享星图','Share map'),
      invoke(() => go('P01', { kind:'stars', ids:list.map(m => m.id) }))) : ''
    const header = (all.length ? '<div class="visit-head"><div><h1>'+t('食旅星图','Food map')+'</h1>' +
      visitOverview(list) + '</div>' + share +
      action(t('记一顿','Add meal'),()=>go('S02'),'plain journal-log') + '</div>' :
      title(t('食旅星图','Food map'))) + journalTabs(p.shelf)
    if (!all.length && pending.length)
      return (
        header +
        resumeMeals +
        '<div class="visit-actions">' +
        action(t('另记一顿', 'Add another meal'), () => go('S02')) +
        '</div>'
      )
    if (!all.length)
      return (
        header +
        '<section class="first-meal">' +
        icon('map') +
        '<h2>' +
        t('记下第一顿饭', 'Your first meal') +
        '</h2>' +
        action(t('记一顿', 'Add meal'), () => go('S02'), 'primary') +
        '</section>'
      )
    const venues = cardinal(visible.map(m => publicPlace(m.store))).map(catalog).filter(located)
    const missing = visible.filter(m => !venues.some(v => v.id === publicPlace(m.store))).length
    return journalMap(p, venues, header,
      visitTools(p, all, f) + (f.store ? selection(mealName(list[0])) : resumeMeals) +
      (missing && !f.store ? cap(t(missing+' 顿没有门店位置',missing+' meals without a location')) : '') +
      '<section class="jblock visit-results" aria-label="'+t('我的用餐','My meals')+'">' +
        box(entries(list)) + '</section>',
      v => '★ ' + visible.filter(m => publicPlace(m.store) === v.id).length)
  }
  function review(p) {
    const filters = p.filters || {}
    const scope = Object.entries(filters).filter(([,v])=>v).map(([key,value])=>
      key === 'store' ? name(catalog(value)) : ['city','country'].includes(key) ? cityLabel(value) : key === 'month' ? t(value+' 月','Month '+value) : value)
    const all = limited(byTime(),filters),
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
    return (
      title(t('食旅回顾', 'Your highlights')) +
      (scope.length ? '<div class="review-scope">'+esc(scope.join(' · ')) +
        action(t('全部记录','All visits'),()=>{p.filters={};render(0)},'plain')+'</div>' : '') +
      choices(
        [
          ['year', t('年度', 'Year')],
          ['month', t('月度', 'Month')],
        ],
        p.period || 'year',
        edit(p, 'period'), true,
      ) +
      (periods.length > 1 ? select(
        t('回顾时间', 'Period'),
        periods.map((x) => [x, x]),
        p.date,
        edit(p, 'date'),
      ) : '') +
      box(
        mn.photo(list.map(photoOf).find(Boolean),p.date,'year-picture','jhero') +
          '<h2>' +
          esc(p.date) +
          '</h2>' +
          summary(list) +
          cap(citiesOf(list).join(' · ')),
      ) +
      (groups.some(g => g.visits.length > 1)
        ? block(
            t('这一段时间常去的店', 'Places you visited'),
            box(
              groups
                .filter(g => g.visits.length > 1)
                .slice(0, 5)
                .map((g) =>
                  visitRow(g.visits[0], () =>
                    choose(mealName(g.visits[0]), g.visits.map(m=>[
                      [m.date,m.time,m.items.map(name).join(' · ')].filter(Boolean).join('  /  '),
                      ()=>go('S03',{meal:m.id}),
                    ])), mealName(g.visits[0]), g.visits.length + t(' 次', ' visits'),
                  ),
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
                .map(({ i, m }) => visitRow({items:[i]}, () => go('S03',{meal:m.id}), name(i), mealName(m)))
                .join(''),
            ),
          )
        : '') +
      block(t('用餐记录','Meals'),box(entries(list))) +
      (list.length
        ? foot(
            action(
              t('分享回顾', 'Share highlights'),
              () => go('P01', { kind: 'stars', period: p.date, ids: list.map((m) => m.id) }),
              'primary',
            ),
          )
        : '')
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
    return {
      id: uid(),
      table: p.table || '',
      store: id,
      date: table?.startedLocal?.slice(0,10) ||
        (table?.date && table.date.slice(0,10) <= today() ? table.date.slice(0,10) : today()),
      time: table?.startedLocal?.slice(11,16) || '',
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
      items: copy(table?.items || []).map((i) => {
        const qty = portionFor(table, i)
        // The staff note identifies a portion but is not a private review.
        delete i.note
        delete i.optionsChosen
        delete i.bilingual
        delete i.partyMember
        delete i.pickedBy
        return { ...i, skip: true, qty: qty > 0 ? Math.min(qty, i.qty) : 1 }
      }),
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
      const key = 'meal:'+JSON.stringify([prior.id,null,null,null])+(prior.planId?':plan:'+prior.planId:'')
      const unfinished = s.formDrafts?.find(x=>x.id===key)
      if (unfinished) return toast(t('这顿还有未保存的修改，请先查看已有记录并处理草稿。','Finish editing the existing meal before merging.'))
      for (const item of d.items.filter(i=>!i.skip)) {
        const match = existing.items.some(i=>(i.dish && item.dish ? i.dish===item.dish : name(i)===name(item)) &&
          (i.spec||'')===(item.spec||''))
        if (!match) existing.items.push(copy(item))
      }
      if (!hasPayment(existing) && hasPayment(d)) {
        existing.paid = d.paid
        existing.paidCurrency = paidUnit(d)
      }
      for (const k of ['photo','note','source','table','planId','time','companions','occasion','city','country']) {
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
    if (document.getElementById('paid-value')?.validity.badInput ||
        d.paid !== '' && d.paid != null && (!Number.isFinite(+d.paid) || +d.paid < 0)) {
      document.querySelector('.meal-paid input')?.focus()
      return toast(t('请核对实付', 'Check the amount paid'))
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
    m.items.forEach((i) => (i.qty = +i.qty))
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
  }
  // The sheet uses the same journal callbacks as the page. Rebind them after an in-place render.
  function dishFeedback(i, n) {
    const markup = '<div class="jr dish-feedback" data-feedback="' + n + '"><div class="between"><h2>' +
      esc(name(i) || t('新菜品','New dish')) + '</h2>' +
      ib('close',t('完成','Done'),'picker.close()') + '</div>' +
      choices(repeat(true), i.again, k => edit(i,'again')(k === i.again ? '' : k)) +
      ratingFields(i) + '</div>'
    motion.sync(picker, markup)
    if (!picker.open) picker.showModal()
  }
  function mealTools(i, n, editing) {
    if (picker.open && picker.firstElementChild?.dataset.feedback === String(n)) dishFeedback(i, n)
    const again = t('想再点','Order again')
    return '<button class="meal-heart plain" aria-label="' + again + '" aria-pressed="' +
      (i.again === 'yes') + '" onclick="' + invoke(() => edit(i,'again')(i.again === 'yes' ? '' : 'yes')) +
      '">' + icon('heart') + (editing ? '' : '<span>' + again + '</span>') + '</button>' +
      ib('more',t('评价和照片 ','Rate or add photos to ') + name(i),invoke(() => dishFeedback(i,n)),'meal-more')
  }
  function dishGrid(items, draw) {
    const gallery = items.length > 1 && items.some(i => i.photo || i.img)
    return '<div class="eaten-list' + (gallery ? ' gallery' : '') + '">' + items.map(draw).join('') + '</div>'
  }
  function mealPick(p, i, n) {
    const d = p.draft
    const label = name(i) || t('新菜品','New dish')
    const currency = d.currency || catalog(d.store)?.currency || 'SGD'
    const info = [i.spec, i.price != null ? money(i.price,currency) + (i.qty != 1 ? t('/份',' each') : '') : ''].filter(Boolean)
    if (i.skip) info.unshift(i.qty + t(' 份', i.qty == 1 ? ' serving' : ' servings'))
    const pick = '<div class="meal-pick"><label class="jtick">' + dishThumb(i) +
      '<span class="meal-name"><b>' + esc(label) + '</b><small>' + esc(info.join(' · ')) + '</small>' +
      enjoyRates.hint(i.price,currency,{unit:i.qty!=1 ? t('/份',' each') : ''}) + '</span>' +
      '<input type="checkbox" aria-label="' + esc(label) + '" ' + (!i.skip?'checked ':'') +
      'onchange="' + invoke(el => edit(i,'skip')(!el.checked)) + '"></label></div>'
    if (i.skip) return box(pick)
    const custom = !i.dish ? field(t('菜名','Dish'),i.name,v => {
      i.name = i.en = v
      save()
    }) : ''
    const portion = '<div class="meal-portion"><label><input type="number" inputmode="decimal" min="0" step="any" ' +
      'aria-label="' + t('实际份数','My portions') + '" value="' + esc(i.qty ?? '') + '" oninput="' +
      invoke(el => edit(i,'qty',false)(el.value)) + '">' + t('份','×') + '</label>' + mealTools(i,n,true) + '</div>'
    return box(pick + custom + portion + (!i.dish ? action(t('移除','Remove'), () => {
      p.removedFood = { n, item: d.items.splice(n, 1)[0] }
      render()
    },'plain') : ''))
  }
  function mealFooter(p, selectedCount) {
    const d = p.draft
    const all = p.finish && !selectedCount && !p.mergeKey && d.items.length && d.items.every(i=>i.dish)
    const primary = all ? t('全部吃过，结束并保存','Ate all · Finish & save') :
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
    const options = dishes().filter((i) => i.store === d.store)
    const recordable = s.tables.filter(v => !v.left && (v.items.length || v.status !== 'draft'))
    return (
      title(p.meal ? t('编辑这一顿', 'Edit meal') : t('记一顿', 'Log a meal'),
        p.finish && !p.mergeKey ? ib('more',t('更多记录方式','Other ways to finish'), invoke(() =>
          choose(t('结束用餐','Finish meal'), [
            [t('结束，稍后记','Finish and log later'), () => finishLater(p.table)],
            ...(!selectedCount ? [[t('只记到店','Save visit only'), () => { p.reviewAfter = false; saveMeal(p) }]] : []),
          ]))) : '') +
      draftNotice(p) +
      (p.mergeKey ? cap(t('已补入缺少的菜品和空白信息，同名同规格的菜保留原份数。请核对后保存。',
        'Missing details added. Matching dishes keep their original portions. Review before saving.')) : '') +
      (!p.table && !p.meal && !p.candidate ? journalInput.view(p) : '') +
      (recordable.length && !p.table && !p.meal && !p.candidate
        ? box(
              (recordable.length
                ? select(
                    t('从一桌开始', 'Start from a table'),
                    [
                      ['', t('手动记录', 'Enter manually')],
                      ...recordable.map((v) => [
                        v.id,
                        [catalog(v.store) && name(catalog(v.store)), v.date, v.items.map(name).join(', ')]
                          .filter(Boolean)
                          .join(' · ') || t('未命名的一桌', 'Untitled table'),
                      ]),
                    ],
                    '',
                    (id) => {
                      if (id) go('S02', { table: id })
                    },
                  )
                : ''),
          )
        : '') +
      (venue && (p.table || p.meal || p.fromDish)
        ? '<div class="meal-when"><b>' + esc(name(venue)) + '</b>' +
          dateField + '</div>'
        : box(
          (!p.table && !p.meal
          ? select(
              t('用餐门店', 'Place'),
              [['', t('不指定或手填', 'Skip or enter a name')], ...stores().map((v) => [v.id, name(v)])],
              d.store,
              (id) => {
                if (
                  d.items.length &&
                  !confirm(t('换店会清空本次菜品，继续吗？', 'Change place and clear these dishes?'))
                ) {
                  render()
                  return
                }
                if (hasPayment(d)) d.paidCurrency = paidUnit(d)
                else delete d.paidCurrency
                d.store = id
                delete p.removedFood
                d.items = []
                d.place = ''
                d.country = d.city = id && !catalog(id).private ? 'Singapore' : ''
                render()
              },
            )
          : '') +
          (venue ? '' : field(t('店名（选填）', 'Place (optional)'), d.place, edit(d, 'place', false))) +
          dateField,
      )) +
      (!p.table && !d.planId ? action(monthOnly?t('填写具体日期','Use exact date'):t('只记得月份','Only know the month'),()=>{
        if (monthOnly) d.date=p.preciseDate?.startsWith(d.date+'-') ? p.preciseDate : ''
        else {p.preciseDate=d.date;d.date=(d.date || today()).slice(0,7)}
        render()
      },'plain precision-switch') : '') +
      '<section class="jblock meal-selection"><div class="between"><h3>' +
        t('吃过的菜','What I ate') + '</h3>' +
        (d.items.length ? '<span class="meal-count" role="status">' +
          (selectedCount ? selectedCount + ' / ' + d.items.length : '') + '</span>' : '') +
        (d.items.length > 1 ? action(selectedCount === d.items.length ? t('取消全选','Deselect all') : t('全选','Select all'), () => {
          const skip = selectedCount === d.items.length
          for (const i of d.items) i.skip = skip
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
          (options.length
            ? select(
                t('从本店菜单添加', 'Add from menu'),
                [['', t('选择一道菜', 'Select dish')], ...options.map((i) => [i.id, name(i)])],
                '',
                (id) => {
                  if (id) {
                    const existing = d.items.find(i => i.dish === id && i.skip)
                    if (existing) return edit(existing, 'skip')(false)
                    const i = food(id)
                    add({ ...i, dish: id, qty: 1 })
                  }
                },
              )
            : '') +
          action(t('手填菜名', 'Enter a dish'), () => add({ name: '', qty: 1 })) +
          (d.items.length ? '</details>' : '') + '</section>' +
      box(
        paymentField(d) +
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
  function mealItem(item, meal) {
    const storeId = meal.store
    const code = meal.currency || catalog(storeId)?.currency || 'SGD'
    const meta = [item.spec, item.price != null ? t('单价 ', 'Unit price ') + money(item.price,code) : '']
      .filter(Boolean).join(' · ')
    const content = dishThumb(item) + '<span class="grow meal-name"><b>' + esc(name(item)) + ' × ' +
      esc(item.qty) + '</b>' + (meta ? '<small>' + esc(meta) + '</small>' : '') +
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
  function detail(p) {
    const m = s.meals.find((v) => v.id === p.meal)
    if (!m) return title(t('用餐记录', 'Meal')) + cap(t('这条记录已删除。', 'This meal was removed.'))
    const energy = energyFor(m.items)
    return (
      title(
        t('这一顿', 'My meal'),
        action(t('编辑', 'Edit'), () => go('S02', { meal: m.id }), 'plain') +
        ib('share', t('分享这一顿', 'Share meal'), jump('P01', {kind:'meal', id:m.id})),
      ) +
      '<section class="visit-cover">' + mn.photo(photoOf(m),mealName(m),'visit-picture','jhero') +
      '<div class="visit-heading"><span>'+esc([m.date,m.time].filter(Boolean).join('  ·  '))+'</span>' +
      '<h2>' + esc(mealName(m)) + '</h2></div></section>' +
      '<div class="visit-meta">' +
      (m.city ? '<span>'+icon('map')+esc(m.city)+'</span>' : '') +
      (m.companions || m.occasion ? '<span>'+icon('people')+esc([m.companions,m.occasion].filter(Boolean).join(' · '))+'</span>' : '') +
      (hasPayment(m) ? '<div class="visit-paid"><small>'+t('实付','Paid')+'</small> <b>'+esc(paymentText(m))+'</b>' +
        enjoyRates.hint(m.paid,paidUnit(m),{today:true})+'</div>' : '') +
      '</div>' +
      (m.note ? '<p class="private-memory"><small>'+t('私人手记','Private note')+'</small>'+esc(m.note)+'</p>' : '') +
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
            (energy.known ? cap(t('约 ','Approx. ')+energy.total+' kcal'+
              (energy.omitted.length ? t(' · 未计入 ',' · Excludes ')+energy.omitted.map(name).join('、') : '')) : '') +
            dishGrid(m.items, (i, n) => box(mealItem(i, m) +
              (i.again === 'no' || i.like || i.note ? '<small class="dish-memory">' +
                esc([i.again === 'no' && t('不再点','Skip next time'), mood().find(([k])=>k===i.like)?.[1], i.note].filter(Boolean).join(' · ')) + '</small>' : '') +
              '<div class="meal-feedback">' + mealTools(i,n,false) + '</div>')),
          )) +
      community.mealAction(m) +
      visitNext(m) +
      (placeKey(m) && byTime().some(x=>x.id!==m.id && placeKey(x)===placeKey(m)) ?
        block(t('同店其他用餐', 'Other visits here'),
          box(entries(byTime().filter(x=>x.id!==m.id && placeKey(x)===placeKey(m))))) : '') +
      block(t('门店评价 · 仅自己可见', 'Private place review'), box(placeRating(m))) +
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
  function inbox(p) {
    const categories = categoryLabels().filter(([k]) => s.messages.some(m => m.kind === k))
    if (!s.messages.length) return title(t('消息中心','Inbox')) +
      '<section class="first-meal">' + icon('bell') + '<h2>' + t('暂无消息','No messages') + '</h2></section>'
    if (categories.length < 2 || !categories.some(([k]) => k === p.cat)) p.cat = ''
    if (p.unread && !s.messages.some(m=>!m.read)) p.unread = false
    const rows = s.messages.filter((m) => (!p.cat || m.kind === p.cat) && (!p.unread || !m.read))
    return (
      title(t('消息中心', 'Inbox')) +
      (categories.length > 1 ? choices([['', t('全部', 'All')], ...categories], p.cat, edit(p, 'cat')) : '') +
      (p.unread || (s.messages.some(m => m.read) && s.messages.some(m => !m.read))
        ? tick(t('仅看未读', 'Unread only'), p.unread, edit(p, 'unread')) : '') +
      (rows.length
        ? box(
            rows
              .map((m) =>
                row(
                  (m.read ? '' : '● ') + name(m),
                  messageContext(m),
                  () => {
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
        ? action(t('全部标为已读', 'Mark all as read'), () => {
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
    const recent = latest ? btn(
      pic(photoOf(latest),'recent-photo') +
      '<span><small>'+t('最近一顿','Last meal')+' · '+esc(latest.date)+'</small><b>'+
      esc(mealName(latest))+'</b><span>'+esc(latest.items.map(name).join(t('、',', ')))+'</span></span>'+icon('next'),
      jump('S03',{meal:latest.id}), 'recent-meal') : ''
    return (
      title(t('我的', 'Me')) +
      '<div class="profile-menu">' +
      (latest ? recent + summary(s.meals, true) : '') +
      box(
        row(t('我的饮食档案', 'My food profile'), s.profile.taste || '', () => go('M03'), '', 'food') +
          row(t('同行人', 'Dining companions'), s.people.map((o) => o.name).join(' · '), () =>
            go('M03', { people: true }), '', 'people',
          ),
      ) +
      box(
        row(
          t('消息中心', 'Inbox'),
          s.messages.some((m) => !m.read)
            ? s.messages.filter((m) => !m.read).length + t(' 条未读', ' unread')
            : '',
          () => go('H05'), '', 'bell',
        ) +
          row(t('设置与隐私', 'Settings & privacy'), '', () => go('M04'), '', 'filter'),
      ) +
      '</div>'
    )
  }
  function commitProfile(p, changes, removing = false) {
    const next = {...s, ...changes, formDrafts:(s.formDrafts || []).filter(x=>x.id!==p.formKey)}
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
    const groups=[
      [t('汤底与辣度','Broth and spice'),['bay-laksa','song-ribs']],
      [t('口感与做法','Texture and preparation'),['din-dumpling','bay-satay']],
      [t('清淡与浓郁','Light and rich flavours'),['bay-greens','coconut-rendang']],
    ]
    const samples=groups.flatMap(([,ids])=>ids.map(food)).filter(Boolean)
    const selected=o.tasting || {}
    const index=Math.min(p.sample || 0,samples.length-1)
    const d=samples[index]
    if (!d) return ''
    const options=[['like',t('喜欢','Like')],['dislike',t('不喜欢','Dislike')],
      ['unknown',t('没吃过','Not tried')],['depends',t('看场合','Depends')]]
    const count=samples.filter(v=>selected[v.id]).length
    const vote=value=>{
      o.tasting={...selected}
      if (selected[d.id]===value) {
        delete o.tasting[d.id]
        return render()
      }
      o.tasting[d.id]=value
      const next=samples.findIndex(v=>!o.tasting[v.id])
      p.sample=next<0?index:next
      render()
    }
    return '<details class="taste-quiz" '+(p.quiz?'open':'')+' ontoggle="'+invoke(el=>p.quiz=el.open)+'"><summary>'+
      t('口味测试','Taste quiz')+' · '+count+' / '+samples.length+'</summary>'+
      '<small class="quiz-group">'+esc(groups.find(([,ids])=>ids.includes(d.id))[0])+' · '+esc(catName(store(d.store)))+'</small>'+
      '<div class="quiz-dish"><div>'+portrait(menuPhoto(d)?.src)+'<small>'+esc(menuPhoto(d)?.label)+'</small></div><div><b>'+esc(name(d))+'</b><small>'+
      esc(t(d.ingredients,d.ingredientsEn)||name(store(d.store)))+'</small></div></div>'+
      choices(options,selected[d.id],vote,true)+
      (selected[d.id] ? action(t('撤回这道选择','Undo this choice'),()=>vote(selected[d.id]),'plain quiz-undo') : '') +
      '<div class="between">'+action(t('上一道','Previous'),()=>{p.sample=(index+samples.length-1)%samples.length;render()},'plain')+
      (count ? action(t('重测','Reset'),()=>{delete o.tasting;p.sample=0;render()},'plain') : '')+
      action(t('下一道','Next'),()=>{p.sample=(index+1)%samples.length;render()},'plain')+'</div></details>'
  }
  function profiles(p) {
    if (p.people && !p.person)
      return (
        title(t('同行人', 'Companions')) +
        cap(
          t(
            '档案仅你可见。选择档案不会发出邀请。',
            'Private to you. Choosing a profile sends no invitation.',
          ),
        ) +
        box(
          s.people.map((o) => row(o.name, o.taste, () => go('M03', { person: o.id }))).join('') +
            row(t('添加同行人', 'Add companion'), '', () => go('M03', { person: 'new' })),
        )
      )
    const self = !p.person
    p.draft ??= copy(self ? s.profile : s.people.find((v) => v.id === p.person) || { id: uid() })
    p.draft.exclusions ??= p.draft.avoid || ''
    beginDraft(p, 'profile:' + (p.person || 'self'))
    const o = p.draft
    const budgetUnit = o.budgetCurrency || s.currency || 'SGD'
    return (
      title(t('饮食档案','Food profile')) +
      '<div class="taste-cover"><div><h2>' +
      (self ? t('我的口味','My tastes') : esc(o.name || t('同行人档案','Companion profile'))) +
      '</h2><div class="profile-privacy">'+icon('lock')+t('仅自己可见','Only visible to you')+'</div></div>' +
      '<img src="taste.svg" alt=""></div>' +
      draftNotice(p) +
      (self ? tasteQuiz(p,o) : '') +
      box(
        (self ? '' : field(t('称呼', 'Name'), o.name, edit(o, 'name', false))) +
          field(
            t('口味、菜系和食材', 'Taste, cuisines and ingredients'),
            o.taste,
            edit(o, 'taste', false),
            'area', t('如：喜欢酸辣，偏爱清蒸鱼','e.g. Tangy, spicy food and steamed fish'),
          ),
      ) +
      box(
          '<div class="profile-limits">' +
          field(t('食物过敏', 'Food allergies'), o.allergy, edit(o, 'allergy', false),'text',t('如：花生、虾','e.g. peanuts, shrimp')) +
          field(t('明确忌口', 'Foods to exclude'), o.exclusions, edit(o, 'exclusions', false),'text',t('如：香菜','e.g. coriander')) +
          field(
            t('宗教及其他饮食限制', 'Religious and other dietary restrictions'),
            o.diet,
            edit(o, 'diet', false), 'text', t('如：纯素','e.g. vegan'),
          ) + '</div>' +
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
    const to = s.currency || 'SGD'
    const from = store(table()?.store)?.currency || 'SGD'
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
      systemGroup(systemRow(t('iCloud 同步','iCloud Sync'),'M09','cloud') +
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
    const bytes = x => new TextEncoder().encode(x).length
    const format = n => n >= 1048576 ? (n/1048576).toFixed(1)+' MB' : n >= 1024 ? (n/1024).toFixed(1)+' KB' : n+' B'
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
    const total = bytes(stored)
    usage.push([t('其他数据','Other data'),Math.max(0,total-usage.reduce((n,x)=>n+x[1],0))])
    function clear(all) {
      if (diningCloud.busy) return toast(t('同步结束后再试','Wait for sync to finish'))
      if (storageBlocked) return
      if (!confirm(all ? t('删除这台设备上的全部 ENJOY 记录、照片、草稿和设置？此操作无法撤销，不会删除 iCloud 数据。','Delete all local records, photos, drafts and settings? This cannot be undone. iCloud data will remain.') :
        t('删除所有未完成的菜单和表单草稿？已保存的内容不受影响。','Delete all unfinished menu and form drafts? Saved items will remain.'))) return
      if (all) {
        try { localStorage.setItem(key, JSON.stringify({libraryInitialized:true})) }
        catch { return toast(t('删除失败，请重试','Could not delete. Try again.')) }
        location.reload()
      } else {
        const next = {...s,captureDrafts:[],formDrafts:[]}
        if (!save(next,'render()')) return
        s = next
        render()
        toast(t('草稿已删除','Drafts removed'))
      }
    }
    return title(t('存储空间','Storage')) +
      '<div class="storage-total"><strong>'+format(total)+'</strong>'+cap(t('本机记录估算大小，不含 App 和系统缓存。','Estimated local data, excluding the app and system caches.'))+'</div>' +
      systemGroup(usage.map(([label,n])=>'<div class="storage-line">'+label+'<span>'+format(n)+'</span></div>').join('')) +
      (s.captureDrafts?.length || s.formDrafts?.length ? action(t('清空草稿','Clear drafts'),()=>clear(false),'delete-data') : '') +
      action(t('删除本机全部数据','Delete all local data'),()=>clear(true),'delete-data')
  }
  function cloudPage(p) {
    const state = p.syncState
    const status = {
      working:t('正在同步…','Syncing…'),
      unavailable:t('当前设备无法连接 iCloud，请检查 iCloud 登录状态和 App 权限。','iCloud is unavailable. Check your account and app permissions.'),
      account:t('iCloud 账号已变更，请换回原账号后重试。','Switch back to your previous iCloud account to sync.'),
      changed:t('本机内容有变化，请重新同步。','Local edits detected. Sync again.'),
      error:t('同步未完成。请检查网络和存储空间后重试。','Sync incomplete. Check your network and available storage, then retry.'),
      done:t('已同步','Synced')
    }
    return title(t('iCloud 同步','iCloud Sync')) +
      block(t('手动同步','Sync on demand'),box(
        cap(t('使用同一 Apple 账户，在每台设备上点「立即同步」。饮食档案、收藏、用餐记录和已保存菜单会合并到私人 iCloud 空间。内容可能包含照片、同行人姓名和忌口。','Tap Sync Now on each device using the same Apple Account. Your profile, favorites, meals and saved menus merge in your private iCloud space, including photos, companion names and dietary preferences.')) +
        cap(t('草稿、餐桌、计划和同行人档案仅留在本机。删除已同步的单条记录会在下次同步时生效。','Drafts, tables, plans and companion profiles stay on this device. Individual record deletions take effect on the next sync.')))) +
      (s.cloud?.time ? cap(t('上次同步 ','Last synced ')+new Date(s.cloud.time).toLocaleString()) : '') +
      (state === 'conflict' ? box(cap(t('有 '+p.count+' 项在两台设备上都改过。请选择保留哪一边的冲突项，其他内容会合并。',p.count+' conflicting items. Choose which edits to keep. Other items will merge.')) +
        action(t('保留本机修改','Keep local edits'),()=>diningCloud.sync(p,'local'),'plain') +
        action(t('保留 iCloud 修改','Keep iCloud edits'),()=>diningCloud.sync(p,'remote'),'plain') +
        action(t('取消','Cancel'),()=>{delete p.remote;delete p.local;delete p.syncState;render()},'plain')) :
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
    return title(t('版本与更新','App updates')) +
      box('<strong>ENJOY '+esc(versionLabel())+'</strong>' + (messages[p.check] ? cap(messages[p.check]) : '') +
        (p.check === 'new' ? action(t('前往 App Store','View in App Store'),async()=>{
          try { if (await window.webkit.messageHandlers.enjoyMedia.postMessage({action:'openStore',id:p.listing.storeID})) return } catch {}
          toast(t('无法打开 App Store','Could not open the App Store'))
        },'plain') : p.check === 'busy' ? '' : action(t('检查更新','Check for updates'),check,'plain'))) +
      systemGroup(systemRow(t('版本历史记录','Version history'),'M15','clock')) +
      block(t('新功能','What’s new'),box(releaseNotes(releases()[0],true)))
  }

  // Newest first. Build metadata identifies the installed app, not the publication history.
  function releases() {
    return [{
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
  function releaseNotes(release,preview=false) {
    const date = new Intl.DateTimeFormat(s.lang==='en'?'en-US':'zh-CN',
      {year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(release.date))
    return '<article class="release-notes"><header><b>'+t('版本 ','Version ')+esc(release.version)+'</b>'+
      '<time datetime="'+release.date+'">'+esc(date)+'</time></header><p>'+esc(release.summary)+'</p>'+
      (preview ? '' : '<ul>'+release.details.map(text=>'<li>'+esc(text)+'</li>').join('')+'</ul>')+'</article>'
  }
  function historyPage() {
    return title(t('版本历史记录','Version history')) + releases().map(release=>releaseNotes(release)).join('')
  }

  function documentPage(name, sections, dated = true) {
    return title(name) + '<article class="policy">' +
      (dated ? '<small>'+t('悟空造物 · 更新于 2026 年 12 月 13 日','悟空造物 · Updated December 13, 2026')+'</small>' : '') +
      sections.map(([heading,body])=>'<h2>'+esc(heading)+'</h2><p>'+esc(body)+'</p>').join('') +
      '</article>' + systemGroup(systemRow(t('意见反馈','Feedback'),'M07','edit'))
  }
  function privacy() {
    return documentPage(t('隐私政策','Privacy Policy'),[
      [t('你保存在 ENJOY 的内容','Your information'),t(
        '悟空造物提供 ENJOY。门店、收藏、菜单、用餐记录、照片、计划和同行人资料默认保存在本机。我们利用这些内容展示用餐历史、推荐餐厅和搭配菜品。填写同行人信息或分享照片前，请先取得对方同意。',
        '悟空造物 provides ENJOY. Places, favorites, menus, meal logs, photos, plans and companion details are stored locally by default. They support your history and meal suggestions. Ask permission before adding information about others or sharing their photos.')],
      [t('口味与忌口','Dietary preferences'),t(
        '过敏和忌口可能涉及健康信息，均可不填。ENJOY 根据菜单文字提示可能的冲突。你可以在饮食档案中修改或清空这些信息。给店员看的内容由你选择。',
        'Optional allergies and restrictions may reveal health information. ENJOY checks menu text for potential conflicts. Edit or clear these details in your food profile. You choose which requests to show staff.')],
      [t('权限与第三方服务','Permissions and services'),t(
        '拍菜单和记一顿会使用你拍摄或选取的照片。菜单文字和语音请求在设备上识别。你可拒绝相机、照片、麦克风和语音识别权限，改用文字或店内菜单。授权定位后，ENJOY 可在打开首页时获取位置，用于找店和估算距离。你可以在系统设置中撤回授权。',
        'We use photos you capture or select for menus and meal logs. Menu text and voice requests are recognized on device. You can use text and listed menus without granting camera, photo, microphone or speech access. With permission, ENJOY can use your location on launch to find places and estimate distances. Revoke access in Settings.')],
      ...(window.enjoyCloud ? [[t('可选的云端处理','Optional cloud processing'),t(
        '确认使用千问或生成菜图后，本机调试服务会把本次输入、待识别的菜单照片或菜名和分类发送到阿里云百炼，可能产生费用。生成的菜图会缓存在调试电脑上。请先移除不想发送的个人信息。',
        'When you confirm a cloud action, the local debug service sends the current text, pending menu photos or dish names and categories to Alibaba Cloud Model Studio. Charges may apply. Generated images are cached on the development computer. Remove private details before sending.')]] : []),
      [t('地图与版本查询','Maps and updates'),t(
        '使用 Google 地图时，Google 可能接收地图区域、设备和网络信息。打开导航时会传递目的地。识别所在城市时可能把大致位置交给 Apple。检查更新时会向 Apple 查询应用标识和地区对应的版本。',
        'Google may receive the map area, device and network information when you use its maps. Directions include your destination. Apple may receive an approximate location to identify your city. Update checks send the app identifier and region to Apple.')],
      [t('汇率换算','Currency conversion'),t(
        'ENJOY 向 Frankfurter 查询固定币种的公开参考汇率。服务商会收到网络连接信息。价格换算在设备上完成，查询不包含门店、菜品、金额或你的常用货币设置。',
        'ENJOY requests public rates for a fixed set of currencies from Frankfurter. The service receives network connection information. Prices are converted on your device. Requests exclude places, dishes, amounts and your currency preference.')],
      [t('同步和分享','Sync and sharing'),t(
        '只有点「立即同步」才会将饮食档案、收藏、已保存菜单和用餐记录发送到当前 Apple 账户的私人 iCloud 空间，其中可能含照片、忌口和同行人姓名。分享和反馈会交给你在系统分享面板中选择的接收方。ENJOY 不会自动发送反馈。',
        'Only Sync Now sends your profile, favorites, saved menus and meals to your private iCloud space. This can include photos, restrictions and companion names. Sharing and feedback go to the recipients you select in the share sheet. Feedback is not sent automatically.')],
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
      [t('你的内容','Your content'),t('你保留对自己创作内容的权利。请只上传或分享有权使用的内容，尊重他人的隐私和知识产权。请勿利用本应用冒用他人身份、传播违法内容或干扰服务。','You retain rights to your work. Share only material you have permission to use. Respect privacy and intellectual property. Do not impersonate others, distribute unlawful material or disrupt the service.')],
      [t('第三方与服务变更','Other services and changes'),t('地图、iCloud 和分享目标由相应服务商提供，使用时也适用其条款。功能和协议可能更新，重要变更会在应用内说明。本协议不限制依法享有的权利。','Maps, iCloud and sharing destinations have their own providers and terms. Features and terms may change. Material changes will be described in the app. Your statutory rights remain unaffected.')]
    ])
  }
  function help() {
    return documentPage(t('常见问题','Help'),[
      [t('如何从桌面点菜？','How do I start faster?'),t('长按 ENJOY 图标选择「拍菜单」。也可以在桌面添加 ENJOY 小组件，点一下进入相应功能。','Touch and hold ENJOY to scan a menu, or add a widget to the Home Screen.')],
      [t('为什么没找到餐厅？','Why is a venue missing?'),t('目前仅收录部分新加坡门店。可放宽筛选，或者直接拍摄现场菜单。','Only some Singapore venues are listed. Clear filters or scan a menu at the table.')],
      [t('怎么知道订单发出去了？','Was my order sent?'),t('ENJOY 只生成点菜清单。请把清单给店员看，并当面确认。','ENJOY creates a list. Show it to staff and confirm in person.')],
      [t('换设备后没看到记录？','Why are meals missing on another device?'),t('请在两台设备上使用同一 Apple 账户。先在原设备上点「立即同步」，完成后在另一台设备上再点一次。','Use the same Apple Account on both devices. Tap Sync Now on the first device, then on the other once it completes.')]
    ],false)
  }

  function versionLabel() {
    const info = window.enjoyApp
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
    const toggle = (key, zh, en) => tick(t(zh,en),options[key], value => {
      options[key]=value
      if (!options.meals) options.privateNotes=false
      if (!options.meals && !options.menus) options.photos=false
      render()
    })
    const download = async button => {
      if (button.disabled || storageBlocked || diningCloud.busy) return
      button.disabled=true
      const active=()=>current().p===p && button.isConnected
      try {
        const contents=JSON.stringify(personalRecords(options),null,2)
        if (new TextEncoder().encode(contents).length>20000000)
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
    return '<details class="export-records" '+(p.exportOpen?'open':'')+' ontoggle="'+invoke(el=>p.exportOpen=el.open)+'">'+
      '<summary>'+t('导出我的资料','Export my data')+'</summary>'+
      cap(t('保存为未加密的 JSON 文件。请妥善保管，导出后删除 App 内记录不会删除这个文件。',
        'Keep the unencrypted JSON file private. Deleting records in ENJOY does not delete exported copies.'))+
      toggle('meals','用餐记录和评价','Meals and ratings')+
      toggle('saved','想吃和自建清单','Saved items and my lists')+
      toggle('menus','已保存的现场菜单','Saved scans')+
      toggle('profile','饮食档案，含过敏和忌口','Profile, including dietary restrictions')+
      (options.meals?toggle('privateNotes','私人手记和同行人姓名','Private notes and companion names'):'')+
      (options.meals || options.menus?toggle('photos','包含所选项目的照片','Include photos for selected items'):'')+
      (storageBlocked || diningCloud.busy ? cap(t('本机数据暂不可用，请稍后再试。','Local records are unavailable. Try later.')) :
        ['meals','saved','menus','profile'].some(k=>options[k]) ?
          action(t('保存到文件','Save to Files'),download,'primary') : cap(t('请先选择要导出的资料','Choose what to export.')))+
      '</details>'
  }
  function dataAndPermissions(p) {
    return title(t('数据与权限','Data & permissions')) +
      block(t('本机数据','On this device'),box(cap(t(
        '用餐记录、饮食档案、收藏和照片默认保存在本机。你可以手动同步到私人 iCloud。删除 App 可能丢失未同步的记录。',
        'Meals, preferences, saved places and photos stay on this device by default. You can sync to private iCloud manually. Deleting the app can remove unsynced records.')))) +
      box(exportOptions(p)) +
      block(t('系统权限','System permissions'),box(
        cap(t('位置用于查找附近餐厅。你也可以手动选城市。','Location finds nearby restaurants. You can also pick a city manually.')) +
        cap(t('相机和照片用于拍菜单、添加用餐照片。麦克风和语音识别用于语音点菜。','Camera and photos let you scan menus and add meal photos. Voice requests use the microphone and speech recognition.')) +
        row(t('打开系统设置','Open iPhone Settings'),'',openPermissions,'','filter')
      )) +
      block(t('地图与分享','Maps & sharing'),box(cap(t(
        '地图由 Google 提供。查询所在城市时，可能会把大致位置交给 Apple。分享前可以预览内容，选择接收方后才会发出。',
        'Maps are provided by Google. An approximate location may be sent to Apple to identify your city. Preview the content and choose where to share it.'))))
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
      (nativeMaps ? row(t('Google 地图开源许可','Google Maps licenses'), '', () => nativeMaps.postMessage({action:'license'})) : '')
  }
  function feedbackForm(p) {
    const share = async button => {
      const raw = document.getElementById('feedback-text').value.trim()
      if (!raw || button.disabled) return
      button.disabled = true
      try {
        const text = ['ENJOY',versionLabel()].filter(Boolean).join(' · ') + '\n\n' + raw
        const bridge = window.webkit?.messageHandlers?.enjoyMedia
        if (bridge) await bridge.postMessage({action:'share',text})
        else if (navigator.share) await navigator.share({text})
        else {
          await navigator.clipboard.writeText(text)
          toast(t('反馈已复制','Feedback copied'))
        }
      } catch (error) {
        if (current().p === p && error.name !== 'AbortError')
          toast(t('无法打开分享，请稍后重试。','Could not open sharing. Try again later.'))
      } finally { button.disabled = false }
    }
    return title(t('意见反馈','Feedback')) + box(
      '<label class="jfield">'+t('想告诉我们什么？','What would you like to tell us?')+
      '<textarea id="feedback-text" maxlength="2000" oninput="'+invoke(el=>{
        p.text = el.value
        document.getElementById('feedback-share').disabled = !p.text.trim()
      })+'">'+esc(p.text)+'</textarea></label>' +
      cap(t('分享内容只包含你的文字和版本信息。请在系统分享面板中选择接收方。','Only your message and app version are included. Choose a recipient in the share sheet.'))) +
      '<button id="feedback-share" class="primary" '+(!p.text?.trim()?'disabled ':'')+'onclick="'+invoke(share)+'">'+
      t('分享反馈','Share feedback')+'</button>'
  }
  function shareData(p) {
    const fields = [],
      add = (key, label, value) => {
        if (value != null && value !== '') fields.push([key, label, String(value)])
      }
    let heading = '',
      lines = [],
      img = ''
    // Free-text specifications can contain allergy and guest details. Never include them by default.
    let source = ''
    const dishLine = (i) => name(i) + (i.qty ? ' × ' + i.qty : '')
    if (p.kind === 'review') {
      const review = community.reviewShare(p.id)
      if (!review) return
      heading = review.heading
      source = review.source
      lines = review.lines
      if (sharePhoto(review.photo)) fields.push(['photo',t('短评首图','First photo'),review.photo])
    } else if (p.kind === 'store') {
      const v = catalog(p.id)
      if (!v || v.private) return
      heading = name(v)
      img = window.menuPhoto?.(v)?.src || v.img
      source = window.menuPhoto?.(v)?.label || ''
      lines = [v.address, v.hours]
      add(
        'menu',
        t('部分菜品', 'Selected dishes'),
        dishes()
          .filter((d) => d.store === v.id)
          .slice(0, 4)
          .map((d) => name(d) + ' ' + displayPrice(d))
          .join(' · '),
      )
    } else if (p.kind === 'dish') {
      const i = food(p.id)
      if (!i || catalog(i.store)?.private) return
      heading = name(i)
      img = window.menuPhoto?.(i)?.src || i.img
      source = window.menuPhoto?.(i)?.label || ''
      add('about', t('菜品介绍', 'Description'), t(i.ingredients, i.ingredientsEn))
      lines = [displayPrice(i)]
      if (!catalog(i.store)?.private) lines.unshift(name(catalog(i.store)))
    } else if (p.kind === 'meal') {
      const m = s.meals.find((v) => v.id === p.id)
      if (!m) return
      heading = catalog(m.store) && !catalog(m.store).private ? mealName(m) : t('我的一顿', 'A meal')
      lines = m.items.map(dishLine)
      add('date', t('用餐时间', 'Date and time'), [m.date, m.time].filter(Boolean).join(' '))
      add('people', t('同行人', 'Companions'), m.companions)
      if (hasPayment(m)) add('paid', t('实付', 'Amount paid'), paymentText(m))
      for (const [index,item] of [m,...m.items].entries()) {
        const subject = index ? name(item) : t('门店','Place')
        const rating = mood().find(([key])=>key===item.like)?.[1]
        add('rating'+index,subject+t('评价',' rating'),rating)
        add('note'+index,subject+t('手记',' note'),item.note?.trim())
      }
      if (sharePhoto(m.photo)) fields.push(['photo', t('用餐照片', 'Meal photo'), m.photo])
      source = ''
    } else if (p.kind === 'stars') {
      const list = s.meals.filter((m) => !p.ids || p.ids.includes(m.id))
      heading = [p.period, t('我的食旅星图', 'My food map')].filter(Boolean).join(' · ')
      lines = [
        list.length + t(' 顿饭', ' meals'),
        placeCount(list)+t(' 家店',' places'),
        citiesOf(list).length + t(' 座城市', ' cities'),
      ]
      add(
        'places',
        t('公开门店名称', 'Public place names'),
        cardinal(list.filter((m) => catalog(m.store) && !catalog(m.store).private).map(mealName)).join(
          ' · ',
        ),
      )
    } else if (p.kind === 'list') {
      const list = s.lists.find((v) => v.id === p.id)
      if (!list || list.left) return
      heading = list.name
      lines = [
        ...(list.stores || [])
          .map(catalog)
          .filter((v) => v && !v.private)
          .map(name),
        ...(list.dishes || [])
          .map(food)
          .filter((v) => v && !catalog(v.store)?.private)
          .map(name),
      ]
    } else {
      const a = s.tables.find((v) => v.id === p.id) || s.templates.find((v) => v.id === p.id)
      if (!a || a.left) return
      heading = a.name || t('一桌搭配', 'Table selection')
      lines = [a.count + t(' 人', ' people'), ...a.items.map(dishLine)]
      const estimate = window.diningSummary(a)
      add(
        'cost',
        estimate.label,
        estimate.state === 'empty' || estimate.state === 'unknown'
          ? estimate.value
          : amount(estimate.total, a.store),
      )
    }
    for (const [k, l, v] of fields)
      if (p.show?.[k]) {
        if (k === 'photo') img = v
        else lines.push(l + ' · ' + v)
      }
    if (source && sharePhoto(img)) lines.push(source)
    return { heading, lines: lines.filter(Boolean), img:sharePhoto(img), fields }
  }
  const sharePhoto = src => typeof src === 'string' &&
    (src.startsWith('data:image/jpeg;base64,') || /^\.\.\/sg-[a-z]+\.jpg$/.test(src)) ? src : ''
  const preview = (data,kind) =>
    '<article class="jpreview" data-kind="'+esc(kind)+'"><div class="print-head"><span class="jbrand">ENJOY</span>' +
    '<span class="print-mark" aria-hidden="true">'+icon('food')+'</span></div>' +
    portrait(data.img, 'jhero') +
    '<div class="share-copy"><h2>' + esc(data.heading) +
    '</h2>' + data.lines.map((l,i)=>'<p>'+(kind==='review' && i===0 ? icon('map') : '')+
      esc(l)+'</p>').join('') + '</div></article>'
  function sharing(p) {
    const data = shareData(p)
    if (!data)
      return title(t('分享', 'Share')) + cap(t('内容不可用或仅自己可见。', 'Unavailable or private.'))
    p.show ??= {}
    return (
      title(t('分享预览', 'Share preview')) +
      preview(data,p.kind) +
      (data.fields.length
        ? '<section class="jblock share-settings"><div class="between"><h3>'+t('选择附加内容','Optional details')+'</h3>'+
          (data.fields.some(([key])=>p.show[key]) ? action(t('全部取消','Clear all'),()=>{p.show={};render(0)},'plain') : '')+'</div>'+
            box(data.fields.map(([k,l,value]) =>
              '<label class="jtick share-option">'+
              (k==='photo' ? portrait(value,'option-photo') : '') +
              '<span>'+esc(l)+(k==='photo' || (k.startsWith('note') && !p.show[k]) ? '' :
                '<small>'+esc(value)+'</small>')+'</span><input aria-label="'+esc(l)+'" type="checkbox" '+
              (p.show[k]?'checked ':'')+'onchange="'+invoke(el=>edit(p.show,k)(el.checked))+'"></label>'
            ).join(''))+'</section>'
        : '') +
      (['meal', 'table'].includes(p.kind)
        ? cap(
            t(
              '不含点菜备注、规格和饮食档案。分享前请核对手填菜名。',
              'Options, order notes and dietary profiles are omitted. Check custom names and selected fields.',
            ),
          )
        : '') +
      foot((data.fields.some(([key])=>p.show[key]) ? action(t('核对预览','Review preview'),()=>{
        document.querySelector('.jpreview')?.scrollIntoView({block:'start'})
      },'plain check-preview') : '')+action(t('分享', 'Share'), async button => {
        if (button.disabled) return
        button.disabled = true
        const text = [data.heading, ...data.lines].join('\n')
        const photo = data.img
        try {
          const bridge = window.webkit?.messageHandlers?.enjoyMedia
          if (bridge) await bridge.postMessage({ action: 'share', text, photo })
          else if (navigator.share) await navigator.share({ text })
          else {
            await navigator.clipboard.writeText(text)
            toast(t('文字已复制', 'Text copied'))
          }
        } catch (e) {
          if (current().p===p && e.name !== 'AbortError')
            toast(t('暂时无法分享，请稍后重试。', 'Sharing is unavailable. Try again later.'))
        } finally {
          button.disabled = false
        }
      }, 'primary'))
    )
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
    M15: historyPage,
    M06: dataAndPermissions,
    M07: feedbackForm,
    H05: inbox,
    P01: sharing,
  }
  for (const [id, draw] of Object.entries(routes))
    pages[id] = (p = {}) => {
      events = []
      for (const k of ['ignored', 'shares', 'hiddenLikes']) s[k] ??= []
      s.people.forEach((v) => (v.id ??= uid()))
      if (id === 'S01' && ['want','plans'].includes(p.shelf))
        return savedShelf(p)
      return css + '<div class="jr" data-page="' + id + '">' + draw(p) + '</div>'
    }
  return { run, renderPage, refreshPaid, retryProfile, retryDeletion, retryMeal: () => current().id === 'S02' && saveMeal(current().p), selectVisit, selectedVisit, affinity, placeAffinity, beginDraft, forgetDraft }
})()
