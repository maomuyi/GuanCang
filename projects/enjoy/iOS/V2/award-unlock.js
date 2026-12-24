// The permanent journal row and the accessible toast work without animation.
// Carry one new medal to its actual destination, never scroll to find it.
const awardUnlock=(()=>{
  let stop
  function clear(){stop?.();stop=null}
  function show(fresh){
    clear()
    if(!fresh.length || motion.reduce.matches || document.hidden || current().id!=='S03')return
    const page=current(), notice=document.querySelector('#notice.show')
    if(!notice)return
    const controller=new AbortController(), options={signal:controller.signal}
    let frame,animation,canvas
    stop=()=>{
      controller.abort()
      cancelAnimationFrame(frame)
      animation?.cancel()
      canvas?.remove()
    }
    for(const type of ['pagehide','resize','enjoy-layout','scroll','pointerdown'])
      window.addEventListener(type,clear,{...options,passive:true})
    document.addEventListener('visibilitychange',clear,options)
    motion.reduce.addEventListener('change',clear,options)
    frame=requestAnimationFrame(()=>{
      if(current()!==page||!notice.isConnected||document.querySelector('dialog[open]'))return clear()
      const medals=[...document.querySelectorAll('.visit-badges [data-emblem]')]
      const winner=[...fresh].sort((a,b)=>b.tier-a.tier).find(x=>medals.some(m=>m.dataset.emblem===x.id))
      const target=winner&&medals.find(m=>m.dataset.emblem===winner.id)
      if(!target)return clear()
      const r=target.getBoundingClientRect(), box=notice.getBoundingClientRect()
      if(!r.width||r.top<60||r.bottom>innerHeight||!box.width)return clear()
      const x=r.left+r.width/2,y=r.top+r.height/2
      if(!document.elementFromPoint(x,y)?.closest('.visit-badges'))return clear()
      canvas=document.createElement('canvas')
      canvas.className='award-unlock'
      canvas.setAttribute('aria-hidden','true')
      canvas.width=canvas.height=256
      canvas.style.left=x+'px'
      canvas.style.top=y+'px'
      canvas.style.width=r.width+'px'
      awardArt.draw(canvas.getContext('2d'),winner,128,128,125)
      document.body.append(canvas)
      const dx=Math.max(-170,Math.min(170,box.left+box.width/2-x))
      const dy=Math.max(-115,Math.min(115,box.top-y-26))
      const pose=(a,b,k,roll)=>'translate(-50%,-50%) translate('+a+'px,'+b+'px) scale('+k+') rotate('+roll+'deg)'
      animation=canvas.animate([
        {transform:pose(dx,dy,.88,14),opacity:0},
        {transform:pose(dx*.85,dy*.66-26,1.62,8),opacity:1,offset:.26},
        {transform:pose(0,0,1,0),opacity:1,offset:.88},
        {transform:pose(0,0,1,0),opacity:0}
      ],{duration:420,easing:'cubic-bezier(.24,.7,.36,1)'})
      const end=clear
      animation.finished.then(()=>{if(controller.signal.aborted)return;reservation.tick();end()},()=>{})
    })
  }
  return {show,clear}
})()

