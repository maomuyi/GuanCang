// A plate is a whole recommended set, keyed by its exact plan. Its picture
// is shared between the cover and the detail. Single dishes keep their art.
const plating=(()=>{
  const covers={
    river:['#ffe4d6','#ffb896'],gallery:['#ffebda','#ffbe90'],orchard:['#e5eed7','#bbd48c'],
    square:['#fff1ce','#ffc76a'],sushi:['#e7e5ff','#b6b6ee']
  }
  const day=()=>s.appearance!=='cinema'
  function tone(){
    const id=current().id
    const bright=day() && !['X03','X04','D02','T05','G01','X05','H03'].includes(id) &&
      !(id==='H01' && current().p.state) && !(id==='S01' && current().p.showMap)
    document.documentElement.dataset.skin=bright?'day':'night'
    document.documentElement.dataset.appearance=day()?'day':'night'
  }
  function statusLight(){
    const root=document.documentElement
    const modal=document.querySelector('dialog[open]')
    if(modal && (modal===assistant || modal.querySelector('.menu-viewer,.presenter')))return false
    // With a side rail the status area sits over navigation, not the cover.
    if(root.dataset.rail==='full'||root.dataset.rail==='compact')return root.dataset.skin==='day'
    const cover=document.body.matches('.cinema') && document.querySelector('#app .marquee')
    if(cover){
      // At the top of the light homepage the status area is above the photo.
      // Use white only while the photo itself scrolls underneath the clock.
      const {top,bottom}=cover.getBoundingClientRect()
      return root.dataset.skin==='day' && (top>48 || bottom<48)
    }
    if(document.body.matches('.cinema') && document.querySelector('#app .spotlights')){
      const cost=document.querySelector('.plated[aria-hidden=false] .set-cost')
      return root.dataset.skin==='day' && (!!root.dataset.edge || cost?.getBoundingClientRect().top<20)
    }
    if(root.dataset.skin==='day' && document.querySelector('#app .set-order'))return true
    if(root.dataset.skin==='day' && !root.dataset.edge && document.body.dataset.screen==='M01'){
      const cover=document.querySelector('#app .profile-hero')
      if(cover && cover.getBoundingClientRect().bottom>48)return false
    }
    return root.dataset.skin==='day' && !document.body.matches('.exploring') &&
      (!document.body.matches('.has-cover:not(.past-cover)') || !!root.dataset.edge)
  }
  let status
  const chrome=()=>{
    document.querySelector('#app .spotlights')?.classList.toggle('scrolled',scrollY>2)
    const light=statusLight()
    if(light===status)return
    status=light
    document.documentElement.dataset.bars=light?'dark':'light'
    motion.edgeState()
  }
  const updates=new MutationObserver(chrome)
  updates.observe(document.body,{attributes:true,attributeFilter:['class']})
  for(const dialog of document.querySelectorAll('dialog'))updates.observe(dialog,{attributes:true,attributeFilter:['open']})
  window.addEventListener('enjoy-layout',chrome)
  let profileFrame=0
  window.addEventListener('scroll',()=>{
    if(profileFrame || !['M01','H01'].includes(document.body.dataset.screen))return
    profileFrame=requestAnimationFrame(()=>{profileFrame=0;chrome()})
  },{passive:true})
  function select(value){
    const next=value==='cinema'?'cinema':'day'
    if(next===s.appearance)return
    const prior=document.querySelector('.appearance-picker [aria-pressed=true] .look-sample')?.getBoundingClientRect()
    s.appearance=next
    // Keep live drafts, focus and photo zoom when only the palette changes.
    if(['H01','H07','T01','T02','T03','T06','M04'].includes(current().id))render()
    else{tone();chrome();save();requestAnimationFrame(()=>scanLens.sync())}
    if(prior)finishingTouches.theme(prior)
    motion.edgeState()
  }
  const colors=plan=>{
    const [base,accent]=covers[plan.id]||['#e8e8e6','#cfcfcd']
    return '--meal-tint:'+base+';--meal-wash:'+accent
  }
  function art(plan,first,alternative){
    const grouped=!alternative && !!covers[plan.id]
    const src=grouped?'images/meal-'+plan.id+'.webp':alternative?.src||plan.cover.img
    return '<span class="set-photo'+(grouped?'':' single')+'" data-meal-image="'+plan.id+'"><img alt="" src="'+
      esc(src)+'" draggable="false" '+(first?'fetchpriority="high"':'decoding="async"')+'></span>'
  }
  function slide(plan,first,action,wish,amount){
    const label=t(...plan.label)
    const detail=t(...plan.location)+' · '+t(...plan.line)
    return '<article class="spotlight plated" data-idea="'+plan.id+'" style="'+colors(plan)+'" aria-label="'+esc(name(plan.v))+'">'+
      '<button class="spotlight-art" type="button" tabindex="-1" aria-hidden="true" onclick="'+esc(action)+'">'+
        art(plan,first)+'<span class="meal-surface"></span><span class="meal-grip"></span><span class="meal-pull-zone"></span><span class="feature-still"><img alt="" draggable="false" src="'+esc(plan.cover.img)+
        '" '+(first?'fetchpriority="high"':'decoding="async"')+'></span></button>'+
      '<div class="spotlight-info">'+
        '<div class="set-title"><div><h2>'+esc(label)+'</h2><p>'+esc(detail)+'</p></div>'+wish+'</div>'+
        '<div class="set-cost"><span>'+plan.rows.length+t(' 道菜',' dishes')+'</span><strong>'+amount+'</strong></div>'+
        '<div class="spotlight-actions">'+btn(t('查看双人搭配','Meal for two')+icon('next'),action,'tonight-main')+'</div>'+
      '</div></article>'
  }
  function mast(plan,image,compact,place){
    return '<div class="set-mast" style="'+colors(plan)+'">'+
      '<div class="meal-cover">'+art(plan,true,compact?image:null)+'</div><div class="set-details">'+
      '<h2>'+esc(t(...plan.label))+'</h2>'+
      '<button class="meal-address" aria-description="'+esc(plan.v.address)+'" onclick="'+esc('venueMapLinks('+arg(plan.v.id)+')')+'">'+
        '<span>'+esc(place)+'</span>'+icon('next')+'</button></div></div>'
  }
  function matchTable(a){
    if(!day() || !a?.featuredMeal || a.guestView || !covers[a.featuredMeal])return
    const config=tonight.plans.find(p=>p.id===a.featuredMeal && p.venue===a.store)
    if(!config || !a.items.length)return
    const exact=config.items.length===a.items.length && config.items.every(([en,,spec])=>a.items.some(item=>{
      const current=dish(item.dish)
      return current?.store===a.store && current.en===en &&
        (spec==null || current.spec===spec)
    }))
    if(exact)return config
    const alternate=cinema.mealArt(a)
    return alternate?{...config,alternate}:null
  }
  function tableMast(plan,title,subtitle,actions,css){
    return '<header class="set-order '+css+'" style="'+colors(plan)+'" data-cover>'+
      art(plan,true,plan.alternate)+'<div class="set-caption"><h2>'+esc(title)+'</h2>'+
      (subtitle?'<span class="set-status">'+esc(subtitle)+'</span>':'')+actions+'</div></header>'
  }
  // Each slide owns its title, price, wish button and food. Only the
  // cover moves the full distance while the foreground tracks the finger.
  function paint(strip){
    if(!strip || !strip.clientWidth)return
    const width=strip.clientWidth,now=strip.scrollLeft/width
    const left=strip.scrollLeft
    if(!day()){
      for(const [i,el] of [...strip.children].entries()){
        const offset=Math.max(-1,Math.min(1,now-i))
        if(el._displacement===offset)continue
        el._displacement=offset
        el.style.setProperty('--drift',offset*22+'%')
      }
      return
    }
    const swap=Math.min(strip.children.length-1,Math.max(0,Math.round(now)))
    const tint=i=>strip.children[i]?.style.getPropertyValue('--meal-tint')
    const low=Math.floor(now),high=Math.ceil(now),first=tint(low),last=tint(high)
    const shade=first&&last&&first!==last?'color-mix(in srgb,'+first+','+last+' '+((now-low)*100).toFixed(1)+'%)':tint(swap)
    if(shade)strip.style.setProperty('--ambient',shade)
    for(let i=0;i<strip.children.length;i++){
      const el=strip.children[i]
      const d=Math.max(-1,Math.min(1,i-now))
      // Keep the call to action still even when a touch scroll is halfway
      // between slides. Each button still belongs to its own restaurant.
      const pin=Math.min(width,Math.max(-width,left-i*width))
      if(el._reduced===motion.reduce.matches && el._displacement===d && el._pin===pin && el.style.getPropertyValue('--pin'))continue
      el._reduced=motion.reduce.matches
      el._displacement=d
      el._pin=pin
      el.style.setProperty('--pin',pin+'px')
      el.style.setProperty('--offset',motion.reduce.matches?'0':String(d))
      el.style.setProperty('--travel',String(Math.abs(d)))
    }
  }
  let drag,blockTap=0,moveAnimation
  // Details reached from a recommendation can move through that same set.
  // Quantities are local to each meal and never written to a different table.
  const edits=new WeakMap()
  let outgoing
  function depart(plate,direction){
    outgoing?.remove()
    if(!plate || motion.reduce.matches)return
    const r=plate.getBoundingClientRect()
    const copy=figures.copy(plate)
    copy.classList.add('meal-flight')
    copy.setAttribute('aria-hidden','true')
    copy.style.cssText='left:'+r.x+'px;top:'+r.y+'px;width:'+r.width+'px;height:'+r.height+'px'
    document.body.append(copy)
    outgoing=copy
    const finish=()=>{copy.remove();if(outgoing===copy)outgoing=null}
    const turn=copy.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-direction*63)+'px) rotate('+(-direction*8)+'deg) scale(.78)'}],
      {duration:185,easing:'ease-out',fill:'both'})
    turn.finished.then(finish,finish)
  }
  function browse(direction,previous){
    const entry=current(),parent=historyV2.at(-2)
    if(entry.id!=='H07'||parent?.id!=='H01'||parent.p.state||experience.topDialog()||!day())return
    const list=tonight.featured(parent.p.slot)
    const index=list.findIndex(x=>x.id===entry.p.idea)
    const next=list[index+direction]
    if(index<0||!next)return
    depart(previous || detailPlate(),direction)
    if(!edits.has(entry))edits.set(entry,new Map())
    const history=edits.get(entry)
    history.set(entry.p.idea,entry.p)
    entry.p=history.get(next.id)||{idea:next.id}
    parent.p.focus=next.id
    render(0)
    document.getElementById('announcement').textContent=t(...next.label)+' · '+t(...next.line)
    if(!motion.reduce.matches){
      const photo=detailPlate()
      photo?.animate([{opacity:.2,transform:'translateX('+direction*63+'px) rotate('+direction*6+'deg) scale(.84)'},{opacity:1,transform:'none'}],
        {duration:365,easing:'cubic-bezier(.16,.76,.26,1)'})
      for(const el of document.querySelectorAll('.set-details,.meal-items,.meal-total')){
        el.animate([{opacity:.24,transform:'translateX('+direction*22+'px)'},{opacity:1,transform:'none'}],{duration:290,easing:'ease-out'})
      }
    }
  }
  const homePlate=()=>document.querySelector('.spotlight[aria-hidden=false] .set-photo')
  const detailPlate=()=>document.querySelector('.set-mast .set-photo')
  function freeze(){
    if(!day() || motion.reduce.matches || document.hidden)return
    const el=homePlate()||detailPlate()
    if(!el)return
    const r=el.getBoundingClientRect()
    const src=el.querySelector('img')
    if(!src?.complete || !r.width || r.bottom<10 || r.top>innerHeight)return
    const slide=el.closest('.spotlight')
    const frame={r,src:src.getAttribute('src'),id:el.dataset.mealImage,home:!!slide}
    if(!['duoOpen','duoTurn'].includes(document.documentElement.dataset.device)){
      if(slide){
        frame.photo=slide.querySelector('.feature-still img')?.getAttribute('src')
        frame.top=slide.querySelector('.set-cost').getBoundingClientRect().top
        frame.start=slide.closest('.spotlights').getBoundingClientRect().bottom
      }else if(!current().p.arranging && !current().p.portions){
        frame.listTop=document.querySelector('.meal-feature>.meal-items')?.getBoundingClientRect().top
      }
    }
    return frame
  }
  function connect(source){
    if(!source||motion.reduce.matches||!day())return
    const destination=source.home?detailPlate():homePlate()
    if(!destination || destination.dataset.mealImage!==source.id ||
       destination.querySelector('img')?.getAttribute('src')!==source.src)return
    const a=source.r,b=destination.getBoundingClientRect()
    if(!b.width || !b.height || !a.width || !a.height || b.top>=innerHeight)return
    const x=a.x+a.width/2-b.x-b.width/2,
      y=a.y+a.height/2-b.y-b.height/2
    const width=Math.max(a.width,b.width),height=Math.max(a.height,b.height)
    if(width>innerWidth*2 || height>innerHeight*2)return
    const rect=destination.closest('.set-mast')
    const origin=figures.copy(destination)
    origin.classList.add('meal-flight')
    // Rasterize at the larger endpoint. Scaling up a 110pt header image
    // would blur the plate for most of the journey.
    Object.assign(origin.style,{width:width+'px',height:height+'px',
      top:(b.y+(b.height-height)/2)+'px',left:(b.x+(b.width-width)/2)+'px'})
    origin.setAttribute('aria-hidden','true')
    document.body.append(origin)
    destination.style.visibility='hidden'
    // If the user taps Adjust mid-flight, finish the entire transition.
    // Otherwise the new quantity controls inherit the moving list's offset.
    const linked=[]
    let sheet,sky
    let ended=false
    const finish=()=>{
      if(ended)return
      ended=true
      for(const animation of linked)animation?.cancel()
      origin.remove()
      sheet?.remove()
      sky?.remove()
      destination.style.removeProperty('visibility')
      if(moveAnimation===finish)moveAnimation=null
    }
    moveAnimation=finish
    const duration=source.home?386:340
    const travel={duration,easing:'cubic-bezier(.2,.76,.2,1)',fill:'both'}
    const path=origin.animate([
      {transform:'translate3d('+x+'px,'+y+'px,0) scale('+a.width/width+')'},
      {transform:'translate3d(0,0,0) scale('+b.width/width+')'}
    ],travel)
    linked.push(path)
    path.finished.then(finish,finish)
    const caption=destination.closest('.spotlight')?.querySelector('.set-title') || rect?.querySelector('.set-details')
    linked.push(caption?.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],
      {duration:245,delay:128,easing:'ease-out',fill:'backwards'}))
    if(rect){
      const items=document.querySelector('.meal-feature>.meal-items')
      const carry=source.previewTop!=null && items
      const lift=items?(source.previewTop??source.start??0)-items.getBoundingClientRect().top:0
      if(source.photo && source.top>0){
        // Keep the photograph visible above the rising sheet, then let its
        // last strip pass behind the incoming toolbar.
        sky=scenery(source.photo,source.id,rect.getBoundingClientRect())
        linked.push(sky.animate([
          {clipPath:'inset(0 0 '+(sky.offsetHeight-source.top)+'px)',opacity:1},
          {clipPath:'inset(0 0 100%)',opacity:0}
        ],travel))
      }
      for(const el of document.querySelectorAll('.meal-feature>:is(.sheet-grip-meal,.meal-items,.meal-total,small,.meal-actions)')){
        const action=el.classList.contains('meal-actions')
        linked.push(el.animate([
          {opacity:carry && !action?1:0,translate:'0 '+(action?24:Math.max(-80,lift || 58))+'px'},
          {opacity:1,translate:'0 0'}
        ],{...travel,duration:action?265:duration,delay:action?70:0}))
      }
    }else if(source.listTop!=null && source.listTop<innerHeight){
      const slide=destination.closest('.plated')
      const strip=slide?.closest('.spotlights')
      if(!strip)return
      sheet=preview(strip)
      if(!sheet)return
      sheet.classList.add('returning')
      const lift=source.listTop-sheet.querySelector('.meal-items').getBoundingClientRect().top
      const offset='0 '+Math.min(0,lift)+'px'
      // Reuse the same inert menu rows on the way back. They leave from
      // their actual drag position while the live home controls take over.
      const end=innerHeight-sheet.getBoundingClientRect().top+6
      linked.push(sheet.animate([{translate:offset},{translate:'0 '+Math.max(0,end)+'px'}],
        {...travel,easing:'cubic-bezier(.36,.04,.4,.97)'}))
      for(const el of slide.querySelectorAll('.set-cost,.spotlight-actions,.meal-surface,.meal-grip')){
        linked.push(el.animate([{translate:offset},{translate:'0 0'}],travel))
      }
      linked.push(slide.querySelector('.feature-still').animate([{opacity:.68,scale:'1.06'},{opacity:1,scale:'1'}],travel))
    }
  }
  function scenery(src,id,box){
    const panel=document.createElement('div')
    panel.className='meal-scenery'
    panel.setAttribute('aria-hidden','true')
    panel.style.left=box.left+'px'
    panel.style.width=box.width+'px'
    const img=document.createElement('img')
    img.src=src
    img.alt=''
    panel.dataset.idea=id
    panel.append(img)
    document.body.append(panel)
    return panel
  }
  let origin,carried
  function before(){
    moveAnimation?.()
    origin=carried || freeze()
    carried=null
  }
  function after(){
    const frame=origin
    origin=null
    if(frame)connect(frame)
    chrome()
  }
  function preview(strip){
    const details=tonight.peek(strip.dataset.active)
    if(!details)return
    const panel=document.createElement('aside')
    panel.inert=true
    panel.className='meal-peek'
    panel.setAttribute('aria-hidden','true')
    panel.innerHTML='<div class="sheet-grip-meal"></div><div class="meal-items">'+details+'</div>'
    const rect=strip.getBoundingClientRect()
    const wide=['duoTurn','duoOpen'].includes(document.documentElement.dataset.device)
    const w=Math.min(rect.width,wide?rect.width*.55:760)
    if(!wide){
      panel.classList.add('attached')
      panel.style.top=(rect.bottom-1)+'px'
    }
    panel.style.width=w+'px'
    panel.style.left=(rect.left+(rect.width-w)*(wide?1:.5))+'px'
    document.getElementById('app').append(panel)
    return panel
  }
  function pull(gesture,dy){
    if(motion.reduce.matches)return
    const {plate,strip,node}=gesture
    const value=strip?Math.min(0,dy):Math.max(0,dy)
    const distance=Math.min(innerHeight*.5,Math.abs(value))
    const fraction=Math.min(1,distance/Math.min(285,innerHeight*.44))
    plate?.style.setProperty('--pull',String(strip?-fraction:fraction))
    node.style.setProperty('--unfold',String(fraction))
    if(strip){
      if(!gesture.peek && distance>=12)gesture.peek=preview(strip)
      if(gesture.peek){
        const joined=gesture.peek.classList.contains('attached')
        if(joined){
          // The drawer begins at the bottom of the existing meal, so the
          // user's finger moves the card and the first row by the same amount.
          if(gesture.limit==null)gesture.limit=Math.max(0,node.querySelector('.set-cost').getBoundingClientRect().top-
            document.querySelector('.tonight-top').getBoundingClientRect().bottom-28)
          const rise=Math.min(gesture.limit,distance)
          node.style.setProperty('--rise',-rise+'px')
          gesture.peek.style.translate='0 '+(-rise)+'px'
          gesture.peek.style.setProperty('--reveal',String(Math.min(1,Math.max(0,(distance-12)/54))))
        }else gesture.peek.style.translate='0 -'+distance+'px'
      }
    }else{
      const feature=node.closest('.meal-feature')
      feature?.style.setProperty('--fall',distance*.82+'px')
      const parent=historyV2.at(-2)
      if(!feature || parent?.id!=='H01' || parent.p.state || ['duoTurn','duoOpen'].includes(document.documentElement.dataset.device))return
      const mast=feature.querySelector('.set-mast')
      if(!gesture.sky && distance>5){
        const idea=current().p.idea
        const config=tonight.plans.find(x=>x.id===idea)
        const image=config && tonight.resolve(config)?.cover.img
        if(!image)return
        gesture.sky=scenery(image,idea,mast.getBoundingClientRect())
        gesture.sky.style.zIndex='1'
        gesture.sky.style.top=mast.getBoundingClientRect().top+'px'
        gesture.sky.style.position='fixed'
      }
      if(gesture.sky){
        const offset=distance*.82
        plate?.style.removeProperty('--pull')
        feature.style.setProperty('--mast-slide',offset+'px')
        gesture.sky.style.clipPath='inset(0 0 calc(100% - '+offset+'px))'
      }
    }
  }
  function release(settle=true){
    if(!drag)return
    const {strip,plate,node,axis,peek}=drag
    const interrupted=settle && plate && axis==='y' && !motion.reduce.matches && plate.isConnected
    const at=interrupted && !strip && getComputedStyle(plate).transform
    if(strip && axis==='x')strip.style.removeProperty('scroll-snap-type')
    if(plate){
      plate.style.removeProperty('--pull')
      plate.style.removeProperty('translate')
    }
    if(peek){
      if(settle && peek.isConnected && !motion.reduce.matches){
        peek.classList.add('returning')
        const end=peek.classList.contains('attached')?Math.max(0,innerHeight-parseFloat(peek.style.top)+4):0
        const exit=peek.animate([{translate:peek.style.translate},{translate:'0 '+end+'px'}],
          {duration:205,easing:'cubic-bezier(.27,.1,.38,.96)',fill:'both'})
        exit.finished.then(()=>peek.remove(),()=>peek.remove())
      }else peek.remove()
    }
    const feature=node.closest('.meal-feature')
    if(feature && interrupted){
      for(const el of feature.children){
        const pos=getComputedStyle(el).translate
        if(pos!=='none')el.animate([{translate:pos},{translate:'0 0'}],{duration:218,easing:'ease-out'})
      }
    }
    if(drag.sky){
      const cover=drag.sky
      if(interrupted){
        const leave=cover.animate([{clipPath:cover.style.clipPath},{clipPath:'inset(0 0 100%)'}],{duration:218,easing:'ease-out'})
        leave.finished.then(()=>cover.remove(),()=>cover.remove())
      }else cover.remove()
    }
    feature?.style.removeProperty('--fall')
    feature?.style.removeProperty('--mast-slide')
    node.style.removeProperty('--rise')
    node.style.removeProperty('--unfold')
    node.style.removeProperty('--nudge')
    node.classList.remove('pulling','lifting')
    if(at)plate.animate([{transform:at},{transform:'none'}],{duration:235,easing:'cubic-bezier(.14,.87,.25,1)'})
    drag=null
  }
  document.addEventListener('pointerdown',event=>{
    moveAnimation?.()
    outgoing?.remove()
    release()
    if(event.isPrimary)blockTap=0
    if((!day() && event.pointerType!=='mouse') || !event.isPrimary || event.button!==0 || event.clientX<22 || experience.topDialog() ||
        event.target.closest('dialog, #page-controls, #rail-tools, .tonight-save'))return
    const node=event.target.closest('.spotlight,.set-mast,.sheet-grip-meal')
    if(!node)return
    const strip=node.closest('.spotlights'),plate=strip?homePlate():detailPlate()
    if(strip?._settling)tonight.stopMove(strip)
    drag={node,strip,plate,page:current(),id:event.pointerId,x:event.clientX,y:event.clientY,
      started:event.timeStamp,left:strip?.scrollLeft}
  },{passive:true})
  document.addEventListener('selectstart',event=>{if(drag)event.preventDefault()})
  document.addEventListener('dragstart',event=>{if(drag?.strip)event.preventDefault()})
  document.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id||drag.page!==current())return
    const {strip,plate,node}=drag
    if(!node.isConnected)return release(false)
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y
    if(!drag.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<8)return
      if(!strip && node.matches('.set-mast') && Math.abs(dx)>Math.abs(dy)*1.3)drag.axis='meal'
      else if(strip && Math.abs(dx)>Math.abs(dy)*1.12){
        drag.axis='x'
        strip.style.scrollSnapType='none'
      }else if(day() && Math.abs(dy)>Math.abs(dx)*1.24 && scrollY<=2 && (strip?dy<0:dy>0&&historyV2.length>1)){
        drag.axis='y'
      }else return release()
      if(node.hasPointerCapture?.(event.pointerId)===false){
        try{node.setPointerCapture(event.pointerId)}catch{}
      }
      node.classList.add('pulling')
      node.classList.toggle('lifting',drag.axis==='y')
    }
    if(drag.axis==='x'){
      strip.scrollLeft=drag.left-dx
      tonight.changed(strip)
    }
    else if(drag.axis==='meal'){
      if(!motion.reduce.matches){
        const amount=Math.max(-46,Math.min(46,dx*.31))
        plate?.style.setProperty('translate',amount+'px 0')
        node.style.setProperty('--nudge',amount*.66+'px')
      }
    }else pull(drag,dy)
  },{passive:true})
  document.addEventListener('pointerup',event=>{
    if(drag?.id!==event.pointerId)return
    const {strip,page,node,axis,x,y,started,left,plate,peek}=drag
    const dx=event.clientX-x,dy=event.clientY-y,elapsed=Math.max(1,event.timeStamp-started)
    if(axis)blockTap=performance.now()+290
    const vertical=axis==='y' && page===current() && Math.abs(dy)>Math.max(45,Math.min(98,elapsed*.18)) &&
      (strip?dy<0:dy>0&&historyV2.length>1)
    // Measure before clearing the user's drag, so the transition starts
    // exactly at the release position, in either direction.
    if(vertical){
      carried=freeze()
      if(peek && carried)carried.previewTop=peek.querySelector('.meal-items').getBoundingClientRect().top
    }
    release(!vertical)
    if(page!==current())return
    if(axis==='meal'){
      if(Math.abs(dx)>47 && Math.abs(dx)>1.25*Math.abs(dy))browse(dx<0?1:-1,plate)
    }else if(axis==='x'){
      const base=Math.round(left/strip.clientWidth)
      const offset=Math.abs(dx)>Math.min(100,.16*strip.clientWidth) || Math.abs(dx/elapsed)>.4 ? -Math.sign(dx):0
      tonight.move(Math.min(strip.children.length-1,Math.max(0,base+offset)))
    }else if(vertical){
      if(strip)go('H07',{idea:strip.dataset.active||node.dataset.idea})
      else back()
      carried=null
    }
  },{passive:true})
  document.addEventListener('pointercancel',release,{passive:true})
  document.addEventListener('click',event=>{
    if(event.detail && performance.now()<blockTap && event.target.closest('.spotlights,.set-mast,.sheet-grip-meal')){
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  },true)
  window.addEventListener('enjoy-layout',interrupt)
  function interrupt(){
    moveAnimation?.()
    outgoing?.remove()
    release(false)
  }
  document.addEventListener('visibilitychange',interrupt)
  motion.reduce.addEventListener('change',interrupt)
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.isComposing || experience.topDialog() ||
        !['ArrowLeft','ArrowRight'].includes(e.key) || e.target.closest('input,textarea,button,select,dialog,[contenteditable]'))return
    const step=e.key==='ArrowLeft'?-1:1
    if(current().id==='H07')browse(step)
    if(current().id==='H01' && scrollY<45 && !current().p.state){
      const strip=document.querySelector('.spotlights')
      if(strip){e.preventDefault();tonight.move(Math.round(strip.scrollLeft/strip.clientWidth)+step)}
    }
  })
  return {day,tone,statusLight,matchTable,tableMast,select,art,slide,mast,paint,before,after}
})()
