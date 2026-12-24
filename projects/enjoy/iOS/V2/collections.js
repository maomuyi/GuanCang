function startAtVenue(a, destination, request) {
  // Reuse a blank visit only. A real selection, plan or shared table is never repurposed.
  const created = activeTables().find(x => x.store === a.id && blankVisit(x)) || newTable(a.id)
  s.active = created.id
  if (request) applyMealRequest(created, request)
  if (destination === 'D01') go('D01', { store: a.id, forTable: created.id })
  else go(destination, { table: created.id })
}
function pickVenue(destination = 'D01', request) {
  if (picker.open) picker.close()
  venuePicker.open({local:true,extras:[['@scan',t('没有找到，直接拍菜单','Not listed? Scan menu')]],
    accept:id=>id==='@scan' ? go('X03',{inviteAfterScan:destination==='C01'}) : startAtVenue(store(id),destination,request)})
}
function choosePlanVenue() {
  const draft=planDraft(current().p)
  venuePicker.open({local:true,value:draft.store,extras:[['',t('稍后决定','Decide later')]],
    accept:id=>{
      if(id===draft.store)return
      const before={store:draft.store,table:draft.table,wish:draft.wish,reception:draft.reception}
      setPlan('store',id)
      if(!before.table && !before.wish && !before.reception)return
      toast(t('已更换门店','Venue changed'),()=>{
        if(current().p.draft!==draft || draft.store!==id || draft.table || draft.wish)return
        Object.assign(draft,before)
        render()
      })
    }})
}
function planWish(a) {
  const wish=dish(a.wish)
  if (!a.store || (!wish && !menuFor(a.store).length)) return ''
  const added=wish && table(a.table)?.items?.some(i=>i.dish===wish.id)
  const summary=wish ? '<b>'+esc(name(wish))+'</b><small>'+
    esc([added && t('已选到这一桌','On this table'),sgGuide.portion(wish).spec,displayPrice(wish)].filter(Boolean).join(' · '))+'</small>'+
    enjoyRates.hint(wish.price,wish.currency || store(wish.store)?.currency,{unit:priceUnit(wish)}) :
    t('想吃的菜','Dish to try')
  const choice=wish ? pic(menuPhoto(wish)?.src) || icon('food') : icon('plus')
  return '<div class="plan-wish'+(wish?' wish-row':'')+'">'+btn(choice+'<span class="grow">'+summary+'</span>'+icon('next'),
    wish ? jump('D03',{store:a.store,dish:a.wish,forTable:a.table}) : 'selectPlanDish()','line')+
    (wish ? ib('edit',t('换一道想吃的菜','Change planned dish'),'selectPlanDish()')+
      ib('close',t('移除想吃的菜','Remove planned dish'),"setPlan('wish','')"):'')+'</div>'
}
function selectPlanDish() {
  const a=planDraft(current().p)
  venuePicker.menu({store:a.store,chosen:[a.wish],accept:([d])=>setPlan('wish',d.id)})
}
function newList(initial) {
  experience.edit({title:t('清单名称','List name'),submit:label=>createList(label,initial)})
}
function createList(label,initial) {
  const l = {
    id: uid(),
    name: label,
    stores: [],
    dishes: [],
    members: [],
    log: [],
    owner: true,
    shared: false,
    notes: {},
  }
  s.lists.push(l)
  if (initial) return addAndStay(l, initial.type, initial.id)
  go('L02', { list: l.id })
}
function addAndStay(l, type, id) {
  if (l.closed || l.left) return
  if (l[type].includes(id)) return toast(t('已在「' + l.name + '」中', 'Already in ' + l.name))
  const item = type === 'stores' ? store(id) : dish(id)
  l[type].push(id)
  listEvent(l, t('添加', 'Added') + ' · ' + name(item))
  render()
  toast(t('已加入「' + l.name + '」', 'Added to ' + l.name), () => {
    const index = l[type].indexOf(id)
    if (index < 0 || l.left || l.closed) return
    l[type].splice(index, 1)
    listEvent(l, t('撤销添加', 'Undid addition') + ' · ' + name(item))
    render()
  })
}
function saveToList(kind, id) {
  const type = kind === 'store' ? 'stores' : 'dishes'
  const item = type === 'stores' ? store(id) : dish(id)
  if (!item || store(item.store || id)?.private) return
  if (!s.lists.some(l => !l.left && !l.closed)) return newList({ type, id })
  choose(t('加入美食清单', 'Save to a food list'), [
    ...s.lists
      .filter((l) => !l.left && !l.closed)
      .map((l) => [
        (l[type].includes(id) ? '✓ ' : '') + l.name,
        () => addAndStay(l, type, id),
      ]),
    [t('新建美食清单', 'Create a food list'), () => newList({ type, id })],
  ])
}
function listEvent(l, text) {
  l.log.unshift(new Date().toTimeString().slice(0, 5) + ' · ' + (l.actor || t('我', 'Me')) + ' · ' + text)
}
function journalShelf(shelf) {
  const p = current().p
  const previous = p.shelf || 'eaten'
  const page = current()
  p.shelfOffsets ??= {}
  p.shelfOffsets[previous] = { stop:page.sheetStop, scroll:page.sheetScroll, y:scrollY }
  const saved = previous === shelf ? {} : p.shelfOffsets[shelf] || {}
  page.sheetStop = saved.stop
  page.sheetScroll = saved.scroll
  p.shelf = shelf
  render(saved.y || 0)
}
function journalTabs(shelf = 'eaten') {
  return '<div class="seg list-tabs">' + [
    ['eaten',t('吃过','Visited')], ['want',t('想吃','Saved')], ['plans',t('计划','Plans')],
  ].map(([key,label]) =>
    `<button aria-pressed="${key===shelf}" class="${key===shelf?'on':''}" onclick="journalShelf('${key}')">${label}</button>`
  ).join('') + btn(t('成就','Badges'),'awards.open()','award-tab') + '</div>'
}
function planShelf() {
  const tables=s.tables.some(a=>!a.left) || s.templates.length
  const currentTable=recentTables()[0]
  return (tables ? '<div class="table-access">'+
    line(t('我的餐桌','My tables'),jump('L01'),'food')+
    (currentTable ? btn(t('继续点菜','Resume order'),jump('T01',{table:currentTable.id}),'chip') : '')+'</div>' : '')+itinerary()
}
function homeMeals() {
  const recent = recentTables()
  const now = localPlanDay()
  const next = s.plans.filter(plan => plan.date && plan.date.slice(0,10) >= now &&
    !mealForPlan(plan) && !(plan.table && table(plan.table)?.status === 'ended'))
    .sort((a,b) => a.date.localeCompare(b.date))[0]
  const featured=next&&guides.get(next.store)
  const attached=next?.table&&next.table===recent[0]?.id
  const visible=experience.visibleTable()
  const banner = next && (!attached || featured&&recent[0]!==visible) &&
    Date.parse(next.date.slice(0,10)) - Date.parse(now) <= 7*86400000
    ? featured?salon.upcoming(next,featured):line(t('近期计划','Upcoming') + ' · ' + (name(store(next.store)) || t('门店待定','Venue undecided')),
      jump('L03',{plan:next.id}),'calendar',next.date.replace('T',' ')) : ''
  const showResume=recent.length && (hasDiningDraft(recent[0])||recent[0]!==visible && !(attached&&featured&&banner))
  return (showResume ? resume(recent[0]) : '') +
    (recent.length>1 ? line(t('我的餐桌','My tables'),jump('L01'),'rows') : '')+banner
}
// Plans use Singapore wall time, including when the phone is in another time zone.
function localPlanDay() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Singapore',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const value = (type) => parts.find((part) => part.type === type).value
  return ['year', 'month', 'day'].map(value).join('-')
}
function planFromSaved(storeId, dishId = '') {
  return jump('L03', { store: storeId, wish: dishId })
}
function savedPlanButton(storeId, dishId = '', symbol = '') {
  const existing = nextSavedPlan(storeId, dishId)
  const image = symbol ? icon(symbol) : ''
  if (existing) return btn(image + t('查看计划','View plan'),jump('L03',{plan:existing.id}),'chip scheduled')
  return btn(image + t('安排用餐', 'Plan a visit'), planFromSaved(storeId, dishId), 'chip')
}
function mealForPlan(plan) {
  return s.meals.find((m) => m.planId === plan.id || (plan.table && m.table === plan.table))
}
function recordPlan(id) {
  const plan = s.plans.find((x) => x.id === id)
  if (!plan) return
  const existing = mealForPlan(plan)
  if (existing) return go('S03', { meal: existing.id })
  const linked = plan.table && table(plan.table)
  if (linked && !linked.left) return go('S02', { table:linked.id, candidate: {
    planId:id, time:linked.startedLocal?.slice(11,16) || plan.date.slice(11,16),
  } })
  const companions = [
    plan.people,
    ...s.people.filter((o) => plan.party?.includes(o.id)).map((o) => o.name),
  ]
    .filter(Boolean)
    .join('、')
  const wish = dish(plan.wish)
  go('S02', { store:plan.store, candidate: {
    planId:id, date:plan.date.slice(0,10), time:plan.date.slice(11,16), companions, count:plan.count || '',
    items:wish && wish.store === plan.store ? [{...menuItem(wish),skip:true}] : [],
  } })
}
function startPlannedTable(id) {
  const plan = s.plans.find((x) => x.id === id)
  if (!plan) return
  go('L03', { plan: id })
  if (plan.store && !plan.table && !current().p.resumed) savePlan(true)
}
function itineraryRow(plan, today, promoted=false) {
  const linked = plan.table && table(plan.table),
    actual = mealForPlan(plan),
    usable = linked && !linked.left
  const day = plan.date.slice(0, 10)
  const guestNames = [
    plan.people,
    ...s.people.filter((o) => plan.party?.includes(o.id)).map((o) => o.name),
  ].filter(Boolean)
  const wish = dish(plan.wish)
  const status = actual
    ? t('已记录', 'Recorded')
    : usable && linked.status === 'dining'
      ? t('用餐中', 'Dining')
      : day < today || (usable && linked.status === 'ended')
        ? t('未记录', 'Not recorded')
        : t('计划中', 'Planned')
  const action = actual
    ? btn(t('看用餐记录', 'View meal'), jump('S03', { meal: actual.id }), 'chip')
    : usable && linked.status !== 'ended'
      ? btn(t('打开这一桌', 'Open table'), jump('T01', { table: linked.id }), 'chip')
      : day <= today
        ? btn(t('补记这一顿', 'Record meal'), 'recordPlan(' + arg(plan.id) + ')', 'chip')
        : btn(
            plan.store ? t('提前选菜', 'Choose dishes') : t('选门店', 'Choose place'),
            'startPlannedTable(' + arg(plan.id) + ')',
            'chip',
          )
  const guests = '<span class="plan-party-size">'+esc(plan.count)+'</span>'+t(' 人',' guests')
  const details = [guests, ...guestNames.map(esc)].join(' · ')
  const eaten = actual
    ? [actual.date, name(store(actual.store)) || actual.place, actual.items.map(name).join('、')]
        .filter(Boolean)
        .join(' · ')
    : ''
  const venue = store(plan.store)
  const image=venuePhoto(venue,wish)
  const photo = image?.src
  const featured = promoted && photo && !actual && !showingPlanMap()
  const heading = '<span class="grow"><b>'+esc(name(venue) || t('门店待定','Choose a venue'))+'</b>'+
    '<small>'+details+'</small></span>'
  const clock='<time>'+esc(plan.date.slice(11,16))+'</time>'
  const row='<article data-plan-id="'+esc(plan.id)+'" class="visit-plan'+(featured?' next-plan':'')+'">'
  return (
    row+(featured ? cinema.art(image)+cinema.credit(image)+
      btn('<span class="plan-summary">'+clock+'<b>'+esc(name(venue))+'</b><small>'+
        [details, wish && esc(name(wish)),usable && linked.status==='dining' && esc(status)].filter(Boolean).join(' · ')+'</small></span>'+
        icon('next'),jump('L03',{plan:plan.id}),'plan-venue') :
      '<div class="between">'+clock+'<small>'+status+'</small></div>'+
        btn(pic(photo) + heading + icon('next'), jump('L03', { plan: plan.id }), 'plan-venue') ) +
    (actual
      ? '<p style="margin-top:10px">' + t('实际用餐 · ', 'Actual meal · ') + esc(eaten) + '</p>'
      : wish && !featured
        ? '<p style="margin-top:10px">' + t('想吃 · ', 'Wish · ') + esc(name(wish)) + '</p>'
        : '') +
    '<div class="chips">' + action +
    (!actual && !usable && day === today && plan.store
      ? btn(t('开始选菜', 'Choose dishes'), 'startPlannedTable(' + arg(plan.id) + ')', 'chip')
      : '') +
    (!actual && usable && day <= today && linked.status !== 'ended'
      ? btn(t('记录用餐', 'Record meal'), 'recordPlan(' + arg(plan.id) + ')', 'chip')
      : '') +
    (actual ? btn(t('再约一次', 'Plan again'), planFromSaved(plan.store, plan.wish), 'chip') : '') +
    '</div></article>'
  )
}
function showingPlanMap() {
  return current().p.showMap ?? current().p.view==='map'
}
function itinerary() {
  const today = localPlanDay()
  const drafts = (s.formDrafts || []).filter(x => x.id.startsWith('plan:'))
  if (!drafts.length && !s.plans.length)
    return '<section class="first-meal">' + cinema.artworkStack('plans') + '<h2>' +
      t('还没有用餐计划', 'No upcoming meals') + '</h2>' +
      btn(t('新建用餐计划','Plan a meal'), jump('L03'), 'primary') + '</section>'
  const groups = new Map()
  for (const plan of [...s.plans].sort((a, b) => a.date.localeCompare(b.date))) {
    const day = plan.date.slice(0, 10)
    if (!groups.has(day)) groups.set(day, [])
    groups.get(day).push(plan)
  }
  const past = [...groups.keys()].filter((day) => day < today).reverse(),
    future = [...groups.keys()].filter((day) => day >= today)
  const showDays = (days) =>
    days
      .map((day) => {
        const label = new Intl.DateTimeFormat(t('zh-CN', 'en-GB'), {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          ...(day.slice(0,4) !== today.slice(0,4) ? { year:'numeric' } : {}),
          timeZone: 'UTC',
        }).format(new Date(day + 'T00:00:00Z'))
        return (
          '<h2 style="font-size:1.05rem;margin:20px 0 8px">' +
          (day === today ? t('今天 · ', 'Today · ') : '') +
          esc(label) +
          '</h2>' +
          groups
            .get(day)
            .map((plan,i) => itineraryRow(plan, today,day===future[0] && i===0))
            .join('')
        )
      })
      .join('')
  return (
    drafts.map(({id, value}) => {
      const [plan, storeId, wish] = JSON.parse(id.slice(5))
      if (plan && !s.plans.some(x => x.id === plan)) return ''
      return line(t('继续填写计划', 'Resume plan'), jump('L03', { plan, store: storeId, wish }), 'edit',
        [name(store(value.store)), value.date?.replace('T', ' '), value.count + t(' 人',' guests')].filter(Boolean).join(' · '))
    }).join('') +
    (drafts.some(d => d.id === 'plan:["","",""]') ? '' : line(t('新建用餐计划', 'Plan a meal'), jump('L03'), 'plus')) +
    (groups.size ? '<small class="plan-clock">'+
      t('新加坡时间 · 计划不代表已订座或已用餐','Singapore time · Not a reservation or visit')+'</small>' : '') +
    (future.length ? showDays(future) : drafts.length ? '' : empty(t('暂无用餐计划', 'No upcoming meals'))) +
    (past.length
      ? '<details ' +
        (current().p.showPast || !future.length ? 'open' : '') +
        ' ontoggle="if(current().id===\'S01\')current().p.showPast=this.open"><summary data-figure-mode="count" data-figure-enter data-figure-key="past-plans" style="padding:14px 0;font-weight:650">' +
        t('过去的计划', 'Past plans') +
        ' · ' +
        past.reduce((n, d) => n + groups.get(d).length, 0) +
        '</summary>' +
        showDays(past) +
        '</details>'
      : '')
  )
}

