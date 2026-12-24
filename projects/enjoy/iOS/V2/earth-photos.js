// Each card corresponds to one meal, including repeat visits. The map can
// move to the card without changing which meals are in the current selection.
const earthPhotos=(()=>{
  function attach(el,p,model,on,show){
    const feed=el.parentElement.querySelector('.visit-results')
    const tools=el.parentElement.querySelector('.visit-tools')
    if(!feed||!tools)return null
    const cards=()=>feed.querySelectorAll('.meal-album .journal-entry')
    const shops=new Map()
    for(const shop of model.places)for(const m of shop.meals)shops.set(m.id,shop)
    const reduce=()=>motion.reduce.matches
    let drag,block=0,timer,armed=false,active=0,meals=[],animation
    const limit=()=>Math.min(innerHeight,...[...document.querySelectorAll('#tabs,#current-meal')].map(node=>{
      const r=node.getBoundingClientRect()
      return r.width>innerWidth*.58&&r.height>0&&r.top>0?r.top:innerHeight
    }))
    function layout(){
      const tabs=el.parentElement.querySelector('.list-tabs')
      const top=(parseFloat(getComputedStyle(tabs).top)||0)+tabs.offsetHeight+10
      el.parentElement.style.setProperty('--atlas-top',top+'px')
      el.parentElement.style.setProperty('--atlas-height',el.offsetHeight+'px')
    }
    function start(){
      const items=cards(),first=items[0]
      items[active]?.removeAttribute('aria-current')
      active=0
      first?.setAttribute('aria-current','true')
      if(first)align(first)
    }
    function refresh(){
      const ids=p.earthScope&&new Set(p.earthScope.visits)
      meals=ids?model.list.filter(m=>ids.has(m.id)):model.list
      const items=cards()
      active=Math.max(0,meals.findIndex(m=>m.id===p.earthPhoto))
      items[active]?.setAttribute('aria-current','true')
      if(items.length>1)items.forEach((item,i)=>item.dataset.position=(i+1)+' / '+items.length)
    }
    function reset(){
      armed=false
      clearTimeout(timer)
      animation?.cancel()
      drag?.node.style.removeProperty('translate')
      drag=null
    }
    function align(node){
      const top=parseFloat(getComputedStyle(tools).top)||tools.getBoundingClientRect().top
      const offset=node.getBoundingClientRect().top-top-tools.offsetHeight-6
      if(Math.abs(offset)>1)window.scrollBy({top:offset,behavior:'instant'})
    }
    function choose(i,move=false,direction=0,fromMap=false){
      const items=cards(),node=items[i],meal=meals[i]
      if(!node||!meal)return
      reset()
      items[active]?.removeAttribute('aria-current')
      active=i
      node.setAttribute('aria-current','true')
      if(move)align(node)
      if(direction&&!reduce()){
        animation=node.animate([{transform:'translateX('+(direction*36)+'px)',opacity:.64},
          {transform:'none',opacity:1}],{duration:250,easing:'cubic-bezier(.2,.78,.24,1)'})
      }
      // Focus from a pin is already on the requested camera. Don't start
      // another flight when aligning the matching photo under the map.
      if(!fromMap)show(meal.id,shops.get(meal.id))
    }
    function step(i,dir){
      if(!meals[i+dir])return
      choose(i+dir,true,dir)
    }
    function beginSwipe(e){
      if(!e.isPrimary||e.button!==0||e.clientX<21)return
      const node=e.target.closest('.meal-album .journal-entry')
      if(!node)return
      block=0
      armed=true
      drag={id:e.pointerId,node,x:e.clientX,y:e.clientY,swipe:false}
      node.setPointerCapture(e.pointerId)
    }
    on(feed,'pointerdown',beginSwipe)
    on(feed,'dragstart',e=>e.preventDefault())
    on(feed,'pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(!drag.swipe){
        if(Math.abs(dy)>Math.max(9,Math.abs(dx))) {drag=null;return}
        if(Math.abs(dx)<9)return
        drag.swipe=true;armed=false
      }
      if(!reduce())drag.node.style.translate=Math.max(-52,Math.min(52,dx*.32))+'px 0'
    })
    function release(e){
      if(!drag||e.pointerId!==drag.id)return
      const {node,x,y,swipe}=drag
      node.style.removeProperty('translate');drag=null
      if(!swipe)return
      block=performance.now()+330
      const dx=e.clientX-x
      if(e.type==='pointerup'&&Math.abs(dx)>Math.max(38,1.4*Math.abs(e.clientY-y)))step([...cards()].indexOf(node),dx<0?1:-1)
    }
    for(const type of ['pointercancel','pointerup','lostpointercapture'])on(feed,type,release)
    on(feed,'click',e=>{
      if(e.detail&&performance.now()<block){e.preventDefault();e.stopImmediatePropagation()}
    },{capture:true})
    on(feed,'keydown',e=>{
      const node=e.target.closest('.meal-album .journal-entry')
      if(!node||!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault()
      step([...cards()].indexOf(node),e.key==='ArrowLeft'?-1:1)
      cards()[active]?.focus({preventScroll:true})
    })
    // Only scrolls driven by the reader move the map. Docking the map,
    // restoring scroll on back or changing a filter cannot feed back into it.
    on(window,'wheel',e=>{
      if(!el.contains(e.target)&&Math.abs(e.deltaY)>0)armed=true
    },{passive:true})
    on(window,'touchmove',e=>{if(!el.contains(e.target)&&!drag?.swipe)armed=true},{passive:true})
    on(window,'keydown',e=>{
      if(['ArrowUp','ArrowDown','PageDown','PageUp','Home','End',' '].includes(e.key)&&!el.contains(e.target))armed=true
    })
    function settle(){
      if(!armed||!el.isConnected||current().p!==p)return
      const top=tools.getBoundingClientRect().bottom+5,bottom=limit()
      if(top>=bottom-40)return
      const mid=(top+bottom)/2,items=cards()
      let lo=0,hi=items.length-1
      while(lo<hi){
        const k=(lo+hi)>>1
        if(items[k].getBoundingClientRect().bottom<mid-5)lo=k+1
        else hi=k
      }
      const node=items[lo]
      if(!node||node.getBoundingClientRect().top>=bottom-24)return
      if(meals[lo]?.id!==p.earthPhoto)choose(lo)
    }
    on(window,'scroll',()=>{
      if(!armed)return
      clearTimeout(timer)
      timer=setTimeout(settle,85)
    },{passive:true})
    refresh()
    layout()
    const restore=p.earthReturn
    delete p.earthReturn
    const pos=meals.findIndex(m=>m.id===(restore||p.earthPhoto))
    if(pos>=0){
      show(meals[pos].id,shops.get(meals[pos].id),true)
      if(restore)requestAnimationFrame(()=>{if(el.isConnected&&current().p===p)choose(pos,true,0,true)})
    }
    return {layout,refresh,reset,start,
      focus:id=>choose(meals.findIndex(meal=>meal.id===id),true,0,true),
      open:()=>journal.openAlbum(active),step:dir=>step(active,dir),
      has:dir=>!!meals[active+dir]}
  }
  return {attach}
})()
