// Horizontal gestures move the whole card. The vertical path still carries
// the restaurant artwork and the menu sheet between the two live pages.
const premieres=(()=>{
  const reel=()=>document.querySelector('.premiere-reel')
  const active=()=>document.querySelector('.premiere[aria-hidden=false]')
  const front=()=>document.querySelector('.salon-feature')
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
  const quiet=()=>motion.reduce.matches||document.hidden
  const turns=new Set()
  let gesture,wheel,swallow=0,resizeFrame,hoverFrame
  function slide(el,start,end,ms=370,delay=0){
    if(!el||quiet())return
    const a=el.animate([start,end],{duration:ms,delay,easing:'cubic-bezier(.21,.76,.23,1)',fill:'backwards'})
    turns.add(a)
    a.onfinish=a.oncancel=()=>turns.delete(a)
    return a
  }
  function stop(){
    for(const a of turns)a.cancel()
    turns.clear()
  }
  const layers=new Set()
  function stopCards(){
    cancelAnimationFrame(hoverFrame)
    for(const a of layers)a.cancel()
    layers.clear()
    const leaving=reel()?.querySelector('[data-away]')
    if(leaving)delete leaving.dataset.away
  }
  // Depth is fractional while dragging. Keep an equal amount of each
  // rounded edge exposed on short and tall displays.
  // Translate in screen space before turning the card in its own local frame.
  // The highlighted trailing edge rises toward the finger as the deck opens.
  const plane=(roll=0,yaw=0,pitch=0)=>' rotate('+roll+'deg) perspective(1080px) rotateY('+yaw+'deg) rotateX('+pitch+'deg)'
  const stacked=depth=>'translate3d(0,calc('+depth*2.4+'% + '+depth*10+'px),0)'+plane()+' scale('+(1-depth*.048)+')'
  const pulled=(x,y,angle,yaw,pitch)=>'translate3d('+x+'px,'+y+'px,0)'+plane(angle,yaw,pitch)+' scale(1)'
  function illuminate(card,x,y,amount,mode){
    card.dataset.glow=mode
    card.style.setProperty('--gleam-x',x*100+'%')
    card.style.setProperty('--gleam-y',y*100+'%')
    card.style.setProperty('--wash',(x-.5)*49+'%')
    card.style.setProperty('--dish-shift','translate3d('+((.5-x)*amount*5)+'%,'+((.5-y)*amount*3)+'%,0) scale('+(1+amount*.069)+')')
  }
  function unlight(card){
    if(!card?.dataset.glow)return
    delete card.dataset.glow
    for(const key of ['--gleam-x','--gleam-y','--wash','--dish-shift'])card.style.removeProperty(key)
  }
  // Mouse hover moves only the illustration. Taps, text and buttons keep
  // the exact same hit boxes even at the edge of the poster.
  function hover(e){
    if(e.pointerType!=='mouse'||e.buttons||gesture||wheel||quiet()||experience.topDialog())return
    const el=e.currentTarget
    cancelAnimationFrame(hoverFrame)
    hoverFrame=requestAnimationFrame(()=>{
      if(!el.isConnected||gesture||wheel||quiet()||experience.topDialog())return
      const r=el.getBoundingClientRect()
      const x=clamp((e.clientX-r.left)/r.width,0,1)
      const y=clamp((e.clientY-r.top)/r.height,0,1)
      illuminate(el._stack.top,x,y,.73,'hover')
    })
  }
  function leave(e){
    cancelAnimationFrame(hoverFrame)
    const card=e.currentTarget._stack.top
    if(!gesture&&!wheel&&card.dataset.glow==='hover')unlight(card)
  }
  function clearSweep(e){
    if(e.animationName!=='deal-light')return
    const card=e.target.closest('.premiere')
    if(card?.dataset.glow==='dealt')unlight(card)
  }
  function behind(card,depth){
    card.style.transform=stacked(depth)
    card.style.setProperty('--shade',(depth*.22).toFixed(3))
    card.style.setProperty('--buttons',clamp((.45-depth)*2.5,0,1).toFixed(3))
    card.style.setProperty('--caption',clamp((.84-depth)*1.55,0,1).toFixed(3))
  }
  function place(el,index,direction=1){
    const cards=Array.from(el.children),n=cards.length
    const top=cards[index]
    el._stack={index,top,direction}
    for(const [i,card] of cards.entries()){
      unlight(card)
      const depth=((i-index)*direction+n)%n
      card.inert=depth!==0
      card.setAttribute('aria-hidden',String(depth!==0))
      if(depth===1||depth===2){
        card.dataset.depth=depth
        el._stack[depth]=card
        behind(card,depth)
      }else{
        delete card.dataset.depth
        for(const key of ['transform','--shade','--buttons','--caption'])card.style.removeProperty(key)
      }
    }
    return el._stack
  }
  function restore(){
    const el=reel()
    if(!el||current().id!=='H01')return
    endWheel()
    stopCards()
    const index=[...el.children].findIndex(a=>a.dataset.feature===current().p.focus)
    place(el,Math.max(index,0))
    previous(el)
    el.onwheel=onWheel
    el.onpointermove=hover
    el.onpointerleave=leave
    el.onanimationend=clearSweep
  }
  function open(){
    active()?.querySelector('.premiere-photo')?.click()
  }
  // An immediate undo is useful after swiping past a good suggestion.
  // Resolve by branch, never by a stale index after a preference change.
  function previous(el){
    el.querySelector('.premiere-return')?.remove()
    const {top,index}=el._stack,prior=current().p.previousPick
    if(!prior||el.children.length<2)return
    const list=[...el.children]
    const dir=[-1,1].find(n=>list[(index+n+list.length)%list.length].dataset.feature===prior)
    if(!dir)return
    const source=list[(index+dir+list.length)%list.length]
    const b=document.createElement('button')
    b.type='button';b.className='premiere-return'
    const name=source.querySelector('h2').textContent
    b.setAttribute('aria-label',t('回到上一家','Back to previous pick')+' · '+name)
    b.innerHTML=icon('restore')+'<span>'+esc(name)+'</span>'
    b.onclick=()=>{
      if(!el.isConnected||el._stack.top!==top)return
      draw(dir,null,true)
    }
    top.append(b)
  }
  function glide(card,frames,ms,easing){
    if(!card||quiet())return
    const a=card.animate(frames,{duration:ms,easing})
    layers.add(a)
    const done=()=>{
      if(layers.delete(a))delete card.dataset.away
    }
    a.finished.then(done,done)
  }
  function track(g,dx,dy){
    const {el,width}=g
    if(el.childElementCount===1){
      el._stack.top.style.transform=pulled(18*Math.tanh(dx/100),0,dx/width)
      return
    }
    const direction=dx>0?-1:1
    const stack=el._stack.direction===direction?el._stack:place(el,el._stack.index,direction)
    const progress=Math.min(1,Math.abs(dx)/width)
    const lift=Math.min(1,progress/.85)
    const carry=1-clamp(progress*3,0,1)
    g.yMove=clamp(dy*.48,-52,52)-6*progress+(g.originY||0)*carry
    const x=dx+(g.originX||0)*carry
    g.tilt=clamp(x/width,-1,1)*g.lever
    const exposed=Math.min(1,Math.abs(dx)/threshold(width))
    const pitch=clamp((.5-(g.handle??.5))*8+dy*.039,-5,5)*exposed
    const yaw=-direction*exposed*Math.min(11,5400/width)
    stack.top.style.transform=pulled(x,g.yMove,g.tilt,yaw,pitch)
    const bright=exposed===1
    const y=clamp((g.handle??.5)+(dy-g.yMove)/(g.height||1),.04,.96)
    illuminate(stack.top,.5+direction*.5*exposed,y,exposed,bright?'ready':'drag')
    if(bright&&!g.ticked){
      g.ticked=true
      reservation.tick()
    }
    behind(stack[1],1-lift)
    if(stack[2])behind(stack[2],2-lift)
  }
  function resetDrag(el){
    const stack=el._stack
    const from=stack.top.style.transform
    const under=stack[1]?.style.transform
    const lower=stack[2]?.style.transform
    place(el,stack.index,stack.direction)
    const settle='cubic-bezier(.18,.9,.26,1.09)'
    glide(stack.top,[{transform:from},{transform:stacked(0)}],265,settle)
    for(const [depth,pose] of [[1,under],[2,lower]]){
      if(pose)glide(stack[depth],[{transform:pose},{transform:stacked(depth)}],250,settle)
    }
  }
  function draw(direction=1,drag,undo=false){
    const el=reel()
    if(!el||el.childElementCount<2||current().id!=='H01')return
    const n=el.childElementCount,width=drag?.width||el.clientWidth
    const {top,index}=el._stack
    const next=(index+direction+n)%n
    const focus=top.contains(document.activeElement)?document.activeElement:null
    const focused=focus?.matches('.premiere-deal')?'.premiere-deal':
      focus?.matches('.salon-save')?'.salon-save':'.premiere-action'
    // Commit exactly once on release. The card leaving the screen is inert
    // even if another menu or favourite is tapped before the flight ends.
    const from=top.getAnimations().length?getComputedStyle(top).transform:top.style.transform||stacked(0)
    const rect=el.getBoundingClientRect()
    stopCards()
    if(el._stack.direction!==direction)place(el,index,direction)
    const incoming=el._stack[1]
    const start=incoming.style.transform
    const opacity=Number(incoming.style.getPropertyValue('--buttons'))
    const caption=Number(incoming.style.getPropertyValue('--caption'))
    const lower=el._stack[2]?.style.transform
    const stack=place(el,next,direction)
    current().p.focus=stack.top.dataset.feature
    if(undo)delete current().p.previousPick
    else current().p.previousPick=top.dataset.feature
    previous(el)
    if(focus)stack.top.querySelector(focused)?.focus({preventScroll:true})
    document.getElementById('announcement').textContent=stack.top.querySelector('h2').textContent+
      ' · '+stack.top.querySelector('p').textContent
    if(!quiet()){
      const edge=direction>0?rect.left:innerWidth-rect.right
      const distance=width+rect.height*.2+Math.max(0,edge)+16
      const speed=Math.abs(drag?.velocity||0)
      const duration=drag?clamp(320-(Math.abs(drag.dx)/width)*145-speed*42,145,300):315
      const angle=-direction*(drag?.lever||12)
      top.dataset.away=''
      stack.top.dataset.glow='dealt'
      glide(top,[{transform:from},{transform:pulled(-direction*distance,(drag?.yMove||0)-26,angle*1.25)}],
        duration,drag?'cubic-bezier(.16,.52,.5,1)':'cubic-bezier(.48,.04,.37,1)')
      glide(stack.top,[{transform:start},{transform:stacked(0)}],duration+55,'cubic-bezier(.2,.78,.24,1.04)')
      glide(stack.top.querySelector('.premiere-actions'),[{opacity},{opacity,offset:.28},{opacity:1}],duration,'ease-out')
      glide(stack.top.querySelector('.premiere-type'),[{opacity:caption},{opacity:1}],duration,'ease-out')
      if(lower)glide(stack[1],[{transform:lower},{transform:stacked(1)}],duration+45,'cubic-bezier(.2,.78,.24,1)')
    }
    if(!drag?.ticked)reservation.tick()
  }
  // Trackpads send a tail of momentum events. It belongs to the same
  // swipe, so only the first threshold crossing may change the restaurant.
  const threshold=width=>clamp(width*.25,70,138)
  function endWheel(){
    if(!wheel)return
    clearTimeout(wheel.timer)
    const {el,committed}=wheel
    wheel=null
    delete el.dataset.dragging
    if(el.isConnected&&!committed)resetDrag(el)
  }
  function onWheel(e){
    const el=e.currentTarget
    if(gesture||e.ctrlKey||e.metaKey||e.defaultPrevented||experience.topDialog()||el.childElementCount<2)return
    if(!e.deltaX||Math.abs(e.deltaX)<Math.abs(e.deltaY)*1.3)return
    if(e.cancelable)e.preventDefault()
    if(!wheel){
      stopCards()
      el.dataset.dragging=''
      wheel={el,width:el.clientWidth,height:el.clientHeight,dx:0,lever:11}
    }
    clearTimeout(wheel.timer)
    wheel.timer=setTimeout(endWheel,150)
    if(wheel.committed)return
    const unit=e.deltaMode===1?16:e.deltaMode===2?wheel.width:1
    const limit=threshold(wheel.width)
    wheel.dx=clamp(wheel.dx-e.deltaX*unit,-limit,limit)
    if(!quiet())track(wheel,wheel.dx,0)
    if(Math.abs(wheel.dx)>=limit){
      wheel.committed=true
      delete el.dataset.dragging
      draw(-Math.sign(wheel.dx),wheel)
    }
  }
  function connects(prior,next,back){
    const [home,detail]=back?[next,prior]:[prior,next]
    return home.id==='H01' && !home.p.state && detail.id==='D01' && detail.p.premiere &&
      guides.get(detail.p.store)?.key===home.p.focus
  }
  function elements(home){
    const node=home?active():front()
    return {
      photo:node?.querySelector(home?'.premiere-photo img':'.salon-art img'),
      name:node?.querySelector(home?'.premiere-type':'.salon-intro'),
      body:document.querySelector(home?'.salon-below':'.salon-body'),
      controls:home?node?.querySelector('.premiere-actions'):document.querySelector('.salon-detail-actions')
    }
  }
  function origin(back){
    stopCards()
    const from=elements(!back)
    if(!from.name||!from.photo||!from.body||quiet()||scrollY>2)return
    const peek=!back&&gesture?.peek
    const frame={back,photo:from.photo.getBoundingClientRect().top,
      name:from.name.getBoundingClientRect().bottom,body:(peek||from.body).getBoundingClientRect().top,
      carried:!!peek}
    stop()
    return frame
  }
  function land(frame){
    const {back}=frame,to=elements(back)
    if(!to.name||!to.photo||!to.body||quiet())return
    const delta=frame.name-to.name.getBoundingClientRect().bottom
    const motionTo=(el,n)=>slide(el,{translate:'0 '+n+'px'},{translate:'0 0'},back?338:396)
    motionTo(to.photo,frame.photo-to.photo.getBoundingClientRect().top)
    motionTo(to.name,delta)
    const offset=frame.body-to.body.getBoundingClientRect().top
    if(back){
      slide(to.body,{translate:'0 '+clamp(offset,-100,0)+'px',opacity:0},{translate:'0 0',opacity:1},305,24)
      slide(to.controls,{translate:'0 '+Math.min(0,delta*.63)+'px',opacity:.18},{translate:'0 0',opacity:1},300)
    }else{
      const lift=slide(to.body,{translate:'0 '+(frame.carried?offset:delta)+'px',opacity:frame.carried?1:.35},
        {translate:'0 0',opacity:1},396)
      if(lift){
        to.body.dataset.arriving=''
        const clear=()=>delete to.body.dataset.arriving
        lift.finished.then(clear,clear)
      }
    }
    for(const el of document.querySelectorAll('.salon-brand'))
      slide(el,{opacity:0},{opacity:1},240,43)
  }
  function preview(g){
    const venue=guides.recommended().find(place=>place.key===g.entry.p.focus)
    if(!venue)return
    const app=document.getElementById('app')
    const copy=document.createElement('section')
    copy.className='salon-body salon-peek'
    copy.inert=true
    copy.setAttribute('aria-hidden','true')
    const gap=plating.day()?22:9
    copy.style.top=(g.parts.name.getBoundingClientRect().bottom-app.getBoundingClientRect().top+gap)+'px'
    copy.innerHTML=salon.introduction({store:venue.id,featured:salon.picks(venue).map(d=>d.token)})
    app.append(copy)
    return copy
  }
  function release(cancel=true){
    const g=gesture
    if(!g)return
    gesture=null
    if(g.axis!=='y'){
      if(g.axis==='x'){
        cancelAnimationFrame(g.frame)
        delete g.el.dataset.dragging
        if(g.el.isConnected&&g.entry===current()){
          if(cancel&&g.painted)resetDrag(g.el)
          else if(!g.thrown)place(g.el,g.el._stack.index)
        }
      }
      return
    }
    if(g.peek){
      const sheet=g.peek
      const fade=cancel&&sheet.isConnected&&slide(sheet,
        {translate:sheet.style.translate,opacity:sheet.style.opacity},{translate:'0 28px',opacity:0},185)
      if(fade)fade.finished.then(()=>sheet.remove(),()=>sheet.remove())
      else sheet.remove()
      g.moved.delete(sheet)
    }
    for(const [el,amount] of g.moved){
      const opacity=el.style.opacity||1
      el.style.removeProperty('translate')
      el.style.removeProperty('opacity')
      if(cancel)slide(el,{translate:'0 '+amount+'px',opacity},{translate:'0 0',opacity:1},244)
    }
  }
  function interrupt(){
    endWheel()
    release(false)
    stopCards()
    unlight(active())
    stop()
  }
  function refresh(){
    interrupt()
    cancelAnimationFrame(resizeFrame)
    resizeFrame=requestAnimationFrame(restore)
  }
  addEventListener('resize',refresh)
  addEventListener('enjoy-layout',refresh)
  motion.reduce.addEventListener('change',refresh)
  document.addEventListener('visibilitychange',interrupt)
  document.addEventListener('pointerdown',e=>{
    endWheel()
    if(!e.isPrimary)return release()
    // A new press on a save or draw button is not the tap synthesized
    // by the previous drag.
    swallow=0
    // During the lift the handle can travel past the pointer before the
    // next press lands. Only the moving sheet can continue that reversal.
    const start=e.target.closest('.premiere-reel,.premiere-pull,.premiere .premiere-action,.salon-grabber,.salon-lead,.salon-body[data-arriving]')
    if(!start||e.button!==0||e.clientX<23||experience.topDialog())return
    // Touching the next surface during a transition should not jump back
    // to its end position. Use the live geometry as the next drag origin.
    const home=!!start.closest('.marquee')
    const parts=elements(home)
    const offsets=new Map()
    for(const el of Object.values(parts)){
      if(!el||!el.getAnimations().length)continue
      const dy=parseFloat(getComputedStyle(el).translate.split(' ')[1])
      if(Number.isFinite(dy))offsets.set(el,dy)
    }
    release(false)
    if(!home && scrollY>2)return
    const el=home?reel():null
    const rect=el?.getBoundingClientRect()
    const handle=rect?clamp((e.clientY-rect.top)/rect.height,0,1):.5
    if(el)unlight(el._stack.top)
    gesture={offsets,id:e.pointerId,x:e.clientX,y:e.clientY,start,entry:current(),time:e.timeStamp,handle,height:rect?.height,
      width:rect?.width,lever:clamp(16-11*handle,6,14),dx:0,velocity:0,last:e.timeStamp,el,home,parts,moved:new Map()}
  },{passive:true})
  document.addEventListener('dragstart',e=>{if(gesture)e.preventDefault()})
  document.addEventListener('pointermove',e=>{
    const g=gesture
    if(!g||g.id!==e.pointerId)return
    if(!g.start.isConnected||current()!==g.entry)return release(false)
    const dx=e.clientX-g.x,dy=e.clientY-g.y
    if(!g.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<7)return
      if(g.home && Math.abs(dx)>Math.abs(dy)*1.1){
        g.axis='x'
        g.el.dataset.dragging=''
        // Catch a returning card at its current position instead of
        // jumping to the centre when another drag starts.
        const card=g.el._stack.top
        if(card.getAnimations().some(a=>layers.has(a))){
          const matrix=new DOMMatrix(getComputedStyle(card).transform)
          g.originX=matrix.e
          g.originY=matrix.f
        }
      }
      else if(scrollY<=2 && (g.home?dy<0&&g.start.matches('.premiere-pull,.premiere-action'):dy>0&&historyV2.length>1))g.axis='y'
      else return release()
      stop()
      stopCards()
      g.capture=g.axis==='x'?g.el:g.start
      try{g.capture.setPointerCapture(g.id)}catch{}
    }
    if(g.axis==='x'){
      const dt=e.timeStamp-g.last
      if(dt>0)g.velocity=dt>90?0:g.velocity*.48+(dx-g.dx)/Math.max(5,dt)*.52
      g.dx=dx
      g.dy=dy
      g.last=e.timeStamp
      // Paint at most one position per frame. A flick can arrive as one
      // coalesced move and an up before the display has shown any tilt.
      if(!quiet()&&!g.frame)g.frame=requestAnimationFrame(()=>{
        g.frame=0
        track(g,g.dx,g.dy)
        g.painted=true
      })
      return
    }
    if(quiet())return
    const distance=Math.min(innerHeight*.29,Math.max(0,g.home?-dy:dy)*.79)
    const d=g.home?-distance:distance,parts=g.parts
    const shift=(el,n)=>{
      if(!el)return
      n+=g.offsets.get(el)||0
      el.style.translate='0 '+n+'px'
      g.moved.set(el,n)
    }
    if(g.home&&!g.peek && distance>5)g.peek=preview(g)
    shift(parts.photo,d*.46)
    shift(parts.name,d)
    if(g.home){
      const t=clamp(distance/68,0,1)
      if(g.peek){
        // An opaque surface shields the previous shelf, even mid-drag.
        // Only its contents fade in. The two sets of text never overlap.
        shift(g.peek,d+100*(1-t))
        g.peek.style.setProperty('--intro',String(t))
        g.peek.style.opacity=1
        if(!document.documentElement.dataset.edge){
          const controls=document.getElementById('page-controls')
          shift(controls,Math.min(52,distance*.43))
          controls.style.opacity=String(1-t)
        }
      }
      if(parts.controls){
        shift(parts.controls,d)
        parts.controls.style.opacity=Math.max(0,1-t*1.4)
      }
    }else shift(parts.body,d)
  },{passive:true})
  document.addEventListener('pointerup',e=>{
    const g=gesture
    if(!g||e.pointerId!==g.id)return
    if(!g.axis||current()!==g.entry)return release()
    const dx=e.clientX-g.x,dy=e.clientY-g.y,elapsed=Math.max(1,e.timeStamp-g.time)
    swallow=performance.now()+260
    if(g.axis==='x'){
      if(g.el.childElementCount<2)return release()
      if(e.timeStamp-g.last>85)g.velocity=0
      const forward=Math.sign(dx)*g.velocity
      const far=Math.abs(dx)>threshold(g.width)
      const flick=Math.abs(dx)>=Math.min(44,g.width*.1)&&forward>.53
      const reversed=forward<-.52&&Math.abs(dx)<=g.width*.5
      if((!far&&!flick)||reversed)return release()
      g.thrown=true
      release(false)
      return draw(dx<0?1:-1,g.painted?g:undefined)
    }
    if((g.home?-dy:dy)<clamp(elapsed*.2,45,102))return release()
    // Do not clear drag transforms until the new route measures them.
    if(g.home)open()
    else back()
    release(false)
  },{passive:true})
  document.addEventListener('pointercancel',e=>{if(gesture?.id===e.pointerId)release()})
  document.addEventListener('lostpointercapture',e=>{
    // Touch starts with implicit capture on the photo or icon. Its loss
    // bubbles when the reel takes over, while the finger is still down.
    const g=gesture
    if(g?.id===e.pointerId&&g.capture===e.target&&!g.capture.hasPointerCapture(g.id))release()
  })
  document.addEventListener('click',e=>{
    if(e.detail && performance.now()<swallow && e.target.closest('.marquee,.salon-feature')){
      e.stopImmediatePropagation()
      e.preventDefault()
    }
  },true)
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||experience.topDialog()||!reel()||
       e.target.closest('input,textarea,select,[contenteditable]')||!['ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault()
    endWheel()
    draw(e.key==='ArrowRight'?1:-1)
  })
  return {connects,origin,land,restore,draw,open}
})()
