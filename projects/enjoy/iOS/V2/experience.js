// Shared navigation on the bundled iPhone screens. App data stays in the
// existing store. Scroll, focus and transient controls belong to this visit.
const experience=(()=>{
  const tray=document.getElementById('current-meal'), tabsBar=document.getElementById('tabs')
  const dialogs=[assistant,optionsDialog,picker], stack=[]
  const hidden=new Set()
  let route, lastY=0, distance=0, frame=0, launching, returnFocus
  const editable=el=>el?.matches('input,textarea,select,[contenteditable=true]')
  function before() {
    if (route===current()) return
    distance=0
    document.body.classList.remove('low-tabs')
    if (route && historyV2.includes(route)) {
      rememberPoint(route)
      if (launching) {
        route.origin=launching
      }
    }
    returnFocus=!!route && !historyV2.includes(route) && current().origin
  }
  function rememberPoint(page) {
    const rail=document.querySelector('.m-side')
    if (rail) page.categoryX=rail.scrollLeft
    const compare=document.querySelector('.compareScroll')
    if (compare) page.compareX=compare.scrollLeft
    const dir=document.querySelector('.directory-filters')
    if (dir) page.filtersX=dir.scrollLeft
    const list=document.querySelector('.scan-cats')
    if (list) page.scanX=list.scrollLeft
    page.sections=[...document.querySelectorAll('#app details')].flatMap((d,n)=>d.open?[[n,d.querySelector('summary')?.textContent]]:[])
  }
  function restorePoint(page) {
    for (const [sel,key] of [['.m-side','categoryX'],['.compareScroll','compareX'],['.directory-filters','filtersX'],['.scan-cats','scanX']]) {
      const el=document.querySelector(sel)
      if (el && page[key]) el.scrollLeft=page[key]
    }
    if (page.sections?.length) {
      const details=document.querySelectorAll('#app details')
      for (const [index,title] of page.sections) {
        const disclosure=details[index]
        if (disclosure && disclosure.querySelector('summary')?.textContent===title && !disclosure.hasAttribute('ontoggle')) disclosure.open=true
      }
    }
    if (page.y && !document.body.classList.contains('exploring') && Math.abs(scrollY-page.y)>1) scrollTo(0,page.y)
    if (!returnFocus) return
    const {index,action}=returnFocus
    const b=document.querySelectorAll('#app button')[index]
    if (b && action && b.getAttribute('onclick')===action && !b.disabled) b.focus({preventScroll:true})
    returnFocus=null
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('#app button')
    launching=null
    if (!b) return
    launching={index:[...document.querySelectorAll('#app button')].indexOf(b),action:b.getAttribute('onclick')}
    const tapped=launching
    setTimeout(()=>{if (launching===tapped) launching=null},0)
  },true)

  function after() {
    const page=current()
    if (page.id==='T01' && page.p.table) hidden.delete(page.p.table)
    if (route!==page) {
      restorePoint(page)
      route=page
    }
    syncTray()
    if (picker.open && picker.querySelector('.presenter')) present(Number(picker.querySelector('.presenter').dataset.index),true)
    lastY=Math.max(0,scrollY)
    document.body.classList.toggle('header-lift',lastY>14)
    motion.edgeState()
  }
  function scroll() {
    if (frame) return
    frame=requestAnimationFrame(()=>{
      frame=0
      if (document.querySelector('dialog[open]') || document.body.classList.contains('exploring')) return
      const top=Math.max(0,Math.min(scrollY,document.documentElement.scrollHeight-innerHeight))
      const dy=top-lastY
      lastY=top
      document.body.classList.toggle('header-lift',top>14)
      if (tabsBar.hidden || duo.hasRail() || editable(document.activeElement) || !dy) return
      if (Math.sign(distance)!==Math.sign(dy)) distance=0
      distance+=dy
      if (distance < -16 || top<32) document.body.classList.remove('low-tabs')
      else if (top>88 && distance>30) document.body.classList.add('low-tabs')
    })
  }
  window.addEventListener('scroll',scroll,{passive:true})

  function visibleTable() {
    return recentTables().find(a=>a.items.length && !a.guestView && !hidden.has(a.id) &&
      (a.status==='dining' || !a.date || a.date.slice(0,10)<=localPlanDay()))
  }
  function syncTray() {
    const {id,p}=current()
    const a=!tabsBar.hidden && id!=='M01' && !document.body.classList.contains('exploring') &&
      !(id==='S01' && (p.shelf==='plans' || p.findVisits || p.query)) && visibleTable()
    tray.hidden=!a
    document.body.classList.toggle('has-meal',!!a)
    if (!a) {if (tray.childNodes.length) tray.replaceChildren();return}
    const v=store(a.store), art=cinema.mealArt(a)||(guides.get(a.store)&&menuPhoto(v))
    const place=name(v) || t('这一桌','My table')
    const label=a.status==='dining'?t('用餐中','Dining'):t('继续点菜','Continue')
    const info=partyText(a.count)+' · '+(seating.covers(a).length?t('品鉴菜单','Tasting'):t(a.items.length+' 道菜',a.items.length+(a.items.length===1?' dish':' dishes')))
    const markup='<button type="button" class="meal-return" onclick="'+esc(jump('T01',{table:a.id}))+'" aria-label="'+
      esc(label+' · '+place+' · '+info)+'">'+(art?pic(art.src):icon('food'))+
      '<span><b>'+esc(place)+'</b><small><span class="tray-verb">'+esc(label)+' · </span><span data-figure-mode="slide">'+esc(info)+'</span></small></span>'+icon('next')+'</button>'+
      ib('close',t('收起餐桌','Hide current table'),'experience.hideMeal('+arg(a.id)+')')
    if (tray.dataset.table!==a.id || tray.innerHTML!==markup) motion.sync(tray,markup,{track:false})
    tray.dataset.table=a.id
  }
  function hideMeal(id) {
    hidden.add(id)
    render()
    toast(t('已收起，餐桌仍保留','Hidden. Your table is saved.'),()=>{hidden.delete(id);render()})
  }
  function topDialog() {
    return [...stack].reverse().find(layer=>layer.open) || dialogs.find(layer=>layer.open)
  }
  function dismiss(layer) {
    if (!layer?.open) return
    if (layer.dispatchEvent(new Event('cancel',{cancelable:true}))) layer.close()
  }
  for (const layer of dialogs) {
    layer.addEventListener('beforetoggle',e=>{
      const index=stack.indexOf(layer)
      if (index!==-1) stack.splice(index,1)
      if (e.newState==='open') {
        stack.push(layer)
        if (layer!==assistant && !layer.hasAttribute('aria-labelledby')) {
          const heading=layer.querySelector('h1,h2,h3,header b,header strong')?.textContent.trim()
          layer.setAttribute('aria-label',heading || t('选项','Options'))
        }
      }
    })
    if (layer===assistant) continue
    // A drag can only start on the sheet's own grab area. The list, sliders
    // and focused editors retain their native scrolling and selection.
    let grab
    layer.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button!==0 || layer!==topDialog() ||
          e.target.closest('button,summary,input,textarea,select,a,label,.menu-viewport,.photo-viewer') ||
          layer.scrollTop>0 || e.clientY-layer.getBoundingClientRect().top>49) return
      grab={y:e.clientY,id:e.pointerId,time:e.timeStamp,offset:transitions.sheetGrab(layer),height:layer.offsetHeight}
      layer.setPointerCapture(e.pointerId)
    })
    layer.addEventListener('pointermove',e=>{
      if (e.pointerId!==grab?.id) return
      grab.dy=Math.max(0,e.clientY-grab.y)
      if (!motion.reduce.matches)layer.style.translate='0 '+Math.min(grab.dy+grab.offset,grab.height)+'px'
    })
    function release(e) {
      if (e.pointerId!==grab?.id) return
      const {dy=0,time}=grab
      grab=null
      if (e.type==='pointerup' && (dy>Math.min(110,layer.offsetHeight*.3) ||
          dy>35 && dy/(e.timeStamp-time)>.64)) dismiss(layer)
      if(layer.open)transitions.sheetReturn(layer)
    }
    for (const event of ['pointerup','pointercancel','lostpointercapture']) layer.addEventListener(event,release)
    layer.addEventListener('close',()=>{if(!layer.open)grab=null})
  }
  // Horizontally scrollable galleries own their own swipes. On a single
  // still, a clear horizontal drag changes dishes without pushing a route.
  let swipe,skipTapUntil=0
  document.addEventListener('pointerdown',event=>{
    const node=event.target.closest('.dish-lead .m-gallery:has(.m-hero:only-child),.dish-lead .dish-heading,.original-page,.capture-frame:has(.scan-picture),.visit-cover:has(.visit-stepper)')
    swipe=null
    if (event.target.closest('.visit-stepper')) return
    if (node?.classList.contains('capture-frame') && (current().p.busy || current().p.shots?.length<2)) return
    if (!node || event.clientX<23 || !event.isPrimary || event.button!==0 ||
        event.target.closest('dialog') || (current().id==='D03' && !document.querySelector('.more-dishes'))) return
    swipe={id:event.pointerId,x:event.clientX,y:event.clientY,node,page:current()}
  },{passive:true})
  document.addEventListener('pointermove',event=>{
    if (!swipe || swipe.id!==event.pointerId) return
    const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y
    if (Math.abs(dy)>Math.max(10,Math.abs(dx))) {endSwipe();return}
    if (Math.abs(dx)<9) return
    if (motion.reduce.matches) return
    const offset=Math.sign(dx)*Math.min(54,Math.abs(dx)*.35)
    // Pan within the picture so the image edge never exposes the page behind it.
    if (swipe.node.matches('.m-gallery,.visit-cover')) {
      const span=Math.max(1,swipe.node.clientWidth)
      swipe.node.style.setProperty('--pan',offset*.48+'px')
      swipe.node.style.setProperty('--zoom',1+Math.abs(offset)/span)
    } else swipe.node.style.translate=offset+'px 0'
  },{passive:true})
  function endSwipe() {
    if (swipe) {
      for(const prop of ['translate','--pan','--zoom'])swipe.node.style.removeProperty(prop)
    }
    swipe=null
  }
  document.addEventListener('pointercancel',endSwipe,{passive:true})
  document.addEventListener('pointerup',event=>{
    if (swipe?.id!==event.pointerId) return
    const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y,start=swipe
    endSwipe()
    if (start.page!==current() || Math.abs(dx)<Math.max(46,Math.abs(dy)*1.6)) return
    skipTapUntil=performance.now()+340
    step(dx<0?1:-1)
  })
  function step(dir) {
    if (current().id==='S03') document.querySelector('.visit-stepper button:'+(dir===1?'last':'first')+'-child')?.click()
    if (current().id==='D03') mn.turn(dir)
    if (current().id==='X03') {
      const q=current().p,pos=(q.selected || 0)+dir
      if (q.album || q.busy || !q.shots?.[pos]) return
      cam.select(pos)
      cam.reveal(pos)
    }
    if (current().id==='D02') {
      const field=document.querySelector('.page-selector select')
      const n=field?.selectedIndex+dir
      if (field && n>=0 && n<field.options.length) mn.set('index',n)
    }
  }
  document.addEventListener('click',event=>{
    if (performance.now()<skipTapUntil && event.target.closest('.dish-lead,.original-page,.capture-frame,.visit-cover .visit-picture')) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  },true)
  document.addEventListener('keydown',event=>{
    if (event.defaultPrevented || event.isComposing || topDialog()) return
    if (['D02','D03','X03','S03'].includes(current().id) && !event.target.closest('input,textarea,button,select,summary,[contenteditable]') &&
        ['ArrowLeft','ArrowRight'].includes(event.key) && !event.altKey && !event.metaKey) {
      event.preventDefault()
      return step(event.key==='ArrowRight'?1:-1)
    }
    if (event.key==='Escape' && (historyV2.length>1 || current().p.findVisits || current().p.searchOpen)) {
      event.preventDefault()
      if (editable(event.target)) event.target.blur()
      else back()
    }
  })
  // Short, single-field edits share the same validation and cancellation
  // behavior as the other sheets. No browser prompt or clipboard is needed.
  function edit({title,initial='',multiline=false,allowEmpty=false,limit=80,submit}) {
    const entry=current(), label=multiline?t('保存','Save'):t('完成','Done')
    const form=document.createElement('form')
    form.className='inline-edit'
    form.innerHTML='<header class="between"><h2>'+esc(title)+'</h2>'+ib('close',t('取消','Cancel'),'picker.close()')+'</header>'+
      '<label><span class="visually-hidden">'+esc(title)+'</span>'+
      (multiline?'<textarea rows="4"></textarea>':'<input type="text" enterkeyhint="done">')+
      '</label><span role="alert"></span><button class="primary">'+label+'</button>'
    const input=form.querySelector('textarea,input')
    const done=form.querySelector('.primary')
    input.maxLength=limit
    input.value=initial
    const validate=()=>{ done.disabled=!allowEmpty && !input.value.trim() }
    input.oninput=validate
    form.onsubmit=e=>{
      e.preventDefault()
      if (current()!==entry || done.disabled || !form.isConnected) return
      const value=input.value.trim()
      picker.close()
      submit(value)
    }
    picker.replaceChildren(form)
    picker.setAttribute('aria-label',title)
    if (!picker.open) picker.showModal()
    picker.scrollTop=0
    validate()
    input.focus()
    if (!multiline) input.select()
  }
  function activate(event) {
    if (!event.repeat && (event.key==='Enter' || event.key===' ')) {
      event.preventDefault()
      event.currentTarget.click()
    }
  }
  function jumpTo(id) {
    const heading=document.getElementById(id)
    if (!heading) return
    heading.focus({preventScroll:true})
    heading.scrollIntoView({block:'start',behavior:motion.reduce.matches?'instant':'smooth'})
  }
  let presentation
  function present(index,refresh=false){
    const rows=[...document.querySelectorAll('#app .staff-copy,#app #staff-message,#app .phrase-copy')]
    if(!rows.length)return picker.close()
    const previous=picker.open && picker.querySelector('.presenter')
    // While a group order changes, hold the same line or dismiss if it was
    // removed. An adjacent dish must never silently take its place.
    if(refresh && presentation?.ticket && previous){
      index=rows.findIndex(row=>row.dataset.ticket===presentation.ticket ||
        (presentation.ticket==='request' && row.id==='staff-message'))
      if(index<0)return picker.close()
    }
    const n=Math.min(rows.length-1,Math.max(0,index))
    const source=rows[n],contents=figures.copy(source)
    contents.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'))
    const lang=current().id==='T05' && (table(current().p.table)?.staffLanguage||'both')
    const copy=contents.innerHTML
    const ticket=source.dataset.ticket||(source.id==='staff-message'?'request':'')
    if(refresh && previous && presentation?.copy===copy && presentation.n===n &&
       presentation.count===rows.length && presentation.lang===lang)return
    const nav=rows.length>1 ? '<footer>'+
      '<button aria-label="'+t('上一道','Previous item')+'" onclick="experience.present('+(n-1)+')" '+(!n?'disabled':'')+'>'+icon('back')+'</button>'+
      '<span class="present-index">'+(n+1)+' / '+rows.length+
      '<span class="present-course" aria-hidden="true" style="--total:'+rows.length+';--at:'+n+'"><i></i></span></span>'+
      '<button aria-label="'+t('下一道','Next item')+'" onclick="experience.present('+(n+1)+')" '+(n===rows.length-1?'disabled':'')+'>'+icon('next')+'</button></footer>' : ''
    const controls=lang?'<div class="present-language">'+[['en','English'],['zh','中文'],['both',t('双语','Both')]].map(([id,title])=>
      '<button type="button" aria-pressed="'+(id===lang)+'" data-language="'+id+'">'+title+'</button>').join('')+'</div>':''
    const dir=previous ? Math.sign(n-presentation.n) : 0
    const oldIndex=previous && picker.querySelector('.present-index')?.textContent
    const oldQuantity=refresh && ticket && ticket===presentation?.ticket &&
      previous?.querySelector('.staff-quantity')?.textContent
    presentation={n,count:rows.length,copy,lang,ticket}
    picker.innerHTML='<section class="presenter" data-index="'+n+'"><header>'+controls+
      ib('close',t('收起展示','Close presentation'),'picker.close()')+
      '</header><div class="present-copy" tabindex="-1" aria-live="polite">'+copy+'</div>'+nav+'</section>'
    const hero=picker.querySelector('.presenter'),text=hero.querySelector('.present-copy')
    if(oldIndex)figures.change(hero.querySelector('.present-index'),oldIndex)
    if(oldQuantity)figures.change(text.querySelector('.staff-quantity'),oldQuantity,'odometer')
    if(!picker.open)picker.showModal()
    picker.setAttribute('aria-label',t('给店员看','Show staff'))
    picker.scrollTop=0
    text.focus({preventScroll:true})
    if(!previous){
      const entry=current()
      const ended=()=>{
        if(picker.open && picker.querySelector('.presenter'))return
        picker.removeEventListener('close',ended)
        const state=presentation
        presentation=null
        if(picker.open||!picker.querySelector('.presenter'))return
        picker.removeAttribute('aria-label')
        if(!state || entry!==current() || entry.id!=='T05')return
        const line=[...document.querySelectorAll('.staff-copy,#staff-message')].find(el=>
          el.dataset.ticket===state.ticket || (state.ticket==='request' && el.id==='staff-message'))
        if(!line)return
        const bounds=line.getBoundingClientRect()
        const top=document.querySelector('#app .topbar')?.getBoundingClientRect().bottom||0
        const bottom=document.querySelector('#app .d-bar')?.getBoundingClientRect().top||innerHeight
        if(bounds.top<top || bounds.bottom>bottom)line.scrollIntoView({block:'center',behavior:'instant'})
        line.focus({preventScroll:true})
      }
      picker.addEventListener('close',ended)
    }
    hero.onclick=e=>{
      const next=e.target.closest('[data-language]')?.dataset.language
      if(!next || lang===next || current().id!=='T05' || !picker.open)return
      diningAction(['lang',next])
    }
    if(rows.length>1)finishingTouches.slide(hero,text,(step,commit)=>{
      if(!rows[n+step])return false
      if(commit)present(n+step)
      return true
    },dir&&!refresh?{direction:dir}:null)
  }
  picker.addEventListener('keydown',event=>{
    const hero=picker.querySelector('.presenter')
    if (!hero || event.altKey || event.metaKey || !['ArrowLeft','ArrowRight'].includes(event.key)) return
    event.preventDefault()
    present(Number(hero.dataset.index)+(event.key==='ArrowLeft'?-1:1))
  })
  return {before,after,hideMeal,visibleTable,topDialog,dismiss,edit,activate,present,jumpTo}
})()
