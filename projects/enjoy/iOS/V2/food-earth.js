// The globe is an index into the journal, not another set of saved visits.
// Share cards never receive restaurant coordinates.
const foodEarth=(()=>{
  const globeIcon='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.6" ry="9.5"/><path d="M3 9h18M3 15h18"/></svg>'
  const label=city=>t(city.zh,city.en)
  const times=n=>t(n+' 餐',n+(n===1?' meal':' meals'))
  const venues=n=>t(n+' 家',n+(n===1?' place':' places'))
  const count=g=>g.venueCount?venues(g.venueCount):times(g.meals.length)
  const dishes=m=>(m.items||[]).filter(i=>!i.skip && (i.qty==null||i.qty>0) && (i.name||i.en))
  const dishName=i=>sgGuide.chosenName(i)||name(i)||i.en||i.name
  const names=meals=>[...new Set(meals.flatMap(m=>dishes(m).map(dishName)))]
  function model(list,includeBuildings=false){
    const cities=new Map(),stores=new Map(),unknown=[]
    for(const m of list){
      const raw=store(m.store)
      const branch=raw?.publicId||raw?.privateParent||m.store
      const key=journal.placeKey(m)
      const listed=sgGuide.byID.get(branch)
      // A merchant's Singapore directory also lists its Phnom Penh outlet.
      // Its six-digit postcode must not be resolved to a Singapore venue.
      const city=listed?(/Phnom Penh, Cambodia/i.test(listed.address)?earthCities.find('Phnom Penh','KH'):
        earthCities.find('Singapore','SG')):earthAtlas.location(m.city,m.country)
      // Unnamed visits can be edited but must not count as one fictitious shop.
      const id=key||'meal:'+m.id
      if(!stores.has(id)){
        const v=store(branch)
        const coords=v&&!v.private&&Number.isFinite(v.lat)&&Number.isFinite(v.lng)&&
          Math.abs(v.lat)<=90&&Math.abs(v.lng)<=180?{lat:v.lat,lng:v.lng}:null
        const addressOnly=!coords&&sgGuide.byID.has(branch)&&!v.private&&v.address?v.id:null
        const building=includeBuildings&&addressOnly&&earthBuildings[addressOnly]
        const point=building?{lat:building[0]/1e6,lng:building[1]/1e6}:coords
        stores.set(id,{index:stores.size,known:!!key,city,coords:point,building:!!building,addressOnly,branch:point?v.id:null,title:m.place?.trim() || (key&&v&&name(v)) || t('未注明门店','No venue recorded'),meals:[]})
      }
      const row=stores.get(id)
      row.meals.push(m)
      if(city&&!row.city)row.city=city
    }
    for(const shop of stores.values()){
      const city=shop.city
      if(!city){unknown.push(shop);continue}
      if(!cities.has(city.id))cities.set(city.id,{...city,rows:[],venueCount:0,meals:[]})
      const g=cities.get(city.id)
      g.rows.push(shop);g.meals.push(...shop.meals)
      // Each row already represents one distinct branch, regardless of its
      // coordinates or number of visits. Never deduplicate by city or address.
      if(shop.known)g.venueCount++
    }
    return {list,places:[...stores.values()],cities:[...cities.values()],unknown,known:[...stores.values()].filter(x=>x.known).length}
  }
  const filters=()=>({...current().p.filters})
  const navigate=params=>go('S05',{filters:filters(),...params})
  function visit(shop){
    if(!shop.known)return go('S03',{meal:shop.meals[0].id})
    navigate({footprints:'venue',reference:shop.meals[0].id})
  }
  function browse(){navigate({footprints:'places'})}
  function share(){
    const {reference,earthScope}=current().p
    const eye=current().p.earthOverview?.eye||current().p.eye
    navigate({footprints:'share',reference,earthScope,eye:eye&&{...eye}})
  }
  function shareKey(cls=''){
    return '<button type="button" class="earth-share '+cls+'" onclick="foodEarth.share()" aria-label="'+
      t('分享食旅星图','Share food map')+'">'+icon('share')+'<span>'+t('分享','Share')+'</span></button>'
  }
  // The only location sources are the public catalogue and the local city
  // index. A private visit with a city never becomes a fictitious venue pin.
  function mapData(p,list){
    const area=p.earthScope
    const ids=area&&new Set(area.visits)
    const source=ids?list.filter(m=>ids.has(m.id)):list
    const rows=model(source).places
    const pins=new Map(),byMeal=new Map()
    for(const row of rows){
      // A postal address can be searched on demand, but it cannot be
      // plotted as a pin until the branch has a real pair of coordinates.
      if(!p.earthMap&&row.addressOnly&&row.meals.some(m=>m.id===p.earthPhoto)){
        return {addressOnly:row.addressOnly,heading:name(sgGuide.byID.get(row.addressOnly))}
      }
      if(!row.coords&&!row.city)continue
      const v=row.coords?store(row.branch):null
      const city=row.city
      const key=v?v.id:'city:'+city.id
      if(!pins.has(key))pins.set(key,{
        location:v||{id:key,name:city.zh,en:city.en,lat:city.lat,lng:city.lng},
        exact:!!v,meals:new Set()
      })
      for(const meal of row.meals){
        byMeal.set(meal.id,key)
        pins.get(key).meals.add(meal.id)
      }
    }
    const selected=p.earthMap?.pin??byMeal.get(p.earthPhoto)??''
    const pin=pins.get(selected),place=pin?.location
    const branch=pin?.exact?place:null
    const eye=p.earthMap?.camera||p.eye
    // The globe sometimes fits several provinces in the same viewport.
    // Centre Maps on the selected region, not the empty space between pins.
    if(!place&&!eye)return null
    const {lat,lng}=place||p.earthMap?.camera||area?.center||eye
    // Convert the globe's continuous magnification to a Mercator tile level.
    // A photographed venue is more specific than a region's previous camera.
    const zoom=place?(branch?17:12):p.earthMap?eye.zoom:
      Math.min(18,Math.max([2,2,6,10][area?.tier||0],Math.round(2+Math.log2(eye.zoom))))
    const heading=place?name(place):area?.name||t('当前视野','Current view')
    const detail=branch?branch.address||t('门店位置','Venue location'):
      place?t('仅定位到城市','City only'):t('打开当前区域，足迹保留在 ENJOY','Open this area. Your visits stay in ENJOY.')
    const camera={lat:earthAtlas.clamp(lat,-85,85),lng:earthAtlas.wrap(lng),zoom}
    return {camera,heading,detail,branch,pins,selected:pin?selected:'',source}
  }
  function google(){
    if(!active||!data)return
    const p=current().p
    const map=mapData(p,data.list)
    if(map.addressOnly)return footprintLinks(map)
    if(p.earthPhoto&&!map.selected){
      return go('S02',{meal:p.earthPhoto,extraOpen:true})
    }
    if(nativeMaps&&!rehearsal&&!s.offline&&!mapFallback)return journal.openEarthMap(map)
    footprintLinks(map)
  }
  function locateVisit(meal){
    const origin=historyV2.at(-2)
    if(origin?.id==='S01'&&(!origin.p.shelf||origin.p.shelf==='eaten')&&
      !origin.p.showMap&&!origin.p.earthMap&&!origin.p.findVisits&&
      journal.footprintMeals(origin.p.filters,origin.p.earthScope).some(m=>m.id===meal)){
      origin.p.hideEarth=false
      origin.p.view='album'
      origin.p.earthReturn=meal
      return back()
    }
    root('S01',{earthReturn:meal},0)
  }
  let data,active
  function selection(tier,groups){
    if(!tier||!groups?.length)return null
    const {lat,lng}=groups.length===1?groups[0]:earthAtlas.framing(groups,1,240)
    return {tier,ids:groups.map(g=>g.id),name:label(groups[0])+(groups.length>1?' +'+(groups.length-1):''),
      center:{lat,lng},
      visits:groups.flatMap(g=>g.meals.map(m=>m.id))}
  }
  function forgetPhoto(p,restore=false){
    if(restore&&p.earthOverview){
      Object.assign(p.eye,p.earthOverview.eye)
      p.earthFocus=p.earthOverview.focus
    }
    delete p.earthPhoto;delete p.earthOverview
  }
  function prepare(p,list){
    if((p.hideEarth||p.view==='time'||p.findVisits)&&!p.earthScope)return
    const live=earthLive.ready()
    if(!live)delete p.globeView
    data=model(list,live)
    data.atlas=earthAtlas.layers(data.cities)
    const key=data.cities.map(pt=>pt.id).join(',')
    const area=p.earthScope
    if(area){
      const groups=area.ids.map(id=>data.atlas.groups[area.tier].get(id)).filter(Boolean)
      p.earthScope=selection(area.tier,groups)
    }
    if(p.earthPhoto&&(!list.some(m=>m.id===p.earthPhoto)||p.earthScope&&!p.earthScope.visits.includes(p.earthPhoto)))forgetPhoto(p,true)
    if(!p.eye||(p.earthKey!==key&&!p.earthScope)||(area&&!p.earthScope)){
      forgetPhoto(p)
      p.earthFocus=data.cities[0]?.id
      p.eye={...earthArt.focus(data.cities[0]),zoom:1}
      delete p.globeView
    }else if(p.earthScope&&!data.cities.some(point=>point.id===p.earthFocus)){
      p.earthFocus=data.atlas.groups[p.earthScope.tier].get(p.earthScope.ids[0]).cities[0].id
    }
    p.earthKey=key
  }
  function clear(){
    const p=current().p
    if(active)return active.level(0)
    forgetPhoto(p)
    delete p.earthScope;delete p.eye
    render()
  }
  function globe(p,list){
    if(p.hideEarth)return btn(globeIcon+t('展开食旅地球','Show globe'),'foodEarth.collapse()','earth-expand')
    const size=data.cities.length
    const text=t('拖动旋转，双击或双指缩放。点亮区查看下方的用餐记录。','Drag to rotate and pinch or double tap to zoom. Tap a lit area to see meals below.')
    const steps=[globeIcon+t('全球','Globe'),t('国家/地区','Country'),t('省州','Region'),t('城市','City')]
    if(earthLive.ready())return earthLive.view(data,steps,shareKey())
    const provider=earthLive.launcher()||(!rehearsal&&nativeMaps&&!s.offline&&!mapFallback?
      btn(icon('map')+t('分店地图','Locations'),'foodEarth.google()','earth-google'):'')
    return '<section class="earth-window" data-empty="'+!list.length+'" aria-label="'+t('食旅地球','Travel globe')+'">'+
      '<div class="earth-scene"><canvas class="earth-ball" role="group" tabindex="0" aria-label="'+text+'"></canvas>'+
      '<div class="earth-pins"></div>'+
      '<div class="earth-top">'+ib('next',t('收起地球','Collapse globe'),'foodEarth.collapse()','earth-collapse')+
      provider+
      (list.length?shareKey():'')+'</div>'+
      '<div class="earth-base">'+
      (list.length?btn(icon('rows')+'<span>'+t('到访餐厅','Places')+'</span>'+icon('next'),'foodEarth.directory()','earth-places'):'')+
      '<div class="earth-nav">'+(size>1?ib('back',t('上一座城市','Previous city'),'foodEarth.seek(-1)'):'')+
      ib('center',t('回到足迹','Recenter globe'),'foodEarth.seek(0)')+
      (size>1?ib('next',t('下一座城市','Next city'),'foodEarth.seek(1)'):'')+
      '</div></div></div>'+
      '<div class="earth-levels" role="group" aria-label="'+t('地图层级','Zoom level')+'">'+
      steps.map((s,i)=>'<button data-tier="'+i+'" onclick="foodEarth.level('+i+')" aria-pressed="false">'+s+'</button>').join('')+
      ib('info',t('地图说明与来源','Map information and sources'),"foodEarth.info()")+'</div></section>'
  }
  function collapse(){
    const p=current().p
    p.hideEarth=!p.hideEarth
    render()
  }
  function picture(row){
    for(const meal of row.meals){
      const image=cinema.mealArt({...meal,items:dishes(meal)})
      if(image?.src)return '<span class="footprint-photo">'+pic(image.src,'')+cinema.credit(image)+'</span>'
    }
    return '<span class="footprint-photo blank">'+icon('food')+'</span>'
  }
  function row(shop,i){
    const list=names(shop.meals)
    return '<button class="earth-row" data-venue="'+i+'" onclick="foodEarth.choose('+i+')">'+picture(shop)+
      '<span class="earth-copy"><b>'+esc(shop.title)+'</b><small>'+esc(list.join(t('、',', '))||t('只记录了到店','Visit only'))+'</small></span>'+
      '<span class="earth-count">'+times(shop.meals.length)+'</span>'+icon('next')+'</button>'
  }
  function places(m){
    const top=title(t('到访餐厅','Places visited'))
    const section=(group,rows)=>'<section class="earth-section"><header><h2>'+esc(group?label(group):t('待定位','Unlocated'))+
      '</h2><small>'+[group?.venueCount?venues(group.venueCount):'',times(rows.reduce((n,x)=>n+x.meals.length,0))].filter(Boolean).join(' · ')+'</small></header>'+
      rows.map(shop=>row(shop,shop.index)).join('')+'</section>'
    const missing=m.unknown.length?section(null,m.unknown):''
    return top+'<div class="earth-directory">'+m.cities.map(g=>section(g,g.rows)).join('')+missing+
      (missing?'<p class="earth-note">'+t('待定位的记录可以补充城市和国家或地区。','Add the city and country or region to unlocated meals.')+'</p>':'')+'</div>'
  }
  const shopFor=(p,m)=>m.places.find(shop=>shop.meals.some(x=>x.id===p.reference))
  function history(shop){
    const titleText=shop.title
    const dishesHere=names(shop.meals)
    const sub=[shop.city&&label(shop.city),t('到访 '+shop.meals.length+' 次',shop.meals.length+(shop.meals.length===1?' visit':' visits')),
      t('吃过 '+dishesHere.length+' 道菜',dishesHere.length+(dishesHere.length===1?' dish':' dishes'))].filter(Boolean)
    const rows=shop.meals.map((m,index)=>{
      const items=dishes(m)
      const date=[m.date,m.time].filter(Boolean).join(' · ')
      return '<button type="button" class="earth-meal" onclick="foodEarth.meal('+index+')">'+
        '<span class="earth-date">'+icon('calendar')+esc(date)+icon('next')+'</span>'+
        (items.length?items.map(i=>{
          const src=i.photo||itemImage(i)
          return '<span class="earth-dish">'+(src?'<span class="footprint-photo">'+pic(src,'')+
            (!i.photo?cinema.credit({label:itemPhotoLabel(i)}):'')+'</span>':'<span class="footprint-photo blank">'+icon('food')+'</span>')+
            '<span><b>'+esc(dishName(i))+'</b>'+(i.spec?'<small>'+esc(i.spec)+'</small>':'')+'</span>'+
            (i.qty?'<span class="earth-count">× '+esc(i.qty)+'</span>':'')+'</span>'
        }).join(''):'<span class="earth-no-dishes">'+t('只记录了到店，点此补记菜品','Visit only · Tap to add dishes')+'</span>')+'</button>'
    }).join('')
    return title(t('到店记录','Visits'),shareKey('earth-shop-share'))+
      '<div class="earth-history"><h1>'+esc(titleText)+'</h1><p>'+esc(sub.join(' · '))+'</p>'+
      (shop.city?'':btn(icon('map')+t('补充用餐地点','Add location'),'foodEarth.locate()','earth-link'))+rows+'</div>'
  }
  function meal(index,edit=false){
    const shop=shopFor(current().p,data),m=shop?.meals[index]
    if(!m)return
    if(edit||!dishes(m).length)return go('S02',{meal:m.id,extraOpen:edit})
    go('S03',{meal:m.id,sequence:shop.meals.map(x=>x.id)})
  }
  function page(p,list){
    if(p.footprints==='info'){
      const sources=[{source:'OneMap · Singapore postal code search · 2026-12-23',url:'https://github.com/xkjyeah/singapore-postal-codes/tree/7730c57d77c851b51fddbf2a259cf5564f42997a',
        license:'Singapore Open Data Licence v1.0',link:'https://www.onemap.gov.sg/legal/opendatalicence.html'},
        {source:'OneMap · April 2026 postal addresses · 2026-12-23',url:'https://github.com/shahrizal18/singapore_postal_code/tree/de23303ee41ea38c84500f64c6622ec76cdce43b',
        license:'Singapore Open Data Licence v1.0',link:'https://www.onemap.gov.sg/legal/opendatalicence.html'},
        {source:'Natural Earth · 1:10m / 1:50m',url:'https://www.naturalearthdata.com/downloads/',
        license:'Public domain',link:'https://www.naturalearthdata.com/about/terms-of-use/'},...earthLocal.credits]
      return title(t('关于足迹','About this map'))+'<section class="earth-about"><h2>'+t('点亮用餐足迹','Light up your visits')+'</h2><p>'+
        t('点亮区看当地的用餐记录。上下滚动或左右滑动照片，地图跟着定位。点店名可打开手记，点地名旁的 × 清除选区。','Tap a lit area for local meals. Scroll or swipe photos to follow them on the map. Tap a venue to open a visit, or × to clear the selection.')+'</p><p>'+
        t('城市按名称匹配。新加坡按有坐标的分店点亮大区和规划区。缺少坐标的餐厅仍在到访清单里。','Cities are matched by name. In Singapore, only located venues light up regions and planning areas. All visits stay in the list.')+'</p>'+
        earthLive.info()+
        '<h2>'+t('地图来源','Map sources')+'</h2><p>'+t('边界经简化，仅供回顾。未收录边界的城市以光点显示。','Simplified boundaries for reminiscing. Cities without outlines appear as lights.')+'</p>'+
        sources.map(x=>'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">'+esc(x.source)+'</a><br><a target="_blank" rel="noopener noreferrer" href="'+esc(x.link)+'">'+esc(x.license)+'</a></p>').join('')+'</section>'
    }
    const m=data=model(list)
    const shop=shopFor(p,m)
    if(!list.length||(p.reference&&!shop))return title(t('食旅星图','Food map'))+
      '<p class="earth-note">'+t('这里还没有用餐记录。','No meals here yet.')+'</p>'+btn(t('查看星图','View globe'),"root('S01',{},0)",'primary')
    if(p.footprints==='places')return places(m)
    if(p.footprints==='venue')return history(shop)
    return preview(p,shop)
  }

  // Focus is the saved city used for the four framing presets. The continuous
  // camera is kept separately so a return from a visit restores the exact view.
  function mount(el,p,model){
    const canvas=el.querySelector('.earth-ball'),layer=el.querySelector('.earth-pins')
    const c=canvas.getContext('2d'),points=model.cities,atlas=model.atlas
    const {wrap,clamp,unproject,anchor,radius}=earthAtlas
    const tabs=[...el.querySelectorAll('[data-tier]')]
    const nav=el.querySelector('.earth-nav'),originalNav=nav.innerHTML
    const maps=el.querySelector('.earth-google'),mapsTitle=maps?.innerHTML
    const cam=p.eye,controller=new AbortController()
    const on=(node,type,fn,options={})=>node.addEventListener(type,fn,{...options,signal:controller.signal})
    const quiet=()=>motion.reduce.matches
    const fingers=new Map()
    let width,height,ratio,base,frame=0,previous=0,glide,vx=0,vy=0,pinch,visible=true,discardClick=0
    let grouped=[],hits=[],lights=[],tier=-1,lastTap,wheelEnd,rolling=false
    let index=Math.max(0,points.findIndex(x=>x.id===p.earthFocus))
    const presets=[]
    const steps=()=>presets[index]??=earthAtlas.stops(points[index],atlas.paths.get(points[index]?.id),atlas)
    function selected(){
      if(!tier||!grouped.length)return null
      const cluster=grouped[0].points,first=cluster[0]
      if(tier!==3||cluster.length===1)return first
      // A merged city pin and its restaurant shortcut must open the same set.
      const rows=[...new Set(cluster.flatMap(g=>g.rows))]
      return {...first,rows,meals:rows.flatMap(row=>row.meals),venueCount:rows.filter(row=>row.known).length}
    }
    let picked=p.earthScope?.ids[0],revealOnArrival=false,photo,album
    function showPhoto(id,shop,restore=false){
      if(!shop)return
      p.earthOverview??={eye:{...cam},focus:p.earthFocus}
      p.earthPhoto=id
      const city=shop.city
      const point=shop.coords||city
      const i=points.findIndex(pt=>pt.id===city?.id)
      if(i>=0)select(i)
      const sg=city&&atlas.paths.get(city.id)?.country?.id==='SG'
      const precision=shop.coords?'venue':city?'city':'unknown'
      const target=point?{lat:point.lat,lng:point.lng,zoom:shop.coords?1750:sg?185:steps()[3].zoom}:steps()[0]
      const sub=shop.coords?(city?label(city):t('门店位置','Venue')):shop.addressOnly?t('可按地址查找','Address available'):
        city?t('仅定位到'+label(city),'City only · '+label(city)):t('地点待补充','Location missing')
      photo={precision,sub,title:shop.title}
      if(maps&&!maps.classList.contains('live-start'))maps.innerHTML=point?mapsTitle:icon('edit')+t('补充地点','Add location')
      el.dataset.photo=precision
      if(restore||quiet()||!visible||!width){
        stop();Object.assign(cam,target)
        if(width)draw()
      }else{
        fly(target)
        glide.duration=glide.arc?680:375
        glide.meal=id
        layer.classList.add('turning')
      }
    }
    function exitPhoto(restore=false){
      album?.reset()
      if(!photo)return
      photo=null
      if(maps)maps.innerHTML=mapsTitle
      delete el.dataset.photo
      nav.innerHTML=originalNav
      forgetPhoto(p,restore)
      if(restore)index=Math.max(0,points.findIndex(x=>x.id===p.earthFocus))
    }
    function marker(){
      const {precision,sub,title}=photo
      layer.innerHTML='<button type="button" class="earth-restaurant" data-precision="'+precision+'">'+
        '<span class="earth-callout">'+icon('food')+'<span><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span>'+icon('next')+'</span>'+
        (precision==='venue'?'<i class="earth-target"></i>':'')+'</button>'
      layer.classList.remove('turning')
      if(album){
        nav.innerHTML=ib('back',t('上一餐','Previous meal'),'foodEarth.seek(-1)')+
          ib('restore',t('返回地图','Back to map'),'foodEarth.seek(0)')+
          ib('next',t('下一餐','Next meal'),'foodEarth.seek(1)')
        nav.firstElementChild.disabled=!album.has(-1)
        nav.lastElementChild.disabled=!album.has(1)
      }
      const caption=el.querySelector('.earth-places')
      if(caption){
        caption.querySelector('span').textContent=t('返回全览','Overview')
        caption.setAttribute('aria-label',t('返回全览','Overview'))
      }
      const sg=atlas.paths.get(points[index]?.id)?.country?.id==='SG'
      tabs[2].textContent=sg?t('大区','Region'):t('省州','Region')
      tabs[3].textContent=sg?t('规划区','Area'):t('城市','City')
    }
    function follow(){
      // At close range the label may be outside the frame, even though
      // the region still covers the centre of the viewport.
      const center=()=>hits.find(h=>c.isPointInPath(h.path,width/2,height/2,'evenodd'))?.group
      const fallback=!grouped.length&&tier&&(hits.find(h=>h.group.id===picked)?.group||center())
      const group=grouped[0]?.points||(fallback?[fallback]:null)
      if(tier&&!group)return
      const next=selection(tier,tier===3?group:group?.slice(0,1))
      const previous=p.earthScope
      if(next?.tier!==previous?.tier||next?.ids.join()!==previous?.ids.join()){
        p.earthScope=next
        journal.updateAlbum(p,model.list)
        album?.refresh()
        // Sticky controls move with the viewport. Use the album's natural
        // position when switching regions from several meals down the page.
        if(tier&&scrollY>150)album?.start()
      }
      if(revealOnArrival){
        revealOnArrival=false
        reveal(true)
      }
    }
    function reveal(automatic=false){
      const card=document.querySelector('#app .visit-results .journal-entry')
      if(!card)return
      // Automatically dock the tabs, preserving the full map even in a
      // short viewport. An explicit tap can reveal the complete meal card.
      const tabs=document.querySelector('#app .list-tabs')
      const dock=tabs?tabs.getBoundingClientRect().top-parseFloat(getComputedStyle(tabs).top):0
      let bottom=innerHeight
      for(const node of document.querySelectorAll('#tabs,#current-meal')){
        const r=node.getBoundingClientRect()
        if(r.width>innerWidth*.58&&r.height>0&&r.top>0)bottom=Math.min(bottom,r.top)
      }
      const distance=automatic?dock:Math.max(dock,card.getBoundingClientRect().bottom+12-bottom)
      if(distance>1)window.scrollBy({top:distance,behavior:quiet()?'instant':'smooth'})
    }
    function directory(){
      if(photo){
        stop();exitPhoto(true);draw()
        album?.start()
        return
      }
      // The global directory is also reachable before the first canvas paint.
      if(tier<=0)return browse()
      album?.start()
    }
    function select(i){
      index=i;p.earthFocus=points[i]?.id
    }
    function nearest(){
      if(!points.length)return
      picked=null
      let closest=-1,best=index
      for(const [i,pt] of points.entries()){
        const d=earthArt.project(pt,cam).z
        if(d>closest){closest=d;best=i}
      }
      if(closest>.1)select(best)
    }
    function labels(pins){
      grouped=[]
      const main=points[index]
      const preferred=q=>q.point.id===picked?2:Number(!!(q.point===main||q.point.cities?.includes(main)))
      for(const pin of pins.sort((a,b)=>preferred(b)-preferred(a)||b.z-a.z)){
        const {x,y}=pin
        if(x<10||x>width-10||y<15||y>height-18)continue
        const near=grouped.find(g=>Math.hypot(g.x-x,g.y-y)<42)
        if(near)near.points.push(pin.point)
        else grouped.push({x,y,points:[pin.point]})
      }
      const taken=[[0,0,62,58],[(maps?.offsetLeft??width-56)-5,0,width,58],[0,height-58,143,height],[width-152,height-58,width,height]]
      const overlap=(x,y,w,h,boxes)=>boxes.some(([l,b,r,t])=>x<r&&x+w>l&&y<t&&y+h>b)
      layer.innerHTML=grouped.map(({x,y,points:near},i)=>{
        const a=near[0]
        const n=a.cities?.length
        const detail=n>1&&tier<=2?t(n+' 城',n+' cities'):tier?times(a.meals.length):count(a)
        const nation=!tier&&near.length>1&&atlas.paths.get(a.id)?.country
        const cluster=nation&&near.every(g=>atlas.paths.get(g.id)?.country===nation)
        const copy=near.length===1?[label(a),detail].join(' · '):cluster?label(nation)+' · '+t(near.length+' 城',near.length+' cities'):label(a)+' +'+(near.length-1)
        const max=Math.min(width-20,Math.max(x,width-x)-18)
        const rich=i===0
        let content=rich?copy:label(a)
        c.font=(rich?'600 14px':'600 12px')+' -apple-system, sans-serif'
        let w=Math.min(max,Math.ceil(c.measureText(content).width)+(rich?49:23))
        const h=rich?36:26
        const options=[[x<=width/2,false],[x>width/2,false],[x<=width/2,true],[x>width/2,true]]
        let pos=null
        for(const [right,below] of options){
          const l=right?x+8:x-8-w,b=below?y+16:y-h-16
          if(l<5||l+w>width-5||b<5||b+h>height-5||overlap(l-2,b-2,w+4,h+4,taken))continue
          if(grouped.some(g=>Math.hypot(g.x-x,g.y-y)>1&&g.x>l-12&&g.x<l+w+12&&g.y>b-12&&g.y<b+h+12))continue
          pos=(right?'':' left')+(below?' below':'')
          taken.push([l,b,l+w,b+h]);break
        }
        if(pos===null&&rich&&height<238){
          // On a short screen there may be no room above or below the dot.
          // Retain the location beside it. The accessible name keeps the count.
          content=label(cluster?nation:a)
          w=Math.min(max,Math.ceil(c.measureText(content).width)+36)
          for(const right of [x<=width/2,x>width/2]){
            const l=right?x+18:x-18-w,b=y-15
            if(l<5||l+w>width-5||b<5||b+30>height-5||overlap(l-2,b-2,w+4,34,taken))continue
            if(grouped.some(pin=>pin.x>l-10&&pin.x<l+w+10&&pin.y>b-10&&pin.y<b+40))continue
            pos=right?' alongside':' alongside left'
            taken.push([l,b,l+w,b+30])
            break
          }
        }
        return '<button class="earth-pin'+(pos||'')+(rich?'':' minor')+'" data-pin="'+i+'" aria-label="'+esc(copy)+'" style="left:'+x+'px;top:'+y+'px;--pin-size:'+w+'px"><i></i>'+
          (pos!==null?'<span><b>'+esc(content)+'</b>'+(rich?icon('next'):'')+'</span>':'')+'</button>'
      }).join('')
      const place=el.querySelector('.earth-places')
      const focus=selected()
      if(place){
        const caption=tier?t('查看记录','View meals'):t('到访餐厅','Places')
        place.querySelector('span').textContent=caption
        place.setAttribute('aria-label',focus?caption+' · '+label(focus):caption)
      }
      const singapore=tier>0&&atlas.paths.get(main?.id)?.country?.id==='SG'
      tabs[2].textContent=singapore?t('大区','Region'):t('省州','Region')
      tabs[3].textContent=singapore?t('规划区','Area'):t('城市','City')
      layer.classList.remove('turning')
      follow()
    }
    function draw(moving=false){
      if(!width||!height||!visible)return
      const next=earthAtlas.level(cam.zoom,steps())
      if(tier!==next){
        tier=next
        el.dataset.level=tier
        tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tier)))
      }
      const result=earthAtlas.paint(c,width,height,ratio,cam,atlas,tier,moving,!!photo)
      hits=result.hits
      lights=result.pins
      if(moving)layer.classList.add('turning')
      else if(photo)marker()
      else labels(result.pins)
    }
    function signalPhoto(id){
      if(!id||id!==p.earthPhoto||quiet()||!photo||photo.precision==='unknown')return
      const card=el.parentElement.querySelector('.meal-album [aria-current=true]')
      const marker=layer.querySelector('.earth-callout')
      if(!card||!marker)return
      for(const node of [card,marker]){
        node.classList.remove('arrival')
        node.classList.add('arrival')
        const clear=()=>node.classList.remove('arrival')
        node.addEventListener('animationend',clear,{once:true})
        node.addEventListener('animationcancel',clear,{once:true})
      }
    }
    function tick(now){
      frame=0
      let arrived
      if(document.hidden||!el.isConnected||!visible)return
      const dt=previous?Math.min(.05,(now-previous)/1000):.016
      previous=now
      if(glide){
        const {from,to,start,duration,focus,arc}=glide
        const f=quiet()?1:clamp((now-start)/duration,0,1),u=f*f*(3-2*f)
        cam.zoom=from.zoom*(to.zoom/from.zoom)**u
        // Zoom out between distant cities so intermediate frames stay legible.
        let v=to.zoom===from.zoom?u:(1/cam.zoom-1/from.zoom)/(1/to.zoom-1/from.zoom)
        if(arc){
          const endpoint=f<.5?from:to
          cam.zoom=arc*(endpoint.zoom/arc)**((1+Math.cos(f*2*Math.PI))/2)
          const pan=clamp((f-.28)/.44,0,1)
          v=pan*pan*(3-2*pan)
        }
        cam.lng=wrap(from.lng+wrap(to.lng-from.lng)*v)
        cam.lat=from.lat+(to.lat-from.lat)*v
        if(focus)anchor(cam,focus.spot,focus.x,focus.y,base)
        if(f===1){arrived=glide.meal;glide=null;if(focus)nearest()}
      }else if(!fingers.size&&!rolling){
        cam.lng=wrap(cam.lng+vx*dt);cam.lat=clamp(cam.lat+vy*dt,-89,89)
        vx*=Math.exp(-dt*6.6);vy*=Math.exp(-dt*6.6)
        if(quiet()||Math.hypot(vx,vy)*cam.zoom<1.8)vx=vy=0
        if(vx||vy)nearest()
      }
      const moving=!!(glide||vx||vy||fingers.size||rolling)
      draw(moving)
      if(arrived)signalPhoto(arrived)
      if(!fingers.size&&!rolling&&moving)wake()
      else previous=0
    }
    function wake(){if(!frame&&visible)frame=requestAnimationFrame(tick)}
    function stop(){
      clearTimeout(wheelEnd);rolling=false
      cancelAnimationFrame(frame);frame=previous=vx=vy=0
      fingers.clear();glide=pinch=lastTap=null;revealOnArrival=false
    }
    function fly(to,focus){
      stop()
      const span=Math.acos(clamp(earthArt.project(to,cam).z,-1,1))
      const arc=!focus&&span*Math.min(to.zoom,cam.zoom)>2.8?Math.max(1,1.23/span):0
      glide={from:{...cam},to,start:performance.now(),duration:arc?940:Math.min(790,365+Math.abs(Math.log(to.zoom/cam.zoom))*82),focus,arc}
      wake()
    }
    function level(n){
      if(n<0||n>3)return
      exitPhoto()
      picked=null
      fly(steps()[n]);reservation.tick()
      if(n===0&&scrollY>0)window.scrollTo({top:0,behavior:quiet()?'instant':'smooth'})
      revealOnArrival=n===3
    }
    function seek(n){
      if(photo){
        if(n)return album?.step(n)
        return directory()
      }
      if(n&&points.length){
        const g=selected()
        let i=index
        do{i=(i+n+points.length)%points.length}while(i!==index&&tier<3&&g?.cities.includes(points[i]))
        select(i)
      }
      level(n?Math.max(0,tier):0)
    }
    function open(groups){
      if(tier===0&&groups.length===1){
        select(points.indexOf(groups[0]))
        level(atlas.paths.get(groups[0].id)?.country?.id==='SG'?1:3)
        revealOnArrival=true
        return
      }
      if(tier<3){
        const cities=groups.flatMap(g=>g.cities||[g])
        select(points.indexOf(cities.includes(points[index])?points[index]:cities[0]))
        if(tier===2&&groups[0].id.startsWith('SG-')){
          const areas=[...atlas.groups[3].values()].filter(a=>a.rows.some(r=>groups[0].rows.includes(r)))
          if(areas.length){
            picked=null
            fly(earthAtlas.framing(areas,565,1290))
            revealOnArrival=true
            return
          }
        }
        level(tier+1)
        return
      }
      // The final tap selects a city even when it has only one meal. Details
      // are always opened by the corresponding photo or text row below.
      picked=groups[0].id
      select(points.indexOf(groups[0].cities[0]))
      labels(lights)
      reveal()
    }
    function resize(){
      if(glide&&photo)Object.assign(cam,glide.to)
      stop()
      width=canvas.clientWidth;height=canvas.clientHeight;base=radius(width,height)
      el.toggleAttribute('data-shallow',height<300)
      ratio=Math.min(2.25,devicePixelRatio||1)
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
      album?.layout()
      draw()
    }
    function offset(clientX,clientY){
      const rect=canvas.getBoundingClientRect()
      return {x:(clientX-rect.left)*width/rect.width-width/2,y:(clientY-rect.top)*height/rect.height-height/2}
    }
    function pair(){
      const [a,b]=[...fingers.values()]
      const mid=offset((a.x+b.x)/2,(a.y+b.y)/2)
      return {...mid,gap:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}
    }
    on(el,'pointerdown',e=>{
      const node=e.target.closest('.earth-pin,.earth-ball,.earth-restaurant')
      if(!node||e.button!==0||fingers.size>=2||e.clientX<20)return
      discardClick=0;rolling=false;clearTimeout(wheelEnd)
      glide=null;vx=vy=0
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,stamp:e.timeStamp,moved:false})
      node.setPointerCapture(e.pointerId)
      if(fingers.size===2){
        const {gap,x,y}=pair()
        pinch={gap,zoom:cam.zoom,spot:unproject(cam,x,y,base)}
        for(const f of fingers.values())f.moved=true
        lastTap=null
      }
    })
    on(el,'pointermove',e=>{
      const finger=fingers.get(e.pointerId)
      if(!finger)return
      const dx=e.clientX-finger.x,dy=e.clientY-finger.y,dt=Math.max(10,e.timeStamp-finger.stamp)
      if(!pinch&&!finger.moved&&Math.hypot(dx,dy)<5)return
      exitPhoto()
      Object.assign(finger,{x:e.clientX,y:e.clientY,stamp:e.timeStamp,moved:true})
      if(pinch){
        const {x,y,gap}=pair()
        cam.zoom=clamp(pinch.zoom*gap/pinch.gap,1,1800)
        anchor(cam,pinch.spot,x,y,base)
        vx=vy=0
      }else{
        const scale=57.296/(base*cam.zoom),sx=scale/Math.max(.13,Math.cos(cam.lat*Math.PI/180))
        cam.lng=wrap(cam.lng-dx*sx)
        cam.lat=clamp(cam.lat+dy*scale,-89,89)
        const cap=360/cam.zoom
        vx=clamp(.55*vx-.45*dx*sx*1000/dt,-cap,cap)
        vy=clamp(.55*vy+.45*dy*scale*1000/dt,-cap,cap)
      }
      lastTap=null;nearest();wake()
    })
    function release(e){
      const finger=fingers.get(e.pointerId)
      if(!finger)return
      if(pinch||e.type!=='pointerup'||e.timeStamp-finger.stamp>80||quiet())vx=vy=0
      fingers.delete(e.pointerId)
      if(!pinch&&!finger.moved&&!layer.classList.contains('turning')&&!frame)return
      pinch=null;discardClick=performance.now()+240
      if(!fingers.size)wake()
    }
    for(const type of ['pointercancel','pointerup','lostpointercapture'])on(el,type,release)
    on(layer,'click',e=>{
      if(e.target.closest('.earth-restaurant')&&(!e.detail||performance.now()>discardClick))return album?.open()
      const node=e.target.closest('[data-pin]')
      if(node&&grouped[node.dataset.pin]&&(!e.detail||performance.now()>discardClick))open(grouped[node.dataset.pin].points)
    })
    function zoom(factor,x=0,y=0){
      exitPhoto()
      const spot=unproject(cam,x,y,base)
      fly({...cam,zoom:clamp(cam.zoom*factor,1,1800)},{spot,x,y})
    }
    on(canvas,'click',e=>{
      if(performance.now()<discardClick||fingers.size)return
      if(photo)return directory()
      const {x,y}=offset(e.clientX,e.clientY)
      const hit=hits.find(({path})=>c.isPointInPath(path,x+width/2,y+height/2,'evenodd'))
      if(hit)return open([hit.group])
      const light=lights.find(pin=>Math.hypot(pin.x-x-width/2,pin.y-y-height/2)<16)
      if(light){
        const cluster=grouped.find(g=>g.points.includes(light.point))
        return open(tier? [light.point] : cluster?.points||[light.point])
      }
      if(lastTap&&e.timeStamp-lastTap.time<350&&Math.hypot(lastTap.x-x,lastTap.y-y)<28)zoom(e.shiftKey ? .4 : 2.5,x,y)
      else lastTap={x,y,time:e.timeStamp}
    })
    on(el,'wheel',e=>{
      if(!e.target.closest('.earth-ball,.earth-pin,.earth-restaurant')||fingers.size||!e.deltaY)return
      e.preventDefault()
      exitPhoto()
      const {x,y}=offset(e.clientX,e.clientY)
      const spot=unproject(cam,x,y,base)
      glide=null;vx=vy=0;rolling=true
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1)
      cam.zoom=clamp(cam.zoom*Math.exp(clamp(-delta*(e.ctrlKey ? .012 : .0045),-.8,.8)),1,1800)
      anchor(cam,spot,x,y,base);nearest();wake()
      clearTimeout(wheelEnd)
      wheelEnd=setTimeout(()=>{rolling=false;wake()},110)
    },{passive:false})
    on(canvas,'keydown',e=>{
      if(e.key==='Enter'&&photo){e.preventDefault();return album?.open()}
      if(e.key==='Enter' && grouped.length){e.preventDefault();return layer.querySelector('button')?.click()}
      if(e.key==='Home'){e.preventDefault();return seek(0)}
      if(['+','=','-','_'].includes(e.key)){e.preventDefault();return zoom(['-','_'].includes(e.key) ? .5 : 2)}
      const dir={ArrowUp:[0,14],ArrowDown:[0,-14],ArrowLeft:[-18,0],ArrowRight:[18,0]}[e.key]
      if(!dir)return
      e.preventDefault();stop();exitPhoto()
      cam.lng=wrap(cam.lng+dir[0]/cam.zoom);cam.lat=clamp(cam.lat+dir[1]/cam.zoom,-89,89);nearest();draw()
    })
    album=earthPhotos.attach(el,p,model,on,showPhoto)
    const observer=new ResizeObserver(resize)
    observer.observe(canvas)
    const viewport=new IntersectionObserver(([e])=>{
      if(visible===e.isIntersecting)return
      visible=e.isIntersecting
      if(!visible)stop()
      else if(glide)wake()
      else if(width)draw()
    })
    viewport.observe(el)
    on(document,'visibilitychange',()=>{stop();if(!document.hidden)draw()})
    on(motion.reduce,'change',()=>{stop();draw()})
    on(window,'pagehide',stop)
    on(window,'pageshow',resize)
    return {seek,level,directory,dispose(){
      album?.reset();stop();controller.abort();observer.disconnect();viewport.disconnect()
    }}
  }

  // Public fields are built explicitly. Amounts, dates, private images,
  // precise venue coordinates and journal commentary never reach the print.
  function summary(p,m){
    const shop=shopFor(p,m)
    const list=shop?shop.meals:m.list
    const points=(shop?(shop.city?[shop.city]:[]):m.cities).map(({id,lat,lng,zh,en})=>({
      lat,lng,name:t(zh,en),region:id.startsWith('CN-')?'CN':earthBorders.forCity(id).country?.id
    }))
    const show=shop&&!p.anonymous
    const headline=show?shop.title:t('食旅星图','My food map')
    const details=show?names(shop.meals):[]
    const counter=shop?[[list.length,t('到访次数','Visits')],[names(list).length,t('尝过的菜','Dishes')]]:
      [[points.length,t('点亮城市','Cities lit')],[m.known,t('到访餐厅','Places')],[list.length,t('记录餐数','Meals')]]
    return {points,headline,details,counter,amber:!!p.amber}
  }
  const cardInfo=new WeakMap()
  function preview(p,shop){
    const heading=t('分享足迹','Share my map')
    return title(heading)+'<section class="earth-print"><div class="earth-paper">'+
      '<canvas width="1080" height="1440" aria-label="'+heading+'" role="img"></canvas></div>'+
      '<div class="earth-options"><div class="earth-themes" role="group" aria-label="'+t('星图配色','Map colour')+'">'+
      [[false,t('深海蓝','Ocean')],[true,t('琥珀金','Amber')]].map(([amber,text])=>
        '<button class="earth-ink" aria-pressed="'+(!!p.amber===amber)+'" onclick="foodEarth.tint('+amber+')"><i></i>'+text+'</button>').join('')+'</div>'+
      (shop?'<label class="earth-opt"><input type="checkbox" '+(p.anonymous?'':'checked')+' onchange="foodEarth.identity(this.checked)">'+t('显示店名和菜名','Include venue and dishes')+'</label>':
        '<small>'+t('只显示城市和统计，不含具体店址和手记','City-level map and totals only')+'</small>')+
      '<div class="earth-buttons">'+btn(icon('download')+t('保存图片','Save image'),"foodEarth.send('save')",'earth-save')+
      btn(icon('share')+t('分享','Share'),"foodEarth.send('share')",'primary earth-send')+'</div></div></section>'
  }
  function print(canvas,card,p){
    const c=canvas.getContext('2d'),{points,headline,details,counter,amber}=card
    const gold=amber?'#ffd696':'#ffdca1'
    const cam=points.length&&!p.reference&&p.eye&&points.some(pt=>earthArt.project(pt,p.eye).z>.2)?
      {lat:p.eye.lat,lng:p.eye.lng}:earthArt.focus(points[0])
    c.fillStyle=amber?'#120d0a':'#030811'
    c.fillRect(0,0,1080,1440)
    c.save();c.translate(0,125)
    const pins=earthArt.paint(c,1080,941,cam,points,false,amber,earthAtlas.lights(new Set(points.map(pt=>pt.region).filter(Boolean))))
    c.restore()
    const fade=c.createLinearGradient(0,125,0,1066)
    const dark=amber?'#120d0a':'#030811'
    fade.addColorStop(0,dark);fade.addColorStop(.072,dark+'00')
    fade.addColorStop(.93,dark+'00');fade.addColorStop(1,dark)
    c.fillStyle=fade;c.fillRect(0,125,1080,942)
    c.strokeStyle=gold+'70';c.lineWidth=2;c.strokeRect(34,34,1012,1372)
    function text(value,x,y,size,color='#fff9f0',weight=550,serif=false,limit=930){
      c.textAlign='center';c.fillStyle=color
      c.font=weight+' '+size+'px '+(serif?'Georgia,"Songti SC",serif':'-apple-system,"Helvetica Neue",sans-serif')
      const width=c.measureText(value).width
      if(width>limit*1.65){
        const chars=Array.from(value)
        while(chars.length>1&&c.measureText(chars.join('')+'…').width>limit*1.55)chars.pop()
        value=chars.join('')+'…'
      }
      c.fillText(value,x,y,limit)
    }
    text('E N J O Y',540,128,52,gold,600,true)
    const far=pins.length!==points.length&&!p.reference
    if(far){
      earthArt.overview(c,788,876,220,points)
      c.strokeStyle='#ffffff54';c.strokeRect(788,876,220,110)
    }
    const caption=points.slice(0,3).map(x=>x.name).join('  ·  ')+(points.length>3?'  +'+(points.length-3):'')
    if(caption)text(caption,540,1053,40,gold)
    text(headline,540,1150,78,'#fff8eb',620,true)
    if(details.length){
      const excerpt=details.slice(0,4).join(' · ')+(details.length>4?' …':'')
      text(excerpt,540,1219,40,'#e3dbd0',440)
    }
    const center=details.length?1320:1290
    counter.forEach(([n,label],index)=>{
      const x=540+(index-(counter.length-1)/2)*(counter.length===3?288:400)
      text(String(n),x,center-18,69,'#fff7eb',500,true,240)
      text(label,x,center+37,33,gold,500,false,250)
    })
    cardInfo.set(canvas,JSON.stringify(card))
  }
  function displayCard(p,el){
    const card=summary(p,data)
    print(el,card,p)
    el.setAttribute('aria-label',[card.headline,...card.points.map(pt=>pt.name),...card.details,
      ...card.counter.map(([n,text])=>n+' '+text)].join(' · '))
  }
  async function send(kind){
    const canvas=document.querySelector('.earth-paper canvas')
    if(!canvas||!data)return
    const p=current().p
    const updated=journal.footprintMeals(p.filters,p.earthScope)
    const m=model(updated)
    if(!updated.length||(p.reference&&!shopFor(p,m)))return render()
    const card=summary(p,m)
    if(JSON.stringify(card)!==cardInfo.get(canvas)){
      render()
      return toast(t('记录已更新，请核对新图片。','Your meals changed. Check the new image.'))
    }
    const buttons=document.querySelectorAll('.earth-options button,.earth-options input')
    buttons.forEach(el=>el.disabled=true)
    try{
      const jpeg=canvas.toDataURL('image/jpeg',.94)
      const title='ENJOY · '+card.headline
      await journalMapExport.send(kind,{jpeg,filename:'ENJOY-Footprint.jpg',title,
        text:[title,...card.counter.map(([n,text])=>text+' '+n)].join(' · ')})
    }catch{
      toast(t('图片生成失败，请重试','Could not create the image. Try again.'))
    }finally{buttons.forEach(el=>el.disabled=false)}
  }
  function sync(){
    active?.dispose();active=null
    const {id,p}=current()
    if(id==='S01'){
      const el=document.querySelector('#app .earth-window')
      if(el&&data)active=el.hasAttribute('data-immersive')?
        earthLive.mount(el,p,data,{selection,forgetPhoto,browse}):mount(el,p,data)
      else data=null
    }else if(id==='S05'&&p.footprints){
      const canvas=document.querySelector('#app .earth-paper canvas')
      if(canvas)displayCard(p,canvas)
    }else data=null
  }
  return {prepare,globe,page,sync,collapse,clear,share,send,meal,google,mapData,
    openPhoto:()=>active?.openPhoto?.(),locateVisit,
    mealPoint:m=>mapData({earthPhoto:m.id},[m]),locate:()=>meal(0,true),
    directory:()=>active?.directory(),
    info:()=>navigate({footprints:'info'}),level:n=>active?.level(n),
    seek:n=>active?.seek(n),choose:i=>{if(data?.places[i])visit(data.places[i])},
    tint:amber=>{current().p.amber=amber;render()},
    identity:visible=>{current().p.anonymous=!visible;render()}}
})()
