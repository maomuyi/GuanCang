// Hosting fields live inside the existing plan and its private draft. No
// guest names, dietary notes or amounts are carried into the guest view.
const hosting=(()=>{
  const menus=id=>guides.get(id)?guides.menus(guides.get(id)):[]
  const selections=a=>a.reception?.venue===a.store?a.reception:{venue:a.store}
  function initial(p){
    const g=guides.get(p.store)
    if(!g)return {}
    const i=p.intent||{}
    const count=i.count||s.filter.guests||defaultGuests
    const reception={venue:g.id,room:!!i.room||p.topic==='private',quiet:!!i.quiet,
      purpose:i.business?'business':i.occasion||p.topic==='occasion'?'occasion':'',
      vegetarian:i.vegCount||0,allVegetarian:!!i.allVegetarian,vegan:!!i.vegan,restriction:i.restriction||'',
      budget:i.amount||0,currency:i.amountCurrency||'SGD',per:!!i.per,
      suggested:i.suggested?i.stamp:'',menu:menus(g.id).find(d=>d.id===p.menuId)?.id||''}
    const service=guides.period(dish(reception.menu)||{})||i.service
    const date=i.stamp||reservation.suggested(service,i.clock)
    if(i.dateIssue)reception.dateIssue=i.dateIssue
    if(reservation.service(date.slice(11,16))==='unlisted')reception.menu=''
    if(!i.stamp)reception.suggested=date
    return {count,date,reception,children:i.children||0}
  }
  // When a host crosses service periods keep the last explicit choice for
  // each period in this visit. Never price a dinner from a lunch menu.
  function schedule(a,date,count,change){
    const h=a.reception
    if(h?.venue===a.store){
      if(change==='day'){
        if(date.slice(0,10)<localPlanDay())h.dateIssue=date.slice(0,10)
        else delete h.dateIssue
      }
      if(h.allVegetarian)h.vegetarian=count-(a.children||0)
    }
    if(date!==a.date&&h?.venue===a.store){
      delete h.suggested
      const to=reservation.service(date.slice(11,16))
      if(to==='unlisted'){
        if(h.menu)h.beforeUnlisted=h.menu
        h.menu=''
      }else if(h.beforeUnlisted){
        h.menu=h.beforeUnlisted
        delete h.beforeUnlisted
      }
      const d=dish(h.menu)
      if(d&&guides.period(d)&&guides.period(d)!==to){
        h.byService={...h.byService,[guides.period(d)]:h.menu}
        const available=menus(a.store).filter(x=>!guides.period(x)||guides.period(x)===to)
        const next=available.find(x=>x.id===h.byService[to])||
          available.find(x=>guides.isVeg(x)===guides.isVeg(d))
        if(next){
          h.menu=next.id
          h.adjustedMenu=next.id
        }
      }
    }
    Object.assign(a,{date,count})
    reconcile(a)
  }
  function reconcile(a){
    const h=selections(a),d=dish(h.menu)
    if(!d||!guides.isVeg(d)||h.vegetarian===seating.adults(a))return
    const regular=menus(a.store).find(x=>!guides.isVeg(x)&&guides.period(x)===guides.period(d))
    h.menu=regular?.id||''
    h.adjustedMenu=h.menu
  }
  function quote(a){
    const host=selections(a)
    if(!host.menu)return
    const list=menus(a.store)
    const d=list.find(x=>x.id===host.menu)
    const fail=message=>({message})
    if(!d || !(d.price>0))return fail(t('菜单已更新，请重新选择。','Menu changed. Choose again.'))
    const children=Number(a.children||0)
    const n=Number(a.count)-children,vegetarian=host.allVegetarian?n:Number(host.vegetarian||0)
    if(children&&(children<0||!Number.isInteger(children)||n<1||vegetarian>n))
      return fail(t('请核对成人和儿童人数，素食套餐按成人计。','Check adult and child counts. Vegetarian menus are priced for adults.'))
    if(!Number.isInteger(n)||n<1||vegetarian>n)return fail(t('请核对总人数与素食人数。','Check the guest and vegetarian counts.'))
    const period=guides.period(d)
    if(a.date&&reservation.service(a.date.slice(11,16))==='unlisted')return fail(reservation.supply())
    if(a.date && period && plannedPeriod(a)!==period)
      return fail(t('菜单与用餐时段不符，请调整时间或菜单。','Choose a time and menu for the same service.'))
    const veg=list.find(x=>guides.period(x)===period&&guides.isVeg(x))
    if(veg===d&&vegetarian!==n)return fail(t('请核对素食人数和套餐份数。','Check the vegetarian guest and menu counts.'))
    const alternate=vegetarian>0&&veg&&veg!==d
    const lines=[{d,qty:n-(alternate?vegetarian:0)}]
    if(alternate)lines.push({d:veg,qty:vegetarian})
    const rows=lines.filter(row=>row.qty)
    const amount=rows.reduce((sum,{d,qty})=>sum+Math.round(d.price*100)*qty,0)/100
    return {rows,amount,mixed:rows.length>1,children}
  }
  function notes(a){
    const g=guides.get(a.store), h=selections(a)
    if(!g)return []
    const profile=[s.profile.avoid,h.restriction,...s.people.filter(x=>a.party?.includes(x.id)).map(x=>x.avoid)]
    const allergy=guides.restriction(g,profile.concat(h.vegan?'vegan':'',h.vegetarian?'素食':'').join(' '))
    const warnings=[]
    if(a.children)warnings.push(t('含 '+a.children+' 名儿童。儿童入席年龄、菜单和费用请先向餐厅确认。','Includes '+a.children+' child guests. Confirm age limits, menus and charges.'))
    if(h.restriction)warnings.push(t('请向餐厅核实','Check with the venue')+' · '+h.restriction)
    if(allergy)warnings.push(allergy)
    else if(h.vegan)warnings.push(t('纯素与素食要求不同，请餐厅确认。','Vegan requirements need separate confirmation.'))
    else if(h.vegetarian && g.key!=='gallery')warnings.push(t('请确认餐厅能否安排素食。','Confirm vegetarian arrangements before booking.'))
    else if(profile.some(Boolean))warnings.push(t('有饮食限制，请提前与餐厅逐项核对。','Review all dietary needs with the restaurant.'))
    if(guides.isVeg(dish(h.menu))&&h.vegetarian!==seating.adults(a))
      warnings.push(t('已选全桌素食菜单。若仅部分客人吃素，请先选常规菜单，再设置素食人数。',
        'The selected menu is vegetarian for everyone. For a mixed table, select a regular menu and set the vegetarian count.'))
    if(h.room){
      if(g.max&&a.count>g.max)warnings.push(guides.roomNote(g,a.count))
      else if(g.key==='pavilion'&&a.count<8)warnings.push(guides.roomNote(g,a.count))
      else warnings.push(t('请确认包间人数、最低消费与订金。','Check room capacity, minimum spend and deposit.'))
    }
    if(g.key==='amis'&&a.count>=6)warnings.push(t('6 位起请联系预订团队，确认时预付全额餐费。','From six guests, contact reservations and prepay the menu on confirmation.'))
    return warnings
  }
  function set(field,value){
    const a=current().p.draft
    if(current().id!=='L03'||!guides.get(a?.store))return
    const h={...selections(a),[field]:value}
    if(field==='vegetarian')h.allVegetarian=false
    if(field==='menu'){
      delete h.adjustedMenu
      const next=dish(value),adults=seating.adults(a)
      if(next&&guides.isVeg(next)&&h.vegetarian<adults){
        h.vegetarian=adults
        h.allVegetarian=true
        const before=quote(a)?.amount,after=quote({...a,reception:h})?.amount
        const diff=before==null||after==null?0:after-before
        const delta=diff? t('，比原来'+(diff<0?'少':'多')+advisor.fmt(Math.abs(diff)),
          ', '+advisor.fmt(Math.abs(diff))+(diff<0?' less':' more')):''
        const sum=after==null?'':' · '+guides.cost({price:after})
        if(!confirm(t('改为 '+adults+' 份素食套餐'+sum+delta+'？','Switch to '+adults+' vegetarian menus'+sum+delta+'?'))){
          document.querySelector('.host-courses select').value=selections(a).menu||''
          return
        }
      }
    }
    a.reception=h
    reconcile(a)
    render()
  }
  function controls(a){
    const h=selections(a)
    const toggle=(label,field,choice)=>{
      const active=choice?h[field]===choice:!!h[field]
      return '<button type="button" aria-pressed="'+active+'" onclick="'+esc('hosting.set('+arg(field)+','+
        arg(choice?(active?'':choice):!active)+')')+'">'+(active?icon('check'):'')+label+'</button>'
    }
    return '<section class="host-options"><div class="host-needs">'+
      toggle(t('商务','Business'),'purpose','business')+toggle(t('庆祝','Celebration'),'purpose','occasion')+
      toggle(t('包间','Private room'),'room')+toggle(t('安静','Quiet'),'quiet')+
      (!a.children&&!current().p.editChildren&&a.count>1?
        btn(icon('plus')+t('儿童','Children'),"current().p.editChildren=true;render()",'family-edit'):'')+
      (h.vegan?toggle(t('纯素','Vegan'),'vegan'):'')+'</div></section>'
  }
  function courses(a){
    if(reservation.service(a.date?.slice(11,16))==='unlisted')
      return '<p class="caution" role="status">'+esc(reservation.supply())+'</p>'
    const g=guides.get(a.store), h=selections(a)
    const choices=menus(a.store).filter(d=>!guides.period(d)||!a.date||guides.period(d)===plannedPeriod(a))
    if(!choices.length&&!h.menu)return ''
    const currentChoice=choices.find(d=>d.id===h.menu)
    const option=d=>[guides.label(d),!a.date&&guides.period(d)?
      (guides.period(d)==='lunch'?t('午餐','Lunch'):t('晚餐','Dinner')):'',guides.cost(d)].filter(Boolean).join(' · ')
    const hint=h.menu?t('请改选时段或菜单','Check meal time'):t('稍后决定','Decide later')
    const total=quote(a)
    const display=total?.rows?.map(({d,qty})=>'<div><span>'+esc(guides.label(d))+' × <span data-figure-mode="slide">'+qty+'</span></span>'+
      '<span>'+guides.cost({...d,price:d.price*qty})+'</span></div>').join('')
    return '<section class="host-courses"><h3>'+t('品鉴菜单','Tasting menu')+'</h3>'+
      '<label><span>'+t('按位','Per guest')+'</span>'+
        '<span aria-hidden="true" class="host-choice"><span>'+advisorView.amountText(currentChoice?option(currentChoice):hint)+'</span>'+icon('next')+'</span>'+
        '<select aria-label="'+t('选择品鉴菜单','Select a menu')+
      '" onchange="hosting.set(\'menu\',this.value)">'+
      '<option value="" '+(!h.menu?'selected':'')+'>'+t('稍后决定','Decide later')+'</option>'+
      (h.menu&&!currentChoice?'<option selected disabled>'+t('请改选时段或菜单','Check meal time')+'</option>':'')+
      choices.map(d=>'<option value="'+esc(d.id)+'" '+(currentChoice===d?'selected':'')+'>'+
        esc(option(d))+'</option>').join('')+'</select></label>'+
      (h.adjustedMenu&&h.adjustedMenu===h.menu?'<small>'+t('已按用餐安排调整菜单，可重新选择。','Menu updated for this visit. You can change it above.')+'</small>':'')+
      (display?'<section class="host-quote">'+display+enjoyRates.hint(total.amount,'SGD')+'</section>'+
        '<small>'+ (g.key==='amis'?t('全桌同选。','One menu per table. '):total.mixed?t('同桌选不同菜单需事先确认。','Confirm mixed menus. '):'')+
        t('未含服务费、消费税和酒水。','Excludes service, GST and drinks.')+'</small>'+
        (h.budget?'<small class="quote-budget">'+advisorView.amountText(advisor.budget(advisor.fromPlan(a),total.amount))+'</small>':''):
        total?.message?'<p role="alert" class="caution">'+esc(total.message)+'</p>':'')+'</section>'
  }
  // A host may read this aloud. Only the requirements explicitly set for
  // this visit appear here. No saved guest profile or private note is read.
  function request(a,h,english){
    const choose=(zh,en)=>english?en:zh
    // A draft from the advisor must not turn a default dinner time into
    // the guest's request. The planner still shows its suggested slot.
    const date=a.date?new Date(a.date.slice(0,10)+'T12:00Z').toLocaleDateString(choose('zh-CN','en-SG'),
      {year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}):''
    const i=a.intent
    const meal=i?.service==='lunch'?choose('午餐','lunch'):choose('晚餐','dinner')
    const when=!date?'':i?.inferredDay?choose('',' at ')+a.date.slice(11,16):
      i&&!i.stamp?choose(meal,' for '+meal):
      i?.suggested?choose(date+meal,' for '+meal+' on '+date):
      choose(date+' ',' on '+date+' at ')+a.date.slice(11,16)
    const occasion=h.purpose==='business'?choose('商务宴请','a business meal'):h.purpose==='occasion'?choose('庆祝','a celebration'):''
    const list=quote(a)
    const menus=list?.rows?.map(({d,qty})=>qty+' × '+d.en).join(choose('、',', '))
    return [
      choose('您好，想问一下'+(when?when+'，':'')+a.count+' 位'+(occasion?'，'+occasion:'')+'，'+(h.room?'有独立包间吗？':'有位置吗？'),
        'Hello, do you have '+(h.room?'a private room':'a table')+' for '+a.count+when+(occasion?' for '+occasion:'')+'?'),
      a.children&&choose('其中有 '+a.children+' 位儿童，请问有年龄限制吗？儿童如何收费？',
        'This includes '+a.children+' child guest(s). Please advise on age limits and child pricing.'),
      h.quiet&&choose('希望安排便于交谈的安静位置。','We would prefer a quiet space for conversation.'),
      h.vegetarian>0&&choose('其中 '+h.vegetarian+' 位吃素，请问能否安排？',
        'Can you accommodate '+h.vegetarian+(h.vegetarian===1?' vegetarian guest?':' vegetarian guests?')),
      h.vegan&&choose('有客人吃纯素，烦请确认。','Can you accommodate a vegan guest?'),
      menus&&choose('想选 '+menus+'，请问可以这样安排吗？','Could we order '+menus+'?'),
      choose('还请告知'+(h.room?'包间最低消费、':'')+'订金和退改条件。谢谢。','Please advise on the '+(h.room?'minimum spend, ':'')+'deposit and cancellation terms. Thank you.')
    ].filter(Boolean).join(choose('',' '))
  }
  function enquiry(a,h,p){
    if(h.dateIssue||quote(a)?.message)return ''
    const english=p.enquiryEnglish??(s.lang==='en')
    const message=request(a,h,english)
    return '<details class="host-extra host-enquiry"><summary>'+t('向餐厅询位','Reservation enquiry')+icon('next')+
      '</summary><div><button class="plain" type="button" onclick="current().p.enquiryEnglish='+!english+';render()">'+
      (english?'中文':'English')+'</button><p lang="'+(english?'en':'zh')+'">'+esc(message)+'</p>'+
      btn(icon('edit')+t('编辑询位信息','Edit enquiry'),'advisorView.letter(current().p.draft)','host-write glass-touch')+
      '</div></details>'
  }
  function validate(a){
    const h=selections(a)
    if(!guides.get(a.store))return true
    if(h.dateIssue){toast(t('请重新选择用餐日期。','Choose a valid date.'));return false}
    if(a.children>=+a.count||+a.children<0){toast(t('请核对儿童人数，至少保留一位成人。','Include at least one adult.'));return false}
    const quoteError=quote(a)?.message
    if(quoteError){toast(quoteError);return false}
    if(h.vegetarian>seating.adults(a)||h.vegetarian<0){
      toast(t('请核对素食人数。','Check vegetarian guest count.'));return false
    }
    return true
  }
  // Apply only to the copy savePlan is about to persist. Cancelling a
  // replacement or failing storage leaves both the plan and the table intact.
  function prepare(a,b){
    if(!guides.get(a.store))return true
    const prior=seating.covers(b),chosen=quote(a)
    if(a.children!=null)b.children=+a.children
    const same=chosen&&prior.length===chosen.rows.length&&chosen.rows.every(({d,qty})=>
      prior.some(i=>i.dish===d.id&&i.qty===qty&&i.price===d.price))
    const wasDifferent=b.count!==+a.count
    if(chosen&&!same){
      if(b.status==='dining'||b.served?.length||b.told?.length||prior.some(i=>i.partyMember)){
        toast(t('这桌已有点单记录，请回到餐桌核对。','Review the existing order at the table first.'))
        return false
      }
      if(prior.length&&!confirm(t('以计划中的品鉴菜单替换这桌原有的按位菜单？其他菜品保留。',
        'Replace the existing tasting menus with this plan? Other dishes stay.')))return false
      b.items=b.items.filter(i=>!seating.kind(i)).concat(chosen.rows.map(({d,qty})=>({...menuItem(d),qty})))
      b.preview=null
      b.riskChecked=false
      if(b.status==='confirmed'){b.status='draft';b.recheck=true}
    }else if(wasDifferent&&prior.length&&!chosen){
      const update=seating.resized(b,+a.count)
      if(update)b.items[update.index].qty=update.qty
    }
    const problem=seating.issue({...b,count:+a.count,date:a.date})
    if(problem){toast(problem);return false}
    return true
  }
  function guest(){
    const p=current().p,a=current().id==='L03'?p.draft:table(p.table)
    if(!a || !guides.get(a.store) || a.guestView || a.owner===false)return
    if(a.reception?.dateIssue)return toast(t('请重新选择用餐日期。','Choose a valid date.'))
    if(!a.date&&current().id==='L03')return toast(t('请先选择用餐时间。','Choose a time first.'))
    if(!Number.isInteger(+a.count)||+a.count<1||a.children>=+a.count)return toast(t('请核对人数。','Check guest count.'))
    go('G01',{store:a.store,date:a.date,count:+a.count})
  }
  const preview=()=>btn(icon('people')+t('给客人看','Guest view'),'hosting.guest()','host-guest')
  function clock(stamp){
    if(!stamp)return ''
    const [hour,minute]=invitation.hands(stamp.slice(11,16))
    if(!Number.isFinite(hour+minute))return ''
    return '<svg class="invitation-clock" viewBox="0 0 64 64" aria-hidden="true">'+
      '<circle cx="32" cy="32" r="30"/><circle cx="32" cy="32" r="28"/>'+
      Array.from({length:60},(_,k)=>'<path d="M32 6v'+(k%5?'1.2':'3.65')+'" transform="rotate('+k*6+' 32 32)"/>').join('')+
      '<path class="watch-hour" d="M32 35V17" style="--target:'+hour+'deg"/>'+
      '<path class="watch-minute" d="M32 36V11" style="--target:'+minute+'deg"/>'+
      '<circle cx="32" cy="32" r="2" fill="currentColor"/></svg>'
  }
  // One guest can read the invitation in their own language without
  // changing the app's language or opening the host's planning screen.
  const languages=new WeakMap()
  function flipLanguage(){
    const p=current().p
    if(current().id!=='G01'||!guides.get(p.store))return
    languages.set(p,(languages.get(p)||s.lang)==='zh'?'en':'zh')
    render()
    reservation.tick()
  }
  // Screen and export use the same public fields. Keep the host draft out of both.
  function guestInfo(p){
    const g=guides.get(p.store),v=store(p.store)
    if(!g||!v)return
    const lang=languages.get(p)||s.lang
    const say=(zh,en)=>lang==='zh'?zh:en
    const date=p.date?new Date(p.date.slice(0,10)+'T12:00:00Z').toLocaleDateString(say('zh-CN','en-SG'),
      {year:'numeric',month:'long',day:'numeric',weekday:'long',timeZone:'UTC'}):''
    return {lang,name:g.name,headline:say('诚邀共席','An invitation to dine'),date,time:p.date?.slice(11,16)||'',
      area:say(...g.area),address:v.address.replace(/#(\w+)-(\d+)/g,'#$1‑$2'),dress:g.dress?say(...g.dress):'',
      note:say('拟定安排 · 以餐厅确认为准','Proposed visit · Subject to confirmation')}
  }
  function sendGuest(button,action){
    if(current().id!=='G01')return
    const info=guestInfo(current().p)
    if(info)return invitation.send(button,action,info)
  }
  pages.G01=p=>{
    const info=guestInfo(p)
    if(!info)return title(t('用餐安排','Dinner'))
    const {lang,name,headline,date,time,area,address,dress,note}=info
    const say=(zh,en)=>lang==='zh'?zh:en
    return '<section class="guest-invite"><div class="guest-art" data-cover><img src="images/salon-invitation.jpg" alt="">'+
      '</div>'+
      '<header><b>ENJOY</b><button type="button" class="guest-language" aria-label="'+say('查看英文请柬','View Chinese invitation')+
        '" onclick="hosting.flipLanguage()">'+say('EN','中文')+'</button>'+ib('close',t('关闭','Close'),'back()')+'</header>'+
      '<div class="guest-letter" lang="'+lang+'" data-motion-key="invitation-'+lang+'"><span>'+headline+'</span>'+
      '<h1>'+esc(name)+'</h1>'+
      (date?'<time datetime="'+esc(p.date)+'+08:00">'+clock(p.date)+'<span>'+esc(date)+'<b>'+esc(time)+'</b></span></time>':'')+
      '<p>'+esc(area)+'</p><p class="guest-address">'+esc(address)+'</p>'+
      (dress?'<p>'+esc(dress)+'</p>':'')+'<small>'+note+'</small></div>'+
      '<div class="guest-actions" lang="'+lang+'">'+
      btn(icon('share')+say('分享请柬','Share'),"hosting.sendGuest(this,'share')",'guest-share glass-touch')+
      btn(icon('download')+say('保存图片','Save image'),"hosting.sendGuest(this,'save')",'guest-save glass-touch')+
      '</div></section>'
  }
  // An enquiry-only restaurant can have a plan before any dishes are
  // chosen. Pull its details from the linked private plan, never a guest.
  function visit(a){
    const g=guides.get(a?.store)
    if(!g||!canManageTable(a)||a.shared||a.pending||a.status!=='draft'||a.items.length)return
    const plan=s.plans.find(x=>x.table===a.id&&x.store===a.store)
    const reception=plan?.reception?.venue===a.store?plan.reception:{venue:a.store}
    return {g,plan,a:{store:a.store,date:a.date,count:a.count,children:a.children,reception}}
  }
  function writeFromTable(){
    const here=current()
    if(here.id!=='T01')return
    const value=visit(table(here.p.table))
    if(value)advisorView.letter(value.a)
  }
  function waiting(table){
    const data=visit(table)
    if(!data)return ''
    const {g,a,plan}=data
    const i=advisor.fromPlan(a)
    const art={src:g.image}
    const tag=[guides.text(g.area),guides.text(g.style),guides.stars(g)].join(' · ')
    const prompt=a.date?advisorView.summary({stamp:a.date,count:a.count,children:a.children}):[partyText(a.count),t('时间待定','Time to be decided')].join(' · ')
    const details=[i.room?t('包间','Private room'):'',i.quiet?t('安静','Quiet'):'',
      i.vegCount?t(i.vegCount+' 位素食',i.vegCount+' vegetarian'):''].filter(Boolean)
    const note=details.join(' · ')||(plan?t('查看用餐计划','View plan'):t('改人数','Change guest count'))
    const when=btn((a.date?clock(a.date):icon('people'))+'<span><b>'+esc(prompt)+'</b>'+
      '<small>'+esc(note)+'</small></span>'+icon('next'),
      plan?jump('L03',{plan:plan.id}):jump('T01',{table:table.id,resize:true}),'waiting-when glass-touch')
    const insight=i.room?advisor.fact(g,i,'room'):guides.text(g.lead)
    const concern=i.room?t('请先确认包间余位、最低消费与订金。','Confirm the room, minimum spend and deposit.'):
      !menus(g.id).length?t('整桌菜单和报价需向餐厅确认。','Check the menu and table price with the venue.'):
      t('尚未选定菜单。','No menu chosen yet.')
    return '<section class="waiting-table">'+
      '<div class="table-heading poster" data-cover>'+cinema.art(art)+
      '<h2>'+esc(g.name)+'</h2><span class="d-tag">'+esc(tag)+'</span></div>'+when+
      '<div class="waiting-actions">'+btn(icon('edit')+t('拟询位信息','Draft enquiry'),'hosting.writeFromTable()','glass-touch')+
        (a.date?preview():'')+'</div>'+
      '<p>'+esc(insight)+'</p><small>'+esc(concern)+'</small>'+
      (table.budget?'<small>'+esc(t('餐桌预算 ','Budget ')+money(table.budget,'SGD',true))+'</small>':'')+
      line(guides.text(g.area),'venueMapLinks('+arg(g.id)+')','directions',store(g.id).address)+
      '</section>'
  }
  function totals(a){
    const q=quote(a)
    if(!q)return ''
    const display=q.message?t('请核对','Review'):guides.cost({price:q.amount})
    return btn('<span>'+(q.children?t('成人小计','Adults only'):t('菜单小计','Subtotal'))+icon('next')+'</span><b data-value data-figure-key="host-total" aria-live="polite">'+esc(display)+'</b>',
      'hosting.showCourses()','host-subtotal')
  }
  function showCourses(){
    const section=document.querySelector('.host-courses')
    if(!section)return
    section.scrollIntoView({block:'center',behavior:motion.reduce.matches?'instant':'smooth'})
    const el=section.querySelector('h3')
    el.tabIndex=-1
    el.focus({preventScroll:true})
    reservation.play(section,[{opacity:.6},{opacity:1}],360)
  }
  function applyToDraft(next=current().p.proposal){
    const page=current(),p=page.p,a=p.draft
    if(page.id!=='L03'||!a||!next?.reception||a.store!==next.reception.venue)return
    const before=structuredClone(a),edited=p.partyEdited,prior=p.proposal
    if(a.count!==next.count)p.partyEdited=true
    Object.assign(a,structuredClone(next))
    delete p.proposal
    const applied=JSON.stringify(a)
    render()
    toast(t('已调整，尚未保存','Updated · Not saved'),()=>{
      if(current()!==page||JSON.stringify(p.draft)!==applied)return
      Object.assign(p,{partyEdited:edited,draft:before,proposal:prior})
      render()
    })
  }
  function continued(p){
    if(!p.resumed)return ''
    const option=p.proposal?.reception?.venue===p.draft.store?p.proposal:null
    return '<div class="host-resumed"><div class="between"><small>'+t('已接着上次的草稿','Draft restored')+'</small>'+
      btn(t('放弃草稿','Discard draft'),'discardPlanDraft()','plain')+'</div>'+
      (option?btn('<span>'+t('用这次的建议','Use new proposal')+
        '<small>'+esc(advisorView.summary(advisor.fromPlan(option))+
          (dish(option.reception.menu)?' · '+guides.label(dish(option.reception.menu)):''))+'</small></span>'+icon('next'),
        'hosting.applyToDraft()','use-proposal glass-touch'):'')+'</div>'
  }
  function view(p,a,extra,updateNote){
    const g=guides.get(a.store),h=selections(a),warnings=notes(a)
    const reminder=h.suggested&&h.suggested===a.date
    return title(t('安排用餐','Plan a visit'),ib('people',t('给客人看','Guest view'),'hosting.guest()'))+
      '<section class="host-cover" data-cover><img src="'+g.image+'" alt="">'+
      '<button type="button" onclick="choosePlanVenue()">'+esc(g.name)+icon('next')+'</button>'+
      '<button type="button" class="host-advisor glass-touch" onclick="consultVenue()">'+icon('comment')+t('问顾问','Ask')+'</button>'+
      '</section>'+
      '<section class="host-plan">'+
      reservation.face(a,'plan',!!reminder,Number(h.vegetarian)||0)+continued(p)+
      (p.plan&&s.plans.some(x=>x.id===p.plan&&x.date!==a.date)?btn(t('恢复原时间','Restore time'),
        'hosting.restore()','plain time-restore'):'')+updateNote+controls(a)+courses(a)+
      (planConflict(a)?'<p class="caution">'+esc(planConflict(a))+'</p>':'')+
      (warnings.length?'<aside class="host-notes">'+warnings.map(n=>'<p>'+esc(n)+'</p>').join('')+'</aside>':'')+
      '<div class="host-preview">'+preview()+'<small>'+t('隐藏金额、姓名及饮食要求','Hides prices, names and requests')+'</small></div>'+
      enquiry(a,h,p)+
      '<details class="host-extra"><summary>'+t('同行人与其他安排','Guests and details')+icon('next')+'</summary>'+
      extra+'</details>'+guides.signed(h.room&&g.rooms?g.rooms:g.site,t('联系餐厅确认','Confirm with the restaurant'))+
      '<p class="host-only">'+t('计划仅保存在本机，不会向餐厅订位。','Local plan only. No booking will be made.')+'</p></section>'+
      (p.plan?btn(t('删除计划','Delete plan'),'removePlan()','plain danger plan-delete'):'')+
      '<div class="sticky plan-actions hosting-dock">'+totals(a)+btn(t('保存并看餐桌','Save & view table'),'savePlan(true)','plain')+
      btn(t('保存计划','Save plan'),'savePlan()','primary')+'</div>'
  }
  function restore(){
    const {plan,draft}=current().p
    const original=s.plans.find(x=>x.id===plan)
    if(!original||!draft)return
    schedule(draft,original.date,draft.count)
    render()
  }
  return {initial,set,request,schedule,reconcile,restore,waiting,writeFromTable,applyToDraft,quote,validate,prepare,guest,preview,view,showCourses,flipLanguage,sendGuest}
})()
