// ENJOY • A table is an editable shortlist, never a restaurant order.
// The receipt API uses hundredths. Round each charge in the table's currency
// before adding it to the next taxable base or dividing the final bill.
function diningEstimate(lines, people, rules = {}, code = 'SGD') {
  const scale = moneyScale(code), step = 100 / scale
  const cents = (x) => Math.round(Number(x) * scale) * step
  const fee = (base, percent) => Math.round((base / step) * (percent || 0) / 100) * step
  const missing = lines.filter((x) => x.price == null || x.price === '' || !Number.isFinite(+x.price))
  const food = lines.reduce((n, x) => (missing.includes(x) ? n : n + cents(x.price) * x.qty), 0)
  const gap = Math.max(0, cents(rules.minimum || 0) - food)
  const uncertain = !!missing.length || (gap > 0 && !rules.topUp)
  const minimum = !missing.length && rules.topUp ? gap : 0
  const extras = cents(rules.extra || 0) + people * cents(rules.cover || 0)
  const base = food + minimum + extras
  const serviceBase = rules.foodOnly ? food + minimum : base
  const service = fee(serviceBase,rules.service)
  const tax = rules.included ? 0 : fee(base + (rules.excludeServiceTax ? 0 : service),rules.tax)
  return { food, gap, minimum, extras, service, tax, total: base + service + tax, missing, uncertain }
}

// Keep each member's original order editable. Only combine identical lines
// for receipts and journal drafts, retaining the source lines for portions.
function mealLineGroups(items) {
  const groups = new Map()
  for (const item of items) {
    const id = item.dish ? JSON.stringify([item.dish,item.spec || '',item.note || '',item.price,!!item.estimated]) : item
    if (!groups.has(id)) groups.set(id,[])
    groups.get(id).push(item)
  }
  return [...groups.values()]
}
function combinedLines(items) {
  return mealLineGroups(items).map(group=>group.length===1 ? group[0] :
    {...group[0],qty:group.reduce((sum,i)=>sum+Number(i.qty),0)})
}

const diningSkin = `<style>
.dining{overflow-wrap:anywhere;line-height:1.48;font-variant-numeric:tabular-nums}
.dining *{box-sizing:border-box}
.dining h2,.dining h3,.dining p{margin:.45em 0}
.dining small{font-size:.84em;line-height:1.5;color:var(--muted,#666);display:block}
.dining .d-row,.dining .d-actions,.dining .d-price{display:flex;align-items:center;gap:10px}
.dining .d-actions{flex-wrap:wrap;gap:6px;margin:10px 0}
.dining .d-row>div:first-of-type{flex:1;min-width:0}
.dining .d-price{justify-content:space-between;padding:6px 0;align-items:baseline}
.dining .d-price>strong{max-width:56%;overflow-wrap:anywhere}
.dining .d-block{padding:16px 0;border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent)}
.dining .d-hero{font-size:2rem;letter-spacing:-.035em;font-weight:720}
.dining .d-photo-wrap{display:block;position:relative;flex:none;width:clamp(54px,18vw,74px)}
.dining .d-photo{display:block;width:100%;height:80px;object-fit:cover;border-radius:12px}
.dining .d-photo-wrap small{position:absolute;inset:auto 0 0;font-size:11px;text-align:center;color:white;background:#08080cce;border-radius:0 0 12px 12px;padding:2px 1px;line-height:1.25}
.dining .d-tag{font-size:.78em;color:var(--ink);font-weight:650}
.dining button.d-btn{font:inherit;font-weight:550;font-size:.91em;min-height:44px;min-width:44px;border:0;border-radius:13px;padding:9px 14px;color:inherit;background:color-mix(in srgb,currentColor 6%,transparent);line-height:1.25;white-space:normal}
.dining button.d-selected{color:var(--on-action);background:var(--action)}
.dining button.d-main{color:var(--on-action);background:var(--action);width:100%;font-weight:650;font-size:1em;margin:12px 0 4px;min-height:50px}
.dining button.d-link{color:var(--ink);background:transparent;padding:5px}
.dining button.d-warn{color:#ff9587}
.dining button:disabled{opacity:.45}
.dining .d-note{border-inline-start:3px solid #ce883d;padding:5px 12px;margin:12px 0;font-size:.9em}
.dining label.d-field{display:block;margin:12px 0;font-size:.91em;font-weight:600}
.dining .d-field input,.dining .d-field select,.dining .d-field textarea{display:block;width:100%;min-height:46px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:12px;padding:10px;margin-top:5px;background:transparent;color:inherit;font:inherit;font-weight:400;font-size:max(16px,1rem)}
.dining .d-check{display:flex;align-items:center;gap:10px;min-height:46px}
.dining .d-check input{width:21px;height:21px;accent-color:var(--action)}
.dining .d-big{font-size:1.5rem;font-weight:650;line-height:1.35}
.dining .d-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.dining .d-tools{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px}
.dining .d-tools .d-btn{padding:7px 5px;color:var(--ink);background:transparent}
.dining .d-controls{display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin-top:6px}
.dining .d-controls .d-btn{padding:6px 9px}
.dining .d-controls .d-link:first-of-type{margin-left:auto}
.dining .d-controls .d-qty{display:inline-flex;align-items:center;gap:4px;margin-right:auto;background:var(--soft);border-radius:16px}
.dining .d-qty button{background:transparent;font-size:1.18em}
.dining .d-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.dining .d-bar .d-main{width:auto;flex:1;margin:0}
.dining .d-bar .d-total{text-align:left;background:none;padding:0}
.dining .d-bar .d-total strong{font-size:1.14rem}
.dining .d-chat{background:color-mix(in srgb,currentColor 6%,transparent);padding:12px 15px;border-radius:18px 18px 4px 18px;width:fit-content;max-width:86%;margin:18px 0 12px auto}
.dining details>summary{padding:12px 0;font-weight:600;cursor:pointer}
.dining .d-actions button[aria-pressed=true]{background:var(--action);color:var(--on-action)}
@media(prefers-color-scheme:dark){.dining button.d-warn{color:#ff9587}}
</style>`

