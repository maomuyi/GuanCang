// Only display published menu facts in discovery. Old IDs must still resolve in
// saved tables, journal entries and the independent rehearsal library.
const sgGuide = (() => {
  const venues = [], byID = new Map(), byDish = new Map(), menus = new Map()
  // Many outlets share one price list. Keep one template per menu and only
  // allocate a branch-specific object when a customer opens or saves that dish.
  const templates=new Map()
  const rows=id=>menus.get(id) || templates.get(id) || []
  function atVenue(id,row) {
    if (!row || row.store) return row
    const key=id+'-'+row.token
    if (!byDish.has(key)) byDish.set(key,{...row,id:key,store:id})
    return byDish.get(key)
  }
  function menu(id) {
    if (!menus.has(id) && templates.has(id)) menus.set(id,templates.get(id).map(row=>atVenue(id,row)))
    return menus.get(id)
  }
  function find(id) {
    if (byDish.has(id)) return byDish.get(id)
    // A persisted record may refer to a branch that has not been opened yet.
    if (typeof id!=='string' || !id.startsWith('sg-')) return
    const split=id.lastIndexOf('-'), venue=id.slice(0,split), token=id.slice(split+1)
    return atVenue(venue,templates.get(venue)?.find(row=>row.token===token))
  }
  function firstMatch(places,predicate) {
    const seen=new Set()
    for (const place of places) {
      const candidates=rows(place.id)
      if (seen.has(candidates)) continue
      seen.add(candidates)
      const row=candidates.find(predicate)
      if (row) return atVenue(place.id,row)
    }
  }
  const sections = {
    '新加坡菜':'Singaporean','马来菜':'Malay','娘惹菜':'Peranakan','马来西亚菜':'Malaysian',
    '中餐':'Chinese','印度菜':'Indian','日料':'Japanese','咖啡茶点':'Cafés','快餐':'Fast food',
    '墨西哥菜':'Mexican','西餐':'Western','意大利菜':'Italian','韩餐':'Korean','甜品店':'Desserts',
    '泰国菜':'Thai','越南菜':'Vietnamese','法餐':'French','烧烤':'Grill',
    '福建菜':'Fujian','粤菜':'Cantonese','潮州菜':'Teochew','面馆':'Noodle bar','火锅':'Hot pot',
    '印尼菜':'Indonesian','斯里兰卡菜':'Sri Lankan',
    '火锅食材':'Hot pot ingredients','锅底':'Soup base','串烧':'Skewers','烘焙':'Bakery','酱料':'Sauces',
    '主食':'Mains','面食':'Noodles','主菜':'Plates','配菜':'Sides','卤味':'Braised',
    '海鲜':'Seafood','汤品':'Soups','小食':'Snacks','点心':'Dim sum','甜品':'Desserts',
    '蔬菜':'Vegetables','饮品':'Drinks','套餐':'Sets','吐司':'Toast','蔬食':'Vegetarian',
    '卷物':'Rolls','寿司':'Sushi','刺身':'Sashimi','军舰':'Gunkan','前菜':'Starters',
    '咖啡':'Coffee','果汁':'Juices','冰淇淋':'Ice cream','沙拉':'Salads','小菜':'Sides',
    '披萨':'Pizza','牛排':'Steaks','意面':'Pasta','汉堡':'Burgers','米饭':'Rice','早餐':'Breakfast',
    '米粉':'Rice noodles','炸物':'Fried','饮料':'Drinks','鸡肉':'Chicken','牛肉':'Beef','猪肉':'Pork',
  }
  // Group by named neighbourhoods. Never manufacture map pins from a mall name.
  const areas = [
    [/Riverside Point|The Riverwalk|11 New Bridge|Clarke Quay/i,'克拉码头 · Clarke Quay'],
    [/Chinatown|Smith Street|People.s Park|Maxwell|Pagoda Street|Hong Lim|Upper Cross Street/i,'牛车水 · Chinatown'],
    [/Newton Food Centre|Newton Circus/i,'纽顿 · Newton'],
    [/Old Airport Road|Dunman Food Centre/i,'旧机场路 · Old Airport Road'],
    [/Whampoa Drive|Whampoa Makan/i,'黄埔 · Whampoa'],
    [/National Gallery|Raffles City|City Hall|Capitol Singapore|Funan/i,'市政厅 · City Hall'],
    [/Marina Bay|Bayfront|Suntec City|Esplanade|Marina Square|Promenade MRT/i,'滨海湾 · Marina Bay'],
    [/Changi Airport|Airport (Boulevard|Blvd)|Jewel Changi/i,'樟宜机场 · Changi Airport'],
    [/Dempsey|Tanglin/i,'登布西 · Dempsey'],
    [/Beach Road|Arab Street|Haji Lane|Jalan Sultan/i,'甘榜格南 · Kampong Gelam'],
    [/Bugis|Bencoolen|Bras Basah/i,'武吉士 · Bugis'],
    [/Siglap|Frankel Ave/i,'实乞纳 · Siglap'],
    [/East Coast|Katong|Marine Parade|Parkway Parade/i,'加东 · Katong'],
    [/Little India|(?<!Upper )Serangoon Road|Mustafa|Kitchener Road|Farrer Park|Tekka Centre|Race Course Road/i,'小印度 · Little India'],
    [/Orchard|Somerset|Killiney|Paragon|Scotts Road|Dhoby Ghaut|Plaza Singapura/i,'乌节路 · Orchard'],
    [/Sentosa|Weave/i,'圣淘沙 · Sentosa'],
    [/Harbourfront|VivoCity/i,'港湾 · HarbourFront'],
    [/Tiong Bahru/i,'中峇鲁 · Tiong Bahru'],
    [/Kim Yam Road|River Valley|Great World|Robertson Quay/i,'河谷 · River Valley'],
    [/Tanjong Pagar|Tras Street|Neil Road/i,'丹戎巴葛 · Tanjong Pagar'],
    [/Far East Square|Raffles Place|Shenton Way|Telok Ayer|China Street/i,'莱佛士坊 · Raffles Place'],
    [/Upper Thomson|Thomson Plaza/i,'汤申 · Thomson'],
    [/Balestier/i,'马里士他 · Balestier'],
    [/Novena|Thomson Road|Velocity@/i,'诺维娜 · Novena'],
    [/Toa Payoh/i,'大巴窑 · Toa Payoh'], [/Bishan|Junction 8/i,'碧山 · Bishan'],
    [/Holland Village|Holland Road/i,'荷兰村 · Holland Village'],
    [/Geylang/i,'芽笼 · Geylang'],
    [/Paya Lebar|Singpost Centre|Eunos/i,'巴耶利峇 · Paya Lebar'],
    [/Bukit Timah|Beauty World|Cheong Chin Nam|King Albert Park/i,'武吉知马 · Bukit Timah'],
    [/Kallang|Stadium Place|Aperia Mall/i,'加冷 · Kallang'],
    [/Choa Chu Kang|Lot One/i,'蔡厝港 · Choa Chu Kang'],
    [/Sembawang/i,'三巴旺 · Sembawang'], [/Mandai/i,'万礼 · Mandai'],
    [/Tampines/i,'淡滨尼 · Tampines'], [/Bedok/i,'勿洛 · Bedok'],
    [/Pasir Ris|White Sands/i,'巴西立 · Pasir Ris'], [/Woodlands|Causeway Point/i,'兀兰 · Woodlands'],
    [/Sengkang|Compass One|Fernvale/i,'盛港 · Sengkang'], [/Punggol|Waterway Point/i,'榜鹅 · Punggol'],
    [/Serangoon|\bNEX\b/i,'实龙岗 · Serangoon'], [/Yishun|Northpoint City/i,'义顺 · Yishun'],
    [/Hougang/i,'后港 · Hougang'], [/Ang Mo Kio|AMK Hub/i,'宏茂桥 · Ang Mo Kio'],
    [/Jurong|Westgate|\bJem\b|\bIMM\b/i,'裕廊 · Jurong'], [/Clementi/i,'金文泰 · Clementi'],
    [/Bukit Batok/i,'武吉巴督 · Bukit Batok'], [/Bukit Panjang/i,'武吉班让 · Bukit Panjang'],
    [/Bukit Merah|Queensway|Alexandra|Redhill/i,'红山 · Bukit Merah'],
  ]
  const areaFor = text => areas.find(([pattern])=>pattern.test(text))?.[1] || '新加坡 · Singapore'
  // Format catalogue sizes only. Never rewrite a saved spec, a guest's edits
  // or the keys used to match portions and prices.
  const units = {个:'pc',贯:'pc',盘:'plate',碗:'bowl',串:'stick',球:'scoop',份:'portion'}
  // The printed menu groups both preparations. Only shorten the label
  // while the original, explicit request for fried buns is still present.
  function chosenName(item) {
    if (item.en==='Deep-fried / Steamed Mini Man Tou' && ['选炸馒头','Fried, please'].includes(item.note))
      return t('炸小馒头','Fried mini mantou')
  }
  function countedUnit(d,qty,spec) {
    if (!spec || !qty || spec!==d?.spec || !byID.get(d.store)?.guide) return
    const unit=spec.match(/^1 (?:pc|plate|bowl|stick|scoop|portion) \/ ([个贯盘碗串球份])$/)?.[1]
    if (unit && spec==='1 '+units[unit]+' / '+unit)
      return {zh:qty+' '+unit,en:qty+' '+units[unit]+(qty===1?'':'s')}
  }
  function portion(d,qty,spec=d?.spec) {
    if (!spec || spec!==d?.spec || !byID.get(d.store)?.guide) return {spec}
    const count=countedUnit(d,qty,spec)
    if (count) return {quantity:t(count.zh,count.en)}
    if (d.kind==='market' && spec==='时价 / Market price') return {spec:''}
    const parts=spec.split(' · ').map(part=>{
      const pieces=part.match(/^(\d+) (?:pieces|pcs)$/i)
      if (pieces) return t(pieces[1]+' 个',part)
      const size=part.match(/^(Half|S|L) (半只|小份|大份)$/)
      if (size) return t(size[2],size[1])
      const shift=part.match(/^(周一至五|周末及公假) (午餐|晚餐|下午场) (.+)$/)
      if (shift) return t(shift[1]+shift[2],shift[3])
      const pair=part.split(/\s*\/\s*/)
      const zh=value=>/[\u3400-\u9fff]/.test(value)
      // Preserve choices like Chicken / Beef and weights like 100 / 200 / 300 g.
      if (pair.length!==2 || zh(pair[0])===zh(pair[1])) return part
      const [cn,en]=zh(pair[0]) ? pair : pair.reverse()
      const number=en.match(/^\d+/)?.[0]
      return t(number && /^[个贯盘碗串球份位人块]$/.test(cn) ? number+' '+cn : cn,en)
    })
    return {spec:parts.join(' · ')}
  }
  function openToday(hours) {
    const times = hours?.match(/^(\d\d):(\d\d)–(\d\d):(\d\d)$/)
    if (!times) return null
    const now = new Date(Date.now()+8*3600000)
    const minutes = 60*now.getUTCHours()+now.getUTCMinutes()
    const start = 60*times[1]+Number(times[2]), end = 60*times[3]+Number(times[4])
    return end<start ? minutes>=start || minutes<end : minutes>=start && minutes<end
  }
  const mains = new Set(['主食','面食','主菜','海鲜','汉堡','意面','披萨','牛排'])
  // Display only. Search checks actual per-guest rows and service separately
  // from the single-main median, fixed sets, plates and skewers.
  function menuQuote(menu) {
    const priced=menu.filter(d=>d.price>0)
    if (!priced.length) return null
    if (priced.length<menu.length) return {kind:'partial'}
    const cheapest=matches=>priced.reduce((best,d)=>
      matches(d) && (!best || d.price<best.price) ? d : best,null)
    const skewer=cheapest(d=>d.category==='串烧' && d.spec==='1 stick / 串')
    if (skewer) return {kind:'stick',price:skewer.price}
    const set=cheapest(d=>d.category==='套餐' && !/儿童|kids/i.test(d.spec+' '+d.name))
    if (set) {
      const {price,spec}=set
      if (/\b(?:1|per) pax\b/i.test(spec))
        return {kind:'guest',price,afternoon:spec.includes('下午场')}
      const size=spec.match(/^(\d+) pax\b/i)
      return {kind:'set',price,size:size?.[1]}
    }
    if (priced.every(d=>['寿司','军舰'].includes(d.category)))
      return {kind:'sushi',price:Math.min(...priced.map(d=>d.price))}
    return {kind:'listed'}
  }
  const featured = new Set(['chilli-crab','kaya-toast','pork-rib-soup','nasi-lemak-chicken',
    'chicken-rice','xiao-long-bao','dry-laksa','salmon-nigiri','katong-laksa','beef-rendang'])
  for (const group of singaporeMenus) {
    const menu = group.items.map(([token,en,zh,category,price=null,spec='']) => {
      const artKey=dishArt.identity({en,name:zh,category}), art=dishArt.menuImage(artKey,group.code,token)
      const market=price==null && (/Market price/i.test(spec) ||
        (['jumbo','longbeach'].includes(group.brand) && ['chilli-crab','pepper-crab'].includes(artKey)))
      const menuRole=['面食','吐司','汉堡','意面','披萨'].includes(category)?'主食':
        ['寿司','牛排','串烧'].includes(category)?'主菜':category
      return {token,en,artKey,name:zh || en,category,categoryEn:sections[category] || category,
        price,spec,currency:'SGD',kind:market?'market':'',period:'',img:art?.src || '',imageKind:art?.kind,
        ingredients:'',ingredientsEn:'',signature:artKey===group.cover && featured.has(artKey),menuRole}
    })
    // Two distinct originals can have the same translation and size.
    // Mark those once per menu, before branches start sharing these rows.
    const labels=new Map()
    for (const d of menu) {
      const key=JSON.stringify([d.name,d.spec])
      const first=labels.get(key)
      if (!first) labels.set(key,d)
      else if (first.en!==d.en || first.ambiguousName) first.ambiguousName=d.ambiguousName=true
    }
    const covers=menu.filter(d=>dishArt.coverCandidate(d.artKey))
    const cover = covers.find(d=>d.artKey===group.cover && d.category!=='饮品') ||
      covers.find(d=>mains.has(d.category) || ['寿司','点心','吐司','烘焙'].includes(d.category)) ||
      covers.find(()=>['咖啡茶点','甜品店'].includes(group.category)) ||
      covers.find(d=>!['饮品','配菜','甜品','酱料'].includes(d.category))
    // Lead with the featured dish and keep the rest of its section together.
    menu.sort((a,b)=>Number(b.signature)-Number(a.signature) ||
      Number(a.category==='饮品')-Number(b.category==='饮品'))
    const prices = menu.filter(d=>mains.has(d.category) && d.price>0 && !/pax|per pc|每块|每只/i.test(d.spec))
      .map(d=>d.price).sort((a,b)=>a-b)
    const avg = prices.length ? (prices[Math.floor((prices.length-1)/2)]+prices[Math.floor(prices.length/2)])/2 : null
    const platePrices=menu.filter(d=>d.category==='寿司' && d.spec.includes('plate') && d.price>0).map(d=>d.price)
    const plateFrom=platePrices.length ? Math.min(...platePrices) : null
    const quote=avg==null && plateFrom==null ? menuQuote(menu) : null
    const highlights=group.items.length<=3 && group.items.every(row=>row[4]==null)
    for (const [slug,branch,address,zhBranch,hours='',lat,lng] of group.outlets) {
      const id = 'sg-'+group.code+'-'+slug
      const venue = {id,brand:group.brand,name:group.zh+' · '+(zhBranch || branch),en:group.en+' · '+branch,
        branch,zhBranch:zhBranch || branch,address,hours,lat,lng,area:areaFor(branch+' '+address),
        category:group.category,categoryEn:sections[group.category],specialties:group.tags,
        img:cover?.img || '',imageKind:cover?.imageKind,avg,plateFrom,menuQuote:quote,highlights,currency:'SGD',coverage:'partial',
        get open(){return openToday(hours)}, guide:group}
      venues.push(venue)
      byID.set(id,venue)
      templates.set(id,menu)
    }
  }
  // A few malls have two outlets with the same name and postcode.
  // Keep their permanent IDs and append only the distinguishing unit number.
  const names=new Map()
  for (const v of venues) {
    if (!names.has(v.name)) names.set(v.name,[])
    names.get(v.name).push(v)
  }
  for (const group of names.values()) {
    if (group.length<2) continue
    const units=group.map(v=>v.address.match(/(?:^|[ ,])#?((?:B|0)?\d{1,2}-(?:K)?\d{1,3}[A-Z]?(?:\/\d+)?)(?=[ ,]|$)/i)?.[1])
    if (!units.every(Boolean) || new Set(units).size!==group.length) continue
    group.forEach((v,i)=>{
      for (const field of ['name','en','zhBranch','branch']) v[field]+=' #'+units[i]
    })
  }
  const original = sampleStores.slice()
  for (const v of original) {
    byID.set(v.id,v)
    const list=sampleDishes.filter(d=>d.store===v.id)
    menus.set(v.id,list)
    for (const d of list) byDish.set(d.id,d)
    // The two branches of South Bank have different lead dishes.
    const cover=v.id==='bay' ? byDish.get('bay-laksa') : list.find(d=>d.img && d.signature)
    if (cover?.img) {v.img=cover.img; v.imageKind=cover.imageKind}
  }
  sampleStores.push(...venues)
  return {venues,byID,menu,find,rows,atVenue,firstMatch,portion,countedUnit,chosenName,legacy:original,instanceCount:()=>byDish.size}
})()
