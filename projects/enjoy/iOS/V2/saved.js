// A view stores predicates, never a copy of a private list or a snapshot of results.
function savedPlaceIDs() {
  const ids = new Set(s.favStores)
  const addDish = (id) => {
    const d = dish(id)
    if (d) ids.add(d.store)
  }
  s.favDishes.forEach(addDish)
  for (const l of s.lists.filter((l) => !l.left)) {
    l.stores.forEach((id) => ids.add(id))
    l.dishes.forEach(addDish)
  }
  return ids
}
const savedVisit = (id) => s.meals.some((m) => (store(m.store)?.publicId || m.store) === id)
function nextSavedPlan(storeId, dishId = '') {
  const today = localPlanDay()
  return s.plans.filter(plan => plan.store === storeId && (!dishId || plan.wish === dishId) &&
    plan.date?.slice(0,10) >= today && !mealForPlan(plan) &&
    (!plan.table || canManageTable(table(plan.table))))
    .sort((a,b)=>a.date.localeCompare(b.date))[0]
}
const savedPlanned = id => !!nextSavedPlan(id)
function savedMatches(f) {
  const ids = savedPlaceIDs()
  return sampleStores
    .filter(
      (v) =>
        ids.has(v.id) &&
        (!f.open || v.open) &&
        (!f.max || (v.avg!=null && v.avg <= f.max)) &&
        (!f.near || (v.distance!=null && v.distance <= 3)) &&
        (!f.full || v.coverage === 'complete') &&
        (!f.visit || (f.visit === 'new' ? !savedVisit(v.id) : savedVisit(v.id))) &&
        (!f.plan || (f.plan === 'planned' ? savedPlanned(v.id) : !savedPlanned(v.id))) &&
        (!f.words ||
          [
            v.name,
            v.en,
            v.category,
            v.categoryEn,
            ...v.specialties,
            ...menuFor(v.id).flatMap((d) => [d.name, d.en]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(f.words.toLowerCase())),
    )
    .sort((a, b) => a.distance - b.distance)
}
const savedState = () => (current().p.saved ??= {})
function setSaved(key, value) {
  const view = savedState()
  view.filter ??= {}
  view.filter[key] = value
  render()
}
// Keep typed criteria editable in the same controls as hand-picked ones.
function findSaved(text) {
  const view = savedState()
  const filter = {...view.filter}
  const request = parseRequest(text)
  const raw = text.trim()
  const visit = /没去过?|未去过?|没吃过|未吃过|unvisited|never visited/i
  const visited = /去过|吃过|visited/i
  const free = /还?没安排|未安排|unplanned/i
  const planned = /已安排|planned/i
  const full = /完整菜单|full menu/i
  const near = /附近|nearby/i
  if (visit.test(raw)) filter.visit='new'
  else if (visited.test(raw)) filter.visit='visited'
  if (free.test(raw)) filter.plan='free'
  else if (planned.test(raw)) filter.plan='planned'
  if (request.open) filter.open=true
  if (near.test(raw) || request.km === 3) filter.near=true
  if (full.test(raw)) filter.full=true
  if (request.amount && request.per) {
    const local = enjoyRates.budgetValue(request)
    if (local == null) return toast(enjoyRates.budgetWarning(request))
    filter.max=+local.toFixed(2)
  }
  const understood = request.open || request.km===3 || (request.amount && request.per) ||
    [visit,visited,free,planned,full,near].some(re=>re.test(raw))
  if (understood && ((request.km && request.km!==3) || (request.amount && !request.per) ||
      request.restriction || request.mild || request.explicitCount || request.local || request.scene))
    return toast(t('可按人均或 3 公里内筛选，其他要求请到门店核对。','Use a per-person price or 3 km. Check other requests at the venue.'))
  filter.words = understood ? request.words.replace(/还?没去过?|未去过?|没吃过|未吃过|去过|吃过|还?没安排|未安排|已安排|完整菜单|never visited|unvisited|visited|unplanned|planned|full menu|[，,]|店铺|门店/gi,' ').trim() : raw
  view.filter = filter
  view.compact = !!understood
  render(0)
}
function openSaved(id) {
  const found = (s.smartViews || []).find((v) => v.id === id)
  current().p.saved = { expanded: true, compact: !!found, id: found?.id, filter: { ...found?.filter } }
  render()
}
function saveRules() {
  const view = savedState(),
    list = (s.smartViews ??= []),
    old = list.find((v) => v.id === view.id)
  experience.edit({title:t('筛选名称','Name these filters'),initial:old?.name || '',submit:label=>{
    const row={id:old?.id || uid(),name:label,filter:{...view.filter}}
    if (old) Object.assign(old,row)
    else list.push(row)
    view.id=row.id
    view.compact=true
    render()
    toast(t('筛选已保存','Filters saved'))
  }})
}
function removeRules() {
  const view = savedState()
  if (
    !confirm(
      t('只删除这组筛选条件，保留收藏和计划。', 'Delete these filters? Saved places and plans stay.'),
    )
  )
    return
  s.smartViews = s.smartViews.filter((v) => v.id !== view.id)
  openSaved()
}
function savedViews() {
  const view = savedState(),
    f = view.filter || {},
    list = s.smartViews || []
  const toggle = (k, label) =>
    btn(label, 'setSaved(' + arg(k) + ',' + !f[k] + ')', 'chip ' + (f[k] ? 'on' : ''))
  const options = (k, values) => controls(values, f[k] || '', "(v)=>setSaved('" + k + "',v)")
  const extra = [
    f.plan === 'planned' ? t('已安排', 'Planned') : f.plan ? t('还没安排', 'Unplanned') : '',
    f.near ? '≤ 3 km' : '',
    f.open ? t('营业中', 'Open now') : '',
    f.full ? t('完整菜单', 'Full menu') : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const summary = [
    f.words,
    f.visit === 'new' ? t('还没去', 'Unvisited') : f.visit ? t('去过', 'Visited') : '',
    f.max ? '≤ ' + money(f.max, 'SGD', true) : '',
    extra,
  ].filter(Boolean).join(' · ')
  const results = savedMatches(f)
  const heading = `<button class="line saved-filter" aria-expanded="${!!view.expanded}"
    onclick="savedState().expanded=!savedState().expanded;render()">${icon('filter')}
    <span class="grow">${t('筛选想吃的店','Filter saved places')}</span>${icon('next')}</button>`
  const presets = list.length
    ? '<div class="rail">' +
      list
        .map((v) =>
          btn(
            esc(v.name) + ' · <span data-figure-key="saved-preset-'+esc(v.id)+'" data-figure-mode="count">'+
              savedMatches(v.filter).length+'</span>',
            'openSaved(' + arg(v.id) + ')',
            'chip ' + (view.id === v.id ? 'on' : ''),
          ),
        )
        .join('') +
      '</div>'
    : ''
  if (!view.expanded) return heading + presets
  return (
    heading +
    presets +
    '<section class="savedRules">' +
    (view.compact
      ? '<div class="between"><small>' +
        esc(summary || t('所有已保存门店', 'All saved places')) +
        '</small>' +
        btn(t('编辑条件', 'Edit filters'), 'savedState().compact=false;render()', 'plain') +
        btn(t('重置', 'Reset'), 'openSaved()', 'plain') +
        '</div>'
      : '<form onsubmit="event.preventDefault();findSaved(this.elements.term.value)"><input type="search" name="term" aria-label="' +
        t('筛选关键词', 'Filter keyword') +
        '" placeholder="' +
        t('没去过，人均 30 以内', 'Unvisited, under $30 each') +
        '" value="' +
        esc(f.words) +
        '">' +
        btn(t('查找', 'Find'), '') +
        '</form>' +
        options('visit', [
          ['', t('全部', 'All')],
          ['new', t('还没去', 'Unvisited')],
          ['visited', t('去过', 'Visited')],
        ]) +
        options('max', [
          ['', t('不限人均', 'Any price')],
          [15, '≤ $15'],
          [30, '≤ $30'],
          [60, '≤ $60'],
          ...(f.max && ![15,30,60].includes(f.max) ? [[f.max,'≤ '+money(f.max,'SGD',true)]] : []),
        ]) +
        '<div class="saved-tools"><details' + (view.more ? ' open' : '') +
        ' ontoggle="if(this.isConnected) savedState().more=this.open"><summary>' +
        t('更多条件', 'More filters') + (extra ? '<small>' + esc(extra) + '</small>' : '') + '</summary>' +
        options('plan', [
          ['', t('不限计划', 'Any plan')],
          ['planned', t('已安排', 'Planned')],
          ['free', t('还没安排', 'Unplanned')],
        ]) +
        '<div class="chips">' +
        toggle('near', t('3 公里内', 'Within 3 km')) +
        toggle('open', t('营业中', 'Open now')) +
        toggle('full', t('完整菜单', 'Full menu')) +
        '</div></details>' +
        btn(
          view.id ? t('更新条件', 'Update filters') : t('保存条件', 'Save filters'),
          'saveRules()',
          'plain',
        ) +
        btn(t('重置', 'Reset'), 'openSaved()', 'plain') +
        (view.id ? btn(t('删除条件', 'Delete filters'), 'removeRules()', 'plain danger') : '') +
        '</div>') +
    (f.near && locatedCity !== 'sg' ? '<small>' + t('距离从新加坡市中心算起','Distances from central Singapore') + '</small>' : '') +
    '<div class="between"><strong data-result-count data-figure-mode="count" data-figure-key="saved-results" data-figure-enter>' +
    results.length +
    t(' 家店', ' places') +
    '</strong>' +
    (results.length ? btn(
      view.map ? t('看列表', 'List') : t('看地图', 'Map'),
      'savedState().map=!savedState().map;render()',
      'plain',
    ) : '') +
    '</div>' +
    (view.map && results.length ? mapPanel(results, 'openPinned') : '') +
    (results.length
      ? results
          .map(
            (v) =>
              savedItem(v,
                [
                  venueDistance(v),
                  savedVisit(v.id) ? t('去过', 'Visited') : t('还没去', 'Unvisited'),
                  savedPlanned(v.id) ? t('已安排', 'Planned') : '',
                ]
                  .filter(Boolean)
                  .join(' · '),
              ),
          )
          .join('')
      : empty(
          t(
            '暂时没有匹配的收藏。调整条件，或先保存条件等以后使用。',
            'No matches yet. Adjust or save these filters for later.',
          ),
        )) +
    '</section>'
  )
}
