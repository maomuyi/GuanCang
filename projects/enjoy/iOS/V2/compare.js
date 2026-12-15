// Compare menu entries without mixing branches in a table or equating different portions.
function compareByDish(id) {
  const d = dish(id)
  if (!d || store(d.store)?.private) return
  go('H04', {
    q: name(d),
    compare: true,
    anchor: id,
    chosen: [id, ...sampleDishes.filter((x) => x.name === d.name && x.id !== id).map((x) => x.id)].slice(
      0,
      3,
    ),
  })
}
function toggleCompare(id) {
  const p = current().p
  if (p.chosen.includes(id)) p.chosen = p.chosen.filter((x) => x !== id)
  else if (p.chosen.length < 3) p.chosen.push(id)
  else return toast(t('最多比较三道，先取消一道', 'Remove one to compare up to three'))
  render()
}
function menuRequestForComparison(d) {
  const criteria=current().p.criteria
  if (!criteria?.mild && !criteria?.restriction) return null
  const context={store:d.store,items:[]}
  applyMealRequest(context,criteria)
  return context
}
function showComparison(matches) {
  const p = current().p
  p.chosen ??= matches.slice(0, 3).map((d) => d.id)
  const selected = p.chosen.map(dish).filter((d) => d && matches.some((m) => m.id === d.id))
  p.chosen = selected.map((d) => d.id)
  const cell = (d, key) => {
    const v = store(d.store),
      img = menuPhoto(d),
      past = s.meals
        .filter((m) => m.items.some((i) => !i.skip && (i.dish === d.id || dish(i.dish)?.publicDish === d.id)))
        .sort((a, b) => b.date.localeCompare(a.date))[0]
    switch (key) {
      case 'photo':
        return img
          ? pic(img.src, 'comparePhoto')+'<small>'+esc(img.label)+'</small>'
          : t('暂无图片', 'No image')
      case 'place':
        return btn(esc(name(v)), jump('D01', { store: v.id }), 'compareLink')
      case 'price':
        return '<b>' + displayPrice(d) + '</b>' + conversion(d.price, v.currency, priceUnit(d))
      case 'distance':
        return (venueDistance(v) ? venueDistance(v) + ' · ' : '') + (v.open ? t('营业中', 'Open') : t('休息中', 'Closed'))
      case 'menu':
        return {
          complete: t('完整菜单', 'Full menu'),
          partial: t('部分收录', 'Partial menu'),
          old: t('价格待复核', 'Check price'),
        }[v.coverage]
      case 'serving': return esc(servingNote(d))
      case 'about':
        return esc(t(d.ingredients, d.ingredientsEn) || t('待确认', 'Unknown'))
      case 'preference': {
        const score = journal.affinity(d)
        const preference = dishSignal(d)?.label || (score > 0
            ? t('曾喜欢或多次吃过', 'Enjoyed or tried repeatedly')
            : score < 0
              ? t('有过保留意见', 'Check your past feedback')
              : s.favDishes.includes(d.id)
                ? t('已收藏', 'Saved')
                : t('暂无偏好记录', 'No preference recorded'))
        const context=menuRequestForComparison(d)
        if (!hasLimits(context)) return preference
        const matched=dishConflict(context,d)
        return (
          preference +
          '<small class="caution">' +
          (matched
            ? t('可能涉及忌口，请核对', 'Possible dietary conflict. Verify.')
            : t('配料未核实，请询问店员', 'Ingredients unverified. Ask staff.')) +
          '</small>'
        )
      }
      case 'energy':
        return d.kcal == null
          ? '—'
          : d.kcal + ' kcal / ' + (d.kind === 'weight' ? '100 g' : t('份', 'serving'))
      case 'history':
        return past
          ? btn(esc(past.date), jump('S03', { meal: past.id }), 'compareLink')
          : t('未记录', 'No visit')
      case 'action':
        const prior = historyV2.at(-2)
        return btn(t('看这道菜', 'View dish'), prior?.id==='D03' && prior.p.dish===d.id
          ? 'back()' : jump('D03', { store: v.id, dish: d.id }), 'primary')
    }
  }
  const labels = [
    ['place', t('门店', 'Place')],
    ['price', t('菜单价', 'Menu price')],
    ['distance', t('距离与营业', 'Distance & hours')],
    ['menu', t('菜单状态', 'Menu status')],
    ['preference', t('我的偏好', 'My preferences')],
    ['serving',t('上桌与份量','Serving & size')],
    ['about', t('做法与食材', 'Preparation & ingredients')],
    ['photo', t('图片', 'Photo')],
    ['energy', t('热量估算', 'Estimated energy')],
    ['history', t('上次吃过', 'Last tried')],
    ['action', t('选择', 'Choose')],
  ]
  const first = menuPhoto(selected[0])
  const shared =
    selected.length > 1 &&
    first &&
    ['reference', 'ai'].includes(first.kind) &&
    selected.every((d) => menuPhoto(d)?.src === first.src)
  const sameName = selected.length > 1 && selected.every((d) => name(d) === name(selected[0]))
  const rows = labels
    .filter(([k]) => k !== 'place' && !(k === 'photo' && shared))
    .map(([k, label]) => {
      const cells = selected.map((d) => cell(d, k))
      if (p.diff && !['action', 'price', 'preference'].includes(k) && new Set(cells).size === 1) return ''
      return (
        '<tr class="compare-'+k+'">' +
        cells.map((html) => '<td>' + (k==='action'?'':'<small>' + label + '</small>') + html + '</td>').join('') +
        '</tr>'
      )
    })
    .join('')
  return (
    title(t('对比菜品', 'Compare dishes')) +
    '<div class="compare-heading">' + (shared ? '<span>'+pic(first.src,'comparePhoto')+'<small>'+esc(first.label)+'</small></span>' : '') +
    (sameName ? '<h2>' + esc(name(selected[0])) + '</h2>' : '') + '</div>' +
    '<p class="compare-hint">' + (matches.length>3?t('最多选三道。','Choose up to three. '):'') +
    t('价格按各店规格展示，忌口请向店员确认。','Prices reflect each serving. Confirm dietary needs with staff.') + '</p>' +
    (matches.length > 3
      ? '<div class="chips">' +
        matches
          .map((d) =>
            btn(
              (p.chosen.includes(d.id) ? '✓ ' : '') + esc(name(store(d.store)) + ' · ' + name(d)),
              'toggleCompare(' + arg(d.id) + ')',
              'chip ' + (p.chosen.includes(d.id) ? 'on' : ''),
            ),
          )
          .join('') +
        '</div>'
      : '') +
    (selected.length > 1
      ? '<button class="compare-toggle" aria-pressed="'+!!p.diff+'" onclick="current().p.diff=!current().p.diff;render()">'+
          (p.diff ? t('显示全部信息', 'Show all details') : t('收起相同信息', 'Hide matching details'))+'</button>'
      : '') +
    (selected.length
      ? '<div class="compareScroll" tabindex="0" role="region" aria-label="'+t('对比菜品','Compare dishes')+'"><table class="compareTable"><thead><tr>' +
        selected
          .map((d) => '<th scope="col">' + (sameName ? '' : esc(name(d))) + cell(d, 'place') + '</th>')
          .join('') +
        '</tr></thead><tbody>' +
        rows +
        '</tbody></table></div>'
      : empty(t('请选择菜品', 'Choose dishes')))
  )
}
