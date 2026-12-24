// Keep public quotes outside the user's library. A quote is units per SGD,
// so a cross-rate is target / source. Round only the resulting display price.
window.enjoyRates = (() => {
  const codes = Object.freeze(['SGD','CNY','USD','EUR','JPY','THB','MYR','HKD','GBP','KRW'])
  const key = 'enjoy.fx.v1'
  const hour = 3600000, week = 7 * 24 * hour, retry = 5 * 60000
  let book, request, timer, failed = false
  const validRate = n => Number.isFinite(n) && n > 0 && Number.isFinite(1/n)
  function parse({quotes, fetchedAt}, now) {
    if (!Number.isFinite(fetchedAt) || fetchedAt > now || now - fetchedAt >= week ||
        !Array.isArray(quotes) || quotes.length !== codes.length - 1) return null
    const rows = new Map()
    for (const {base,quote,date,rate} of quotes) {
      if (base !== 'SGD' || quote === base || !codes.includes(quote) || rows.has(quote) ||
          !validRate(rate) || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
      const day = Date.parse(date + 'T00:00:00Z')
      if (!Number.isFinite(day) || new Date(day).toISOString().slice(0,10) !== date ||
          day > now || now - day >= week) return null
      rows.set(quote, {rate,date,day})
    }
    return {rows,fetchedAt,expires:Math.min(...Array.from(rows.values(), row => row.day)) + week}
  }
  try { book = parse(JSON.parse(localStorage.getItem(key) || '{}'), Date.now()) } catch {}

  // A bundled quote is always a cache, never a successful network refresh.
  if(!book && window.enjoyFXSnapshot){
    try{
      book=parse({quotes:window.enjoyFXSnapshot,fetchedAt:Date.now()},Date.now())
      failed=true
    }catch{}
  }

  function get(from,to,a) {
    if (!from || !to || from === to) return null
    if (a?.rateManual && a.rateCurrency === to && (!a.rateBase || a.rateBase === from))
      return validRate(a.rate) ? {rate:a.rate, date:a.rateDate, manual:true} : null
    if (!book) return null
    const source = book.rows.get(from), target = book.rows.get(to)
    if ((!source && from !== 'SGD') || (!target && to !== 'SGD')) return null
    const older = !source || (target && target.day < source.day) ? target : source
    const now = Date.now()
    if (book.fetchedAt > now || now >= book.expires) return null
    const rate = (target?.rate ?? 1) / (source?.rate ?? 1)
    return validRate(rate) ? {rate, date:older.date, cached:failed || s.offline ||
      navigator.onLine === false || now - book.fetchedAt >= hour} : null
  }
  function publicRates(from) {
    // Guests receive the same public rates regardless of the host's settings.
    const rates = {}
    let date, cached = false
    for (const code of codes) {
      const fx = get(from,code)
      if (!fx) continue
      rates[code] = fx.rate
      if (!date || fx.date < date) date = fx.date
      cached ||= fx.cached
    }
    return date ? {date,cached,rates} : null
  }
  function label(fx) {
    if (!fx) return request ? t('正在更新汇率','Updating rates') : t('汇率不可用','Rates unavailable')
    return [fx.manual ? t('手填汇率','Manual rate') : 'Frankfurter',
      fx.cached && t('缓存','Cached'), fx.date].filter(Boolean).join(' · ')
  }
  // Keep secondary amounts separate from menu prices, paid values and share payloads.
  // Dialogs and typing surfaces can refresh these nodes without replacing a form.
  const priced = n => n != null && n !== '' && Number.isFinite(+n) && +n >= 0
  function reference(value, from, {a,unit='',today=false} = {}) {
    if (!priced(value)) return ''
    const to = s.currency || 'SGD'
    const fx = get(from,to,a)
    if (!fx || !Number.isFinite(+value * fx.rate)) return ''
    const prefix = today && !fx.cached && !fx.manual ? t('按现汇率约 ', 'Today ≈ ') : '≈ '
    const amount = money(+value * fx.rate, to)
    return prefix + (to === 'SGD' ? 'SGD ' + amount.slice(1) : amount) + unit +
      (fx.cached ? t(' · 缓存',' · Cached') : '')
  }
  function hint(value, from, options = {}) {
    if (!priced(value) || !codes.includes(from) || from === (s.currency || 'SGD')) return ''
    const {a,unit,today} = options
    return '<span class="fx-ref" data-fx-from="'+from+'" data-fx-value="'+Number(value)+'"' +
      (a?.id ? ' data-fx-table="'+esc(a.id)+'"' : '') +
      (unit ? ' data-fx-unit="'+esc(unit)+'"' : '') + (today ? ' data-fx-today' : '') + '>' +
      esc(reference(value,from,options)) + '</span>'
  }
  // Searches use the catalogue currency. A dining request uses the venue's
  // currency and any rate chosen for that table. Preserve the original input.
  function budgetValue(r, currency='SGD', a) {
    if (!r?.amount) return 0
    if (!r.amountCurrency || currency === r.amountCurrency) return r.amount
    const fx = get(currency,r.amountCurrency,a)
    const local = fx && r.amount / fx.rate
    return Number.isFinite(local) && local >= .005 ? local : null
  }
  function budgetWarning(r) {
    return r.amountCurrency === '?' ? t('请确认预算币种','Confirm the budget currency') :
      t('暂时无法换算预算，请核对金额和币种。','Unable to convert this budget. Check the amount and currency.')
  }
  function updateHints() {
    for (const node of document.querySelectorAll('.fx-ref[data-fx-from]')) {
      const {fxValue,fxFrom,fxTable,fxUnit,fxToday} = node.dataset
      const next = reference(fxValue,fxFrom,{a:fxTable && table(fxTable),unit:fxUnit,today:fxToday!==undefined})
      figures.write(node,next,'odometer')
    }
  }
  function redraw() {
    motion.incoming(redrawRates)
  }
  function redrawRates() {
    const {id} = current()
    updateHints()
    if (id === 'S02') journal.refreshPaid()
    if (id === 'X04') return mn.refreshScanRates()
    document.querySelector('#picker[open] .cart-sheet')?.refreshParty?.()
    document.querySelector('#options[open] .option-sheet')?.refreshRates?.()
    // Never replace a pending edit to charges, a portion, or a table item.
    if (['T01','T04','T06'].includes(id) && document.querySelector('.dining [data-fx-edited]')) return
    if (['H01','H03','H04','D01','D03','T01','T02','T03','T04','T06','M04'].includes(id)) render()
  }
  function schedule(delay) {
    clearTimeout(timer)
    timer = setTimeout(() => refresh(), delay)
  }
  async function load() {
    try {
      const quotes = await deviceRequest({action:'exchangeRates'})
      const fetchedAt = Date.now(), next = parse({quotes,fetchedAt}, fetchedAt)
      if (!next || (book && Array.from(next.rows).some(([k,v]) => v.day < book.rows.get(k).day)))
        throw Error('Invalid quotes')
      book = next
      failed = false
      try { localStorage.setItem(key, JSON.stringify({quotes,fetchedAt})) } catch {}
    } catch { failed = true }
  }
  function refresh(force = false) {
    if (request) return request
    if (!window.enjoyFX || document.hidden) return
    const remaining = book && Math.min(book.fetchedAt + hour, book.expires) - Date.now()
    if (!force && !failed && remaining > 0) return schedule(remaining)
    if (s.offline || navigator.onLine === false) {
      failed = true
      if (book?.expires > Date.now()) schedule(book.expires - Date.now())
      redraw()
      return
    }
    request = load().then(() => {
      request = null
      schedule(failed ? retry : Math.min(hour, book.expires - Date.now()))
      redraw()
    })
    if (current().id === 'M04') render()
    return request
  }
  async function refreshNow() {
    await refresh(true)
    if (current().id !== 'M04') return
    if (!failed) return toast(t('已获取最新参考汇率','Latest reference rates received'))
    toast(publicRates('SGD') ? t('刷新失败，沿用缓存汇率','Refresh failed. Using cached rates.') :
      t('汇率暂不可用，仅显示原币','Rates unavailable. Showing original prices.'))
  }
  function start() {
    if (!window.enjoyFX) return
    document.addEventListener('input', e => {
      if (e.target.closest('.dining') && ['T01','T04','T06'].includes(current().id))
        e.target.dataset.fxEdited = '1'
    })
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
    window.addEventListener('online', () => refresh(true))
    window.addEventListener('offline', () => { failed = true; redraw() })
    refresh()
  }
  return {codes,get,publicRates,label,reference,hint,budgetValue,budgetWarning,start,refresh,refreshNow,get loading() { return !!request }}
})()
