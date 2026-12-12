// ENJOY • A table is an editable shortlist, never a restaurant order.
// Keep arithmetic in cents. Unknown amounts stay unknown even when the known subtotal is zero.
function diningEstimate(lines, people, rules = {}) {
  const cents = (x) => Math.round((Number(x) + Number.EPSILON) * 100)
  const missing = lines.filter((x) => x.price == null || x.price === '' || !Number.isFinite(+x.price))
  const food = lines.reduce((n, x) => (missing.includes(x) ? n : n + cents(x.price) * x.qty), 0)
  const gap = Math.max(0, cents(rules.minimum || 0) - food)
  const uncertain = !!missing.length || (gap > 0 && !rules.topUp)
  const minimum = !missing.length && rules.topUp ? gap : 0
  const extras = cents(rules.extra || 0) + people * cents(rules.cover || 0)
  const base = food + minimum + extras
  const serviceBase = rules.foodOnly ? food + minimum : base
  const service = Math.round((serviceBase * (rules.service || 0)) / 100)
  const tax = rules.included
    ? 0
    : Math.round(((base + (rules.excludeServiceTax ? 0 : service)) * (rules.tax || 0)) / 100)
  return { food, gap, minimum, extras, service, tax, total: base + service + tax, missing, uncertain }
}

