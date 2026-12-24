// Synchronous navigation: the new controls are live immediately. Only a
// matching image can cross a route boundary, never a snapshot of a page.
const transitions=(()=>{
  const root=document.documentElement
  const app=document.getElementById('app')
  const reduce=motion.reduce
  const blocked=()=>reduce.matches || document.hidden
  const routes=new WeakMap()
  const running=new Set()
  const ease='cubic-bezier(.2,.78,.2,1)'
  let last,depth=0,click,flight,pending
  const onScreen=r=>r.width>24 && r.height>24 && r.left>=-1 && r.right<=innerWidth+1 &&
    r.top>=-3 && r.bottom<=innerHeight+2
  function animate(el,keys,ms,delay=0){
    if(blocked() || !el?.isConnected)return
    const a=el.animate(keys,{duration:ms,easing:ease,delay,fill:'backwards'})
    running.add(a)
    const done=()=>running.delete(a)
    a.finished.then(done,done)
    return a
  }
  function stop(){
    flight?.remove()
    for(const a of running)a.cancel()
    running.clear()
  }
  function picture(button){
    return button?.querySelector('img') ||
      button?.closest('.m-dish,.venue,.wish-row,.film-tile,.meal-item,.order-line,.saved-entry')?.querySelector('img')
  }
  function cover(){
    return app.querySelector('.set-mast .set-photo img,.visit-cover .visit-picture img,[data-cover] img')
  }
  function measure(img,source){
    if(!img)return
    const src=img.currentSrc||img.src
    if(!img.naturalWidth && (!source || source.src!==src))return
    const r=img.getBoundingClientRect()
    if(!onScreen(r))return
    const css=getComputedStyle(img)
    const container=img.closest('.salon-print,.cover-art,.m-pic,.collection-pic,.poster-art,.meal-picture,.m-hero,.picture-open')
    const radius=parseFloat(css.borderTopLeftRadius) || (container && parseFloat(getComputedStyle(container).borderTopLeftRadius)) || 0
    const [x,y]=css.objectPosition.split(' ').map(v=>v.endsWith('%')?parseFloat(v)/100:.5)
    return {src,x:r.left,y:r.top,w:r.width,h:r.height,radius,
      fx:x,fy:y,fit:css.objectFit,iw:img.naturalWidth||source.iw,ih:img.naturalHeight||source.ih}
  }
  document.addEventListener('click',event=>{
    click=null
    if(blocked())return
    const button=event.target.closest('#app button')
    if(!button)return
    const token=click={button}
    setTimeout(()=>{if(click===token)click=null},0)
  },true)

  // Crop the full-resolution photograph at the source and destination.
  // A single uniform scale preserves the plate's shape, including on Duo.
  function frame(r){
    const scale=(r.fit==='contain'?Math.min:Math.max)(r.w/r.iw,r.h/r.ih)
    const left=(r.iw*scale-r.w)*r.fx,top=(r.ih*scale-r.h)*r.fy
    const cut=[top,r.iw*scale-r.w-left,r.ih*scale-r.h-top,left].map(n=>Math.max(0,n/scale)+'px')
    return {transform:'translate3d('+(r.x-left)+'px,'+(r.y-top)+'px,0) scale('+scale+')',
      clipPath:'inset('+cut.join(' ')+' round '+r.radius/scale+'px)'}
  }
  function carry(a,b,img,back){
    if(!a || !b || a.src!==b.src || a.fit!==b.fit || !['cover','contain'].includes(a.fit))return false
    if(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.w-b.w)+Math.abs(a.h-b.h)<10)return false
    // Full-bleed covers can move in their own masking container. This
    // leaves live labels, controls and the status bar above the image.
    if(Math.abs(a.x-b.x)<3 && Math.abs(a.w-b.w)<6 && Math.abs(a.y-b.y)<12){
      const scale=Math.max(1,a.h/b.h)
      animate(img,[{scale:String(Math.max(1.045,scale)),translate:'0 '+Math.min(0,(a.h-b.h)*.32)+'px'},
        {scale:'1',translate:'0 0'}],back?285:345)
      return true
    }
    const size=Math.max(a.w,b.w)/a.iw
    if(size*a.ih>innerHeight*4 || Math.max(a.iw,a.ih)>6000)return false
    const copy=document.createElement('img')
    copy.className='route-photo'
    copy.alt=''
    copy.setAttribute('aria-hidden','true')
    copy.src=a.src
    copy.style.width=a.iw+'px'
    copy.style.height=a.ih+'px'
    document.body.append(copy)
    const duration=back?305:365
    const path=animate(copy,[frame(a),frame(b)],duration)
    // The destination takes over only once the two crops coincide. Do not
    // show a second, full-size copy of the dish behind the moving one.
    const mask=img.closest('.m-hero,.poster-art,.visit-picture')
    if(!back && mask)animate(mask,[{backgroundColor:'#2c2320'},{backgroundColor:'#2c2320'}],duration)
    animate(img,[{opacity:0},{opacity:0,offset:.81},{opacity:1,offset:.966},{opacity:1}],duration)
    const finish=copy.animate([{opacity:1},{opacity:1,offset:.52},{opacity:0,offset:.89},{opacity:0}],{duration,fill:'both'})
    const job=flight={a,b,path,y:scrollY,remove(){
      copy.remove()
      finish.cancel()
      if(flight===job)flight=null
    }}
    path.finished.then(job.remove,job.remove)
    return true
  }
  function liveRect(){
    if(!flight)return
    const {a,b,path}=flight
    const t=path.effect.getComputedTiming().progress ?? 1
    const mid={...a}
    for(const key of ['x','y','w','h','radius','fx','fy'])mid[key]+=t*(b[key]-a[key])
    return mid
  }
  // A menu tab, another dish and an edited field do not constitute the
  // same change. Leave the form and its keyboard still during edits.
  let section
  function sectionOf(entry){
    const {id,p}=entry
    if(id==='D01')return ['menu','details','history'].indexOf(p.tab||'menu')
    if(id==='S01')return ['eaten','want','plans'].indexOf(p.shelf||'eaten')
    if(id==='D03')return p.dish
    if(id==='S03')return p.meal
    if(id==='M04')return s.appearance||'day'
  }
  function changeSection({next,was,now,previousPhoto}){
    const {id,p}=next
    if(id==='M04'){
      const card=app.querySelector('.appearance-picker [aria-pressed=true] .look-sample')
      animate(card,[{scale:'.966'},{scale:'1'}],215)
      return
    }
    if(id==='D03' || id==='S03'){
      const order=(id==='D03'?p.reel:p.sequence)||[]
      if(!order.includes(was) || !order.includes(now))return
      const delta=order.indexOf(now)-order.indexOf(was)
      const dir=order.length>2 && Math.abs(delta)===order.length-1?-Math.sign(delta):Math.sign(delta)
      const photo=cover()
      // A specification change can keep the same photo; avoid panning it again.
      if(photo && photo.src!==previousPhoto){
        animate(photo,[{transform:'translateX('+dir*4+'%) scale(1.10)',opacity:.76},
          {transform:'translateX(0) scale(1)',opacity:1}],305)
        const heading=app.querySelector('.dish-heading,.visit-heading')
        animate(heading,[{translate:dir*10+'px 0',opacity:.55},{translate:'0 0',opacity:1}],225)
      }
      return
    }
    const dir=Math.sign(now-was)
    const tab=app.querySelector('.m-tabs [aria-selected=true],.list-tabs .on')
    if(!tab || !dir)return
    const elements=id==='D01' ? '.m-view>.m-tabs ~ :not(.m-dock,.sticky)' :
      '.list-tabs ~ :not(.m-dock,.sticky,.mapbox)'
    const parts=[...app.querySelectorAll(elements)].slice(0,6)
    for(const part of parts)animate(part,[{translate:dir*13+'px 0',opacity:.66},{translate:'0 0',opacity:1}],240)
  }
  function before(){
    const next=current()
    pending=null
    const was=section
    section=sectionOf(next)
    if(next===last){
      if(section!==was && !blocked()){
        stop()
        pending={next,was,now:section,within:true,previousPhoto:cover()?.src}
      }
      return
    }
    endEdge(false)
    const prior=last,back=historyV2.length<depth
    const lateral=depth===1 && historyV2.length===1
    depth=historyV2.length
    last=next
    const mid=liveRect()
    stop()
    stopFolds()
    if(!prior || blocked() || prior.p.processing || next.p.processing)return
    // The home drawer owns its plate and its finger-following transition.
    if(plating.day() && ((prior.id==='H01' && next.id==='H07') ||
        (prior.id==='H07' && next.id==='H01')) && !prior.p.state && !next.p.state)return
    if(document.querySelector('.scan-optics') || ['X03','X04'].includes(prior.id) && next.id==='D01')return
    pending={prior,next,back,lateral}
    if(premieres.connects(prior,next,back)){
      pending.feature=premieres.origin(back)
      if(pending.feature)return
    }
    if(lateral)return
    if(back){
      const link=routes.get(prior)
      if(link?.parent===next){
        pending.link=link
        pending.source=mid || measure(cover())
      }
    }else if(historyV2.at(-2)===prior && click?.button.isConnected){
      const button=click.button
      const source=measure(picture(button))
      if(source){
        const header=measure(cover())
        // The menu and its signature dish can share a cover. Keep it in
        // place rather than showing a second copy on top of the first.
        const sameCover=header?.src===source.src && header.w>source.w*1.3
        routes.set(next,{parent:prior,sameCover,action:button.getAttribute('onclick'),
          index:Array.prototype.indexOf.call(app.querySelectorAll('button'),button)})
        pending.source=mid?.src===source.src?mid:sameCover?header:source
      }
    }
  }
  function after(){
    updateEdge()
    const job=pending
    pending=null
    if(!job || job.next!==current() || blocked())return
    if(job.within)return changeSection(job)
    const {prior,next,back,lateral,source,link}=job
    if(job.feature)return premieres.land(job.feature)
    let shared=false
    if(source){
      const trigger=link && app.querySelectorAll('button')[link.index]
      const target=back && !link.sameCover ? trigger && trigger.getAttribute('onclick')===link.action && picture(trigger) : cover()
      if(target)shared=carry(source,measure(target,source),target,back)
    }
    const duration=shared?310:lateral?190:back?215:260
    // Fixed toolbars and restored scroll positions are never transformed
    // with a long document. An incoming page and its dock settle separately.
    const dx=back?-14:20
    const dock=app.querySelector('.m-dock,.d-bar,.sticky,.filter-apply')
    const from={opacity:shared ? .88 : lateral ? .8 : .74}
    if(!scrollY && !shared && !lateral && !dock && !document.body.matches('.exploring') && !['D02','X03','X04','X05','T05'].includes(next.id))
      from.translate=dx+'px 0'
    const end=from.translate?{opacity:1,translate:'0 0'}:{opacity:1}
    animate(app,[from,end],duration)
    if(lateral){
      const header=app.querySelector('.cinema-title,.visit-head,.tonight-top,.feed-head')
      const sign=tabs.indexOf(next.id)>tabs.indexOf(prior.id)?1:-1
      animate(header,[{translate:sign*10+'px 0'},{translate:'0 0'}],duration)
    }else if(!back){
      const caption=app.querySelector('.dish-heading,.visit-heading,.venue-heading h2,.poster h2')
      animate(caption,[{translate:'0 9px',opacity:.46},{translate:'0 0',opacity:1}],230,shared?60:10)
      animate(dock,[{opacity:.86},{opacity:1}],160)
    }
  }
  window.addEventListener('resize',stop)
  window.addEventListener('enjoy-layout',stop)
  document.addEventListener('visibilitychange',stop)
  reduce.addEventListener('change',stop)
  window.addEventListener('scroll',()=>{if(flight && Math.abs(flight.y-scrollY)>1)stop()},{passive:true})
  // Keep the native <summary> activation, focus, aria state and toggle
  // handlers. Measure only the tapped group, never every row in a form.
  const folds=new Map()
  const watch=new MutationObserver(records=>{
    for(const {target:group} of records){
      const row=folds.get(group)
      if(!row?.pending)continue
      row.pending=false
      if(blocked() || !group.isConnected){row.clear();continue}
      const end=group.getBoundingClientRect().height
      const distance=Math.abs(row.from-end)
      if(distance<1){row.clear();continue}
      group.dataset.fold=''
      const duration=Math.min(345,195+distance*.31)
      row.animation=group.animate([{height:row.from+'px'},{height:end+'px'}],{
        duration,easing:group.open?ease:'cubic-bezier(.32,0,.18,1)'})
      row.animation.finished.then(row.clear,row.clear)
    }
  })
  function foldStart(event){
    const group=event.target.closest('summary')?.parentElement
    if(!group?.matches('details') || event.target.closest('button,input,a,select') || blocked())return
    const from=group.getBoundingClientRect().height
    folds.get(group)?.clear()
    const row={from,pending:true,clear(){
      if(folds.get(group)!==row)return
      folds.delete(group)
      row.animation?.cancel()
      group.removeAttribute('data-fold')
      if(!folds.size)watch.disconnect()
    }}
    folds.set(group,row)
    watch.observe(group,{attributes:true,attributeFilter:['open']})
    // Other handlers can cancel native disclosure, or navigate elsewhere.
    setTimeout(()=>{if(row.pending)row.clear()},0)
  }
  function stopFolds(){for(const row of folds.values())row.clear()}
  document.addEventListener('click',foldStart,true)
  reduce.addEventListener('change',stopFolds)
  window.addEventListener('resize',stopFolds)
  window.addEventListener('enjoy-layout',stopFolds)
  // The dialog top layer is removed synchronously by WebKit. Its inert
  // surface can finish travelling, without keeping focus or a backdrop.
  const sheetMotions=new WeakMap()
  for(const sheet of document.querySelectorAll('#picker,#options,#assistant')){
    let animation,timer,shade,serial=0
    const assistant=sheet.id==='assistant'
    const compact=()=>assistant || root.dataset.device==='duoOpen' ||
      sheet.querySelector('.menu-viewer,.presenter,.back-trail,.photo-viewer,.menu-zoom')
    const cancel=()=>{
      clearTimeout(timer)
      shade?.remove()
      shade=null
      animation?.cancel()
      animation=null
    }
    function clear(){
      serial++
      cancel()
      sheet.classList.remove('leaving')
      sheet.inert=false
      sheet.style.removeProperty('translate')
      if(assistant && !sheet.open)sheet.replaceChildren()
    }
    function run(frames,ms,curve=ease){
      cancel()
      animation=sheet.animate(frames,{duration:ms,easing:curve,fill:'backwards'})
    }
    function currentY(){
      const pair=getComputedStyle(sheet).translate.split(' ')
      return parseFloat(pair[1]) || 0
    }
    function grab(){
      const y=currentY()
      cancel()
      sheet.style.translate='0 '+y+'px'
      return y
    }
    function rebound(){
      const y=currentY()
      sheet.style.removeProperty('translate')
      if(!blocked() && y>0)run([{translate:'0 '+y+'px'},{translate:'0 0'}],245)
    }
    sheetMotions.set(sheet,{grab,rebound})
    sheet.addEventListener('beforetoggle',e=>{
      const opening=e.newState==='open'
      const y=!opening || sheet.classList.contains('leaving')?currentY():null
      const opacity=y==null?1:Number(getComputedStyle(sheet).opacity)
      if(opening){
        ++serial
        cancel()
        sheet.classList.remove('leaving')
        sheet.inert=false
        sheet.style.removeProperty('translate')
        const version=serial
        queueMicrotask(()=>{
          if(version!==serial || !sheet.open || blocked())return
          const modal=compact()
          if(sheet.querySelector('.menu-viewer,.presenter,.photo-viewer')){
            // Zoom and unzoom are measured in page pixels from the first frame.
            run([{opacity:.16},{opacity:1}],190)
            return
          }
          const start=y==null?(modal?18:sheet.offsetHeight+8):Math.max(0,Math.min(sheet.offsetHeight,y))
          run([{translate:'0 '+start+'px',scale:modal?'.961':'1',opacity:y==null?(modal ? .25 : .94):opacity},
            {translate:'0 0',scale:'1',opacity:1}],modal?265:345,'cubic-bezier(.18,.83,.22,1)')
        })
        return
      }
      if(blocked()){clear();return}
      const modal=compact(),height=sheet.offsetHeight
      const version=++serial
      sheet.classList.add('leaving')
      sheet.inert=true
      const ms=modal?165:Math.round(205-70*Math.min(1,y/Math.max(1,height)))
      run([{translate:'0 '+y+'px',opacity,scale:getComputedStyle(sheet).scale},
        {translate:'0 '+(modal?y+12:height+12)+'px',opacity:modal?0:.86,scale:modal?'.976':'1'}],
        ms,'cubic-bezier(.28,0,.6,.86)')
      sheet.style.removeProperty('translate')
      if(!assistant){
        shade=document.createElement('div')
        shade.className='sheet-dimmer'
        shade.setAttribute('aria-hidden','true')
        shade.style.background=getComputedStyle(sheet,'::backdrop').backgroundColor
        document.body.append(shade)
        shade.animate([{opacity:1},{opacity:0}],{duration:ms,fill:'both',easing:'ease-out'})
      }
      const done=()=>{if(version===serial && !sheet.open)clear()}
      animation.finished.then(done,()=>{})
      timer=setTimeout(done,ms+30)
    })
    reduce.addEventListener('change',clear)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  }
  const sheetGrab=sheet=>sheetMotions.get(sheet).grab()
  const sheetReturn=sheet=>sheetMotions.get(sheet).rebound()
  // One revision owns a swipe. A dialog, route change or rotation invalidates
  // the gesture. UIKit supplies edge input on device; the review uses the
  // same geometry without competing with the horizontal dish galleries.
  const edge=document.createElement('div')
  edge.className='page-edge'
  edge.setAttribute('aria-hidden','true')
  edge.hidden=true
  document.body.append(edge)
  let touch,edgeDistance=0,returning
  function edgeAllowed(){
    return historyV2.length>1 && !document.querySelector('dialog[open]') &&
      !document.body.matches('.exploring') && !current().p.processing
  }
  function setEdge(value){
    if(!edgeAllowed() || blocked())return
    returning?.cancel()
    // Resistance beyond the confirmation threshold keeps the page in view.
    edgeDistance=42*Math.min(1,Math.max(0,value))
    app.style.translate=edgeDistance+'px 0'
    app.style.opacity=1-edgeDistance*.003
  }
  function endEdge(reset=true){
    touch=null
    if(!edgeDistance)return
    const dx=edgeDistance
    edgeDistance=0
    app.style.removeProperty('translate')
    app.style.removeProperty('opacity')
    if(reset)returning=animate(app,[{translate:dx+'px 0',opacity:1-dx*.003},{translate:'0 0',opacity:1}],220)
  }
  function updateEdge(){
    edge.hidden=!edgeAllowed() || !!root.dataset.edge || !!window.webkit?.messageHandlers?.edgeState
  }
  edge.addEventListener('pointerdown',e=>{
    if(!edgeAllowed() || e.button!==0 || !e.isPrimary)return
    endEdge(false)
    stop()
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,page:current(),limit:Math.min(105,innerWidth*.24)}
    edge.setPointerCapture(e.pointerId)
  })
  edge.addEventListener('pointermove',e=>{
    if(e.pointerId!==touch?.id)return
    const dx=e.clientX-touch.x
    if(!touch.started && Math.abs(e.clientY-touch.y)>Math.max(7,dx))return endEdge()
    if(dx>6)touch.started=true
    if(touch.started)setEdge(dx/touch.limit)
  })
  edge.addEventListener('pointerup',e=>{
    if(e.pointerId!==touch?.id)return
    const dx=e.clientX-touch.x
    const commit=touch.page===current() && edgeAllowed() &&
      (dx>=touch.limit || dx>28 && dx/Math.max(1,e.timeStamp-touch.t)>.6)
    endEdge(!commit)
    if(commit)back()
  })
  for(const event of ['pointercancel','lostpointercapture'])edge.addEventListener(event,e=>{
    if(touch?.id===e.pointerId)endEdge()
  })
  window.addEventListener('enjoy-layout',()=>{endEdge(false);updateEdge()})
  window.addEventListener('resize',()=>endEdge(false))
  reduce.addEventListener('change',()=>endEdge(false))
  document.addEventListener('visibilitychange',()=>endEdge(false))
  // A sheet opening during a side swipe must not move the page behind it.
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('beforetoggle',()=>{
    endEdge(false)
    queueMicrotask(updateEdge)
  })
  return {before,after,stop,sheetGrab,sheetReturn,setEdge,endEdge}
})()
