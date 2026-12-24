// A menu has one printed currency. The user's preferred currency is only a
// display target, never evidence about what is printed in a restaurant.
const scanMoney = (() => {
  const aliases = {
    SGD:'S$|SG$|新币|新幣|新元|新加坡元|新加坡币', CNY:'RMB|CN¥|人民币|人民幣',
    USD:'US$|美元|美金', EUR:'€|欧元|歐元', JPY:'JP¥|円|日元|日圆|日圓|日幣',
    MYR:'RM|马币|馬幣|令吉', HKD:'HK$|港币|港幣|港元', THB:'฿|泰铢|泰銖|บาท',
    GBP:'£|英镑|英鎊', KRW:'₩|원|韩元|韓元',
    other:'AUD|A$|AU$|NZD|NZ$|CAD|CA$|C$|TWD|NT$|台币|新台幣|INR|₹|IDR|RP|VND|₫|PHP|₱',
  }
  const units = new Map([['¥','yen'],['$','dollar'],['元','yuan']])
  for (const [code,list] of Object.entries(aliases)) {
    if (code !== 'other') units.set(code, code)
    for (const mark of list.split('|')) units.set(mark, code)
  }
  const unit = [...units.keys()].sort((a,b)=>b.length-a.length).join('|').replaceAll('$','\\$')
  const amount = String.raw`(?:\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{1,7}(?:[.,]\d{1,2})?)`
  const endPrice = new RegExp(String.raw`^(.*?)(?:\s+|[.·]{2,}|(?=[$¥€£฿₩])|(?<=[\u3000-\u9fff])(?=\d|[A-Z]))(${unit})?\s*(${amount})\s*(${unit})?$`, 'i')
  const heading = new RegExp(String.raw`^(?:(?:all\s+)?prices?\s*(?:(?:are\s+)?in\s+)?|currency|币种|幣別|价格单位|價格單位|单位|單位)?\s*[:(\[]?\s*(${unit})\s*[.)\]]?$`, 'i')
  // A price-free service label with a currency is a heading. Keep similarly
  // named dishes ("Dinner Set", "Soup / SGD") for review.
  const serviceUnit = new RegExp(String.raw`^(?:(?:breakfast|lunch|brunch|dinner|drinks?|dessert)(?:\s+menu)?|menu|早餐|午餐|午市|晚餐|晚市|菜单|菜單)\s*[/|·:–—-]\s*(${unit})$`,'i')
  const variants = new RegExp(String.raw`^(.*?)\s+(?:(?:${unit})\s*)?${amount}(?:\s*[/／|–—~]\s*(?:(?:${unit})\s*)?${amount})+$`, 'i')
  const explicit = code => enjoyRates.codes.includes(code)
  const normalize = text => text.normalize('NFKC').replace(/\b(US|SG|HK|S|AU|NZ|CA|NT)\s+\$/gi,'$1$')
  const decode = mark => mark ? units.get(mark.toUpperCase()) || 'other' : ''
  const reliable = n => Number.isFinite(n) && n >= .8 && n <= 1
  function number(raw) {
    const value = raw.replace(/[.,](?=\d{3}(?:[.,]|$))/g,'').replace(',','.')
    return Number(value)
  }
  // Only spoken requests, never OCR rows. Separate party size and amounts
  // before matching “人” so “一百人民币” cannot become a party of 100.
  const spokenNumber = new RegExp('[零一二两三四五六七八九十百千]+(?=\\s*(?:大|小|个?人|位|名|个(?:大|小|成人|儿童|孩子)|成人|儿童|孩子|块|'+unit+'|$|[，,。]))','gi')
  function spoken(text) {
    return normalize(text).replace(spokenNumber, word => {
      const digits = '零一二三四五六七八九'
      let value = 0, digit = 0
      for (const ch of word.replaceAll('两','二')) {
        const scale = {十:10,百:100,千:1000}[ch]
        if (scale) {
          value += (digit || 1) * scale
          digit = 0
        } else digit = digit * 10 + digits.indexOf(ch)
      }
      return String(value + digit)
    })
  }
  // An unsupported ISO code next to a number still identifies money. Require
  // uppercase here: ordinary words such as "try" are also currency codes.
  const otherCodes = (Intl.supportedValuesOf?.('currency') || ['CHF']).filter(c=>!units.has(c)).join('|')
  const otherPrice = new RegExp('(?<![a-zA-Z])(?:'+otherCodes+')\\s*('+amount+')|('+amount+')\\s*(?:'+otherCodes+')(?![a-zA-Z])')
  // Parse an amount immediately after a payment or budget cue. Keep the
  // denomination even when no conversion is possible. Never truncate 1,200.
  const written = new RegExp('^('+unit+')?\\s*('+amount+')(?!\\d|[.,]\\d)(?:\\s*('+unit+')(?![a-z]))?', 'i')
  function amountAt(text, fallback) {
    const input = spoken(text.trim())
    const match = input.match(written)
    if (!match) return null
    const before=decode(match[1]), after=decode(match[3])
    const mark = before || after
    if (!mark && /^\s*(?:个?人|位|份|桌|people|guests?|servings?)\s*/i.test(input.slice(match[0].length))) return null
    let code = explicit(after) ? after : mark
    if (!mark) code = input.match(otherPrice)?.index === 0 ? '' : fallback
    else if (mark==='dollar' && !explicit(after)) code = matches(mark,fallback) ? fallback : 'SGD'
    else if (mark==='yuan' || (mark==='yen' && after==='yuan')) code = fallback==='HKD' && mark==='yuan' ? 'HKD' : 'CNY'
    if (!explicit(code) || [before,after].some(m=>m && !matches(m,code))) code = ''
    return {value:number(match[2]),code,raw:match[0],marked:!!mark}
  }
  // Isolate an explicit price before parsing party size ("100 人民币" is not 100 diners).
  // Preserve the existing local interpretation of unqualified spoken amounts such as "30元".
  const marked = new RegExp('(?<![a-z])(?:'+unit+')\\s*'+amount+'(?!\\d|[.,]\\d)(?:\\s*(?:'+unit+')(?![a-z]))?|'+
    '(?<!\\d)(?<!\\d[.,])'+amount+'\\s*(?:'+unit+')(?![a-z])','i')
  function budget(text) {
    const raw = text.match(marked)?.[0]
    if (!raw) {
      const other = text.match(otherPrice)
      return other && {raw:other[0],value:number(other[1] || other[2]),currency:'?'}
    }
    if (/^\d+(?:\.\d{1,2})?\s*元$/.test(raw)) return null
    const parsed = amountAt(raw,'SGD')
    return parsed && {raw,value:parsed.value,currency:parsed.code || '?'}
  }
  function read(shot,lines) {
    const native = Array.isArray(lines)
    const entries = native ? lines : lines.split(/\r?\n/).map(text=>({text}))
    const printed = new Set()
    const rows = []
    for (const [sourceIndex,entry] of entries.entries()) {
      const originalText = String(entry?.text || '').trim()
      if (!originalText) continue
      const line = normalize(originalText)
      const confidence = Number.isFinite(entry.confidence) ? entry.confidence : null
      const weak = native && !reliable(confidence)
      const header = line.match(heading)||line.match(serviceUnit)
      if (header) {
        if (!weak) printed.add(decode(header[1]))
        continue
      }
      const hit = line.match(endPrice)
      const first = decode(hit?.[2]), last = decode(hit?.[4])
      const yuan = first === 'yen' && last === 'yuan'
      const mark = yuan ? 'CNY' : explicit(last) && (!first || matches(first,last)) ? last : first || last
      const conflict = first && last && !yuan && !matches(first, last) && !matches(last, first)
      // A bare integer could be a menu number, a count or the weight of a serving.
      const priced = hit && (mark || shot.manual || /[.,]\d{1,2}$|[.·]{2,}/.test(line.slice(hit[1].length)))
      const choices = line.match(variants)
      const title = (choices?.[1] || (priced ? hit[1] : line)).replace(/[.·\s]+$/, '')
      if (!/[\p{L}]/u.test(title)) continue
      const multiple = !!choices || /[$¥€£฿₩]\s*\d|\d+[.,]\d{1,2}\b|(?:SGD|USD|EUR|MYR|HKD|JPY|THB|CNY|GBP|KRW)\s*\d/i.test(title)
      const invalid = !priced || multiple || weak || conflict
      const price = invalid ? null : number(hit[3])
      const band=native?entry.imageBand:shot.lines===lines?shot.lineBands?.[sourceIndex]:null
      const span=native ? entry.imageSpan : shot.lines===lines && band ? [60/640,580/640] : null
      const bounded=Array.isArray(span) && span.length===2 && span.every(Number.isFinite) &&
        span[0]>=0 && span[1]<=1 && span[1]>span[0]
      const priceStart=native ? entry.priceStart : shot.lines===lines && band ? 462/640 : null
      const separate=bounded && Number.isFinite(priceStart) && priceStart>span[0] && priceStart<span[1]
      const positioned=Array.isArray(band) && band.length===2 && band.every(Number.isFinite) &&
        band[0]>=0 && band[1]<=1 && band[1]>band[0] && band[1]-band[0]<.26
      rows.push({name:title,en:title,price,spec:'',category:t('菜品','Dishes'),img:'',sourceLine:rows.length,
        ...(positioned?{imageBand:band}:{}),
        ...(bounded&&positioned?{imageSpan:span}:{}),
        ...(separate&&positioned&&priced&&!invalid?{priceStart}:{}),
        ...(native || mark || shot.manual ? {confidence,originalText,multiple,uncertain:!!((native||shot.manual) && invalid || conflict)} : {}),
        ...(mark ? {unit:mark,readPrice:price} : {})})
    }
    shot.printed = [...printed]
    // Apply a page heading to its own rows, even if it was printed at the
    // bottom. Two pages can both use "$" but be denominated differently.
    const declared = shot.printed.filter(explicit)
    if (declared.length === 1) {
      for (const row of rows) {
        if (row.unit && !matches(row.unit, declared[0])) continue
        row.unit = declared[0]
        row.readPrice = row.price
      }
    }
    // A page title needs both semantic and positional evidence. Two
    // aligned, priced rows establish the width of the menu column. An
    // unpriced dish, even a centred one, is never discarded on that basis.
    delete shot.headings
    const priced=rows.filter(x=>x.imageSpan && x.price!=null && !x.uncertain)
    const first=priced[0]
    const centered=row=>{
      const span=row.imageSpan
      return span && Math.abs((span[0]+span[1])/2-.5)<.07 && span[1]-span[0]<.76 &&
        row.imageBand[0]<.42 && row.imageBand[1]<first.imageBand[0] &&
        row.price==null && !row.multiple && !/\d/.test(row.originalText)
    }
    if(native && first && priced.length>=2 && first.imageSpan[1]-first.imageSpan[0]>.52 &&
       priced.slice(1).some(item=>Math.abs(item.imageSpan[0]-first.imageSpan[0])<.08)){
      const front=rows.slice(0,rows.indexOf(first)).filter(centered)
      const title=front.find(row=>/^(?:(?:food|dinner|drinks?|lunch|brunch|dessert)\s+)?menu$|^(?:菜单|菜單|餐牌)$/i.test(row.en))
      if(title){
        const headings=front.filter(row=>row===title ||
          /^(?:(?:local|house|our|all[ -]time)\s+)?(?:favou?rites|specials)$|^(?:店长推荐|本店招牌|本地风味|特色推荐)$/i.test(row.en) ||
          row.imageBand[1]<title.imageBand[0] && /(?:\b(?:kitchen|restaurant|café|cafe|bistro)|餐厅|餐廳|酒楼|厨房)$/i.test(row.en))
        shot.headings=headings
        shot.rows=rows.filter(row=>!headings.includes(row))
        return
      }
    }
    shot.rows = rows
  }
  function matches(mark,code) {
    if (mark === 'dollar') return ['SGD','USD','HKD'].includes(code)
    if (mark === 'yen') return ['CNY','JPY'].includes(code)
    if (mark === 'yuan') return ['CNY','HKD'].includes(code)
    return mark === code
  }
  // Never change an already published menu underneath an active table.
  // Later conflicting rows are withheld until explicitly reviewed.
  function resolve(draft, added, manual) {
    const pages = draft.shots.filter(x=>!x.info && !x.failed)
    const rows = pages.flatMap(x=>x.rows)
    const marks = [...new Set([...pages.flatMap(x=>x.printed || []),
      ...rows.filter(r=>r.readPrice != null).map(r=>r.unit)].filter(Boolean))]
    // A weak reading can prompt a choice, but can never fill in its amount.
    const hints = marks.length ? marks : [...new Set(rows.map(row=>row.unit).filter(Boolean))]
    const codes = hints.filter(explicit)
    const venue = store(draft.target)?.currency
    const mixed = codes.length > 1 || hints.includes('other') ||
      (codes.length === 1 && hints.some(mark=>!matches(mark,codes[0])))
    if (manual) {
      draft.currency = manual
      draft.currencyMode = 'manual'
    } else if (!draft.saved && draft.currencyMode !== 'manual') {
      let code = codes[0]
      let mode = marks.length ? 'printed' : 'assumed'
      if (!code) {
        mode = 'assumed'
        if (venue && hints.every(mark=>matches(mark,venue))) {
          code = venue
          mode = 'venue'
        } else if (hints.includes('yen')) {
          // Kana can distinguish Japanese text from Chinese. Han alone cannot.
          code = rows.some(r=>/[ぁ-ヿ]/.test(r.en)) ? 'JPY' : ''
        } else if (hints.includes('yuan')) code = 'CNY'
        else if (!hints.includes('other')) code = 'SGD'
      }
      draft.currency = code || ''
      draft.currencyMode = mode
    }
    draft.currencyMixed = mixed
    for (const row of draft.saved && added ? added.rows : rows) {
      if (!row.unit) continue
      // A correction to one consistently misread currency relabels the original
      // numbers. Mixed currencies require checking each incompatible price.
      const override = draft.currencyMode === 'manual' && !mixed && (!draft.saved || !added)
      const check = !override && !matches(row.unit,draft.currency)
      if (check && !row.currencyCheck) {
        row.currencyOnly = !row.uncertain && row.readPrice != null
        row.uncertain = true
        row.verified = false
      } else if (!check && row.currencyOnly && !draft.saved && !manual && draft.currencyMode === 'printed') {
        // An explicit code on a later page resolved an earlier ambiguous symbol.
        row.uncertain = false
        delete row.currencyOnly
      }
      if (!row.priceEdited && row.readPrice != null)
        row.price = check ? null : row.readPrice
      row.currencyCheck = check
    }
  }
  return {read,resolve,spoken,amountAt,budget,printed:mark=>decode(normalize(mark.trim()))}
})()