// Illustrative cross-rates, deliberately frozen for design review.
window.reviewRate = (from, to) => {
  const perSGD = { SGD: 1, CNY: 5.2, USD: 0.74, JPY: 110, EUR: 0.69, THB: 25 }
  return perSGD[from] && perSGD[to] ? { rate: perSGD[to] / perSGD[from], date: '2026-12-10' } : null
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
.dining .d-price>strong{flex-shrink:0}
.dining .d-block{padding:16px 0;border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent)}
.dining .d-hero{font-size:2rem;letter-spacing:-.035em;font-weight:720}
.dining .d-photo{width:74px;height:80px;object-fit:cover;border-radius:12px;flex-shrink:0}
.dining .d-tag{font-size:.78em;color:var(--blue);font-weight:650}
.dining button.d-btn{font:inherit;font-weight:550;font-size:.91em;min-height:44px;min-width:44px;border:0;border-radius:13px;padding:9px 14px;color:inherit;background:color-mix(in srgb,currentColor 6%,transparent);line-height:1.25;white-space:normal}
.dining button.d-selected{color:var(--on-action);background:var(--action)}
.dining button.d-main{color:var(--on-action);background:var(--action);width:100%;font-weight:650;font-size:1em;margin:12px 0 4px;min-height:50px}
.dining button.d-link{color:var(--blue);background:transparent;padding:5px}
.dining button.d-warn{color:#ff9587}
.dining button:disabled{opacity:.45}
.dining .d-note{border-inline-start:3px solid #ce883d;padding:5px 12px;margin:12px 0;font-size:.9em}
.dining label.d-field{display:block;margin:12px 0;font-size:.91em;font-weight:600}
.dining .d-field input,.dining .d-field select,.dining .d-field textarea{display:block;width:100%;min-height:46px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:12px;padding:10px;margin-top:5px;background:transparent;color:inherit;font:inherit;font-weight:400;font-size:max(16px,1rem)}
.dining .d-check{display:flex;align-items:center;gap:10px;min-height:46px}
.dining .d-check input{width:21px;height:21px;accent-color:var(--blue)}
.dining .d-big{font-size:1.5rem;font-weight:650;line-height:1.35}
.dining .d-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.dining .d-tools{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px}
.dining .d-tools .d-btn{padding:7px 5px;color:var(--blue);background:transparent}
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
  const headcount = (label, k, n) =>
    '<div class="party-count"><label for="dn-' +
    k +
    '">' +
    label +
    '</label><div>' +
    ib('minus', t('减少', 'Remove ') + label, 'stepGuests(this,-1)') +
    '<input id="dn-' +
    k +
    '" type="number" inputmode="numeric" min="0" max="1000" step="1" value="' +
    n +
    '">' +
    ib('plus', t('增加', 'Add ') + label, 'stepGuests(this,1)') +
    '</div></div>'
  window.stepGuests = (el, delta) => {
    const input = el.parentElement.querySelector('input')
    input.value = Math.min(1000, Math.max(0, Math.floor(+input.value || 0) + delta))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    motion.tick(input, delta)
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
  const button = (label, cmd, args = [], kind = '') =>
    `<button aria-label="${esc(label === '+' ? t('增加一份', 'Add one serving') : label === '−' ? t('减少一份', 'Remove one serving') : label)}" class="d-btn d-${kind}"${['lang', 'pendingStaff', 'delta'].includes(cmd) ? ' aria-pressed="' + (kind === 'selected') + '"' : ''} onclick="diningAction(${esc(JSON.stringify([cmd, ...args]))})">${esc(label)}</button>`
  const main = (l, c, ...a) => button(l, c, a, 'main')
  const link = (l, id, p = {}, kind = '') => button(l, 'go', [id, p], kind)
  const dock = html => '<div class="sticky d-bar">' + html + '</div>'
  const wrap = (l, html) => title(l) + diningSkin + `<div class="dining" data-page="${current().id}">${html}</div>`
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
  const currency = (a) => a.currency || store(a.store)?.currency || 'SGD'
  const fmt = (a, v) => money(v, currency(a))
  const cost = (a, i) =>
    i.price == null ? t('待询价', 'Ask price') : (i.estimated ? '≈ ' : '') + fmt(a, i.price * i.qty)
  const rules = (a) => a.rules || store(a.store)?.rules || {}
  const estimate = (a) => diningEstimate(a.items, a.count, rules(a))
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
    const label = state === 'partial' ? t('已知部分', 'Known subtotal') : t('预计消费', 'Estimate')
    return {
      total,
      missing: e.missing.length,
      uncertain: e.uncertain,
      state,
      label,
      value: state === 'empty' ? '—' : state === 'unknown' ? t('待询价', 'Ask price') : fmt(a, total),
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
  window.canFinishRecorded = (m) => {
    const a = m.table && table(m.table)
    return !!(a && mutable(a) && a.owner !== false && !a.guestView)
  }
  window.finishRecorded = (m) => {
    if (!canFinishRecorded(m)) return
    const a = table(m.table)
    if (a.shared && (s.offline || a.pending)) return toast(t('请先同步这桌的修改', 'Sync changes first'))
    if (
      !confirm(
        a.shared
          ? t(
              '结束后所有成员都不能再改菜。结束这一桌？',
              'Finish for everyone? Nobody can edit afterwards.',
            )
          : t('结束后不能再改菜。结束这一桌？', 'Finish this table? It will become read-only.'),
      )
    )
      return
    a.status = 'ended'
    a.final = copy(a.items)
    record(a, state(a))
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
    /过敏|忌口|不能吃|不吃|不辣|免辣|不要辣|allerg|avoid|intoleran|no spice|not spicy/i.test(text || '')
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
    [d.name, d.en, d.ingredients, d.ingredientsEn, d.category, d.categoryEn]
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
      /鸡蛋|蛋类|\beggs?\b/,
      /牛肉|beef/,
      /猪肉|pork/,
      /乳制品|牛奶|dairy|milk/,
    ]
    return (
      groups.some((g) => g.test(limits) && g.test(description)) ||
      words(limits).some((k) => description.includes(k))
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
  function conversion(a) {
    if (preferred() === currency(a)) return null
    if (a.rateCurrency === preferred() && a.rateManual)
      return a.rate ? { rate: a.rate, date: a.rateDate, manual: true } : null
    return reviewRate(currency(a), preferred())
  }
  const convert = (a, n) =>
    money(conversion(a).rate * n, preferred())
  const converted = (a, n) => (conversion(a) ? '<small>≈ ' + convert(a, n) + '</small>' : '')
  // Divide integer cents before formatting half-cent estimates.
  const perPerson = (total, count) => Math.round(Math.round(total * 100) / count) / 100
  const summary = (a) => {
    const e = estimate(a),
      sum = e.total / 100
    if (!a.items.length) return note(t('选菜后可查看预计消费。', 'Choose dishes to see an estimate.'))
    if (e.missing.length === a.items.length && !sum)
      return note(
        t(
          '所有菜品均待询价，暂时无法计算总额和人均。',
          'All prices are unknown. Total and per-person estimates are unavailable.',
        ),
      )
    const budget = a.budget || 0
    return (
      `<small>${e.uncertain ? t('已知部分', 'Known subtotal') : t('预计消费', 'Estimate')} · ${a.count}${t(' 人', ' people')}</small><div class="d-hero">${fmt(a, sum)}</div>${converted(a, sum)}` +
      (a.count && !e.uncertain
        ? line(t('人均', 'Per person'), fmt(a, perPerson(sum, a.count)) + converted(a, sum / a.count))
        : '') +
      (budget
        ? line(t('预算', 'Budget'), fmt(a, budget) + converted(a, budget)) +
          (e.uncertain && sum > budget
            ? line(t('已知费用超出预算', 'Known costs over budget'), fmt(a, sum - budget))
            : e.uncertain
              ? note(
                  t(
                    '还有费用未计入，暂时无法确定剩余预算。',
                    'Missing charges. Budget comparison unavailable.',
                  ),
                )
              : line(
                  sum > budget ? t('超出', 'Over') : t('剩余', 'Remaining'),
                  fmt(a, Math.abs(budget - sum)),
                ))
        : '') +
      (e.missing.length ? note(t('尚未计入', 'Excluded') + ' · ' + e.missing.map(name).join('、')) : '')
    )
  }
  const stepper = (item, index, cmd) =>
    '<span class="d-qty" role="group" aria-label="' + esc([name(item),item.spec].filter(Boolean).join(' · ')) + '">' +
      button('−', cmd, [index, -1]) + '<b data-value>' + item.qty + '</b>' + button('+', cmd, [index, 1]) +
    '</span>'
  function swapLabel(a, n, d, qty) {
    const items = a.preview.map((item, i) => i === n ? { ...menuItem(d), qty } : item)
    const proposed = bill({ ...a, items })
    const price = d.price == null ? t('待询价', 'Ask price') : fmt(a, d.price)
    const warning = dishConflict(a,d) ? t('可能涉及忌口','Check dietary restrictions')
      : a.budget && proposed > a.budget ? t('超预算 ', 'Over budget by ') + fmt(a, proposed - a.budget) : ''
    return [name(d), price, warning].filter(Boolean).join(' · ')
  }
  const mealOverview = (a) => {
    const bill = diningSummary(a)
    const qty = a.items.reduce((sum, i) => sum + i.qty, 0)
    const detail = [a.count + t(' 人', ' people'), a.items.length + t(' 道', ' dishes'), qty + t(' 份', ' servings')]
    if (bill.missing) detail.push(bill.missing + t(' 道待询价', ' unpriced'))
    const amount = bill.state === 'unknown' ? '' :
      '<div class="overview-cost"><strong class="d-hero">' + bill.value + '</strong>' +
      (a.count && !bill.uncertain ? '<span>' + t('人均 ', 'Each ') + fmt(a, perPerson(bill.total, a.count)) + '</span>' : '') + '</div>' +
      converted(a, bill.total)
    return '<section class="meal-overview">' +
      '<small>' + esc(detail.join(' · ')) + '</small>' +
      (bill.uncertain ? '<small>' + t('只计已知费用', 'Known costs only') + '</small>' : '') + amount +
      (a.budget ? '<small>' + t('预算 ', 'Budget ') + fmt(a,a.budget) +
        (bill.total > a.budget ? ' · <b class="over-budget">' + t('超出 ', 'Over by ') + fmt(a,bill.total-a.budget) + '</b>'
          : bill.uncertain ? '' : ' · ' + t('剩余 ', 'Left ') + fmt(a,a.budget-bill.total)) + '</small>' : '') + '</section>'
  }
  const row = (a, i, extra = '', editable = false) =>
    `<div class="d-row">${i.img ? `<img alt="" class="d-photo" src="${esc(i.img)}">` : ''}<div><strong>${esc(name(i))}</strong><small>${esc([i.spec, i.note].filter(Boolean).join(' · '))}</small></div><strong>${editable ? '' : '×' + +i.qty + '<br>'}${cost(a, i)}${i.price == null ? '' : converted(a, i.price * i.qty)}</strong></div>${extra}`
  const tableButtons = (a, totals) => {
    const p = { table: a.id }
    return (
      '<div class="d-tools">' +
      tableBudget(a, totals) +
      (a.shared || a.guestView ? link(t('成员与记录', 'Activity'), 'C02', p) : '') +
      button(t('更多', 'More'), 'tableMore') +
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
  const sizingReason = (a, i) => {
    const d = dish(i.dish)
    if (!d || d.soldOut)
      return t('当前菜单不可用，保留原项待核对', 'Unavailable. Verify the original selection.')
    if (i.price == null || i.estimated || d.kind || i.spec || i.note)
      return t('需核对价格、规格或备注，保留原份数', 'Keep original. Check price, options or notes.')
    if (quantity(a.told || [], i) || quantity(a.served || [], i))
      return t(
        '已沟通或已开始用餐，保留原份数',
        'Already discussed or present at meal start. Quantity kept.',
      )
    if (i.locked !== false || !i.suggested)
      return t('自选或锁定，默认不变', 'Your pick or locked. Kept by default.')
    return ''
  }
  const resizeSignature = (a, x) =>
    JSON.stringify([
      sizingStamp(a),
      x ? templateReview(x) : a.items.map((i) => [dish(i.dish)?.kind, dish(i.dish)?.soldOut]),
    ])
  function resizeSource(p) {
    const x = p.template ? s.templates.find((y) => y.id === p.template) : null
    if (p.template && !x) return null
    const review = x ? templateReview(x) : []
    const a = x ? { ...x, items: review.flatMap((y) => (y.next ? [y.next] : [])) } : table(p.table)
    if (!a || (!x && (!mutable(a) || !isOwner(a) || a.pending || (a.shared && s.offline)))) return null
    return { a, x, review }
  }
  function resizePanel(p) {
    const src = resizeSource(p)
    if (!src)
      return wrap(
        t('调整人数', 'Change party size'),
        note(t('请由发起人在同步完成后调整。', 'The host can adjust once changes are synced.')),
      )
    const { a, x, review } = src
    const signature = resizeSignature(a, x)
    if (p.scale?.signature !== signature)
      p.scale = { signature, count: a.count, qty: a.items.map((i) => i.qty) }
    const draft = p.scale
    const next = {
      ...a,
      count: draft.count,
      items: a.items.map((i, n) => ({ ...i, qty: draft.qty[n] })),
      budget: a.per ? (a.budget * draft.count) / a.count : a.budget,
    }
    const skipped = review.filter((y) => !y.next)
    const compare = (b) =>
      !b.items.length || (!bill(b) && estimate(b).missing.length === b.items.length)
        ? '—'
        : fmt(b, bill(b)) + (estimate(b).uncertain ? t('（已知）', ' known') : '')
    const hint = t(
      '只有未锁定的推荐单品会按人数调整，四舍五入，至少一份。自选菜默认保留，特殊规格需要单独核对。',
      'Only unlocked suggestions scale with the party size, rounded to at least one serving. Your picks stay by default. Review special options separately.',
    )
    return wrap(
      t('调整人数', 'Change party size'),
      '<h2>' +
        esc(place(a)) +
        '</h2>' +
        '<div class="d-pair" style="align-items:center">' +
        number(t('新人数', 'New party size'), 'newCount', draft.count, 1) +
        button(t('预览份数', 'Preview quantities'), 'scalePreview') +
        '</div>' +
        '<small>' +
        hint +
        '</small>' +
        block(
          line(a.count + t(' 人 · 当前价格', ' guests · current prices'), compare(a)) +
            '<h3>' +
            t('调整后', 'After adjustment') +
            '</h3>' +
            summary(next),
        ) +
        (skipped.length
          ? note(
              t(
                '以下菜未计入，请在新桌中重新选择或询价：',
                'Not included. Review options or prices at the new table: ',
              ) + skipped.map((y) => name(y.i)).join('、'),
            )
          : '') +
        next.items
          .map((i, n) => {
            const old = a.items[n],
              reason = sizingReason(a, i)
            const fixed =
              !dish(i.dish) ||
              dish(i.dish).soldOut ||
              i.price == null ||
              i.estimated ||
              dish(i.dish).kind ||
              i.spec ||
              i.note ||
              quantity(a.told || [], i) ||
              quantity(a.served || [], i)
            return block(
              row(next, i) +
                line(t('原份数 → 新份数', 'Before → After'), old.qty + ' → ' + i.qty) +
                '<small>' +
                esc(reason || t('按人数估算，可手动修改', 'Scaled estimate. Adjust as needed.')) +
                '</small>' +
                (fixed ? '' : actions(button('−', 'scaleQty', [n, -1]), button('+', 'scaleQty', [n, 1]))),
            )
          })
          .join('') +
        (risk(next) ? note(risk(next)) : '') +
        '<div class="sticky d-bar">' +
        button(t('取消', 'Cancel'), 'scaleCancel') +
        main(
          x ? t('按预览新建一桌', 'Create from preview') : t('应用到这一桌', 'Apply to table'),
          'scaleApply',
        ) +
        '</div>',
    )
  }
  function resizeAction(cmd, n, v, p) {
    if (cmd === 'scaleCancel') return back()
    const src = resizeSource(p)
    if (!src || p.scale?.signature !== resizeSignature(src.a, src.x)) {
      render(0)
      return toast(t('原内容有变化，请重新核对', 'Selection changed. Review again.'))
    }
    const { a, x } = src,
      draft = p.scale,
      count = Number(val('newCount'))
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 1000 ||
      count < (a.children || 0) ||
      count < (a.party?.length || 0)
    )
      return toast(t('请核对人数、儿童和同行人', 'Check party size, children and companions'))
    if (cmd === 'scalePreview') {
      draft.count = count
      draft.qty = a.items.map((i) =>
        sizingReason(a, i) ? i.qty : Math.max(1, Math.round((i.qty * count) / a.count)),
      )
      return render(0)
    }
    if (count !== draft.count) return toast(t('请先点预览份数', 'Preview the new party size first'))
    if (cmd === 'scaleQty') {
      draft.qty[n] = Math.max(1, draft.qty[n] + v)
      return render()
    }
    const target = x ? newTable(x.store) : a
    if (!x) {
      if (a.count === count && a.items.every((i, j) => i.qty === draft.qty[j])) return back()
      if (!edit(a, t('调整人数', 'Party size changed') + ' ' + a.count + ' → ' + count)) return
      a.undo[0] = { undoKind:'resize', items: a.undo[0], count: a.count, budget: a.budget, per: a.per }
    }
    if (target.per) target.budget = (target.budget * count) / target.count
    target.count = count
    target.items = a.items.map((i, j) => ({ ...i, qty: draft.qty[j] }))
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
    const parts = [a.count + t(' 人', ' guests')]
    if (a.budget) {
      parts.push(t('预算 ', 'Budget ') + fmt(a, a.budget))
      if (totals.total > a.budget) {
        const label = totals.uncertain ? t('已知费用超出预算 ', 'Known costs over budget by ') : t('超出 ', 'Over by ')
        parts.push('<b class="over-budget">' + label + fmt(a, totals.total - a.budget) + '</b>')
      } else if (!totals.uncertain) parts.push(t('剩余 ', 'Left ') + fmt(a, a.budget - totals.total))
    }
    if (totals.missing) parts.push(totals.missing + t(' 道待询价', ' unpriced'))
    else if (totals.uncertain) parts.push(t('最低消费待核对','Check minimum spend'))
    else if (a.count) parts.push(t('人均 ', 'Each ') + fmt(a, perPerson(totals.total, a.count)))
    return '<small class="table-budget">' + parts.join(' · ') + '</small>'
  }
  function undoTitle(a) {
    const last = a.undo[0]
    if (last.undoKind === 'resize') return t('撤销人数调整','Undo resize')
    if (last.undoKind === 'suggestion') return t('撤销搭配','Undo suggestion')
    if (!Array.isArray(last)) return t('撤销上次调整','Undo changes')
    return a.status === 'dining' ? t('撤销改菜','Undo edit') : t('撤销选菜','Undo selection')
  }
  pages.T01 = (p) => {
    if (p.resize) return resizePanel(p)
    const a = active(p)
    if (!a) return empty()
    if (a.left)
      return wrap(t('这一桌', 'Table'), note(t('你已离开，无法继续编辑。', 'You left this table.')))
    p = { table: a.id }
    const showStaffFirst = a.status === 'draft' && !a.staffViewed && !a.told?.length && isOwner(a)
    const live = mutable(a),
      totals = diningSummary(a),
      owner = isOwner(a)
    if (live && !a.items.length && !a.told?.length && a.status === 'draft' && !a.pending && !a.shared && owner)
      return wrap(t('这一桌', 'Table'),
        '<h2>' + esc(place(a)) + '</h2>' +
        '<p class="muted">' + esc([a.count + t(' 人', ' guests'),
          a.budget ? t('预算 ', 'Budget ') + fmt(a, a.budget) : '', a.date?.replace('T', ' ')]
          .filter(Boolean).join(' · ')) + '</p>' +
        link(t('去选菜', 'Choose dishes'), 'D01', { store: a.store, forTable: a.id }, 'main') +
        actions(button(t('AI 帮我点', 'Suggest a meal'), 'planMeal'),
          a.undo?.length ? button(undoTitle(a), 'undo') : '',
          button(t('更多', 'More'), 'tableMore')))

    return wrap(
      t('这一桌', 'Table'),
      `<div class="table-heading"><h2>${esc(place(a))}</h2><span class="d-tag">${state(a)}${a.date ? ' · ' + esc(a.date) : ''}</span></div>` +
        (!live ? tableBudget(a, totals) : '') +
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
        (live ? tableButtons(a, totals) : link(t('保存或复用', 'Save or reuse'), 'T06', p)) +
        a.items
          .map((i, n) =>
            block(
              row(a, i, '', live) +
                (a.status === 'dining' && i.qty > quantity(a.served || [], i)
                  ? note(t('新增 ', 'Added ') + (i.qty - quantity(a.served || [], i)))
                  : '') +
                (live
                  ? '<div class="d-controls">' + stepper(i, n, 'qty') +
                    (i.optionsChosen && dish(i.dish)?.kind && dish(i.dish).store===a.store && a.editing!==n
                      ? button(t('修改规格','Change options'),'configure',[n],'link') : '') +
                    button(t('调整', 'Edit'), 'edit', [n], 'link') +
                    (a.swapping === n ? button(t('取消', 'Cancel'), 'swap', [n], 'link') : '') +
                    '</div>'
                  : '') +
                (a.editing === n && live ? editItem(a, i, n) : '') +
                (a.swapping === n && live ? swapOptions(a, n) : ''),
              'line-' + (i.motionId ??= uid()),
            ),
          )
          .join('') +
        (live
          ? actions(
              a.items.length
                ? link(t('继续选菜', 'Add dishes'), 'D01', { store: a.store, forTable: a.id })
                : '',
              button(t('AI 帮我点', 'Suggest a meal'), 'planMeal'),
              a.undo?.length && (owner || Array.isArray(a.undo[0]))
                ? button(undoTitle(a), 'undo')
                : '',
            )
          : '') +
        (risk(a) ? note(risk(a)) : '') +
        (live && a.items.length && a.status !== 'dining'
          ? '<small class="order-status">' +
            t('需向店员下单', 'Order with staff in person') +
            '</small>'
          : '') +
        '<div class="sticky d-bar"><button class="d-total" aria-label="' +
          t('费用与营养明细', 'Costs and nutrition') + ' · ' + totals.label + ' ' + totals.value + '" onclick="go(\'T04\',{table:s.active})"><small>' +
        totals.label + ' ›</small><strong>' + totals.value +
        '</strong></button>' +
        (a.items.length || a.told?.length ? link(t('给店员看', 'Show staff'), 'T05', p, showStaffFirst ? 'main' : 'staff') : '') +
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
    )
  }
  function editItem(a, i, n) {
    return (
      field(t('规格与做法', 'Options'), 'spec', i.spec) +
      field(t('给店员的备注', 'Note for staff'), 'note', i.note) +
      number(
        t('本次单价，留空为未知', 'Unit price, blank if unknown') + ' · ' + currency(a),
        'unit',
        i.price ?? '',
      ) +
      '<label class="d-check"><input type="checkbox" id="dn-keep" ' +
      (i.locked !== false ? 'checked' : '') +
      '>' +
      t('AI 重新搭配时保留这道菜', 'Keep this dish when replanning') +
      '</label>' +
      actions(
        button(t('保存修改', 'Save changes'), 'editSave', [n]),
        button(t('换一道', 'Replace'), 'swap', [n]),
        button(t('删除', 'Remove'), 'remove', [n], 'warn'),
      )
    )
  }
  function swapOptions(a, n) {
    const options = dishes().filter((d) => d.store === a.store && d.id !== a.items[n].dish)
    return (
      `<small>${t('选择替代菜品，原规格不保留。', 'Choose a replacement. Options reset.')}</small>` +
      actions(...options.map((d) => button(name(d), 'swapWith', [n, d.id]))) +
      (options.length ? '' : t('暂无其他菜品', 'No alternatives'))
    )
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
    updatePartySummary(a)
    values[k] = el.type === 'checkbox' ? el.checked : el.value
    clearDraft(a)
    s.formDrafts.unshift({ id: draftKey(a), value: values })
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
    if (r.amount > 0 && currency(a) === 'SGD') {
      fields.budget = r.amount
      fields.basis = r.per ? 'each' : 'all'
      fields.budgetCurrency = 'SGD'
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
  function updatePartySummary(a) {
    const output = document.getElementById('party-summary')
    if (!output || !a) return
    const count = num('adults') + num('children')
    const amount = num('budget')
    const each = document.querySelector('[name=budget-basis]:checked')?.value === 'each'
    const unit = val('budgetCurrency') || currency(a)
    const total = each ? amount * count : amount
    const invalidParty = !count || count > 1000 || document.querySelector('.party-count input:invalid')
    const invalidBudget = document.getElementById('dn-budget').matches(':invalid') || +val('budget') > 9999999
    const summary = invalidParty ? t('用餐人数须为 1 至 1000 的整数','Enter a party size from 1 to 1000')
      : invalidBudget ? t('请检查预算金额','Check the budget amount')
      : count + t(' 人', count === 1 ? ' guest' : ' guests') +
        (total ? t(' · 整桌预算 ', ' · Total ') + money(total, unit) +
          (!each && count > 1 ? t(' · 人均约 ', ' · ≈ ') + money(total/count, unit) + t('', ' each') : '')
          : t(' · 预算不限',' · No budget limit'))
    if (output.textContent === summary) return
    output.textContent = summary
    motion.tick(output)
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
    const fx = conversion(a)
    const usual =
      !a.budgetSet && !a.budget && (currency(a) === preferred() || fx)
        ? Math.max(0, +profile.budget || 0)
        : 0
    const foreign = fx && (usual || a.budgetCurrency === preferred())
    const hasRequest = p.request?.mild || draftFor(a)?.value.request || a.request
    const requestField = isOwner(a) ? field(t('其他要求', 'Other requests'), 'request', a.request) : ''
    return wrap(
      t('手动配置', 'Meal preferences'),
      '<header class="plan-place">' + pic(store(a.store)?.img) + '<div><h2>' + esc(place(a)) + '</h2>' +
      (a.items.length ? '<small>' + t('保留已选的 ' + a.items.length + ' 道菜', 'Keeping your picks · ' + a.items.length) + '</small>' : '') +
      '</div></header>' +
        (isOwner(a) ? (
        pair(
          headcount(t('成人', 'Adults'), 'adults', a.count - (a.children || 0)),
          headcount(t('儿童', 'Children'), 'children', a.children || 0),
        ) +
        pair(
          field(
            t('预算', 'Budget') + (fx ? '' : ' · ' + currency(a)),
            'budget',
            usual ||
              +((a.per ? a.budget / a.count : a.budget) * (foreign ? fx.rate : 1)).toFixed(2) ||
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
        (fx
          ? select(
              t('预算币种', 'Budget currency'),
              'budgetCurrency',
              foreign ? preferred() : currency(a),
              [
                [currency(a), currency(a)],
                [preferred(), preferred()],
              ],
            ) +
            note(
              '1 ' +
                currency(a) +
                ' ≈ ' +
                fx.rate.toFixed(4) +
                ' ' +
                preferred() +
                ' · ' +
                (fx.manual ? t('手填', 'Manual') : t('参考汇率', 'Reference rate')) +
                ' ' +
                fx.date,
            )
          : '')
        ) : note(t('人数和预算由发起人设置。', 'The host sets party size and budget.'))) +
        field(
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
                t('仅用于本次搭配，不分享档案。', 'For this suggestion only. Profiles stay private.') +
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
        '</details>' +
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
    const values = {
      count,
      children: kids,
      budgetSet: true,
      per: document.querySelector('[name=budget-basis]:checked')?.value === 'each',
      budgetCurrency: val('budgetCurrency') || currency(a),
      budget: +(
        (num('budget') *
          (document.querySelector('[name=budget-basis]:checked')?.value === 'each' ? count : 1)) /
        (val('budgetCurrency') === preferred() ? conversion(a)?.rate || 1 : 1)
      ).toFixed(2),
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
    if (!a.guestView) {
      const affinity = journal.affinity?.(d) || 0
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
    if (d.signature) add(2, '本店招牌', 'House specialty')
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
      reason: reasons.slice(0, 2).join(' · ') || t('按现有菜单补足份数', 'Adds a serving from this menu'),
    }
  }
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
          : previous.filter((i) => i.locked !== false || !i.suggested || more || less || swap),
    )
    const candidates = dishes()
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
    const mainDish = d => ['主食','主菜','海鲜'].includes(d?.category)
    const needsMain = !base.some(i => mainDish(dish(i.dish)))
    candidates.sort((x, y) =>
      cheaper
        ? x.d.price - y.d.price
        : priority(y) - priority(x) || (needsMain ? Number(mainDish(y.d)) - Number(mainDish(x.d)) : 0) || (a.budget ? x.d.price - y.d.price : 0),
    )
    // A low price alone should never turn a dinner for two into tea and soup.
    // Keep manual picks, promote a main first and leave drinks for explicit requests.
    if (!review && !more && !less && !/饮料|饮品|喝|drink|beverage/i.test(request)) {
      const firstMain = needsMain && candidates.find(x => mainDish(x.d))
      const tier = x => x === firstMain ? 0 : x.d.category === '饮品' ? 3 :
        x.d.category === '汤品' && !x.d.signature ? 2 : 1
      candidates.sort((x,y) => tier(x) - tier(y))
    }
    const portions = (arr) => arr.reduce((n, i) => n + i.qty, 0)
    if (less && !review && !excluded) {
      const i = base.findLastIndex((x) => x.locked === false && x.suggested)
      if (i >= 0) base.splice(i, 1)
    }
    // Replace just one suggested line, preserving its position and quantity.
    // If nothing fits, keep the original rather than silently removing it.
    const index = swap ? base.findLastIndex(i=>i.suggested && i.locked === false) : -1
    const desired = more ? portions(base) + 1 : target(a)
    if (!review && !restrictions(a) && !excluded && !less)
      for (const { d, reason } of candidates) {
        if (swap ? index < 0 : portions(base) >= desired) break
        if (swap && d.category === '饮品') continue
        const item = {
          ...menuItem(d),
          locked: false,
          suggested: true,
          reason: cheaper ? t('优先选择低价单品', 'Prioritised lower prices') : reason,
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
    if (restrictions(working) || restrictionRequest(text) || request.mild) return
    applyMealRequest(working, request)
    if (request.children != null) working.children = Math.min(working.count, request.children)
    if ((working.children || 0) > working.count || working.party?.length > working.count) return
    if (a && a.per && a.budget && !request.amount) working.budget = a.budget * working.count / a.count
    const swap = /换一道|swap/i.test(text)
    const retry = /换一套|try again/i.test(text)
    const adjust = swap || retry || /加一|再加|多一|少一|减一|more|another|one less|remove/i.test(text)
    working.preview = adjust && previous?.store === working.store ? copy(previous.preview) : null
    const prior = working.preview
    proposal(working, retry ? '' : text)
    if (!working.preview.length) return
    const unchanged = (swap || retry) && prior && samePicks(working.preview,prior)
    const summary = diningSummary({...working, items:working.preview})
    const show = () => {
      const source = a || newTable(venue.id)
      working.id = source.id
      working.chatRequest = request
      working.pendingPrefs = {count:working.count, children:working.children || 0, budget:working.budget, per:!!working.per,
        budgetSet:!!working.budgetSet, budgetCurrency:currency(working)}
      showPreview(source,working)
    }
    return {store:working.store, preview:working.preview, summary, show, unchanged}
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
      const available = dishes().some((d) => d.store === a.store)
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
      '<div class="preview-place">' + esc(place(a)) + '</div>' + mealOverview(temp) +
        (a.requested ? `<div class="d-chat">${esc(a.requested)}</div>` : '') +
        '<small class="preview-hint">' + t('预览不会改动这一桌', 'Preview only. Your picks stay unchanged.') + '</small>' +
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
              row(a, i, '', true) +
                '<small class="pick-reason">' + esc(i.suggested
                  ? (a.guestView ? t('本桌搭配建议', 'Table suggestion') : i.reason || t('本店菜单', 'From this menu'))
                  : t('你选的', 'Your pick')) + '</small>' +
                '<div class="d-controls">' + stepper(i, n, 'previewQty') +
                  button(t('换一道', 'Replace'), 'previewSwap', [n], 'link') +
                  button(i.locked !== false ? t('已锁定', 'Locked') : t('锁定', 'Lock'), 'previewLock',
                    [n], i.locked !== false ? 'locked' : 'link') + '</div>',
              'preview-' + (i.motionId ??= uid()),
            ),
          )
          .join('') +
        (portions < target(a)
          ? note(t('还未配足。可调整预算、手选规格或补菜。', 'Below target. Adjust budget or add dishes.'))
          : '') +
        '<small class="portion-note">' + t('份量和特殊要求请向店员确认。','Check portions and requests with staff.') + '</small>' +
        field(t('还想怎么调整？', 'What would you change?'), 'adjust') +
        actions(
          button(t('调整', 'Adjust'), 'adjust'),
          button(t('重新搭配', 'Try again'), 'again'),
          link(t('改条件', 'Preferences'), 'T02', p),
        ) +
        '<div class="sticky d-bar preview-bar">' +
          '<div><small>' + (estimate(temp).uncertain ? t('已知小计','Known subtotal') : t('预计消费','Estimate')) +
          '</small><strong data-value>' + diningSummary(temp).value + '</strong></div>' +
          link(t('返回这一桌', 'Back to table'), 'T01', p, 'link') +
          main(t('用这套搭配', 'Use this selection'), 'apply') + '</div>',
    )
  }
  function nutrition(a, resultsOnly = false) {
    const keys = ['kcal', 'protein', 'fat', 'carbs'],
      totals = [0, 0, 0, 0],
      own = [0, 0, 0, 0],
      missing = [0, 0, 0, 0]
    const labels = [t('热量', 'Energy'), t('蛋白质', 'Protein'), t('脂肪', 'Fat'), t('碳水', 'Carbs')]
    const knownOwn = [false, false, false, false]
    const fields = a.items
      .map((i, n) => {
        const d = dish(i.dish) || {},
          mine = Math.min(i.qty, (a.guestView ? a.guestPortions : a.portions)?.[key(i)] ?? 0)
        keys.forEach((k, j) => {
          const v = i[k] ?? d[k]
          if (v == null) missing[j]++
          else {
            totals[j] += v * i.qty
            own[j] += v * mine
            if (mine > 0) knownOwn[j] = true
          }
        })
        return field(name(i) + ' · ' + t('最多', 'max') + ' ' + i.qty, 'portion' + n, mine,
          'number', 'min="0" max="'+i.qty+'" step="any" inputmode="decimal"')
      })
      .join('')
    const results =
      (resultsOnly ? '<small>'+t('已更新个人估算','Personal estimate updated')+'</small>' : '') +
      labels
        .map((l, j) =>
          line(
            l,
            missing[j] === a.items.length
              ? '—'
              : totals[j].toFixed(1) +
                  ' / ' +
                  (knownOwn[j] ? own[j].toFixed(1) : '—') +
                  (j ? ' g' : ' kcal'),
          ),
        )
        .join('') +
      (missing.some(Boolean) ? note(t('部分营养数据缺失。', 'Some nutrition values are missing.')) : '')
    if (resultsOnly) return results
    return (
      '<h2>' +
      t('整桌 / 我的摄入', 'Table / My intake') +
      '</h2><small>' +
      t(
        '按菜单和基础份量估算，未含额外加料。只汇总已知项目，未填食用量或缺数据时显示 —。',
        'Estimates for standard servings. Extras excluded. A dash means no portion entered or data unavailable.',
      ) +
      '</small><div class="intake-result" role="status">' +
      results +
      '</div><h3>' +
      t('我实际吃了几份？', 'How many servings did I eat?') +
      '</h3>' +
      fields +
      main(t('更新个人估算', 'Update my estimate'), 'portions')
    )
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
    error.textContent = bad.max ? t('请输入 0 到 '+bad.max+' 份','Enter 0 to '+bad.max+' servings')
      : bad.valueAsNumber > 9999999 ? t('数值过大','Value too large')
      : t('请输入零或正数','Enter zero or a positive value')
    panel.querySelector('.amount-error')?.remove()
    bad.closest('label').append(error)
    return false
  }
  document.addEventListener('input',event=>{
    if (current().id !== 'T04') return
    event.target.closest('label')?.querySelector('.amount-error')?.remove()
    if (event.target.closest('.portion-options')) {
      document.querySelector('.intake-result > small')?.remove()
      return
    }
    const panel = event.target.closest('.charge-options')
    if (!panel) return
    const a = table(current().p.table)
    if (!a) return
    const output = panel.querySelector('output')
    const result = diningSummary({...a,rules:chargeValues()})
    output.textContent = invalidInput(panel) ? t('请检查输入的数值','Check the values')
      : result.label+' '+result.value
    motion.tick(output)
  })
  pages.T04 = (p) => {
    const a = active(p)
    if (!a) return empty()
    const e = estimate(a),
      r = rules(a),
      moneyLine = (l, n) => line(l, fmt(a, n / 100))
    const fx = conversion(a),
      rate = fx?.rate || 0
    return wrap(
      t('费用与营养', 'Costs and nutrition'),
      '<section class="meal-overview cost-overview"><b>'+esc(place(a))+'</b>'+summary(a)+'</section>' +
        block(
          '<div class="cost-items">'+a.items.map(i=>line(esc(name(i)) + ' × ' + i.qty +
            (i.spec?'<small>'+esc(i.spec)+'</small>':''),cost(a,i))).join('')+'</div>' +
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
            (e.gap && !e.minimum
              ? note(t('已知菜价距低消还差 ', 'Known food total below minimum by ') + fmt(a, e.gap / 100))
              : '') +
            '<small>' +
            t(
              '费用按当前设置估算，请向门店核实。',
              'Estimated from current settings. Confirm charges with the restaurant.',
            ) +
            '</small>',
        ) +
        (preferred() !== currency(a)
          ? block(
              rate
                ? line(t('参考换算', 'Approximate'), convert(a, e.total / 100)) +
                    '<small>' +
                    (fx.manual ? t('手填汇率', 'Entered rate') : t('参考汇率', 'Reference rate')) +
                    ' · 1 ' +
                    currency(a) +
                    ' ≈ ' +
                    rate.toFixed(4) +
                    ' ' +
                    preferred() +
                    ' · ' +
                    esc(fx.date) +
                    '</small>'
                : note(t('汇率不可用，仅显示原币。', 'No rate available. Original currency only.')),
            )
          : '') +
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
              number(t('每人餐位费', 'Per guest'), 'cover', r.cover || 0),
              number(t('其他费用', 'Other fees'), 'extra', r.extra || 0),
            ) +
            number(t('最低消费', 'Minimum'), 'minimum', r.minimum || 0) +
            check(t('不足时收取差额', 'Charge shortfall'), 'topUp', r.topUp) +
            (preferred() !== currency(a)
              ? number('1 ' + currency(a) + ' → ' + preferred(), 'rate', rate)
              : '') +
            '<div class="charge-apply"><output aria-live="polite"></output>' +
            main(t('重新计算', 'Recalculate'), 'fees') +
            '</div></details>'
          : '') +
        (a.items.length ? '<details class="meal-extras portion-options"><summary>' + icon('food') +
          t('营养与个人摄入', 'Nutrition and my portions') + '</summary>' + nutrition(a) + '</details>' : ''),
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
    const selected = pairs.map(([zh,en]) => lang==='zh' ? zh : lang==='en' ? en : en+' / '+zh)
    const other = item.spec.split(' · ').slice(pairs.length)
    return (selected.length ? '<p>'+esc(selected.join(' · '))+'</p>' : '') +
      other.map(x=>staffRequest(x,lang)).join('')
  }
  // Translate only whole, recognised phrases; never drop qualifiers or infer allergies.
  function staffRequest(value, lang, verified = false) {
    if (!value) return ''
    // The app creates this weight itself. A note containing other words still needs review.
    if (/^≈ [0-9]+ g$/.test(value))
      return '<p>' + (lang === 'zh' ? '每份 ' + value : value + ' each') + '</p>'
    const normal = (x) =>
      x
        .trim()
        .toLowerCase()
        .replace(/[。.!！]+$/, '')
    const pair = phrases.find((pair) => pair.some((x) => normal(x) === normal(value)))
    const translated = pair ? (lang === 'zh' ? pair[0] : pair[1]) : ''
    if (pair)
      return (
        '<p>' +
        esc(translated) +
        (normal(value) !== normal(translated)
          ? '<br><small>' + esc(value) + '</small>'
          : lang !== 'zh' && lang !== 'en'
            ? '<br><small>' + esc(pair[0]) + '</small>'
            : '') +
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
    const rows = communication(a),
      remaining = rows.filter((i) => i.pending),
      canMark = mutable(a) && isOwner(a)
    if (canMark && a.status === 'draft') a.staffViewed = true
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
        '<div class="staff-sheet">' +
        (p.onlyPending || p.delta ? '<h2>' + (a.staffLanguage === 'zh'
          ? (p.onlyPending ? '待沟通' : '加菜') : (p.onlyPending ? 'Changes' : 'Additional items')) + '</h2>' : '') +
        (list.length
          ? list
              .map((i) => {
                const qty = p.delta ? i.added : p.onlyPending && i.shown ? Math.abs(i.pending) : i.qty
                const sign = p.onlyPending && i.shown ? (i.pending > 0 ? '+' : '−') : ''
                const change = i.shown && i.pending ? i.shown + ' → ' + i.qty : ''
                const label = !i.pending
                  ? t('已告知店员', 'Already communicated')
                  : change
                    ? t('份数有变，请向店员确认', 'Confirm the quantity change')
                    : t('待告知店员', 'Not yet communicated')
                return block(
                  '<div class="d-big">' +
                    (i.qty
                      ? sign + qty + ' × '
                      : a.staffLanguage === 'zh'
                        ? '请确认取消 · '
                        : 'Please confirm removal · ') +
                    esc(a.staffLanguage === 'zh' ? i.name : i.en || i.name) +
                    '</div>' +
                    (!['en', 'zh'].includes(a.staffLanguage) && i.en !== i.name ? esc(i.name) : '') +
                    staffOptions(i,a.staffLanguage) + staffRequest(i.note,a.staffLanguage) +
                    (change ? '<div class="staff-change">' +
                      (a.staffLanguage === 'zh' ? '总份数' : a.staffLanguage === 'en' ? 'Total' : 'Total · 总份数') +
                      ' ' + change + '</div>' : '') +
                    '<div class="staff-status">' +
                    (change || !i.pending ? '<small>' + label + '</small>' : '') +
                    (canMark
                      ? button(
                          i.pending ? t('标记已告知', 'Mark communicated') : t('撤回标记', 'Unmark'),
                          'staffLine',
                          [i.id],
                          'link',
                        )
                      : '') + '</div>',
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
              '<div id="staff-message" class="d-big" style="white-space:pre-line">' +
                a.staffNote
                  .split('\n')
                  .map((x) => staffRequest(x, a.staffLanguage, a.phraseLines?.includes(x)))
                  .join('') +
                '</div>',
            )
          : '') +
        '</div>' +
        '<div class="staff-meta"><small>' + remaining.length +
          t(' 项待沟通 · 标记不会提交订单', ' pending · Nothing is sent') + '</small>' +
          link(t('沟通', 'Phrases'), 'X05', p, 'link') + '</div>' +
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
        dock(link(t('回到这一桌', 'Return to table'), 'T01', { table: a.id }, 'main')),
    )
  }
  function templateReview(x) {
    return x.items.map((i) => {
      const d = dish(i.dish)
      if (!d || d.soldOut) return { i, issue: t('已失效，不加入', 'Unavailable, skipped') }
      if (d.kind || d.price == null)
        return {
          i,
          issue: t('请在新桌中重新选规格或询价', 'Choose options or price again in the new table'),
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
          d.price !== i.price
            ? t('现价 ', 'Now ') + fmt(x, d.price)
            : t('按当前菜单加入', 'Use current menu'),
      }
    })
  }
  pages.T06 = (p) => {
    if (p.resize) return resizePanel(p)
    const a = p.table ? active(p) : null,
      x = s.templates.find((y) => y.id === p.template)
    if (x)
      return wrap(
        t('复用前核对', 'Review before reuse'),
        '<h2>' +
          esc(x.name) +
          '</h2>' +
          esc(place(x)) +
          templateReview(x)
            .map(({ i, issue }) => block(row(x, i) + '<small>' + esc(issue) + '</small>'))
            .join('') +
          note(
            t(
              '保留原方案。新桌需重新核对规格、价格和本次忌口。',
              'Original stays unchanged. Check options, prices and restrictions for this meal.',
            ),
          ) +
          link(t('换人数再用', 'Adjust for a different party'), 'T06', { template: x.id, resize: true }) +
          main(t('创建新的一桌', 'Start a new table'), 'reuse', x.id) +
          link(t('分享方案', 'Share set'), 'P01', { kind: 'table', id: x.id }),
      )
    return wrap(
      t('搭配方案', 'Saved sets'),
      (a?.items.length
        ? block(
            field(t('方案名称', 'Set name'), 'template', place(a)) +
              main(t('保存当前搭配', 'Save these dishes'), 'template', a.id),
          )
        : '') +
        (s.templates.length ? '<h2>' + t('我的方案', 'My sets') + '</h2>' : '') +
        (s.templates.length
          ? s.templates
              .map((y) =>
                block(
                  link(y.name + ' · ' + y.items.length + t(' 道菜', ' dishes'), 'T06', {
                    template: y.id,
                  }),
                ),
              )
              .join('')
          : a?.items.length ? '' : t('暂无已保存的搭配', 'No saved meals yet')),
    )
  }
  const group = (p) => (p.list ? s.lists.find((x) => x.id === p.list) : table(p.table || s.active))
  const isOwner = (a) => a.owner !== false && !a.guestView
  const groupName = (a) =>
    a.items ? (store(a.store)?.private ? t('私人一桌', 'Private table') : place(a)) : a.name
  const groupParams = (a) => (a.items ? { table: a.id } : { list: a.id })
  pages.C01 = (p) => {
    if (!p.table && !p.list) return wrap(t('一起点菜', 'Choose together'),
      s.tables.filter(mutable).map(x => block(link(tableLabel(x), 'C01', { table:x.id }))).join('') +
        link(t('先选一家店', 'Choose a restaurant'), 'H01', {}, 'main'))
    const a = group(p)
    if (!a || a.left) return empty()
    return wrap(t('一起点菜', 'Choose together'),
      '<h2>' + esc(groupName(a)) + '</h2>' +
      (isOwner(a) && mutable(a)
        ? '<p class="muted">' + t('把手机交给下一位，填个称呼就能接着选菜。', 'Pass the phone. Enter a name to take a turn.') + '</p>' +
          field(t('称呼', 'Name'), 'member')
        : '') +
      link(t('成员和操作记录', 'Members and activity'), 'C02', p, 'link') +
      (isOwner(a) && mutable(a) ? dock(main(t('添加同行人', 'Add companion'), 'member')) : ''))
  }
  pages.C02 = (p) => {
    const a = group(p)
    if (!a || a.left) return wrap(t('成员', 'Members'), note(t('无法访问', 'Unavailable')))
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
        (isOwner(a) && a.shared && a.members.length ? button(t('结束轮流点菜', 'Finish taking turns'), 'disband', [], 'warn') : '') +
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
    ['少辣', 'Mild, please.'],
    ['里面有花生吗？', 'Does this contain peanuts?'],
    ['请问有交叉接触的风险吗？', 'Could there be any cross-contact?'],
    ['请问今天多少钱？', 'What is the price today?'],
    ['这道菜够几个人吃？', 'How many people does this serve?'],
    ['请少放辣。', 'Less spicy, please.'],
    ['请不要放香菜。', 'No coriander, please.'],
  ]
  window.editStaffPhrase = input => {
    const p = current().p
    p.raw = input.value
    delete p.phrase
    document.querySelector('.phrase-result')?.remove()
  }
  pages.X05 = (p) =>
    wrap(
      t('和店员沟通', 'Talk to staff'),
      (dish(p.dish) ? '<div class="phrase-context">'+pic(menuPhoto(dish(p.dish))?.src)+
          '<div><b>'+esc(name(dish(p.dish)))+'</b><small>'+esc(place({store:dish(p.dish).store}))+'</small></div></div>' : '') +
      (p.phrase ? '<section class="phrase-result" role="status"><div class="d-big">'+esc(p.phrase[1])+
        '</div><p>'+esc(p.phrase[0])+'</p>'+
        (p.table ? main(t('加入店员展示', 'Add to staff view'), 'phraseNote') : '')+'</section>' : '') +
        '<form class="phrase-form" onsubmit="event.preventDefault();diningAction([&quot;translate&quot;])">' +
        field(t('输入想说的话', 'What would you like to say?'), 'phrase', p.raw,'text',
          'autocomplete="off" enterkeyhint="go" placeholder="'+t('如：少辣','e.g. Mild, please')+'" oninput="editStaffPhrase(this)"') +
        '<button class="d-btn d-main">'+t('查看双语表达', 'Show both languages')+'</button></form>' +
        // Keep alternate wordings for exact input matching, not as duplicate shortcuts.
        [
          [t('食材与过敏', 'Ingredients and allergies'), [0, 1, 2, 11, 12]],
          [t('口味与做法', 'Preferences'), [3, 5, 6, 15, 16]],
          [t('价格与分量', 'Price and portions'), [4, 13, 14]],
        ].map(([label, ids]) => '<h3>' + label + '</h3>' + ids.map(n => {
          const [zh,en] = phrases[n]
          return btn('<span class="grow">' + esc(t(zh,en)) + '<small>' + esc(t(en,zh)) +
            '</small></span>' + icon('next'), 'diningAction(["phrase",' + n + '])', 'line')
        }).join('')).join(''),
    )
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
      const d = dishes().find(
        (x) =>
          (!(venue || a) || x.store === (venue?.id || a.store)) &&
          [x.name, x.en].some((n) => n && q.toLowerCase().includes(n.toLowerCase())),
      )
      if (d) {
        reply =
          name(d) +
          ' · ' +
          (t(d.ingredients, d.ingredientsEn) || t('请向店员核对食材。', 'Check ingredients with staff.'))
        links = [[t('看菜品', 'View dish'), 'D03', { store: d.store, dish: d.id }]]
      } else {
        const { hits } = searchMatches(criteria)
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
      case 'planMeal':
        return s.offline ? go('T02',{table:a.id}) : openMealAssistant(a.store,a)
      case 'tableMore':
        return choose(t('这一桌', 'Table'), [
          ...(isOwner(a) && mutable(a) ? [
            ...(a.items.length ? [[t('按人数调整份数', 'Adjust for party size'), () => go('T01', { table: a.id, resize: true })]] : []),
            [t('一起点菜', 'Choose together'), () => go('C01', { table: a.id })],
          ] : []),
          ...(!a.shared && !a.guestView
            ? [[t('操作记录', 'Activity'), () => go('C02', { table: a.id })]]
            : []),
          ...(a.items.length ? [[t('分享', 'Share'), () => go('P01', { kind: 'table', id: a.id })]] : []),
          ...(a.items.length || s.templates.length
            ? [[t('保存或复用搭配', 'Save or reuse a set'), () => go('T06', { table: a.id })]]
            : []),
        ])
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
        p.phrase = phrases[n]
        return render(0)
      case 'translate': {
        const q = val('phrase')
        if (!q) return missing()
        p.raw = q
        const match = phrases.find((x) =>
          x.some((z) => z.replace(/[？?。.!！]/g, '') === q.replace(/[？?。.!！]/g, '')),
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
      case 'scalePreview':
      case 'scaleQty':
      case 'scaleApply':
      case 'scaleCancel':
        return resizeAction(cmd, n, v, p)
      case 'reuse': {
        const x = s.templates.find((y) => y.id === n)
        if (!x) return
        const created = newTable(x.store)
        created.count = x.count
        created.items = templateReview(x).flatMap((y) => (y.next ? [y.next] : []))
        return go('T01', { table: created.id })
      }
      case 'template': {
        const x = table(n),
          label = val('template')
        if (!x || !label) return missing()
        const saved = {
          id: uid(),
          name: label,
          store: x.store,
          count: x.count,
          items: copy(x.items),
          currency: currency(x),
        }
        s.templates.unshift(saved)
        return go('T06', { template: saved.id })
      }
      case 'member': {
        if (!a || !isOwner(a) || !mutable(a)) return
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

  function handleTable(cmd, n, v, a) {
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
        if (!i || !edit(a, t('调整 ', 'Changed ') + name(i))) return
        i.qty = cmd === 'remove' ? 0 : i.qty + v
        if (i.qty <= 0) {
          a.items.splice(n, 1)
          const snapshot = a.undo[0]
          toast(t('已移除 ', 'Removed ') + name(i), () => {
            if (a.undo[0]===snapshot && mutable(a)) handleTable('undo',null,null,a)
          })
        }
        document.getElementById('announcement').textContent =
          name(i) + (i.qty > 0 ? t('，共 ' + i.qty + ' 份', ', ' + i.qty + ' total') : t('，已移除', ', removed'))
        a.editing = a.swapping = null
        break
      case 'lock':
        if (i && edit(a, t('修改锁定', 'Changed lock'))) i.locked = i.locked === false
        break
      case 'edit':
        a.swapping = null
        a.editing = a.editing === n ? null : n
        break
      case 'swap':
        a.editing = null
        a.swapping = a.swapping === n ? null : n
        break
      case 'swapWith': {
        const d = dish(v)
        if (!i || !d || d.store !== a.store || d.soldOut) return toast(t('暂不可选', 'Unavailable'))
        a.swapping = null
        if (d.kind) return go('D04', { table: a.id, store: a.store, dish: v, replace: n })
        edit(a, t('换成 ', 'Swapped for ') + name(d))
        a.items[n] = { ...menuItem(d), qty: i.qty }
        break
      }
      case 'configure':
        if (!i?.optionsChosen || dish(i.dish)?.store!==a.store) return
        return go('D04', {...i.optionsChosen,table:a.id,store:a.store,dish:i.dish,
          qty:i.qty, note:i.note,replace:n,editLine:i})
      case 'editSave':
        if (val('unit') !== '' && +val('unit') < 0)
          return toast(t('价格不能为负', 'Enter a nonnegative price'))
        if (!i || !edit(a, t('调整规格或价格', 'Edited options or price'))) return
        if (val('spec') !== i.spec || (val('unit') === '' ? null : num('unit')) !== i.price) {
          delete i.optionsChosen
          delete i.bilingual
        }
        Object.assign(i, {
          spec: val('spec'),
          locked: yes('keep'),
          note: val('note'),
          price: val('unit') === '' ? null : num('unit'),
        })
        a.editing = null
        break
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
        if (a.status !== 'dining' || a.items.length || a.pending) return
        if (!confirm((a.told?.length ? t('请先向店员确认取消。', 'Confirm cancellations with staff first. ') : '') +
          t('结束这桌？不会记入吃过的菜。', 'Finish without recording a meal?'))) return
        a.status = 'ended'
        a.journalDismissed = true
        a.final = []
        record(a, state(a))
        root('H01')
        return toast(t('已结束这桌', 'Table finished'))
      case 'advance':
        if (!a.items.length) return
        if (a.shared && (s.offline || a.pending))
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
            render(0)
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
          if (
            !confirm(t('结束后不能再改菜。结束这次用餐？', 'Finish this table? The selection becomes read-only.'))
          )
            return
          a.status = 'ended'
          a.final = copy(a.items)
          s.messages.unshift({
            id: uid(),
            kind: 'plan',
            createdAt: Date.now(),
            name: '确认这顿实际吃过的菜',
            en: 'Confirm what you ate',
            route: 'S02',
            p: { table: a.id },
            read: false,
            afterMeal: true,
          })
          record(a, state(a))
          return go('S02', { table: a.id })
        }
        record(a, state(a))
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
        if (!n && !working.preview.length && hasLimits(working) && dishes().some(d => d.store === a.store)) {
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
        const alternatives = dishes().filter(
          (d) => d.store === a.store && !d.kind && !d.soldOut && !a.preview.some((i) => i.dish === d.id),
        )
        if (!alternatives.length)
          return toast(
            t(
              '没有其他普通单品，可返回菜单选择规格菜。',
              'No other simple items. Return to the menu for custom options.',
            ),
          )
        return choose(
          t('替换', 'Replace') + ' · ' + name(r),
          alternatives.map((d) => [
            swapLabel(a, n, d, r.qty),
            () => {
              a.preview[n] = { ...menuItem(d), qty: r.qty, locked: true }
              render()
            },
          ]),
        )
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
        if (
          !a.preview ||
          a.previewRestrictions !== restrictions(a) ||
          a.previewGuest !== !!a.guestView ||
          JSON.stringify(a.items) !== a.snapshot
        )
          return toast(t('原清单有变，请重新预览', 'Table changed. Preview again.'))
        if (!preview) return
        if (samePicks(original.items, a.preview) && samePreferences(original, a.pendingPrefs)) {
          clearDraft(original)
          return returnToTable(original)
        }
        if (!edit(original, t('应用搭配', 'Applied suggestion'))) return
        if (a.pendingPrefs && isOwner(original)) {
          const before = Object.fromEntries(Object.keys(a.pendingPrefs).map(k => [k, original[k] ?? null]))
          original.undo[0] = { undoKind:'suggestion', items: original.undo[0], ...before }
        }
        commitPreferences(original, a.pendingPrefs)
        original.items = copy(a.preview)
        original.preview = null
        return returnToTable(original)
      case 'fees':
        if (!mutable(a) || !isOwner(a) || !validInputs('.charge-options')) return
        a.rules = chargeValues()
        if (preferred() !== currency(a) && num('rate') !== conversion(a)?.rate) {
          a.rate = num('rate')
          a.rateCurrency = preferred()
          a.rateManual = true
          a.rateDate = new Date().toLocaleDateString()
        }
        if (a.status === 'confirmed') {
          a.status = 'draft'
          a.recheck = true
        }
        record(a, t('更新费用', 'Updated charges'))
        document.querySelector('.charge-options').open = false
        render(0)
        return toast(t('已更新本桌费用','Charges updated'))
      case 'portions':
        if (!validInputs('.portion-options')) return
        a[a.guestView ? 'guestPortions' : 'portions'] = Object.fromEntries(
          a.items.map((x, j) => [key(x), Math.min(x.qty, num('portion' + j))]),
        )
        // Keep unsubmitted charges and the other disclosure's controls intact.
        save()
        const result = document.querySelector('.intake-result')
        result.innerHTML = nutrition(a, true)
        result.scrollIntoView({block:'nearest'})
        return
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
        if (!confirm(t('结束轮流点菜？已选的菜会保留。', 'Finish taking turns and keep these dishes?'))) return
        a.members = []
        a.memberLimits = {}
        a.actor = ''
        a.shared = false
        a.invites = false
        a.inviteVersion = (a.inviteVersion || 1) + 1
        record(a, t('解散协作', 'Ended collaboration'))
        break
    }
    render()
  }
})()