;(() => {
  const copy = (a) => JSON.parse(JSON.stringify(a))
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  const field = (label, key, v = '', type = 'text', attr = '') =>
    `<label class="d-field">${esc(label)}<input id="dn-${key}" type="${type}" value="${esc(v ?? '')}" ${attr}></label>`
  const number = (label, k, v, min = 0) =>
    field(label, k, v, 'number', `min="${min}" step="any" inputmode="decimal"`)
  const charge = (label, k, v, code) =>
    field(label,k,v||0,'number','min="0" '+moneyInput(code))
  const headcount = (label, k, n, minimum = 0) =>
    '<div class="party-count"><label for="dn-' +
    k +
    '">' +
    label +
    '</label><div>' +
    ib('minus', t('减少', 'Remove ') + label, 'stepGuests(this,-1)') +
    '<input id="dn-' +
    k +
    '" type="number" inputmode="numeric" min="' + minimum + '" max="1000" step="1"' + (minimum ? ' required' : '') + ' value="' +
    n +
    '">' +
    ib('plus', t('增加', 'Add ') + label, 'stepGuests(this,1)') +
    '</div></div>'
  window.stepGuests = (el, delta) => {
    const input = el.parentElement.querySelector('input')
    figures.write(input,Math.min(+input.max, Math.max(+input.min, Math.floor(+input.value || 0) + delta)))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const select = (label, key, v, opts, attrs = '') =>
    `<label class="d-field">${esc(label)}<select id="dn-${key}" ${attrs}>${opts.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`
  const check = (label, k, on) =>
    `<label class="d-check"><input id="dn-${k}" type="checkbox" ${on ? 'checked' : ''}>${esc(label)}</label>`
  const val = (k) => document.getElementById('dn-' + k)?.value.trim() || ''
  const yes = (k) => !!document.getElementById('dn-' + k)?.checked
  const num = (k) => Math.max(0, Math.min(9999999, +val(k) || 0))
  const line = (k, v) => `<div class="d-price"><span>${k}</span><strong>${v}</strong></div>`
  const note = (text) => `<div class="d-note">${esc(text)}</div>`
  const block = (x, k = '') =>
    `<div class="d-block"${k ? ' data-motion-key="' + esc(k) + '"' : ''}>${x}</div>`
  const actions = (...x) => `<div class="d-actions">${x.join('')}</div>`
  const pair = (a, b) => `<div class="d-pair">${a + b}</div>`
  const button = (label, cmd, args = [], kind = '', disabled = false) =>
    `<button${disabled ? ' disabled' : ''} aria-label="${esc(label === '+' ? t('增加一份', 'Add one serving') : label === '−' ? t('减少一份', 'Remove one serving') : label)}" class="d-btn d-${kind}"${['lang', 'pendingStaff', 'delta'].includes(cmd) ? ' aria-pressed="' + (kind === 'selected') + '"' : ''} onclick="diningAction(${esc(JSON.stringify([cmd, ...args]))})">${esc(label)}</button>`
  const main = (l, c, ...a) => button(l, c, a, 'main')
  const link = (l, id, p = {}, kind = '') => button(l, 'go', [id, p], kind)
  const dock = html => '<div class="sticky d-bar">' + html + '</div>'
  const wrap = (l, html, right='') => title(l,right) + diningSkin + `<div class="dining" data-page="${current().id}">${html}</div>`
  const empty = () =>
    wrap(
      t('选择一桌', 'Choose a table'),
      s.tables
        .filter((a) => !a.left)
        .map((a) => block(link(place(a) + ' · ' + state(a), 'T01', { table: a.id })))
        .join('') + link(t('去找餐厅', 'Browse restaurants'), 'H01', {}, 'main'),
    )
  const active = (p) => {
    const a = table(p.table || s.active)
    if (a?.left) return null
    if (a) {
      p.table = a.id
      s.active = a.id
    }
    return a
  }
  const place = (a) =>
    a.guestView && store(a.store)?.private
      ? t('私人一桌', 'Private table')
      : (store(a.store) && name(store(a.store))) || t('本次菜单', 'This menu')
  const state = (a) =>
    ({
      draft: t('选菜中', 'Choosing'),
      confirmed: t('已确认', 'Confirmed'),
      dining: t('用餐中', 'Dining'),
      ended: t('已结束', 'Finished'),
    })[a.status] || ''
  function tableCover(a,subtitle='',css='') {
    const plan=plating.matchTable(a)
    if(plan)return plating.tableMast(plan,place(a),subtitle,'','order-heading meal-context dinner-art '+css)
    const cover=!a.guestView && (cinema.mealArt(a) || (store(a.store)?.img && menuPhoto(store(a.store))))
    if(cover) return '<header class="order-heading meal-context dinner-art '+css+'" data-cover>'+
      cinema.art(cover)+cinema.credit(cover)+'<div class="grow"><h2>'+esc(place(a))+'</h2>'+
      (subtitle?'<div class="poster-meta">'+esc(subtitle)+'</div>':'')+'</div></header>'
    // Inside the meal editor give the working controls the first screen.
    // Show only photos of this table, once per image, at their actual size.
    const photos=[...new Set(a.items.map(itemImage).filter(Boolean))].slice(0,3)
    const stack=photos.length ? '<span class="plate-stack" aria-hidden="true">'+photos.map(src=>pic(src,'')).join('')+'</span>' : ''
    return '<header class="order-heading meal-context '+css+'">'+stack+'<div class="grow"><h2>'+esc(place(a))+'</h2>'+
      (subtitle ? '<div class="poster-meta">'+esc(subtitle)+'</div>' : '')+'</div></header>'
  }
  const currency = (a) => a.currency || store(a.store)?.currency || 'SGD'
  const fmt = (a, v) => money(v, currency(a))
  const cost = (a, i) =>
    i.price == null ? t('待询价', 'Ask price') : seating.kind(i)&&currency(a)==='SGD'?
      guides.cost({price:i.price*i.qty}):(i.estimated ? '≈ ' : '') + fmt(a, i.price * i.qty)
  // The same rows identify tables in the journal, invitation and assistant.
  // A saved set has no fees or active order. Its amount is the saved food subtotal.
  window.tablePreview = (a, template = false) => {
    const items = a.items, first = items.find(itemImage)
    const title = template ? a.name : place(a)
    const summary = diningSummary(template ? {...a,rules:{}} : a)
    const heading = template && title !== place(a) ? place(a) : ''
    const count = [partyText(a.count), items.length ? items.length+t(' 道菜',items.length===1?' dish':' dishes') : '',
      heading, !template && tableIdentifier(a)].filter(Boolean).join(' · ')
    const list = items.map(i=>name(i)+(i.qty>1 ? ' × '+i.qty : '')).join(' · ')
    const value = summary.state === 'empty' ? (a.budget ? t('预算 ','Budget ')+fmt(a,a.budget) : '') :
      (summary.state === 'partial' ? t('已知 ','Known ') : template && summary.state === 'estimate'
        ? t('原小计 ','Saved ') : summary.state === 'estimate' ? t('预计 ','Est. ') : '') + summary.value
    const priced = ['estimate','partial'].includes(summary.state)
    const photo = menuThumbnail(first) || '<span class="table-thumb empty">'+icon('food')+'</span>'
    return photo + '<span class="table-caption"><span class="table-identity"><b>'+esc(title)+'</b>'+
      (template ? '' : '<span class="table-state '+(a.status==='dining'?'active':'')+'">'+state(a)+'</span>') +
      '</span><small>'+esc(count)+'</small>' +
      (list ? '<span class="table-dishes">'+esc(list)+'</span>' : '') +
      (value ? '<span class="saved-cost">'+esc(value) +
        (priced ? enjoyRates.hint(summary.total,currency(a),{a:template ? null : a}) : '') + '</span>' : '') +
      '</span>'+icon('next')
  }
  const rules = (a) => a.rules || store(a.store)?.rules || {}
  const estimate = a => {
    const result=diningEstimate(a.items,a.count,rules(a),currency(a))
    // Don't divide a partial cover count by the full guest count.
    if(seating.issue(a)||a.children&&seating.covers(a).length)result.uncertain=true
    return result
  }
  window.bill = (a) => estimate(a).total / 100
  window.diningSummary = (a) => {
    const e = estimate(a),
      total = e.total / 100
    const state = !a.items.length
      ? 'empty'
      : e.missing.length === a.items.length && !total
        ? 'unknown'
        : e.uncertain
          ? 'partial'
          : 'estimate'
    const tasting=!!seating.covers(a).length
    const extra=e.service||e.tax||e.extras||e.minimum
    const label = state === 'partial' ? t('已知小计', 'Known subtotal') :
      tasting&&!extra ? t('菜单小计','Menu subtotal') : t('预计消费', 'Estimate')
    return {
      total,
      missing: mealLineGroups(e.missing).length,
      uncertain: e.uncertain,
      state,
      label,
      charges:{food:e.food/100,extras:e.extras/100,minimum:e.minimum/100,service:e.service/100,tax:e.tax/100},
      menuOnly:tasting&&!extra,
      value: state === 'empty' ? '—' : state === 'unknown' ? t('待询价', 'Ask price') :
        tasting&&!extra&&currency(a)==='SGD'?guides.cost({price:total}):fmt(a, total),
    }
  }
  const key = (i) => JSON.stringify([i.dish, i.spec || '', i.note || ''])
  const quantity = (items, i) => items.filter((x) => key(x) === key(i)).reduce((n, x) => n + x.qty, 0)
  const mutable = (a) => a && !a.left && a.status !== 'ended'
  const actor = (a) => a.actor || t('我', 'Me')
  const record = (a, text) => {
    a.log ??= []
    a.log.unshift(new Date().toTimeString().slice(0, 5) + '  ' + actor(a) + ' · ' + text)
    if (s.offline && a.shared) a.pending = (a.pending || 0) + 1
  }
  const finishQuestion = a => a.shared
    ? t('结束后所有成员都不能再改菜，这一桌将变为只读。确认结束？',
        'Finish for everyone? The table will be read-only for all members.')
    : t('结束后不能再改菜。结束这一桌？', 'Finish this table? It will become read-only.')
  function markEnded(a) {
    a.status = 'ended'
    a.final = copy(a.items)
    record(a, state(a))
    return a
  }
  const mealReminder = a => ({
    id: uid(), kind: 'plan', createdAt: Date.now(),
    name: '确认这顿实际吃过的菜', en: 'Confirm what you ate',
    route: 'S02', p: { table: a.id }, read: false, afterMeal: true,
  })
  // Personal tables stay editable until the journal and table can be saved together.
  window.diningTableStamp = a => a && JSON.stringify([a.id, a.startedLocal, a.items])
  window.finishedTable = a =>
    a?.status === 'dining' && mutable(a) && isOwner(a) && !a.shared && !a.pending && a.items?.length
      ? markEnded(copy(a)) : null
  window.finishLater = id => {
    const { id: page, p } = current()
    if (!id || page !== 'S02' || !p.finish || p.table !== id) return
    const a = table(id)
    const ended = p.finishStamp === diningTableStamp(a) && finishedTable(a)
    if (!ended || p.draft?.table !== id || s.meals.some(m => m.table === id))
      return toast(t('这一桌已变化，请重新核对。', 'The table changed. Review it again.'))
    if (!confirm(t('结束后不能再改菜。保留草稿，稍后在食旅星图补记？',
      'Finish this table? You can no longer change the dishes. Keep your draft to finish in Journal later?'))) return
    delete ended.journalDismissed
    const next = {
      ...s,
      tables: s.tables.map(x => x === a ? ended : x),
      messages: [mealReminder(a), ...s.messages.filter(m => !(m.afterMeal && m.p?.table === id))],
    }
    if (p.formKey && p.draft) {
      next.formDrafts = (s.formDrafts || []).filter(x => x.id !== p.formKey)
      if (JSON.stringify(p.draft) !== p.initial) next.formDrafts.push({ id: p.formKey, value: copy(p.draft) })
    }
    if (!save(next, 'finishLater(' + JSON.stringify(id) + ')')) return
    Object.assign(s, next)
    root('H01')
    toast(t('这一桌已结束，可在食旅星图补记。', 'Table finished. Record it later in Journal.'))
  }
  window.canFinishRecorded = (m) => {
    const a = m.table && table(m.table)
    return !!(a && mutable(a) && a.owner !== false && !a.guestView)
  }
  window.finishRecorded = (m) => {
    if (!canFinishRecorded(m)) return
    const a = table(m.table)
    if (a.shared && (s.offline || a.pending)) return toast(t('请先同步这桌的修改', 'Sync changes first'))
    if (!confirm(finishQuestion(a))) return
    markEnded(a)
    render()
    toast(t('这一桌已结束', 'Table finished'))
  }
  const edit = (a, msg) => {
    if (!mutable(a)) return false
    clearNotice()
    if (s.offline && a.shared && !a.pending) a.offlineBase = copy(a.items)
    a.undo ??= []
    a.undo.unshift(copy(a.items))
    a.undo.length = Math.min(a.undo.length, 15)
    if (a.status === 'confirmed') {
      a.status = 'draft'
      a.recheck = true
    }
    a.riskChecked = false
    record(a, msg)
    return true
  }
  window.beforeAdd = (a, item) =>
    edit(a, t('修改选菜', 'Changed selection') + (item ? ' · ' + name(item) : ''))
  const notify = (a, zh, en) =>
    s.messages.unshift({
      id: uid(),
      kind: 'group',
      createdAt: Date.now(),
      name: zh,
      en,
      route: a.items ? 'T01' : 'L02',
      p: a.items ? { table: a.id } : { list: a.id },
      read: false,
    })

  const companions = (a) => s.people.filter((x) => a.party?.includes(x.id))
  const restrictionRequest = (text) =>
    /过敏|忌口|不能吃|不能碰|不吃|忌食|不要放|不加|不辣|免辣|不要辣|纯素|素食|清真|无麸质|vegan|vegetarian|halal|kosher|gluten[- ]free|allerg|avoid|intoleran|no |not spicy/i.test(text || '')
  const restrictions = (a) =>
    [
      ...new Set(
        [
          s.profile.avoid,
          draftFor(a)?.value.limit,
          restrictionRequest(draftFor(a)?.value.request) ? draftFor(a).value.request : '',
          ...s.people
            .filter((person) => draftFor(a)?.value['person:' + person.id])
            .map((person) => person.avoid),
          a.localLimit,
          restrictionRequest(a.request) ? a.request : '',
          a.localLimit === undefined ? a.limit : '',
          ...companions(a).map((x) => x.avoid),
          ...Object.values(a.memberLimits || {}),
        ].filter(Boolean),
      ),
    ].join('、')
  const words = (text) =>
    String(text || '')
      .toLowerCase()
      .split(/[\s、,，/;；。]+/)
      .map((x) =>
        x.replace(/^(喜欢|爱吃|想吃|不要|不吃|不能吃|避免|忌|过敏|no )/, '').replace(/过敏$/, ''),
      )
      .filter(Boolean)
  const descriptor = (d) =>
    [d.name, d.en, d.ingredients, d.ingredientsEn, d.category, d.categoryEn,
      d.category==='套餐'&&courses.ingredients(d)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
  function scheduleNotice(a) {
    const service = plannedPeriod(a)
    if (!service) return ''
    const outside = a.items.filter((i) => dish(i.dish)?.period && dish(i.dish).period !== service)
    return outside.length
      ? note(
          t('与计划用餐时段不同，请向门店确认', 'Different service period. Check availability') +
            ' · ' +
            outside.map(name).join('、'),
        )
      : ''
  }
  // Positive matches are reasons to check, never evidence that other dishes are safe.
  const dietaryText = (a) => (a ? restrictions(a) : s.profile.avoid || '')
  window.hasLimits = (a) => !!dietaryText(a)
  const shortlists = new WeakMap()
  // Suggestions live on their navigation entry. Never serialize a preview into a shared table.
  const previews = new WeakMap()
  const pendingMenu = new WeakMap()
  const guardState = a => JSON.stringify([a.items, a.count, a.budget, a.status, a.actor,
    a.owner, a.guestView, a.date, a.party, a.rules, restrictions(a)])
  // Only the rehearsal simulates network time. A reply belongs to one preview.
  const preparing = new WeakSet()
  function prepareMeal(params) {
    if (!rehearsal || motion.reduce.matches) return
    preparing.add(params)
    setTimeout(() => {
      preparing.delete(params)
      if (current().id === 'T03' && current().p === params) {
        render(0)
        document.getElementById('announcement').textContent = t('搭配预览已更新','Meal preview updated')
      }
    }, 1100)
  }
  function showPreview(source, working, checking = false, generate = false) {
    const params = { table: source.id, checking, request:working.chatRequest }
    if (generate) prepareMeal(params)
    previews.set(params, { working, guard: guardState(source) })
    go('T03', params)
  }
  window.menuPreferences = (a) => {
    const pending = pendingMenu.get(current().p)
    return a && pending?.id === a.id && pending.guard === guardState(a)
      ? { ...a, ...pending.values, pendingPrefs: pending.values } : a
  }
  window.askFirst = (a, items) => {
    if (!a || !restrictions(a)) return []
    a = menuPreferences(a)
    const page = current(),
      key = JSON.stringify([
        a.id,
        a.count,
        a.budget,
        a.rules,
        restrictions(a),
        items.map((d) => [d.id, d.price, d.soldOut]),
      ])
    const last = shortlists.get(page)
    if (last?.key === key) return last.picks
    const picks = reviewCandidates(a, items)
    shortlists.set(page, { key, picks, table: a.id })
    return picks
  }
  // Build a review only on an explicit tap. Nothing reaches the table until Apply.
  window.reviewShortlist = () => {
    const currentSet = shortlists.get(current())
    const source = currentSet && table(currentSet.table)
    const a = source && copy(menuPreferences(source))
    if (!mutable(a) || !restrictions(a) || a.items.length || !currentSet.picks.length) return render()
    const dishesToCheck = currentSet.picks.map((d) => dish(d.id))
    if (dishesToCheck.some((d) => !d || d.store !== a.store || d.soldOut || dishConflict(a, d)))
      return render()
    a.preview = dishesToCheck.map((d) => ({
      ...menuItem(d),
      reason: t('待向店员核实', 'Check with staff'),
      suggested: true,
    }))
    a.review = true
    a.requested = ''
    a.snapshot = JSON.stringify(a.items)
    a.previewGuest = !!a.guestView
    a.previewRestrictions = restrictions(a)
    showPreview(source, a, true)
  }
  // Public menu rows may be variants of the same dish. Time-specific deals,
  // kids' menus and per-person packages require a deliberate selection.
  const manualVariant = d => !!seating.kind(d) || d.artKey && (d.category==='酱料' || d.category==='配菜' ||
    /weekend|weekday|mon–fri|after [0-9]|min [0-9]|pax|student|kids meal|buffet|工作日|自助餐/i.test([d.en,d.spec].join(' ')))
  const sameVariant = (d,items) => d.artKey && items.some(i=>dish(i.dish)?.artKey===d.artKey)
  function reviewCandidates(a, items) {
    // A shortlist for staff review. Never add it or infer safety from missing ingredients.
    if (!a || !restrictions(a)) return []
    const basket = [...a.items],
      picks = []
    const need = Math.max(1, target(a) - basket.reduce((n, x) => n + x.qty, 0))
    const candidates = items
      .filter(
        (d) =>
          !d.kind &&
          !d.soldOut &&
          d.price != null &&
          !dishConflict(a, d) &&
          !basket.some((i) => i.dish === d.id),
      )
      .sort((x, y) => Number(y.signature) - Number(x.signature) || x.price - y.price)
    for (const d of candidates) {
      if (manualVariant(d) || sameVariant(d,basket)) continue
      const item = menuItem(d)
      if (a.budget && bill({ ...a, items: [...basket, item] }) > a.budget) continue
      basket.push(item)
      picks.push(d)
      if (picks.length >= Math.min(need, 5)) break
    }
    return picks
  }
  window.dishConflict = (a, d) => {
    const limits = dietaryText(a).toLowerCase()
    if (!limits || !d) return false
    const description = descriptor(d)
    const groups = [
      /辣|spicy|chilli|chili|sambal|参巴/,
      /花生|peanut/,
      /虾|shrimp|prawn/,
      /鸡蛋|蛋类|半熟蛋|\beggs?\b/,
      /牛肉|beef/,
      /猪肉|pork/,
      /乳制品|牛奶|奶制品|dairy|milk|butter|牛油|芝士|cheese/,
      /海鲜|seafood|shellfish|甲壳|贝类|海產|海产/.test(limits)
        ? /海鲜|海產|海产|虾|蟹|鱿|蛤|贝类|鱼|seafood|fish|salmon|tuna|eel|squid|crab|shrimp|prawn|oyster|lobster|shellfish/
        : /虾蟹|甲壳类|shellfish/,
      /蟹|crab/,
      /鱼|fish|salmon|tuna|eel/,
      /小麦|麸质|gluten|wheat/,
    ]
    const meat=/鸡肉|鸡饭|炸鸡|猪|排骨|牛肉|鱼|虾|蟹|海鲜|贝类|蛤蜊|pork|chicken|beef|fish|crab|prawn|shrimp|seafood|clams/
    if (/纯素|素食|vegan|vegetarian/.test(limits) && meat.test(description)) return true
    if (/纯素|vegan/.test(limits) && /鸡蛋|牛奶|奶酪|eggs?|cheese|dairy/.test(description)) return true
    if (/清真|halal|kosher/.test(limits) && /猪|pork/.test(description)) return true
    if (/无麸质|麸质|gluten|wheat|小麦/.test(limits) && /小麦|wheat|toast|bun|饺|小笼包|馒头|油条|吐司|面包|flour/.test(description)) return true
    return (
      groups.some((g) => g.test(limits) && g.test(description)) ||
      // The vegetarian label describes a preference, not a forbidden ingredient.
      words(limits).some((k) => !(k==='素食' && d.category==='套餐' && guides.isVeg(d)) && description.includes(k))
    )
  }
  const risk = (a) => {
    if (!restrictions(a)) return ''
    const matches = a.items.filter((i) => dishConflict(a, dish(i.dish) || i)).map(name)
    return (
      (matches.length ? t('可能冲突', 'Possible conflict') + ' · ' + matches.join('、') + '。 ' : '') +
      t(
        '本桌有限制。菜单无法排除隐藏成分或交叉接触，请逐道向店员核对。',
        'Restrictions apply. Check ingredients and cross-contact with staff for every dish.',
      )
    )
  }
  const preferred = () => s.currency || 'SGD'
  const conversion = (a, to = preferred()) =>
    currency(a) === to ? null : window.enjoyRates.get(currency(a), to, a)
  const rateLabel = (a, to, fx) => (fx
    ? '1 ' + currency(a) + ' ≈ ' + Number(fx.rate.toPrecision(7)) + ' ' + to + ' · '
    : '') + window.enjoyRates.label(fx)
  const converted = (a, n) => {
    const fx = conversion(a)
    return fx ? '<small data-figure-mode="slide">≈ ' + money(fx.rate * n, preferred()) + '</small>' : ''
  }
  // Divide integer cents before formatting half-cent estimates.
  const perPerson = (total, a) => moneyShare(total,a.count,currency(a))
  const stepper = (item, index, cmd, quantity) =>
    '<span class="d-qty" role="group" aria-label="' + esc([name(item),item.spec].filter(Boolean).join(' · ')) + '">' +
      button('−', cmd, [index, -1], '', cmd === 'scaleQty' && item.qty <= 1) +
      '<b data-value>' + esc(quantity || item.qty) + '</b>' + button('+', cmd, [index, 1]) +
    '</span>'
  // Compare like-for-like alternatives on this branch. Never quote the base
  // price of a weighed or configurable dish as the finished replacement.
  function replacements(a,items,n,preview=false) {
    const old=items[n]
    const current=dish(old.dish)
    const before=diningSummary({...a,items})
    return menuFor(a.store).filter(d=>!d.soldOut && (!preview || !d.kind) &&
      !items.some(i=>i.dish===d.id)).map(d=>{
      const conflict=dishConflict(a,d)
      const exact=!d.kind && d.price!=null
      const after=exact && diningSummary({...a,items:items.map((i,j)=>j===n ? {...menuItem(d),qty:old.qty} : i)})
      const delta=after && !before.uncertain && !after.uncertain ? Math.round((after.total-before.total)*100)/100 : null
      const over=after && a.budget && after.total>a.budget
      const personal=!a.guestView && !a.shared
      const skip=personal && (journal.affinity(d)<0 || agentTools.memory.preference(d)<0)
      const same=current?.category===d.category
      const variant=same && ((d.artKey && d.artKey===current?.artKey) ||
        (current?.kind==='market' && d.kind==='market'))
      const caution=conflict ? t('可能涉及忌口','Possible conflict') :
        restrictions(a) ? t('配料待核','Check ingredients') :
        skip ? t('你标记过不喜欢','Disliked') : ''
      const cost=exact ? fmt(a,d.price*old.qty) : d.price==null ? t('待询价','Ask price') :
        t('先选规格','Choose options')
      const diff=delta==null ? '' : delta===0 ? t('总价不变','Same total') :
        (delta>0?t('多 ','Extra '):t('省 ','Save '))+fmt(a,Math.abs(delta))
      const change=over ? t('超预算 ','Over by ')+fmt(a,after.total-a.budget) : diff
      const reason=caution || (same ? t('同类','Same category') : '')
      return {d,cost,change,reason:caution,conflict,over,score:(conflict?64:0)+(skip?32:0)+(over?16:0)+
        (variant ? 0 : same ? 3 : 7)+(exact || variant?0:3)+(delta!=null && delta<=0 ? 0 : 1),
        label:[name(d)+(exact && old.qty>1 ? ' × '+old.qty : ''),cost,change,reason].filter(Boolean).join(' · ')}
    }).sort((a,b)=>a.score-b.score || Number(!!b.d.img)-Number(!!a.d.img))
  }
  function previewLine(a,i,withTotal=false) {
    const d=dish(i.dish)
    if(!store(d?.store)?.guide)return row(a,i,'',!withTotal)
    const choice=sgGuide.chosenName(i)
    const {spec,quantity}=sgGuide.portion(d,i.qty,i.spec)
    const detail=[spec,!choice&&i.note,d.ambiguousName&&i.en!==name(i)&&i.en].filter(Boolean).join(' · ')
    const price=i.price==null && d.kind==='market'?displayPrice(d):cost(a,i)
    return '<div class="d-row">'+itemPhoto(i)+'<div><strong>'+esc(choice||name(i))+'</strong>'+
      (detail?'<small>'+esc(detail)+'</small>':'')+'</div><strong>'+
      (withTotal?'<span class="set-qty">'+esc(quantity||'× '+i.qty)+'</span><br>':'')+esc(price)+
      (i.price==null?'':converted(a,i.price*i.qty))+'</strong></div>'
  }
  const mealOverview = (a) => {
    const bill = diningSummary(a)
    const qty = a.items.reduce((sum, i) => sum + i.qty, 0)
    const detail = [a.count + t(' 人', ' people'), a.items.length + t(' 道', ' dishes'), qty + t(' 份', ' servings')]
    if (bill.missing) detail.push(bill.missing + t(' 道待询价', ' unpriced'))
    const amount = bill.state === 'unknown' ? '' :
      '<div class="overview-cost"><strong class="d-hero">' + bill.value + '</strong>' +
      (a.count && !bill.uncertain ? '<span>' + t('人均 ', 'Each ') + fmt(a, perPerson(bill.total, a)) + '</span>' : '') + '</div>' +
      converted(a, bill.total)
    return '<section class="meal-overview">' +
      '<small>' + detail.map(text=>'<span data-figure-mode="slide">'+esc(text)+'</span>').join(' · ') + '</small>' +
      (bill.uncertain ? '<small>' + t('只计已知费用', 'Known costs only') + '</small>' : '') + amount +
      (a.budget ? '<small>' + t('预算 ', 'Budget ') + fmt(a,a.budget) +
        (bill.total > a.budget ? ' · <b class="over-budget">' + t('超出 ', 'Over by ') + fmt(a,bill.total-a.budget) + '</b>'
          : bill.uncertain ? '' : ' · <span data-figure-mode="slide">' + t('剩余 ', 'Left ') + fmt(a,a.budget-bill.total) + '</span>') + '</small>' : '') + '</section>'
  }
  const itemInfo = (i, compact=false, spec=i.spec, note=i.note) => {
    const other = t(i.en,i.name)
    const original = other && other!==name(i) && (!compact || showMenuOriginal(dish(i.dish))) ?
      '<small class="d-original">'+esc(other)+'</small>' : ''
    const label = i.pickedBy || (i.suggested ? t('推荐','Suggested') : t('自选','Your pick'))
    const source = current().id==='T01' && (i.pickedBy || i.locked!==false || !compact) ?
      '<small class="pick-origin">'+(i.locked!==false ? icon('lock') : '')+
      esc(label+(i.locked!==false ? t(' · 已锁定',' · Locked') : ''))+'</small>' : ''
    const notes = [spec,note].filter(Boolean).join(' · ')
    return original+source+(notes?'<small>'+esc(notes)+'</small>':'')
  }
  const itemPhoto = i => itemImage(i)
    ? `<span class="d-photo-wrap"><img alt="" class="d-photo" src="${esc(itemImage(i))}"><small>${esc(itemPhotoLabel(i))}</small></span>` : ''
  const row = (a, i, extra = '', editable = false) =>
    `<div class="d-row">${itemPhoto(i)}<div><strong>${esc(name(i))}</strong>${itemInfo(i)}</div><strong>${editable ? '' : '×' + +i.qty + '<br>'}${cost(a, i)}${i.price == null ? '' : converted(a, i.price * i.qty)}</strong></div>${extra}`
  // Keep the edit target and the quantity control on the same line.
  // Scanned originals, staff lists and saved meals retain both languages.
  function orderLine(a,i,n,totals) {
    const d = dish(i.dish)
    const {spec,quantity}=sgGuide.portion(d,i.qty,i.spec || '')
    const choice = sgGuide.chosenName(i)
    const label = seating.kind(i)?guides.label(d):choice || name(i)
    const image = itemImage(i)
    const photo = !image ? '' : store(d?.store)?.guide
      ? '<span class="d-photo-wrap">'+guideThumbnail(image,i.photoKind,itemPhotoLabel(i),'','d-photo')+'</span>'
      : itemPhoto(i)
    const market = i.price==null && d?.kind==='market'
    const amount = totals.state==='unknown' && !market ? '' :
      '<span class="line-price">'+(market ? displayPrice(d) : cost(a,i))+
      (i.price==null ? '' : converted(a,i.price*i.qty))+'</span>'
    const title = '<button class="order-edit'+(seating.kind(i)?' order-course':'')+'" aria-label="'+esc(t('调整 ','Edit ')+label)+
      '" aria-haspopup="dialog" onclick="diningAction('+esc(arg(['edit',n]))+')">'+
      '<strong>'+esc(label)+'</strong>'+icon('edit')+'</button>'
    const info=seating.kind(i)?'<small>'+esc([s.lang==='zh'?i.name:'',i.note].filter(Boolean).join(' · '))+'</small>':
      itemInfo(i,true,spec || '',choice ? '' : i.note)
    return '<div class="d-row order-line">'+photo+'<div>'+title+info+dishEnergy.line(i)+amount+'</div>'+
      '<div class="d-controls">'+stepper(i,n,'qty',quantity)+'</div></div>'
  }
  function tableMore(a) {
    const rows = []
    if (!a.shared && !a.guestView) rows.push([t('操作记录', 'Activity'), () => go('C02', { table: a.id })])
    if (a.items.length && !isOwner(a)) rows.push([t('保存这一桌', 'Save set'), () => saveSetSheet(a)])
    if (s.templates.length) rows.push([t('已保存搭配', 'Saved sets'), () => go('T06')])
    return rows
  }
  function moreButton(a) {
    const rows = tableMore(a)
    return rows.length ? button(rows.length===1 ? rows[0][0] : t('更多','More'),'tableMore') : ''
  }
  const tableButtons = (a, totals) => {
    const p = { table: a.id }
    return (
      '<div class="d-tools'+(tableParty.active(a) ? ' party-live' : '')+'">' +
      tableBudget(a, totals) +
      (a.items.length && isOwner(a) && !a.pending && !(a.shared && s.offline) ?
        link(t('改人数','Resize'),'T01',{table:a.id,resize:true},'link') : '') +
      (a.shared || a.guestView ? link(t('成员与记录', 'Activity'), 'C02', p) : '') +
      moreButton(a) +
      '</div>'
    )
  }
  // A local preview is discarded on back. A confirmed resize is one undo step.
  const sizingStamp = (a) =>
    JSON.stringify([
      a.items,
      a.count,
      a.children,
      a.status,
      a.budget,
      a.per,
      rules(a),
      a.told,
      a.served,
      a.party,
    ])
  const fixedReason = (a, i) => {
    const d = dish(i.dish)
    if (!d || d.soldOut) return t('菜单已变，需核对', 'Check availability')
    if (seating.kind(i)) return t('按位菜单','Per guest')
    if (i.price == null || i.estimated) return t('需核价', 'Verify price')
    if (d.kind || i.spec) return t('需核对规格', 'Check options')
    if (i.note) return t('需核对备注', 'Check note')
    if (quantity(a.served || [], i)) return t('已开餐', 'Meal started')
    if (quantity(a.told || [], i)) return t('已告知店员', 'Already shared')
    return ''
  }
  const suggestedQty = (a, i, count) =>
    i.locked !== false || !i.suggested || fixedReason(a, i)
      ? i.qty : Math.max(1, Math.round(i.qty * count / a.count))
  const minParty = a => Math.max(1, Number(a.children||0)+(seating.covers(a).length?1:0), a.party?.length || 0)
  const resizeSignature = (a, x, review) =>
    JSON.stringify([
      sizingStamp(a),
      x ? review : a.items.map((i) => [dish(i.dish)?.kind, dish(i.dish)?.soldOut]),
    ])
  function resizeSource(p) {
    const x = p.template ? s.templates.find((y) => y.id === p.template) : null
    if (p.template && !x) return null
    const review = x ? templateReview(x,p) : []
    const a = x ? { ...x, items: review.flatMap((y) => (y.next ? [y.next] : [])) } : table(p.table)
    if (!a || (!x && (!mutable(a) || !isOwner(a) || a.pending || (a.shared && s.offline)))) return null
    return { a, x, review }
  }
  const resized = (a,draft) => ({
    ...a, count:draft.count,
    items:a.items.map((i,n)=>({...i,qty:draft.qty[n]})),
    budget:a.per ? (a.budget*draft.count)/a.count : a.budget,
  })
  // On a larger table, offer additions separately from quantity changes.
  // Lock the current lines in the scratch copy. The user opts into any additions.
  function additionsFor(a,draft) {
    const next=resized(a,draft)
    if (seating.covers(a).length || draft.count<=a.count || a.shared || a.guestView || a.status!=='draft' ||
        a.told?.length || a.served?.length || s.offline || restrictions(a) ||
        store(a.store)?.coverage==='old' || estimate(next).uncertain) return []
    next.items.forEach(item=>item.locked=true)
    next.preview=null
    proposal(next)
    return next.preview.slice(a.items.length).filter(i=>![dish(i.dish)?.menuRole,dish(i.dish)?.category].includes('饮品'))
  }
  // Prices share a zero baseline. A missing or partial price never becomes a per-person estimate.
  function resizeCosts(a, next, bill) {
    const before = diningSummary(a)
    if (a.count === next.count && before.total === bill.total) return ''
    const maximum = Math.max(before.total, bill.total)
    const priceRow = (value, original) => {
      const label = a.count !== next.count ? partyText(original ? a.count : next.count)
        : original ? t('原来','Before') : t('调整后','After')
      const bar = maximum ? '<i style="width:' + value.total / maximum * 100 + '%"></i>' : ''
      return '<span' + (original ? '' : ' data-figure-mode="slide"') + '>' + label + '</span><span aria-hidden="true">' + bar + '</span><strong data-value' +
        (original ? '' : ' data-figure-mode="slide" data-figure-key="resize-total"') + '>' +
        esc(value.value) + '</strong>'
    }
    return '<div class="resize-prices" role="status">' + priceRow(before, true) + priceRow(bill, false) + '</div>' +
      '<div class="resize-share">' + (bill.state === 'unknown' ? '' : converted(next, bill.total)) +
        (!bill.uncertain ? '<div class="bill-share"><span>' + t('人均', 'Per person') + '</span> <strong>' +
          fmt(next, perPerson(bill.total, next)) + '</strong></div>' : '') + '</div>'
  }
  function resizeDish(a, i, n) {
    const old = a.items[n]
    const fixed = fixedReason(a, old)
    const changed = old.qty !== i.qty
    const info = [i.spec, i.note].filter(Boolean).join(' · ')
    const lock = i.locked !== false ? '<span role="img" aria-label="' + t('已锁定', 'Locked') + '">' + icon('lock') + '</span>' : ''
    const label = fixed ? (i.price == null ? '' : fixed) : changed ? lock + t('原 ' + old.qty + ' 份', 'Was ' + old.qty) :
      lock ? icon('lock') + t('已锁定', 'Locked') : !i.suggested ? t('自选', 'Your pick') : ''
    return '<div class="resize-dish' + (changed ? ' changed' : '') + '" data-motion-key="resize-' + n + '">' +
      itemPhoto(i) + '<div><div class="resize-line"><strong>' + esc(name(i)) + '</strong><b data-value>' +
      cost(a, i) + '</b></div>' + (info ? '<small>' + esc(info) + '</small>' : '') +
      '<div class="resize-line"><small>' + label + '</small>' +
      (fixed ? '<strong data-figure-mode="slide">× ' + i.qty + '</strong>' : stepper(i, n, 'scaleQty')) + '</div></div></div>'
  }
  function resizePanel(p) {
    const src = resizeSource(p)
    if (!src)
      return wrap(
        t('调整人数', 'Change party size'),
        note(t('请由发起人在同步完成后调整。', 'The host can adjust once changes are synced.')),
      )
    const { a, x, review } = src
    const signature = resizeSignature(a, x, review)
    if (p.scale?.signature !== signature)
      p.scale = { signature, count: a.count, qty: a.items.map((i) => i.qty) }
    const draft = p.scale
    const next = resized(a,draft)
    const extras = x ? [] : additionsFor(a,draft)
    const delta = extras.length ? bill({...next,items:next.items.concat(extras)})-bill(next) : 0
    if (draft.added && draft.added!==JSON.stringify(extras)) delete draft.added
    if (draft.added) next.items.push(...extras)
    const changed = next.items.filter((i,n) => i.qty !== a.items[n]?.qty).length
    const skipped = review.filter((y) => !y.next)
    const status = changed ? t(changed + ' 道有变化', changed + ' changed')
      : draft.count !== a.count ? t('份数不变', 'Unchanged') : ''
    const minimum = minParty(a)
    return wrap(
      t('调整人数', 'Change party size'),
      '<div class="resize-count">' + (guides.get(a.store)?reservation.party(draft.count,minimum):
        headcount(t('用餐人数', 'Guests'), 'newCount', draft.count, minimum)) +
        '<small role="alert">' + t('请输入 ' + minimum + ' 至 1000 的整数', 'Enter ' + minimum + '–1000 guests') +
        (minimum > 1 ? t('，需包含儿童和同行人', ', including children and companions') : '') + '</small></div>' +
      '<div class="resize-preview">' +
        billCard(next, estimate(next), '', a) + seating.summary(next) +
        (skipped.length
          ? note(t('未计入，请重新选规格或询价 · ', 'Excluded. Check options or prices · ') +
              skipped.map((y) => name(y.i)).join(t('、', ', '))) : '') +
        (a.items.length ? '<details class="resize-rules"><summary aria-label="' +
          esc(t('菜品份数与调整规则', 'Servings and adjustment rules') + ' ' + status) + '">' + t('菜品份数', 'Servings') +
          '<span class="portion-delta" data-figure-mode="pop">' + status + '</span>' + icon('info') + '</summary><small>' +
          t('推荐菜按人数增减，四舍五入后至少保留 1 份。自选、锁定和手动改过的菜不变，特殊规格请单独核对。',
            'Unlocked suggestions scale to the nearest serving, minimum one. Your picks, locked dishes and manual changes stay as set. Check special options separately.') +
          '</small></details>' : '') +
        a.items.map((_, n) => resizeDish(a, next.items[n], n)).join('') +
        (extras.length ? '<section class="party-extra"><div><strong>' +
          esc(extras.map(name).join(' · ')) + '</strong><small>' +
          (extras.length === 1 ? t('1 份', '1 serving') : t('各 1 份', 'One each')) + ' · +<span data-figure-mode="slide">' + esc(fmt(a,delta)) + '</span>' +
          '<br>' + t('份量请向店员确认', 'Check portions with staff') + '</small></div>' +
          button(draft.added?t('取消加菜','Undo additions'):t('加入预览','Add to preview'),'scaleExtra',[],'extra') +
          '</section>' : '') +
        (risk(next) ? note(risk(next)) : '') + '</div>' +
        dock(button(t('取消', 'Cancel'), 'scaleCancel') +
          main(x ? t('按预览新建一桌', 'Create from preview') : t('应用到这一桌', 'Apply to table'), 'scaleApply')),
    )
  }
  document.addEventListener('input', ({ target }) => {
    if (target.id !== 'dn-newCount') return
    const invalid = !target.validity.valid
    document.querySelector('.resize-preview').inert = invalid
    document.querySelector('.d-bar .d-main').disabled = invalid
    if (!invalid) diningAction(['scalePreview'])
  })
  function resizeAction(cmd, n, v, p) {
    if (cmd === 'scaleCancel') return back()
    const src = resizeSource(p)
    if (!src || p.scale?.signature !== resizeSignature(src.a, src.x, src.review)) {
      document.getElementById('dn-newCount')?.blur()
      render(0)
      return toast(t('原内容有变化，请重新核对', 'Selection changed. Review again.'))
    }
    const { a, x } = src,
      draft = p.scale,
      count = Number(val('newCount'))
    if (!Number.isInteger(count) || count < minParty(a) || count > 1000)
      return toast(t('请核对人数、儿童和同行人', 'Check party size, children and companions'))
    if (cmd === 'scalePreview' || cmd === 'scaleQty') {
      const hadExtras = draft.added
      if (cmd === 'scalePreview') {
        if (count === draft.count) return
        draft.count = count
        draft.qty = a.items.map((i, n) => draft.manual?.[n] ? draft.qty[n] : suggestedQty(a, i, count))
        const seats=seating.resized(a,count)
        if(seats)draft.qty[seats.index]=seats.qty
      } else {
        if (!a.items[n] || fixedReason(a, a.items[n]) || count !== draft.count) return
        draft.qty[n] = Math.max(1, draft.qty[n] + v)
        draft.manual ??= {}
        draft.manual[n] = draft.qty[n] !== suggestedQty(a, a.items[n], count)
      }
      render()
      if (hadExtras && !draft.added)
        toast(t('加菜建议已变，请重新选择', 'Additions changed. Review your selection.'))
      return
    }
    if (count !== draft.count) return toast(t('请重新核对人数', 'Check the party size'))
    if (cmd === 'scaleExtra') {
      const extras=additionsFor(a,draft)
      draft.added=!draft.added && extras.length ? JSON.stringify(extras) : ''
      return render()
    }
    const extra=draft.added ? additionsFor(a,draft) : []
    if (draft.added && draft.added!==JSON.stringify(extra)) {
      delete draft.added
      render(0)
      return toast(t('菜单或要求有变化，请重新核对','Menu or preferences changed. Review again.'))
    }
    const target = x ? newTable(x.store) : a
    if (!x) {
      if (a.count === count && a.items.every((i, j) => i.qty === draft.qty[j])) return back()
      if (!edit(a, t('调整人数', 'Party size changed') + ' ' + a.count + ' → ' + count)) return
      a.undo[0] = { undoKind:'resize', items: a.undo[0], count: a.count, budget: a.budget, per: a.per }
    }
    if (target.per) target.budget = (target.budget * count) / target.count
    target.count = count
    target.items = a.items.map((i, j) => ({ ...i, qty: draft.qty[j] })).concat(extra)
    target.preview = null
    target.editing = target.swapping = null
    const plan = s.plans.find((y) => y.table === target.id)
    if (plan) plan.count = count
    if (x) return go('T01', { table: target.id })
    back()
    toast(t('已调整，可撤销', 'Updated. You can undo this change.'))
  }

  function tableBudget(a, totals) {
    if (!a.items.length) return ''
    const qty = a.items.reduce((sum,i)=>sum+i.qty,0)
    const covers=seating.covers(a)
    // Adding a second serving inserts a field before the budget. Keep the
    // existing amount paired with its own previous value, not its neighbour.
    const count=mealLineGroups(a.items).length
    const parts = {guests:partyText(a.count),dishes:covers.length===a.items.length?t('品鉴菜单','Tasting'):count+t(' 道',count===1?' dish':' dishes')}
    if (qty!==count && !store(a.store)?.guide) parts.portions=qty+t(' 份',' servings')
    if (a.budget) {
      parts.budget=t('预算 ', 'Budget ') + fmt(a, a.budget)
      if (totals.total > a.budget) {
        const label = totals.uncertain ? t('已知费用超出预算 ', 'Known costs over budget by ') : t('超出 ', 'Over by ')
        parts.over='<b class="over-budget">' + label + fmt(a, totals.total - a.budget) + '</b>'
      } else if (!totals.uncertain) parts.balance=t('剩余 ', 'Left ') + fmt(a, a.budget - totals.total)
    }
    if (totals.state!=='unknown') {
      if (totals.missing) parts.missing=totals.missing + t(' 道待询价', ' unpriced')
      else if (totals.uncertain) parts.check=a.children&&covers.length?t('儿童费用待确认','Child rates pending'):seating.issue(a)?t('人数或菜单待核对','Review menus'):t('最低消费待核对','Check minimum spend')
      else if (a.count) parts.share=t('人均 ', 'Each ') + (totals.menuOnly&&currency(a)==='SGD'?
        guides.cost({price:perPerson(totals.total,a)}):fmt(a, perPerson(totals.total, a)))
    }
    return '<small class="table-budget">' + Object.entries(parts).map(([id,text])=>
      '<span data-motion-key="table-'+id+'">'+text+'</span>').join(' · ') + '</small>'
  }
  function undoTitle(a) {
    const last = a.undo[0]
    if (last.undoKind === 'resize') return t('撤销人数调整','Undo resize')
    if (last.undoKind === 'suggestion') return t('撤销搭配','Undo suggestion')
    if (!Array.isArray(last)) return t('撤销上次调整','Undo changes')
    return a.status === 'dining' ? t('撤销改菜','Undo edit') : t('撤销选菜','Undo selection')
  }
  // Only show personal requests on the owner's side, never in the staff view by default.
  function staffChoices(a) {
    if (!isOwner(a) || a.shared) return []
    return [...new Set([s.profile.avoid,a.localLimit ?? a.limit,
      restrictionRequest(a.request) ? a.request : ''].filter(Boolean)
      .flatMap(value => value.split(/ · |\n/)).map(x => x.trim()).filter(Boolean)
      .map(x => restrictionRequest(x) ? x : t('忌口：','Avoid: ') + x))]
  }
  function staffOptionsPanel(a) {
    const options = staffChoices(a)
    if (!options.length) return ''
    const lines = (a.staffNote || '').split('\n')
    return '<fieldset class="staff-choices"><legend>' +
      t('勾选要给店员看的要求','Select requests to show staff') + '</legend>' +
      options.map((text,index) => '<label><input type="checkbox" onchange="diningAction([\'staffChoice\',' +
        index + ',this.checked])" ' + (lines.includes(text) ? 'checked' : '') + '>' + esc(text) + '</label>').join('') +
      '</fieldset>'
  }
  pages.T01 = (p) => {
    if (p.resize) return resizePanel(p)
    const a = active(p)
    if (!a) return empty()
    if (a.left)
      return wrap(t('这一桌', 'Table'), note(t('你已离开，无法继续编辑。', 'You left this table.')))
    p = { table: a.id }
    const invite = mutable(a) && isOwner(a) ? '<button class="party-invite" aria-label="'+t('一起点菜','Group order')+'" onclick="'+esc(jump('C01',p))+'">'+icon('people')+'<span>'+t('一起点菜','Group order')+'</span></button>' : ''
    const showStaffFirst = a.status === 'draft' && !a.staffViewed && !a.told?.length && isOwner(a)
    const live = mutable(a),
      totals = diningSummary(a),
      owner = isOwner(a)
    const compact = live && store(a.store)?.guide && !a.shared && !a.guestView
    const when = a.date?.replace('T',' ')
    const status = [a.status==='draft' && live && !a.shared && !a.guestView ? '' : state(a),when].filter(Boolean).join(' · ')
    const cover = compact && a.items.length && (cinema.mealArt(a) || (guides.get(a.store)&&menuPhoto(store(a.store))))
    const featured = compact && plating.matchTable(a)
    if (live && !a.items.length && !a.told?.length && a.status === 'draft' && !a.pending && !a.shared && owner){
      const waiting=hosting.waiting(a)
      if(waiting)return wrap(t('这一桌','Table'),waiting+
        link(t('去选菜','Choose dishes'),'D01',{store:a.store,forTable:a.id},'main')+
        actions(link(t('餐厅资料','Restaurant'),'D01',{store:a.store},'link'),
          a.undo?.length?button(undoTitle(a),'undo'):'',moreButton(a)),invite)
      return wrap(t('这一桌', 'Table'),
        '<div class="table-heading"><h2>' + esc(place(a)) + '</h2>' + invite + '</div>' +
        '<p class="muted">' + esc([a.count + t(' 人', ' guests'),
          a.budget ? t('预算 ', 'Budget ') + fmt(a, a.budget) : '', a.date?.replace('T', ' ')]
          .filter(Boolean).join(' · ')) + '</p>' +
        link(t('去选菜', 'Choose dishes'), 'D01', { store: a.store, forTable: a.id }, 'main') +
        actions(guides.get(a.store)?link(t('餐厅资料','Restaurant'),'D01',{store:a.store},'link'):button(t('AI 帮我点', 'Suggest a meal'), 'planMeal'),
          a.undo?.length ? button(undoTitle(a), 'undo') : '',
          moreButton(a)))
    }

    return wrap(
      t('这一桌', 'Table'),
      (featured?plating.tableMast(featured,place(a),status,'','table-heading poster'):
      (cover ? '<div class="table-heading poster" data-cover>'+cinema.art(cover)+cinema.credit(cover)
        : '<div class="table-heading'+(a.status==='dining' ? ' dining-now' : '')+'">')+
      '<h2>'+esc(guides.get(a.store)?.name||place(a))+'</h2>'+(status ? '<span class="d-tag">'+esc(status)+'</span>' : '')+(compact ? '' : invite)+'</div>') +
        (owner && guides.get(a.store) && !a.guestView ? '<div class="host-preview">'+hosting.preview()+'</div>' : '') +
        (!live ? tableBudget(a, totals) : '') +
        (a.requestedTime && !a.date ? '<small class="requested-time">'+esc(a.requestedTime)+
          t(' · 请确认营业时间',' · Check opening hours')+'</small>' : '')+
        (live && (a.guestView || a.actor)
          ? '<div class="between"><small>' +
            t('当前署名', 'Editing as') +
            ' · ' +
            esc(actor(a)) +
            '</small>' +
            '</div>'
          : '') +
        (a.recheck
          ? note(t('确认后有修改，请重新核对。', 'The selection changed. Confirm again.'))
          : '') +
        scheduleNotice(a) +
        seating.summary(a) +
        (live ? tableButtons(a, totals) : link(t('保存或复用', 'Save or reuse'), 'T06', p)) +
        a.items
          .map((i, n) =>
            block(
              (compact ? orderLine(a,i,n,totals) : row(a, i, '', live)) +
                (a.status === 'dining' && i.qty > quantity(a.served || [], i)
                  ? '<div class="d-note" data-figure-mode="slide">'+t('新增 ', 'Added ') + (i.qty - quantity(a.served || [], i))+'</div>'
                  : '') +
                (live
                  ? '<div class="d-controls">' + (compact ? '' : stepper(i, n, 'qty')) +
                    (i.optionsChosen && dish(i.dish)?.kind && dish(i.dish).store===a.store
                      ? button(t('修改规格','Change options'),'configure',[n],'link') : '') +
                    (compact ? '' : button(t('调整', 'Edit'), 'edit', [n], 'link')) +
                    '</div>'
                  : ''),
              'line-' + (i.motionId ??= uid()),
            ),
          )
          .join('') +
        (live
          ? actions(
              a.items.length
                ? link(t('继续选菜', 'Add dishes'), 'D01', { store: a.store, forTable: a.id })
                : '',
              guides.get(a.store)?link(t('餐厅资料','Restaurant'),'D01',{store:a.store},'link'):button(t('AI 帮我点', 'Suggest a meal'), 'planMeal'),
              a.items.length && owner ? button(t('保存这一桌','Save set'),'saveSet',[],'link') : '',
              a.undo?.length && (owner || Array.isArray(a.undo[0]))
                ? button(undoTitle(a), 'undo', [], 'link')
                : '',
            )
          : '') +
        (risk(a) ? note(risk(a)) : '') +
        (live && a.items.length ? staffOptionsPanel(a) : '') +
        (live && a.items.length && a.status !== 'dining'
          ? '<small class="order-status">' +
            t('需向店员下单', 'Order with staff in person') +
            '</small>'
          : '') +
        '<div class="sticky d-bar"><button class="d-total" aria-label="' +
        t('费用与营养明细', 'Costs and nutrition') + ' · ' + (totals.state==='unknown' ? '' : totals.label + ' ') + totals.value +
        (['estimate','partial'].includes(totals.state) ? ' ' + esc(enjoyRates.reference(totals.total,currency(a),{a})) : '') +
        '" onclick="go(\'T04\',{table:s.active})">' +
        (totals.state==='unknown' ? '' : '<small>'+totals.label+' ›</small>') +
        '<strong data-figure-key="table-total">' + totals.value + (totals.state==='unknown' ? ' ›' : '') +
        '</strong>' + (['estimate','partial'].includes(totals.state) ? enjoyRates.hint(totals.total,currency(a),{a}) : '') + '</button>' +
        (seating.issue(a)?link(t('核对菜单','Review menu'),'D01',{store:a.store,forTable:a.id},'main'):
          a.items.length || a.told?.length ? link(t('给店员看', 'Show staff'), 'T05', p, showStaffFirst ? 'main' : 'staff') : '') +
        (!live
          ? link(t('记录我吃过的菜', 'Record what I ate'), 'S02', { table: a.id }, 'main')
          : !owner && a.items.length
            ? note(t('由发起人确认或结束这一桌。', 'Only the host can confirm or finish.'))
            : owner && !a.items.length && a.status === 'dining'
              ? main(t('结束这桌', 'Finish table'), 'finishEmpty')
            : showStaffFirst && a.items.length
              ? button(t('我已点好', 'Ordered'), 'advance', [], 'staff')
            : a.items.length
              ? main(
                  {
                    draft: t('我已点好', 'Ordered'),
                    confirmed: t('开始用餐', 'Start meal'),
                    dining: t('结束并记一顿', 'Finish and record'),
                  }[a.status],
                  'advance',
                )
              : link(t('去选菜', 'Choose dishes'), 'D01', { store: a.store, forTable: a.id }, 'main')) +
        '</div>',
      compact ? invite : '',
    )
  }
  // Replace within the same order, comparing the cost for this quantity.
  // Keep the list mounted while the user checks the replacement's options.
  function alternatives(list,options,chooseOne){
    list.innerHTML='<label class="swap-query">'+icon('search')+
      '<input type="search" autocomplete="off" placeholder="'+t('搜菜名或分类','Search menu or category')+
      '" aria-label="'+t('搜索替换菜品','Search replacements')+'"></label>'+
      '<div class="swap-results"></div>'
    let filtered=options
    const target=list.querySelector('.swap-results')
    const input=list.querySelector('input')
    const row=({d,cost,change,reason,conflict,over,label},index)=>{
      const image=menuPhoto(d)
      const media=image ? '<span class="swap-photo">'+guideThumbnail(image.src,image.kind,image.label,name(d),'')+'</span>' : ''
      const size=sgGuide.portion(d).spec
      const description=reason || (d.kind==='market'?t('时价','Market price'):size) || (d.ambiguousName?d.en:'')
      return '<button type="button" class="d-alternate" data-row="'+index+'" aria-label="'+esc(label)+'">'+
        media+'<span class="grow"><b>'+esc(name(d))+'</b>'+
        (description?'<small class="'+(reason?'risk-text':'')+'">'+esc(description)+'</small>':'')+
        '</span><span class="swap-price">'+esc(cost)+(change?'<small class="'+(over?'risk-text':'')+'">'+esc(change)+'</small>':'')+
        '</span>'+icon('next')+'</button>'
    }
    function draw(){
      lazyList.fill(target,filtered,row,{empty:'<p role="status">'+t('没有符合条件的菜','No matching dishes')+'</p>'})
    }
    input.oninput=()=>{
      const words=input.value.trim().toLocaleLowerCase().split(/\s+/)
      filtered=options.filter(({d})=>{
        const haystack=[d.name,d.en,d.category,d.categoryEn,d.spec].join(' ').toLocaleLowerCase()
        return words.every(x=>haystack.includes(x))
      })
      draw()
    }
    target.onclick=event=>{
      const b=event.target.closest('button')
      if(!b || !picker.open || optionsDialog.open)return
      const choice=filtered[Number(b.dataset.row)]
      if(choice){input.blur();chooseOne(choice.d)}
    }
    draw()
  }
  function previewChoices(a,original,n,item,options){
    if(picker.open)return
    const entry=current(), prior=guardState(original), selection=a.preview
    const panel=document.createElement('section')
    const title=t('替换 ','Replace ')+name(item)
    panel.className='swap-panel'
    panel.innerHTML='<header><h2>'+esc(title)+'</h2>'+ib('close',t('关闭','Close'),'picker.close()')+
      '</header><div class="swap-list"></div>'
    alternatives(panel.querySelector('.swap-list'),options,d=>{
      picker.close()
      if(current()!==entry || guardState(original)!==prior || a.preview!==selection ||
          a.preview[n]!==item || d.store!==a.store || dish(d.id)?.soldOut)
        return toast(t('这桌菜已变化，请重新核对','The table changed. Please review it.'))
      const replacement={...menuItem(d),qty:item.qty,locked:true}
      a.preview[n]=replacement
      render()
      finishingTouches.replace(n)
      const snapshot=JSON.stringify(replacement)
      toast(t('已换成 ','Replaced with ')+name(d),()=>{
        if(current()!==entry||a.preview!==selection||a.preview[n]!==replacement||
          JSON.stringify(replacement)!==snapshot||guardState(original)!==prior||
          dish(item.dish)?.soldOut)return toast(t('菜品已变化，请重新核对。','Selection changed. Please check it again.'))
        a.preview[n]=item
        render()
        finishingTouches.replace(n,-1)
      })
    })
    picker.replaceChildren(panel)
    picker.setAttribute('aria-label',title)
    journey.onClose(picker,panel,()=>{
      if(!picker.open && picker.contains(panel))picker.removeAttribute('aria-label')
      setTimeout(()=>panel.remove(),motion.timing.travel)
    })
    picker.showModal()
    picker.scrollTop=0
  }
  function editItem(a,i,n) {
    if(!i || !mutable(a) || picker.open || optionsDialog.open)return
    const entry=current(), version=guardState(a)
    const valid=()=>current()===entry && table(a.id)===a && a.items[n]===i && mutable(a) && guardState(a)===version
    const stale=()=>{
      picker.close()
      render()
      toast(t('这桌菜已更新，请重新选择','This table has changed. Choose again.'))
    }
    const editor=document.createElement('section')
    editor.className='line-editor'
    const label=sgGuide.chosenName(i)||name(i)
    const hero=itemImage(i)
    editor.innerHTML='<header class="line-hero'+(hero?' pictured':'')+'">'+
      (hero?cinema.art({src:hero})+cinema.credit({label:itemPhotoLabel(i)}):'')+
      '<div><h2 tabindex="-1" autofocus>'+esc(label)+'</h2><small>'+esc(place(a))+'</small></div>'+
      ib('close',t('取消','Cancel'),'picker.close()')+'</header>'+
      '<div class="line-form"><div class="edit-fields">'+
      field(t('给店员的备注','Note for staff'),'note',i.note,'text','autocomplete="off" placeholder="'+
        t('如：酱料另放','e.g. Sauce on the side')+'"')+
      field(t('规格与做法','Options'),'spec',i.spec,'text','placeholder="'+t('可选','Optional')+'"')+
      field(t('本次单价','Unit price')+' · '+currency(a),'unit',i.price??'','number',
        'min="0" '+moneyInput(currency(a))+' placeholder="'+t('待询价','Ask price')+'" aria-describedby="quote-error"')+
      '<small role="alert" id="quote-error"></small>'+
      '<label class="d-check"><input type="checkbox" id="dn-keep" '+(i.locked!==false?'checked':'')+'>'+
      t('AI 重新搭配时保留这道菜','Keep this dish when replanning')+'</label></div>'+
      '<div class="line-tools"><button type="button" class="swap-open">'+icon('replace')+t('换一道','Replace')+'</button>'+
      '<button type="button" class="line-remove">'+icon('trash')+t('删除','Remove')+'</button></div></div>'+
      '<footer class="line-footer"><div aria-live="polite"><small></small><strong data-value></strong></div>'+
        '<button type="button" class="primary">'+t('保存修改','Save changes')+'</button></footer>'
    const mainTitle=t('调整 ','Edit ')+label
    const form=editor.querySelector('.line-form')
    const foot=editor.querySelector('.line-footer')
    const unit=editor.querySelector('#dn-unit'), error=editor.querySelector('#quote-error')
    const saveButton=foot.querySelector('.primary')
    const amount=()=> unit.value===''?null:unit.valueAsNumber
    const check=()=>{
      const value=amount()
      const invalid=unit.validity.badInput || value>9999999 || !validPrice(value,currency(a))
      unit.setAttribute('aria-invalid',String(invalid))
      error.textContent=invalid?priceHint(currency(a)):''
      saveButton.disabled=invalid
      foot.querySelector('small').textContent=sgGuide.portion(dish(i.dish),i.qty,val('spec')).quantity || i.qty+t(' 份',' servings')
      figures.write(foot.querySelector('strong'),invalid?'—':value==null?t('待询价','Ask price'):fmt(a,i.qty*value))
      return !invalid
    }
    saveButton.onclick=()=>{
      if(!valid())return stale()
      if(!check())return
      const spec=val('spec'), note=val('note'), price=amount(), locked=yes('keep')
      if(spec===(i.spec||'') && note===(i.note||'') && price===(i.price??null) && locked===(i.locked!==false)) return picker.close()
      if(!edit(a,t('调整规格或价格','Edited options or price')))return
      if(spec!==(i.spec||''))i.noServing=true
      if(spec!==(i.spec||'') || price!==(i.price??null)){
        delete i.optionsChosen
        delete i.bilingual
      }
      Object.assign(i,{spec,note,price,locked})
      picker.close()
      render()
      const snapshot=a.undo[0]
      toast(t('已更新 ','Updated ')+(sgGuide.chosenName(i)||name(i)),()=>{
        if(mutable(a)&&a.undo[0]===snapshot)handleTable('undo',null,null,a)
      })
    }
    form.oninput=check
    form.querySelector('.line-remove').onclick=()=>{
      if(!valid())return stale()
      picker.close()
      handleTable('remove',n,null,a)
    }
    let swapping
    const restore=()=>{
      if(!swapping)return
      swapping.remove()
      swapping=undefined
      editor.hidden=false
      picker.setAttribute('aria-label',mainTitle)
      form.querySelector('.swap-open').focus({preventScroll:true})
    }
    const dismiss=event=>{
      if(swapping && picker.contains(swapping)){event.preventDefault();restore()}
    }
    form.querySelector('.swap-open').onclick=()=>{
      if(!valid())return stale()
      const rows=replacements(a,a.items,n)
      const title=t('替换 ','Replace ')+label
      swapping=document.createElement('section')
      swapping.className='swap-panel'
      swapping.innerHTML='<header>'+ib('back',t('返回修改','Back to edits'),'')+
        '<h2>'+esc(title)+'</h2>'+ib('close',t('关闭','Close'),'picker.close()')+'</header>'+
        (rows.length?'<div class="swap-list"></div>':note(t('没有其他可替换的菜','No other dishes to swap in')))
      swapping.querySelector('header button').onclick=restore
      editor.hidden=true
      picker.append(swapping)
      picker.setAttribute('aria-label',title)
      if(rows.length)alternatives(swapping.querySelector('.swap-list'),rows,d=>{
        if(!valid())return stale()
        mn.openOptions({table:a.id,store:a.store,dish:d.id,replace:n,replaceLine:i,verify:valid,
          finishSwap:()=>picker.close()})
      })
      motion.reveal(swapping)
    }
    picker.replaceChildren(editor)
    picker.setAttribute('aria-label',mainTitle)
    picker.addEventListener('cancel',dismiss)
    journey.onClose(picker,editor,()=>{
      picker.removeEventListener('cancel',dismiss)
      if(!picker.open && picker.contains(editor)) picker.removeAttribute('aria-label')
      setTimeout(()=>{editor.remove();swapping?.remove()},motion.timing.travel)
    })
    check()
    picker.showModal()
    picker.scrollTop=0
  }

  // Keep only edited fields, scoped to this account, table and acting member.
  // Unsubmitted values must never appear in shared table data or the staff view.
  const draftKey = (a) => 'dining:' + JSON.stringify([a.id, !!a.guestView, a.actor || '',
    ...(a.owner === false ? ['member'] : [])])
  const draftFor = (a) => a && s.formDrafts?.find((d) => d.id === draftKey(a))
  window.hasDiningDraft = (a) => !!draftFor(a)
  const clearDraft = (a) => {
    s.formDrafts = (s.formDrafts || []).filter((d) => d.id !== draftKey(a))
  }
  const fieldKey = (el) => {
    if (el.name === 'budget-basis') return 'basis'
    if (!el.id.startsWith('dn-')) return ''
    const key = el.id.slice(3)
    if (/^person\d+$/.test(key)) return 'person:' + s.people[+key.slice(6)]?.id
    return key
  }
  document.addEventListener('input', (event) => {
    if (current().id !== 'T02' || !event.target.closest('.dining')) return
    const el = event.target,
      k = fieldKey(el),
      a = table(current().p.table)
    if (!k || !mutable(a)) return
    const values = draftFor(a)?.value || {}
    if (current().p.request) {
      Object.assign(values, requestFields(a, values, current().p.request))
      delete current().p.request
    }
    values[k] = el.type === 'checkbox' ? el.checked : el.value
    // The default currency and basis can change before the draft is resumed.
    if (['budget', 'budgetCurrency', 'basis'].includes(k)) {
      values.budget = val('budget')
      values.budgetCurrency = val('budgetCurrency') || currency(a)
      values.basis = document.querySelector('[name=budget-basis]:checked').value
    }
    clearDraft(a)
    s.formDrafts.unshift({ id: draftKey(a), value: values })
    updatePartySummary(a)
    save()
  })
  // Keep assistant suggestions local to this form until the diner edits or applies them.
  function requestFields(a, draft, r) {
    if (!r || !a) return {}
    const fields = {}
    if (r.restriction) {
      const existing = isOwner(a) ? a.localLimit ?? s.profile.avoid : a.memberLimits?.[actor(a)]
      fields.limit = [...new Set([draft.limit ?? existing, r.restriction].filter(Boolean))].join(' · ')
    }
    if (!isOwner(a)) return fields
    if (r.explicitCount && r.count > 0 && r.count <= 100) {
      const kids = Math.min(r.count, Number(r.children ?? draft.children ?? a.children ?? 0))
      fields.adults = r.count - kids
      fields.children = kids
    }
    if (r.amount > 0 && (!r.amountCurrency || r.amountCurrency === '?' || enjoyRates.codes.includes(r.amountCurrency))) {
      fields.budget = r.amount
      fields.basis = r.per ? 'each' : 'all'
      fields.budgetCurrency = r.amountCurrency || currency(a)
    }
    const prior = draft.request ?? a.request ?? ''
    if (r.mild && !/不辣|免辣|not spicy/i.test(prior))
      fields.request = [prior, t('不辣', 'Not spicy')].filter(Boolean).join(' · ')
    return fields
  }
  window.restoreDiningDraft = (a) => {
    const draft = draftFor(a)?.value || {}
    const values = { ...draft, ...requestFields(a, draft, current().p.request) }
    for (const el of document.querySelectorAll('.dining input,.dining select')) {
      const k = fieldKey(el)
      if (!Object.hasOwn(values, k)) continue
      if (el.type === 'radio') el.checked = values[k] === el.value
      else if (el.type === 'checkbox') el.checked = values[k]
      else if (el.tagName !== 'SELECT' || [...el.options].some((o) => o.value === values[k]))
        el.value = values[k]
      if (el.closest('details')) el.closest('details').open = true
    }
    updatePartySummary(a)
  }
  function budgetInput(a) {
    const count = num('adults') + num('children')
    const amount = num('budget')
    const each = document.querySelector('[name=budget-basis]:checked')?.value === 'each'
    const unit = val('budgetCurrency') || currency(a)
    const total = each ? amount * count : amount
    const fx = conversion(a, unit)
    let local = unit === currency(a) ? total : fx ? total / fx.rate : null
    // A rounded foreign display is not a new budget. Preserve the original
    // amount when reopening the form or editing only unrelated preferences.
    if (a.budget && total && local != null && unit === a.budgetCurrency && !current().p.request?.amount &&
        draftFor(a)?.value.budget == null && each === !!a.per) {
      local = each ? a.budget * count / a.count : a.budget
    }
    return { count, each, unit, total, fx, local }
  }
  function updatePartySummary(a) {
    const output = document.getElementById('party-summary')
    if (!output || !a) return
    const { count, each, unit, total, fx, local } = budgetInput(a)
    const quote = document.getElementById('budget-rate')
    if (quote) {
      quote.parentElement.hidden = !num('budget')
      const to = unit === currency(a) ? preferred() : unit
      quote.hidden = to === currency(a) || to === '?'
      figures.write(quote,quote.hidden ? '' : rateLabel(a, to, unit === to ? fx : conversion(a, to)),'odometer')
      quote.dataset.rate = fx?.rate ?? ''
    }
    const invalidParty = !count || count > 1000 || document.querySelector('.party-count input:invalid')
    const invalidBudget = document.getElementById('dn-budget').matches(':invalid') || +val('budget') > 9999999
    const summary = invalidParty ? t('用餐人数须为 1 至 1000 的整数','Enter a party size from 1 to 1000')
      : invalidBudget ? t('请检查预算金额','Check the budget amount')
      : total && unit === '?' ? t('请确认预算币种','Confirm the budget currency')
      : count + t(' 人', count === 1 ? ' guest' : ' guests') +
        (total ? t(' · 整桌预算 ', ' · Total ') + money(total, unit) +
          (fx ? ' ≈ ' + fmt(a, local) : '') +
          (!each && count > 1 ? t(' · 人均约 ', ' · ≈ ') + money(moneyShare(total,count,unit), unit) + t('', ' each') : '')
          : t(' · 预算不限',' · No budget limit'))
    // Show the current order alongside the draft budget. Do not treat an
    // unpriced item, a missing conversion or an empty table as zero spend.
    const bill=diningSummary(invalidParty ? a : {...a,count})
    const show=total>0 && local>0 && Number.isFinite(local) && !invalidParty && !invalidBudget &&
      unit!=='?' && bill.state!=='empty'
    const unknown=bill.state==='unknown'
    const over=show && !unknown && Math.round(bill.total*100)>Math.round(local*100)
    const detail=show ? [
      unknown?'':bill.label+' '+bill.value,
      bill.missing ? bill.missing+t(' 道待询价',' unpriced') : '',
      over ? t('超出 ','Over by ')+fmt(a,bill.total-local) : '',
    ].filter(Boolean).join(' · ') : ''
    if(output.dataset.summary===summary && output.dataset.detail===detail)return
    output.dataset.summary=summary
    output.dataset.detail=detail
    output.classList.toggle('budget-alert',over || !!(invalidBudget || invalidParty))
    // Guests, table budget, conversion and per-person share can all change
    // in the same edit. Keep them separate, including on a wrapped line.
    const fields=text=>text.split(/( · | ≈ )/).map((part,n)=>n%2 ? part :
      '<span data-figure-mode="slide">'+esc(part)+'</span>').join('')
    const valid=!invalidParty && !invalidBudget && unit!=='?'
    const meter=detail && !unknown ? '<span class="budget-meter" aria-hidden="true" style="--spent:'+
      Math.min(100,100*bill.total/local)+'%"></span>' : ''
    motion.sync(output,'<span>'+(valid ? fields(summary) : esc(summary))+'</span>'+
      (detail?'<small>'+fields(detail)+'</small>':'')+meter,{track:false})
  }
  // Complete the current task without leaving a consumed preview on Back.
  function returnToTable(a) {
    for (let i = historyV2.length - 2; i >= 0; i--) {
      const page = historyV2[i]
      if (page.p.table !== a.id) break
      if (page.id === 'T01' && !page.p.resize) {
        historyV2.splice(i + 1)
        s.active = a.id
        return render(page.y || 0)
      }
      if (!['T02', 'T03', 'T05'].includes(page.id)) break
    }
    while (
      historyV2.length > 1 &&
      ['T02', 'T03', 'T05'].includes(current().id) &&
      current().p.table === a.id
    )
      historyV2.pop()
    if (historyV2.length === 1 && ['T02', 'T03', 'T05'].includes(current().id))
      return root('T01', { table: a.id })
    const y = current().y || 0
    go('T01', { table: a.id })
    historyV2.at(-2).y = y
  }
  pages.T02 = (p) => {
    const a = active(p)
    if (!mutable(a)) return empty()
    const profile = !isOwner(a) ? {} : s.profile
    const usual = !a.budgetSet && !a.budget ? Math.max(0, +profile.budget || 0) : 0
    const stored = usual ? profile.budgetCurrency || preferred() : a.budgetCurrency || currency(a)
    const fx = conversion(a, stored)
    // Saved table totals are always in the venue currency. A profile or draft
    // instead contains the original amount, which must keep its own unit.
    const unit = (usual || fx) ? stored : currency(a)
    const pendingUnit = p.request?.amountCurrency || draftFor(a)?.value.budgetCurrency
    const units = pendingUnit === '?' ? ['?',...enjoyRates.codes] :
      [...new Set([currency(a),preferred(),unit,pendingUnit].filter(code=>enjoyRates.codes.includes(code)))]
    const hasRequest = p.request?.mild || draftFor(a)?.value.request || a.request
    const requestField = isOwner(a) ? field(t('其他要求', 'Other requests'), 'request', a.request) : ''
    return wrap(
      t('手动配置', 'Meal preferences'),
      tableCover(a,a.items.length ? t('保留已选的 ' + a.items.length + ' 道菜', 'Keeping your picks · ' + a.items.length) : '') +
        (isOwner(a) ? (
        pair(
          headcount(t('成人', 'Adults'), 'adults', a.count - (a.children || 0)),
          headcount(t('儿童', 'Children'), 'children', a.children || 0),
        ) +
        pair(
          field(
            t('预算', 'Budget') + (units.length > 1 ? '' : ' · ' + currency(a)),
            'budget',
            usual ||
              +((a.per ? a.budget / a.count : a.budget) * (fx?.rate ?? 1)).toFixed(2) ||
              '',
            'number',
            'min="0" step="any" inputmode="decimal" placeholder="' + t('不限', 'No limit') + '"',
          ),
          '<fieldset class="budget-basis"><legend>' +
            t('计价方式', 'Budget basis') +
            '</legend><div>' +
            ['all', 'each']
              .map(
                (k) =>
                  '<label><input type="radio" name="budget-basis" value="' +
                  k +
                  '" ' +
                  ((k === 'each') === !!(usual || a.per) ? 'checked' : '') +
                  '><span>' +
                  (k === 'each' ? t('人均', 'Per person') : t('总额', 'Total')) +
                  '</span></label>',
              )
              .join('') +
            '</div></fieldset>',
        ) +
        '<div id="party-summary" role="status"></div>' +
        (units.length > 1
          ? '<div class="budget-unit" hidden>' + select(t('预算币种', 'Budget currency'), 'budgetCurrency', unit,
              units.map(code => [code, code === '?' ? t('请选择币种','Choose currency') : code])) +
            '<small id="budget-rate"></small></div>'
          : '')
        ) : note(t('人数和预算由发起人设置。', 'The host sets party size and budget.'))) +
        '<section class="meal-restrictions">' + field(
          t('过敏、忌口与限制', 'Allergies and restrictions'),
          'limit',
          !isOwner(a) ? a.memberLimits?.[actor(a)] : (a.localLimit ?? profile.avoid),
          'text', 'placeholder="' + t('如花生过敏、不吃海鲜', 'e.g. peanut allergy, no seafood') + '"',
        ) +
        (risk(a) ? note(risk(a)) : '') +
        (hasRequest ? requestField : '') +
        '<details class="meal-extras"><summary>' +
        (isOwner(a) && s.people.length
          ? t('同行人、口味和其他要求', 'Guests, taste and requests')
          : t('口味、食量和其他要求', 'Taste, appetite and requests')) +
        '</summary>' +
        (isOwner(a) && s.people.length
          ? block(
              '<strong>' +
                t('同行人', 'Companions') +
                '</strong><small>' +
                t('档案仅用于本次搭配。', 'For this suggestion only. Profiles stay private.') +
                '</small>' +
                s.people.map((x, n) => check(x.name, 'person' + n, a.party?.includes(x.id))).join(''),
            )
          : '') +
        (isOwner(a) ? select(
          t('食量', 'Appetite'),
          'size',
          a.size ||
            (/少|small/i.test(profile.appetite) ? 0.75 : /多|large/i.test(profile.appetite) ? 1.5 : 1),
          [
            [0.75, t('少量', 'Small')],
            [1, t('正常', 'Regular')],
            [1.5, t('偏多', 'Large')],
          ],
        ) +
        field(t('场合', 'Occasion'), 'occasion', a.occasion ?? profile.occasion) : '') +
        field(t('口味', 'Taste'), 'taste', !isOwner(a) ? a.guestTaste : (a.taste ?? profile.taste)) +
        field(t('饮食目标', 'Goal'), 'goal', !isOwner(a) ? a.guestGoal : (a.goal ?? profile.goal)) +
        (hasRequest ? '' : requestField) +
        (s.offline ? '' : actions(
          a.items.length ? button(t('只检查现有搭配', 'Review current picks'), 'suggest', [true]) : '',
          button(t('仅保存条件', 'Save preferences'), 'prefs'),
        )) +
        '</details></section>' +
        dock(s.offline
          ? main(t('仅保存条件', 'Save preferences'), 'prefs')
          : main(t('预览一套搭配', 'Preview suggestion'), 'suggest')),
    )
  }
  function preferences(a) {
    if (!isOwner(a)) return {
      memberLimits: { ...a.memberLimits, [actor(a)]: val('limit') },
      guestTaste: val('taste'), guestGoal: val('goal'),
    }
    for (const k of ['adults', 'children', 'budget']) {
      const input = document.getElementById('dn-' + k)
      if (!input.checkValidity() || input.valueAsNumber > 9999999) {
        input.focus()
        toast(
          k === 'budget'
            ? t('预算请填非负金额', 'Enter a nonnegative budget')
            : t('人数请填非负整数', 'Enter a whole number of diners'),
        )
        return false
      }
    }
    const kids = Math.floor(num('children')),
      count = kids + Math.floor(num('adults'))
    if (!count || count > 1000) {
      toast(t('请填写实际人数', 'Enter the party size'))
      return false
    }
    const people = s.people.filter((_, n) => yes('person' + n))
    const { each, unit, total, fx, local } = budgetInput(a)
    if (total && unit === '?') {
      document.getElementById('dn-budgetCurrency')?.focus()
      return toast(t('请确认预算币种','Confirm the budget currency'))
    }
    if (total && (local == null || !Number.isFinite(local))) {
      updatePartySummary(a)
      return toast(t('汇率不可用，请用 ', 'Rate unavailable. Enter your budget in ') + currency(a) +
        t(' 填写预算。', '.'))
    }
    if (total && fx && +document.getElementById('budget-rate')?.dataset.rate !== fx.rate) {
      updatePartySummary(a)
      return toast(t('汇率已更新，请核对预算。', 'The exchange rate changed. Check the budget.'))
    }
    const budget = total ? +local.toFixed(2) : 0
    if (total && !budget) return toast(t('预算换算后过小，请核对金额。', 'Budget too small after conversion. Check the amount.'))
    const values = {
      count,
      children: kids,
      budgetSet: true,
      per: each,
      budgetCurrency: unit === '?' ? currency(a) : unit,
      budget,
      size: num('size'),
      occasion: val('occasion'),
      taste: val('taste'),
      goal: val('goal'),
      localLimit: val('limit'),
      limit: [val('limit'), ...people.map((x) => x.avoid)].filter(Boolean).join('、'),
      party: people.map((x) => x.id),
      request: val('request'),
    }
    return values
  }
  // Compare user decisions, excluding render IDs, preview explanations and implicit defaults.
  const samePicks = (left, right) => {
    const selection = items => items.map(i => [i.dish, i.spec || '', i.note || '', i.price, i.qty,
      i.locked !== false, !!i.estimated, i.actor || ''])
    return JSON.stringify(selection(left)) === JSON.stringify(selection(right))
  }
  function samePreferences(a, values) {
    if (!values) return true
    const defaults = {
      count: 2, children: 0, per: false, budgetCurrency: currency(a), budget: 0,
      size: /少|small/i.test(s.profile.appetite) ? .75 : /多|large/i.test(s.profile.appetite) ? 1.5 : 1,
      party: [], localLimit: a.limit ?? s.profile.avoid, memberLimits: {},
      taste: s.profile.taste, goal: s.profile.goal, occasion: s.profile.occasion,
    }
    return Object.keys(values).every(k => {
      if (k === 'budgetSet' || k === 'limit') return true
      if (k === 'memberLimits') return (a.memberLimits?.[actor(a)] || '') === values[k][actor(a)]
      return JSON.stringify(a[k] ?? defaults[k] ?? '') === JSON.stringify(values[k])
    })
  }
  function commitPreferences(a, values) {
    if (!values) return
    if (samePreferences(a, values)) return clearDraft(a)
    Object.assign(a, values)
    clearDraft(a)
    if (isOwner(a)) {
      const plan = s.plans.find(plan => plan.table === a.id)
      if (plan) {
        plan.count = a.count
        plan.party = [...(a.party || [])]
      }
    }
    a.riskChecked = false
    if (a.status === 'confirmed') {
      a.status = 'draft'
      a.recheck = true
    }
  }
  function target(a) {
    return Math.max(1, Math.ceil((a.count - (a.children || 0) * 0.5) * (a.size || 1)))
  }

  // Only use confirmed feedback. A table shared with other people must never
  // explain a recommendation by disclosing whose private profile it came from.
  function rank(a, d, request) {
    const reasons = []
    let score = 0
    const add = (n, zh, en) => {
      score += n
      if (n > 0) reasons.push(t(zh, en))
    }
    const prefs = a.guestView
      ? [a.guestTaste]
      : [a.taste ?? s.profile.taste, s.profile.style, ...companions(a).map((x) => x.taste)]
    const text = descriptor(d)
    const likes = words(prefs.join(' ')).filter((x) => !/^不|讨厌|avoid|dislike/.test(x))
    if (likes.some((x) => text.includes(x))) add(8, '符合本桌口味', 'Matches a taste preference')
    if (words(request).some((x) => text.includes(x) && x.length > 1))
      add(12, '符合这次要求', 'Matches this request')
    if (!a.guestView && !a.shared) {
      const affinity = journal.affinity?.(d) || 0
      const preference = agentTools.memory.preference(d)
      if (preference<0) return null
      if (preference>0) add(6,'符合口味选择','Matches taste selection')
      if (affinity < 0) return null
      if (affinity > 0) {
        score += affinity * 4
        reasons.unshift(menuPickReason(d) || t('你吃过不止一次', 'You’ve had this more than once'))
      }
      if (s.favDishes.includes(d.id)) {
        score += 4
        if (!affinity) reasons.push(t('你收藏过这道菜', 'You saved this dish'))
      }
    }
    const goal = [request, a.guestView ? a.guestGoal : (a.goal ?? s.profile.goal)].join(' ')
    if (/减脂|低热量|light|lean|calorie/i.test(goal) && d.kcal != null)
      add(Math.max(0.1, 9 - d.kcal / 100), '参考每份热量估算', 'Based on estimated calories per serving')
    if (/增肌|蛋白|protein|muscle/i.test(goal) && d.protein != null)
      add(Math.min(10, d.protein / 4), '参考蛋白质估算', 'Based on estimated protein')
    if (d.signature) {
      if (store(d.store)?.guide) add(2,'ENJOY 推荐','ENJOY pick')
      else add(2, '本店招牌', 'House specialty')
    }
    if (/聚餐|家庭|group|family/i.test(a.occasion) && /小食|招牌|主菜/.test(text))
      add(2, '适合分食', 'Easy to share')
    if (
      /清淡|不辣|mild|non.spicy/i.test(prefs.join(' ') + request) &&
      /辣|chilli|spicy|sambal/.test(text)
    )
      return null
    return {
      d,
      score,
      reason: reasons.slice(0, 2).join(' · ') || (store(d.store)?.scan && scanFlow.style(d)?.flavour) || t('按现有菜单补足份数', 'Adds a serving from this menu'),
    }
  }
  // A deliberate unlock lets a new proposal replace a simple manual pick.
  // Never lose a note, a configured dish or an item already discussed with staff.
  const canReplan = (a,i) => i.locked===false && !i.note && !i.spec && i.price!=null &&
    dish(i.dish) && !dish(i.dish).kind && !quantity(a.told || [],i) && !quantity(a.served || [],i)
  function proposal(a, request = '', review = false) {
    const cheaper = /便宜|省|cheap|less expensive/i.test(request)
    const more = /加一|再加|多一|more|another/i.test(request)
    const less = /少一|减一|删|remove|one less/i.test(request)
    const previous = a.preview || a.items
    const swap = !!a.preview && /换一道|swap/i.test(request) && !more && !less
    const excluded = !!a.blockedByRequest || (restrictionRequest(request) && !restrictions(a))
    a.blockedByRequest = excluded
    // Keep existing items visible for explicit review when a restriction changes.
    const base = copy(
      review
        ? a.items
        : excluded || restrictions(a)
          ? previous
          : previous.filter((i) => !canReplan(a,i) || more || less || swap),
    )
    const candidates = menuFor(a.store)
      .filter(
        (d) =>
          d.store === a.store &&
          !d.kind &&
          !d.soldOut &&
          d.price != null &&
          !base.some((i) => i.dish === d.id),
      )
      .map((d) => rank(a, d, request))
      .filter(Boolean)
    const retry = !request && a.preview
    const priority = (x) => x.score - (retry && previous.some((i) => i.dish === x.d.id) ? 25 : 0)
    const role = d => d?.menuRole || d?.category
    const mainDish = d => ['主食','主菜','海鲜'].includes(role(d))
    const needsMain = !base.some(i => mainDish(dish(i.dish)))
    candidates.sort((x, y) =>
      cheaper
        ? x.d.price - y.d.price
        : priority(y) - priority(x) || (needsMain ? Number(mainDish(y.d)) - Number(mainDish(x.d)) : 0),
    )
    // The budget is a ceiling. Break ties in menu order until the diner asks to spend less.
    // A low price alone should never turn a dinner for two into tea and soup.
    // Keep manual picks, promote a main first and leave drinks for explicit requests.
    if (!review && !more && !less && !/饮料|饮品|喝|drink|beverage/i.test(request)) {
      const firstMain = needsMain ? candidates.find(x => mainDish(x.d)) : null
      const hasStaple=role(firstMain?.d)==='主食' || base.some(i=>role(dish(i.dish))==='主食')
      const share=hasStaple && (a.count===2 || /约会|聚餐|date|group/i.test(a.occasion || '')) &&
        !/一人一|各点|每人一|两份主食|separate mains|one main each/i.test(request)
      const tier = x => x===firstMain ? 0 : role(x.d)==='饮品' ? 3 :
        share && role(x.d)==='小食' ? .5 :
        role(x.d)==='汤品' && !x.d.signature ? 2 :
        share && role(x.d)==='主食' && ![x.d.name,x.d.en].filter(Boolean).some(n=>request.toLowerCase().includes(n.toLowerCase())) ? 2 : 1
      candidates.sort((x,y) => tier(x) - tier(y))
    }
    const portions = (arr) => arr.reduce((n, i) => n + i.qty, 0)
    if (less && !review && !excluded) {
      const i = base.findLastIndex(x=>canReplan(a,x))
      if (i >= 0) base.splice(i, 1)
    }
    // Replace just one suggested line, preserving its position and quantity.
    // If nothing fits, keep the original rather than silently removing it.
    const index = swap ? base.findLastIndex(i=>canReplan(a,i)) : -1
    const desired = more ? portions(base) + 1 : target(a)
    if (!review && !restrictions(a) && !excluded && !less)
      for (const { d, reason } of candidates) {
        if (swap ? index < 0 : portions(base) >= desired) break
        if (manualVariant(d) || sameVariant(d,base)) continue
        if (swap && role(d) === '饮品') continue
        const item = {
          ...menuItem(d),
          locked: false,
          suggested: true,
          reason: cheaper ? t('优先选择低价单品', 'Prioritised lower prices') :
            role(d)==='小食' && base.some(i=>role(dish(i.dish))==='主食')
              ? t('已有主食，配一道小食','A side to complement your main') : reason,
        }
        const items = [...base]
        if (swap) item.qty = base[index].qty
        items[swap ? index : items.length] = item
        if (a.budget && bill({...a,items}) > a.budget) continue
        if (swap) { base[index] = item; break }
        base.push(item)
      }
    a.preview = base
    a.review = review
    a.requested = request
    a.snapshot = JSON.stringify(a.items)
    a.previewGuest = !!a.guestView
    a.previewRestrictions = restrictions(a)
  }
  // A chat suggestion uses the same cost, dietary and locking rules as T03.
  // Never create a table during conversation or write a plan on dismissal.
  window.chatMeal = (task, text, previous) => {
    const {venue, a, request} = task
    if (!venue || (a && (!canManageTable(a) || hasDiningDraft(a)))) return
    const working = a ? copy(a) : tableDraft(venue.id)
    const budget = enjoyRates.budgetValue(request,currency(working),working)
    if (budget == null) return
    if (restrictions(working) || restrictionRequest(text) || request.mild || request.restriction) return
    applyMealRequest(working, request)
    if (request.children != null) working.children = Math.min(working.count, request.children)
    if ((working.children || 0) > working.count || working.party?.length > working.count) return
    if (a && a.per && a.budget && !request.amount) working.budget = a.budget * working.count / a.count
    const swap = /换一道|swap/i.test(text)
    const retry = /换一套|try again/i.test(text)
    const adjust = swap || retry || /加一|再加|多一|少一|减一|more|another|one less|remove/i.test(text)
    // If a guest changed the order between messages, start from the live table.
    working.preview = adjust && previous?.store === working.store && previous.tableId === a?.id &&
      previous.isCurrent() ? copy(previous.preview) : null
    const prior = working.preview
    proposal(working, retry ? '' : text)
    if (!working.preview.length) return
    const unchanged = (swap || retry) && prior && samePicks(working.preview,prior)
    const summary = diningSummary({...working, items:working.preview})
    const snapshot = a && guardState(a)
    // Snapshot menu prices separately so locked dishes can retain user-corrected prices.
    const menuState = () => JSON.stringify(working.preview.map(i => {
      const d = dish(i.dish)
      return d && [d.store, d.price, d.soldOut]
    }))
    const menuSnapshot = menuState()
    const excess=working.budget ? Math.max(0,summary.total-working.budget) : 0
    const short=working.preview.reduce((n,i)=>n+i.qty,0)<target(working)
    let consumed = false
    const isCurrent = () => !consumed && validPreview(working) &&
      (!a || (table(a.id)===a && a.store===working.store && a.shared===working.shared &&
        guardState(a)===snapshot && canManageTable(a) && !hasDiningDraft(a))) &&
      enjoyRates.budgetValue(request,currency(working),a || working) === budget && menuState() === menuSnapshot
    const open = direct => {
      if (!isCurrent()) {
        if (!assistant.open) toast(t('这套建议已失效，请重新搭配。','Request a new suggestion.'))
        return false
      }
      consumed = true
      const source = a || newTable(venue.id)
      working.id = source.id
      working.chatRequest = request
      working.pendingPrefs = {count:working.count, children:working.children || 0, budget:working.budget, per:!!working.per,
        ...(working.occasion ? {occasion:working.occasion} : {}),
        ...(working.requestedTime ? {requestedTime:working.requestedTime} : {}),
        budgetSet:!!working.budgetSet, budgetCurrency:working.budgetCurrency || currency(working)}
      if (direct) applyPreview(source,working)
      else showPreview(source,working)
      return true
    }
    const apply = !excess && !summary.uncertain && !working.blockedByRequest ? () => open(true) : null
    return {store:working.store, tableId:a?.id, preview:working.preview, count:working.count, summary,
      show:() => open(false), apply, isCurrent, unchanged, excess, short}
  }
  function validPreview(a) {
    return a.preview && a.previewRestrictions === restrictions(a) && a.previewGuest === !!a.guestView &&
      JSON.stringify(a.items) === a.snapshot
  }
  // Both explicit actions commit exactly the displayed picks as one undo step.
  function applyPreview(original, a) {
    if (samePicks(original.items, a.preview) && samePreferences(original, a.pendingPrefs)) {
      clearDraft(original)
    } else {
      if (!edit(original, t('应用搭配', 'Applied suggestion'))) return
      if (a.pendingPrefs && isOwner(original)) {
        const before = Object.fromEntries(Object.keys(a.pendingPrefs).map(k => [k, original[k] ?? null]))
        original.undo[0] = { undoKind:'suggestion', items: original.undo[0], ...before }
      }
      commitPreferences(original, a.pendingPrefs)
      original.items = copy(a.preview)
      original.preview = null
    }
    // Returning to an existing table may render in place without calling go().
    if (assistant.open) assistant.close()
    if (current().id === 'T01' && current().p.table === original.id) return render(0)
    return returnToTable(original)
  }
  function mealDifferences(original,preview) {
    if (!original.items.length) return ''
    const unique=new Map([...original.items,...preview.items].map(i=>[key(i),i]))
    const changes=[...unique.values()].map(item=>{
      const before=quantity(original.items,item),after=quantity(preview.items,item)
      if (before===after) return ''
      const title=[name(item),item.spec,item.note].filter(Boolean).join(' · ')
      return '<div><span>'+esc(title)+'</span><b data-figure-mode="slide">'+before+' → '+after+'</b></div>'
    }).filter(Boolean)
    return changes.length ? '<details class="meal-changes"><summary data-figure-mode="pop">'+
      t(changes.length+' 道菜有变化',changes.length+(changes.length===1?' dish changed':' dishes changed'))+
      '</summary>'+changes.join('')+'</details>' : ''
  }

  pages.T03 = (p) => {
    const source = active(p)
    if (!mutable(source)) return empty()
    if (!previews.has(p)) previews.set(p, { working: { ...copy(source), preview: null }, guard: guardState(source) })
    const a = previews.get(p).working
    if (preparing.has(p)) {
      return wrap(t('搭配预览', 'Suggested meal'),
        '<section class="meal-preparing" role="status"><div class="scan-scene">' +
        scanFlow.drawing('bowl') + '</div><h2 class="working-label">' +
        t('正在搭配这一桌','Putting your meal together') + '</h2><small>' +
        esc(place(a)) + ' · ' + a.count + t(' 人', a.count === 1 ? ' guest' : ' guests') +
        (a.budget ? t(' · 预算 ', ' · Budget ') + money(a.budget,currency(a)) : '') +
        '</small></section>')
    }
    if (!a.preview || a.previewGuest !== !!a.guestView || a.previewRestrictions !== restrictions(a)) {
      a.preview = null
      proposal(a)
    }
    const temp = { ...a, items: a.preview },
      portions = temp.items.reduce((n, x) => n + x.qty, 0)
    if (!temp.items.length) {
      const limited = risk(temp) || a.blockedByRequest
      const available = menuFor(a.store).length>0
      return wrap(
        t('搭配预览', 'Suggested meal'),
        '<h2>' +
          t('还没有选定菜品', 'No dishes selected') +
          '</h2>' +
          note(
            limited
              ? t(
                  '这桌有饮食限制。请先向店员核对食材、做法和交叉接触风险，再手动选菜。',
                  'Check ingredients, preparation and cross-contact with staff before selecting dishes.',
                )
              : available
                ? t(
                    '当前没有符合条件的自动搭配。可以自己选菜或调整条件。',
                    'No automatic match. Choose dishes or adjust preferences.',
                  )
                : t('这家店还没有可用菜单。', 'This place has no menu yet.'),
          ) +
          (limited ? link(t('帮我问店员', 'Ask staff'), 'X05', p, 'main') : '') +
          link(
            available ? t('自己选菜', 'Choose dishes') : t('拍菜单', 'Scan menu'),
            available ? 'D01' : 'X03',
            { store: a.store, forTable: a.id },
          ) +
          link(t('改条件', 'Preferences'), 'T02', p) +
          link(t('返回这一桌', 'Back to table'), 'T01', p),
      )
    }
    return wrap(
      t('搭配预览', 'Suggested meal'),
      tableCover(temp,'','preview-place') + mealOverview(temp) + mealDifferences(source,temp)+
        '<small class="preview-hint">' + t('预览不会改动这一桌', 'Preview only. Your picks stay unchanged.') + '</small>' +
        '<div class="preview-stack">' +
        (a.requested ? `<div class="d-chat">${esc(a.requested)}</div>` : '') +
        (a.blockedByRequest
          ? note(
              t(
                '请先在搭配条件中填写饮食限制。本次未自动加菜。',
                'Enter restrictions in Preferences first. No dishes were added.',
              ),
            )
          : '') +
        (risk(temp)
          ? note(
              risk(temp) +
                ' ' +
                (p.checking
                  ? t('这是待核实的组合，还未加入这一桌。', 'This combination is for review only.')
                  : t('未自动添加未经核实的菜。', 'No unverified dishes were added.')),
            )
          : '') +
        temp.items
          .map((i, n) =>
            block(
              previewLine(a, i) +
                (i.suggested && !i.reason && !a.guestView ? '' : '<small class="pick-reason">' +
                  esc(i.suggested ? a.guestView ? t('本桌搭配建议','Table suggestion') : i.reason :
                    t('你选的', 'Your pick')) + '</small>') +
                '<div class="d-controls">' + stepper(i,n,'previewQty',sgGuide.portion(dish(i.dish),i.qty,i.spec||'').quantity) +
                  button(t('换一道','Replace'),'previewSwap',[n],'link')+
                  '<button type="button" class="d-btn preview-lock '+(i.locked!==false?'d-locked':'d-link')+
                  '" aria-pressed="'+(i.locked!==false)+'" aria-label="'+(i.locked!==false?t('已锁定','Locked'):t('锁定','Lock'))+
                  '" onclick="diningAction([&quot;previewLock&quot;,'+n+'])">'+icon(i.locked!==false?'lock':'unlock')+'</button></div>',
              'preview-' + (i.motionId ??= uid()),
            ),
          )
          .join('') +
        (portions < target(a)
          ? note(t('还未配足。可调整预算、手选规格或补菜。', 'Below target. Adjust budget or add dishes.'))
          : '') +
        '<small class="portion-note"><span data-figure-mode="count">' + esc(energyFor(temp.items,temp.count).label)+'</span> · '+
          t('份量请向店员确认。','Confirm portions with staff.') + '</small>' +
        field(t('还想怎么调整？', 'What would you change?'), 'adjust') +
        actions(
          button(t('调整', 'Adjust'), 'adjust'),
          button(t('重新搭配', 'Try again'), 'again'),
          link(t('改条件', 'Preferences'), 'T02', p),
        ) +
        '</div><div class="sticky d-bar preview-bar">' +
          '<div><small>' + (estimate(temp).uncertain ? t('已知小计','Known subtotal') : t('预计消费','Estimate')) +
          '</small><strong data-value>' + diningSummary(temp).value + '</strong></div>' +
          link(t('返回这一桌', 'Back to table'), 'T01', p, 'link') +
          main(t('用这套搭配', 'Use this selection'), 'apply') + '</div>',
    )
  }
  // Only record prices the diner has explicitly checked. An untouched or
  // cleared field stays unknown. Use the table's own rules and currency.
  const canQuote=a=>mutable(a) && isOwner(a) && !a.shared && !a.pending && !a.guestView
  function priceSheet(a){
    if(!canQuote(a))return
    const missing=estimate(a).missing
    if(!missing.length)return
    const origin=current(), guard=guardState(a)
    const whole=moneyScale(currency(a))===1
    const rows=missing.map((item,n)=>{
      const nameText=sgGuide.chosenName(item)||name(item)
      const size=sgGuide.portion(dish(item.dish),item.qty,item.spec)
      const detail=[size.quantity||item.qty+t(' 份',item.qty===1?' serving':' servings'),size.spec,item.note].filter(Boolean).join(' · ')
      return '<label class="price-input">'+(itemImage(item)?'<span class="mini-art">'+pic(itemImage(item),'')+'</span>':'')+
        '<span class="grow"><b>'+esc(nameText)+'</b><small>'+esc(detail)+'</small></span>'+
        '<input type="number" min="0" max="9999999" inputmode="'+(whole?'numeric':'decimal')+'" step="'+(whole?'1':'0.01')+'" '+
          'aria-label="'+esc(t('单价 ','Unit price ')+nameText)+'" aria-describedby="price-warning" placeholder="'+t('待询价','Unknown')+
          '" data-quote="'+n+'"></label>'
    }).join('')
    journey.sheet(t('补单价','Add missing prices'),
      '<div class="task-body"><div class="receipt-venue"><b>'+esc(place(a))+'</b><span>'+esc(currency(a))+'</span></div>'+
      rows+'<p id="price-warning" role="status"></p></div>'+
      '<footer><output aria-live="polite"></output><button class="primary" disabled>'+t('保存单价','Save prices')+'</button></footer>',
      'price-sheet',panel=>{
        const inputs=[...panel.querySelectorAll('input')]
        const warning=panel.querySelector('#price-warning'),save=panel.querySelector('.primary')
        const output=panel.querySelector('output')
        function calculate(){
          const changes=new Map()
          let invalid=false
          inputs.forEach((el,n)=>{
            const v=el.valueAsNumber
            const bad=!el.validity.valid || (el.value!=='' &&
              (!Number.isFinite(v) || (whole ? !Number.isInteger(v) : Math.round(v*100)/100!==v)))
            el.setAttribute('aria-invalid',String(bad))
            if(bad) invalid=true
            else if(el.value!=='')changes.set(missing[n],v)
          })
          const result=diningSummary({...a,items:a.items.map(item=>
            changes.has(item)?{...item,price:changes.get(item)}:item)})
          const problem=whole?t('请输入非负整数','Enter a nonnegative whole number'):
            t('单价不能为负，最多两位小数。','Use nonnegative prices with up to two decimals.')
          warning.textContent=invalid?problem:t('仅用于这一桌。留空的菜不计入小计。','For this table only. Blank prices stay out of the subtotal.')
          warning.classList.toggle('risk-text',invalid)
          motion.sync(output,'<small>'+esc(result.label)+'</small><strong data-value>'+esc(invalid?'—':result.value)+'</strong>',{track:false})
          save.disabled=invalid || !changes.size
          return changes
        }
        panel.oninput=calculate
        save.onclick=()=>{
          if(current()!==origin || !canQuote(a) || table(a.id)!==a || guardState(a)!==guard ||
            missing.some(i=>!a.items.includes(i))){
            picker.close()
            render()
            return toast(t('这桌菜已变化，请重新核对','The table changed. Please review it.'))
          }
          const changes=calculate()
          if(save.disabled || !edit(a,t('补单价','Added missing prices')))return
          for(const [item,price] of changes){
            item.price=price
            if(dish(item.dish)?.kind==='market')item.optionsChosen={...item.optionsChosen,market:String(price)}
          }
          const snapshot=a.undo[0]
          picker.close()
          render()
          toast(t('已更新本桌费用','Table estimate updated'),()=>{
            if(mutable(a) && table(a.id)===a && snapshot===a.undo[0])handleTable('undo',null,null,a)
          })
        }
        calculate()
      })
  }
  function splitSheet(a){
    const e=estimate(a)
    if(e.uncertain || !a.items.length || !e.total)return
    const scale=moneyScale(currency(a))
    const units=e.total/(100/scale)
    let count=Math.max(1,Math.min(1000,Math.round(a.count)||1))
    journey.sheet(t('平摊预估','Split estimate'),
      '<div class="task-body"><div class="receipt-venue"><b>'+esc(place(a))+'</b><span>'+esc(fmt(a,e.total/100))+'</span></div>'+
      '<div class="split-counter">'+ib('minus',t('减少分摊人数','One fewer payer'),'')+
      '<div><b data-value></b><small>'+t('人平摊','paying')+'</small></div>'+
      ib('plus',t('增加分摊人数','One more payer'),'')+'</div>'+
      '<output aria-live="polite"></output><p>'+t('只做估算，不改变用餐人数或服务费。','This estimate keeps the original guest count and charges.')+'</p></div>'+
      '<footer><button class="primary" onclick="picker.close()">'+t('完成','Done')+'</button></footer>',
      'split-sheet',panel=>{
        const [minus,plus]=panel.querySelectorAll('.split-counter button')
        const value=panel.querySelector('.split-counter b')
        const update=delta=>{
          count+=delta
          minus.disabled=count<=1
          plus.disabled=count>=1000
          figures.write(value,count)
          const share=Math.floor(units/count), extra=units-count*share
          const group=(n,c)=>'<div><span>'+esc(n+t(' 人',n===1?' person':' people')+t('，每人',' · each'))+'</span>'+
            '<strong>'+esc(fmt(a,c/scale))+'</strong></div>'
          motion.sync(panel.querySelector('output'),(extra?group(extra,share+1):'')+group(count-extra,share),{track:false})
        }
        minus.onclick=()=>update(-1)
        plus.onclick=()=>update(1)
        update(0)
      },t('关闭','Close'))
  }
  function excludedNames(items){
    return combinedLines(items).map(i=>name(i)+(i.qty>1?' × '+i.qty:'')).join(t('、',', '))
  }
  function billCard(a, e, breakdown, previous = null, lines = combinedLines(a.items)) {
    const bill = diningSummary(a)
    const priced = bill.state === 'estimate' || bill.state === 'partial'
    const fx = conversion(a)
    const budget = a.budget || 0
    const remaining = Math.round((budget - bill.total) * 100) / 100
    const comparison = previous && priced && resizeCosts(previous, a, bill)
    const amount = comparison || '<div class="bill-amounts"><div><strong class="d-hero"' +
      (previous ? ' data-figure-mode="slide" data-figure-key="resize-total"' : '') + '>' + esc(bill.value) +
      '</strong>' + (priced ? converted(a, bill.total) : '') + '</div>' +
      (priced && !bill.uncertain && a.count
        ? '<div class="bill-share"><span>' + t('人均', 'Per person') + '</span> <strong>' +
          fmt(a, perPerson(bill.total, a)) + '</strong>' + converted(a, perPerson(bill.total,a)) + '</div>' : '') + '</div>'
    const compare = !budget || !priced ? '' : '<div class="bill-budget">' +
      '<span data-figure-mode="slide">' + t('预算 ', 'Budget ') + fmt(a, budget) + '</span>' +
      (remaining < 0 ? '<strong class="over-budget">' +
        (bill.uncertain ? t('已知费用超出预算 ', 'Known costs over budget by ') : t('超出 ', 'Over by ')) +
        fmt(a, -remaining) + '</strong>' : bill.uncertain ? t('剩余待核实', 'Balance unknown') :
        '<strong>' + t('剩余 ', 'Left ') + fmt(a, remaining) + '</strong>') +
      (!bill.uncertain ? '<span class="budget-bar" aria-hidden="true"><i style="width:' +
        Math.min(100, bill.total / budget * 100) + '%"></i></span>' : '') + '</div>'
    const photos = previous ? '' : lines.filter(itemImage).slice(0,3).map(i =>
      '<img alt="' + esc(itemPhotoLabel(i)) + '" src="' + esc(itemImage(i)) + '">').join('')
    const adjustments=previous?'':e.missing.length && canQuote(a)?
      button(t('补单价','Add missing prices'),'quotePrices',[],'quote') :
      !bill.uncertain && bill.total>0 ? button(t('平摊预估','Split estimate'),'splitEstimate',[],'split'):''
    const art=!previous && cinema.mealArt(a)
    return '<section class="cost-overview' + (previous ? ' resize-overview' : '') + '">'+
      (art?cinema.art(art,'receipt-tone'):'')+
      '<header class="metric-header"><h2>' +
      icon('wallet') + (priced ? bill.label : t('预计消费','Estimate')) + '</h2><small>' +
      esc(place(a)) + (previous ? '' : ' · ' + partyText(a.count)) + '</small></header>' +
      (a.items.length ? amount : note(t('选菜后可查看预计消费。', 'Choose dishes to see an estimate.'))) + compare +
      (e.missing.length || adjustments ? '<div class="bill-prompt">'+
        (e.missing.length ? '<small class="bill-missing">' +
          esc(t('尚未计入 · ','Excluded · ') + excludedNames(e.missing)) + '</small>' : '') +
        adjustments+'</div>' : '') +
      (e.gap && !e.minimum ? '<small class="bill-missing" data-figure-mode="slide">' +
        t('已知菜价距低消还差 ', 'Known food total below minimum by ') + fmt(a, e.gap/100) + '</small>' : '') +
      (priced && !previous && fx ? '<small data-figure-mode="odometer">' + esc(rateLabel(a, preferred(), fx)) + '</small>' : '') +
      (preferred() !== currency(a) && !fx
        ? note(t('汇率不可用，仅显示原币。', 'No rate available. Original currency only.')) : '') +
      (!previous && a.items.length ? '<details class="bill-details"><summary>' +
        (photos ? '<span class="bill-photos">' + photos + '</span>' : '') +
        '<span data-figure-mode="slide">' + lines.length + t(' 道菜',lines.length===1 ? ' dish' : ' dishes') + '</span>' +
        '<span>' + t('费用明细','Breakdown') + '</span></summary>' + breakdown + '</details>' : '') + '</section>'
  }

  // The ring counts dishes with a usable energy estimate, never a daily target.
  function coverageRing(known, count) {
    return '<div class="coverage-ring"><svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle cx="50" cy="50" r="44"/>' +
      (known ? '<circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="' +
        (known / count * 100) + ' 100" transform="rotate(-90 50 50)"/>' : '') +
      '</svg><strong>' + known + '/' + count + '</strong><span>' + t('已计菜品','Counted') + '</span></div>'
  }

  const nutrients = ['protein', 'fat', 'carbs']
  function grams(items, nutrient) {
    let total = 0, known = 0
    for (const item of items) {
      const amount = item[nutrient]
      if (!hasNutritionBasis(item) || !Number.isFinite(amount) || amount < 0) continue
      total += amount * item.qty
      known++
    }
    return {value: known ? total : null, missing: known !== items.length}
  }
  const compactNumber = n => n.toFixed(1).replace(/\.0$/, '')
  function nutritionResult(a, portions) {
    const personal = !!portions
    const items = combinedLines(personal ? a.items.flatMap((i, n) => portions[n] > 0 ? [{...i,qty:portions[n]}] : []) : a.items)
    if (!items.length) return '<div class="intake-empty"><div class="energy-value"><strong>—</strong> kcal</div><small>' +
      t('填入吃过的份数，半份填 0.5。', 'Enter the servings you ate. Use 0.5 for half a serving.') + '</small></div>'
    const energy = energyFor(items, personal ? 1 : a.count)
    const total = energy.format(1, 1).replace(/\.0$/, '')
    const caption = !energy.known ? t('营养数据不足','Nutrition unavailable') :
      personal ? t('按填写份数估算','Estimated from your portions') :
      a.count ? t('均分约 ', 'Shared equally ≈ ') + energy.format(a.count) + t(' kcal/人', ' kcal each') : ''
    const title = energy.omitted.length ? t('已计热量','Known energy') :
      personal ? t('我的热量','My energy') : t('整桌热量','Table energy')
    const macros = nutrients.map(k => grams(items, k))
    // All three bars use the same zero baseline and scale, even when switching views.
    const maximum = Math.max(0, ...(personal ? nutrients.map(k => grams(a.items, k)) : macros).map(x => x.value || 0))
    const names = [t('蛋白质','Protein'),t('脂肪','Fat'),t('碳水','Carbs')]
    const chart = macros.every(m => m.value == null) ? '' :
      '<div class="macro-chart">' + macros.map(({value}, j) =>
        '<div class="macro-row ' + nutrients[j] + '"><span>' + names[j] + '</span>' +
        '<span class="gram-bar" aria-hidden="true"><i style="width:' +
          (value && maximum ? value / maximum * 100 : 0) + '%"></i></span>' +
        '<strong>' + (value == null ? '—' : compactNumber(value) + ' <span>g</span>') + '</strong></div>',
      ).join('') + '</div>'
    const rough = items.some(i=>i.kcalEstimated && hasNutritionBasis(i))
    const incomplete=macros.some(m=>m.missing) && !!chart
    const missing = energy.omitted.length
      ? t('热量未计入 · ', 'Calories excluded · ') + excludedNames(energy.omitted)
      : incomplete ? t('部分营养数据缺失', 'Some nutrients unavailable') : ''
    const explanation = (rough?t('内置菜单按常见做法和所选份量粗估，油糖和实际份量会影响热量。','Catalogue calories are rough estimates. Recipes and portions vary. '):'')+
      t('不含额外加料。未确定数量的单件或称重菜不计入。现场菜单按你填写的数值计算。',
        'Extras and items with unknown counts or weights are excluded. Scanned menus use your entries.')
    const source='<details class="nutrition-source"><summary>' + icon('info') + '<span>' +
      esc(missing || t('估算说明','About these estimates')) + '</span></summary>' +
      '<small>' + explanation + (energy.omitted.length && incomplete
        ? t('部分营养数据缺失。', ' Some nutrients are unavailable.') : '') + '</small></details>'
    if (!energy.known) return '<div class="unavailable-metric"><b>'+caption+'</b>'+
      '<span class="energy-value"><strong>—</strong> kcal</span></div>'+chart+source
    return '<div class="energy-summary"><div><span class="energy-title">' + title + (rough?t(' · 估算',' · Estimate'):'') + '</span>' +
      '<div class="energy-value"><strong data-value>' + total + '</strong> kcal</div>' +
      '<small data-figure-mode="count">' + caption + '</small></div>' + coverageRing(energy.known, items.length) + '</div>' + chart + source
  }

  // A scan can keep two lines with the same dish, options and note at different
  // prices. Preserve existing keys for ordinary meals; distinguish repeated lines.
  window.portionFor = (a, item) => {
    const saved = a.guestView ? a.guestPortions : a.portions
    return saved?.['line:' + item.motionId] ?? (item.partyMember ? undefined : saved?.[key(item)])
  }
  function savePortions(a) {
    const keys = a.items.map(key)
    const unique = new Set(), duplicates = new Set()
    for (const k of keys) {
      if (unique.has(k)) duplicates.add(k)
      unique.add(k)
    }
    a[a.guestView ? 'guestPortions' : 'portions'] = Object.fromEntries(a.items.map((item, n) => [
      duplicates.has(keys[n]) || item.partyMember ? 'line:' + (item.motionId ??= uid()) : keys[n],
      Math.min(item.qty, num('portion' + n)),
    ]))
  }
  function nutrition(a, personal) {
    const portions = a.items.map(i => Math.min(i.qty, portionFor(a, i) ?? 0))
    const fields = a.items.map((i,n) => {
      const label = [name(i), i.spec].filter(Boolean).join(' · ')
      const step = delta => ib(delta < 0 ? 'minus' : 'plus',
        (delta < 0 ? t('减少半份 ', 'Remove half a serving of ') : t('增加半份 ', 'Add half a serving of ')) + label,
        'diningAction(["stepPortion",' + n + ',' + delta + '])')
      return '<div class="portion-row" data-motion-key="portion-' + esc(i.motionId ??= uid()) +
        '"><label class="d-field"><span>' + esc(label) +
        '<small data-figure-mode="slide">' + t('最多 ' + i.qty + ' 份', 'Up to ' + i.qty + ' servings') + '</small></span>' +
        '<input id="dn-portion' + n + '" type="number" min="0" max="' + i.qty +
        '" step="any" inputmode="decimal" value="' + portions[n] + '"></label>' + step(-0.5) + step(0.5) + '</div>'
    }).join('')
    const toggle = (mine, title) => '<button aria-pressed="' + (mine === personal) +
      '" onclick="diningAction([&quot;intakeView&quot;,' + mine + '])">' + title + '</button>'
    return '<section class="portion-options"><header class="metric-header">' +
      '<h2>' + icon('flame') + t('营养','Nutrition') + '</h2><div class="intake-switch" role="group" aria-label="' +
      t('统计范围','Nutrition view') + '">' + toggle(false,t('整桌','Table')) + toggle(true,t('我的摄入','My intake')) +
      '</div></header><div class="intake-result" role="status">' + nutritionResult(a, personal ? portions : null) +
      '</div><div class="portion-fields"' + (personal ? '' : ' hidden') + '><h3>' +
      t('我吃了几份？','My servings') + '</h3>' + fields +
      main(t('更新个人估算', 'Update my estimate'), 'portions') + '</div></section>'
  }
  function displayIntake(a, personal, keepPosition = false) {
    const panel = document.querySelector('.portion-options')
    if (!panel) return
    const fields = panel.querySelector('.portion-fields')
    const top = keepPosition && fields.getBoundingClientRect().top
    fields.hidden = !personal
    panel.querySelectorAll('.intake-switch button').forEach((el,n) => el.setAttribute('aria-pressed', String(!!n === personal)))
    const invalid = personal && invalidInput(panel)
    const amounts = personal && !invalid ? a.items.map((i,n) => num('portion' + n)) : null
    const html = invalid ? '<p class="amount-error">' + t('请检查填写的份数','Check your servings') + '</p>' :
      nutritionResult(a, amounts)
    motion.sync(panel.querySelector('.intake-result'), html)
    // A first serving can reveal three bars above the active control. On tall
    // screens leave just enough scroll room to keep that control under the finger.
    const page = panel.parentElement
    if (keepPosition) {
      const delta = fields.getBoundingClientRect().top - top
      if (Math.abs(delta) > 0.5) {
        const target = Math.max(0, scrollY + delta)
        const origin = page.getBoundingClientRect().top + scrollY
        page.style.minHeight = target ? Math.ceil(innerHeight + target - origin) + 'px' : ''
        scrollTo(0, target)
      }
    } else page.style.minHeight = ''
  }
  // A guest may remove an earlier row while the host is typing a serving. Match by line, not position.
  window.refreshSharedBill = a => {
    const values = new Map([...document.querySelectorAll('.portion-row')].map(row =>
      [row.dataset.motionKey, row.querySelector('input').value]))
    render()
    for (const row of document.querySelectorAll('.portion-row')) {
      if (values.has(row.dataset.motionKey)) row.querySelector('input').value = values.get(row.dataset.motionKey)
    }
    displayIntake(a, !!current().p.personal)
  }
  function chargeValues() {
    return {
      service: num('service'),
      tax: num('tax'),
      included: yes('included'),
      foodOnly: yes('foodOnly'),
      excludeServiceTax: yes('excludeServiceTax'),
      minimum: num('minimum'),
      topUp: yes('topUp'),
      cover: num('cover'),
      extra: num('extra'),
    }
  }
  // Rate changes are staged separately from charges. A new automatic quote,
  // or an unavailable quote, must never pin a rate when only taxes were edited.
  function rateEditor(a, p) {
    const unit = preferred()
    const edit = p.rateEdit?.unit === unit ? p.rateEdit : null
    const manual = edit ? !edit.auto :
      a.rateManual && a.rateCurrency === unit && (!a.rateBase || a.rateBase === currency(a))
    const fx = edit?.auto ? window.enjoyRates.get(currency(a), unit) : conversion(a)
    const value = manual ? edit?.value ?? a.rate : fx ? +fx.rate.toPrecision(8) : ''
    const source = (edit && manual ? t('手动', 'Manual')
      : (manual && !fx ? t('手动 · ', 'Manual · ') : '') + window.enjoyRates.label(fx)) +
      (edit ? t(' · 重新计算后生效', ' · Recalculate to apply') : '')
    return { value, controls: '<small>' + esc(source) + '</small>' +
      (manual ? button(t('恢复自动汇率', 'Use automatic rate'), 'resetRate', [], 'link') : '') }
  }
  function invalidInput(panel) {
    return [...panel.querySelectorAll('input[type=number]')].find(el=>!el.validity.valid || el.valueAsNumber>9999999)
  }
  function validInputs(selector) {
    const panel = document.querySelector(selector)
    if (!panel) return false
    const bad = invalidInput(panel)
    if (!bad) return true
    bad.focus()
    bad.scrollIntoView({block:'center'})
    const error = document.createElement('small')
    error.className = 'amount-error'
    error.role = 'alert'
    error.textContent = bad.id === 'dn-rate' && bad.valueAsNumber <= 0 ? t('汇率须大于 0','Enter a rate above zero')
      : bad.max ? t('请输入 0 到 '+bad.max+' 份','Enter 0 to '+bad.max+' servings')
      : bad.valueAsNumber > 9999999 ? t('数值过大','Value too large')
      : bad.validity.stepMismatch ? priceHint(currency(table(current().p.table)))
      : t('请输入零或正数','Enter zero or a positive value')
    panel.querySelector('.amount-error')?.remove()
    bad.closest('label').append(error)
    return false
  }
  document.addEventListener('input',event=>{
    if (current().id !== 'T04') return
    event.target.closest('label')?.querySelector('.amount-error')?.remove()
    if (event.target.closest('.portion-options')) {
      displayIntake(table(current().p.table), true, true)
      return
    }
    const panel = event.target.closest('.charge-options')
    if (!panel) return
    const a = table(current().p.table)
    if (!a) return
    if (event.target.id === 'dn-rate') {
      const p = current().p
      p.rateEdit = {unit:preferred(), value:event.target.value, auto:event.target.value === ''}
      panel.querySelector('.rate-controls').innerHTML = rateEditor(a, p).controls
    }
    const output = panel.querySelector('output')
    const result = diningSummary({...a,rules:chargeValues()})
    figures.write(output,invalidInput(panel) ? t('请检查输入的数值','Check the values')
      : result.label+' '+result.value)
  })
  pages.T04 = (p) => {
    const a = active(p)
    if (!a) return empty()
    const e = estimate(a),
      lines = combinedLines(a.items),
      r = rules(a),
      moneyLine = (l, n) => line(l, fmt(a, n / 100))
    const fx = conversion(a)
    const editor = preferred() !== currency(a) && mutable(a) && isOwner(a) ? rateEditor(a,p) : null
    return wrap(
      t('费用与营养', 'Costs and nutrition'),
      billCard(a, e,
          '<div class="cost-items">'+lines.map(i=>line(esc(name(i)) + ' × <span data-figure-mode="slide">' + i.qty + '</span>' +
            (i.spec||i.note?'<small>'+esc([i.spec,i.note].filter(Boolean).join(' · '))+'</small>':''),cost(a,i))).join('')+'</div>' +
            (a.items.length && e.missing.length===a.items.length
              ? line(t('菜品小计','Food'),t('待询价','Ask price'))
              : moneyLine(e.missing.length?t('已知菜品小计','Known food subtotal'):t('菜品小计', 'Food'), e.food)) +
            (e.extras ? moneyLine(t('餐位及其他', 'Other fees'), e.extras) : '') +
            (e.minimum ? moneyLine(t('低消补差', 'Minimum top-up'), e.minimum) : '') +
            (r.service ? moneyLine(t('服务费', 'Service') + ' ' + r.service + '%', e.service) : '') +
            (r.included || r.tax ? moneyLine(
              r.included
                ? t('已含税，不另加', 'Tax included')
                : t('税', 'Tax') + ' ' + (r.tax || 0) + '%',
              e.tax,
            ) : '') +
            '<small>' +
            t(
              '费用按当前设置估算，请向门店核实。',
              'Estimated from current settings. Confirm charges with the restaurant.',
            ) +
            '</small>' +
            (fx && a.budget ? line(t('预算换算', 'Converted budget'), money(fx.rate * a.budget, preferred())) : ''),null,lines) +
        (a.items.length ? nutrition(a, !!p.personal) : '') +
        (mutable(a) && isOwner(a)
          ? '<details class="charge-options"><summary>' + icon('filter') +
            t('调整本桌收费与汇率', 'Edit charges and exchange rate') +
            '</summary>' +
            pair(
              number(t('服务费 %', 'Service %'), 'service', r.service || 0),
              number(t('税 %', 'Tax %'), 'tax', r.tax || 0),
            ) +
            check(t('已含税', 'Tax included'), 'included', r.included) +
            check(t('其他费用不收服务费', 'Exclude extras from service charge'), 'foodOnly', r.foodOnly) +
            check(
              t('服务费不计税', 'Exclude service charge from tax'),
              'excludeServiceTax',
              r.excludeServiceTax,
            ) +
            pair(
              charge(t('每人餐位费', 'Per guest'), 'cover', r.cover,currency(a)),
              charge(t('其他费用', 'Other fees'), 'extra', r.extra,currency(a)),
            ) +
            charge(t('最低消费', 'Minimum'), 'minimum', r.minimum,currency(a)) +
            check(t('不足时收取差额', 'Charge shortfall'), 'topUp', r.topUp) +
            (editor
              ? number('1 ' + currency(a) + ' → ' + preferred(), 'rate', editor.value, 0.00000001) +
                '<div class="d-actions rate-controls">' + editor.controls + '</div>'
              : '') +
            '<div class="charge-apply"><output aria-live="polite"></output>' +
            main(t('重新计算', 'Recalculate'), 'fees') +
            '</div></details>'
          : ''),
    )
  }
  // The dining-start snapshot is only for additions. It does not imply that
  // anyone spoke to staff. Track that separately, including reductions.
  const combined = (items) => {
    const byKey = new Map()
    for (const i of items || []) {
      const id = key(i)
      if (byKey.has(id)) byKey.get(id).qty += i.qty
      else byKey.set(id, { ...i })
    }
    return byKey
  }
  function communication(a) {
    const now = combined(a.items),
      told = combined(a.told),
      baseline = combined(a.served)
    return [...new Set([...now.keys(), ...told.keys()])].map((id) => {
      const qty = now.get(id)?.qty || 0,
        shown = told.get(id)?.qty || 0
      return {
        ...(now.get(id) || told.get(id)),
        id,
        qty,
        shown,
        pending: qty - shown,
        added: Math.max(0, qty - (baseline.get(id)?.qty || 0)),
      }
    })
  }
  function markStaff(a, id) {
    const rows = communication(a)
    const chosen = id ? rows.find((i) => i.id === id) : null
    if (id && !chosen) return
    const snapshot = combined(a.told)
    for (const i of chosen ? [chosen] : rows) {
      if (!i.qty || (chosen && !i.pending)) snapshot.delete(i.id)
      else
        snapshot.set(i.id, {
          dish: i.dish,
          name: i.name,
          en: i.en,
          spec: i.spec,
          bilingual: i.bilingual,
          note: i.note,
          qty: i.qty,
        })
    }
    a.told = [...snapshot.values()]
    record(
      a,
      chosen
        ? (chosen.pending ? t('已沟通', 'Told staff') : t('撤回沟通标记', 'Unmarked')) +
            ' · ' +
            name(chosen)
        : t('标记全部已沟通', 'Marked all as communicated'),
    )
  }
  function staffOptions(item, lang) {
    if (!item.spec) return ''
    const pairs = item.bilingual || []
    // Catalogued bilingual sizes are already readable. Never bypass checks
    // on free-form instructions, edited sizes or unverified OCR.
    const d=dish(item.dish)
    if(!pairs.length&&d?.spec===item.spec&&seating.kind(d)){
      // A tasting menu's quantity is already in its title. The catalog
      // pricing suffix (“1 pax ++”) is not a second order or a request.
      const service=guides.period(d)
      const courses=d.spec.match(/(\d+)\s*道/)
      const fields=[
        service==='dinner'?['晚餐','Dinner']:service==='lunch'?['午餐','Lunch']:null,
        courses?[courses[1]+' 道',courses[1]+' courses']:null,
        guides.isVeg(d)?['素食','Vegetarian']:null,
        seating.kind(d).whole?['全桌同选','One menu for the table']:null
      ].filter(Boolean)
      const zh=fields.map(pair=>pair[0]).filter(x=>!item.name?.includes(x)).join(' · ')
      const en=fields.map(pair=>pair[1]).filter(x=>!item.en?.includes(x)).join(' · ')
      const words=lang==='zh'?zh:lang==='en'?en:[en,zh].filter(Boolean).join(' / ')
      return words?'<p>'+esc(words)+'</p>':''
    }
    if (!pairs.length && d?.spec===item.spec && store(d.store)?.guide &&
        /[a-z]/i.test(item.spec) && /[\u3400-\u9fff]/.test(item.spec)) {
      return '<p>'+esc(item.spec)+'</p>'
    }
    const selected = pairs.map(([zh,en]) => lang==='zh' ? zh : lang==='en' ? en : en+' / '+zh)
    const other = item.spec.split(' · ').slice(pairs.length)
    return (selected.length ? '<p>'+esc(selected.join(' · '))+'</p>' : '') +
      other.map(x=>staffRequest(x,lang)).join('')
  }
  // Translate only whole, recognised phrases; never drop qualifiers or infer allergies.
  function staffRequest(value, lang, verified = false, item) {
    if (!value) return ''
    // The app creates this weight itself. A note containing other words still needs review.
    if (/^≈ [0-9]+ g$/.test(value))
      return '<p>' + (lang === 'zh' ? '每份 ' + value : value + ' each') + '</p>'
    const normal = (x) =>
      x
        .trim()
        .toLowerCase()
        .replace(/[。.!！]+$/, '')
    const pair = item && sgGuide.chosenName(item) ? ['选炸馒头','Fried, please'] :
      phrases.find(pair=>pair.some(x=>normal(x)===normal(value)) || (verified && pair.join(' / ')===value))
    const translated = pair ? (lang === 'zh' ? pair[0] : pair[1]) : ''
    if(pair && (lang==='en'||lang==='zh'))return '<p>'+esc(translated)+'</p>'
    if (pair)
      return (
        '<p>' +
        esc(translated) +
        '<br><small>'+esc(pair[0])+'</small>' +
        '</p>'
      )
    const needsCheck =
      !verified &&
      (lang === 'zh'
        ? /[a-z]/i.test(value)
        : lang === 'en'
          ? /[^\x00-\x7f]/.test(value)
          : /[a-z\u3400-\u9fff]/i.test(value))
    return (
      '<p>' +
      esc(value) +
      '</p>' +
      (needsCheck
        ? note('原文未翻译，请当面核对。 / Not translated. Please confirm this request with the guest.')
        : '')
    )
  }
  pages.T05 = (p) => {
    const a = active(p)
    if (!a) return empty()
    if(seating.issue(a))return wrap(t('请核对菜单','Review menus'),
      '<p role="alert">'+esc(seating.issue(a))+'</p>'+btn(t('回到这一桌','Back to table'),"current().id==='T05' && historyV2.at(-2)?.id==='T01'?back():go('T01',{table:"+arg(a.id)+"})",'primary'))
    const rows = communication(a),
      remaining = rows.filter((i) => i.pending),
      canMark = mutable(a) && isOwner(a)
    if (canMark && a.status === 'draft') a.staffViewed = true
    const canStart=canMark && a.items.length && ['draft','confirmed'].includes(a.status)
    // A handoff is scoped to this visit. Never replay a previous round's additions.
    const hasTold = rows.some(i => i.shown)
    p.onlyPending ??= hasTold && remaining.length > 0
    if (hasTold || !rows.some(i => i.added)) p.delta = false
    if (!hasTold) p.onlyPending = false
    const list = p.onlyPending ? remaining : p.delta ? rows.filter((i) => i.added) : rows
    const canFilter = hasTold
    const canShowAdded = !hasTold && a.status === 'dining' && (p.delta || rows.some(i => i.added))
    return wrap(
      t('给店员看', 'Show staff'),
      actions(
        button('English', 'lang', ['en'], a.staffLanguage === 'en' ? 'selected' : ''),
        button('中文', 'lang', ['zh'], a.staffLanguage === 'zh' ? 'selected' : ''),
        button(
          '双语 · Both',
          'lang',
          ['both'],
          !a.staffLanguage || a.staffLanguage === 'both' ? 'selected' : '',
        ),
      ) +
        (canFilter || canShowAdded ? actions(
          canFilter ? button(
            p.onlyPending ? t('显示全部', 'Show all') : t('只看待沟通', 'Only pending'),
            'pendingStaff',
            [],
            p.onlyPending ? 'selected' : '',
          ) : '',
          canShowAdded
            ? button(
                p.delta ? t('显示全部', 'Show all') : t('只看新增', 'Only additions'),
                'delta',
                [],
                p.delta ? 'selected' : '',
              )
            : '',
        ) : '') +
        '<div class="staff-meta"><small role="status">'+
          (remaining.length ? '<span data-figure-mode="pop">'+remaining.length+'</span>'+t(' 项待沟通',' pending') : t('已全部告知','All communicated'))+
          t(' · 标记不会提交订单',' · Nothing is sent')+'</small>'+
          '<div class="staff-tools">'+link(t('沟通','Phrases'),'X05',p,'link')+
          (list.length ? ib('expand',t('逐道展示','Show one at a time'),'experience.present(0)') : '')+'</div></div>'+
        '<div class="staff-sheet">' +
        (p.onlyPending || p.delta ? '<h2>' + (a.staffLanguage === 'zh'
          ? (p.onlyPending ? '待沟通' : '加菜') : (p.onlyPending ? 'Changes' : 'Additional items')) + '</h2>' : '') +
        (list.length
          ? list
              .map((i,index) => {
                const qty = p.delta ? i.added : p.onlyPending && i.shown ? Math.abs(i.pending) : i.qty
                const sign = p.onlyPending && i.shown ? (i.pending > 0 ? '+' : '−') : ''
                const change = i.shown && i.pending ? i.shown + ' → ' + i.qty : ''
                const label = !i.pending
                  ? t('已告知店员', 'Already communicated')
                  : change
                    ? t('份数有变，请向店员确认', 'Confirm the quantity change')
                    : t('待告知店员', 'Not yet communicated')
                // A printed unit such as "1 plate / 盘" is not a second
                // quantity. Keep weights, edited options and scans intact.
                const count=i.qty && !i.bilingual?.length && sgGuide.countedUnit(dish(i.dish),qty,i.spec)
                const zh=a.staffLanguage==='zh' || !i.en
                const bilingual=!['en','zh'].includes(a.staffLanguage) && i.en && i.en!==i.name
                const amount=sign+(count ? (zh?count.zh:count.en)+' ·' : qty+' ×')
                const primary=zh?i.name:i.en
                const cancel=a.staffLanguage==='zh'?'请确认取消 · ':'Please confirm removal · '
                const itemID='staff-item-'+index
                const mark=canMark ? '<button type="button" class="staff-check" aria-label="'+
                  esc(i.pending?t('标记已告知','Mark communicated'):t('撤回标记','Unmark'))+
                  '" aria-pressed="'+!i.pending+'" aria-describedby="'+itemID+'" onclick="diningAction('+
                  esc(arg(['staffLine',i.id]))+')"><span>'+icon('check')+'</span></button>' : ''
                return block(
                  '<div class="staff-row"><div class="staff-copy" data-ticket="'+esc(i.id)+'" role="button" tabindex="0" aria-haspopup="dialog" '+
                    'aria-label="'+esc(t('放大展示 ','Present ')+(i.qty?amount+' ':cancel)+primary)+'" '+
                    'onclick="experience.present('+index+')" onkeydown="experience.activate(event)"><div class="d-big" id="'+itemID+'">' +
                    (i.qty ? '<span class="staff-quantity" data-figure-mode="slide">'+esc(amount)+'</span> ' : cancel) +
                    esc(primary) + '</div>' +
                    (bilingual ? esc((count?sign+count.zh+' · ':'')+i.name) : '') +
                    (count ? '' : staffOptions(i,a.staffLanguage)) + staffRequest(i.note,a.staffLanguage,false,i) +
                    (change ? '<div class="staff-change" data-figure-mode="slide">' +
                      (a.staffLanguage === 'zh' ? '总份数' : a.staffLanguage === 'en' ? 'Total' : 'Total · 总份数') +
                      ' ' + change + '</div>' : '') +
                    (change || (!canMark && !i.pending) ? '<small class="staff-status">' + label + '</small>' : '') +
                    '</div>'+mark+'</div>',
                )
              })
              .join('')
          : note(
              p.onlyPending
                ? t('没有待沟通的改动', 'Nothing left to discuss')
                : t('暂无菜品', 'No items'),
            )) +
        (hasLimits(a)
          ? note(
              t(
                '请逐道核对食材和做法。私人忌口不会自动展示。',
                'Check ingredients and preparation. Private preferences are not displayed.',
              ),
            )
          : '') +
        (a.staffNote
          ? block(
              '<div id="staff-message" class="d-big" role="button" tabindex="0" aria-haspopup="dialog" '+
                'onclick="experience.present('+list.length+')" onkeydown="experience.activate(event)" style="white-space:pre-line">' +
                a.staffNote
                  .split('\n')
                  .map((x) => staffRequest(x, a.staffLanguage, a.phraseLines?.includes(x)))
                  .join('') +
                '</div>',
            )
          : '') +
        '</div>' +
        '<details><summary>' +
        (a.staffNote ? t('编辑给店员的要求', 'Edit request') : t('添加给店员的要求', 'Add a request')) +
        '</summary>' +
        field(
          t('仅展示你确认的文字', 'Only this text will be shown'),
          'staffNote',
          p.noteDraft ?? a.staffNote,
          'text',
          'oninput="current().p.noteDraft=this.value"',
        ) +
        button(t('确认展示', 'Show this text'), 'staffNote') +
        (a.staffNote ? button(t('移除展示', 'Remove request'), 'removeStaffNote', [], 'warn') : '') +
        '</details>' +
        (p.removedNote && !a.staffNote
          ? button(t('已移除 · 撤销', 'Request removed · Undo'), 'restoreStaffNote', [], 'link')
          : '') +
        (canMark && remaining.length > 1 && !p.delta
          ? button(t('全部标记已告知', 'Mark all communicated'), 'shown')
          : '') +
        dock(link(t('回到这一桌','Return to table'),'T01',{table:a.id},canStart?'staff':'main')+
          (canStart ? main(t('我已点好','Ordered'),'advance') : '')),
    )
  }
  // Reconfirm volatile prices and options in this preview only. Never rewrite the saved set.
  const setVersion = d => d && JSON.stringify([d.id,d.store,d.name,d.kind,d.spec,d.price,store(d.store)?.currency])
  function templateReview(x,p) {
    return x.items.map((i,index) => {
      const d = dish(i.dish)
      if (!d || d.soldOut || (d.store !== x.store && store(d.store)?.publicId !== x.store) ||
          store(d.store)?.currency !== currency(x) || store(x.store)?.currency !== currency(x))
        return { i, issue: t('已失效，不加入', 'Unavailable, skipped') }
      if (d.kind || d.price == null) {
        const choice = p.setChoices?.[index]
        const next = choice?.version === setVersion(d) ? choice.item : null
        return {i, next, configure:true, issue:next ? '' : t('上次所选 · 未计入','Previous choice · Excluded')}
      }
      const next = {
        ...menuItem(d),
        qty: i.qty,
        note: i.note,
        locked: i.locked !== false,
        suggested: !!i.suggested,
      }
      return {
        i,
        next,
        issue:
          d.price !== i.price ? t('上次单价 ', 'Previous unit price ') +
            (i.price == null ? t('未知','Unknown') : fmt(x,i.price)) + ' · ' + t('现价 ', 'Now ') + fmt(x,d.price) : '',
      }
    })
  }
  // Saving takes a snapshot. Only an explicit request to reuse it opens the review.
  function saveSetSheet(a) {
    if (!a?.items.length || a.left) return
    const label = t('保存这一桌', 'Save set')
    picker.innerHTML = '<div class="between"><h2>' + label + '</h2>' +
      ib('close', t('关闭', 'Close'), 'picker.close()') + '</div>' +
      '<form class="dining save-set">' + field(t('方案名称', 'Set name'), 'template', place(a)) +
      '<small role="alert"></small><button class="d-btn d-main" type="submit">' +
      t('保存当前搭配', 'Save these dishes') + '</button></form>'
    const form = picker.querySelector('form')
    const input = form.querySelector('input')
    const error = form.querySelector('[role=alert]')
    form.onsubmit = event => {
      event.preventDefault()
      if (!picker.open || !form.isConnected) return
      const name = input.value.trim()
      if (!name) {
        error.textContent = t('请填写方案名称', 'Enter a set name')
        return input.focus()
      }
      const x = table(a.id)
      if (!x?.items.length || x.left) {
        picker.close()
        return toast(t('这桌已没有可保存的菜品', 'No dishes available to save'))
      }
      const saved = {id: uid(), name, store: x.store, count: x.count, items: copy(x.items), currency: currency(x)}
      s.templates.unshift(saved)
      if (!save()) {
        s.templates.shift()
        error.textContent = t('未保存，请检查本机存储后重试。', 'Not saved. Check device storage and try again.')
        return
      }
      picker.close()
      if (['T01','T06'].includes(current().id)) render()
      toast(t('已保存搭配', 'Set saved'), () => go('T06', {template: saved.id}), t('查看', 'View'))
    }
    picker.showModal()
  }
  pages.T06 = (p) => {
    if (p.resize) return resizePanel(p)
    const a = p.table ? active(p) : null,
      x = s.templates.find((y) => y.id === p.template)
    if (x) {
      const review = templateReview(x,p)
      const items = review.flatMap(y=>y.next ? [y.next] : [])
      const total = diningSummary({...x,items})
      const pending = review.filter(y=>!y.next).length
      const firstOption = review.findIndex(y=>y.configure && !y.next)
      const singleOption = !items.length && review.filter(y=>y.configure).length === 1
      const cover=cinema.mealArt(x)
      return wrap(
        t('复用前核对', 'Review before reuse'),
        (cover ? '<section class="poster set-heading" data-cover>'+cinema.art(cover)+cinema.credit(cover) : '<section class="set-heading">')+
          '<div><h2>'+esc(x.name)+'</h2><small>'+
          (x.name!==place(x) ? esc(place(x))+' · ' : '')+esc(partyText(x.count))+' · '+
          '<span data-figure-mode="slide">'+items.length+t(' 道已选',' selected')+'</span>'+
          (pending ? ' · <span data-figure-mode="slide">'+pending+t(' 道未计入',' excluded')+'</span>' : '')+'</small></div></section>' +
          review.map(({i,next,issue,configure},index) => block(row(x,next || i) +
            (issue || configure ? '<div class="set-actions"><small>'+esc(issue)+'</small>' +
              (configure && !singleOption ? button(next ? t('修改规格','Edit options') : t('重新选规格或询价','Review options or price'),
                'setOptions',[index],'link') : '')+'</div>' : ''))).join('') +
          '<div class="set-actions"><small>'+t('新桌按当前菜单计算，请核对忌口。','Current menu prices. Check dietary needs.')+'</small>' +
          (items.length ? button(t('换人数再用', 'Adjust for a different party'), 'resizeSet', [], 'link') : '')+'</div>' +
          dock('<div class="set-amount"><small>'+total.label+'</small><strong>'+esc(total.value)+'</strong>'+
            (['estimate','partial'].includes(total.state) ? enjoyRates.hint(total.total,currency(x)) : '')+'</div>' +
            (items.length ? main(t('创建新的一桌', 'Start a new table'), 'reuse', x.id) :
              firstOption >= 0 ? main(t('选择规格或询价','Review options or price'),'setOptions',firstOption) :
              link(t('去选菜','Choose dishes'),'D01',{store:x.store},'main'))),
      )
    }
    return wrap(
      t('搭配方案', 'Saved sets'),
      (a?.items.length
        ? tableCover(a) + mealOverview(a) +
          '<div class="set-contents">'+a.items.map(i=>previewLine(a,i,true)).join('')+'</div>'+
          main(t('保存这一桌', 'Save set'), 'saveSet')
        : '') +
        (s.templates.length ? '<h2>' + t('我的方案', 'My sets') + '</h2>' : '') +
        (s.templates.length
          ? s.templates
              .map(y => btn(tablePreview(y,true), jump('T06',{template:y.id}), 'table-preview'))
              .join('')
          : a?.items.length ? '' : '<section class="first-meal">'+cinema.artworkStack('tables')+
            '<h2>'+t('暂无已保存的搭配', 'No saved meals yet')+'</h2>'+
            link(t('我的餐桌','My tables'),'L01',{},'main')+'</section>'),
    )
  }
  const group = (p) => (p.list ? s.lists.find((x) => x.id === p.list) : table(p.table || s.active))
  const isOwner = (a) => a.owner !== false && !a.guestView
  const groupName = (a) =>
    a.items ? (store(a.store)?.private ? t('私人一桌', 'Private table') : place(a)) : a.name
  const groupParams = (a) => (a.items ? { table: a.id } : { list: a.id })
  pages.C01 = (p) => {
    if (!p.table && !p.list) return wrap(t('一起点菜', 'Choose together'),
      activeTables().filter(isOwner).map(x => btn(tablePreview(x),jump('C01',{table:x.id}),'table-preview')).join('') +
        btn(t('选门店发起邀请','Choose a restaurant to invite friends'), "pickVenue('C01')", 'primary'))
    const a = group(p)
    if (!a || a.left) return empty()
    if (a.items) return wrap(t('一起点菜','Group order'), tableParty.invitation(a))
    return wrap(t('清单同行人', 'List members'),
      '<h2>' + esc(groupName(a)) + '</h2>' +
      (isOwner(a) && mutable(a)
        ? field(t('称呼', 'Name'), 'member')
        : '') +
      link(t('成员和操作记录', 'Members and activity'), 'C02', p, 'link') +
      (isOwner(a) && mutable(a) ? dock(main(t('添加同行人', 'Add companion'), 'member')) : ''))
  }
  pages.C02 = (p) => {
    const a = group(p)
    if (!a || a.left) return wrap(t('成员', 'Members'), note(t('无法访问', 'Unavailable')))
    if (a.items) return wrap(t('成员与记录','Members and activity'),tableParty.activity(a))
    a.members ??= []
    a.log ??= []
    return wrap(
      t('成员与记录', 'Members and activity'),
      '<h2>' +
        esc(groupName(a)) +
        '</h2>' +
        (a.host ? '<small>' + t('发起人', 'Host') + ' · ' + esc(a.host) + '</small>' : '') +
        '<small>' +
        t('当前署名', 'Editing as') +
        ' · ' +
        esc(actor(a)) +
        ' · ' +
        (isOwner(a) ? t('发起人', 'Host') : t('成员', 'Member')) +
        '</small>' +
        actions(
          isOwner(a) && a.actor ? button(t('切回本人', 'Use my name'), 'actor', ['']) : '',
          isOwner(a) && mutable(a) ? link(t('添加同行人', 'Add companion'), 'C01', p) : '',
        ) +
        a.members
          .map((m, n) =>
            block(
              '<strong>' +
                esc(m) +
                '</strong>' +
                actions(
                  isOwner(a) && a.actor !== m ? button(t('切换署名', 'Use name'), 'actor', [m]) : '',
                  isOwner(a) ? button(t('移除', 'Remove'), 'kick', [n], 'warn') : '',
                ),
            ),
          )
          .join('') +
        (isOwner(a) && a.shared && a.members.length ? button(t('结束清单协作', 'Stop sharing list'), 'disband', [], 'warn') : '') +
        (a.log.length ? '<h3>' + t('操作记录', 'Activity') + '</h3>' : '') +
        a.log.map((x) => block(esc(typeof x === 'string' ? x : x.name || x.text))).join(''),
    )
  }
  const phrases = [
    ['这道菜有哪些食材？', 'What ingredients are in this dish?'],
    [
      '我对花生过敏，请帮我确认食材及交叉接触风险。',
      'I am allergic to peanuts. Please check ingredients and possible cross-contact.',
    ],
    [
      '我对虾过敏，请帮我确认食材及交叉接触风险。',
      'I am allergic to shrimp. Please check ingredients and possible cross-contact.',
    ],
    ['请分开放酱料。', 'Please serve the sauce on the side.'],
    ['请问价格包含服务费和税吗？', 'Does the price include tax and service charge?'],
    ['请不要放辣。', 'No chilli, please.'],
    ['一份不要辣', 'Please make one serving non-spicy.'],
    ['一份不辣', 'One serving without spice, please.'],
    ['不要辣', 'Please make it non-spicy.'],
    ['不辣', 'Not spicy, please.'],
    ['不吃花生', 'No peanuts, please.'],
    ['不吃香菜', 'No coriander, please.'],
    ['花生过敏', 'Peanut allergy. Please check ingredients and cross-contact.'],
    ['少辣', 'Mild, please.'],
    ['里面有花生吗？', 'Does this contain peanuts?'],
    ['请问有交叉接触的风险吗？', 'Could there be any cross-contact?'],
    ['请问今天多少钱？', 'What is the price today?'],
    ['这道菜够几个人吃？', 'How many people does this serve?'],
    ['请少放辣。', 'Less spicy, please.'],
    ['请不要放香菜。', 'No coriander, please.'],
    ['这份大概多重？', 'About how much does this portion weigh?'],
    ['能先确认总价再下单吗？', 'Could you confirm the total price before we order?'],
    ['请把剩下的打包。', 'Could you pack up the leftovers, please?'],
    ['请问可以分开结账吗？', 'Could we pay separately?'],
    ['请给我们一杯水。', 'Could we have a glass of water, please?'],
    ['请问这道菜里有猪肉或猪油吗？', 'Is there pork or lard in this dish?'],
    ['我不吃肉。', 'I do not eat meat.'],
    ['请少放盐。', 'Less salt, please.'],
  ]
  window.editStaffPhrase = input => {
    const p = current().p
    p.raw = input.value
    delete p.browsePhrase
    const displayed=!!p.phrase
    delete p.phrase
    syncPhraseBook(p)
    if (displayed) motion.edgeState()
    document.querySelector('.phrase-result')?.remove()
    document.querySelectorAll('.phrase-group .chosen').forEach(el=>{
      el.classList.remove('chosen')
      el.querySelector('.ic')?.replaceWith(document.createRange().createContextualFragment(icon('next')))
    })
  }
  window.translatePhrase = async () => {
    const page=current(), p=page.p, text=val('phrase').trim()
    if (!text || p.translating) return
    if (!confirm(t('仅将这句话发给千问翻译，可能产生费用。继续吗？','Send only this phrase to Qwen? Charges may apply.'))) return
    p.raw=text
    p.translating=true
    render()
    try {
      const pair=await agentTools.translate(text)
      if (current()===page && val('phrase').trim()===text) {
        p.phrase=pair
        p.machine=true
      }
    } catch {
      if (current()===page) toast(t('翻译暂不可用，已保留原文。','Translation unavailable. Original kept.'))
    } finally {
      p.translating=false
      if (current()===page) render()
    }
  }
  pages.X05 = (p) =>
    wrap(
      t('和店员沟通', 'Talk to staff'),
      (dish(p.dish) ? '<div class="phrase-context">'+pic(menuPhoto(dish(p.dish))?.src)+
          '<div><b>'+esc(name(dish(p.dish)))+'</b><small>'+esc(place({store:dish(p.dish).store}))+'</small></div></div>' : '') +
      (p.phrase ? '<section class="phrase-result" role="status">'+
        ib('expand',t('放大展示','Present phrase'),'experience.present(0)','enlarge-phrase')+
        '<div class="phrase-copy"><div class="d-big">'+esc(p.phrase[1])+
        '</div><p>'+esc(p.phrase[0])+'</p>'+
        (p.machine ? note(t('机器翻译，请核对原文后再展示。','Machine translation. Verify before showing.')) : '')+
        '</div>'+(p.table ? main(t('加入店员展示', 'Add to staff view'), 'phraseNote') : '')+'</section>' : '') +
        '<form class="phrase-form" onsubmit="event.preventDefault();diningAction([&quot;translate&quot;])">' +
        field(t('输入想说的话', 'What would you like to say?'), 'phrase', p.raw,'text',
          'autocomplete="off" enterkeyhint="go" placeholder="'+t('少辣、花生、价格…','Mild, peanuts, price…')+'" oninput="editStaffPhrase(this)"') +
        '<button class="d-btn d-main">'+t('查看双语表达', 'Show both languages')+'</button></form>' +
        (window.enjoyCloud && !s.offline ? btn(p.translating?t('翻译中…','Translating…'):t('用千问翻译','Translate with Qwen'),'translatePhrase()','plain cloud-action') : '')+
        '<div class="phrase-library">'+phraseBook(p)+'</div>',
    )

  function syncPhraseBook(p) {
    const holder=document.querySelector('#app .phrase-library')
    if(holder && !p.phrase)holder.innerHTML=phraseBook(p)
  }
  window.selectPhraseGroup = k=>{
    const p=current().p
    p.phraseCategory=k
    // Moving between tabs never discards what the diner typed.
    p.browsePhrase=p.raw
    const holder=document.querySelector('#app .phrase-library')
    if(!holder)return
    holder.innerHTML=phraseBook(p)
    holder.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  function phraseBook(p) {
    const groups=[
      [t('食材与过敏','Ingredients'),[0,1,2,14,15,25,26]],
      [t('口味与做法','Preferences'),[3,5,6,11,18,27]],
      [t('价格与分量','Price & portions'),[16,17,4,20,21,23]],
      [t('用餐服务','Service'),[24,22,23]],
    ]
    const normalize=text=>String(text||'').normalize('NFKC').toLowerCase().replace(/[，。！？?.!,]/g,'').trim()
    const raw=normalize(p.raw)
    const normalized=raw.replace(/我对(.{1,6})过敏$/,'$1过敏')
    const tokens=normalized.split(/\s+/).filter(Boolean)
    const termIndex=new Map([[3,'酱汁 酱料另放 分开 sauce side'],[5,'不辣 不吃辣 辣椒 nonspicy chilli'],[6,'一份不辣'],[11,'不放香菜'],[18,'少辣 微辣 mild spice'],[14,'花生 peanuts'],[16,'市价 价格 price'],[17,'份量 分量 几人 portion'],[22,'打包 takeaway take away'],[23,'买单 分账 结账 bill split'],[24,'开水 饮用水 water']])
    const contains=n=>{
      const words=normalize(phrases[n].join(' ')+' '+(termIndex.get(n)||''))
      return tokens.every(word=>words.includes(word))
    }
    const hits=raw && !p.phrase && p.browsePhrase!==p.raw ? Array.from(new Set(groups.flatMap(([,idx])=>idx))).filter(contains):[]
    const category=Number.isInteger(p.phraseCategory)&&groups[p.phraseCategory]?p.phraseCategory:0
    const tabs='<nav class="phrase-jump" aria-label="'+t('常用短句','Useful phrases')+'">'+
      groups.map(([label],k)=>'<button type="button" class="plain" aria-pressed="'+(!hits.length && k===category)+
        '" onclick="selectPhraseGroup('+k+')">'+esc(label)+'</button>').join('')+'</nav>'
    const rows=(hits.length?hits:groups[category][1]).map(n=>{
      const [zh,en]=phrases[n]
      const active=p.phrase && p.phrase[0]===zh && p.phrase[1]===en
      return btn('<span class="grow">'+esc(t(zh,en))+'<small>'+esc(t(en,zh))+
        '</small></span>'+icon(active?'check':'next'),'diningAction(["phrase",'+n+'])','line'+(active?' chosen':''))
    }).join('')
    const label=hits.length?t('匹配的表达','Matching phrases'):groups[category][0]
    return tabs+'<section class="phrase-group" aria-labelledby="phrase-'+category+'">'+
      '<h3 class="'+(hits.length?'phrase-matches':'visually-hidden')+'" id="phrase-'+category+'" tabindex="-1">'+
      esc(label)+'</h3>'+rows+'</section>'
  }
  window.diningAnswer = (q, a, venue, guest = false, criteria = parseRequest(q)) => {
    let reply, links, match
    if (/上次|历史|吃过|last|history/i.test(q)) {
      const branch = id => store(id)?.publicId || id
      const requested = venue?.id || a?.store
      const m = (guest || a?.guestView ? [] : s.meals)
        .filter((x) => !requested || branch(x.store) === branch(requested))
        .sort((x, y) => String(y.date).localeCompare(String(x.date)))[0]
      reply = m
        ? [name(store(m.store)) || m.place, m.date, m.items.map(name).join('、')].filter(Boolean).join(' · ')
        : t('还没有匹配的用餐记录。', 'No matching meals yet.')
      links = m ? [[t('看记录', 'View meal'), 'S03', { meal: m.id }]] : []
    } else if (/搭配|换|加一道|少一道|便宜|suggest|swap|cheaper|another/i.test(q)) {
      reply = t('先预览建议，确认后才会改动所选的一桌。', 'Review before applying changes to your table.')
      if (mutable(a)) {
        const working = copy(a)
        proposal(working, q)
        const params = { table: a.id }
        previews.set(params, { working, guard: guardState(a) })
        links = [[t('预览', 'Preview'), 'T03', params]]
      } else {
        reply = t('请先选择要调整的一桌。', 'Choose a table first.')
        return { q, reply, chooseTable:true, links:activeTables().length ? [] : [[t('我的餐桌','My tables'), 'L01']] }
      }
    } else {
      const text=q.toLowerCase()
      const matches=x=>[x.name,x.en].some(n=>n && text.includes(n.toLowerCase()))
      const d = venue || a ? menuFor(venue?.id || a.store).find(matches) :
        sgGuide.firstMatch(cityStores().filter(v=>!s.offline || locallyAvailable(v.id)),matches) ||
          s.extraDishes.find(matches)
      if (d) {
        reply =
          name(d) +
          ' · ' +
          (t(d.ingredients, d.ingredientsEn) || t('请向店员核对食材。', 'Check ingredients with staff.'))
        links = [[t('看菜品', 'View dish'), 'D03', { store: d.store, dish: d.id }]]
      } else {
        const { allHits:hits } = searchMatches(criteria,0)
        if (hits.length) match = { place: hits[0], criteria, hits }
        reply = match
          ? t('找到 ' + hits.length + ' 家餐厅', hits.length === 1 ? 'Found one restaurant' : 'Found ' + hits.length + ' restaurants')
          : t('没找到匹配的餐厅，试试换个菜名或放宽筛选。', 'No matches. Try another dish or adjust the filters.')
        if (!match && (criteria.km || s.filter.km || s.filter.sort === 'distance') && distanceNote()) reply += ' · ' + distanceNote()
        links = [[match ? t('查看全部结果', 'View all results') : t('调整搜索', 'Edit search'), 'H04', {q, criteria}]]
      }
    }
    return { q, reply, links, match }
  }

  window.diningAction = ([cmd, n, v]) => {
    const p = current().p,
      a = group(p),
      offline = () => toast(t('请联网后重试', 'Reconnect to continue'))
    const missing = () => toast(t('请先填写内容', 'Enter a value first'))
    switch (cmd) {
      case 'quotePrices':
        if(current().id==='T04' && a)return priceSheet(a)
        return
      case 'splitEstimate':
        if(current().id==='T04' && a)return splitSheet(a)
        return
      case 'intakeView':
        if (current().id !== 'T04' || !a || a.left) return
        p.personal = !!n
        return displayIntake(a, p.personal)
      case 'stepPortion': {
        const input = document.getElementById('dn-portion' + n)
        if (!input || !p.personal) return
        figures.write(input,Math.max(0, Math.min(+input.max, Math.round((Number(input.value) + v) * 1000) / 1000)))
        input.dispatchEvent(new Event('input', {bubbles:true}))
        return
      }
      case 'planMeal':
        return s.offline ? go('T02',{table:a.id}) : openMealAssistant(a.store,a)
      case 'tableMore': {
        const rows = tableMore(a)
        if (rows.length===1) return rows[0][1]()
        if (rows.length) return choose(t('这一桌','Table'),rows)
        return
      }
      case 'saveSet':
        return saveSetSheet(a)
      case 'go': {
        if (n === 'T02' && current().id === 'T03' && historyV2.at(-2)?.id === 'T02' &&
            historyV2.at(-2).p.table === a?.id) return back()
        if (n === 'T01' && ['T03', 'T05'].includes(current().id) && a?.id === v?.table && !v?.resize)
          return returnToTable(a)
        const prior = historyV2.at(-2)
        if (
          n === 'D01' &&
          v?.forTable &&
          prior?.id === 'D01' &&
          prior.p.store === v.store &&
          !prior.p.targetTable
        ) {
          prior.p.forTable = v.forTable
          s.active = v.forTable
          return back()
        }
        return go(n, v)
      }
      case 'phrase':
        p.raw = val('phrase')
        p.machine=false
        p.phrase = phrases[n]
        return render(0)
      case 'translate': {
        p.machine=false
        const q = val('phrase')
        if (!q) return missing()
        p.raw = q
        const match = phrases.find((x) =>
          x.some(z=>z.replace(/[？?。.!！]/g,'').toLowerCase() === q.trim().replace(/[？?。.!！]/g,'').toLowerCase()),
        )
        const allergy = q.match(/^我对(鸡蛋|牛奶|花生|虾|坚果|鱼|大豆|小麦)过敏[。！!]?$/)
        const english = {
          鸡蛋: 'eggs',
          牛奶: 'milk',
          花生: 'peanuts',
          虾: 'shrimp',
          坚果: 'tree nuts',
          鱼: 'fish',
          大豆: 'soy',
          小麦: 'wheat',
        }
        p.phrase =
          match ||
          (allergy
            ? [
                q,
                'I am allergic to ' +
                  english[allergy[1]] +
                  '. Please check ingredients and possible cross-contact.',
              ]
            : null)
        if (!p.phrase) toast(t('暂无对应短句，已保留原文', 'No matching phrase. Original kept.'))
        return render(0)
      }
      case 'phraseNote':
        if (a && p.table===a.id && p.phrase) {
          const bilingual = p.phrase.join(' / ')
          a.phraseLines = [...new Set([...(a.phraseLines || []), bilingual])]
          if (!a.staffNote?.split('\n').includes(bilingual))
            a.staffNote = [a.staffNote,bilingual].filter(Boolean).join('\n')
          const prior = historyV2.at(-2)
          if (prior?.id==='T05' && prior.p.table===a.id) {
            if (prior.p.noteDraft != null && !prior.p.noteDraft.split('\n').includes(bilingual))
              prior.p.noteDraft = [prior.p.noteDraft,bilingual].filter(Boolean).join('\n')
            back()
          } else go('T05',{table:a.id})
          document.getElementById('staff-message')?.scrollIntoView({block:'nearest'})
          return
        }
        return
      case 'scaleExtra':
      case 'scalePreview':
      case 'scaleQty':
      case 'scaleApply':
      case 'scaleCancel':
        return resizeAction(cmd, n, v, p)
      case 'setOptions': {
        const x = s.templates.find(y=>y.id===p.template)
        if (!x) return
        const entry = templateReview(x,p)[n]
        if (!entry?.configure) return
        const line = entry.next || entry.i
        const d = dish(line.dish)
        const version = setVersion(d)
        const choices = {...line.optionsChosen}
        if (!entry.next) delete choices.market
        return mn.openOptions({...choices,store:d.store,dish:d.id,qty:line.qty,note:line.note,forSet:true},item=>{
          if (current().p !== p || x.items[n] !== entry.i || setVersion(dish(d.id)) !== version)
            return toast(t('菜单已变化，请重新核对','The menu changed. Review again.'))
          p.setChoices ??= {}
          p.setChoices[n] = {version,item}
          render()
        })
      }
      case 'resizeSet':
        return go('T06', {template:p.template,resize:true,setChoices:p.setChoices})
      case 'reuse': {
        const x = s.templates.find((y) => y.id === n)
        if (!x) return
        const items = templateReview(x,p).flatMap(y=>y.next ? [copy(y.next)] : [])
        if (!items.length) return render()
        const created = newTable(x.store)
        created.count = x.count
        created.items = items
        return go('T01', { table: created.id })
      }
      case 'member': {
        if (!a || a.items || !isOwner(a) || !mutable(a)) return
        const nick = val('member')
        if (!nick) return missing()
        a.members ??= []
        if (a.members.includes(nick)) return toast(t('请换一个昵称', 'Choose another nickname'))
        a.preview = null
        a.guestTaste = ''
        a.guestGoal = ''
        a.members.push(nick)
        a.shared = true
        a.actor = nick
        a.guestView = false
        a.guestPortions = {}
        record(a, t('加入协作', 'Joined'))
        notify(a, nick + ' 加入了协作', nick + ' joined')
        // Completing an invitation consumes its form and preview. Back should
        // never reopen them or place a second copy of the same table on the stack.
        const destination = a.items ? 'T01' : 'L02'
        const key = a.items ? 'table' : 'list'
        while (historyV2.length > 1 && ['C01', 'C02'].includes(current().id) &&
               (!current().p[key] || current().p[key] === a.id)) historyV2.pop()
        if (current().id === destination && current().p[key] === a.id) {
          if (a.items) s.active = a.id
          render(current().y || 0)
        } else {
          const y = current().y || 0
          go(destination, groupParams(a))
          historyV2.at(-2).y = y
        }
        return toast(t('已添加同行人', 'Companion added'))
      }
      default:
        return handleTable(cmd, n, v, a)
    }
    render()
  }

  function removedNotice(a, message, refresh) {
    const snapshot = a.undo[0]
    toast(message, () => {
      if (a.undo[0] === snapshot && mutable(a)) handleTable('undo', null, null, a, refresh)
    })
  }

  // The menu may be pinned to a different table from s.active. Keep its edits
  // on the same history as the review page, including one undo for a full clear.
  window.diningCart = {
    cost,
    editable: a => canManageTable(a) && a.status === 'draft' && !a.shared &&
      !a.pending && !a.told?.length && !a.served?.length,
    step(a, item, delta, refresh) {
      const n = a.items.indexOf(item)
      if (!this.editable(a) || n < 0 || (delta !== 1 && delta !== -1)) return
      if (delta > 0 && dish(item.dish)?.soldOut) return
      handleTable('qty', n, delta, a, refresh)
    },
    clear(a, refresh) {
      if (!this.editable(a) || !a.items.length || !edit(a, t('清空已选菜品', 'Cleared cart'))) return
      a.items = []
      a.editing = a.swapping = null
      refresh()
      removedNotice(a, t('已清空购物车', 'Cart cleared'), refresh)
    },
    undo(a, snapshot, refresh) {
      if (this.editable(a) && snapshot && a.undo?.[0] === snapshot) handleTable('undo', null, null, a, refresh)
    },
  }
  function handleTable(cmd, n, v, a, refresh = render) {
    if (!a || a.left) return
    const hostOnly = [
      'advance',
      'finishEmpty',
      'fees',
      'staffLine',
      'shown',
      'kick',
      'transfer',
      'invites',
      'resetInvite',
      'disband',
    ]
    if (hostOnly.includes(cmd) && !isOwner(a)) return toast(t('仅发起人可操作', 'Host only'))
    const original = a
    const preview = current().id === 'T03' && previews.get(current().p)
    if (preview && ['previewQty','previewSwap','previewLock','again','adjust','apply'].includes(cmd)) {
      if (preview.guard !== guardState(original))
        return toast(t('这一桌有变化，请重新预览', 'Table changed. Preview again.'))
      a = preview.working
    }
    const i = a.items?.[n],
      r = a.preview?.[n]
    if (
      a.status === 'ended' &&
      ![
        'lang',
        'pendingStaff',
        'delta',
        'staffNote',
        'removeStaffNote',
        'restoreStaffNote',
        'portions',
      ].includes(cmd)
    )
      return
    switch (cmd) {
      case 'qty':
      case 'remove':
        if(cmd==='qty' && seating.kind(i)){
          if(v>0 && seating.covers(a).reduce((n,row)=>n+row.qty,0)>=seating.adults(a))return toast(seating.changeGuests())
          if(seating.kind(i).whole && v<0){
            if(!confirm(t('这套菜单全桌同选，移除全桌的这套菜单？','Remove this menu for the whole table?')))return
            cmd='remove'
          }
        }
        if (!i || !edit(a, t('调整 ', 'Changed ') + name(i))) return
        i.qty = cmd === 'remove' ? 0 : i.qty + v
        if (i.qty <= 0) {
          a.items.splice(n, 1)
          removedNotice(a, t('已移除 ', 'Removed ') + name(i), refresh)
        }
        document.getElementById('announcement').textContent =
          name(i) + (i.qty > 0 ? t('，共 ' + i.qty + ' 份', ', ' + i.qty + ' total') : t('，已移除', ', removed'))
        a.editing = a.swapping = null
        break
      case 'lock':
        if (i && edit(a, t('修改锁定', 'Changed lock'))) i.locked = i.locked === false
        break
      case 'edit':
        return editItem(a,i,n)
      case 'configure':
        if (!i?.optionsChosen || dish(i.dish)?.store!==a.store) return
        return mn.openOptions({...i.optionsChosen,table:a.id,store:a.store,dish:i.dish,
          qty:i.qty, note:i.note,replace:n,editLine:i})
      case 'undo':
        if (!a.undo?.length) return
        clearNotice()
        if (!isOwner(a) && !Array.isArray(a.undo[0])) return toast(t('请由发起人撤销这次调整', 'Only the host can undo this change'))
        if (
          a.shared &&
          !confirm(
            t('恢复上一版？', 'Restore previous version?') +
              '\n' +
              (a.undo[0].items || a.undo[0]).map((x) => name(x) + ' × ' + x.qty).join('\n'),
          )
        )
          return
        if (s.offline && a.shared && !a.pending) a.offlineBase = copy(a.items)
        const previous = a.undo.shift()
        if (Array.isArray(previous)) a.items = previous
        else {
          const { undoKind, ...restored } = previous
          Object.assign(a, restored)
          const plan = s.plans.find((y) => y.table === a.id)
          if (plan) {
            plan.count = a.count
            if ('party' in previous) plan.party = [...(a.party || [])]
          }
        }
        a.preview = null
        a.editing = a.swapping = null
        if (a.status === 'confirmed') {
          a.status = 'draft'
          a.recheck = true
        }
        record(a, t('撤销上次调整', 'Undid a change'))
        break
      case 'finishEmpty':
        if (a.status !== 'dining' || a.items.length) return
        if (a.pending || (a.shared && s.offline)) return toast(t('请先同步这桌的修改', 'Sync changes first'))
        if (!confirm((a.told?.length ? t('请先向店员确认取消。', 'Confirm cancellations with staff first. ') : '') +
          (a.shared ? finishQuestion(a) : t('结束这桌？不会记入吃过的菜。', 'Finish without recording a meal?')))) return
        a.journalDismissed = true
        markEnded(a)
        root('H01')
        return toast(t('已结束这桌', 'Table finished'))
      case 'advance':
        if (!a.items.length) return
        if (seating.issue(a))return toast(seating.issue(a))
        if (a.pending || (a.shared && s.offline))
          return toast(t('先同步再确认', 'Sync before confirming'))
        if (
          risk(a) &&
          a.status === 'draft' &&
          !confirm(risk(a) + '\n' + t('已经核对并保留这些菜？', 'Reviewed and keep these dishes?'))
        )
          return
        if (a.status === 'draft' || a.status === 'confirmed') {
          // Edits made while ordering must not undo dishes already ordered.
          const beforeStart = { status: a.status, recheck: a.recheck, undo: a.undo }
          const fromStaff=current().id==='T05'
          a.undo = []
          a.recheck = false
          a.editing = a.swapping = null
          a.status = 'dining'
          const now = new Date()
          a.startedLocal = new Date(now - now.getTimezoneOffset()*60000).toISOString().slice(0,16)
          a.served = copy(a.items)
          if (a.shared) notify(a, '已开始用餐', 'Meal started')
          else {
            record(a, state(a))
            const logLength = a.log.length
            if (fromStaff) returnToTable(a)
            else render(0)
            return toast(t('已开始用餐', 'Meal started'), () => {
              if (a.status !== 'dining' || a.log.length !== logLength)
                return toast(t('这一桌已有变动', 'The table has changed'))
              Object.assign(a, beforeStart)
              delete a.startedLocal
              delete a.served
              record(a, t('撤销开始用餐', 'Meal start undone'))
              render()
            })
          }
        } else if (a.status === 'dining') {
          const saved = s.meals.find(m => m.table === a.id)
          if (!a.shared && !saved) return go('S02', { table: a.id, finish: true })
          if (!confirm(finishQuestion(a))) return
          markEnded(a)
          if (saved) return go('S03', { meal: saved.id })
          s.messages.unshift(mealReminder(a))
          return go('S02', { table: a.id })
        }
        record(a, state(a))
        if (current().id==='T05') return returnToTable(a)
        return render(0)
      case 'prefs':
      case 'suggest': {
        if (cmd === 'suggest' && s.offline)
          return toast(t('联网后再试，仍可保存条件', 'Reconnect for suggestions. Preferences can be saved.'))
        const values = preferences(a)
        if (!values) return
        if (cmd === 'prefs') {
          commitPreferences(a, values)
          returnToTable(a)
          return toast(t('已保存搭配条件', 'Preferences saved'))
        }
        const working = { ...copy(a), ...values, pendingPrefs: values, preview: null, blockedByRequest: false }
        proposal(working, val('request'), !!n)
        if (!n && !working.preview.length && hasLimits(working) && menuFor(a.store).length>0) {
          const prior = historyV2.at(-2)
          const reuse = prior?.id === 'D01' && prior.p.store === a.store && !prior.p.targetTable
          const params = reuse ? prior.p : { store: a.store }
          params.forTable = a.id
          pendingMenu.set(params, { id: a.id, guard: guardState(a), values })
          if (!reuse) return go('D01', params)
          historyV2.pop()
          return render(0)
        }
        return showPreview(a, working, false, !n && !!working.preview.length)
      }
      case 'previewSwap': {
        if (!r) return
        const alternatives = replacements(a,a.preview,n,true)
        if (!alternatives.length)
          return toast(
            t(
              '没有其他普通单品，可返回菜单选择规格菜。',
              'No other simple items. Return to the menu for custom options.',
            ),
          )
        return previewChoices(a,original,n,r,alternatives)
      }
      case 'previewQty':
        if (r) {
          r.qty += v
          document.getElementById('announcement').textContent = name(r) + ' × ' + r.qty
          if (r.qty <= 0) {
            const prior = a.preview
            a.preview.splice(n, 1)
            toast(t('已移除', 'Removed') + ' · ' + name(r), () => {
              if (a.preview !== prior || a.preview.some(item => item.dish === r.dish && item.spec === r.spec)) return
              r.qty = 1
              a.preview.splice(n, 0, r)
              render()
            })
          }
        }
        break
      case 'previewLock':
        if (r) r.locked = r.locked === false
        break
      case 'adjust':
      case 'again':
        if (s.offline) return toast(t('请联网后重试', 'Reconnect to continue'))
        if (JSON.stringify(a.items) !== a.snapshot)
          return toast(t('原清单有变，请重新选择搭配条件', 'Table changed. Start a new preview.'))
        proposal(a, cmd === 'adjust' ? val('adjust') : '')
        if (a.preview.length) prepareMeal(current().p)
        return render(0)
      case 'apply':
        if (!validPreview(a))
          return toast(t('原清单有变，请重新预览', 'Table changed. Preview again.'))
        if (!preview) return
        return applyPreview(original, a)
      case 'resetRate': {
        if (current().id !== 'T04' || !mutable(a) || !isOwner(a) || preferred() === currency(a)) return
        const p = current().p
        p.rateEdit = {unit:preferred(), auto:true}
        const editor = rateEditor(a,p)
        const input = document.getElementById('dn-rate')
        input.value = editor.value
        input.closest('label').querySelector('.amount-error')?.remove()
        document.querySelector('.rate-controls').innerHTML = editor.controls
        return
      }
      case 'fees': {
        if (!mutable(a) || !isOwner(a) || !validInputs('.charge-options')) return
        const p = current().p
        const pending = [...document.querySelectorAll('.portion-fields input')].map(el => el.value)
        a.rules = chargeValues()
        if (preferred() !== currency(a) && p.rateEdit?.unit === preferred()) {
          if (p.rateEdit.auto) {
            if (a.rateCurrency === preferred()) {
              delete a.rate
              delete a.rateBase
              delete a.rateCurrency
              delete a.rateManual
              delete a.rateDate
            }
          } else {
            a.rate = num('rate')
            a.rateBase = currency(a)
            a.rateCurrency = preferred()
            a.rateManual = true
            a.rateDate = localPlanDay()
          }
        }
        delete p.rateEdit
        if (a.status === 'confirmed') {
          a.status = 'draft'
          a.recheck = true
        }
        record(a, t('更新费用', 'Updated charges'))
        document.querySelector('.charge-options').open = false
        render(0)
        document.querySelectorAll('.portion-fields input').forEach((el,n) => { el.value = pending[n] })
        if (current().p.personal) displayIntake(a, true)
        return toast(t('已更新本桌费用','Charges updated'))
      }
      case 'portions': {
        if (!validInputs('.portion-options')) return
        savePortions(a)
        // The charge editor may have unsubmitted changes.
        const saved = save()
        displayIntake(a, true)
        document.querySelector('.intake-result').scrollIntoView({block:'nearest'})
        if (saved) toast(t('已更新个人估算', 'Personal estimate updated'))
        return
      }
      case 'lang':
        a.staffLanguage = n
        break
      case 'pendingStaff':
        current().p.delta = false
        current().p.onlyPending = !current().p.onlyPending
        break
      case 'delta':
        current().p.onlyPending = false
        current().p.delta = !current().p.delta
        break
      case 'staffChoice': {
        if (current().id !== 'T01' || !mutable(a)) return
        const text = staffChoices(a)[n]
        if (!text) return
        const lines = (a.staffNote || '').split('\n').filter(x => x && x !== text)
        if (v) lines.push(text)
        a.staffNote = lines.join('\n')
        a.phraseLines = (a.phraseLines || []).filter(line => lines.includes(line))
        render()
        return
      }
      case 'removeStaffNote':
      case 'restoreStaffNote':
      case 'staffNote': {
        const page = current().p
        if (cmd === 'restoreStaffNote') {
          if (!page.removedNote || a.staffNote) return
          Object.assign(a, page.removedNote)
          delete page.removedNote
        } else {
          const next = cmd === 'removeStaffNote' ? '' : val('staffNote')
          if (!next && a.staffNote)
            page.removedNote = { staffNote: a.staffNote, phraseLines: a.phraseLines || [] }
          else delete page.removedNote
          a.staffNote = next
          a.phraseLines = (a.phraseLines || []).filter((x) => next.split('\n').includes(x))
        }
        delete page.noteDraft
        render()
        document.querySelector('#dn-staffNote')?.closest('details')?.removeAttribute('open')
        const message = document.getElementById('staff-message')
        message?.scrollIntoView({ block: 'nearest' })
        document.getElementById('announcement').textContent = a.staffNote
          ? t('已更新展示内容', 'Staff view updated')
          : t('已移除要求', 'Request removed')
        return
      }
      case 'staffLine':
        clearNotice()
        markStaff(a, n)
        break
      case 'shown': {
        const prior = copy(a.told || [])
        markStaff(a)
        toast(t('已标记为告知店员', 'Marked as communicated to staff'), () => {
          a.told = prior
          record(a, t('撤回全部标记', 'Undid batch mark'))
          render()
        })
        break
      }
      case 'actor':
        if (!isOwner(a) || (n && !a.members.includes(n))) return toast(t('成员只能以自己的身份编辑', 'Members edit as themselves'))
        a.actor = n
        break
      case 'kick':
        if (!confirm(t('移除这位同行人？', 'Remove this companion?'))) return
        if (a.actor === a.members[n]) a.actor = ''
        record(a, t('移除 ', 'Removed ') + a.members[n])
        if (a.memberLimits) delete a.memberLimits[a.members[n]]
        a.members.splice(n, 1)
        a.inviteVersion = (a.inviteVersion || 1) + 1
        break
      case 'disband':
        if (!confirm(t('结束清单协作？已选内容会保留。', 'Stop sharing and keep this list?'))) return
        a.members = []
        a.memberLimits = {}
        a.actor = ''
        a.shared = false
        a.invites = false
        a.inviteVersion = (a.inviteVersion || 1) + 1
        record(a, t('解散协作', 'Ended collaboration'))
        break
    }
    refresh()
  }
})()
