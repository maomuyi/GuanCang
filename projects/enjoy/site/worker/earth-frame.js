// Standalone renderer for the isolated Maps frame. No access to the journal.
function mountReviewGlobe(authorizedOrigin,webKey,admission){
  if(window===parent)return
  const scriptNonce=document.currentScript.nonce
  const accept=e=>{
    if(e.source!==parent||e.data!=='earth-init'||!e.ports[0])return
    if(e.origin!==authorizedOrigin)return
    window.removeEventListener('message',accept)
    const port=e.ports[0]
    let map,library,Pin,pending,revision,session,manual=false,timer,closed=false,loaded=false,flight=0
    const send=data=>{if(!closed)port.postMessage({...data,revision,session})}
    const fail=()=>{send({event:'failed',quota:admission===429});closed=true}
    window.gm_authFailure=fail
    const camera=({lat,lng,range,tilt,heading})=>({center:{lat,lng,altitude:0},range,tilt,heading})
    const listen=()=>{
      if(!manual||closed)return
      clearTimeout(timer)
      timer=setTimeout(()=>{
        if(!manual||!map?.center||closed)return
        send({event:'camera',lat:map.center.lat,lng:map.center.lng,range:map.range,
          tilt:map.tilt||0,heading:map.heading||0})
      },165)
    }
    function gesture(){
      flight++
      if(!manual)stop()
      manual=true
    }
    function stop(){
      try{return Promise.resolve(map?.stopCameraAnimation?.()).catch(()=>{})}
      catch{return Promise.resolve()}
    }
    async function travel(data){
      const ticket=++flight,endCamera=camera(data.camera)
      await stop()
      if(closed||ticket!==flight)return
      if(data.seconds>0){
        try{
          // Google accepts a camera target here, not a marker altitude mode.
          await map.flyCameraTo({endCamera,durationMillis:Math.round(1000*data.seconds)})
          return
        }catch{
          if(closed||ticket!==flight)return
        }
      }
      try{Object.assign(map,endCamera)}catch{fail()}
    }
    function markers(list){
      const pins=list.map(v=>{
        const mark=new library.Marker3DInteractiveElement({
          position:{lat:v.lat,lng:v.lng,altitude:v.venue?2:0},label:v.label,title:v.label,
          altitudeMode:v.venue?'RELATIVE_TO_MESH':'CLAMP_TO_GROUND',sizePreserved:true,
          collisionBehavior:v.selected?'REQUIRED_AND_HIDES_OPTIONAL':'OPTIONAL_AND_HIDES_LOWER_PRIORITY',
          drawsWhenOccluded:v.selected,zIndex:v.selected?10:1
        })
        const pin=new Pin({background:v.selected?'#fff0c5':'#efb45a',borderColor:'#503011',
          glyphColor:'#412713',scale:v.selected?1.17:.89})
        mark.append(pin)
        const stamp=revision,owner=session
        mark.addEventListener('gmp-click',e=>{
          e.stopPropagation()
          if(stamp!==revision||owner!==session)return
          manual=false;clearTimeout(timer)
          send({event:'pin',id:v.id})
        })
        return mark
      })
      map.replaceChildren(...pins)
    }
    function draw(data){
      if(closed)return
      if(data.action==='close'){
        closed=true;clearTimeout(timer);map?.remove();port.close();return
      }
      if(data.action==='park'){
        flight++;manual=false;clearTimeout(timer);stop();return
      }
      if(data.action!=='show'&&data.action!=='update')return
      if(data.action==='show'){session=data.session;revision=-1}
      if(data.session!==session)return
      if(!library){
        pending={...data,camera:data.camera||pending?.camera}
        return
      }
      if(data.revision<revision)return
      revision=data.revision
      if(!map){
        map=new library.Map3DElement({
          ...camera(data.camera),mode:'SATELLITE',gestureHandling:'GREEDY',
          defaultUIHidden:true,minAltitude:18,maxAltitude:38000000,maxTilt:72
        })
        map.addEventListener('gmp-error',fail)
        for(const event of ['pointerdown','wheel','keydown'])
          map.addEventListener(event,gesture,{passive:true,capture:true})
        for(const event of ['gmp-centerchange','gmp-rangechange','gmp-headingchange','gmp-tiltchange'])
          map.addEventListener(event,listen)
        map.addEventListener('gmp-steadychange',e=>{
          if(!loaded&&e.isSteady!==false){loaded=true;send({event:'mounted'})}
        })
        document.body.append(map)
      }else if(data.camera){
        manual=false;clearTimeout(timer)
        travel(data)
      }
      if(data.pins)markers(data.pins)
      if(data.action==='show'&&loaded)send({event:'mounted'})
    }
    window.loadGlobe=async()=>{
      try{
        const [geo,icons]=await Promise.all([google.maps.importLibrary('maps3d'),google.maps.importLibrary('marker')])
        if(closed)return
        library=geo;Pin=icons.PinElement
        if(pending)draw(pending)
        pending=null
      }catch{fail()}
    }
    let requested=false
    port.onmessage=({data})=>{
      if(closed)return
      try{
        if(data.action==='init'&&!requested){
          requested=true
          const script=document.createElement('script')
          if(!webKey)return fail()
          const url=new URL('https://maps.googleapis.com/maps/api/js')
          url.search=new URLSearchParams({key:webKey,loading:'async',callback:'loadGlobe',v:'weekly',
            auth_referrer_policy:'origin',libraries:'maps3d,marker',language:data.language==='en'?'en':'zh-CN'})
          script.referrerPolicy='origin'
          script.nonce=scriptNonce
          script.src=url.href
          script.async=true
          script.onerror=fail
          script.onload=()=>script.remove()
          document.head.append(script)
        }else draw(data)
      }catch{fail()}
    }
  }
  window.addEventListener('message',accept)
}
