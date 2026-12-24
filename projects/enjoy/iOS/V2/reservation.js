// The date and time use Singapore wall time. Drag previews stay local
// until release. Taps, keyboard changes and system pickers share one commit.
const reservation = (() => {
  const pad=n=>String(n).padStart(2,'0')
  const shift=(day,n)=>journalInput.moveTime(day+'T12:00',n*1440).slice(0,10)
  const mod=(x,n)=>(x%n+n)%n
  const bound=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
  const reduced=()=>motion.reduce.matches||document.hidden
  const format=(day,options)=>new Date(day+'T12:00Z').toLocaleDateString(t('zh-CN','en-SG'),{...options,timeZone:'UTC'})
  const now=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,16)
  const valid=date=>/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(date)&&Number.isFinite(Date.parse(date+'Z'))&&new Date(date+'Z').toISOString().slice(0,16)===date
  // Only lunch and dinner have priced menus in the local dining guide.
  // This is a quote boundary, not a claim about a restaurant's opening time.
  const service=clock=>!clock?'':clock<'11:00'?'unlisted':clock<'16:00'?'lunch':'dinner'
  const supply=()=>t('该时段的菜单和价格需向餐厅确认。','Check menu availability and prices for this time with the restaurant.')
  function suggested(service='dinner',clock){
    const stamp=localPlanDay()+'T'+(clock||(service==='lunch'?'12:00':'19:00'))
    return stamp>now()?stamp:journalInput.moveTime(stamp,1440)
  }
  const dateLabel=day=>format(day,{month:'short',day:'numeric',weekday:'short'})
  const dateToken=day=>day===localPlanDay()?t('今天','Today'):day===shift(localPlanDay(),1)?t('明天','Tmrw'):
    format(day,{weekday:'short'})
  function dates(date,pending){
    const day=date.slice(0,10)
    const start=day>=localPlanDay() && day<=shift(localPlanDay(),6)?localPlanDay():shift(day,-3)
    return Array.from({length:7},(_,i)=>{
      const key=shift(start,i)
      const text=dateLabel(key)
      return '<button type="button" class="calendar-leaf" data-date="'+key+'" aria-label="'+esc(text)+
        '" aria-pressed="'+(!pending&&key===day)+'"><small>'+esc(dateToken(key))+'</small><b>'+key.slice(-2)+'</b></button>'
    }).join('')
  }
  function timePart(part,value){
    const hour=part==='hour'
    return '<span class="time-part" role="spinbutton" tabindex="0" data-wheel="'+part+
      '" aria-label="'+(hour?t('小时','Hour'):t('分钟','Minute'))+'" aria-valuemin="0" aria-valuemax="'+
      (hour?23:59)+'" aria-valuenow="'+value+'" aria-valuetext="'+pad(value)+'">'+pad(value)+'</span>'
  }
  function stepButton(up,off,vegetarian=false){
    const label=vegetarian?(up?t('增加素食人数','More vegetarians'):t('减少素食人数','Fewer vegetarians')):
      (up?t('增加人数','One more guest'):t('减少人数','One fewer guest'))
    return '<button type="button" aria-label="'+label+'" class="'+(up?'more':'fewer')+'"'+
      (vegetarian?' data-cmd="veg'+(up?'+':'-')+'"':'')+(off?' disabled':'')+'>'+icon(up?'plus':'minus')+'</button>'
  }
  function guestField(n,scope,minimum,caption){
    const id=scope==='plan'?'plan-count':scope==='resize'?'dn-newCount':'advice-count'
    return '<div class="guest-stepper" data-wheel="guests">'+stepButton(false,n<=minimum)+
      '<input class="place-count" id="'+id+'" aria-label="'+esc(caption)+'" type="number" required min="'+minimum+
      '" max="1000" inputmode="numeric" value="'+n+'">'+stepButton(true,n>=1000)+'</div>'
  }
  function party(n,min){
    const caption=t('用餐人数','Guests')
    return '<section class="reservation resize-party" data-owner="resize" data-stamp="'+suggested()+'" data-guests="'+n+'">'+
      '<div><b>'+caption+'</b><small>'+esc(t('至少 '+min+' 位','Minimum '+min))+'</small></div>'+
      guestField(n,'resize',min,caption)+'</section>'
  }
  function family(children,n) {
    const step=(action,value,label)=>'<button type="button" data-child-step="'+value+'" aria-label="'+label+'" '+
      (value<0?children<=0?'disabled':'':children>=n-1?'disabled':'')+'>'+icon(action)+'</button>'
    return '<div class="visit-field family-guests"><span>'+t('其中儿童','Children')+'</span><div class="guest-stepper">'+
      step('minus',-1,t('减少儿童人数','Fewer children'))+'<b data-value>'+children+'</b>'+
      step('plus',1,t('增加儿童人数','More children'))+'</div></div>'
  }
  function face({date,count,store,children,reception,dateIssue},scope='plan',suggest=false,vegetarian){
    const pending=dateIssue||reception?.dateIssue
    const stamp=valid(date)?date:suggested()
    const day=stamp.slice(0,10),time=stamp.slice(11,16),[hh,mm]=time.split(':').map(Number)
    const n=bound(Math.trunc(Number(count))||2,1,1000)
    const plan=scope==='plan'
    const caption=plan&&!guides.get(store)?t('人数','Party size'):t('用餐人数','Guests')
    const month=format(day,{year:'numeric',month:t('long','short')})
    return '<section class="reservation" data-owner="'+scope+'" data-stamp="'+stamp+'" data-guests="'+n+
      '" data-motion-key="reservation-'+scope+'"'+(pending?' data-pending-day':'')+'>'+
      (pending?'<p class="caution" role="alert">'+esc(t('“'+pending+'”日期待确认，请重新选择。','Choose a valid date for “'+pending+'”.'))+'</p>':'')+
      '<header><label class="date-picker">'+icon('calendar')+'<b>'+esc(month)+'</b>'+icon('next')+
        '<input type="date" aria-label="'+t('选择日期','Choose date')+'" value="'+(pending?'':day)+'"></label>'+
        '<span>'+(suggest||!valid(date)?t('建议时间 · ','Suggested · '):'')+t('新加坡','Singapore')+'</span></header>'+
      '<div class="calendar-band"><div class="calendar-days" role="group" aria-label="'+t('日期','Date')+'">'+dates(stamp,pending)+'</div></div>'+
      '<div class="timepiece"><div class="visit-field clock-face"><span>'+t('入席时间','Arrival')+'</span>'+
        '<div class="visit-clock">'+timePart('hour',hh)+'<span aria-hidden="true">:</span>'+timePart('minute',mm)+
        '<label>'+icon('next')+'<input type="time" step="60" aria-label="'+t('精确时间','Exact time')+'" value="'+time+'"></label></div></div>'+
      '<div class="visit-field"><span>'+caption+'</span>'+guestField(n,scope,1,caption)+'</div>'+
      (vegetarian==null?'':'<div class="visit-field host-veg"><span>'+t('素食人数','Vegetarian guests')+'</span>'+
        '<div class="guest-stepper">'+stepButton(false,vegetarian<=0,true)+'<b data-value>'+vegetarian+'</b>'+
        stepButton(true,vegetarian>=n-(children||0),true)+'</div></div>')+
      (children>0||scope==='plan'&&current().p.editChildren?family(children||0,n):'')+'</div>'+
      (plan?'<label class="exact-stamp visually-hidden">'+t('用餐时间 · 新加坡时间','Meal time · Singapore time')+
        '<input id="plan-time" type="datetime-local" tabindex="-1" value="'+esc(date||'')+'"></label>':'')+
      '<span class="visually-hidden reservation-status" role="status">'+esc([dateLabel(day),time,partyText(n)].join(' '))+'</span></section>'
  }
  let lastTick=0
  function tick(){
    if(reduced()||!window.enjoyDetents||performance.now()-lastTick<62)return
    lastTick=performance.now()
    window.webkit?.messageHandlers?.enjoyMedia?.postMessage({action:'detent'})?.catch(()=>{})
  }
  function play(el,frames,duration=310,curve='cubic-bezier(.2,.78,.18,1)'){
    if(!el?.isConnected||reduced())return
    return el.animate(frames,{duration,easing:curve})
  }
  function flip(root,key,prev){
    const el=root.querySelector('[data-date="'+key+'"]')
    if(!el||reduced())return
    const sign=key>prev?-1:1
    play(el,[{transform:'perspective(240px) rotateX('+sign*64+'deg) scale(.91)',filter:'brightness(.73)'},
      {transform:'perspective(240px) rotateX('+sign*-5+'deg) scale(1.02)',offset:.62},
      {transform:'perspective(240px) rotateX(0) scale(1)',filter:'brightness(1)'}],388)
    glint(el)
    // Short, quiet glints disperse from the edge of the moving leaf.
    for(let i=0;i<7;i++){
      const fleck=document.createElement('i')
      fleck.className='calendar-glint'
      fleck.setAttribute('aria-hidden','true')
      const x=(i%2?1:-1)*(14+(i*7)%15),y=(i%3===0?1:-1)*(12+(i*11)%26)
      el.append(fleck)
      const a=play(fleck,[{opacity:0,transform:'translate(0,0) scale(.3)'},
        {opacity:.95,transform:'translate('+x*.74+'px,'+y*.65+'px) scale(1)',offset:.35},
        {opacity:0,transform:'translate('+x*1.38+'px,'+y*1.6+'px) scale(.33)'}],330+i*21,'ease-out')
      const remove=()=>fleck.remove()
      if(a)a.finished.then(remove,remove)
      else remove()
    }
  }
  function glint(el){
    if(!el||reduced())return
    const band=document.createElement('i')
    band.className='glass-flash'
    band.setAttribute('aria-hidden','true')
    el.append(band)
    const anim=play(band,[{backgroundPosition:'135% center',opacity:0},{opacity:1,offset:.34},
      {backgroundPosition:'-35% center',opacity:0}],478,'ease-out')
    const remove=()=>band.remove()
    if(anim)anim.finished.then(remove,remove)
    else remove()
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-child-step]')
    if(!b||b.disabled)return
    const root=b.closest('.reservation')
    if(root?.dataset.owner!=='plan'||current().id!=='L03')return
    const p=current().p,a=p.draft
    p.editChildren=true
    a.children=Math.max(0,(a.children||0)+Number(b.dataset.childStep))
    if(a.reception?.allVegetarian)a.reception.vegetarian=seating.adults(a)
    hosting.reconcile(a)
    render()
    tick()
  })
  function emit(root,date,count,change){
    if(!root?.isConnected||!valid(date)||!Number.isInteger(count)||count<1||count>1000)return
    const prior=root.dataset.stamp
    if(prior===date&&+root.dataset.guests===count&&!(change==='day'&&root.hasAttribute('data-pending-day')))return
    root.dataset.stamp=date
    root.dataset.guests=String(count)
    if(root.dataset.owner==='resize'){
      const field=root.querySelector('.place-count')
      field.value=String(count)
      field.dispatchEvent(new Event('input',{bubbles:true}))
    }else if(root.dataset.owner==='plan'){
      const p=current().p,a=p.draft
      if(current().id!=='L03'||!a)return
      if(change==='guests')p.partyEdited=true
      hosting.schedule(a,date,count,change)
      render()
    }else root.dispatchEvent(new CustomEvent('reservationchange',{bubbles:true,detail:{date,count,change}}))
    if(!root.isConnected)return
    if(date.slice(0,10)!==prior.slice(0,10))flip(root,date.slice(0,10),prior.slice(0,10))
    if(change==='guests'){
      const el=root.querySelector('.place-count')
      el.value=String(count)
    }
  }
  const wheelRoot=el=>el?.closest('.reservation')
  let live,swallow,glide=0
  function paintTime(field,offset){
    const step=field.dataset.wheel==='minute'?5:1
    const value=mod(+field.getAttribute('aria-valuenow')+Math.round(offset)*step,step===5?60:24)
    figures.write(field,pad(value),'slide')
  }
  function preview(g,step){
    // Updating a visible estimate never mutates the draft or a linked table.
    if(g.mode==='minute'){
      const m=+g.wheel.getAttribute('aria-valuenow')
      paintTime(g.root.querySelector('[data-wheel=hour]'),Math.floor((m+step*5)/60))
    }
    if(g.mode!=='guests'||!g.root.isConnected)return
    const count=g.n+step
    if(g.root.dataset.owner==='advisor'){
      g.root.dispatchEvent(new CustomEvent('reservationpreview',{bubbles:true,detail:{count}}))
      return
    }
    if(current().id!=='L03')return
    const el=document.querySelector('.host-subtotal b')
    if(!el)return
    const q=hosting.quote({...current().p.draft,count})
    figures.write(el,q?.rows?guides.cost({price:q.amount}):t('请核对','Review'))
  }
  function paint(g,offset){
    const turn=g.mode==='guests'
    const pos=turn?bound(offset,+g.field.min-g.n,1000-g.n):offset
    g.pos=pos
    const step=Math.round(pos)
    if(step!==g.last){g.last=step;tick();preview(g,step)}
    if(turn){
      figures.write(g.field,String(g.n+step))
    }else paintTime(g.wheel,pos)
  }
  function finish(g,commit){
    if(live!==g)return
    cancelAnimationFrame(glide)
    clearTimeout(g.timer)
    live=null
    g.wheel.classList.remove('turning')
    // A plain tap has no preview to undo. During a keyboard or wheel
    // transition, restore the last committed digits on interruption.
    if(!g.root.isConnected||(!commit&&!g.pos))return
    const step=commit?Math.round(g.end??g.pos):0
    paint(g,step)
    if(!step)return
    let date=g.root.dataset.stamp,n=g.n
    if(g.mode==='hour'||g.mode==='minute')date=journalInput.moveTime(date,step*(g.mode==='hour'?60:5))
    if(g.mode==='guests')n=bound(n+step,+g.field.min,1000)
    emit(g.root,date,n,g.mode)
  }
  function settle(g,target){
    const start=performance.now(),from=g.pos
    const end=g.end=g.mode==='guests'?bound(Math.round(target),+g.field.min-g.n,1000-g.n):Math.round(target)
    if(reduced()||Math.abs(end-from)<.01)return finish(g,true)
    const duration=bound(140+68*Math.abs(end-from),150,328)
    const frame=now=>{
      if(live!==g||!g.root.isConnected)return finish(g,false)
      const t=bound((now-start)/duration,0,1)
      paint(g,end+(from-end)*(1-t)**3)
      if(t<1)glide=requestAnimationFrame(frame)
      else finish(g,true)
    }
    glide=requestAnimationFrame(frame)
  }
  function begin(wheel){
    if(live)finish(live,true)
    const root=wheelRoot(wheel)
    if(!root?.isConnected)return
    return live={wheel,root,n:+root.dataset.guests,mode:wheel.dataset.wheel,
      field:root.querySelector('.place-count'),pos:0,last:0}
  }
  function discrete(el,step){
    const g=begin(el)
    if(!g)return
    tick()
    if(g.mode==='guests'){
      g.end=step
      return finish(g,true)
    }
    settle(g,step)
  }
  document.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    swallow=null
    if(live)finish(live,!live.id)
    const wheel=e.target.closest('.reservation [data-wheel]')
    if(!wheel||e.target.closest('input,button:disabled'))return
    const g=begin(wheel)
    if(!g)return
    Object.assign(g,{id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,
      velocity:0,dragged:false})
    if(g.mode!=='guests')try{wheel.setPointerCapture(e.pointerId)}catch{}
  },true)
  document.addEventListener('pointermove',e=>{
    const g=live
    if(!g||e.pointerId!==g.id)return
    const dy=e.clientY-g.y,dx=e.clientX-g.x
    if(!g.dragged && Math.hypot(dx,dy)<4)return
    if(!g.dragged&&g.mode==='guests'){
      if(Math.abs(dy)>Math.abs(dx))return finish(g,false)
      try{g.wheel.setPointerCapture(g.id)}catch{}
    }
    g.dragged=true
    g.wheel.classList.add('turning')
    if(!g.wheel.isConnected)return finish(g,false)
    const delta=g.mode==='guests'?dx/24:-dy/36
    const dt=Math.max(8,e.timeStamp-g.at)
    g.velocity=.55*g.velocity+.45*delta/dt
    g.y=e.clientY
    g.x=e.clientX
    g.at=e.timeStamp
    paint(g,g.pos+delta)
  },{passive:true})
  document.addEventListener('pointerup',e=>{
    const g=live
    if(!g||g.id!==e.pointerId)return
    delete g.id
    if(!g.dragged)return finish(g,false)
    swallow=g.wheel
    const velocity=e.timeStamp-g.at<75?g.velocity:0
    const coast=g.mode==='guests'?0:bound(velocity*58,-3,3)
    settle(g,g.pos+coast)
  },true)
  document.addEventListener('pointercancel',e=>{if(live?.id===e.pointerId)finish(live,false)})
  document.addEventListener('wheel',e=>{
    const wheel=e.target.closest('.reservation [data-wheel]')
    if(!wheel||e.ctrlKey||!e.deltaY)return
    if(live?.id)return
    e.preventDefault()
    const g=live?.wheel===wheel&&live.scrolling&&live.end==null?live:begin(wheel)
    if(!g)return
    g.scrolling=true
    clearTimeout(g.timer)
    paint(g,g.pos+bound(e.deltaY/(e.deltaMode?3:58),-2,2))
    g.timer=setTimeout(()=>{if(live===g)settle(g,g.pos)},90)
  },{passive:false})
  function openTime(root){
    const input=root.querySelector('input[type=time]')
    input.focus({preventScroll:true})
    try{input.showPicker()}catch{input.click()}
  }
  document.addEventListener('keydown',e=>{
    const wheel=e.target.closest('.reservation .time-part')
    if(!wheel||e.metaKey||e.altKey)return
    if(e.key==='Enter'||e.key===' '){e.preventDefault();return openTime(wheelRoot(wheel))}
    const step={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:3,PageDown:-3}[e.key]
    if(step){e.preventDefault();discrete(wheel,step)}
  })
  document.addEventListener('click',e=>{
    const root=wheelRoot(e.target)
    if(!root)return
    if(swallow?.contains(e.target)&&e.detail){swallow=null;return}
    if(e.target.closest('.visit-clock')&&!e.target.closest('label'))return openTime(root)
    const btn=e.target.closest('button')
    if(!btn)return
    if(btn.dataset.date){
      tick()
      if(btn.dataset.date===root.dataset.stamp.slice(0,10)&&!root.hasAttribute('data-pending-day'))return flip(root,btn.dataset.date,'')
      return emit(root,btn.dataset.date+root.dataset.stamp.slice(10),+root.dataset.guests,'day')
    }
    if(btn.hasAttribute('data-child-step'))return
    if(btn.closest('.host-veg')){
      if(root.dataset.owner==='plan')hosting.set('vegetarian',Number(root.querySelector('.host-veg b').textContent)+(btn.matches('.fewer')?-1:1))
      return
    }
    if(btn.closest('.guest-stepper'))discrete(root.querySelector('[data-wheel="guests"]'),btn.matches('.fewer')?-1:1)
  })
  // A tap on + or Save may arrive before a number field loses focus.
  // Keep valid typed counts in the draft. The resize screen has its own
  // input handler and must not change the original table until Apply.
  document.addEventListener('input',e=>{
    if(!e.target.matches('.reservation .place-count')||!e.target.validity.valid)return
    const root=wheelRoot(e.target)
    if(root.dataset.owner!=='resize')emit(root,root.dataset.stamp,+e.target.value,'guests')
  })
  document.addEventListener('change',e=>{
    const root=wheelRoot(e.target)
    if(!root)return
    const v=e.target.value, prior=root.dataset.stamp,n=+root.dataset.guests
    if(e.target.matches('.place-count')){
      if(root.dataset.owner==='resize')return
      if(!Number.isInteger(+v)||+v<1||+v>1000){
        e.target.value=n
        toast(t('请输入 1 至 1000 的整数。','Enter a whole number from 1 to 1000.'))
        return
      }
      emit(root,prior,+v,'guests')
    }else if(v){
      if(e.target.type==='date')emit(root,v+prior.slice(10),n,'day')
      if(e.target.type==='time')emit(root,prior.slice(0,11)+v.slice(0,5),n,'time')
      if(e.target.type==='datetime-local')emit(root,v.slice(0,16),n,'day')
    }else e.target.value=e.target.defaultValue
  })
  const interrupt=()=>{if(live)finish(live,false)}
  motion.reduce.addEventListener('change',interrupt)
  document.addEventListener('visibilitychange',interrupt)
  window.addEventListener('enjoy-layout',interrupt)
  const commit=()=>{if(live)finish(live,true)}
  return {face,party,suggested,valid,dateLabel,tick,glint,play,interrupt,commit,service,supply}
})()

