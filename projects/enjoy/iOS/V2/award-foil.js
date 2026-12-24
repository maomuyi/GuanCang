// Optical finish belongs only to the preview. JPEG exports read the canvas
// underneath, so a save during a drag still produces the flat, full print.
const awardFoil=(()=>{
  let live
  function dispose(){
    live?.destroy()
    live=null
  }
  function sync(){
    const card=document.querySelector('#app .award-print .award-print-view')
    if(card!==live?.card)dispose()
    if(!card)return
    live??=attach(card)
    live.refresh()
  }

  function attach(card){
    const foil=document.createElement('i')
    foil.className='award-foil'
    foil.setAttribute('aria-hidden','true')
    const controller=new AbortController()
    const listen=(el,type,fn)=>el.addEventListener(type,fn,{passive:true,signal:controller.signal})
    const quiet=()=>motion.reduce.matches || document.hidden
    const clamp=v=>Math.min(1,Math.max(-1,v))
    let frame=0,last=0,pass,contact,bounds,palette
    let x=0,y=0,tx=0,ty=0,light=0,target=0
    function schedule(){
      if(!frame && !quiet())frame=requestAnimationFrame(draw)
    }
    function clear(){
      if(contact && card.hasPointerCapture(contact.id))card.releasePointerCapture(contact.id)
      contact=bounds=pass=null
      if(frame)cancelAnimationFrame(frame)
      frame=last=x=y=tx=ty=light=target=0
      card.style.removeProperty('--print-tilt')
      foil.style.removeProperty('opacity')
      foil.style.removeProperty('--print-glide')
    }
    function draw(now){
      frame=0
      if(quiet() || !card.isConnected)return clear()
      const dt=last?Math.min(48,now-last):16
      last=now
      // Damping is time-based so the card settles equally on 60/120 Hz.
      const follow=1-Math.exp(-dt/(target?46:83))
      x+=(tx-x)*follow
      y+=(ty-y)*follow
      light+=(target-light)*(1-Math.exp(-dt/55))
      let shine=light,lx=x,ly=y,pitch=-y*7,yaw=x*9
      if(pass){
        const phase=Math.min(1,Math.max(0,(now-pass.start)/pass.duration))
        const crest=Math.sin(phase*Math.PI)
        lx=(phase*2-1)*2.15*pass.direction
        ly=-.22
        shine=crest*.94
        yaw+=Math.sin(phase*Math.PI*2)*3.5*pass.direction
        pitch+=crest*2
        if(phase===1)pass=null
      }
      card.style.setProperty('--print-tilt','perspective(1020px) rotateX('+pitch+'deg) rotateY('+yaw+'deg) scale('+(1-.018*light)+')')
      foil.style.setProperty('--print-glide','translate3d('+lx*31.25+'%,'+ly*20+'%,0)')
      foil.style.opacity=shine
      if(pass || Math.abs(tx-x)+Math.abs(ty-y)+Math.abs(target-light)>.002)schedule()
      else{
        last=0
        if(!target)clear()
      }
    }
    function sweep(direction=1,opening=false){
      if(quiet())return
      tx=ty=target=0
      pass={start:performance.now()+(opening?120:0),duration:opening?925:675,direction}
      schedule()
    }
    function aim(e){
      bounds??=card.getBoundingClientRect()
      if(!bounds.width || !bounds.height)return
      pass=null
      tx=clamp(2*(e.clientX-bounds.left)/bounds.width-1)
      ty=clamp(2*(e.clientY-bounds.top)/bounds.height-1)
      target=contact?1:.76
      schedule()
    }
    function release(e){
      if(e.pointerId!==contact?.id)return
      const tap=e.type==='pointerup' && !contact.moved && e.timeStamp-contact.time<440
      contact=bounds=null
      tx=ty=target=0
      if(tap)sweep(x>0?-1:1)
      else schedule()
    }
    listen(card,'pointerdown',e=>{
      if(quiet() || !e.isPrimary || e.button!==0 || contact)return
      contact={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp}
      bounds=null
      try{card.setPointerCapture(e.pointerId)}catch{return clear()}
      aim(e)
    })
    listen(card,'pointermove',e=>{
      if(quiet() || !e.isPrimary)return
      if(contact){
        if(contact.id!==e.pointerId)return
        if(Math.hypot(e.clientX-contact.x,e.clientY-contact.y)>7)contact.moved=true
      }else if(e.pointerType!=='mouse' || e.buttons)return
      aim(e)
    })
    listen(card,'pointerleave',()=>{
      if(contact || pass)return
      bounds=null
      tx=ty=target=0
      schedule()
    })
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(card,type,release)
    for(const type of ['blur','resize','enjoy-layout','pagehide'])listen(window,type,clear)
    listen(window,'scroll',()=>{if(bounds)clear()})
    listen(document,'visibilitychange',clear)
    listen(motion.reduce,'change',clear)

    function refresh(){
      // The app reconciles the print in place on a palette change. Reuse
      // the same optical layer and pointer listeners when it does.
      if(foil.parentNode!==card)card.append(foil)
      const next=current().p.theme || 'night'
      if(palette!==next){
        const opening=!palette
        clear()
        palette=next
        sweep(1,opening)
      }else if(light || pass)schedule()
    }
    return {card,refresh,destroy(){controller.abort();clear();foil.remove()}}
  }
  return {sync,dispose}
})()
