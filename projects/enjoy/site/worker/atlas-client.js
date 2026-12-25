// The renderer runs in its own same-site document. It receives camera and marker data only.
window.enjoyGlobeDemo=(()=>{
  // A single frame survives short trips to a visit or a share card where
  // the browser supports state-preserving reparenting. Never cache imagery.
  let currentFrame,retire
  function release(){
    clearTimeout(retire)
    if(!currentFrame)return
    currentFrame.port.close()
    currentFrame.frame.remove()
    currentFrame=null
  }
  function park(){
    const item=currentFrame
    if(!item?.loaded||item.parked||!item.frame.isConnected||!document.body.moveBefore)return
    try{document.body.moveBefore(item.frame,null)}catch{return}
    item.parked=true
    item.frame.hidden=true
    item.frame.inert=true
    item.frame.onerror=null
    item.port.onmessage=null
    item.port.postMessage({action:'park'})
    retire=setTimeout(release,35000)
  }
  function create(host,language){
    const {port1,port2}=new MessageChannel()
    const frame=document.createElement('iframe')
    frame.title=t('Google 3D 实景地图','Google 3D satellite map')
    // An opaque sandbox removes the HTTP Referer in Chromium. Use a
    // site-owned, CSP-restricted document for the Google browser SDK.
    frame.allow="camera 'none'; microphone 'none'; geolocation 'none'"
    frame.referrerPolicy='origin'
    frame.addEventListener('load',()=>{
      if(!frame.isConnected)return
      frame.contentWindow.postMessage('earth-init',parent.location.origin,[port2])
    },{once:true})
    frame.src=new URL('/atlas-render',parent.location.origin).href
    host.append(frame)
    port1.postMessage({action:'init',language})
    return {frame,port:port1,language}
  }
  function connect(host,receive,fail){
    clearTimeout(retire)
    const language=t('zh-CN','en')
    if(currentFrame?.parked&&currentFrame.language===language&&currentFrame.frame.isConnected){
      try{host.moveBefore(currentFrame.frame,null)}catch{release()}
    }else release()
    const item=currentFrame??=create(host,language)
    const {frame,port}=item
    item.parked=false
    frame.hidden=false
    frame.inert=false
    frame.onerror=fail
    let session
    port.onmessage=({data})=>{
      if(currentFrame!==item||item.parked||!frame.isConnected||data.session&&data.session!==session)return
      if(data.event==='mounted')item.loaded=true
      receive(data)
    }
    return {
      send:m=>{
        if(currentFrame!==item||item.parked)return
        session=m.session
        port.postMessage(m)
      },
      dispose:()=>{if(currentFrame===item&&!item.parked)release()}
    }
  }
  addEventListener('pagehide',release)
  addEventListener('pageshow',e=>{
    if(e.persisted&&document.querySelector('#app [data-immersive="web"]'))render()
  })
  return Object.freeze({setup:run=>run(),connect,park,clear:release,enabled:()=>true})
})()