function savedItem(item, subtitle, dishId = '', plan = true, note = '', forTable) {
  const venueId = dishId ? item.store : item.id
  const open = dishId ? jump('D03',{ store:venueId, dish:dishId, forTable }) : jump('D01',{ store:venueId })
  const photo = menuPhoto(item)
  const image = photo?.src
  if (photo?.label && (dishId || photo.kind==='ai')) subtitle = [subtitle,photo.label].filter(Boolean).join(' · ')
  const price = dishId ? esc(displayPrice(item)) + enjoyRates.hint(item.price,item.currency || store(venueId)?.currency,{unit:priceUnit(item)})
    : item.avg ? esc(averagePrice(item)) + enjoyRates.hint(item.avg,item.currency,{unit:item.guide?'':t('/人',' pp')}) :
      item.plateFrom || item.menuQuote ? esc(averagePrice(item)) : ''
  const content = (image ? pic(image) : icon(dishId ? 'food' : 'heart')) +
    '<span class="grow"><b>' + esc(name(item)) + '</b>' + (subtitle ? '<small>' + esc(subtitle) + '</small>' : '') +
    (price ? '<span class="saved-cost">' + price + '</span>' : '') +
    (note ? '<small class="saved-note">'+esc(note)+'</small>' : '') + '</span>'
  return '<div class="wish-row">' + btn(content,open,'line') +
    (plan ? savedPlanButton(venueId,dishId) : '') + '</div>'
}
// Keep each total tied to its list even when the first or last dish turns
// the plain summary into two jump links, or back again.
function listCounts(list, detail=false) {
  const links = detail && list.stores.length && list.dishes.length
  const metric = (key, unit, anchor) => {
    const number = '<span data-figure-mode="count" data-figure-key="list-'+esc(list.id)+'-'+key+'"'+
      (detail?' data-figure-enter':'')+'>'+list[key].length+'</span>'+unit
    return links ? btn(number,'experience.jumpTo("'+anchor+'")','plain') : number
  }
  return metric('stores',t(' 家店',' places'),'saved-places')+' · '+
    metric('dishes',t(' 道菜',' dishes'),'saved-dishes')
}
function wishList() {
  if (
    !s.favStores.length &&
    !s.favDishes.length &&
    !s.lists.some((l) => !l.left) &&
    !s.smartViews?.length
  )
    return (
      '<section class="first-meal">' +
      cinema.artworkStack('saved') +
      '<h2>' +
      t('收藏想吃的店和菜', 'Save places and dishes') +
      '</h2>' +
      btn(t('去找餐厅', 'Explore restaurants'), "go('H04')", 'primary') +
      btn(t('新建美食清单', 'Create a food list'), 'newList()', 'plain') +
      '</section>'
    )
  if (savedState().expanded && (savedPlaceIDs().size || s.smartViews?.length))
    return savedViews()
  return (
    (savedPlaceIDs().size || s.smartViews?.length ? window.savedViews?.() || '' : '') +

    (s.favStores.length ? '<h2>' + t('收藏的门店', 'Saved places') + '</h2>' : '') +
    cinema.shelf('stores',t('收藏的门店','Saved places'),[...s.favStores].reverse()
      .map(store)
      .filter(Boolean)
      .map(a => savedItem(a, a.address))
      .join('')) +
    (s.favDishes.length ? '<h2>' + t('收藏的菜品', 'Saved dishes') + '</h2>' : '') +
    cinema.shelf('dishes',t('收藏的菜品','Saved dishes'),[...s.favDishes].reverse()
      .map(dish)
      .filter(Boolean)
      .map(d => savedItem(d, name(store(d.store)), d.id))
      .join('')) +
    s.lists.filter(l=>!l.left).map(l=>{
      const art=l.dishes.map(dish).map(menuPhoto).find(Boolean) || l.stores.map(store).map(menuPhoto).find(Boolean)
      return btn((art ? pic(art.src) : icon('list'))+
        '<span class="grow"><b>'+esc(l.name)+'</b><small>'+listCounts(l)+'</small></span>'+icon('next'),
        jump('L02',{list:l.id}),'line saved-list')
    }).join('')+
    line(t('新建美食清单', 'Create a food list'), 'newList()', 'plus') +
    line(t('去找餐厅', 'Explore restaurants'), "go('H04')", 'search')
  )
}
pages.L01 = () => {
    const heading = title(t('我的餐桌','My tables'))
    if (!s.tables.some(a => !a.left) && !s.templates.length)
      return heading + '<section class="first-meal">' + cinema.artworkStack('tables') +
        '<h2>' + t('还没有点菜清单','No tables yet') + '</h2>' +
        btn(t('新开一桌','New table'), 'pickVenue()', 'primary') + '</section>'
    const open=s.tables.filter(a=>!a.left && a.status!=='ended')
    const finished=s.tables.filter(a=>!a.left && a.status==='ended')
    const lead=recentTables().find(a=>a.items.some(itemImage)) || open.find(a=>a.items.some(itemImage))
    const link=a=>btn(tablePreview(a),jump('T01',{table:a.id}),'table-preview')
    const art=lead && cinema.mealArt(lead)
    return heading +
      (art ? btn(cinema.art(art)+cinema.credit(art)+tablePreview(lead),jump('T01',{table:lead.id}),'table-preview table-feature') : '')+
      '<div class="table-actions">'+line(t('新开一桌', 'New table'), 'pickVenue()', 'plus') +
      (s.templates.length ? line(t('保存的搭配方案', 'Saved sets'), jump('T06'), 'list') : '') +
      '</div>'+open.filter(a=>a!==lead || !art).map(link).join('')+
      (finished.length ? '<div class="past-tables"><h2>'+t('已结束','Finished')+'</h2>'+finished.map(link).join('')+'</div>' : '')
}
const listNow = () => s.lists.find((l) => l.id === current().p.list)
function editList(type, id, action) {
  const l = listNow()
  if (!l || l.closed || l.left) return
  const arr = l[type],
    i = arr.indexOf(id),
    key = type + id
  if (action === 'note') {
    return experience.edit({title:t('备注','Note'),initial:l.notes[key] || '',allowEmpty:true,multiline:true,limit:800,
      submit:value=>{
        if (l.closed || l.left || !arr.includes(id)) return
        if (value) l.notes[key]=value
        else delete l.notes[key]
        listEvent(l,t('修改备注','Edited note')+' · '+name(type==='stores'?store(id):dish(id)))
        render()
      }})
  }
  if (action === 'remove' && i >= 0) {
    const note = l.notes[key]
    arr.splice(i, 1)
    delete l.notes[key]
    toast(t('已移除', 'Removed') + ' · ' + name(type === 'stores' ? store(id) : dish(id)), () => {
      if (l.left || l.closed || arr.includes(id)) return
      arr.splice(i, 0, id)
      if (note != null) l.notes[key] = note
      listEvent(l, t('撤销移除', 'Undid removal') + ' · ' + name(type === 'stores' ? store(id) : dish(id)))
      render()
    })
  }
  if (action === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]
  if (action === 'down' && i>=0 && i<arr.length-1) [arr[i],arr[i+1]] = [arr[i+1],arr[i]]
  listEvent(
    l,
    {
      down: t('调整排序', 'Reordered'),
      remove: t('移除', 'Removed'),
      note: t('修改备注', 'Edited note'),
      up: t('调整排序', 'Reordered'),
    }[action] +
      ' · ' +
      name(type === 'stores' ? store(id) : dish(id)),
  )
  render()
}
function listOptions(type, id) {
  const list = listNow()
  if (!list || list.closed || list.left) return
  const item = type === 'stores' ? store(id) : dish(id)
  choose(name(item), [
    [t('备注', 'Note'), () => editList(type, id, 'note')],
    ...(list[type].indexOf(id) > 0 ? [[t('上移', 'Move up'), () => editList(type, id, 'up')]] : []),
    ...(list[type].indexOf(id)<list[type].length-1 ? [[t('下移','Move down'),()=>editList(type,id,'down')]] : []),
    [t('从清单移除', 'Remove from list'), () => editList(type, id, 'remove')],
  ])
}
function addToList(type) {
  const list = listNow()
  if (!list || list.left || list.closed) return
  const byDish = type === 'dishes'
  const saved = new Set(list[type])
  const places = stores().filter(v=>!v.private && (!s.offline || locallyAvailable(v.id)))
  function* options(terms=[]) {
    for (const v of places) {
      const venueText=[v.name,v.en,v.address].join(' ').toLowerCase()
      for (const row of byDish ? sgGuide.rows(v.id) : [v]) {
        if (terms.length) {
          const haystack=byDish ? venueText+' '+(row.name+' '+row.en).toLowerCase() : venueText
          if (!terms.every(term=>haystack.includes(term))) continue
        }
        const item=byDish ? sgGuide.atVenue(v.id,row) : row
        if (!saved.has(item.id)) yield item
      }
    }
  }
  if (options().next().done) return toast(t('已全部添加','All added'))
  const selected = new Set()
  let batch = false
  const hint = byDish ? t('搜菜名或门店','Find a dish or place') : t('搜店名或分店','Find a branch')
  picker.innerHTML = `<section class="list-picker">
    <div class="between"><h2>${byDish?t('添加菜品','Add dishes'):t('添加门店','Add places')}</h2>
      <button class="batch plain" aria-pressed="false">${t('多选','Select')}</button>
      ${ib('close',t('关闭','Close'),'picker.close()')}</div>
    <input type="search" class="list-search" placeholder="${hint}" aria-label="${hint}">
    <div class="pick-options"></div><button class="primary" hidden></button></section>`
  const search = picker.querySelector('input'), pane=picker.querySelector('.pick-options')
  const mode = picker.querySelector('.batch'), apply = picker.querySelector('.primary')
  const update = () => {
    mode.setAttribute('aria-pressed',String(batch))
    mode.textContent = batch ? t('取消多选','Cancel') : t('多选','Select')
    apply.hidden = !batch
    apply.disabled = !selected.size
    figures.write(apply,t('加入清单','Add to list')+' · '+selected.size,'pop')
    for (const el of pane.querySelectorAll('[data-id]')) {
      el.querySelector('path').setAttribute('d',batch ? glyph.check : glyph.plus)
      if (batch) el.setAttribute('aria-pressed',String(selected.has(el.dataset.id)))
      else el.removeAttribute('aria-pressed')
    }
  }
  mode.onclick = () => { batch = !batch; selected.clear(); update() }
  const commit = () => {
    if (list !== listNow() || list.left || list.closed) return picker.close()
    const added = [...selected].filter(id=>!list[type].includes(id))
    if (!added.length) return
    list[type].push(...added)
    const labels = added.map(id=>name(byDish ? dish(id) : store(id))).join('、')
    listEvent(list,t('添加','Added')+' · '+labels)
    picker.close()
    render()
    toast(t('已加入 '+added.length+' 项','Added '+added.length),()=>{
      if (list.left || list.closed) return
      list[type] = list[type].filter(id=>!added.includes(id))
      for (const id of added) delete list.notes[type+id]
      listEvent(list,t('撤销添加','Undid addition')+' · '+labels)
      render()
    })
  }
  apply.onclick = commit
  // Filter the catalogue in memory and only create rows for the visible batch.
  // The selection lives outside the filtered list and survives another search.
  function draw() {
    const terms=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
    lazyList.fill(pane,options(terms),item=>{
      const place=byDish ? store(item.store) : item
      const image=byDish ? menuPhoto(item)?.src : item.img
      const subtitle=byDish ? name(place)+' · '+displayPrice(item) : place.address
      const state=batch?' aria-pressed="'+selected.has(item.id)+'"':''
      return '<button class="line" data-id="'+esc(item.id)+'"'+state+'>'+pic(image)+'<span class="grow"><b>'+esc(name(item))+
        '</b><small>'+esc(subtitle)+'</small>'+
        (byDish ? enjoyRates.hint(item.price,place.currency,{unit:priceUnit(item)}) : '')+
        '</span>'+icon(batch?'check':'plus')+'</button>'
    },{step:30,empty:'<p>'+t('没有匹配项，试试其他关键词。','No matches. Try another name.')+'</p>'})
    update()
  }
  pane.onclick=e=>{
    const button=e.target.closest('button')
    if (!button) return
    const id=button.dataset.id
    if (selected.has(id)) selected.delete(id)
    else selected.add(id)
    if (batch) update()
    else commit()
  }
  search.oninput=draw
  draw()
  picker.showModal()
}
// Rank only places in this list. No global search filters or unrelated branches.
function shortlist(list, places) {
  const p = current().p
  const mode = p.pickMode
  const modes = [['new',t('还没去过','Unvisited')],['cost',t('人均较低','Lower price')],['again',t('想再去','Revisit')]]
  const candidates = places.filter(v=>!v.private && (!s.offline || locallyAvailable(v.id))).map(v=>{
    const wishes = list.dishes.map(dish).filter(d=>d?.store===v.id)
    const visited = savedVisit(v.id)
    const score = journal.placeAffinity(v)
    const planned = nextSavedPlan(v.id)
    return {v,wishes,visited,score,planned}
  }).filter(({v,visited,score})=>mode==='new' ? !visited : mode==='again' ?
    visited && score>0 : mode==='cost' ? v.currency==='SGD' && v.avg>0 : true)
    .sort((a,b)=>mode==='cost' ? a.v.avg-b.v.avg :
      Number(!!a.planned)-Number(!!b.planned) || b.score-a.score || b.wishes.length-a.wishes.length)
  const choice = candidates.length && candidates[(p.pickIndex || 0) % candidates.length]
  return '<section class="list-picks"><div class="chips">'+modes.map(([key,label])=>
    '<button class="chip" aria-pressed="'+(mode===key)+'" onclick="current().p.pickIndex=0;current().p.pickMode=\''+key+'\';render()">'+label+'</button>').join('')+'</div>'+
    (!choice ? '<p class="muted">'+t('清单里没有符合条件的门店。','No matching places in this list.')+'</p>' :
      savedItem(choice.v,[
        choice.score>0 && (choice.score===1?t('多次光顾','Repeat visit'):t('曾经喜欢','Previously liked')),
        choice.wishes.map(name).join('、'),choice.planned && t('已安排 ','Planned ')+choice.planned.date.replace('T',' ')].filter(Boolean).join(' · '),'',false)+
      '<div class="between">'+savedPlanButton(choice.v.id,choice.planned ? '' : choice.wishes[0]?.id)+
      (candidates.length>1 ? btn(t('换一家','Another place'),'current().p.pickIndex=(current().p.pickIndex||0)+1;render()','plain') : '')+'</div>')+'</section>'
}
function renameList() {
  const l = listNow()
  if (!l || l.closed || l.left) return
  experience.edit({title:t('清单名称','List name'),initial:l.name,submit:value=>{
    if (l.closed || l.left || value===l.name) return
    listEvent(l,t('清单改名为 ','Renamed list to ')+value)
    l.name=value
    render()
  }})
}
function openPinned(id) {
  go('D01', { store: id })
}
pages.L02 = () => {
  const l = listNow()
  if (!l || l.left) return title(t('清单不可用', 'List unavailable'))
  const places = [...new Set([...l.stores, ...l.dishes.map((id) => dish(id)?.store)])]
    .map(store)
    .filter(Boolean)
  const cover = l.dishes.map(dish).map(menuPhoto).find(Boolean) || places.map(menuPhoto).find(Boolean)
  const rows = (type) =>
    l[type]
      .map((id) => {
        const d = type === 'stores' ? store(id) : dish(id)
        if (!d) return ''
        const venueId = d.store || id
        const sub = d.store ? name(store(venueId)) : d.address
        return `<div class="saved-entry">
          ${savedItem(d, sub, d.store ? id : '', false, l.notes[type + id])}
          <div class="row">
            ${d.store ? btn(t('从这家点菜', 'Choose here'), jump('D01',{store:venueId,dish:id}), 'plain') : ''}
            ${savedPlanButton(venueId, d.store ? id : '')}
            ${l.closed ? '' : ib('more', t('更多操作', 'More actions') + ' · ' + esc(name(d)), 'listOptions(' + arg(type) + ',' + arg(id) + ')')}
          </div>
        </div>`
      })
      .join('')
  return (
    title(t('美食清单','Food list'),l.closed ? '' : ib('edit', t('改名', 'Rename'), 'renameList()')) +
    (cover ? '<div class="list-heading poster" data-cover>'+cinema.art(cover)+cinema.credit(cover) :
      '<div class="list-heading">')+'<h2>'+esc(l.name)+'</h2><small class="poster-meta">' +
    listCounts(l,true) + '</small></div>' +
    (places.length ? '<div class="list-utilities">'+
      (places.length>1 ? btn(icon('spark')+(current().p.pickMode ? t('收起推荐','Hide picks'):t('帮我挑一家','Pick a place')),
        "current().p.pickIndex=0;current().p.pickMode=current().p.pickMode?'':'new';render()",'plain') : '') +
      btn(icon('map') + (current().p.showMap ? t('收起地图','Hide map') : t('查看地图','Show map')),
      'current().p.showMap=!current().p.showMap;render()', 'list-map plain') + '</div>' +
      (places.length>1 && current().p.pickMode ? shortlist(l,places) : '') +
      (current().p.showMap ? mapPanel(places, 'openPinned') : '') : '') +
    (l.closed ? '<p class="muted">'+t('清单已关闭，仅可查看','Closed list · Read only')+'</p>' : `<div class="chips list-add">${btn(icon('plus')+t('添加门店', 'Add place'), "addToList('stores')")}${btn(icon('plus')+t('添加菜品', 'Add dish'), "addToList('dishes')")}${l.shared ? btn(t('管理成员', 'Members'), jump('C02', { list: l.id })) : ''}</div>`) +
    (l.stores.length ? '<section class="saved-group"><h3 id="saved-places" tabindex="-1">'+t('门店','Places')+'</h3>'+rows('stores')+'</section>' : '') +
    (l.dishes.length ? '<section class="saved-group"><h3 id="saved-dishes" tabindex="-1">'+t('菜品','Dishes')+'</h3>'+rows('dishes')+'</section>' : '')
  )
}
function discardPlanDraft() {
  if (!confirm(t('放弃这次修改？已保存的计划不会改变。', 'Discard these edits? Saved plans will stay.'))) return
  const p = current().p
  journal.forgetDraft(p)
  delete p.draft
  delete p.proposal
  render(0)
}
const canManageTable = a => a && !a.left && a.owner !== false && !a.guestView && a.status !== 'ended'
function planDraft(p) {
  const existing = s.plans.find((x) => x.id === p.plan)
  p.draft ??= {
    id: uid(),
    store: p.store || '',
    wish: p.wish || '',
    date: '',
    count: 2,
    people: '',
    party: [],
    remind: false,
    table: '',
    ...(!existing ? hosting.initial(p) : {}),
    ...structuredClone(existing),
  }
  const loading=!p.formKey
  journal.beginDraft(p, 'plan:' + JSON.stringify([p.plan || '', p.store || '', p.wish || '']))
  // A deliberate menu choice can change in an existing unfinished plan.
  // Keep the host's date and people, and never copy a menu to another outlet.
  if(loading&&p.resumed&&p.consultation&&p.intent&&!p.plan&&p.draft.store===p.store){
    const choice=hosting.initial(p)
    if(choice.date!==p.draft.date||choice.count!==p.draft.count||
      JSON.stringify(choice.reception)!==JSON.stringify(p.draft.reception))p.proposal=choice
  }
  if(loading && p.resumed && !p.consultation && p.menuId && !p.plan && p.draft.store===p.store &&
     seating.kind(dish(p.menuId))?.g.id===p.store){
    p.draft.reception={...p.draft.reception,venue:p.store,menu:p.menuId}
  }
  return p.draft
}
function setPlan(k, v) {
  const a = planDraft(current().p)
  a[k] = v
  if (k === 'store') {
    a.table = ''
    a.wish = ''
    delete a.reception
  }
  if (k === 'table' && canManageTable(table(v))) {
    const b = table(v)
    if (!a.people && !a.party.length && !current().p.partyEdited && !current().p.resumed && !current().p.plan) {
      a.count = b.count
      a.party = [...(b.party || [])]
      a.people = b.companions || ''
    }
  }
  render()
}
function planConflict(a) {
  if (!a.date) return ''
  const other = s.plans.find(x=>x.id!==a.id && x.date===a.date && !mealForPlan(x) &&
    !(x.table && table(x.table)?.status==='ended'))
  if (!other) return ''
  const label = name(store(other.store)) || t('门店待定','Venue undecided')
  return t('这个时间已有计划 · ','Also scheduled at this time · ')+label+' · '+partyText(other.count)
}
function planDay(value) {
  const date=value.slice(0,10)
  const now=localPlanDay()
  if(date===now)return t('今天','Today')
  if(date===journalInput.moveTime(now+'T00:00',1440).slice(0,10))return t('明天','Tomorrow')
  const day=new Date(date+'T12:00Z').getUTCDay()
  return t(['周日','周一','周二','周三','周四','周五','周六'],['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])[day] || ''
}
function planSchedule(a){
  // An empty plan still needs an explicit date. Once chosen, fine tuning
  // uses the same clock as the featured restaurants and the advisor.
  if(!reservation.valid(a.date))return '<section class="plan-schedule"><div class="schedule-label">'+
    '<label for="plan-time">'+t('用餐时间 · 新加坡时间','Meal time · Singapore time')+'</label></div>'+
    '<div class="field"><span class="time-hint">'+t('选择日期和时间','Choose date and time')+'</span>'+
    '<input id="plan-time" type="datetime-local" value="'+esc(a.date||'')+'" onchange="setPlan(\'date\',this.value)"></div>'+
    planTimeTools(a)+'</section>'+planGuests(a)
  const original=s.plans.find(x=>x.id===a.id)?.date
  const restore=original&&a.date!==original?btn(t('恢复原时间','Restore time'),
    "setPlan('date',"+arg(original)+")",'plain time-restore'):''
  return reservation.face(a)+'<section class="plan-schedule plan-shifts">'+restore+planTimeTools(a)+'</section>'
}
function planTimeTools(a) {
  if (!a.date) {
    const now = new Date(Date.now()+8*3600000).toISOString().slice(0,16)
    const slots = [[0,'12:00',t('今天午餐','Lunch today')],[0,'19:00',t('今晚','Tonight')],
      [1,'12:00',t('明天午餐','Lunch tomorrow')],[1,'19:00',t('明晚','Tomorrow night')]]
    return '<div class="plan-times">'+slots.map(([offset,time,label])=>{
      const date=journalInput.moveTime(localPlanDay()+'T'+time,offset*1440)
      return date>now ? btn('<span>'+label+'</span> <b>'+time+'</b>',"setPlan('date',"+arg(date)+")",'chip') : ''
    }).filter(Boolean).filter((_,n,all)=>all.length<4||n!==2).join('')+'</div>'
  }
  const conflict = planConflict(a)
  return '<div class="plan-times">'+[[-30,t('提前半小时','30 min earlier')],[30,t('推迟半小时','30 min later')],
    [1440,t('次日同一时间','Next day')]].map(([minutes,label])=>{
      const date=journalInput.moveTime(a.date,minutes)
      const next=minutes===1440 || date.slice(0,10)!==a.date.slice(0,10)
      return '<button type="button" class="chip" aria-label="'+esc(label)+'" onclick="'+esc("setPlan('date',"+arg(date)+")")+'">'+
        '<span>'+esc(label)+'</span><b>'+esc((next ? planDay(date)+' ' : '')+date.slice(11,16))+'</b></button>'
    }).join('')+'</div>'+(conflict ? '<p class="caution" role="status">'+esc(conflict)+'</p>' : '')
}
function planCollision(a,open){
  const other=s.plans.find(x=>x.id!==a.id && x.date===a.date && !mealForPlan(x) &&
    !(x.table && table(x.table)?.status==='ended'))
  const entry=current(),p=entry.p,time=a.date
  const row=(x)=>{
    const title=name(store(x.store))||t('门店待定','Venue undecided')
    const image=menuPhoto(dish(x.wish)) || menuPhoto(store(x.store))
    return '<div class="slot-row">'+(image?pic(image.src):icon('food'))+'<div class="grow"><b>'+esc(title)+
      '</b><small>'+esc([partyText(x.count),name(dish(x.wish))].filter(Boolean).join(' · '))+'</small></div></div>'
  }
  const body='<div class="task-body"><time>'+esc(time.replace('T',' · '))+'</time>'+
    '<div class="conflict-rows">'+row(other)+row(a)+'</div></div><footer>'+
    '<button class="plain">'+t('仍然保存','Save anyway')+'</button>'+
    '<button class="primary">'+t('调整时间','Change time')+'</button></footer>'
  journey.sheet(t('这个时间已有计划','Time conflict'),body,'schedule-check',panel=>{
    const active=()=>current()===entry && p.draft===a && a.date===time && picker.open && panel.isConnected
    panel.querySelector('footer .primary').onclick=()=>{
      if(!active())return
      picker.close()
      const input=document.querySelector('.reservation .time-part,#plan-time')
      input?.scrollIntoView({block:'center'})
      input?.focus({preventScroll:true})
    }
    panel.querySelector('footer .plain').onclick=()=>{
      if(!active())return
      picker.close()
      p.acceptedConflict=a.date
      try { savePlan(open) } finally { delete p.acceptedConflict }
    }
  })
}
function savePlan(open = false) {
  reservation.commit()
  const p = current().p,
    a = planDraft(p)
  if (!a.date) {
    document.querySelector('input[type=datetime-local]')?.focus()
    return toast(t('请选择用餐时间', 'Choose a meal time'))
  }
  if (!Number.isInteger(+a.count) || a.count < 1) {
    document.querySelector('input[type=number]')?.focus()
    return toast(t('人数至少为 1，请填整数', 'Enter a whole number of guests, at least 1'))
  }
  if(!hosting.validate(a))return
  const conflict = planConflict(a)
  if (conflict && p.acceptedConflict !== a.date && !s.plans.some(x=>x.id===a.id && x.date===a.date)) {
    return planCollision(a,open)
  }
  if (open && !a.store) return toast(t('请先选择门店', 'Choose a venue first'))
  if (
    a.table &&
    (!activeTables().some((x) => canManageTable(x) && x.id === a.table && x.store === a.store) ||
      s.plans.some((x) => x.id !== a.id && x.table === a.table))
  )
    return toast(
      t(
        '这桌已结束、已关联其他计划或门店不同，请重新选择',
        'Choose an active, unlinked table at this venue',
      ),
    )
  a.party = a.party.filter((id) => s.people.some((o) => o.id === id))
  if (a.party.length > a.count) return toast(t('同行人数超过用餐人数', 'Check the party size'))
  let created
  if (open && !a.table) {
    const options = activeTables().filter(
      (x) => canManageTable(x) && x.store === a.store && !s.plans.some((other) => other.id !== a.id && other.table === x.id),
    )
    if (options.length && !p.newInstead) {
      return choose(t('关联已有的一桌，还是新开？', 'Link an existing table or start another?'), [
        ...options.map((x) => [
          tableLabel(x),
          () => {
            const same = x.count === +a.count && (x.companions || '') === a.people &&
              JSON.stringify(x.party || []) === JSON.stringify(a.party)
            if (same) {
              a.table = x.id
              savePlan(true)
            } else {
              a.table = x.id
              render()
              toast(t('两边人数或同行人不同。保存后将按计划更新这一桌。', 'Saving will update this table with the plan’s party.'))
            }
          },
        ]),
        [
          t('另开一桌', 'Start another table'),
          () => {
            p.newInstead = true
            savePlan(true)
            delete p.newInstead
          },
        ],
      ])
    }
    created = tableDraft(a.store)
  }
  // Persist the plan and the changes to its table together before navigating.
  const b = created || (a.table && structuredClone(table(a.table)))
  if (b) {
    if(!hosting.prepare(a,b))return
    const changed = b.count !== +a.count || JSON.stringify(b.party || []) !== JSON.stringify(a.party)
    if (changed && b.status === 'confirmed') {
      b.status = 'draft'
      b.recheck = true
    }
    if (changed) {
      b.preview = null
      b.riskChecked = false
      b.children = Math.min(b.children || 0, +a.count)
      if (b.per && b.count) b.budget = (b.budget / b.count) * +a.count
    }
    if(a.children!=null)b.children=Math.min(+a.children,+a.count)
    b.party = [...a.party]
    b.date = a.date
    b.count = +a.count
    b.companions = a.people
  }
  const old = s.plans.find(x => x.id === a.id)
  const plan = {...structuredClone(a), table:b?.id || ''}
  const next = {...s,
    tables:s.tables.map(x => {
      if (x.id === b?.id) return b
      if (x.id === old?.table && canManageTable(x) && x.date === old.date) return {...x,date:''}
      return x
    }),
    plans:old ? s.plans.map(x => x === old ? plan : x) : [...s.plans,plan],
    formDrafts:(s.formDrafts || []).filter(x => x.id !== p.formKey),
    messages:s.messages.filter(x => x.p?.plan !== a.id),
  }
  if (created) { next.tables.unshift(created); next.active = created.id }
  if (!save(next, "if(current().id==='L03')savePlan("+open+")")) return
  Object.assign(s,next)
  a.table = plan.table
  journal.forgetDraft(p)
  p.plan = a.id
  if (open) {
    delete p.draft
    const wish = dish(a.wish)
    if (wish && wish.store === a.store && !b.items.some((i) => i.dish === wish.id)) {
      go('T01', { table: a.table })
      go('D03', { store: a.store, dish: wish.id, forTable: a.table })
    } else go('T01', { table: a.table })
  } else {
    root('S01',{shelf:'plans'})
    // Saving starts a new route. Compare the same plan, even if its new
    // time changed the order or which venue gets the large cover.
    if(old){
      const row=document.querySelector('.visit-plan[data-plan-id="'+CSS.escape(plan.id)+'"]')
      if(row){
        figures.change(row.querySelector('.plan-party-size'),String(old.count))
        figures.change(row.querySelector('time'),old.date.slice(11,16))
      }
    }
    toast(t('计划已保存', 'Plan saved'))
  }
}
function planPeople(a) {
  if (!s.people.length)
    return (
      '<details class="meal-extras"><summary>' +
      t('同行人档案', 'Companion profiles') +
      '</summary>' +
      line(t('添加同行人', 'Add companion'), jump('M03', { person: 'new' }), 'people') +
      '</details>'
    )
  return (
    '<fieldset class="party plan-party"><legend>' +
    t('使用同行人档案', 'Use companion profiles') +
    '</legend><small>' +
    t('只用于本桌搭配，不会发送邀请。', 'For this table only. No invitations are sent.') +
    '</small>' +
    s.people
      .map(
        (x) =>
          '<label><input type="checkbox" aria-label="'+esc(x.name)+'" ' +
          (a.party.includes(x.id) ? 'checked' : '') +
          ' onchange="' +
          esc('toggleParty(' + arg(x.id) + ',this.checked)') +
          '">' +
          '<span class="guest-portrait" aria-hidden="true">'+esc(Array.from(x.name.trim())[0] || '')+'</span><b>'+esc(x.name)+'</b>'+
          '</label>',
      )
      .join('') +
    line(t('管理同行人', 'Manage companions'), jump('M03', { people: true })) +
    '</fieldset>'
  )
}
function toggleParty(id, on) {
  const a = planDraft(current().p)
  a.party = on ? [...new Set([...a.party, id])] : a.party.filter((x) => x !== id)
  if (on && a.party.length > a.count) {
    a.count = a.party.length
    render()
    toast(t('已按同行人数更新', 'Party size updated'))
  } else save()
}
function removePlan() {
  const id = current().p.plan
  if (confirm(t('删除计划？保留点菜清单。', 'Delete plan and keep the table?'))) {
    const plan = s.plans.find((x) => x.id === id)
    if (plan?.table && canManageTable(table(plan.table)) && table(plan.table).date === plan.date)
      table(plan.table).date = ''
    journal.forgetDraft(current().p)
    s.plans = s.plans.filter((x) => x.id !== id)
    s.messages = s.messages.filter((x) => x.p?.plan !== id)
    root('S01',{shelf:'plans'})
  }
}
function stepPlanGuests(delta) {
  const draft = current().p.draft
  draft.count = Math.max(1, Math.round(+draft.count || 0) + delta)
  current().p.partyEdited = true
  render()
}
function planGuests(a) {
  return `<div class="plan-guests between">
    <label for="plan-count">${t('人数','Party size')}</label>
    <div class="row">
      <button aria-label="${t('减少人数','One fewer guest')}" onclick="stepPlanGuests(-1)" ${a.count <= 1 ? 'disabled' : ''}>−</button>
      <input id="plan-count" type="number" min="1" inputmode="numeric" value="${esc(a.count)}"
        onchange="if(guides.get(current().p.draft.store))render()" oninput="current().p.draft.count=Number(this.value);current().p.partyEdited=true;this.previousElementSibling.disabled=Number(this.value)<=1;save()">
      <button aria-label="${t('增加人数','One more guest')}" onclick="stepPlanGuests(1)">+</button>
    </div></div>`
}
pages.L03 = (p) => {
  const a = planDraft(p),
    opts = (arr, val) =>
      arr
        .map(([id, n]) => `<option value="${esc(id)}" ${id === val ? 'selected' : ''}>${esc(n)}</option>`)
        .join('')
  const linked = a.table && table(a.table)
  if (linked?.status === 'ended' && !linked.left) {
    return (
      title(t('已结束的计划', 'Past plan')) +
      '<h2>' +
      esc(name(store(a.store))) +
      '</h2><p>' +
      esc(a.date.replace('T', ' ')) +
      '</p>' +
      line(t('查看当时的点菜清单', 'View final selection'), jump('T01', { table: linked.id }), 'food') +
      line(t('查看或补记这一顿', 'View or record this meal'), 'recordPlan('+arg(a.id)+')', 'star') +
      line(t('再约一次', 'Plan another visit'), jump('L03', { store: a.store }), 'plus') +
      btn(t('删除计划', 'Delete plan'), 'removePlan()', 'danger')
    )
  }
  if (linked && !linked.left && !canManageTable(linked)) return (
    title(t('用餐计划', 'Meal plan')) +
    '<h2>' + esc(name(store(a.store))) + '</h2><p>' + esc(a.date.replace('T', ' ')) + '</p>' +
    '<p class="muted">' + t('只有发起人能修改这桌的时间和人数。', 'Only the host can edit the time and party size.') + '</p>' +
    line(t('查看这一桌', 'View table'), jump('T01', { table: linked.id }), 'food') +
    line(t('记录我的用餐', 'Record my meal'), 'recordPlan('+arg(a.id)+')', 'star')
  )
  if (a.table && (!linked || linked.left)) a.table = ''
  const eligible = activeTables().filter(
    (x) => canManageTable(x) && x.store === a.store && !s.plans.some((other) => other.id !== a.id && other.table === x.id),
  )
  const differs = linked && (linked.count !== +a.count || (linked.companions || '') !== a.people ||
    JSON.stringify(linked.party || []) !== JSON.stringify(a.party))
  const linkedPicker = eligible.length
    ? `<label class="field">${t('关联这一桌', 'Linked table')}<select onchange="setPlan('table',this.value)">${opts([['', t('暂不关联', 'None')], ...eligible.map((x) => [x.id, tableLabel(x)])], a.table)}</select></label>`
    : ''

  const art=venuePhoto(store(a.store),dish(a.wish))
  const venue=venuePicker.field(t('门店','Venue'),venuePicker.label(a.store,t('稍后决定','Decide later')),'choosePlanVenue()')
  const header=art ?
    '<section class="poster plan-cover" data-cover>'+cinema.art(art)+cinema.credit(art)+
    '<button class="choose-venue" aria-haspopup="dialog" onclick="choosePlanVenue()"><strong>'+esc(venuePicker.label(a.store,''))+'</strong>'+icon('next')+'</button></section>' : venue
  const guestFields=`<label class="field">${t('同行人', 'Guests')}<input placeholder="${s.people.length ? t('可选填档案以外的同行人','Other guests (optional)') : t('姓名（选填）','Names (optional)')}" value="${esc(a.people)}" oninput="current().p.draft.people=this.value;save()"></label>${planPeople(a)}${planWish(a)}
    ${a.store ? line(t('门店详情与路线', 'Details and directions'), jump('D01', { store: a.store, tab: 'details' }), 'map') : ''}${linkedPicker}`
  const updateNote=differs?'<p class="caution">'+t('保存时会用计划里的人数和同行人更新这一桌。','Saving updates the linked table’s party size and guests.')+'</p>':''
  if(guides.get(a.store))return hosting.view(p,a,journalInput.view(p,true)+guestFields,updateNote)
  return (
    title(t('用餐计划', 'Meal plan')) + header+
    (p.resumed ? '<div class="between"><small>' + t('已恢复上次填写的内容', 'Draft restored') + '</small>' +
      btn(t('放弃草稿','Discard draft'), 'discardPlanDraft()', 'plain') + '</div>' : '') +
    journalInput.view(p,true) + planSchedule(a) +
    `${guestFields}${updateNote}
    ${p.plan ? btn(t('删除计划', 'Delete plan'), 'removePlan()', 'plain danger plan-delete') : ''}
    <div class="sticky plan-actions">
      ${a.store ? btn(t('保存并进入这一桌', 'Save and open table'), 'savePlan(true)', 'plain') : ''}
      ${btn(t('保存计划', 'Save plan'), 'savePlan()', 'primary')}
    </div>`
  )
}
