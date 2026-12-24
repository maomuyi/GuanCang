// Small, reversible responses to an explicit choice. The underlying
// action always completes synchronously. No gesture waits on an animation.
const finishingTouches=(()=>{
  const presses=new WeakMap()
  const live=new Set()
  function settle(){
    for(const a of live)a.cancel()
    live.clear()
  }
  motion.reduce.addEventListener('change',settle)
  document.addEventListener('visibilitychange',settle)
  window.addEventListener('enjoy-layout',settle)
  const reduced=()=>document.hidden||motion.reduce.matches
  const ease='cubic-bezier(.18,.78,.24,1)'
  function animate(el,frames,ms=280,delay=0){
    if(!el?.isConnected||reduced())return
    presses.get(el)?.cancel()
    const a=el.animate(frames,{duration:ms,easing:ease,delay,fill:'backwards'})
    live.add(a)
    const done=()=>live.delete(a)
    a.finished.then(done,done)
    presses.set(el,a)
    return a
  }
  function selection(el,on){
    if(!el?.isConnected||reduced())return
    reservation.tick()
    const icon=el.querySelector('svg')
    if(!icon)return
    const like=el.matches('.feed-like')
    if(like)animate(icon,[{scale:'.91'},{scale:on?'1.24':'1.08',offset:.35},{scale:'.99',offset:.78},{scale:'1'}],345)
    else animate(icon,on?[
      {transform:'scale(.7) rotate(-8deg)',opacity:.66},
      {transform:'scale(1.18) rotate(3deg)',offset:.58},
      {transform:'scale(1) rotate(0deg)',opacity:1}
    ]:[{transform:'scale(1.08)'},{transform:'scale(.88)',offset:.5},{transform:'none'}],on?310:216)
    if(!on)return
    const box=icon.getBoundingClientRect()
    const r=Math.max(box.width,box.height)
    if(!r||r>56||box.top<0||box.bottom>innerHeight)return
    const mark=document.createElement('span')
    mark.className='seat-imprint'
    mark.setAttribute('aria-hidden','true')
    const x=box.x+box.width*.5,y=box.y+box.height*.5
    mark.style.cssText='left:'+x+'px;top:'+y+'px;width:'+r+'px;height:'+r+'px'
    if(like){
      mark.classList.add('heart-outline')
      mark.append(icon.cloneNode(true))
    }
    document.body.appendChild(mark)
    const glow=animate(mark,[
      {transform:'translate(-50%,-50%) scale(.68)',opacity:.1},
      {opacity:.83,offset:.23},
      {transform:'translate(-50%,-50%) scale(1.95)',opacity:0}
    ],like?600:406)
    const clear=()=>mark.remove()
    if(glow)glow.finished.then(clear,clear)
    else clear()
  }
  const targets='.salon-save,.meal-heart,.preview-lock,button[data-favorite],.feed-like,.feed-save,.staff-check'
  // The same keyed button can be recycled as a list reorders. Read the
  // actual selected state after rendering, not the intent of the tap.
  document.addEventListener('click',e=>{
    const b=e.target.closest(targets)
    if(!b||b.disabled||reduced()||b.closest('dialog'))return
    const pressed=b.getAttribute('aria-pressed')
    const entry=current()
    requestAnimationFrame(()=>{
      if(entry!==current()||!b.isConnected||pressed===b.getAttribute('aria-pressed')||
        !document.getElementById('storage-warning').hidden)return
      selection(b,b.getAttribute('aria-pressed')==='true')
    })
  },true)
  function theme(before){
    const after=document.querySelector('.appearance-picker [aria-pressed=true] .look-sample')
    if(!after||!before?.width||reduced())return
    const r=after.getBoundingClientRect()
    if(!r.width)return
    const frame=document.createElement('i')
    frame.className='look-rim'
    frame.setAttribute('aria-hidden','true')
    frame.style.height=r.height+'px'
    after.parentElement.append(frame)
    const a=animate(frame,[
      {transform:'translate('+(before.x-r.x)+'px,'+(before.y-r.y)+'px) scale(.99)',opacity:.62},
      {transform:'translate(0,0) scale(1.03)',opacity:1,offset:.75},
      {transform:'none',opacity:0}
    ],388)
    const clear=()=>frame.remove()
    if(a)a.finished.then(clear,clear)
    else clear()
    reservation.glint(after)
    reservation.tick()
  }
  function tasting(index,next){
    if(reduced())return
    const plate=document.querySelector('.taste-question')
    const progress=plate?.querySelectorAll('.taste-progress i')
    if(!plate){
      const rows=document.querySelectorAll('.taste-check .taste-result')
      for(const [i,row] of [...rows].entries())animate(row,[{translate:'0 9px',opacity:.44},{translate:'0 0',opacity:1}],220,Math.min(5,i)*30)
      if(rows.length)reservation.tick()
      return
    }
    const direction=next>index?1:-1
    const art=plate.querySelector('.poster-art img')
    animate(art,[{transform:'translateX('+(direction*4)+'%) scale(1.09)'},{transform:'none'}],432)
    animate(plate.querySelector('h2'),[{translate:(direction*12)+'px 0',opacity:.22},{translate:'0 0',opacity:1}],294)
    const stop=progress?.[index]
    if(stop?.classList.contains('answered'))animate(stop,[{transform:'scaleX(.03)'},{transform:'none'}],342)
    reservation.tick()
  }
  function replace(index,direction=1){
    const row=document.querySelectorAll('.dining[data-page=T03] [data-motion-key^="preview-"]')[index]
    if(!row||reduced())return
    animate(row.querySelector('.d-row')||row,[
      {opacity:.36,transform:'translateX('+(12*direction)+'px) scale(.987)'},
      {opacity:1,transform:'none'}
    ],305)
    const lock=row.querySelector('.preview-lock')
    if(lock)selection(lock,lock.getAttribute('aria-pressed')==='true')
    else reservation.tick()
  }
  function slide(page,body,move,prior){
    const lane=page.querySelector('.present-course')
    if(prior&&!reduced()){
      const dir=prior.direction
      animate(body,[{opacity:.3,transform:'translateX('+(dir*29)+'px) scale(.979)'},{opacity:1,transform:'none'}],264)
      const spot=lane?.querySelector('i')
      if(spot)animate(spot,[{translate:(-dir*100)+'% 0'},{translate:'0 0'}],298)
      reservation.tick()
    }
    let drag=null
    const cancel=()=>{
      if(!drag)return
      const {shift}=drag
      drag=null
      body.style.removeProperty('transform')
      body.style.removeProperty('opacity')
      if(shift)animate(body,[{transform:'translateX('+shift+'px)'},{transform:'none'}],207)
    }
    page.addEventListener('pointerdown',e=>{
      if(drag)cancel()
      if(!e.isPrimary||e.button!==0||e.clientX<=23||e.target.closest('header,footer,button'))return
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,shift:0,axis:''}
    })
    page.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(!drag.axis&&Math.hypot(dx,dy)>6){
        if(Math.abs(dx)<Math.abs(dy)*1.4)return cancel()
        drag.axis='x'
        try{page.setPointerCapture(e.pointerId)}catch{}
        presses.get(body)?.cancel()
      }
      if(!drag.axis||reduced())return
      const next=dx<0?1:-1
      const factor=move(next,false) ? .72 : .18
      drag.shift=87*Math.tanh(dx*factor/87)
      body.style.transform='translateX('+drag.shift+'px)'
      body.style.opacity=String(1-Math.abs(drag.shift)/183)
    },{passive:true})
    for(const event of ['lostpointercapture','pointercancel'])page.addEventListener(event,e=>{
      if(drag?.id===e.pointerId)cancel()
    })
    page.addEventListener('pointerup',e=>{
      if(!drag||drag.id!==e.pointerId||!page.isConnected||!picker.open)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(Math.abs(dx)<Math.max(45,Math.abs(dy)*1.7)||!move(dx<0?1:-1,true))cancel()
      else drag=null
    })
  }
  return {tasting,theme,replace,slide}
})()
