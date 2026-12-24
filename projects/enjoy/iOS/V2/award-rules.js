// Rebuild from confirmed meals, including backdated edits and removals.
// The viewer resolves a milestone's local meal only on request. Coin artwork
// and exported cards never receive a meal ID, address, name or photograph.
const awardRules = (() => {
  const series = [
    ['places','探店','Places',[1,5,10,25,50,100],
      ['初次探店','街角寻味','十店足迹','街巷熟客','城市食客','百店巡礼'],
      ['First Stop','Local Scout','Ten Stops','Street Rover','City Explorer','100 Places'],
      n=>t(n===1?'到访 1 家门店':'到访 '+n+' 家不同门店',n===1?'Visit 1 venue':'Visit '+n+' different venues')],
    ['meals','用餐','Meals',[1,7,30,100,365,1000],
      ['开席了','七餐小记','三十餐','百餐纪念','日日有味','千餐故事'],
      ['First Meal','Seven Meals','Thirty Meals','A Hundred Meals','365 Meals','1,000 Meals'],
      n=>t('累计记录 '+n+' 餐','Log '+n+(n===1?' meal':' meals'))],
    ['party','单桌人数','Party size',[2,4,6,8,12,20],
      ['两人一席','四方来客','六人围坐','八方同席','满桌欢聚','长桌盛宴'],
      ['Table for Two','Four Friends','Six Seats','Party of Eight','Full House','Long Table'],
      n=>t('同桌达 '+n+' 人（含自己）',n+' at one table, including you')],
    ['dishes','尝鲜','Dishes',[3,10,25,50,100,300],
      ['尝鲜三味','初识十味','菜单漫游','风味猎手','百味食客','味觉藏家'],
      ['First Tastes','Ten Flavours','Menu Explorer','Flavour Scout','100 Flavours','Taste Collector'],
      n=>t('尝过 '+n+' 道不同的菜','Try '+n+' different dishes')],
    ['returns','回访','Return visits',[2,3,5,10,20,50],
      ['又见面了','熟面孔','老位子','照旧一份','店里的常客','第二厨房'],
      ['Back Again','Familiar Face','Usual Seat','The Usual','House Regular','Second Kitchen'],
      n=>t('同一家店到访 '+n+' 次','Visit the same venue '+n+' times')],
    ['cities','城市','Cities',[1,2,3,5,10,20],
      ['一城一味','双城食记','三城之旅','五城漫游','十城寻味','四海寻鲜'],
      ['First City','Two Cities','City Trio','Five Cities','Ten Cities','City Voyager'],
      n=>t('在 '+n+' 座城市用过餐','Dine in '+n+(n===1?' city':' cities'))],
    ['together','聚餐','Shared meals',[3,5,10,25,50,100],
      ['再约一餐','相约饭点','饭搭子','围桌时光','常聚一桌','百次相聚'],
      ['Let’s Meet','Dinner Plans','Tablemates','Good Company','Regulars','100 Gatherings'],
      n=>t('与人同餐 '+n+' 次','Share '+n+' meals with others')],
    ['photos','随拍','Photos',[1,5,10,25,50,100],
      ['第一张随拍','开餐留影','餐桌特写','盘中光影','风味相册','百味影集'],
      ['First Shot','On Camera','Close Up','Plate Portraits','Photo Album','100 Snapshots'],
      n=>t('为 '+n+' 餐配上照片','Add photos to '+n+(n===1?' meal':' meals'))],
    ['notes','手记','Notes',[1,5,10,25,50,100],
      ['饭后一句','五餐随笔','食味手札','餐桌作者','风味专栏','百篇食记'],
      ['First Note','Five Entries','Tasting Notes','Food Writer','Columnist','100 Stories'],
      n=>t('为 '+n+' 餐写下手记','Write notes on '+n+(n===1?' meal':' meals'))],
    ['months','食历','Months',[2,3,6,12,24,36],
      ['又过一月','一季风味','半年食记','四季食客','岁岁有味','三年食记'],
      ['Next Month','One Season','Six Months','Four Seasons','Two Years','Three Years'],
      n=>t('在 '+n+' 个不同月份记餐','Log meals in '+n+' different months')],
  ]

  const text = v => typeof v==='string' && v.trim()
  const headCount = value => (typeof value==='number' || text(value)) &&
    Number.isInteger(+value) && +value>0 && +value<=1000 ? +value : 0

  function partySize(m,linked=m.table && table(m.table)) {
    const explicit=headCount(m.count)
    if (explicit) return explicit
    // A companion can appear both by name and by profile ID. The names
    // saved on a visit survive a later rename/removal of the profile.
    const names=new Set((text(m.companions) || '').normalize('NFKC').toLowerCase()
      .split(/[,、;]/).map(x=>x.trim()).filter(Boolean))
    const ids=new Set(Array.isArray(m.party) ? m.party.filter(text) : [])
    const companions=Math.max(names.size,ids.size)
    // Two is the default on a new table, not proof of a second diner.
    const size=linked && !linked.left && linked.status!=='draft' ? headCount(linked.count) : 0
    return Math.max(companions ? headCount(companions+1) : 0, size===defaultGuests && !linked?.countSet ? 0 : size)
  }

  function validDate(date,today) {
    if (!text(date) || !/^\d{4}-\d{2}(-\d{2})?$/.test(date) || date>today) return false
    const day=date.length===7 ? date+'-01' : date
    return Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day
  }

  function visits() {
    const now=new Date()
    const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
    const seen=new Set(), rows=[]
    for (const m of s.meals) {
      if (!text(m?.id) || !validDate(m.date,today)) continue
      const items=(Array.isArray(m.items) ? m.items : []).filter(i=>i && !i.skip &&
        (text(i.name) || text(i.en)) && (i.qty==null || (+i.qty>0 && Number.isFinite(+i.qty))))
      if (!items.length && ![m.store,m.place,m.note,m.photo,m.city,m.companions,m.occasion].some(text)
          && !(+m.paid>0 && Number.isFinite(+m.paid))) continue
      // Same-day visits explicitly saved as separate meals are valid. Match
      // only journal identity or links that the editor treats as one visit.
      const keys=['id','source','table','planId'].filter(k=>text(m[k])).map(k=>k+':'+m[k])
      if (keys.some(key=>seen.has(key))) continue
      keys.forEach(key=>seen.add(key))
      rows.push({m,items})
    }
    return rows.sort((a,b)=>a.m.date.localeCompare(b.m.date)||String(a.m.time||'').localeCompare(String(b.m.time||'')))
  }

  function read(onMilestone) {
    const groups=series.map(([id,zh,en,targets,zhNames,enNames,rule])=>({
      id,title:t(zh,en),value:0,items:targets.map((target,i)=>({
        id:id+'-'+(i+1),series:id,tier:i+1,name:t(zhNames[i],enNames[i]),rule:rule(target),
        value:0,target,earned:false,date:'',
      })),
    }))
    const byID=new Map(groups.map(group=>[group.id,group]))
    const tables=new Map(s.tables.map(a=>[a.id,a]))
    const places=new Map(), cities=new Set(), dishes=new Set(), months=new Set()
    let mealID
    function advance(id,date,value) {
      const group=byID.get(id)
      const next=value ?? group.value+1
      if (next<=group.value) return
      group.value=next
      for (const item of group.items) {
        item.value=next
        if (!item.earned && next>=item.target) {
          item.earned=true
          // A month-only entry never invents a day on a share card.
          if (date.length===10){
            item.date=date
            onMilestone?.(item.id,mealID)
          }
        }
      }
    }
    for (const {m,items} of visits()) {
      mealID=m.id
      const day=m.date, place=journal.placeKey(m), city=journal.cityKey(m.city)
      const size=partySize(m,tables.get(m.table) || null)
      advance('meals',day)
      if (place) {
        const visitsHere=(places.get(place)||0)+1
        places.set(place,visitsHere)
        advance('places',day,places.size)
        advance('returns',day,visitsHere)
      }
      advance('party',day,size)
      if (size>=2) advance('together',day)
      if (city) advance('cities',day,cities.add(city).size)
      advance('months',day,months.add(day.slice(0,7)).size)
      if (text(m.photo) || items.some(i=>text(i.photo))) advance('photos',day)
      if (text(m.note) || items.some(i=>text(i.note))) advance('notes',day)
      for (const i of items) {
        const key=dishArt.identity({en:i.en,name:i.name,category:i.category || (i.dish && dish(i.dish)?.category)})
        if (key) dishes.add(key)
      }
      advance('dishes',day,dishes.size)
    }
    return groups
  }
  function milestone(id){
    let meal=null
    read((badge,source)=>{if(badge===id)meal=source})
    return meal
  }
  return {read,partySize,milestone}
})()
