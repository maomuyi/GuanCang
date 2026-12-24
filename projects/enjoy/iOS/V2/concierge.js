// Local, bounded matching for hosting requests. A room in a restaurant's
// published floor plan is not a real-time availability or allergy promise.
const concierge=(()=>{
  // Keep “六位都吃素” as a party size, but remove a subset such as “其中两位都吃素”
  // before reading the party. The host prices children separately from adult menus.
  function vegetarianRequest(q){
    const cancelled=/取消素食|不需要素|不要素|没有人吃素|都不吃素|不用素|不吃素|no vegetarian|no longer vegetarian/.test(q)
    const guests=q.match(/(\d+)\s*(?:位|个?人|guests?)?\s*(?:客人|宾客|朋友|同事|领导|嘉宾)?\s*都?(?:要|是|are |is )?(?:吃素|素食|素餐|纯素|全素|vegetarians?|vegans?)/)
    const all=/(?:全[部门桌员]?.{0,2}|都(?:要|是)?)(?:吃素|素食|素餐)|all vegetarian/.test(q)
    const subset=guests&&/(?:其中|只有|还有|另有|再加|增加|减少|减|加)\s*$|\d+\s*(?:位|个?人|guests?|people)/.test(q.slice(0,guests.index))
    if(all&&!subset)return {cancelled,all:true,guests:null}
    return {cancelled,all:false,guests}
  }
  function parse(query,criteria=parseRequest(query)){
    if(!query||s.city!=='sg'||/https?:\/\//i.test(query))return
    const q=scanMoney.spoken(query.normalize('NFKC')).toLowerCase()
    const room=/包间|包厢|包房|独立房|private (?:dining|room|table)/.test(q) &&
      !/不用包|不要包|无需包|no private/.test(q)
    const quiet=criteria.quiet||/私密|谈事|会谈|discreet/.test(q)
    const business=/商务|宴请|接待|招待|请客|会客|谈事|客户|贵宾|business|client|hosting/.test(q)
    const occasion=/周年|纪念日|庆祝|庆生|anniversary|celebrat|birthday/.test(q)
    const french=/法餐|法式|法国菜|french/.test(q)
    const cantonese=/粤菜|广东菜|中餐|中式|cantonese|chinese/.test(q)
    const tasting=/品鉴|品尝菜单|tasting menu/.test(q)
    const stars=/米其林|米芝莲|michelin/.test(q)
    const named=guides.list().find(g=>q.includes(g.name.toLowerCase())||g.chef&&q.includes(g.chef.toLowerCase()))
    const vegan=/纯素|全素|vegan/.test(q)
    const {guests:vegGuests,all,cancelled}=vegetarianRequest(q)
    const veg=!vegan&&!cancelled&&/素食|吃素|素餐|vegetarian/.test(q)
    if(!(business||room||occasion||tasting||stars||named&&(criteria.explicitCount||criteria.amount||criteria.km||criteria.open||veg||quiet)||((french||cantonese)&&(quiet||criteria.explicitCount||veg))||
      /今晚去哪|今晚吃什么|今晚.*选一家|晚宴|高端|高级餐厅|精致餐饮|fine dining|夏苑/i.test(q)||named&&named.chef&&q.includes(named.chef.toLowerCase())))return
    const raw=query.normalize('NFKC')
    const date=journalInput.calendar(raw,localPlanDay(),true)
    const day=date.day
    const lunch=/午[市餐]|中午|lunch/.test(q)
    const explicit=journalInput.clockOf(raw.replace(/dinner|evening|tomorrow night/i,'晚上'))
    const stamp=day?day+'T'+(explicit||(lunch?'12:00':'19:00')):''
    const party=q.replace(vegGuests?.[0]||'','')
    const count=criteria.children!=null?criteria.count:Number(party.match(/\bfor\s+(\d+)\b/)?.[1]||
      party.match(/(\d+)\s*(?:位|个?人(?!均)|pax|guests?|people)/i)?.[1]||
      (!vegGuests&&criteria.explicitCount?criteria.count:Number(vegGuests?.[1])>1?vegGuests[1]:0))
    const adults=(count||s.filter.guests||defaultGuests)-(criteria.children||0)
    const star=q.match(/([一二三123])\s*(?:星|stars?)/)?.[1]||({'one':'1','two':'2','three':'3'})[q.match(/(one|two|three) michelin stars?/)?.[1]]
    return {room,quiet,business,occasion,veg,vegan,french,cantonese,tasting,
      venue:named?.id||(/夏苑/.test(q)?'sg-local-summer-pavilion-039799':''),
      day,stamp,clock:explicit,dateIssue:date.uncertain||day&&day<localPlanDay()?date.raw:'',
      allVegetarian:veg&&all,suggested:!!stamp&&!explicit,children:criteria.children||0,
      ...(lunch||/晚餐|晚市|明晚|今晚|晚上|晚宴|dinner|evening|tonight/.test(q)||explicit?
        {service:explicit?reservation.service(explicit):lunch?'lunch':'dinner'}:{}),
      amount:criteria.amount||0,amountCurrency:criteria.amountCurrency,per:criteria.per,
      rating:stars&&star?(+star||'零一二三'.indexOf(star)):0,
      count:count>0&&count<=1000?count:0,vegCount:veg?(all?adults:Number(vegGuests?.[1]||1)):0}
  }
  function describe(g,i){
    const notes=[]
    if(i.room||i.quiet||i.business)notes.push(guides.roomNote(g,i.count))
    if(i.business&&g.key==='amis'&&i.count>=6)notes.push(t('需预付餐费','Prepaid menu'))
    if(i.vegan)notes.push(t('纯素菜单待确认','Check vegan options'))
    else if(i.veg)notes.push(g.key==='gallery'?t('有素食菜单','Vegetarian menu'):t('素食需询问','Check vegetarian options'))
    return notes.length?notes.join(' · '):guides.text(g.tag)
  }
  function select(i,criteria){
    const limits=[s.profile.avoid,criteria.restriction,i.veg?'素食':'',i.vegan?'纯素':'',criteria.mild?'不辣':''].join(' ')
    const rank=g=>(i.room||i.quiet||i.business?Number(!!g.rooms)*5:0)+(i.veg&&g.key==='gallery'?3:0)+
      (i.count>=6&&g.key==='pavilion'?1:0)+(i.occasion&&g.key==='gallery'?2:0)
    return guides.list().filter(g=>(!i.venue||g.id===i.venue)&&
      (!i.rating||i.rating===g.stars)&&(!i.french||['amis','gallery'].includes(g.key))&&
      (!i.cantonese||g.key==='pavilion')&&(!i.tasting||guides.menus(g).length)&&
      (!i.room||g.rooms&&(!g.max||i.count<=g.max))&&!guides.restriction(g,limits))
      .sort((a,b)=>rank(b)-rank(a))
  }
  function results(query,criteria){
    const intent=parse(query,criteria)
    if(!intent)return ''
    const requestBudget=enjoyRates.budgetValue(criteria)
    if(requestBudget==null)return requestControls(criteria)+empty(enjoyRates.budgetWarning(criteria))
    const ceiling=Math.min(requestBudget?requestBudget/(criteria.per?1:requestGuests(criteria)):Infinity,
      +s.filter.max||Infinity)
    const constrained=hasDiscoveryFilters()||criteria.km||criteria.open||criteria.local
    const available=constrained?new Set(filtered(criteria.explicitCount?criteria.count:s.filter.guests,requestScene(criteria),true)
      .filter(v=>inside(v,s.bounds)&&(!criteria.km||Number.isFinite(v.distance)&&v.distance<=criteria.km)&&
        (!criteria.open||v.open)&&(!criteria.local||localPicks.has(v.id))).map(v=>v.id)):null
    const offers=new Map(),estimates=new Map(),unknown=[],over=[]
    const tableCap=ceiling*requestGuests(criteria)
    const subtotal=estimate=>(estimate.children?t('成人小计 ','Adults '):t('菜单小计 ','Menu subtotal '))+
      guides.cost({price:estimate.amount})+(estimate.children?t(' · 儿童费用及税费待确认',' · Child fees and taxes pending'):'')
    const rows=select(intent,criteria).filter(g=>{
      if(available&&!available.has(g.id))return false
      if(ceiling===Infinity||intent.service==='unlisted')return true
      const v=store(g.id),menu=individualMenu(v,criteria)
      // A per-seat starting price is not a quote for a known family or
      // split menu. Compare only the priced adult portions with the budget.
      if(!intent.room&&!intent.vegan&&intent.count&&(intent.service||menu)&&
          (!intent.veg||g.key==='gallery')&&(intent.children||intent.veg)){
        const estimate=advisor.meal(g,advisor.clean({...intent,service:intent.service||guides.period(menu)}))
        if(estimate){
          if(estimate.amount>tableCap){
            over.push({g,v,estimate,price:estimate.amount/intent.count})
            return false
          }
          estimates.set(g.id,estimate)
          offers.set(g.id,dish(estimate.menu))
          return true
        }
      }
      // The private room has its own terms. An ordinary menu cannot establish
      // a room minimum or whether a custom meal falls within the budget.
      const price=intent.room?null:menu?.price??v.avg
      if(price==null){unknown.push(g);return false}
      if(price>ceiling){over.push({g,v,menu,price});return false}
      if(menu)offers.set(g.id,menu)
      return true
    })
    const topic=intent.room?t('私人包间','Private dining'):intent.business?t('商务宴请','Business dining'):
      intent.occasion?t('庆祝','Celebrations'):t('餐厅精选','Selected restaurants')
    const details=[intent.dateIssue?t('日期待确认','Check date'):intent.day?planDay(intent.stamp)||intent.day:'',
      intent.service==='unlisted'?intent.clock:intent.service==='lunch'?t('午餐','Lunch'):intent.service==='dinner'?t('晚餐','Dinner'):'',
      intent.count?partyText(intent.count):'',intent.children?t('含 '+intent.children+' 名儿童','Children: '+intent.children):'',
      intent.children&&requestBudget&&!criteria.per?t('总预算 ','Total budget ')+advisor.fmt(requestBudget):
      ceiling!==Infinity?t('每位上限 S','Up to S')+money(ceiling,'SGD',true):'',intent.veg?t(intent.vegCount+' 位素食',intent.vegCount+' vegetarian'):''].filter(Boolean)
    const nearest=over.sort((a,b)=>a.price-b.price)[0]
    const notice=rows.length&&intent.service==='unlisted'?reservation.supply():
      rows.length?(intent.quiet?t('请向餐厅确认余位和安静座席。','Ask the restaurant about availability and a quiet table.'):
      t('余位、菜单及特殊要求请向餐厅确认。','Check availability, menus and special requests with the restaurant.')):
      nearest?.estimate?nearest.g.name+' · '+subtotal(nearest.estimate)+' · '+advisor.budget(intent,nearest.estimate.amount):
      nearest?nearest.g.name+' · '+(nearest.menu?individualPrice(nearest.v,nearest.menu):averagePrice(nearest.v))+
        t('，已超出预算。',' exceeds your budget.'):unknown.length?t('请先向餐厅确认报价。','Ask the restaurant for a quote.'):
      t('精选餐厅里没有符合这些条件的选项。','No featured restaurant meets those requirements.')
    return '<section class="salon-results"><h2>'+topic+'</h2>'+
      (details.length?'<strong>'+esc(details.join(' · '))+'</strong>':'')+
      '<p>'+esc(notice)+(ceiling===Infinity||!rows.length||estimates.size||intent.service==='unlisted'?'':t(' 仅比较菜单起价或主餐中位价，税费另计。',' Menu and median main prices exclude fees.'))+'</p>'+
      (criteria.km||s.filter.km?'<p>'+esc(distanceNote())+'</p>':'')+
      (hasDiscoveryFilters()?btn(t('清除筛选和范围 ×','Clear filters and area ×'),'clearDiscoveryFilters()','chip inherited-filters'):'')+
      rows.map(g=>{
        const price=offers.get(g.id)
        const estimate=estimates.get(g.id)
        const quote=estimate?subtotal(estimate):ceiling!==Infinity&&intent.service!=='unlisted'?(price?individualPrice(store(g.id),price):averagePrice(store(g.id))):''
        const reason=[quote,(!quote||intent.room||intent.veg||intent.quiet||intent.business)?describe(g,intent):''].filter(Boolean).join(' · ')
        const offer=price?{featured:[price.token],salonService:guides.period(price)}:{}
        const visit={...intent}
        if(offer.salonService&&!visit.service){
          visit.service=offer.salonService
          if(visit.day&&visit.suggested)visit.stamp=visit.day+'T'+(visit.service==='lunch'?'12:00':'19:00')
        }
        const params={intent:visit,criteria:{...criteria,count:intent.count||criteria.count,explicitCount:!!intent.count},...offer}
        return btn('<span class="salon-print"><img src="'+g.image+'" alt=""></span><span class="grow"><b>'+
          esc(g.name)+'</b><small>'+esc(reason)+'</small></span>'+icon('next'),jump('D01',{store:g.id,...params}),'line salon-result')
      }).join('')+
      (!rows.length&&criteria.amount&&!intent.venue&&over.length?
        btn(t('取消预算限制','Remove budget limit'),"current().p.criteria.amount=0;render(0)",'chip relax-price'):'')+
      (!rows.length&&!unknown.length&&intent.venue&&ceiling!==Infinity&&!constrained?
        btn(t('查看 ','See ')+esc(guides.get(intent.venue)?.name)+t(' 完整菜单',' menu'),
          jump('D01',{store:intent.venue,intent,criteria}),'plain named-menu'):'')+
      (unknown.length?'<details><summary>'+t('需要另行询价','Quote required')+' · '+unknown.length+'</summary>'+
        unknown.map(g=>line(g.name,jump('D01',{store:g.id,intent,criteria}),'food',describe(g,intent))).join('')+'</details>':'')+
      btn(t('在全部餐厅中搜索','Search the full directory'),"current().p.fullSearch=true;render(0)",'plain salon-all')+'</section>'
  }
  function directory(){
    const examples=[
      ['商务宴请','Business dining'],['包间','Private dining'],['米其林三星','Three Michelin stars'],
      ['主厨品鉴','Tasting menus'],['纪念日','Anniversary']
    ]
    return '<div class="salon-terms"><div class="between"><h2>'+t('按场合找餐厅','Find a table')+'</h2>'+
      ib('filter',t('筛选','Filters')+' · '+cityName(),"go('H02')")+'</div>'+
      examples.map(pair=>btn(guides.text(pair),'searchNow('+arg(guides.text(pair))+')','chip')).join('')+
      '</div><h2>'+t('新加坡精选','Singapore selection')+'</h2>'+
      guides.list().map(g=>btn('<span class="salon-print"><img alt="" src="'+g.image+'"></span><span class="grow"><b>'+
        esc(g.name)+'</b><small>'+esc(guides.text(g.area)+' · '+guides.text(g.style))+'</small></span>'+icon('next'),
        jump('D01',{store:g.id}),'line salon-result')).join('')+
      (enjoyRates.get('SGD',s.currency)?venueBasis():'')+
      line(t('全部餐厅与筛选','All restaurants & filters'),"current().p.all=true;render(0)",'filter')
  }
  return {parse,vegetarianRequest,describe,select,results,directory}
})()
