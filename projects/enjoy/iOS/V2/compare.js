// Compare menu entries without mixing branches in a table or equating different portions.
function relatedDishes(d,firstOnly=false) {
  const venues=d.artKey ? sgGuide.venues : sgGuide.legacy
  const matches=[]
  const seenMenus=new Map()
  for (const v of venues) {
    if ((firstOnly && v.id===d.store) || (s.offline && !locallyAvailable(v.id))) continue
    const menu=sgGuide.rows(v.id)
    if (!seenMenus.has(menu))
      seenMenus.set(menu,menu.filter(x=>d.artKey ? x.artKey===d.artKey : x.name===d.name))
    for (const row of seenMenus.get(menu)) {
      matches.push(sgGuide.atVenue(v.id,row))
      if (firstOnly) return matches
    }
  }
  return matches
}
function compareByDish(id) {
  const d = dish(id)
  if (!d || store(d.store)?.private) return
  const prior=historyV2.at(-2)
  if(prior?.id==='H04' && prior.p.compare && prior.p.chosen?.includes(id))return back()
  go('H04', {
    q: name(d),
    compare: true,
    anchor: id,
    chosen: [id, ...relatedDishes(d,true).map(x=>x.id)],
  })
}
// Only the actual comparison belongs in the reading path. The picker has a
// local draft so dismissing it cannot lose the previous columns.
function chooseComparison() {
  const entry=current(), p=entry.p, anchor=dish(p.anchor)
  const matches=anchor ? relatedDishes(anchor) : searchMatches(p.criteria).food
  const chosen=new Set(p.chosen)
  const family=anchor ? name(anchor) : ''
  const shortList=()=>[...chosen].map(dish).filter(Boolean)
  const source=entry.p.chosen.slice()
  const sheet=document.createElement('section')
  sheet.className='venue-picker comparison-picker'
  sheet.innerHTML='<div class="between"><h2>'+t('对比菜品','Compare dishes')+'</h2>'+
    ib('close',t('取消','Cancel'),'picker.close()')+'</div>'+
    '<label class="picker-query">'+icon('search')+'<input type="search" aria-label="'+
    t('搜索对比项','Search choices')+'" placeholder="'+t('菜名、分店或邮编','Dish, branch or postcode')+'"></label>'+
    '<div class="comparison-picks"></div><div class="branch-results"></div>'+
    '<button class="primary compare-apply"></button>'
  const field=sheet.querySelector('input'), list=sheet.querySelector('.branch-results')
  const apply=sheet.querySelector('.compare-apply'), currentPicks=sheet.querySelector('.comparison-picks')
  const entries=matches.map((d,i)=>{
    const v=store(d.store)
    return {d,i,v,words:[d.en,d.name,d.spec,v.name,v.en,v.address].join(' ').toLowerCase()}
  })
  function refresh() {
    const picks=shortList()
    const sameName=picks.length>1 && picks.every(d=>name(d)===name(picks[0]))
    const commonBrand=picks.length>1 && picks.every(d=>cinema.restaurant(store(d.store))===cinema.restaurant(store(picks[0].store)))
    currentPicks.innerHTML=picks.map(d=>{
      const id=d.id, v=store(d.store)
      const label=[name(d),cinema.restaurant(v),cinema.branch(v),sgGuide.portion(d).spec].filter(Boolean).join(' · ')
      const brief=[!sameName&&name(d),(!commonBrand||!cinema.branch(v))&&cinema.restaurant(v), cinema.branch(v),sgGuide.portion(d).spec].filter(Boolean)
      return '<button class="chip" data-remove="'+esc(id)+'" aria-label="'+
        esc(t('移除 ','Remove ')+label)+'"><span>'+esc(brief.join(' · ')||family||name(d))+'</span>'+icon('close')+'</button>'
    }).join('')
    for(const el of list.querySelectorAll('[data-entry]')){
      const selected=chosen.has(entries[+el.dataset.entry].d.id)
      el.disabled=!selected&&chosen.size>=3
      el.setAttribute('aria-pressed',String(selected))
      el.querySelector('.ic path').setAttribute('d',glyph[selected?'check':'plus'])
    }
    apply.disabled=chosen.size<2
    figures.write(apply,t('对比','Compare')+' · '+chosen.size+' / 3','pop')
  }
  function draw() {
    const terms=field.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const rows=entries.filter(entry=>terms.every(term=>entry.words.includes(term)))
    lazyList.fill(list,rows,({d,v,i})=>{
      const selected=chosen.has(d.id)
      return '<button class="line" data-entry="'+i+'" aria-pressed="'+selected+'" '+
        (!selected && chosen.size>=3?'disabled':'')+'>'+
        pic(menuPhoto(d)?.src)+'<span class="grow"><b>'+esc(name(d))+'</b><small>'+
        esc([name(v),sgGuide.portion(d).spec].filter(Boolean).join(' · '))+'</small></span>'+
        '<span class="price">'+esc(displayPrice(d))+enjoyRates.hint(d.price,d.currency || v.currency,{unit:priceUnit(d)})+
        '</span>'+icon(selected?'check':'plus')+'</button>'
    },{empty:'<p role="status">'+t('没有匹配的菜品','No matching dishes')+'</p>'})
  }
  field.oninput=()=>{
    sheet.scrollTop=0
    draw()
  }
  sheet.onclick=event=>{
    const el=event.target.closest('button')
    if (!el || !sheet.isConnected || current()!==entry || !picker.open) return
    if (el===apply) {
      if (chosen.size<2 || chosen.size>3 || source.join()!==p.chosen.join()) return
      p.chosen=[...chosen]
      picker.close()
      render(0)
      const track=document.querySelector('.compareScroll')
      if (track) track.scrollLeft=0
      return
    }
    if (el.dataset.remove) chosen.delete(el.dataset.remove)
    else if (el.dataset.entry) {
      const id=matches[+el.dataset.entry].id
      if (chosen.has(id)) chosen.delete(id)
      else if (chosen.size<3) chosen.add(id)
    } else return
    refresh()
  }
  refresh()
  draw()
  picker.replaceChildren(sheet)
  picker.showModal()
  journey.onClose(picker,sheet,()=>{if(!picker.open && sheet.isConnected)sheet.remove()})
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
  p.chosen ??= matches.slice(0,2).map(d=>d.id)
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
        return btn(esc(name(v)), jump('D01', { store: v.id,criteria:p.criteria }), 'compareLink')
      case 'price':
        return '<b data-figure-mode="blur">' + esc(displayPrice(d)) + '</b>' + conversion(d.price, v.currency, priceUnit(d))
      case 'distance':
        return (venueDistance(v) ? '<span data-figure-mode="blur">'+esc(venueDistance(v))+'</span> · ' : '') + (v.open==null ? t('营业时间待核','Check hours') : v.open ? t('营业时段内', 'Within hours') : t('非营业时段', 'Outside hours'))
      case 'menu':
        return {
          complete: t('完整菜单', 'Full menu'),
          partial: t('部分收录', 'Partial menu'),
          old: t('价格待复核', 'Check price'),
        }[v.coverage]
      case 'serving': return esc(v.guide ? sgGuide.portion(d).spec || t('份量未标','Portion unknown') : servingNote(d))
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
        return dishEnergy.compact(d) || '—'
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
    ['serving',t('上桌与份量','Serving & size')],
    ['distance', t('距离与营业', 'Distance & hours')],
    ['menu', t('菜单状态', 'Menu status')],
    ['preference', t('我的偏好', 'My preferences')],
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
    .filter(([k]) => {
      if (k==='place' || k==='photo') return false
      if (k==='preference' && !hasLimits(null) && !p.criteria?.restriction && !p.criteria?.mild)
        return selected.some(d=>dishSignal(d)?.label || journal.affinity(d)!==0 || s.favDishes.includes(d.id))
      if (k==='energy') return selected.some(d=>dishEnergy.get(d))
      if (k==='about') return selected.some(d=>d.ingredients || d.ingredientsEn)
      if (k==='distance') return selected.some(d=>store(d.store).open!=null || venueDistance(store(d.store)))
      if (k==='history') return selected.some(d=>s.meals.some(m=>m.items.some(i=>!i.skip && (i.dish===d.id || dish(i.dish)?.publicDish===d.id))))
      return true
    })
    .map(([k, label]) => {
      const cells = selected.map((d) => cell(d, k))
      const shared=selected.length>1 && !['action','price','preference','history'].includes(k) && new Set(cells).size===1
      if(p.diff && shared)return ''
      if(k==='action')return '<tr class="compare-action">'+cells.map(html=>'<td>'+html+'</td>').join('')+'</tr>'
      // Shared facts occupy one row. Keep prices in their own columns even
      // when equal, since the printed unit or serving may differ.
      const head='<tr class="compare-label"><td colspan="'+cells.length+'"><small id="fact-'+k+'">'+
        esc(label)+'</small></td></tr>'
      const data=shared ? '<td class="compare-shared" colspan="'+cells.length+'" aria-describedby="fact-'+k+'">'+cells[0]+'</td>' :
        cells.map((html,n)=>'<td aria-describedby="fact-'+k+'" headers="pick-'+n+'">'+html+'</td>').join('')
      return head+'<tr class="compare-'+k+'">'+data+'</tr>'
    })
    .join('')
  return (
    title(t('对比菜品', 'Compare dishes')) +
    (shared ? '<div class="poster compare-feature" data-cover>'+cinema.art(first)+cinema.credit(first)+
      '<h2>'+esc(sameName?name(selected[0]):t('对比菜品','Compare dishes'))+'</h2></div>' :
      sameName ? '<h2>'+esc(name(selected[0]))+'</h2>' : '')+
    '<div class="compare-controls">'+
    (matches.length>2 ? btn(icon('edit')+t('调整对比','Edit choices'),'chooseComparison()','compare-edit'):'')+
    (selected.length > 1
      ? '<button class="compare-toggle" aria-pressed="'+!!p.diff+'" onclick="current().p.diff=!current().p.diff;render()">'+
          (p.diff ? t('显示全部信息', 'Show all details') : t('收起相同信息', 'Hide matching details'))+'</button>'
      : '') +
    '</div>'+
    (selected.length
      ? '<div class="compareScroll" data-size="'+selected.length+'" tabindex="0" role="region" aria-label="'+t('对比菜品','Compare dishes')+'"><table class="compareTable"><thead><tr>' +
        selected
          .map((d,n) => '<th id="pick-'+n+'" scope="col">'+(!shared && menuPhoto(d) ? cell(d,'photo') : '')+
             (sameName ? '' : '<b>'+esc(name(d))+'</b>')+cell(d,'place')+'</th>')
          .join('') +
        '</tr></thead><tbody>' +
        rows +
        '</tbody></table></div>'
      : empty(t('请选择菜品', 'Choose dishes')))+
    '<p class="compare-hint">'+t('价格按各店规格展示，忌口请向店员确认。','Prices reflect each serving. Confirm dietary needs with staff.')+'</p>'
  )
}
