// Navigation history belongs to this live stack, not the user's library.
// A jump unwinds once. It never submits a form or replays intermediate pages.
const journey=(()=>{
  const backSelector=':is(.topbar,#rail-tools) button[onclick="back()"]'
  const labels={
    H01:['首页','Home','home'],F01:['发现','Discover','compass'],S01:['食旅星图','Journal','star'],
    M01:['我的','Me','user'],H04:['搜索餐厅','Search','search'],H03:['餐厅地图','Map','map'],
    X03:['拍菜单','Scan menu','camera'],D02:['菜单来源','Source','document'],
    T01:['这一桌','Table','food'],T04:['费用与营养','Costs and nutrition','wallet'],
    G01:['给客人看','Guest view','people'],X04:['核对菜单','Review menu','document'],F02:['写短评','Write a review','edit'],F03:['帖子详情','Post','comment'],F04:['公开短评','Public reviews','comment'],
    L02:['美食清单','Food list','list'],L03:['用餐计划','Meal plan','calendar'],
    M03:['饮食档案','Food preferences','user'],M04:['设置与隐私','Settings','filter']
  }
  const menuTitle=()=>t('返回到','Back to')
  function canJump(){
    const {id,p}=current()
    return historyV2.length>2 && !p.processing && !p.busy && !p.problem &&
      !p.searchOpen && !p.album && !p.phrase && !['T05','X04','G01'].includes(id)
  }
  function heading(label){
    if(!canJump())return label
    return '<button type="button" class="trail-open m-link" aria-haspopup="dialog" aria-label="'+
      t('查看返回路径','Show back history')+'" onclick="journey.open()"><span>'+label+'</span>'+icon('next')+'</button>'
  }
  function rendered(){
    const entry=current()
    const bar=document.querySelector('#app .topbar')
    const heading=bar?.querySelector('strong[role=heading]')
    entry.screenTitle=heading?.textContent.trim()
    for(const trigger of document.querySelectorAll(backSelector)){
      if(canJump()){
        trigger.setAttribute('aria-keyshortcuts','Shift+F10')
        trigger.setAttribute('title',t('长按选择返回位置','Hold for back history'))
      }else{
        trigger.removeAttribute('aria-keyshortcuts')
        trigger.removeAttribute('title')
      }
    }
  }
  function describe({id,p,screenTitle}){
    const [zh,en,symbol]=labels[id] || []
    let label=screenTitle || (zh && t(zh,en)) || t('返回','Back')
    let image, context=''
    if (id==='D03'){
      const d=dish(p.dish)
      if(d){context=name(d);image=menuPhoto(d)?.src}
    }else if (['D01','D02','T01','T02','T03','T04','T06','C01','C02','H07'].includes(id)){
      const a=table(p.table)
      const plan=id==='H07' && tonight.plans.find(x=>x.id===p.idea)
      const v=store(p.store || plan?.venue || (p.table && a?.store))
      if(v){
        context=name(v)
        image=(id==='T01' && a && cinema.mealArt(a)?.src) || v.img
      }
    }else if(id==='S03'){
      const meal=s.meals.find(m=>m.id===p.meal)
      if(meal){
        context=[meal.place || name(store(meal.store)),meal.date].filter(Boolean).join(' · ')
        image=meal.photo || meal.items.find(i=>i.photo&&!i.skip)?.photo
      }
    }else if(id==='S05'){
      context=p.date || ''
    }else if(id==='L03'){
      const choice=p.draft
      context=[name(store(choice?.store || p.store)),choice?.date?.slice(0,10)].filter(Boolean).join(' · ')
      image=menuPhoto(dish(choice?.wish))?.src
    }else if(id==='M03' && p.person){
      context=p.draft?.name || ''
    }else if(id==='S01'){
      context=p.findVisits?t('搜索用餐记录','Search meals'):p.shelf==='want'?t('想吃','Saved'):p.shelf==='plans'?t('计划','Plans'):''
    }else if(id==='H01' && p.state){
      label=t('餐厅地图','Map')
    }
    if(label===context)context=''
    const subject=id==='D03' && context
    return '<span class="trail-thumbnail">'+(image?pic(image,''):icon(symbol || (id.startsWith('M')?'user':'food')))+'</span>'+
      '<span class="grow"><b>'+esc(subject||label)+'</b>'+(context?'<small>'+esc(subject?label:context)+'</small>':'')+'</span>'
  }
  function open(){
    if(!canJump() || experience.topDialog())return
    const origin=current()
    const entries=historyV2.slice(0,-1).reverse()
    const view=document.createElement('section')
    view.className='back-trail'
    view.innerHTML='<header><h2>'+menuTitle()+'</h2>'+ib('close',t('取消','Cancel'),'picker.close()')+'</header>'+
      entries.map((entry,n)=>'<button class="trail-row" data-previous="'+n+'">'+describe(entry)+icon('back')+'</button>').join('')
    view.onclick=e=>{
      const b=e.target.closest('.trail-row')
      if (!b || !picker.open) return
      const index=historyV2.indexOf(entries[Number(b.dataset.previous)])
      picker.close()
      if(current()===origin && canJump() && index>=0) returnTo(index)
    }
    view.onkeydown=e=>{
      if (!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return
      const rows=Array.from(view.querySelectorAll('.trail-row'))
      const i=rows.indexOf(document.activeElement)
      const next=e.key==='Home'?0:e.key==='End'?rows.length-1:i<0?0:(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length
      rows[next]?.focus()
      e.preventDefault()
    }
    picker.replaceChildren(view)
    picker.setAttribute('aria-label',menuTitle())
    picker.showModal()
    picker.scrollTop=0
    if(document.activeElement===document.body || document.activeElement===picker)
      view.querySelector('.trail-row').focus({preventScroll:true})
    onClose(picker,view,()=>{
      if(picker.contains(view) && !picker.open)picker.removeAttribute('aria-label')
    })
  }
  let hold, lastHold
  function cancelHold(){clearTimeout(hold?.timer); hold=undefined}
  document.addEventListener('pointerdown',event=>{
    cancelHold()
    lastHold=null
    const button=event.target.closest(backSelector)
    if(!button || !canJump() || event.button!==0 || !event.isPrimary)return
    const entry=current()
    hold={x:event.clientX,y:event.clientY,id:event.pointerId,button,timer:setTimeout(()=>{
      cancelHold()
      if(current()===entry && button.isConnected && canJump()){
        lastHold=button
        open()
      }
    },450)}
  },{passive:true})
  document.addEventListener('pointermove',event=>{
    if(hold && (event.pointerId!==hold.id || Math.hypot(event.clientX-hold.x,event.clientY-hold.y)>10))cancelHold()
  },{passive:true})
  for(const name of ['pointerup','pointercancel','scroll'])document.addEventListener(name,cancelHold,{passive:true})
  document.addEventListener('click',event=>{
    if(lastHold && event.detail && (lastHold.contains(event.target)||event.target===picker)){
      event.preventDefault()
      event.stopImmediatePropagation()
      lastHold=null
    }
  },true)
  document.addEventListener('contextmenu',event=>{
    if(!event.target.closest(backSelector) || !canJump())return
    event.preventDefault()
    cancelHold()
    open()
  })
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented || event.isComposing || experience.topDialog())return
    if((event.key==='F10' && event.shiftKey && event.target.closest(backSelector)) ||
        (event.key==='ArrowLeft' && event.altKey && event.shiftKey)){
      if(canJump()){event.preventDefault();open()}
    }
  })
  // A single host handles the keyboard, focus, backdrop and close gesture.
  // Native sheet dismissal and pointer cancellation must leave drafts alone.
  // WebKit queues close events. A branch may close its picker and open
  // the review on the same dialog before the first event is dispatched.
  function onClose(dialog,view,cleanup) {
    const closed=()=>{
      if(dialog.open && dialog.contains(view))return
      dialog.removeEventListener('close',closed)
      cleanup()
    }
    dialog.addEventListener('close',closed)
  }
  function sheet(label,body,kind,handle,closeLabel=t('取消','Cancel'),parent=null){
    // Only an explicit child sheet can sit above the current dialog.
    if((experience.topDialog()||null)!==parent)return
    const panel=document.createElement('section')
    panel.className='task-sheet '+kind
    panel.innerHTML='<header><h2 tabindex="-1" autofocus>'+esc(label)+'</h2>'+
      ib('close',closeLabel,'picker.close()')+'</header>'+body
    picker.replaceChildren(panel)
    picker.setAttribute('aria-label',label)
    const release=handle?.(panel)
    onClose(picker,panel,()=>{
      release?.()
      if(picker.contains(panel)&&!picker.open)picker.removeAttribute('aria-label')
      setTimeout(()=>panel.remove(),motion.timing.travel)
    })
    picker.showModal()
    picker.scrollTop=0
    return panel
  }
  const viewport=window.visualViewport
  function fit(){
    if(!viewport || !picker.open)return
    const typing=innerHeight-viewport.height>100
    picker.style.setProperty('--sheet-window',Math.floor(viewport.height)+'px')
    picker.style.setProperty('--sheet-offset',Math.max(0,innerHeight-viewport.height-viewport.offsetTop)+'px')
    picker.classList.toggle('sheet-keyboard',typing)
    if(!typing || !picker.contains(document.activeElement))return
    const input=document.activeElement
    const area=input.closest('.line-form,.task-body,.editor-content,.venue-picker .branch-results')
    if(area){
      const r=input.getBoundingClientRect(), b=area.getBoundingClientRect()
      if(r.bottom>b.bottom)area.scrollTop+=r.bottom-b.bottom+8
      else if(r.top<b.top)area.scrollTop-=b.top-r.top+8
    }
  }
  picker.addEventListener('toggle',()=>{
    if (picker.open){
      viewport?.addEventListener('resize',fit)
      viewport?.addEventListener('scroll',fit)
      fit()
    }else{
      viewport?.removeEventListener('resize',fit)
      viewport?.removeEventListener('scroll',fit)
      picker.classList.remove('sheet-keyboard')
      picker.style.removeProperty('--sheet-window')
      picker.style.removeProperty('--sheet-offset')
    }
  })
  picker.addEventListener('focusin',()=>requestAnimationFrame(fit))
  return {heading,rendered,open,sheet,onClose}
})()
