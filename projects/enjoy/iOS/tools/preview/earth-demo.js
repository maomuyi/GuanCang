// Opt-in review-only integration. A key lives in this page's closure, not
// in the exported file, studio storage, navigation state or saved cards.
window.enjoyGlobeDemo=(()=>{
  // The local server grants just this tab access to the renderer. The
  // browser key never enters the studio or the app document.
  const mapHost='http://127.0.0.1:18737'
  function hostedMap(){
    try{
      if(window.frameElement?.id!=='webview'||parent.location.origin!=='http://127.0.0.1:18736')return ''
      const path=parent.document.querySelector('meta[name=enjoy-local-globe]')?.content||''
      if(/^\/[a-f0-9]{48}\/map$/.test(path))return mapHost+path
    }catch{}
    return ''
  }
  const hosted=hostedMap()
  let credential=''
  function setup(activate){
    const body='<div class="task-body"><p>'+t('用个人 Google 账号领取免费密钥，无需绑卡。当天额度用完后暂停，次日恢复。','Use a personal Google account. No billing required. Maps pause at the daily limit and resume the next day.')+'</p>'+
      '<a class="demo-signup" href="https://console.cloud.google.com/google/maps-hosted/tos" target="_blank" rel="noreferrer noopener">'+
        t('领取免费演示密钥','Get a free demo key')+icon('outward')+'</a>'+
      '<label for="earth-demo-key">Maps Demo Key</label><input id="earth-demo-key" type="password" placeholder="'+
        t('粘贴演示密钥','Paste demo key')+'" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="128">'+
      '<label class="confirm-demo"><input type="checkbox">'+t('我使用的是未绑定账单的演示密钥','This demo key has no billing account')+'</label>'+
      '<small>'+t('只在本页使用，刷新后清除。仅向 Google 请求地图，不上传照片或手记。','Cleared on reload. Requests imagery from Google without uploading photos or journal entries.')+'</small>'+
      '<p class="demo-error" role="alert" hidden></p></div><footer><button type="button" class="primary" disabled>'+
      t('开启实景地球','Enable 3D globe')+'</button></footer>'
    journey.sheet(t('Google 实景地球','Google 3D globe'),body,'earth-connect',panel=>{
      const input=panel.querySelector('#earth-demo-key'),confirm=panel.querySelector('[type=checkbox]')
      const button=panel.querySelector('footer button'),error=panel.querySelector('.demo-error')
      const update=()=>{button.disabled=!input.value.trim()||!confirm.checked;error.hidden=true}
      input.oninput=confirm.onchange=update
      button.onclick=()=>{
        if(!picker.open||!panel.isConnected||!confirm.checked)return
        const key=input.value.trim()
        if(!/^[a-zA-Z0-9_-]{20,128}$/.test(key)){
          error.textContent=t('密钥格式不完整，请重新粘贴。','Check the complete key and paste again.')
          error.hidden=false
          return
        }
        credential=key
        input.value=''
        picker.close()
        activate()
      }
      return ()=>{input.value='';confirm.checked=false}
    },t('取消','Cancel'))
  }

  // A single sandbox survives short trips to a visit or a share card where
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
    frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox'+(hosted?' allow-same-origin':''))
    frame.referrerPolicy=hosted?'origin':'no-referrer'
    frame.addEventListener('load',()=>{
      if(!frame.isConnected||(!hosted&&!credential))return
      frame.contentWindow.postMessage('earth-init',hosted?mapHost:'*',[port2])
    },{once:true})
    if(hosted)frame.src=hosted
    else frame.srcdoc='<!doctype html><html><head><meta name="referrer" content="no-referrer">'+
      '<style>html,body,gmp-map-3d{margin:0;display:block;height:100%;width:100%;overflow:hidden;background:#07111e}</style></head><body>'+
      '<script>('+mountReviewGlobe.toString()+')()</scr'+'ipt>'
    host.append(frame)
    port1.postMessage({action:'init',language,...(hosted?{}:{key:credential})})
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
  const clear=()=>{credential='';release()}
  addEventListener('pagehide',clear)
  addEventListener('pageshow',e=>{
    if(e.persisted&&!credential&&document.querySelector('#app [data-immersive="web"]'))render()
  })
  return Object.freeze({setup,connect,park,clear,enabled:()=>!!(hosted||credential)})
})()
