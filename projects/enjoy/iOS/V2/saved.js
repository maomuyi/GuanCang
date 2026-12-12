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
        (!f.max || v.avg <= f.max) &&
        (!f.near || v.distance <= 3) &&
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
            ...sampleDishes.filter((d) => d.store === v.id).flatMap((d) => [d.name, d.en]),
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
function openSaved(id) {
  const found = (s.smartViews || []).find((v) => v.id === id)
  current().p.saved = { expanded: true, compact: !!found, id: found?.id, filter: { ...found?.filter } }
  render()
}
function saveRules() {
  const view = savedState(),
    list = (s.smartViews ??= []),
    old = list.find((v) => v.id === view.id)
  const label = prompt(
    t('给这组条件取名，例如「周末附近想吃」', 'Name these filters, e.g. Weekend nearby'),
    old?.name || '',
  )?.trim()
  if (!label) return
  const row = { id: old?.id || uid(), name: label, filter: { ...view.filter } }
  if (old) Object.assign(old, row)
  else list.push(row)
  view.id = row.id
  view.compact = true
  render()
  toast(t('条件已保存，结果会自动更新', 'Saved. Matches update automatically.'))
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
  const summary = [
    f.words,
    f.visit === 'new' ? t('还没去', 'Unvisited') : f.visit ? t('去过', 'Visited') : '',
    f.plan === 'planned' ? t('已安排', 'Planned') : f.plan ? t('还没安排', 'Unplanned') : '',
    f.max ? '≤ ' + money(f.max, 'SGD', true) : '',
    f.near ? '≤ 3 km' : '',
    f.open ? t('营业中', 'Open now') : '',
    f.full ? t('完整菜单', 'Full menu') : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const results = savedMatches(f)
  const heading = `<button class="line saved-filter" aria-expanded="${!!view.expanded}"
    onclick="savedState().expanded=!savedState().expanded;render()">${icon('filter')}
    <span class="grow">${t('筛选想吃的店','Filter saved places')}</span>${icon('next')}</button>`
  const presets = list.length
    ? '<div class="rail">' +
      list
        .map((v) =>
          btn(
            esc(v.name) + ' · ' + savedMatches(v.filter).length,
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
        '</div>'
      : '<form onsubmit="event.preventDefault();setSaved(\'words\',this.elements.term.value.trim())"><input type="search" name="term" oninput="(savedState().filter??={}).words=this.value.trim()" aria-label="' +
        t('筛选关键词', 'Filter keyword') +
        '" placeholder="' +
        t('店名、菜名或菜系', 'Place, dish or cuisine') +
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
        options('plan', [
          ['', t('不限计划', 'Any plan')],
          ['planned', t('已安排', 'Planned')],
          ['free', t('还没安排', 'Unplanned')],
        ]) +
        options('max', [
          ['', t('不限人均', 'Any price')],
          [15, '≤ $15'],
          [30, '≤ $30'],
          [60, '≤ $60'],
        ]) +
        '<div class="chips">' +
        toggle('near', t('3 公里内', 'Within 3 km')) +
        toggle('open', t('营业中', 'Open now')) +
        toggle('full', t('完整菜单', 'Full menu')) +
        '</div>' +
        '<div class="chips">' +
        btn(
          view.id ? t('更新条件', 'Update filters') : t('保存条件', 'Save filters'),
          'saveRules()',
          'primary',
        ) +
        btn(t('重置', 'Reset'), 'openSaved()') +
        (view.id ? btn(t('删除条件', 'Delete filters'), 'removeRules()', 'danger') : '') +
        '</div>') +
    (f.near && locatedCity !== 'sg' ? '<small>' + t('距离从新加坡市中心算起','Distances from central Singapore') + '</small>' : '') +
    '<div class="between"><strong>' +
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
                  averagePrice(v),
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
