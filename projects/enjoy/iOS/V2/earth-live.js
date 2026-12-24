// One continuous Google satellite surface. The journal, area hierarchy,
// current meal and sharing remain ENJOY's. No SDK receives a meal object.
const earthLive=(()=>{
  const native=window.webkit?.messageHandlers?.enjoyEarth3D
  const demo=window.enjoyGlobeDemo
  let paused=false,failure=false,receive
  const ready=()=>!!(native||demo?.enabled())&&!paused&&!failure&&!s.offline&&navigator.onLine!==false
  const label=g=>t(g.zh,g.en)
  const {clamp}=earthAtlas
  const rad=Math.PI/180
  const valid=point=>Number.isFinite(point?.lat)&&Math.abs(point.lat)<=90&&Number.isFinite(point?.lng)&&Math.abs(point.lng)<=180
  function distance(a,b){
    const k=Math.sin((a.lat-b.lat)*rad/2)**2+
      Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lng-b.lng)*rad/2)**2
    return 12742000*Math.asin(Math.sqrt(clamp(k,0,1)))
  }
  const pose=(point,range,tilt=0,heading=0)=>({lat:point.lat,lng:point.lng,range:clamp(range,65,35000000),
    tilt:clamp(tilt,0,70),heading:((heading%360)+360)%360})
  const world=point=>pose(earthArt.focus(point),19300000)
  function backToMap(){
    if(current().id==='S05'&&current().p.footprints==='info')back()
    else render()
  }
  function enable(){
    const run=()=>{paused=false;failure=false;backToMap()}
    if(!native&&demo&&!demo.enabled())return demo.setup(run)
    run()
  }
  function disable(){
    paused=true
    demo?.clear()
    backToMap()
  }
  // An offline launch still needs an entry point once the connection returns.
  // A failed session always requires an explicit retry.
  if(native||demo)window.addEventListener('online',()=>{
    if(current().id==='S01'&&!document.querySelector('dialog[open]')&&
      document.querySelector('#app .earth-window:not([data-immersive])')&&!s.offline)render()
  })
  function launcher(){
    if((!native&&!demo)||s.offline||navigator.onLine===false)return ''
    return btn(icon('map')+(failure?t('重试实景','Retry 3D'):t('开启实景','View in 3D')),'earthLive.enable()','earth-google live-start')
  }
  function info(){
    const action=ready()?btn(t('切换到离线地球','Use offline globe'),'earthLive.disable()','earth-link'):launcher()
    return '<h2>Google Maps 3D</h2><p>'+
      t('实景地球使用 Google 卫星影像，覆盖地区会显示立体建筑。点标记切换下方记录，滑照片可飞到相应地点。楼址只标明建筑，具体入口请核对门牌。','The globe uses Google satellite imagery, with 3D buildings where available. Tap pins to browse visits or swipe the photos to fly to a place. Building positions are not entrances.')+
      '</p><p>'+t('地图会联网加载可见区域。分享图使用本地底图，不含门店坐标或手记。','The map loads the visible area online. Shares use the offline globe, without precise locations or notes.')+
      '</p>'+action+'<p><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/help/terms_maps/">'+
      t('Google 地图条款','Google Maps terms')+'</a> · <a target="_blank" rel="noopener noreferrer" href="https://policies.google.com/privacy">'+
      t('隐私政策','Privacy policy')+'</a></p>'
  }
  function view(model,steps,share){
    return '<section class="earth-window" data-immersive="'+(native?'ios':'web')+'" aria-label="'+t('食旅实景地球','3D travel globe')+'">'+
      '<div class="globe-viewport" role="group" aria-label="'+t('Google 地图，双指缩放，拖动浏览','Google Maps. Pinch to zoom and drag to explore.')+'">'+
        '<span class="globe-loading" role="status">'+t('正在载入实景','Loading imagery')+'</span></div>'+
      '<div class="globe-bar">'+ib('next',t('收起地球','Collapse globe'),'foodEarth.collapse()','earth-collapse')+
        '<button class="globe-subject" type="button" onclick="foodEarth.openPhoto()"><span><b></b><small></small></span>'+icon('next')+'</button>'+
        '<div class="earth-nav">'+ib('back',t('上一座城市','Previous city'),'foodEarth.seek(-1)')+
        ib('center',t('回到足迹','Recenter'),'foodEarth.seek(0)')+
        ib('next',t('下一座城市','Next city'),'foodEarth.seek(1)')+'</div>'+
        (model.list.length?share:'')+'</div>'+
      '<div class="earth-levels" role="group" aria-label="'+t('地图层级','Zoom level')+'">'+
        steps.map((step,i)=>'<button data-tier="'+i+'" onclick="foodEarth.level('+i+')" aria-pressed="false">'+step+'</button>').join('')+
        ib('info',t('地图说明与来源','Map information and sources'),'foodEarth.info()')+'</div></section>'
  }
  function mount(el,p,model,{selection,forgetPhoto,browse}){
    const host=el.querySelector('.globe-viewport')
    const controller=new AbortController(),session=uid()
    const on=(node,key,fn,opts={})=>node.addEventListener(key,fn,{...opts,signal:controller.signal})
    const tabs=[...el.querySelectorAll('[data-tier]')]
    const subject=el.querySelector('.globe-subject'),nav=el.querySelector('.earth-nav')
    const {cities,atlas}=model
    let destroyed=false,started=false,revision=0,frame=0,timeout,web,album,photo
    let selected=cities.find(city=>city.id===p.earthFocus)||cities[0]
    const restored=p.globeView?.photo===p.earthPhoto&&p.globeView?.camera
    let tier=p.earthScope?.tier||0,camera=restored||world(selected)
    let targets=[],lastGeometry='',lastFlight=0
    const alive=()=>!destroyed&&el.isConnected&&current().p===p
    const groups=n=>[...atlas.groups[n].values()]
    const active=()=>p.earthScope&&atlas.groups[p.earthScope.tier].get(p.earthScope.ids[0])
    const point=g=>g?.cities?.[0]||g
    const byVisit=(n,shop)=>groups(n).find(g=>g.rows.includes(shop))
    const singapore=city=>atlas.paths.get(city?.id)?.country?.id==='SG'
    const venues=model.places.filter(row=>row.coords),buckets=new Map()
    const buildingKey=row=>row.coords.lat.toFixed(5)+','+row.coords.lng.toFixed(5)
    for(const row of venues){
      const k=buildingKey(row)
      if(!buckets.has(k))buckets.set(k,[])
      buckets.get(k).push(row)
    }
    function chooseCity(city){
      if(city){selected=city;p.earthFocus=city.id}
    }
    function groupFor(n,city=selected,row){
      if(!n||!city)return null
      const here=active()
      const anchor=row||here?.rows.find(a=>a.city?.id===city.id)
      return (anchor&&byVisit(n,anchor))||groups(n).find(g=>g.cities.includes(city))
    }
    // Fit the visits inside a region. The offline overview can include
    // neighbouring provinces, which would hide nearby cities on a small map.
    function frameVisits(points,minimum,maximum,tilt=0){
      const center=earthAtlas.framing(points,1,1750)
      const radius=points.reduce((r,point)=>Math.max(r,distance(center,point)),0)
      const aspect=host.clientWidth/Math.max(1,host.clientHeight)
      return pose(center,clamp(radius*5.3/Math.min(1,aspect||1),minimum,maximum),tilt)
    }
    function stageCamera(n,group,city=selected){
      if(!n||!group||!city)return world(city)
      const path=atlas.paths.get(city.id)
      const stop=earthAtlas.stops(city,path,atlas)[n]
      if(singapore(city)){
        if(n===1)return pose(stop,93000)
        const points=group.rows.map(row=>row.coords).filter(Boolean)
        if(!points.length)return pose(stop,93000)
        return n===2?frameVisits(points,18500,54000):frameVisits(points,1700,23500,18)
      }
      if(n===1)return pose(stop,clamp(17000000/stop.zoom,49000,15200000))
      if(n===2)return frameVisits(group.cities,group.cities.length>1?165000:280000,6200000)
      return pose(city,clamp(5500000/stop.zoom,9200,73000),14)
    }
    // When turning on the live layer in a scoped offline journal, open
    // the region already on screen, even if no photo has been selected.
    if(!restored&&tier)camera=stageCamera(tier,active())
    const eyeFor=cam=>({lat:cam.lat,lng:cam.lng,zoom:clamp(17000000/cam.range,1,1750)})
    function syncAlbum(n,group,dock=false){
      const old=p.earthScope,next=selection(n,group?[group]:[])
      tier=next?.tier||0
      p.earthScope=next
      if(old?.tier!==next?.tier||old?.ids.join()!==next?.ids.join()){
        journal.updateAlbum(p,model.list)
        album?.refresh()
      }
      if(dock)album?.start()
    }
    function endPhoto(){
      if(!photo&&!p.earthPhoto)return
      album?.reset()
      photo=null
      forgetPhoto(p)
    }
    function describe(){
      const group=active()
      const sg=singapore(selected)
      const text=photo?photo.title:group?label(group):t('到访餐厅','Visited places')
      const sub=photo?(photo.coords?(photo.building?t('所在建筑','Building'):t('门店位置','Venue')):
        photo.city?t('仅定位到','City only · ')+label(photo.city):t('补充地点','Add location')):
        group?t(group.meals.length+' 餐',group.meals.length+' visits'):''
      subject.querySelector('b').textContent=text
      subject.querySelector('small').textContent=sub
      subject.disabled=!model.list.length
      subject.setAttribute('aria-label',[text,sub].filter(Boolean).join(' · '))
      el.dataset.level=String(photo?.city?(sg&&!photo.coords?1:3):tier)
      if(photo)el.dataset.photo=photo.coords?(photo.building?'building':'venue'):photo.city?'city':'unknown'
      else delete el.dataset.photo
      tabs[2].textContent=sg&&+el.dataset.level?t('大区','Region'):t('省州','Region')
      tabs[3].textContent=sg&&+el.dataset.level?t('规划区','Area'):t('城市','City')
      tabs.forEach((button,n)=>{
        button.disabled=n>0&&!cities.length
        button.setAttribute('aria-pressed',String(n===+el.dataset.level))
      })
      for(const i of [0,2]){
        const step=i-1,button=nav.children[i]
        button.hidden=!photo&&cities.length<2
        button.disabled=photo?!album?.has(step):cities.length<2
        button.setAttribute('aria-label',photo?(i?t('下一餐','Next meal'):t('上一餐','Previous meal')):
          (i?t('下一座城市','Next city'):t('上一座城市','Previous city')))
      }
      nav.children[1].innerHTML=icon(photo?'restore':'center')
      nav.children[1].setAttribute('aria-label',photo?t('返回全览','Back to overview'):t('回到足迹','Recenter'))
    }
    // Aggregate at the country/region scale. At street level, outlets sharing
    // a building use one pin and a local chooser rather than stacked targets.
    function markers(){
      const list=[]
      function add(at,label,group,rows,highlight=false){
        if(!valid(at))return
        list.push({at,label,group,rows,highlight,d:distance(at,camera)})
      }
      if((photo?.coords||tier===3)&&camera.range<130000){
        for(const rows of buckets.values()){
          const focus=rows.includes(photo)?photo:rows[0],v=sgGuide.byID.get(focus.branch)
          const text=rows.length===1?(v?name(v):t('到访餐厅','Venue')):t(rows.length+' 家餐厅',rows.length+' venues')
          add(focus.coords,text,null,rows,rows.includes(photo))
        }
        for(const city of cities)if(city.rows.some(r=>!r.coords)){
          add(city,label(city),city,null,!photo?.coords&&photo?.city?.id===city.id)
        }
      }else if(photo?.city){
        const city=cities.find(g=>g.id===photo.city.id)
        if(city)add(city,label(city),city,null,true)
      }else{
        const level=Math.min(3,tier+1)
        const scope=active()
        const within=scope&&new Set(scope.rows)
        for(const group of groups(level)){
          if(within&&!group.rows.some(row=>within.has(row)))continue
          const city=point(group)
          const single=group.cities.length===1&&(level===1||level===3&&!singapore(city))
          const text=(single?label(city):label(group))+(group.cities.length>1?t(' · '+group.cities.length+' 城',' · '+group.cities.length):'')
          add(single?city:group,text,group,null,group.id===active()?.id)
        }
        // Some city-only visits lack a planning area. Keep them selectable.
        if(tier&&selected&&!list.some(q=>q.group?.cities?.includes(selected)))add(selected,label(selected),selected)
      }
      const visible=list.sort((a,b)=>Number(b.highlight)-Number(a.highlight)||a.d-b.d).slice(0,64)
      targets=visible
      return visible.map((pin,id)=>({id,lat:pin.at.lat,lng:pin.at.lng,
        label:pin.label,selected:!!pin.highlight,venue:!!pin.rows}))
    }
    function fail(){
      if(!alive())return
      failure=true
      demo?.clear()
      render()
      toast(t('实景暂不可用，已切换到离线地球','Imagery unavailable. Showing the offline globe.'))
    }
    function post(message){
      if(destroyed)return
      const data={...message,session,revision}
      try{
        if(native)native.postMessage(data)
        else web?.send(data)
      }catch{queueMicrotask(fail)}
    }
    function geometry(){
      const rect=host.getBoundingClientRect()
      const hidden=document.hidden||!!document.querySelector('dialog[open]')||!rect.width||!rect.height||
        rect.bottom<=0||rect.top>=innerHeight||rect.right<=0||rect.left>=innerWidth
      return {x:rect.left,y:rect.top,w:rect.width,h:rect.height,hidden}
    }
    function place(){
      frame=0
      if(!alive())return
      album?.layout()
      const box=geometry(),stamp=JSON.stringify(box)
      if(!started){
        if(box.hidden)return
        started=true
        if(!native){
          try{web=demo.connect(host,event,fail)}catch{return fail()}
        }
        timeout=setTimeout(fail,24000)
        post({action:'show',...box,camera,pins:markers()})
      }else if(stamp!==lastGeometry&&native)post({action:'frame',...box})
      lastGeometry=stamp
    }
    function layout(){
      if(!frame)frame=requestAnimationFrame(place)
    }
    function update(next,instant=false,userMoved=false){
      if(!alive())return
      const before=camera
      camera=next
      p.globeView={camera}
      p.eye=eyeFor(camera)
      describe()
      if(!started)return
      revision++
      const now=performance.now(),rapid=lastFlight&&now-lastFlight<450
      const span=distance(before,next),z=Math.abs(Math.log2(next.range/before.range))
      const seconds=instant||motion.reduce.matches?0:rapid?.38:
        clamp(.42+.095*z+Math.min(span/3200000,.63),.46,2.65)
      if(!userMoved)lastFlight=now
      post({action:'update',pins:markers(),...(!userMoved?{camera,seconds}:{})})
    }
    function showPhoto(id,shop,restore=false,manualCamera=null){
      if(!shop)return
      if(!photo&&!p.earthOverview)p.earthOverview={eye:{...p.eye},focus:p.earthFocus,google:{...camera}}
      p.earthPhoto=id
      photo=shop
      chooseCity(cities.find(city=>city.id===shop.city?.id))
      const goal=shop.coords?pose(shop.coords,shop.building?440:330,52,12):
        shop.city?pose(shop.city,sgRange(shop.city),0):world(selected)
      const resume=restore&&p.globeView?.photo===id?p.globeView.camera:goal
      update(manualCamera||resume,restore,!!manualCamera)
      p.globeView.photo=id
    }
    function sgRange(city){return singapore(city)?86000:39000}
    function selectRow(row,manualCamera=null){
      const meal=row.meals.find(m=>m.id===p.earthPhoto)||row.meals[0]
      if(!meal)return
      const group=byVisit(3,row)
      if(p.earthScope&&!p.earthScope.visits.includes(meal.id)){
        endPhoto()
        syncAlbum(group?3:0,group)
        const city=cities.find(c=>c.id===row.city?.id)
        const overview=stageCamera(tier,group,city)
        p.earthOverview={google:overview,focus:city?.id,eye:eyeFor(overview)}
      }
      album?.focus(meal.id)
      showPhoto(meal.id,row,false,manualCamera)
    }
    function selectPin(pin){
      if(!pin)return
      if(pin.rows){
        if(pin.rows.length===1){
          if(photo===pin.rows[0])return album?.open()
          return selectRow(pin.rows[0])
        }
        return choose(t('这栋楼的餐厅','Venues here'),pin.rows.map(row=>[row.title,()=>{
          if(alive())selectRow(row)
        }]))
      }
      const group=pin.group,city=point(group)
      if(!city)return
      // A Singapore city-only marker covers the whole city-state. It
      // cannot imply a particular planning area from another visit.
      const level=group.cities?Math.min(3,tier+1):singapore(city)?1:3
      const next=group.cities?group:groupFor(level,city)||groupFor(1,city)
      if(!next)return
      endPhoto()
      chooseCity(city)
      const n=atlas.groups[level].has(next.id)?level:1
      syncAlbum(n,next,true)
      update(stageCamera(n,next,city))
      reservation.tick()
    }
    function moved(next){
      if(!valid(next)||!Number.isFinite(next.range)||!Number.isFinite(next.tilt)||!Number.isFinite(next.heading))return
      const view=pose(next,next.range,next.tilt,next.heading)
      const nearest=(xs,point=x=>x)=>xs.reduce((best,x)=>!best||distance(point(x),view)<distance(point(best),view)?x:best,null)
      if(view.range<4000){
        const best=nearest(venues,row=>row.coords)
        if(best&&distance(best.coords,view)<view.range*.29){
          const rows=buckets.get(buildingKey(best))
          // Keep a selection at a shared address. Panning over a building
          // alone cannot tell us which restaurant the user wants.
          if(rows.includes(photo)){
            update(view,true,true)
            p.globeView.photo=p.earthPhoto
            return
          }
          if(rows.length===1)return selectRow(best,view)
        }
      }
      camera=view
      const city=nearest(cities)
      endPhoto()
      if(city)chooseCity(city)
      const worldView=!city||camera.range>12600000||distance(city,camera)>camera.range*.87+68000
      const sg=city&&singapore(city)
      const n=worldView?0:sg?(camera.range>56000?1:camera.range>16500?2:3):
        camera.range>1650000?1:camera.range>134000?2:3
      const area=sg&&n>1&&earthLocal.find('SG',view.lng,view.lat)
      const region=area&&atlas.groups[n].get(n===2?area.region:area.id)
      const group=n&&(region||nearest(groups(n).filter(g=>g.cities.includes(city))))
      const changed=(group?.id||null)!==(active()?.id||null)||n!==tier
      syncAlbum(n,group||null,changed&&scrollY>150)
      update(camera,true,true)
    }
    function event(message){
      if(!alive()||!message)return
      if(message.event==='failed')return fail()
      if(message.event==='mounted'){
        clearTimeout(timeout)
        host.dataset.mounted='true'
        return
      }
      if(message.revision!==revision)return
      if(message.event==='pin')selectPin(targets[message.id])
      if(message.event==='camera')moved(message)
    }
    function level(n){
      if(!Number.isInteger(n)||n<0||n>3)return
      const group=groupFor(n,selected,photo)
      endPhoto()
      syncAlbum(n,group,n===3)
      update(stageCamera(n,group))
      if(!n)window.scrollTo({top:0,behavior:motion.reduce.matches?'instant':'smooth'})
      reservation.tick()
    }
    function directory(){
      if(!photo)return tier?album?.start():browse()
      const overview=p.earthOverview
      endPhoto()
      chooseCity(cities.find(c=>c.id===overview?.focus))
      update(overview?.google||stageCamera(tier,active()))
      album?.start()
    }
    function seek(n){
      if(photo)return n?album?.step(n):directory()
      if(!n)return level(0)
      if(!cities.length)return
      const i=cities.indexOf(selected)
      chooseCity(cities[(i+n+cities.length)%cities.length])
      level(tier||1)
    }
    function openPhoto(){
      if(!photo)return directory()
      if(!photo.coords&&!photo.city)return go('S02',{meal:p.earthPhoto,extraOpen:true})
      album?.open()
    }
    receive={session,event}
    album=earthPhotos.attach(el,p,model,on,showPhoto)
    describe()
    const observe=new ResizeObserver(layout)
    observe.observe(host)
    const modals=new MutationObserver(layout)
    for(const d of document.querySelectorAll('dialog'))modals.observe(d,{attributes:true,attributeFilter:['open']})
    on(window,'scroll',layout,{passive:true})
    on(window,'resize',layout)
    on(window,'enjoy-layout',layout)
    on(document,'visibilitychange',layout)
    on(window,'pageshow',layout)
    on(window,'pagehide',()=>{lastGeometry='';post({action:'frame',hidden:true})})
    on(window,'offline',fail)
    on(motion.reduce,'change',()=>update(camera,true))
    layout()
    return {level,seek,directory,openPhoto,dispose(){
      if(!destroyed&&started)post({action:'close'})
      destroyed=true
      if(receive?.session===session)receive=null
      controller.abort();observe.disconnect();modals.disconnect();album?.reset()
      cancelAnimationFrame(frame);clearTimeout(timeout)
      web?.dispose()
    }}
  }
  window.enjoyEarthEvent=(id,event)=>{
    if(receive?.session===id)receive.event(event)
  }
  return {native:!!native,ready,mount,view,info,launcher,enable,disable,license:()=>native?.postMessage({action:'license'})}
})()
