// The same orthographic camera drives the desktop wheel, touch gestures and
// the four shortcuts. Zoom changes the geographic unit, never the journal.
const earthAtlas=(()=>{
  const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const wrap=x=>((x+180)%360+360)%360-180
  const text=shape=>t(shape.zh,shape.en)
  const inChina=new Set(['CN','HK','MO','TW'])
  const localParent=(code,area)=>area&&earthLocal.regions(code).find(x=>x.id===area.region)
  function location(city,country){
    const point=earthCities.find(city,country)
    if(point)return point
    // Only an unambiguous, explicitly named Chinese prefecture is eligible.
    if(typeof country!=='string'||!/^(中国|中國|中国大陆|中华人民共和国|CN|CHN|China)$/i.test(country.trim())||typeof city!=='string')return null
    const area=earthLocal.city(city.trim())
    if(!area)return null
    const {id,zh,en,lat,lng}=area
    return {id,zh,en,lat,lng}
  }
  function layers(cities){
    const groups=[null,new Map(),new Map(),new Map()]
    const paths=new Map()
    function add(level,area,city,rows){
      if(!area)return
      if(!groups[level].has(area.id))groups[level].set(area.id,{id:area.id,lat:area.lat,lng:area.lng,zh:area.zh,en:area.en,
        rows:[],cities:[],meals:[],venueCount:0})
      const group=groups[level].get(area.id)
      if(!group.cities.includes(city))group.cities.push(city)
      group.rows.push(...rows)
      for(const row of rows){
        if(row.known)group.venueCount++
        group.meals.push(...row.meals)
      }
    }
    for(const city of cities){
      const local=city.id.startsWith('CN-')
      const entry=local?null:earthBorders.forCity(city.id)
      const country=local?earthBorders.country('CN'):entry?.country
      const code=country?.id
      const area=inChina.has(code)?earthLocal.city(city.zh)||earthLocal.find('CN',city.lng,city.lat):null
      const province=localParent('CN',area)||entry?.province
      const path={country,province,area}
      paths.set(city.id,path)
      add(1,country||city,city,city.rows)
      if(code==='SG'){
        // A city-state has no province. Only branches with actual locations
        // can light up its planning regions and planning areas.
        for(const row of city.rows){
          const district=row.coords&&earthLocal.find('SG',row.coords.lng,row.coords.lat)
          if(!district)continue
          const region=localParent('SG',district)
          add(2,region,city,[row]);add(3,district,city,[row])
          path.province??=region;path.area??=district
        }
        if(!path.area){add(2,city,city,city.rows);add(3,city,city,city.rows)}
      }else{
        add(2,province||city,city,city.rows)
        add(3,area?{...city,id:area.id,lng:area.lng,lat:area.lat}:city,city,city.rows)
      }
    }
    return {cities,groups,paths}
  }
  // Country sizes vary considerably. Fit the selected extent, using nearby
  // mainland framing for countries with remote islands.
  function fit(shape,anchor,min,max){
    if(!shape?.bbox)return {...anchor,zoom:min}
    const [w,s,e,n]=shape.bbox
    const span=(e-w+360)%360,lat=(n+s)/2,lng=wrap(w+span/2)
    const size=Math.max(n-s,span*Math.cos(lat*rad))
    const zoom=clamp(88/Math.max(size,.01),min,max)
    if(zoom===min&&size>120/min)return {lat:anchor.lat,lng:anchor.lng,zoom}
    return {lat,lng,zoom}
  }
  function stops(city,path,atlas){
    const world={...earthArt.focus(city),zoom:1}
    const {country,province,area}=path||{}
    const origin=city||world
    const countryId=country?.id
    if(countryId==='SG'){
      const areas=[...atlas.groups[3].values()].filter(pt=>pt.id.startsWith('SG-'))
      const district=areas.length?framing(areas,410,1290):{lat:origin.lat,lng:origin.lng,zoom:665}
      return [world,{lat:1.37,lng:103.82,zoom:83},{lat:1.35,lng:103.82,zoom:213},district]
    }
    const fixed={
      CN:[35.7,104.8,2.1],JP:[37.3,137.7,4.6],US:[39,-98,2.1],
      FR:[46.6,2.3,7.5],AU:[-26,134,2.5],RU:[61,95,1.85],GB:[54.5,-3.1,7.5]
    }[countryId]
    const nation=fixed?{lat:fixed[0],lng:fixed[1],zoom:fixed[2]}:fit(country,origin,2,24)
    // Keep the actual visited region in view for overseas territories.
    if(earthArt.project(origin,nation).z<.65)Object.assign(nation,{lat:origin.lat,lng:origin.lng})
    const states=[...atlas.groups[2].values()].filter(g=>g.cities.some(pt=>atlas.paths.get(pt.id)?.country?.id===countryId))
    const towns=[...atlas.groups[3].values()].filter(g=>g.cities.some(pt=>atlas.paths.get(pt.id)?.province?.id===province?.id&&atlas.paths.get(pt.id)?.country?.id===countryId))
    const minState=Math.max(4.2,nation.zoom*2)
    const state=fit(province,origin,minState,Math.max(19,minState))
    if(states.length>1&&states.every(pt=>earthArt.project(pt,origin).z>.93)){
      Object.assign(state,framing(states,minState,state.zoom))
    }
    const town=fit(area,origin,Math.max(22,state.zoom*2.25),240)
    if(!area)town.zoom=Math.max(56,town.zoom)
    if(towns.length>1&&towns.every(pt=>earthArt.project(pt,origin).z>.996)){
      Object.assign(town,framing(towns,Math.max(20,state.zoom*2.25),town.zoom*.82))
    }
    return [world,nation,state,town]
  }
  function framing(points,min,max){
    const lats=points.map(p=>p.lat),lons=points.map(p=>wrap(p.lng-points[0].lng))
    const lat=(Math.max(...lats)+Math.min(...lats))/2,lng=wrap(points[0].lng+(Math.max(...lons)+Math.min(...lons))/2)
    const span=Math.max((Math.max(...lats)-Math.min(...lats))*1.23,(Math.max(...lons)-Math.min(...lons))*Math.cos(lat*rad),.0001)
    return {lat,lng,zoom:clamp(62/span,min,max)}
  }
  function level(zoom,steps){
    if(zoom<1.55)return 0
    if(zoom<Math.sqrt(steps[1].zoom*steps[2].zoom))return 1
    if(zoom<Math.sqrt(steps[2].zoom*steps[3].zoom))return 2
    return 3
  }
  let mask,maskKey
  function lights(countries){
    const key=[...countries.keys()].sort().join(',')
    if(!key)return null
    if(key!==maskKey){
      const shapes=earthBorders.provinces.filter(s=>countries.has(s.country))
      mask=earthArt.lightMask(shapes.map(s=>earthBorders.rings(s)))
      maskKey=key
    }
    return mask
  }
  const radius=(w,h)=>Math.min(w*.43,h*.44)
  // Inverse projection keeps the named spot under the pinch midpoint.
  function unproject(cam,x,y,base){
    const r=base*cam.zoom
    let a=x/r,b=-y/r
    const d=Math.hypot(a,b)
    if(d>.997){a*=.997/d;b*=.997/d}
    const z=Math.sqrt(Math.max(0,1-a*a-b*b)),lat=cam.lat*rad
    return {lat:Math.asin(b*Math.cos(lat)+z*Math.sin(lat))/rad,
      lng:wrap(cam.lng+Math.atan2(a,z*Math.cos(lat)-b*Math.sin(lat))/rad)}
  }
  function anchor(cam,spot,x,y,base){
    const b=-y/(base*cam.zoom),a=x/(base*cam.zoom)
    const d=Math.sqrt(Math.max(.0001,1-a*a))
    const phi=Math.asin(clamp(Math.sin(spot.lat*rad)/d,-1,1))-Math.asin(clamp(b/d,-1,1))
    cam.lat=clamp(phi/rad,-89,89)
    const p=unproject(cam,x,y,base)
    cam.lng=wrap(cam.lng+spot.lng-p.lng)
  }
  // A view-local vector pass replaces enlarged globe pixels as the horizon
  // leaves the window. Cull before decoding paths. All units are CSS pixels.
  function regional(c,w,h,cam,atlas,stage,moving){
    const x=w/2,y=h/2,r=radius(w,h)*cam.zoom
    const angle=Math.asin(Math.min(.9999,Math.hypot(x,y)/r))/rad
    const sin=Math.sin(cam.lat*rad),cos=Math.cos(cam.lat*rad)
    const wide=angle+Math.abs(cam.lat)>=89?180:Math.asin(Math.min(1,Math.sin(angle*rad)/cos))/rad
    const box=[Math.max(-180,cam.lng-wide),Math.max(-90,cam.lat-angle),Math.min(180,cam.lng+wide),Math.min(90,cam.lat+angle)]
    if(wide<180){box[0]=wrap(cam.lng-wide);box[2]=wrap(cam.lng+wide)}
    function sees([left,bottom,right,top]){
      return top>=box[1]&&bottom<=box[3]&&(box[0]>box[2]?right>=box[0]||left<=box[2]:right>=box[0]&&left<=box[2])
    }
    const drawSG=cam.zoom>=21&&sees([103.58,1.10,104.15,1.50])
    const drawCN=(stage>=2||cam.zoom>=3.1)&&sees([73,3,136,54])
    const hits=[],candidates=[]
    function pathOf(target,rings,closed=true){
      const skip=moving?1.55:.34
      for(const line of rings){
        let u0,v0
        for(let j=0;j<line.length;j++){
          const pair=line[j],lat=pair[1]*rad,dl=(pair[0]-cam.lng)*rad
          const a=Math.cos(lat),b=Math.sin(lat),e=a*Math.cos(dl)
          let u=a*Math.sin(dl),v=e*sin-b*cos
          // Rings intersecting the far hemisphere must stay outside the frame.
          if(b*sin+e*cos<0){const d=Math.max(.00001,Math.hypot(u,v));u/=d;v/=d}
          u=x+r*u;v=y+r*v
          if(j===0)target.moveTo(u,v)
          else if(j===line.length-1||Math.abs(u-u0)+Math.abs(v-v0)>=skip)target.lineTo(u,v)
          else continue
          u0=u;v0=v
        }
        if(closed)target.closePath()
      }
    }
    const gradient=(a,b)=>{
      const brush=c.createLinearGradient(0,0,w*.64,h)
      brush.addColorStop(0,a);brush.addColorStop(1,b)
      return brush
    }
    const water=gradient('#092137','#050f1e'),land=gradient('#244559','#102739')
    const visited=gradient('#c69954','#714223')
    c.fillStyle=water;c.fillRect(0,0,w,h)
    const shore=new Path2D(),border=new Path2D(),internal=new Path2D(),hot=new Path2D()
    const lit=[],base=new Path2D()
    function district(shape,rings,group,edges){
      if(group){
        const path=new Path2D()
        pathOf(path,rings)
        lit.push({path,group})
      }else pathOf(base,rings)
      if(edges){
        for(const edge of edges){
          if(edge.type==='province'&&stage<2)continue
          pathOf(group&&stage===1?hot:edge.type==='province'?internal:edge.type==='country'?border:shore,[edge.points],false)
        }
      }else if(stage>=2&&!group)pathOf(internal,rings)
    }
    for(const shape of earthBorders.view(box)){
      if((drawCN&&inChina.has(shape.country))||(drawSG&&shape.country==='SG'))continue
      const active=stage===1?atlas.groups[1].get(shape.country):stage===2?atlas.groups[2].get(shape.id):null
      district(shape,earthBorders.rings(shape),active,earthBorders.edges(shape))
      if(stage>=2)candidates.push(shape)
    }
    if(stage===1)candidates.push(...earthBorders.countries)
    for(const code of [drawSG&&'SG',drawCN&&'CN'].filter(Boolean)){
      const regions=earthLocal.regions(code)
      for(const unit of stage===3?earthLocal.areas(code):regions){
        if(!sees(unit.bbox))continue
        const country=({'CN-71':'TW','CN-81':'HK','CN-82':'MO'})[unit.id]||code
        const active=stage===1?atlas.groups[1].get(country):atlas.groups[stage].get(unit.id)
        district(unit,unit.rings,active)
        if(stage===1&&active)pathOf(hot,unit.rings)
        if(stage>=2)candidates.push(unit)
      }
      if(stage===3)for(const region of regions)if(sees(region.bbox))pathOf(border,region.rings)
    }
    c.fillStyle=land;c.fill(base,'evenodd')
    c.lineJoin='round';c.lineCap='round'
    c.strokeStyle='#568da5';c.lineWidth=.95;c.stroke(shore)
    c.strokeStyle='#658599';c.lineWidth=.95;c.stroke(border)
    c.strokeStyle='#98b4c968';c.lineWidth=.7;c.stroke(internal)
    c.fillStyle=visited
    for(const {path} of lit)c.fill(path,'evenodd')
    if(lit.length){
      c.save()
      if(stage===1){
        c.lineWidth=.83;c.strokeStyle=visited
        for(const {path} of lit)c.stroke(path)
      }
      c.lineWidth=1.25;c.strokeStyle='#f7cf82'
      if(!moving){c.shadowColor='#fbb449ae';c.shadowBlur=7}
      if(stage===1)c.stroke(hot)
      for(const l of lit){
        // Avoid outlining every internal division of a visited country.
        if(stage!==1)c.stroke(l.path)
        hits.push(l)
      }
      c.restore()
    }
    if(!moving){
      const shade=c.createRadialGradient(x,y,0,x,y,Math.hypot(x,y))
      shade.addColorStop(.37,'#08111a00');shade.addColorStop(1,'#020914ae')
      c.fillStyle=shade;c.fillRect(0,0,w,h)
    }
    return {hits,candidates}
  }
  function paint(c,w,h,ratio,cam,atlas,stage,moving,photo=false){
    const groups=stage?[...atlas.groups[stage].values()]:atlas.cities
    const r=radius(w,h)*cam.zoom
    const mix=clamp((cam.zoom-1.65)/.32,0,1)
    if(mix<1)earthArt.paint(c,c.canvas.width,c.canvas.height,cam,[],moving,false,lights(atlas.groups[1]))
    c.save();c.scale(ratio,ratio)
    let regions={hits:[],candidates:[]}
    if(mix>0){
      if(mix<1)c.globalAlpha=mix
      regions=regional(c,w,h,cam,atlas,stage,moving)
      c.globalAlpha=1
    }
    function project(point){
      const q=earthArt.project(point,cam)
      const x=w/2+r*q.x,y=h/2+r*q.y
      if(q.z<.035||x<0||x>w||y<0||y>h)return null
      return {x,y,z:q.z,point}
    }
    const pins=[]
    for(const group of photo?[]:groups){
      let q=project(group)
      if(!q&&stage===1)q=group.cities.map(project).find(Boolean)
      if(!q)continue
      q.point=group
      pins.push(q)
      earthArt.beacon(c,q.x,q.y,stage?4.1:4.7)
    }
    if(!moving&&stage&&mix>0){
      // Prioritise large neighbours and reserve clear areas around the user's
      // lights. Map labels are drawn below the tappable overlays.
      c.textAlign='center';c.textBaseline='middle'
      c.font='500 12px -apple-system, sans-serif'
      const occupied=pins.map(q=>[q.x-67,q.y-58,q.x+67,q.y+39])
      if(photo)occupied.push([w/2-92,h/2-82,w/2+92,h/2+22])
      const list=[]
      for(const unit of regions.candidates){
        if(atlas.groups[stage].has(unit.id))continue
        const pos=project(unit)
        if(!pos||pos.y<63||pos.y>h-61)continue
        const [a,b,d,e]=unit.bbox
        const size=(e-b)*Math.min(360,d-a)*Math.cos(unit.lat*rad)*(r*rad)**2
        if(size>850)list.push({...pos,size})
      }
      for(const {point,x,y} of list.sort((a,b)=>b.size-a.size)){
        const name=text(point)?.replace(/特别行政区$/,'')
        if(!name)continue
        const length=c.measureText(name).width/2
        if(x-length<6||x+length>w-6||occupied.some(([l,s,u,v])=>x+length>=l&&x-length<=u&&y>=s&&y<=v))continue
        occupied.push([x-length-12,y-31,x+length+12,y+31])
        c.fillStyle='#b5cfdfbf';c.fillText(name,Math.round(x),Math.round(y))
      }
    }
    c.restore()
    return {pins,hits:regions.hits}
  }
  return {location,layers,stops,level,paint,unproject,anchor,radius,wrap,clamp,lights,framing}
})()
