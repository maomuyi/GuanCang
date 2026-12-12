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
  .jr .jtick input { width:20px;height:20px;flex:none;accent-color:var(--blue) }
  .jr .jchoices { display:flex; flex-wrap:wrap; gap:6px; margin:10px 0 }
  .jr .jchoices button { min-height:44px; padding:7px 13px; border-radius:22px; border:1px solid #8886; background:transparent; color:inherit }
  .jr .jchoices button[aria-pressed=true] { background:var(--action);color:var(--on-action);border-color:var(--blue) }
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
  const rating = (o, isDish) =>
    choices(mood(), o.like, (k) => edit(o, 'like')(k === o.like ? '' : k)) +
    choices(repeat(isDish), o.again, (k) => edit(o, 'again')(k === o.again ? '' : k)) +
    field(t('私人感受', 'Private note'), o.note, edit(o, 'note', false), 'area') +
    photoPicker(o)
  const quickRating = (o, isDish) =>
    choices(repeat(isDish), o.again, (k) => edit(o, 'again')(k === o.again ? '' : k)) +
    '<details class="meal-extras" ' +
    (o.note || o.photo ? 'open' : '') +
    '><summary>' +
    esc(mood().find(([k]) => k === o.like)?.[1] || t('评价、手记和照片', 'Rating, notes and photos')) +
    '</summary>' +
    choices(mood(), o.like, (k) => edit(o, 'like')(k === o.like ? '' : k)) +
    field(t('私人感受', 'Private note'), o.note, edit(o, 'note', false), 'area') +
    photoPicker(o) +
    '</details>'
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
    return (obj.photo ? portrait(obj.photo, 'jhero') +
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
  const summary = (list, interactive = false) =>
    '<div class="jgrid">' +
    [
      [list.length, t('顿饭', 'Meals')],
      [cardinal(list.map((m) => publicPlace(m.store) || m.place)).length, t('家店', 'Places')],
      [cardinal(list.map((m) => m.city)).length, t('座城市', 'Cities')],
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
  const photoOf = (m) => m.photo || m.items.find((i) => i.photo)?.photo || ''
  const dishThumb = i => {
    const photo = window.menuPhoto?.(food(i.dish))
    return photo && !photo.label ? portrait(photo.src,'meal-thumb') : ''
  }
  const entries = (list) =>
    list
      .map((m) =>
        row(
          mealName(m),
          [m.date, m.items.map(name).join(' · ')].filter(Boolean).join('  /  '),
          () => go('S03', { meal: m.id }),
          photoOf(m) || catalog(m.store)?.img,
        ),
      )
      .join('') || cap(t('还没有符合条件的记录。', 'No matching meals yet.'))
  const byTime = () =>
    [...s.meals].sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')))
  const guests = (value) =>
    cardinal(
      String(value || '')
        .split(/[,，、;；]/)
        .map((x) => x.trim()),
    )
  const publicPlace = (id) => catalog(id)?.publicId || id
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
          : m[k]
  function selectVisit(id) {
    const p = current().p
    edit(p.filters, 'store')(id === p.filters.store ? '' : id)
  }
  function pins(list, p) {
    const venues = cardinal(list.map((m) => publicPlace(m.store)))
      .map(catalog)
      .filter((v) => v?.lat && v?.lng && !v.private)
    if (!venues.length)
      return list.length ? cap(t('这些记录没有门店位置', 'No locations for these meals')) : ''
    const missing = list.filter((m) => !venues.some((v) => v.id === publicPlace(m.store))).length
    return (
      mapPanel(
        venues,
        'journal.selectVisit',
        (v) => '★ ' + list.filter((m) => publicPlace(m.store) === v.id).length,
      ) +
      (missing
        ? cap(
            t(missing + ' 顿没有位置，可在时间列表查看。', missing + ' without locations. See timeline.'),
          )
        : '') +
      (p.filters.store
        ? '<div class="visit-selection"><b>'+esc(name(catalog(p.filters.store)))+'</b>'+
          action(t('显示全部门店', 'Show all places'), () => edit(p.filters, 'store')(''),'plain')+'</div>'
        : '')
    )
  }
  function visitFilters(p, all, f) {
    const fields = [
      ['country', t('国家', 'Country')], ['city', t('城市', 'City')],
      ['year', t('年份', 'Year')], ['month', t('月份', 'Month')],
      ['companions', t('同行人', 'With')], ['occasion', t('场合', 'Occasion')],
    ].map(([key,label]) => {
      const values = all.flatMap(m => key === 'companions' ? guests(m.companions) : [lookup(m,key)])
      const options = cardinal([...values, f[key]])
      if (!f[key] && (!options.length || (options.length === 1 && all.every(m =>
        key === 'companions' ? guests(m.companions).length : lookup(m,key))))) return ''
      return select(label, [['',t('全部','All')], ...options.map(x => [x,x])], f[key], edit(f,key))
    }).join('')
    const active = Object.keys(f).filter(key=>key!=='store' && f[key]).length
    if (!fields && !active) return ''
    return `<details class="visit-filter" ${p.filterOpen ? 'open' : ''} ontoggle="${invoke(el => p.filterOpen = el.open)}">
      <summary>${t('筛选记录','Filter visits')}${active ? ' · ' + active : ''}</summary>${fields}
      ${active ? action(t('清除筛选','Clear filters'), () => { p.filters = {}; render() },'plain') : ''}</details>`
  }
  function stars(p) {
    p.filters ??= {}
    const all = byTime(),
      f = p.filters,
      list = limited(all, f)
    const pending = s.tables.filter(
      (a) => !a.left && a.status === 'ended' && !a.journalDismissed && !all.some((m) => m.table === a.id),
    )
    const resumeMeals = pending.length
      ? block(
          t('待记录', 'Ready to record'),
          box(
            pending
              .map((a) =>
                row(name(store(a.store)) || t('这一桌', 'This meal'), a.items.map(name).join('、'), () =>
                  go('S02', { table: a.id }),
                ),
              )
              .join(''),
          ),
        )
      : ''
    const header = title(t('食旅星图','Food map'), all.length ?
      action(t('记一顿','Add meal'),()=>go('S02'),'plain journal-log') : '') + journalTabs(p.shelf)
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
    return (
      header + summary(list) + resumeMeals +
      '<div class="between visit-switch"><h3>' +
      (p.view === 'time' ? t('我的用餐','My meals') : t('足迹地图','Map')) + '</h3>' +
      action(p.view === 'time' ? t('足迹地图','Map') : t('时间列表','Timeline'), () => {
        p.view = p.view === 'time' ? 'map' : 'time'
        f.store = ''
        render()
      },'plain') + '</div>' +
      visitFilters(p, all, f) +
      (p.view === 'time' ? '' : pins(limited(all, { ...f, store: '' }), p)) +
      '<div class="visit-links">' +
      action(t('月度与年度回顾', 'Monthly & yearly'), () => go('S05'), 'plain') +
      (list.length ? action(t('分享星图', 'Share map'), () => go('P01', { kind: 'stars', ids: list.map(m => m.id) }), 'plain') : '') +
      '</div>' +
      (p.view === 'time' ? box(entries(list)) : block(t('我的用餐', 'My meals'), box(entries(list))))
    )
  }
  function review(p) {
    const all = byTime(),
      monthly = p.period === 'month'
    const periods = cardinal(all.map((m) => m.date.slice(0, monthly ? 7 : 4)))
    if (!periods.includes(p.date)) p.date = periods[0] || today().slice(0, monthly ? 7 : 4)
    const list = all.filter((m) => m.date.startsWith(p.date))
    const groups = cardinal(list.map((m) => publicPlace(m.store)))
      .map((id) => ({ id, visits: list.filter((m) => publicPlace(m.store) === id) }))
      .sort((a, b) => b.visits.length - a.visits.length)
    const repeats = list.flatMap((m) => m.items.filter((i) => i.again === 'yes').map((i) => ({ i, m })))
    return (
      title(t('食旅回顾', 'Your highlights')) +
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
        portrait(list.map(photoOf).find(Boolean), 'jhero') +
          '<h2>' +
          esc(p.date) +
          '</h2>' +
          summary(list) +
          cap(cardinal(list.map((m) => m.city)).join(' · ')),
      ) +
      (groups.some(g => g.visits.length > 1)
        ? block(
            t('这一段时间常去的店', 'Places you visited'),
            box(
              groups
                .filter(g => g.visits.length > 1)
                .slice(0, 5)
                .map((g) =>
                  row(mealName(g.visits[0]), g.visits.length + t(' 次', ' visits'), () =>
                    go('S01', {
                      view: 'time',
                      filters: {
                        store: g.id,
                        year: p.date.slice(0, 4),
                        month: monthly ? p.date.slice(5, 7) : '',
                      },
                    }),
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
                .map(({ i, m }) => row(name(i), mealName(m), () => go('S03', { meal: m.id }), i.photo))
                .join(''),
            ),
          )
        : '') +
      entries(list) +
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
        const portions = table.guestView ? table.guestPortions : table.portions
        const qty = portions?.[JSON.stringify([i.dish, i.spec || '', i.note || ''])]
        // The staff note identifies a portion but is not a private review.
        delete i.note
        delete i.optionsChosen
        delete i.bilingual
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
    const p = current().p
    if (!p.formKey || !p.draft) return
    s.formDrafts = (s.formDrafts || []).filter((x) => x.id !== p.formKey)
    if (JSON.stringify(p.draft) !== p.initial) s.formDrafts.push({ id: p.formKey, value: p.draft })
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
  function saveMeal(p) {
    const d = p.draft
    if (!d.date || d.date > today())
      return toast(t('请选择已用餐的日期', 'Choose a date on or before today'))
    if (d.paid !== '' && d.paid != null && (!Number.isFinite(+d.paid) || +d.paid < 0)) {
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
    m.items = m.items.filter((i) => !i.skip)
    if (
      !m.items.length &&
      d.items.length &&
      !confirm(t('还没选择实际吃过的菜。只记录这次到店？', 'No dishes selected. Save only the visit?'))
    )
      return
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
    const duplicate = s.meals.find(
      (x) =>
        x.id !== m.id &&
        ((m.source && m.source === x.source) ||
          (m.table && m.table === x.table) ||
          (!p.meal &&
            m.date === x.date &&
            (m.store && x.store
              ? publicPlace(m.store) === publicPlace(x.store)
              : mealName(m) === mealName(x)))),
    )
    if (duplicate) {
      p.duplicate = duplicate.id
      if (!p.distinct || (m.source && duplicate.source === m.source)) {
        render()
        return
      }
    }
    const next = {
      ...s,
      meals: [m, ...s.meals.filter(x => x.id !== m.id)],
      messages: s.messages.filter(x => !(m.table && x.afterMeal && x.p?.table === m.table)),
      formDrafts: (s.formDrafts || []).filter(x => x.id !== p.formKey),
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
  function editMeal(p) {
    p.draft ??= newMeal(p)
    // Older drafts used only the venue. Move them by their actual plan, never by the page being opened.
    const base = 'meal:' + JSON.stringify([p.meal, p.table, p.store, p.candidate?.source]) + (p.fromDish ? ':dish:' + p.fromDish : '')
    const legacy = s.formDrafts?.find(x => x.id === base && x.value.planId)
    if (legacy) legacy.id = base + ':plan:' + legacy.value.planId
    const plan = p.candidate?.planId || p.draft.planId
    beginDraft(p, plan ? base + ':plan:' + plan : base)
    const d = p.draft,
      venue = catalog(d.store)
    const duplicate = s.meals.find((m) => m.id === p.duplicate)
    const add = (i) => {
      d.items.push(i)
      render()
    }
    const options = dishes().filter((i) => i.store === d.store)
    const recordable = s.tables.filter(v => !v.left && (v.items.length || v.status !== 'draft'))
    return (
      title(p.meal ? t('编辑这一顿', 'Edit meal') : t('记一顿', 'Log a meal')) +
      draftNotice(p) +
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
          field(t('日期','Date'),d.date,edit(d,'date',false),'date') + '</div>'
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
          field(t('日期', 'Date'), d.date, edit(d, 'date', false), 'date'),
      )) +
      block(
        t('我吃了哪些菜？', 'What did I eat?'),
        (d.items.length > 1
          ? action(
              d.items.every((i) => !i.skip) ? t('取消全选', 'Deselect all') : t('全选', 'Select all'),
              () => {
                const skip = d.items.every((i) => !i.skip)
                for (const i of d.items) i.skip = skip
                render()
              },
              'plain',
            )
          : '') +
          d.items
            .map((i, n) =>
              box(
                '<div class="meal-pick"><label class="jtick">' + dishThumb(i) +
                  '<span>'+esc(name(i) || t('新菜品','New dish')) +
                  '<small>'+esc([i.spec,i.price != null ? amount(i.price,d.store) : ''].filter(Boolean).join(' · '))+'</small></span>' +
                  '<input type="checkbox" aria-label="'+esc(name(i)||t('新菜品','New dish'))+'" '+(!i.skip?'checked ':'')+'onchange="'+invoke(el=>edit(i,'skip')(!el.checked))+'"></label></div>' +
                  (!i.skip
                    ? (!i.dish
                        ? field(t('菜名', 'Dish'), i.name, (v) => {
                            i.name = i.en = v
                            save()
                          })
                        : '') +
                      '<div class="meal-portion">' + field(
                        t('实际份数', 'My portions'),
                        i.qty,
                        edit(i, 'qty', false),
                        'number',
                        t('半份填 0.5', '0.5 for half'),
                      ) + '</div>' +
                      `<details ${i.open ? 'open' : ''} ontoggle="${invoke((el) => (i.open = el.open))}"><summary>` +
                      t('评价和照片', 'Notes & photos') +
                      '</summary>' +
                      rating(i, true) +
                      '</details>'
                    : '') +
                  (!i.skip && !i.dish
                    ? action(
                        t('移除', 'Remove'),
                        () => {
                          p.removedFood = { n, item: d.items.splice(n, 1)[0] }
                          render()
                        },
                        'plain',
                      )
                    : ''),
              ),
            )
            .join('') +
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
          (d.items.length ? '</details>' : ''),
      ) +
      box(
        '<div class="meal-paid">' +
          field(
            t('实付', 'Paid') + ' · ' + (venue?.currency || 'SGD'),
            d.paid,
            edit(d, 'paid', false),
            'number',
            t('选填', 'Optional'),
          ) +
          '</div>' +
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
      (duplicate
        ? box(
            '<b>' +
              t('可能已经记过这一顿', 'Possible duplicate') +
              '</b>' +
              cap(mealName(duplicate) + ' · ' + duplicate.date) +
              action(t('查看已有记录', 'View existing meal'), () => go('S03', { meal: duplicate.id })) +
              action(t('合并到已有记录', 'Merge into existing meal'), () => {
                const existing = copy(duplicate)
                for (const item of d.items.filter((i) => !i.skip))
                  if (!existing.items.some((i) => name(i) === name(item) && i.spec === item.spec))
                    existing.items.push(item)
                for (const k of [
                  'photo',
                  'note',
                  'source',
                  'table',
                  'paid',
                  'time',
                  'companions',
                  'occasion',
                ])
                  if (!existing[k]) existing[k] = d[k]
                go('S02', { meal: existing.id, draft: existing })
              }) +
              (!(d.source && duplicate.source === d.source) && (!d.table || d.table !== duplicate.table)
                ? action(t('这是另一顿', 'Separate meal'), () => {
                    p.distinct = true
                    saveMeal(p)
                  })
                : ''),
          )
        : '') +
      foot(
        (community.mealParams(d) ? action(t('保存并写短评','Save & review'), () => {
          p.reviewAfter = true
          saveMeal(p)
          if (p.duplicate) document.querySelector('.jr .sticky')?.previousElementSibling?.scrollIntoView()
        },'save-review') : '') +
        action(
          p.meal ? t('保存修改','Save changes') : t('确认吃过，保存记录', 'Confirm and save'),
          () => {
            p.reviewAfter = false
            saveMeal(p)
            if (p.duplicate)
              document.querySelector('.jr .sticky')?.previousElementSibling?.scrollIntoView()
          },
          'primary',
        ),
      )
    )
  }
  function mealItem(item, storeId) {
    const meta = [item.spec, item.price != null ? t('单价 ', 'Unit price ') + amount(item.price, storeId) : '']
      .filter(Boolean).join(' · ')
    const content = dishThumb(item) + '<span class="grow"><b>' + esc(name(item)) + ' × ' +
      esc(item.qty) + '</b>' + (meta ? '<small>' + esc(meta) + '</small>' : '') + '</span>'
    if (!food(item.dish)) return '<div class="meal-item">' + content + '</div>'
    return btn(content + icon('next'), jump('D03',{store:storeId, dish:item.dish}), 'meal-item')
  }
  function detail(p) {
    const m = s.meals.find((v) => v.id === p.meal)
    if (!m) return title(t('用餐记录', 'Meal')) + cap(t('这条记录已删除。', 'This meal was removed.'))
    const kcal = m.items.filter((i) => i.kcal != null && Number.isFinite(+i.kcal))
    return (
      title(
        t('这一顿', 'My meal'),
        action(t('编辑', 'Edit'), () => go('S02', { meal: m.id }), 'plain') +
        ib('share', t('分享这一顿', 'Share meal'), jump('P01', {kind:'meal', id:m.id})),
      ) +
      '<section class="visit-cover">' + portrait(photoOf(m), 'jhero') +
      '<div class="visit-heading"><span>'+esc([m.date,m.time].filter(Boolean).join('  ·  '))+'</span>' +
      '<h2>' + esc(mealName(m)) + '</h2></div></section>' +
      '<div class="visit-meta">' +
      (m.city ? '<span>'+icon('map')+esc(m.city)+'</span>' : '') +
      (m.companions || m.occasion ? '<span>'+icon('people')+esc([m.companions,m.occasion].filter(Boolean).join(' · '))+'</span>' : '') +
      (m.paid !== '' && m.paid != null
        ? '<div class="visit-paid"><small>'+t('实付','Paid')+'</small> <b>'+esc(amount(m.paid,m.store))+'</b></div>' : '') +
      '</div>' +
      community.mealAction(m) +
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
            (kcal.length
              ? cap(
                  t('约 ', 'Approx. ') + Math.round(kcal.reduce((n,i)=>n+i.kcal*i.qty,0)) + ' kcal' +
                    (kcal.length===m.items.length ? '' :
                      t(' · 仅计入 '+kcal.length+' 道，另 '+(m.items.length-kcal.length)+' 道未知',
                        ' · '+kcal.length+' of '+m.items.length+' dishes included')),
                )
              : '') +
              m.items
                .map((i) =>
                  box(
                    mealItem(i, m.store) +
                    '<div class="meal-feedback">' + quickRating(i, true) + '</div>',
                  ),
                )
                .join(''),
          )) +
      (catalog(m.store)
        ? '<div class="visit-actions">' +
          action(t('查看菜单', 'Menu'), () => go('D01', { store: publicPlace(m.store) })) +
          action(t('再开一桌', 'New table'), () => {
            const id = publicPlace(m.store)
            const a = newTable(id)
            go('D01', { store: id, table: a.id, forTable: a.id })
          }) +
          '</div>' +
          (byTime().some((x) => x.id !== m.id && publicPlace(x.store) === publicPlace(m.store))
            ? block(
                t('同店其他用餐', 'Other visits here'),
                box(
                  entries(
                    byTime().filter(
                      (x) => x.id !== m.id && publicPlace(x.store) === publicPlace(m.store),
                    ),
                  ),
                ),
              )
            : '')
        : '') +
      block(t('门店评价 · 仅自己可见', 'Private place review'), box(quickRating(m, false))) +
      action(
        t('删除这一顿', 'Delete meal'),
        () => {
          if (confirm(t('删除记录并更新星图？', 'Delete this meal and update your map?'))) {
            if (m.table && table(m.table)) table(m.table).journalDismissed = true
            s.meals = s.meals.filter((x) => x.id !== m.id)
            root('S01')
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
      pic(photoOf(latest) || catalog(latest.store)?.img,'recent-photo') +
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
    return (
      title(t('饮食档案','Food profile')) +
      '<div class="taste-cover"><div><h2>' +
      (self ? t('我的口味','My tastes') : esc(o.name || t('同行人档案','Companion profile'))) +
      '</h2><div class="profile-privacy">'+icon('lock')+t('仅自己可见','Only visible to you')+'</div></div>' +
      '<img src="taste.svg" alt=""></div>' +
      draftNotice(p) +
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
            t('常用人均预算', 'Usual budget per person') + ' · ' + (s.currency || 'SGD'),
            o.budget,
            edit(o, 'budget', false),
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
            ['SGD', 'CNY', 'USD', 'EUR', 'JPY'].map((x) => [x, x]),
            s.currency || 'SGD',
            edit(s, 'currency'),
          ),
      ) +
      block(t('隐私', 'Privacy'), box(cap(t(
        '用餐记录、饮食档案和照片保存在这台设备上。分享前可以选择要附带的内容。',
        'Meals, preferences and photos are stored on this device. Choose what to include before sharing.',
      )))) +
      (nativeMaps ? row(t('Google 地图开源许可','Google Maps licenses'), '', () => nativeMaps.postMessage({action:'license'})) : '')
    )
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
      if (m.paid !== '' && m.paid != null) add('paid', t('实付', 'Amount paid'), amount(m.paid, m.store))
      add(
        'notes',
        t('私人评价', 'Private reviews'),
        [m, ...m.items]
          .map((v, n) =>
            !v.note && !v.like ? '' : [n ? name(v) : '', mood().find((x) => x[0] === v.like)?.[1], v.note]
              .filter(Boolean)
              .join(' '),
          )
          .filter(Boolean)
          .join(' · '),
      )
      if (sharePhoto(m.photo)) fields.push(['photo', t('用餐照片', 'Meal photo'), m.photo])
      source = ''
    } else if (p.kind === 'stars') {
      const list = s.meals.filter((m) => !p.ids || p.ids.includes(m.id))
      heading = [p.period, t('我的食旅星图', 'My food map')].filter(Boolean).join(' · ')
      lines = [
        list.length + t(' 顿饭', ' meals'),
        cardinal(list.map((m) => m.city)).length + t(' 座城市', ' cities'),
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
    return { heading, lines: lines.filter(Boolean), img:sharePhoto(img), fields, source }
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
        ? block(
            t('选择附加内容', 'Optional details'),
            box(data.fields.map(([k,l,value]) =>
              '<label class="jtick share-option">'+
              (k==='photo' ? portrait(value,'option-photo') : '') +
              '<span>'+esc(l)+'</span><input aria-label="'+esc(l)+'" type="checkbox" '+
              (p.show[k]?'checked ':'')+'onchange="'+invoke(el=>edit(p.show,k)(el.checked))+'"></label>'
            ).join('')),
          )
        : '') +
      (['meal', 'table'].includes(p.kind)
        ? cap(
            t(
              '不含点菜备注、规格和饮食档案。分享前请核对手填菜名。',
              'Options, order notes and dietary profiles are omitted. Check custom names and selected fields.',
            ),
          )
        : '') +
      foot(action(t('分享', 'Share'), async button => {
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
    H05: inbox,
    P01: sharing,
  }
  for (const [id, draw] of Object.entries(routes))
    pages[id] = (p = {}) => {
      events = []
      for (const k of ['ignored', 'shares', 'hiddenLikes']) s[k] ??= []
      s.people.forEach((v) => (v.id ??= uid()))
      if (id === 'S01' && ['want','plans'].includes(p.shelf))
        return title(t('食旅星图','Food map')) + journalTabs(p.shelf) +
          (p.shelf === 'want' ? wishList() : planShelf())
      return css + '<div class="jr" data-page="' + id + '">' + draw(p) + '</div>'
    }
  return { run, renderPage, retryProfile, retryMeal: () => current().id === 'S02' && saveMeal(current().p), selectVisit, affinity, placeAffinity, beginDraft, forgetDraft }
})()
