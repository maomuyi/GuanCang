// The selected restaurant, menu and order all refer to the same outlet.
// Drawing another card, saving a venue and reading a menu never start a table.
const salon=(()=>{
  const {text,stars,get}=guides
  const topics={
    private:{title:['私人包间','Private dining'],keys:['pavilion','dempsey','amis']},
    tasting:{title:['主厨品鉴','Tasting menus'],keys:['esplanade','amis','gallery']},
    local:{title:['新加坡风味','Singapore cooking'],keys:['candle','esplanade']},
    occasion:{title:['值得庆祝的夜晚','Special occasions'],keys:['gallery','candle','pavilion','amis']},
  }
  function group(id,all=guides.recommended()){
    const topic=topics[id]
    return topic?topic.keys.map(k=>all.find(g=>g.key===k)).filter(Boolean):all
  }
  const planLink=(g,extra={})=>jump('L03',{store:g.id,...extra})
  const open=(g,extra={})=>jump('D01',{store:g.id,...extra})
  const image=(g,primary=false,src=g.image)=>'<img src="'+esc(src)+'" alt="" draggable="false" '+
    (primary?'fetchpriority="high"':'loading="lazy" decoding="async"')+'>'
  function savePlace(g,css=''){
    const active=s.favStores.includes(g.id)
    return '<button type="button" class="salon-save '+css+'" aria-pressed="'+active+'" aria-label="'+
      esc((active?t('取消收藏 ','Unsave '):t('收藏 ','Save '))+g.name)+'" onclick="'+
      esc("favorite('store',"+arg(g.id)+')')+'">'+icon('heart')+'</button>'
  }
  const meta=g=>[text(g.area),text(g.style),stars(g)].join(' · ')
  const lettering=g=>'<h2 class="salon-name" data-face="'+g.key+'">'+esc(g.name)+'</h2>'
  // Recommend named dishes, and put those exact menu records first when
  // opening the card. Never reorder the catalogue or reuse another outlet's price.
  const highlights={
    candle:['69567dcd','256501da'],pavilion:['ebf5549b','a0532b40'],dempsey:['d60bdb18']
  }
  function picks(g){
    const preferred=highlights[g.key]||[]
    const menu=menuFor(g.id)
    const service=tastingGuide.intent({store:g.id}).service
    const avoid=s.profile.avoid||''
    // A vegetable side is not a vegetarian menu. None of the current
    // features offers a verified vegan menu.
    if(/纯素|全素|vegan/i.test(avoid))return []
    const veggie=/吃素|素食|素餐|vegetarian/i.test(avoid)
    const choices=menu.filter(d=>d.token&&!d.soldOut&&(!guides.period(d)||guides.period(d)===service)&&
      (!veggie||guides.isVeg(d))&&!dishConflict(null,d)&&journal.affinity(d)>=0&&agentTools.memory.preference(d)>=0&&
      (g.key!=='gallery'||!dishConflict(null,courses.highlight(d))))
    const budget=usualBudget()
    function rank(d){
      if(s.favDishes.includes(d.id)||journal.affinity(d)>0||agentTools.memory.preference(d)>0)return 1
      const index=preferred.indexOf(d.token)
      const over=budget&&d.price>budget?preferred.length+3:0
      return over+(index<0?preferred.length+2:index+2)
    }
    return choices.sort((a,b)=>rank(a)-rank(b)).slice(0,preferred.length||1)
  }
  // Keep the draw order on the live home entry. Re-rendering, saving or
  // returning from a menu must never deal a different card.
  function deck(p){
    const available=guides.recommended().map(g=>({...g,picks:picks(g)})).filter(g=>g.picks.length)
    const budget=usualBudget()
    const profileKey=[s.profile.budget||'',s.profile.budgetCurrency||''].join('/')
    if(p.budgetKey!=null&&p.budgetKey!==profileKey){
      delete p.deck
      delete p.focus
      delete p.previousPick
    }
    p.budgetKey=profileKey
    const order=(p.deck||[]).filter(key=>available.some(g=>g.key===key))
    const rest=available.filter(g=>!order.includes(g.key))
    // Lead with a menu the guest can actually explore. Favourites and
    // positive visit feedback take precedence over the editorial default.
    const first=rest.findIndex(g=>g.key===p.focus)
    if(!order.length&&first!==-1)order.push(rest.splice(first,1)[0].key)
    if(!order.length&&rest.length){
      const ranked=['amis','candle','esplanade','pavilion','gallery','dempsey']
      const score=g=>Number(s.favStores.includes(g.id))*10+Number(journal.placeAffinity(store(g.id))>0)*10+
        Number(g.picks.some(d=>s.favDishes.includes(d.id)||journal.affinity(d)>0||guides.isVeg(d)))*10-ranked.indexOf(g.key)
      rest.sort((a,b)=>score(b)-score(a))
      order.push(rest.shift().key)
    }
    while(rest.length)order.push(rest.splice(Math.floor(Math.random()*rest.length),1)[0].key)
    if(budget&&!p.deck&&!p.focus){
      const priority=key=>{
        const g=available.find(v=>v.key===key),v=store(g.id)
        const price=individualMenu(v,{when:tastingGuide.intent({store:g.id}).service})?.price??v.avg
        if(price==null)return Infinity
        return price<=budget?0:price-budget
      }
      order.sort((a,b)=>priority(a)-priority(b))
    }
    p.deck=order
    return order.map(key=>available.find(g=>g.key===key))
  }
  // Use the same dish for the picture and the caption, even when a favourite,
  // dietary preference or different meal service changes the first choice.
  const shortNames={
    '69567dcd':['花蟹咖喱','Crab curry'],'ebf5549b':['花胶炖鱼骨汤','Fish maw soup'],
    'a0532b40':['橄榄菜蒸龙虎斑','Steamed grouper'],'d60bdb18':['手撕猪肉汉堡','Pulled pork brioche'],
    '984ce120':['蒜香黄油帝王蟹','King crab with garlic butter'],'9ea7cb36':['榛子黄油烤韭葱','Roasted leeks'],
    '8ebbd782':['冬菇扣南非鲍','Braised abalone'],'aac13ad0':['龙虾肉浸鱼面','Lobster fish noodles']
  }
  function specialty(g,d){
    if(!d||d.store!==g.id)return {src:g.image}
    if(courses.get(d)||g.key==='gallery'){
      const course=courses.highlight(d)
      return {src:course.src,label:guides.isVeg(d)?t(course.name+'（素食）',course.en+' (vegetarian)'):name(course)}
    }
    // The full-resolution Candlenut illustration is specifically its crab curry.
    const src=g.key==='candle'&&d.token==='69567dcd'?g.image:menuPhoto(d)?.src
    return {src:src||g.image,label:text(shortNames[d.token])||name(d)}
  }
  function feature(g,active,canDraw){
    const pick=specialty(g,g.picks[0])
    const d=g.picks[0]
    const price=guides.menus(g).includes(d)?guides.cost(d)+t(' / 位',' / guest'):
      d.price!=null?t('单点 ','Dish ')+money(d.price,'SGD',true):t('到店询价','Ask price')
    return '<article class="premiere" aria-hidden="'+!active+'" '+(active?'':'inert ')+'data-feature="'+g.key+
      '" data-motion-key="cover-'+g.key+'">'+
      '<button type="button" class="premiere-photo" aria-hidden="true" tabindex="-1" onclick="'+esc(open(g,{premiere:true,featured:g.picks.map(d=>d.token)}))+'">'+
        image(g,active,pick.src)+'</button>'+
      '<span class="cover-price">'+esc(price)+'</span>'+
      '<div class="premiere-type"><span>'+esc(text(g.area)+' · '+stars(g))+'</span>'+
        lettering(g)+'<p><strong>'+esc(text(g.style))+'</strong>'+
        (pick.label?' · '+esc(pick.label):'')+'</p></div>'+
      '<button type="button" class="premiere-pull" tabindex="-1" aria-hidden="true" onclick="premieres.open()"></button>'+
      '<div class="premiere-actions">'+controls(g,canDraw)+'</div></article>'
  }
  const controls=(g,canDraw)=>'<button class="premiere-action" type="button" onclick="premieres.open()">'+
    t('看菜单','View menu')+'</button>'+
    (canDraw?btn(icon('deal')+t('换一家','Next pick'),'premieres.draw()','premiere-deal'):'')+savePlace(g)
  function upcoming(a,g){
    const time=planDay(a.date)||a.date.slice(0,10)
    return btn('<span class="salon-print">'+image(g)+'</span><span class="grow"><small>'+
      esc(t('近期安排','Upcoming')+' · '+time)+'</small><b>'+esc(g.name)+'</b><span data-figure-key="upcoming-'+esc(a.id)+'" data-figure-mode="slide">'+
      esc(a.date.slice(11,16)+' · '+partyText(a.count))+'</span></span>'+icon('next'),jump('L03',{plan:a.id}),'salon-next')
  }
  function home(p){
    const all=deck(p)
    const tools='<header class="tonight-top salon-brand"><h1><img class="salon-emblem" src="logo.png" alt="" width="34" height="34">ENJOY</h1>'+
      ib('search',t('搜索餐厅','Search restaurants'),'openSearch()')+
      ib('camera',t('拍菜单','Scan a menu'),"go('X03')",'scan-entry')+
      ib('bell',t('消息','Messages'),"go('H05')",(publicReviews.unread||s.messages.some(m=>!m.read))?'has-unread':'')+'</header>'
    const resume=homeMeals()
    const recent=resume?'<section class="salon-resume">'+resume+'</section>':''
    const directory=btn(icon('rows')+t('全部餐厅','All restaurants')+icon('next'),"go('H04',{all:true})",'salon-directory')
    const saved=s.favStores.length?btn(icon('heart')+t('我的收藏','Saved')+icon('next'),"root('S01',{shelf:'want'})",'salon-directory'):''
    if(!all.length)return tools+'<section class="tonight-empty"><h2>'+(
      s.city!=='sg'?esc(t(cityName()+'暂无门店目录','No directory for '+cityName()+' yet')):t('暂时没有合适的推荐','No matching picks right now'))+
      '</h2>'+(s.city==='sg'&&s.profile.avoid?
        '<p>'+t('这组精选里还没有能确认符合饮食限制的菜单。','No featured menu is verified for your dietary needs.')+'</p>':'')+
      btn(s.city!=='sg'?t('查看新加坡','Explore Singapore'):t('搜索餐厅','Find a restaurant'),
      s.city!=='sg'?"changeCity('sg');render(0)":"openSearch()",'tonight-main')+
      '<div class="empty-routes">'+btn(t('拍菜单','Scan a menu'),"go('X03')",'plain')+
        (s.city==='sg'?btn(t('查看饮食档案','Food profile'),"go('M03')",'plain'):
          btn(t('输入菜单','Enter menu'),"go('X03');cam.writeMenu()",'plain'))+'</div></section>'+recent+
      '<div class="salon-shortcuts">'+saved+'</div>'
    const pick=all.find(g=>g.key===p.focus)||all[0]
    p.focus=pick.key
    return tools+'<section class="marquee" aria-label="'+t('为你精选','Picked for you')+'">'+
      '<div class="premiere-reel">'+all.map(g=>feature(g,pick===g,all.length>1)).join('')+'</div>'+
      '</section><div class="salon-below">'+recent+'<div class="salon-shortcuts">'+directory+saved+'</div></div>'
  }
  function card(g,reason,extra={},first=false){
    return '<article class="salon-card" data-motion-key="salon-'+g.key+'">'+
      btn('<span class="salon-print">'+image(g,first)+'</span><span class="salon-card-info"><b>'+
        esc(g.name)+'</b><span>'+esc(meta(g))+'</span><small>'+esc(reason||text(g.tag))+'</small></span>',
        open(g,extra),'salon-link')+savePlace(g)+'</article>'
  }
  function groupView(id,rows){
    return '<section class="salon-grid">'+rows.map((g,i)=>card(g,id==='private'?guides.roomNote(g,0):'',{topic:id},!i)).join('')+
      (!rows.length?empty(t('暂时没有匹配的餐厅','No matching restaurants')):'')+'</section>'
  }
  function collection(p){
    return title(text(topics[p.topic]?.title)||t('餐厅精选','Restaurant selection'))+
      groupView(p.topic,group(p.topic))
  }
  const venueActions=g=>'<div class="salon-detail-actions" data-motion-key="venue-actions">'+
    btn(icon('calendar')+t('安排用餐','Plan a visit'),'salon.plan()','premiere-action glass-touch')+
    btn(icon('comment')+t('问顾问','Ask'),'consultVenue(tastingGuide.intent(current().p))','salon-ask glass-touch')+savePlace(g)+'</div>'
  function plan(dishID){
    const p=current().p
    const g=get(p.store)
    if(!g)return
    const i=tastingGuide.intent(p,dishID)
    go('L03',{store:g.id,intent:i,menuId:i.menu,consultation:p.consultation,topic:p.topic})
  }
  function menuView(g,p){
    const v=store(g.id)
    const sets=guides.menus(g)
    const dishes=menuFor(g.id).filter(d=>!d.soldOut&&!sets.includes(d))
    if(p.featured)dishes.sort((a,b)=>Number(p.featured.includes(b.token))-Number(p.featured.includes(a.token))||
      p.featured.indexOf(a.token)-p.featured.indexOf(b.token))
    const priceNote=g.key==='dempsey'?t('每日换菜，价格到店确认。','The menu changes daily. Ask for prices.'):
      sets.length||g.key==='pavilion'?t('未含服务费和消费税','Service and GST excluded'):''
    const selection=sets.length?tastingGuide.chapters(g,p):''
    const list=dishes.length?'<header><h3>'+(g.key==='dempsey'?t('代表菜','Signature dishes'):t('单点菜单','À la carte'))+
      '</h3>'+(dishes.length>6?btn(icon('search')+t('搜菜','Search menu'),'mn.findDish()','salon-find'):'')+'</header>'+
      '<div class="m-view salon-dishes">'+mn.featureDishes(v,dishes)+'</div>':''
    return '<section class="salon-menu">'+selection+list+
      (!selection&&!list?empty(t('暂无可选菜品','No dishes available')):'')+
      (priceNote?'<small>'+[g.key==='amis'?t('全桌同选','One menu for the table'):'',priceNote].filter(Boolean).join(' · ')+'</small>':'')+'</section>'
  }
  function isFeature(p){
    return Boolean(get(p.store)&&!p.tab&&!p.forTable&&!p.targetTable&&!p.chooseTable&&!p.illustrated&&!p.q&&!p.focusDish&&!p.searchOpen)
  }
  function introduction(p){
    const g=get(p.store), upcoming=nextSavedPlan(g.id)
    const limits=guides.restriction(g,[s.profile.avoid,p.criteria?.restriction,p.intent?.restriction].filter(Boolean).join(' '))
    const confirmed=upcoming?line(t('查看用餐计划','View plan'),jump('L03',{plan:upcoming.id}),'calendar',upcoming.date.replace('T',' ')):''
    return '<button type="button" class="salon-grabber" aria-label="'+t('收起餐厅','Close restaurant')+'" onclick="back()"><i></i></button>'+
      (limits||hasLimits(null)||p.criteria?.restriction?'<p class="caution" role="status">'+
        esc(limits||t('请向餐厅核对忌口和交叉接触。','Check ingredients and cross-contact with the restaurant.'))+'</p>':'')+
      (p.intent?.count||p.criteria?.dateUnconfirmed||p.criteria?.day?tastingGuide.brief(p):'')+
      menuView(g,p)+
      (p.intent&&!p.consultation&&p.intent.room?'<p class="salon-match">'+esc(concierge.describe(g,p.intent))+'</p>':'')+
      confirmed
  }
  // Keep the actual terms in guides. The advisor can still use the longer
  // introduction without repeating the recommended dishes below the menu.
  function bookingNotes(g){
    const rows=[]
    if(g.chef)rows.push([t('主厨','Chef'),g.chef])
    if(g.key==='candle')rows.push([t('品鉴','Tasting'),t('订位时可询问 Ah-ma-kase','Ask about Ah-ma-kase when booking.')])
    if(g.key==='gallery')rows.push([t('素食','Vegetarian'),t('午晚餐均有素食菜单。同桌选不同套餐需先确认。','Available at lunch and dinner. Check if guests can choose different menus.')])
    if(g.key==='dempsey')rows.push([t('包间','Private room'),text(g.tag)])
    const labels={
      gallery:[t('订金','Deposit'),t('忌口','Dietary needs'),t('到店','Guests'),t('开瓶费','Corkage')],
      dempsey:[t('菜单','Menu'),t('预订','Booking')],
      amis:[t('预订','Booking'),t('取消','Cancellation'),t('忌口','Dietary needs'),t('年龄','Age'),t('开瓶费','Corkage')],
      pavilion:[t('包间','Private rooms'),t('菜单','Menu')],
      esplanade:[t('用时','Duration'),t('忌口','Dietary needs')],
      candle:[t('包间','Private events')]
    }
    g.rules.forEach((pair,i)=>rows.push([labels[g.key]?.[i]||t('须知','Note'),text(pair)]))
    if(g.dress)rows.push([t('着装','Dress'),text(g.dress)])
    return '<details class="salon-facts"><summary onclick="salon.revealNotes(this.parentElement)">'+t('订位须知','Before booking')+icon('next')+'</summary>'+
      '<dl>'+rows.map(([label,value])=>'<dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl>'+
      (g.rooms?guides.signed(g.rooms,t('包间资料','Private dining'),true):'')+'</details>'
  }
  // Only an explicit opening may scroll. A restored disclosure, a second
  // tap or a scroll during the height animation must leave the reader alone.
  function revealNotes(group){
    if(group.open)return
    const y=scrollY
    requestAnimationFrame(async()=>{
      await Promise.allSettled(group.getAnimations().map(a=>a.finished))
      if(!group.isConnected||!group.open||Math.abs(y-scrollY)>2||experience.topDialog())return
      const dock=document.querySelector('#app>.salon-dock')
      if(!dock)return
      const box=group.getBoundingClientRect()
      const top=document.querySelector('#app>.topbar').getBoundingClientRect().bottom
      const distance=Math.min(box.top-top-4,box.bottom-dock.getBoundingClientRect().top+8)
      if(distance>1)scrollBy({top:Math.ceil(distance),behavior:motion.reduce.matches?'instant':'smooth'})
    })
  }
  function visit(g,v){
    const address='<span class="grow"><b>'+esc(text(g.area))+'</b><small>'+esc(v.address)+'</small></span>'
    const directions='<span class="salon-directions">'+icon('directions')+t('导航','Directions')+'</span>'
    return '<section class="salon-visit">'+
      btn(address+directions,'venueMapLinks('+arg(g.id)+')','salon-address')+
      bookingNotes(g)+
      '<div class="salon-references">'+
        (g.menu!==g.site&&g.key!=='dempsey'?guides.signed(g.menu,t('原版菜单','Original menu'),true):'')+
        guides.signed(g.site,t('餐厅官网','Website'),true)+
        guides.signed(453,t('米其林指南','MICHELIN Guide'),true)+'</div></section>'
  }
  function restaurant(p){
    const g=get(p.store),v=store(p.store)
    const featured=p.featured&&(guides.menus(g).length?tastingGuide.selection(g,p)[0]:
      menuFor(g.id).find(d=>d.token===p.featured[0]&&!d.soldOut))
    const dock=mn.featureDock(v)
    return title(esc(g.name),ib('more',t('更多','More'),'salon.more()'))+
      '<article class="salon-feature" data-cover><div class="salon-lead">'+
        '<div class="salon-art">'+image(g,true,specialty(g,featured).src)+'</div>'+
        '<div class="salon-intro">'+lettering(g)+'<p>'+esc(text(g.area)+' · '+text(g.style))+'</p></div></div>'+
      '<div class="salon-body">'+introduction(p)+visit(g,v)+'</div></article>'+
      '<footer class="sticky salon-dock">'+
        (dock?'<div class="m-view salon-cart">'+dock+'</div>':'')+venueActions(g)+'</footer>'
  }
  function more(){
    const g=get(current().p.store)
    if(!g)return
    choose(g.name,[
      [t('菜单搜索与分类','Search & categories'),()=>go('D01',{...current().p,tab:'menu',premiere:false})],
      [t('餐厅资料与路线','Details and directions'),()=>go('D01',{store:g.id,tab:'details'})],
      [t('我的记录','My visits'),()=>go('D01',{store:g.id,tab:'history'})],
      [t('加入自建清单','Add to list'),()=>saveToList('store',g.id)],
      [t('拍菜单','Scan menu'),()=>go('X03',{store:g.id})]
    ])
  }
  return {home,upcoming,picks,specialty,savePlace,introduction,collection,restaurant,revealNotes,plan,more,isFeature,card,group,planLink}
})()
