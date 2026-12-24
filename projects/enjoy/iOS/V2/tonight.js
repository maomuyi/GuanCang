// A cover represents a particular branch and an exact, reversible meal idea.
// Never substitute dishes from another branch or submit an order on behalf of a guest.
const tonight = (() => {
  const plans = [
    {
      id:'river', check:'seafood shellfish wheat egg 海鲜 甲壳类 小麦 鸡蛋', venue:'sg-jumbo-jr-058282', period:'evening',
      label:['珍宝海鲜','JUMBO Seafood'], location:['克拉码头','Clarke Quay'],
      line:['辣椒蟹配炸馒头','Chilli crab & fried mantou'],
      items:[['Award-Winning Chilli Crab',1],['Deep-fried / Steamed Mini Man Tou',4],['Kang Kong Stir-fried with Sambal',1]],
    },{
      id:'gallery', check:'seafood shrimp coconut spicy 海鲜 虾 椰奶 辣', venue:'sg-vo-nk-178957',period:'lunch',
      label:['国家厨房','National Kitchen'], location:['国家美术馆','National Gallery'],
      line:['干拌叻沙与仁当牛肉','Dry laksa & beef rendang'],
      items:[['Dry Laksa',1],['Kuay Pie Tee',1],['Beef Rendang',1],['White Rice',1]],
    },{
      id:'orchard',check:'wheat eggs 小麦 鸡蛋',venue:'sg-dtf-238859',period:'afternoon',
      label:['鼎泰丰','Din Tai Fung'],location:['乌节路','Orchard'],
      line:['小笼包配排骨蛋炒饭','Xiao long bao & pork chop fried rice'],
      items:[['Steamed Pork Xiao Long Bao',1],['Crunchy Mini Cucumber in Spicy Sauce',1],['Fried Rice with Pork Chop & Eggs',1]],
    },{
      id:'square',check:'wheat dairy eggs 小麦 乳制品 鸡蛋',venue:'sg-yakun-049560',period:'morning',
      label:['亚坤','Ya Kun Kaya Toast'],location:['远东广场','Far East Square'],
      line:['咖椰吐司配南洋咖啡','Kaya toast & kopi'],
      items:[['Kaya Toast with Butter',2],['Soft Boiled Eggs',2],['Coffee',2]],
    },{
      id:'sushi',check:'seafood fish shrimp raw 海鲜 鱼 虾 生食',venue:'sg-sro-168732',period:'afternoon',
      label:['寿司郎','Sushiro'],location:['中峇鲁广场','Tiong Bahru Plaza'],
      line:['三文鱼握寿司与炙烤鳗鱼','Salmon nigiri & grilled eel'],
      items:[['Salmon',2],['Tuna',2],['Grilled Eel',2],['Fried Shrimp & Avocado Roll',1]],
    },{
      id:'beach',check:'peanut seafood coconut shrimp spicy 花生 海鲜 虾 椰奶 辣',venue:'sg-coco-br-199546',period:'lunch',shelf:'local',
      label:['椰子俱乐部','The Coconut Club'],location:['美芝路','Beach Road'],
      line:['香料炸鸡椰浆饭与海鲜叻沙','Fried chicken nasi lemak & seafood laksa'],
      items:[['Ayam Goreng Berempah Nasi Lemak',1],['Singaporean Seafood Laksa',1],['Chendol',1]],
    },{
      id:'bridge',check:'pork wheat 猪肉 小麦',venue:'sg-song-059383',period:'evening',shelf:'local',
      label:['松发肉骨茶','Song Fa'],location:['新桥路','New Bridge Road'],
      line:['胡椒肉骨茶配油条','Peppery bak kut teh & dough fritters'],
      items:[['Pork Ribs Soup',2],['Dough Fritters',1],["Braised Pig's Trotter",1],['Kai Lan',1]],
    },{
      id:'maxwell',venue:'sg-tt-069184',period:'lunch',shelf:'local',
      label:['天天海南鸡饭','Tian Tian'],location:['麦士威熟食中心','Maxwell Food Centre'],
      line:['海南鸡饭配卤豆腐','Chicken rice & braised tofu'],
      items:[['Hainanese Chicken Rice',2],['Leafy Greens',1],['Braised Tofu',1]],
    },{
      id:'supper',venue:'sg-sweet-208882',period:'evening',shelf:'local',cover:'Har Gao',check:'seafood shrimp pork wheat 海鲜 虾 猪肉 小麦',
      label:['瑞春点心','Swee Choon'],location:['惹兰勿刹','Jalan Besar'],
      line:['虾饺、烧卖和叉烧包','Har gow, siew mai & char siew buns'],
      items:[['Har Gao',1],['Siew Mai',1],['Char Siew Bao',1],['Mango w/ Pomelo & Sago',1]],
    },{
      id:'bakery',venue:'sg-tbb-238877',period:'morning',shelf:'priced',cover:'Croissant',check:'wheat dairy 小麦 黄油 乳制品',
      label:['中峇鲁烘焙坊','Tiong Bahru Bakery'],location:['威士马广场','Wisma Atria'],
      line:['可颂和巧克力酥卷','Croissant & pain au chocolat'],
      items:[['Croissant',1],['Pain Au Chocolat',1],['Yuzu Lavender Kombucha',2]],
    },{
      id:'suntec',venue:'sg-sukiya-038983',period:'lunch',shelf:'priced',cover:'Gyudon',check:'beef 牛肉',
      label:['食其家','Sukiya'],location:['新达城','Suntec City'],
      line:['牛丼配炸鸡和味噌汤','Gyudon, karaage & miso soup'],
      items:[['Gyudon',2,'M'],['Chicken Karaage',1,'5pcs'],['Miso Soup',2]],
    },{
      id:'farrer',venue:'sg-saiz-208539',period:'evening',shelf:'priced',cover:'Margherita',check:'wheat dairy egg 小麦 乳制品 鸡蛋',
      label:['萨莉亚','Saizeriya'],location:['城市广场','City Square Mall'],
      line:['披萨配卡邦尼意面','Margherita pizza & carbonara'],
      items:[['Margherita',1],['Carbonara',1],['Mushroom Soup',2],['Tiramisu (Ice)',1]],
    },{
      id:'west',venue:'sg-buddy-658713',period:'evening',shelf:'priced',cover:'Fish & Chips',check:'seafood fish wheat dairy 海鲜 鱼 小麦 乳制品',
      label:['Buddy Hoagies','Buddy Hoagies'],location:['武吉巴督','Bukit Batok'],
      line:['炸鱼薯条配意面','Fish and chips & carbonara'],
      items:[['Fish & Chips',1,'Seabass'],['Carbonara',1],['Affogato',1]],
    },{
      id:'sengkang',venue:'sg-pasta-544964',period:'lunch',shelf:'priced',cover:'Carbonara',check:'wheat dairy egg 小麦 乳制品 鸡蛋',
      label:['PastaMania','PastaMania'],location:['盛港','Sengkang'],
      line:['卡邦尼意面与蒜香意面','Carbonara & aglio olio'],
      items:[['Carbonara',1],['Aglio Olio',1],['Garlic Bread',1],['Iced Lemon Tea',2,'M']],
    },
  ]
  const pick = values => t(...values)
  function timeSlot() {
    const h = new Date(Date.now()+8*3600000).getUTCHours()
    return h<5 ? 'late' : h<11 ? 'morning' : h<14 ? 'lunch' : h<16 ? 'afternoon' : 'evening'
  }
  function resolve(plan) {
    if (!plan) return
    const v=store(plan.venue)
    if (!v || v.open===false) return
    // Disambiguate prices by serving as well as by branch. If the menu
    // changes, hide that idea until the specified portion is available again.
    const rows=plan.items.map(([en,qty,spec])=>{
      const possible=menuFor(v.id).filter(d=>d.en===en && (spec==null || d.spec===spec))
      return {d:possible.length===1 ? possible[0] : null,qty}
    })
    if (plan.check && dishConflict(null,{ingredients:plan.check})) return
    if (rows.some(({d})=>!d || d.soldOut || dishConflict(null,d) ||
        agentTools.memory.preference(d)<0 || journal.affinity(d)<0) || journal.placeAffinity(v)<0) return
    const sum=rows.reduce((n,{d,qty})=>n+(d.price || 0)*qty,0)
    const missing=rows.filter(({d})=>d.price==null).length
    const cover=plan.cover ? rows.find(({d})=>d.en===plan.cover)?.d : v
    if (!cover?.img) return
    return {...plan,v,cover,rows,sum,missing}
  }
  function priceText(plan) {
    if (!plan.missing) return 'S'+money(plan.sum,'SGD',true)
    if (plan.id==='river') return t('蟹按时价','Market-price crab')
    return t('到店询价','Check prices')
  }
  const details = plan => jump('H07',{idea:plan.id})
  function wish(v) {
    const saved=s.favStores.includes(v.id)
    return '<button class="tonight-save" type="button" aria-pressed="'+saved+'" aria-label="'+
      (saved?t('取消收藏','Unsave'):t('加入想吃','Save to Want to try'))+'" onclick="'+
      esc("favorite('store',"+arg(v.id)+')')+'">'+icon(saved?'check':'plus')+'</button>'
  }
  function photo(v,priority=false) {
    // The surrounding link or heading already identifies the restaurant.
    return '<img alt="" src="'+esc(v.img)+'" '+
      (priority?'fetchpriority="high"':'loading="lazy" decoding="async"')+'>'
  }
  function slide(plan,first) {
    const v=plan.v
    const amount=plan.id==='river' && plan.missing ?
      'S'+money(plan.sum,'SGD',true)+' <span>'+t('+ 时价蟹','+ market-price crab')+'</span>' : esc(priceText(plan))
    if(plating.day())return plating.slide(plan,first,details(plan),wish(v),amount)
    const meta=plan.rows.length+t(' 道菜',' dishes')+' · '+amount
    return '<article class="spotlight" data-idea="'+plan.id+'" aria-label="'+esc(name(v))+'">'+
      '<button class="spotlight-art" type="button" tabindex="-1" aria-hidden="true" onclick="'+esc(details(plan))+'">'+photo(plan.cover,first)+'</button>'+
      '<div class="spotlight-info"><h2>'+esc(pick(plan.label))+'</h2>'+
      '<p>'+esc(pick(plan.location)+' · '+pick(plan.line))+'</p>'+
      '<div class="poster-terms">'+meta+'</div>'+
      '<div class="spotlight-actions">'+btn(icon('food')+t('查看双人搭配','Meal for two'),details(plan),'tonight-main')+wish(v)+'</div></div></article>'
  }
  function rail(label,links,action) {
    if (!links.length) return ''
    return '<section class="food-rail"><h2>'+(action?btn(label+icon('next'),action,'rail-head'):label)+'</h2>'+
      '<div class="food-strip" onscroll="tonight.remember(this)" data-rail="'+esc(label)+'">'+links.join('')+'</div></section>'
  }
  function tile(plan) {
    return btn('<span class="cover-art">'+photo(plan.cover)+'<b>'+esc(pick(plan.label))+
      '</b></span><small>'+esc(pick(plan.location)+' · '+priceText(plan))+'</small>',details(plan),'food-tile meal-tile')
  }
  function top() {
    return '<div class="tonight-top"><h1>ENJOY</h1>'+
      ib('search',t('搜索餐厅','Search restaurants'),"openSearch()")+
      ib('camera',t('拍菜单','Scan a menu'),"go('X03')",'scan-entry')+
      ib('bell',t('消息','Messages'),"go('H05')",s.messages.some(m=>!m.read) ? 'has-unread' : '')+'</div>'
  }
  function selection(slot) {
    const picks=plans.map(resolve).filter(Boolean)
    picks.sort((a,b)=>Number(b.period===slot)-Number(a.period===slot))
    // Keep the set carousel independent of individual dish artwork.
    const hero=picks.filter(x=>!x.shelf)
    if (!hero.length && picks.length) hero.push(...picks.slice(0,5))
    return {picks,hero}
  }
  function collection({set}) {
    const budget=set==='priced'
    const {picks,hero}=selection(timeSlot())
    const list=budget?picks.filter(x=>x.shelf==='priced' && !x.missing && x.sum<=40):
      hero.concat(picks.filter(x=>!hero.includes(x) && x.shelf!=='priced'))
    const label=budget?t('双人餐 · 菜价 ≤ S$40','Meals for two ≤ S$40'):t('新加坡必吃','Singapore favourites')
    return title(label)+(list.length ? '<div class="collection-grid meals">'+list.map(plan=>
      '<article>'+btn('<span class="collection-pic">'+photo(plan.cover)+cinema.credit(menuPhoto(plan.cover))+'</span>'+
        '<b>'+esc(pick(plan.label))+'</b><span>'+esc(pick(plan.line))+'</span>'+
        '<strong>'+esc(pick(plan.location)+' · '+priceText(plan))+'</strong>',details(plan),'collection-card')+
      wish(plan.v)+'</article>').join('')+'</div>' : empty(t('暂时没有合适的搭配','No matching meals')))
  }
  function suggestedMeal() {
    const slot=timeSlot()
    const {hero}=selection(slot)
    const last=current().id==='H01' ? current().p : tabState.H01
    return (last?.slot===slot && hero.find(x=>x.id===last.focus)) || hero[0]
  }
  function home(p) {
    const slot=timeSlot()
    if (p.slot && p.slot!==slot) delete p.focus
    p.slot=slot
    const {picks,hero}=selection(slot)
    if (!picks.length) return top()+'<section class="tonight-empty"><h2>'+t('暂时没有合适的搭配','No matching meal today')+'</h2>'+
      '<p>'+t('可以先看餐厅菜单，向店员核对配料。','Browse menus and confirm ingredients with staff.')+'</p>'+
      btn(t('浏览餐厅','Browse restaurants'),"go('H04')",'tonight-main')+'</section>'+homeMeals()
    const pos=Math.max(0,hero.findIndex(x=>x.id===p.focus))
    const dots=hero.map((plan,i)=>'<button aria-label="'+esc(name(plan.v))+'" aria-pressed="'+(pos===i)+
      '" onclick="tonight.move('+i+')"><i></i></button>').join('')
    const resumeBlock=homeMeals()
    const local=hero.slice(1).concat(picks.filter(plan=>!hero.includes(plan) && plan.shelf!=='priced'))
    const priced=picks.filter(plan=>plan.shelf==='priced' && !hero.includes(plan) && !plan.missing && plan.sum<=40)
    const featured=hero.map((plan,i)=>slide(plan,pos===i)).join('')
    const favourites=s.favStores.map(store).filter(v=>v?.guide && v.img).slice(-8).reverse()
    const rest = '<div class="tonight-more">'+
      rail(t('新加坡必吃','Singapore favourites'),local.map(tile),jump('H06',{set:'local-meals'}))+
      (resumeBlock?'<div class="home-resume">'+resumeBlock+'</div>':'')+
      rail(t('双人餐 · 菜价 ≤ S$40','For two · Food ≤ S$40'),priced.map(tile),jump('H06',{set:'priced'}))+
      rail(t('想吃','Saved for later'),favourites.map(v=>btn('<span class="cover-art">'+photo(v)+'</span><b>'+esc(name(v))+'</b>',
        jump('D01',{store:v.id}),'food-tile')),"root('S01',{shelf:'want'})")+
      '</div>'
    return top()+'<div class="spotlights" aria-label="'+t('本餐推荐','Featured meals')+'" onscroll="tonight.changed(this)">'+featured+'</div>'+
      '<div class="tonight-dots">'+(hero.length>1?dots:'')+'</div>'+rest
  }
  function move(i) {
    const strip=document.querySelector('.spotlights')
    if(!strip)return
    if(!plating.day())return strip.scrollTo({left:i*strip.clientWidth,behavior:motion.reduce.matches?'instant':'smooth'})
    // WebKit may composite a smooth scroll ahead of its scroll event. Move
    // the artwork and the pinned controls on the same frame through release.
    stopMove(strip)
    const width=strip.clientWidth,from=strip.scrollLeft
    const to=Math.max(0,Math.min(strip.children.length-1,i))*width
    const start=performance.now(),duration=Math.min(380,145+245*Math.abs(to-from)/width)
    strip.style.scrollSnapType='none'
    function step(now){
      if(!strip.isConnected || strip.clientWidth!==width)return stopMove(strip)
      const t=motion.reduce.matches || Math.abs(to-from)<1 ? 1 : Math.max(0,Math.min(1,(now-start)/duration))
      strip.scrollLeft=to+(from-to)*(1-t)**3
      changed(strip)
      if(t<1)strip._settling=requestAnimationFrame(step)
      else stopMove(strip)
    }
    step(start)
  }
  function stopMove(strip){
    if(strip._settling)cancelAnimationFrame(strip._settling)
    strip._settling=0
    strip.style.removeProperty('scroll-snap-type')
  }
  function changed(strip) {
    if (!strip.isConnected || !strip.clientWidth || current().id!=='H01') return
    plating.paint(strip)
    const pos=Math.max(0,Math.min(strip.children.length-1,Math.round(strip.scrollLeft/strip.clientWidth)))
    const id=strip.children[pos]?.dataset.idea
    if (!id) return
    if (strip.dataset.active===id) return
    strip.dataset.active=id
    current().p.focus=id
    for (const slide of strip.children) {
      const active=slide.dataset.idea===id
      // Leave the scroll surface draggable, including over the next cover.
      slide.setAttribute('aria-hidden',String(!active))
      slide.querySelector('.spotlight-info').inert=!active
    }
    document.querySelectorAll('.tonight-dots button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===pos)))
  }
  function remember(el) {
    if (el.isConnected && current().id==='H01') (current().p.rails ??= {})[el.dataset.rail]=el.scrollLeft
  }
  function sync() {
    const strip=document.querySelector('.spotlights')
    if (!strip) return
    stopMove(strip)
    const p=current().p
    const pos=[...strip.children].findIndex(el=>el.dataset.idea===p.focus)
    strip.scrollLeft=Math.max(pos,0)*strip.clientWidth
    changed(strip)
    document.querySelectorAll('.food-strip').forEach(el=>el.scrollLeft=p.rails?.[el.dataset.rail] || 0)
  }
  function existing(plan) {
    const selection=current().p.customTable
    const tables=activeTables().filter(a=>a.store===plan.v.id && a.owner!==false && !a.guestView)
    return tables.find(a=>a.id===selection && a.items.length) || tables.find(a=>a.featuredMeal===plan.id)
  }
  // A menu opened from a meal belongs to that visit. A manually chosen
  // dish remains an individual selection, never a request for another table.
  function origin(venue) {
    for (let i=historyV2.length-1;i>=0;i--) {
      const entry=historyV2[i]
      if (entry.id==='H07') return plans.some(x=>x.id===entry.p.idea && x.venue===venue) ? entry : null
      if (!['D01','D02','D03'].includes(entry.id) || entry.p.store!==venue) break
    }
  }
  function trackTable(a) {
    const source=origin(a.store)
    if (source && a.owner!==false && !a.guestView) source.p.customTable=a.id
  }
  function menuOffer(venue,allowDirect=false) {
    const source=origin(venue)
    if (!source) {
      if(!allowDirect)return
      const pickHere=plans.find(x=>x.venue===venue)
      if(!pickHere)return
      const plan=resolve(pickHere)
      if(!plan)return null
      const from=current()
      return {plan,name:pick(plan.line),price:priceText(plan),view:()=>{
        if(current()===from)go('H07',{idea:plan.id,fromMenu:true})
      }}
    }
    const plan=resolve(plans.find(x=>x.id===source.p.idea))
    if (!plan) return null
    const varied=source.p.portions && !hasLimits(null) && draft(plan,source.p)
    const nameLine=varied?.selected?.map(({d})=>sgGuide.chosenName({...d,...preparation(plan,d)})||name(d)).join(' · ')
    return {plan:varied?null:plan,name:nameLine || pick(plan.line),price:priceText(varied||plan),view:()=>{
      if (origin(venue)!==source) return
      historyV2.splice(historyV2.indexOf(source)+2)
      back()
    }}
  }
  // Preview changes live only on this recommendation's stack entry.
  // A zero quantity stays visible in the editor so it can be put back.
  function draft(plan,p){
    const rows=plan.rows.map(({d,qty})=>{
      const n=p.portions?.[d.id]
      return {d,qty:Number.isInteger(n) && n>=0 && n<=99?n:qty}
    })
    const selected=rows.filter(r=>r.qty)
    if(!selected.length)return plan
    return {...plan,rows,selected,missing:selected.filter(({d})=>d.price==null).length,
      sum:selected.reduce((total,{d,qty})=>total+(d.price??0)*qty,0)}
  }
  function adjust(index,step){
    const {id,p}=current()
    if(id!=='H07')return
    const plan=resolve(plans.find(v=>v.id===p.idea))
    if(!plan || existing(plan) || hasLimits(null))return
    let count
    if(index==='reset'){
      delete p.portions
      delete p.highlight
    }else if(index==='edit'){
      p.arranging=!p.arranging
      delete p.highlight
    }else{
      if(!p.arranging || ![-1,1].includes(step))return
      const {rows,selected}=draft(plan,p)
      const item=rows[index]
      if(!item || item.qty+step<0 || item.qty+step>99 || (item.qty+step===0 && selected?.length===1))return
      const choices=p.portions??={}
      choices[item.d.id]=item.qty+step
      if(choices[item.d.id]===plan.rows[index].qty)delete choices[item.d.id]
      if(!Object.keys(choices).length) delete p.portions
      p.highlight=index
      count=item.qty+step
      reservation.tick()
    }
    render()
    const amount=document.querySelector('.meal-total')?.textContent || ''
    document.getElementById('announcement').textContent=count==null?amount:count+' · '+amount
  }
  function portionControl(qty,n,canRemove,label){
    const step=(change,text,disabled)=>'<button type="button" aria-label="'+esc(text+' '+label)+
      '" onclick="tonight.adjust('+n+','+change+')" '+(disabled?'disabled':'')+'>'+icon(change>0?'plus':'minus')+'</button>'
    return '<div class="meal-step" role="group" aria-label="'+esc(label)+'">'+
      step(-1,t('减少','Decrease'),!qty||(!canRemove&&qty===1))+
      '<b data-value>'+qty+'</b>'+step(1,t('增加','Increase'),qty>=99)+'</div>'
  }
  const preparation = (plan,d) => plan.id==='river' && d.en==='Deep-fried / Steamed Mini Man Tou'
    ? {note:t('选炸馒头','Fried, please')} : {}
  function start(id) {
    const plan=resolve(plans.find(x=>x.id===id))
    if (!plan || current().id!=='H07' || current().p.idea!==id) return
    const open=existing(plan)
    if (open) return go('T01',{table:open.id})
    if (hasLimits(null)) return go('D01',{store:plan.v.id})
    const a=tableDraft(plan.v.id)
    a.count=2
    a.countSet=true
    a.featuredMeal=plan.id
    const {rows}=draft(plan,current().p)
    a.items=rows.filter(r=>r.qty).map(({d,qty})=>({...menuItem(d),qty,locked:false,suggested:true,...preparation(plan,d)}))
    const next={...s,tables:[a,...s.tables],active:a.id}
    if (!save(next,'render()')) return
    s=next
    go('T01',{table:a.id})
  }
  function mealLines(plan,activeDraft,adjusting=false,open=null){
    const v=plan.v,selected=activeDraft.selected||activeDraft.rows
    const priced=activeDraft.missing<selected.length
    const pictured=plan.rows.some(({d})=>menuPhoto(d))
    return activeDraft.rows.map(({d,qty},i)=>{
      if(!qty && !adjusting)return ''
      // Resolve the size for one serving. Zero must not bring a counting unit back as a size.
      const {spec}=sgGuide.portion(d,1)
      const label=sgGuide.chosenName({...d,...preparation(plan,d)}) || name(d)
      const src=menuPhoto(d)?.src
      const cost=!qty ? t('未选','Not selected') : d.kind==='market'?t('时价','Market'):
        !priced?'':d.price==null?t('待询价','Ask'):'S'+money(d.price*qty,'SGD',true)
      const meta=adjusting?[cost,spec].filter(Boolean).join(' · '):spec
      const tile=btn(
        (src ? pic(src,'meal-thumb') : pictured ? '<span class="meal-thumb plain-dish">'+icon('food')+'</span>':'')+
        '<span class="grow"><b>'+esc(label)+'</b>'+(meta?'<small'+(adjusting?' data-value':'')+'>'+esc(meta)+'</small>':'')+
        (qty?dishEnergy.compact(d,qty):'')+'</span>'+
        (adjusting?'':'<span class="meal-qty">× '+qty+'</span>')+
        (!adjusting&&cost?'<span class="price">'+esc(cost)+'</span>':'')+
        (adjusting?'':icon('next')),jump('D03',{store:v.id,dish:d.id,forTable:open?.id}),'line meal-dish')
      return adjusting ? '<div class="course-row'+(!qty?' skipped':'')+'" data-motion-key="course-'+i+'">'+
        tile+portionControl(qty,i,selected.length>1,label)+'</div>' : tile
    }).join('')
  }
  function peek(idea){
    const config=plans.find(x=>x.id===idea)
    const plan=config && resolve(config)
    return plan ? mealLines(plan,plan) : ''
  }
  function detail(p) {
    const plan=resolve(plans.find(x=>x.id===p.idea))
    if (!plan) return title(t('用餐安排','Meal'))+empty(t('搭配已变化，请回首页查看。','This meal has changed. Return home.'))
    const v=plan.v, open=existing(plan), editable=!open && !hasLimits(null)
    const activeDraft=editable ? draft(plan,p) : plan
    const selected=activeDraft.selected||activeDraft.rows
    const adjusting=editable && p.arranging
    const priced=activeDraft.missing<selected.length
    const hasCrab=selected.some(({d})=>d.kind==='market' && plan.id==='river')
    const adjusted=editable && !!p.portions
    const total=priced
      ? '<span>'+(activeDraft.missing?t('已知小计','Known subtotal'):t('菜品小计','Food subtotal'))+
        '</span><strong data-value>S'+money(activeDraft.sum,'SGD',true)+'</strong>'
      : t('到店询价','Ask for prices at the restaurant')
    const note=hasCrab?t('请先确认蟹的重量和总价，税费另计。','Confirm the crab’s weight and price. Taxes are extra.'):
      priced?t('税费及供应以门店为准。','Check fees and availability with the restaurant.'):''
    const summary='<div class="meal-total">'+total+'</div>'+(note?'<small>'+note+'</small>':'')
    const items=mealLines(plan,activeDraft,adjusting,open)
    const check=hasLimits(null) && !open
    const custom=open && open.featuredMeal!==plan.id
    const primary=custom?t('继续点菜 · 已选 '+open.items.length+' 道','Continue · '+open.items.length+' selected'):
      open?t('继续点菜','Continue'):check?t('核对菜单和配料','Check menu & ingredients'):t('按这桌点','Use this meal')
    const cover=adjusting && p.highlight!=null && activeDraft.rows[p.highlight]
    const replacement=adjusted && selected.length<plan.rows.length && selected.map(row=>menuPhoto(row.d)).find(Boolean)
    const image=(cover?.qty && menuPhoto(cover.d)) || replacement || menuPhoto(plan.cover)
    const menuAction=p.fromMenu && !p.portions && historyV2.at(-2)?.p.store===v.id && historyV2.at(-2)?.id==='D01'
      ? 'back()' : jump('D01',{store:v.id,forTable:open?.id})
    const button=editable ? '<button type="button" class="meal-adjust" onclick="tonight.adjust(&quot;edit&quot;)" aria-pressed="'+
      !!adjusting+'" aria-label="'+(adjusting?t('完成调整','Finish adjusting'):t('调整份量','Adjust portions'))+'">'+
      icon(adjusting?'check':'filter')+'<span>'+(adjusting?t('完成','Done'):t('调整','Edit'))+'</span></button>' : ''
    const undo='<button type="button" class="plain meal-reset" aria-label="'+t('恢复推荐份量','Reset portions')+
      '" onclick="tonight.adjust(&quot;reset&quot;)"'+(adjusted?'':' disabled')+'>'+icon('restore')+'</button>'
    const place=[...new Set([pick(plan.location),cinema.branch(v)].filter(Boolean))].join(' · ')
    return title(t('双人搭配','Meal for two'),button+(adjusting?undo:wish(v)))+
      '<section class="meal-feature'+(adjusting?' arranging':'')+'">'+
      (plating.day()?plating.mast(plan,image,!!(replacement||cover?.qty),place)+'<div class="sheet-grip-meal" aria-hidden="true"></div>':
      '<div class="poster meal-poster" data-cover>'+
      cinema.art(image,'meal-cover')+cinema.credit(image)+
      '<h2>'+esc(pick(plan.label))+'</h2><button class="meal-address" aria-description="'+esc(v.address)+'" onclick="'+esc('venueMapLinks('+arg(v.id)+')')+'">'+icon('directions')+
      '<span>'+esc(place)+'</span>'+icon('next')+'</button></div>')+
      '<div class="meal-items">'+items+'</div>'+
      (hasLimits(null)?'<p class="caution">'+t('配料未列全，请先和店员核对忌口。','Ingredients may be incomplete. Check with staff before ordering.')+'</p>':'')+
      '<div class="sticky meal-actions"><div class="meal-bill">'+summary+'</div><div class="meal-buttons">'+
      (check?'':btn(t('看菜单','Menu'),menuAction,'meal-menu'))+
      btn(esc(primary),'tonight.start('+arg(plan.id)+')','tonight-main')+'</div></div></section>'
  }
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden && current().id==='H01' && current().p.slot && current().p.slot!==timeSlot()) render(0)
  })
  return {home,detail,peek,plans,resolve,featured:slot=>selection(slot||timeSlot()).hero,start,adjust,sync,changed,move,stopMove,remember,suggestedMeal,trackTable,menuOffer,collection}
})()
pages.H01 = p => p.state ? pages.H03(p) : salon.home(p)
pages.H07 = tonight.detail