// Light follows the finger, but a press does not claim a scroll gesture.
// Use the same glass feedback for a host's choices in each layer.
;(()=>{
  const targets=[
    '.glass-touch','.hosting-dock button','.host-plan .host-needs button',
    '.host-plan .host-guest','.salon-detail-actions .salon-save','.host-veg button',
    '.advisor-editor .host-needs button','.advisor-editor .edit-basis','.guest-invite header button',
    '#assistant .ai-examples button','#assistant .ai-log .ai-action','#assistant .ai-send',
    '.salon-course button','.salon-facts summary','.host-extra summary',
    '.tasting-turn','.dining:has(.seat-summary) :is(.d-qty button,.d-bar button,.host-guest)',
    '.resize-count:has(.resize-party)~.d-bar button',
    '.dining[data-page=T02] .party-count button','.dining[data-page=T02] .budget-basis button'
  ].join(',')
  let press
  function release(cancel=false){
    if(!press)return
    const {el,frame}=press
    press=null
    cancelAnimationFrame(frame)
    el.removeAttribute('data-holding')
    for(const key of ['--light-x','--light-y','--tilt-x','--tilt-y'])el.style.removeProperty(key)
    if(!el.isConnected||cancel)return
    if(el.matches('.glass-touch,.salon-save,.host-needs button,.host-guest,.hosting-dock button,.host-veg button,.party-count button,.budget-basis button'))reservation.tick()
    if(el.matches('.host-needs button,.salon-save,.glass-touch,.ai-action,.host-guest,.hosting-dock button,.guest-language,.budget-basis button'))
      requestAnimationFrame(()=>{if(el.isConnected&&el.getBoundingClientRect().width)reservation.glint(el)})
    reservation.play(el,[{scale:'.966'},{scale:'1.014',offset:.59},{scale:'1'}],236)
  }
  function shine(){
    if(!press)return
    const {el,box,x,y}=press
    press.frame=0
    const dx=(x-box.left)/box.width,dy=(y-box.top)/box.height
    if(dx<-.1||dx>1.1||dy<-.4||dy>1.4)return release(true)
    el.style.setProperty('--light-x',(dx*100).toFixed(2)+'%')
    el.style.setProperty('--light-y',(dy*100).toFixed(2)+'%')
    el.style.setProperty('--tilt-x',((.5-dy)*6).toFixed(2)+'deg')
    el.style.setProperty('--tilt-y',((dx-.5)*4).toFixed(2)+'deg')
  }
  document.addEventListener('pointerdown',e=>{
    release(true)
    if(e.button!==0||!e.isPrimary||motion.reduce.matches)return
    const el=e.target.closest(targets)
    if(!el||el.disabled||el.closest('[inert]'))return
    press={id:e.pointerId,el,x:e.clientX,y:e.clientY,box:el.getBoundingClientRect()}
    el.dataset.holding=''
    shine()
  },{passive:true})
  document.addEventListener('pointermove',e=>{
    if(press?.id!==e.pointerId)return
    press.x=e.clientX
    press.y=e.clientY
    if(!press.frame)press.frame=requestAnimationFrame(shine)
  },{passive:true})
  for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
    if(press?.id===e.pointerId)release(type!=='pointerup')
  },true)
  motion.reduce.addEventListener('change',()=>release(true))
  document.addEventListener('visibilitychange',()=>release(true))
  window.addEventListener('blur',()=>release(true))
})()
