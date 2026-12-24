// The restaurant, a tasting menu, the advisor and the visit draft share
// one party and service. Reading a menu never opens or changes a live table.
const tastingGuide=(()=>{
  const {get,label,cost,text,period,isVeg,descriptor}=guides
  const serviceLabel=key=>key==='lunch'?t('午餐','Lunch'):t('晚餐','Dinner')
  const iconFor=key=>'<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+
    (key==='dinner'?'<path d="M20.9 13a9 9 0 0 1-10-10A9 9 0 1 0 20.9 13Z"/>':
      '<circle cx="12" cy="12" r="4.6"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6m12.8 12.8L20 20M20 4l-1.6 1.6M5.6 18.4L4 20"/>')+'</svg>'
  function intent(p,menu){
    const hour=new Date(Date.now()+8*3600000).getUTCHours()
    const base=advisor.clean({count:p.criteria?.explicitCount?p.criteria.count:s.filter.guests||defaultGuests,
      children:p.criteria?.children||0,amount:p.criteria?.amount||0,per:p.criteria?.per,amountCurrency:p.criteria?.amountCurrency,
      dateIssue:p.criteria?.dateUnconfirmed?p.criteria.when:'',
      clock:journalInput.clockOf(p.criteria?.when||''),
      stamp:p.criteria?.day?p.criteria.day+'T'+(journalInput.clockOf(p.criteria.when||'')||(p.salonService==='lunch'||/早|午|lunch/i.test(p.criteria.when)?'12:00':'19:00')):'',
      suggested:!!p.criteria?.day&&!journalInput.clockOf(p.criteria.when||''),
      service:p.salonService||(hour>=5&&hour<16?'lunch':'dinner'),restriction:p.criteria?.restriction,room:p.topic==='private',occasion:p.topic==='occasion',...p.intent})
    const d=dish(menu)
    const i=period(d||{})?advisor.change(base,{service:period(d)}):base
    if(d?.store===p.store){
      // A vegetarian item in an already split order is one part of the
      // table. The calendar shortcut and detail view must quote the same mix.
      if(isVeg(d)&&i.vegCount>0&&i.vegCount<seating.adults(i)){
        const split=advisor.meal(get(p.store),i)
        if(split?.mixed)return {...i,menu:split.menu}
      }
      i.menu=d.id
      if(isVeg(d)&&!i.vegCount)Object.assign(i,{vegCount:seating.adults(i),veg:true,allVegetarian:true})
    }
    return i
  }
  function select(key){
    const p=current().p
    if(!get(p.store)||!['lunch','dinner'].includes(key))return
    const base=intent(p)
    if(base.service===key)return
    const before=document.querySelector('.salon-chapters')?.getBoundingClientRect().top
    p.salonService=key
    if(p.intent||p.criteria?.day){
      p.intent=advisor.change(base,{service:key})
      const revised=advisor.meal(get(p.store),p.intent)
      if(revised&&base.menu)p.intent.menu=revised.menu
    }
    render()
    const section=document.querySelector('.salon-chapters')
    if(!section)return
    if(before!==undefined&&Math.abs(section.getBoundingClientRect().top-before)>1)
      scrollBy({top:section.getBoundingClientRect().top-before,behavior:'instant'})
    const part=document.querySelector('.salon-course-list')
    reservation.play(part,[{opacity:.34,translate:(key==='dinner'?10:-10)+'px 0'},{opacity:1,translate:'0 0'}],285)
    reservation.tick()
  }
  function selection(g,p,i=intent(p)){
    const available=advisor.serviceMenus(g,i)
    if(p.featured){
      const veg=guides.menus(g).some(d=>isVeg(d)&&p.featured.includes(d.token))
      const match=d=>p.featured.includes(d.token)||veg&&isVeg(d)
      available.sort((a,b)=>Number(match(b))-Number(match(a)))
    }
    return available
  }
  function chapters(g,p){
    const i=intent(p),all=guides.menus(g)
    const periods=['lunch','dinner']
    const available=selection(g,p,i)
    const switches=periods.some(part=>all.some(d=>period(d)===part))&&
      periods.every(part=>all.some(d=>!period(d)||period(d)===part))
    const switcher=switches?'<div class="salon-chapters" role="group" data-service="'+i.service+
      '" aria-label="'+t('用餐时段','Meal service')+'">'+periods.map(part=>
        '<button type="button" aria-pressed="'+(i.service===part)+'" onclick="'+
        esc('tastingGuide.select('+arg(part)+')')+'">'+iconFor(part)+serviceLabel(part)+'</button>').join('')+'</div>':''
    if(i.service==='unlisted'&&all.length)return '<header><h3>'+t('品鉴套餐','Tasting menus')+'</h3>'+
      btn(t('调整时间','Edit time'),'tastingGuide.edit()','chip')+'</header>'+
      '<p class="caution" role="status">'+esc(reservation.supply())+'</p>'
    const list=available.map(d=>{
      const quick=t('按这份安排 ','Plan with ')+label(d)
      const info=courses.caption(d)
      return '<div class="salon-course" data-motion-key="course-'+esc(d.id)+'">'+
        btn('<img alt="" src="'+courses.cover(d)+'">'+
        '<span class="grow"><b>'+esc(label(d))+'</b><small>'+esc(info)+'</small>'+dishEnergy.compact(d)+
          '<span class="course-foot"><span class="salon-price">'+esc(cost(d))+t(' / 位',' / guest')+'</span>'+
          '<span class="course-open">'+t('套餐详情','Details')+icon('next')+'</span></span></span>',
          'tastingGuide.open('+arg(d.id)+')','salon-menu-item')+
        (p.intent?ib('calendar',quick,'salon.plan('+arg(d.id)+')','salon-fast glass-touch'):
          '<div class="m-view course-pick">'+mn.featurePick(d)+'</div>')+'</div>'
    }).join('')
    const heading=t('品鉴套餐','Tasting menus')
    return '<header><h3>'+heading+'</h3>'+(switcher||'<span>'+t('AI 示意图','AI illustrations')+'</span>')+'</header>'+
      (!p.intent&&!table(menuTableId(g.id)||s.active)?.items.some(row=>seating.kind(row)?.g.id===g.id)?
        '<small class="course-party">'+esc(t('＋ 按 '+(i.count-i.children)+' 位成人选餐，税费另计','＋ Selects menus for '+(i.count-i.children)+' adults before fees'))+'</small>':'')+
      '<div class="salon-course-list">'+list+'</div>'+
      (switcher?'<small>'+t('AI 示意图','AI illustrations')+'</small>':'')
  }
  function open(id){
    const p=current().p,g=get(p.store)
    if(!g||!guides.menus(g).some(d=>d.id===id))return
    const order=intent(p)
    const split=advisor.meal(g,order)
    const context=split?.mixed&&split.rows.some(({d})=>d.id===id)?{...order,menu:split.menu}:intent(p,id)
    go('D03',{store:g.id,dish:id,intent:context,consultation:true,showQuote:!!p.intent})
  }
  function edit(){
    const p=current().p,g=get(p.store)
    if(!g||!['D01','D03'].includes(current().id))return
    const row=advisor.seed(g,intent(p))
    advisorView.editor(row,i=>{
      if(current().p!==p)return
      const q=advisor.meal(g,i)
      p.intent={...i,menu:q?.menu}
      if(current().id==='D03'&&q&&!q.rows.some(({d})=>d.id===p.dish))p.dish=q.menu
      render()
    },null)
  }
  function brief(p){
    const i=intent(p)
    return btn(icon('calendar')+'<span>'+advisorView.liveSummary(i)+'</span>'+icon('edit'),'tastingGuide.edit()','tasting-brief glass-touch')
  }
  function details(g,d){
    return courses.content(d)+
      (g.key==='gallery'?'<small class="tasting-disclosure">'+t('乳制品过敏或不耐受无法安排。','Dairy allergies and intolerance cannot be accommodated.')+'</small>':'')+
      (g.key==='esplanade'?'<small class="tasting-disclosure">'+t('含海鲜，不提供素食。','Includes seafood. No vegetarian option.')+'</small>':'')
  }
  function booklet(p,d){
    const g=get(d.store),i=intent(p),data=advisor.seed(g,i)
    const {quote:q,invalid}=data
    const caution=invalid||advisor.alert(g,i)
    const options=advisor.serviceMenus(g,i)
    const amount=courses.count(d)
    const facts=[serviceLabel(i.service),isVeg(d)?t('素食','Vegetarian'):'',
      amount?'<span data-figure-mode="blur">'+esc(amount)+'</span>':!isVeg(d)?esc(descriptor(d)):'',
      g.key==='amis'?t('全桌同选','One for the table'):''].filter(Boolean).join(' · ')
    const quote=q?'<details class="tasting-bill"'+(p.showQuote!==false||q.mixed||i.amount?' open':'')+'>'+
      '<summary>'+t('整桌费用','Table estimate')+'<span class="quote-preview">'+
      esc(q.children?t('成人小计','Adults only'):partyText(i.count))+' · '+esc(cost({price:q.amount}))+'</span>'+icon('next')+'</summary>'+
      brief(p)+advisorView.breakdown(q)+
      '<div class="estimate-total"><span>'+(q.children?t('成人小计','Adults only'):t('菜单小计','Subtotal'))+'</span><strong data-value data-figure-key="tasting-total">'+esc(cost({price:q.amount}))+
      '</strong></div>'+(i.amount?'<div class="tasting-caution">'+advisorView.amountText(advisor.budget(i,q.amount))+'</div>':'')+'</details>':brief(p)
    return title(t('套餐详情','Menu details'),ib(s.favDishes.includes(d.id)?'check':'heart',
        s.favDishes.includes(d.id)?t('取消收藏','Unsave'):t('收藏菜单','Save menu'),
        'favorite("dish",'+arg(d.id)+')'))+
      '<article class="tasting-book" data-cover><div class="tasting-still"><img alt="" src="'+(isVeg(d)?courses.cover(d):g.image)+'">'+
        '<div><em>'+esc(g.name)+'</em>'+
        '<h1 data-motion-key="menu-title-'+esc(d.id)+'">'+esc(label(d))+'</h1></div></div>'+
      '<section class="tasting-page"><div class="menu-byline"><span>'+facts+'</span><b data-figure-mode="blur">'+esc(cost(d))+t(' / 位',' / guest')+'</b></div>'+
      (caution?'<div class="tasting-caution" role="status">'+esc(caution)+'</div>':'')+
      quote+dishEnergy.details(d)+details(g,d)+
      '<small class="tasting-fees">'+t('未含服务费、消费税和酒水。','Excludes service, GST and drinks.')+'</small>'+
      (options.length>1?'<h3>'+t('其他套餐','Other menus')+'</h3>'+
        options.filter(x=>x.id!==d.id).map(x=>btn('<img alt="" loading="lazy" src="'+courses.cover(x)+'"><span>'+
          esc(label(x))+'</span><b>'+esc(cost(x))+'</b>'+icon('next'),
          'tastingGuide.turn('+arg(x.id)+')','tasting-turn')).join(''):'')+
      '<details class="salon-facts"><summary>'+t('订位须知','Before booking')+icon('next')+'</summary>'+
        g.rules.map(pair=>'<p>'+esc(text(pair))+'</p>').join('')+'</details>'+
        guides.signed(courses.get(d)?.source||g.menu,t('餐厅官网菜单','Official menu'))+
        (g.key==='gallery'?guides.signed(456,t('餐厅代表菜','Restaurant signatures')):'')+'</section></article>'+
        '<div class="sticky tasting-dock">'+
          btn(icon('comment')+t('问顾问','Ask'),'consultVenue()','tasting-ask glass-touch')+
          (invalid?btn(t('调整条件','Edit request'),'tastingGuide.edit()','primary glass-touch'):
            btn(t('按这份安排','Plan this visit'),'salon.plan('+arg(i.menu||d.id)+')','primary glass-touch'))+'</div>'
  }
  function turn(id){
    const p=current().p,menu=dish(id)
    if(!menu||current().id!=='D03'||!p.consultation||menu.store!==p.store)return
    const g=get(p.store)
    const list=advisor.serviceMenus(g,intent(p))
    if(!list.some(x=>x.id===id))return
    const next=list.indexOf(menu)>list.indexOf(dish(p.dish))
    const combined=advisor.meal(g,p.intent)
    if(!combined?.mixed||!combined.rows.some(({d})=>d.id===id)){
      const wasVeg=isVeg(dish(p.dish))&&p.intent.vegCount===seating.adults(p.intent)
      p.intent=intent(p,id)
      if(wasVeg&&!isVeg(menu)&&!p.intent.allVegetarian)Object.assign(p.intent,{vegCount:0,veg:false})
    }
    p.dish=id
    render(0)
    reservation.tick()
    const el=document.querySelector('.tasting-page')
    reservation.play(el,[{opacity:.38,transform:'perspective(650px) rotateY('+(next?6:-6)+'deg) translateX('+(next?18:-18)+'px)'},{opacity:1,transform:'none'}],352)
  }
  return {intent,selection,chapters,open,edit,brief,select,details,booklet,turn}
})()
