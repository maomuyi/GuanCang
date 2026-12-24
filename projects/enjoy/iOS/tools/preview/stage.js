;(async()=>{
  const $=id=>document.getElementById(id)
  const $$=selector=>Array.from(document.querySelectorAll(selector))
  function bytes(encoded){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded)
    const raw=atob(encoded),result=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)result[i]=raw.charCodeAt(i)
    return result
  }
  async function manifest(){
    const node=$('docs')
    node.remove()
    if(node.type==='application/json')return JSON.parse(node.textContent)
    const stream=new Blob([bytes(node.textContent)]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).json()
  }
  const [documents,assetPaths,binaries,voices]=await manifest()
  const media=$('media').textContent
  $('media').remove()
  const digits=new Uint8Array(128)
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;:=>?@^_`{|}~'
  for(let i=0;i<alphabet.length;i++)digits[alphabet.charCodeAt(i)]=i
  function unpack([start,end,size]){
    if(size==null)return bytes(media.slice(start,end))
    const data=new Uint8Array(size)
    for(let i=start,j=0;i<end;i+=5){
      let word=0
      for(let k=i;k<i+5;k++)word=word*85+digits[media.charCodeAt(k)]
      data[j++]=word>>>24
      if(j<size)data[j++]=word>>>16
      if(j<size)data[j++]=word>>>8
      if(j<size)data[j++]=word
    }
    return data
  }
  const urls=new Map(),misses=new Set()
  const widgets=!!assetPaths['widget-zh-medium-photo.png']
  if(widgets) {
    paths.push(['桌面入口','M01','Widgets'])
    notes.Widgets=['桌面一按就到','小号组件直接拍菜单。中号还有找餐厅、记一顿和想吃。点图里的按钮，试试从桌面进入。','从组件拍菜单','scanWidget','apple','tv']
  }
  const web=$('webview'),guestFrame=$('guest'),hardware=$('hardware')
  const $desk=document.documentElement
  const detailStart=$desk.hasAttribute('data-interiors')
  const advisorStart=$desk.hasAttribute('data-advisor')
  const voiceStart=$desk.hasAttribute('data-voice')
  const figuresStart=$desk.hasAttribute('data-figures')
  const venuesStart=$desk.hasAttribute('data-venues')
  if(venuesStart) primaryScenes.find(row=>row[0]==='H04')[1]='全部餐厅'
  const mainScenes=figuresStart?figureScenes:voiceStart?voiceScenes:advisorStart?advisorScenes:primaryScenes
  let scenes=detailStart?detailScenes:mainScenes
  const modes={
    slab:['18 Pro',402,874,'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4q0-2 2-2m3 3h4m-4 14h4'],
    slabMax:['18 Pro Max',440,956,'M7 1h10a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3q0-2 2-2m3 3h4m-4 16h4'],
    slabTurn:['18 Pro 横屏',874,402],
    slabMaxTurn:['18 Pro Max 横屏',956,440],
    duoFold:['Duo 折叠',466,678,'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6q-2 0-2-2V4q0-2 2-2zm9 0v20'],
    duoTurn:['外屏横向',678,466,'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4q-2 0-2-2V6q0-2 2-2zm4 0v16'],
    duoOpen:['Duo 横屏',951,669,'M5 4h14a3 3 0 0 1 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3zm7 0v16'],
    duoPort:['Duo 竖屏',669,951,'M7 2h10q3 0 3 3v14q0 3-3 3H7q-3 0-3-3V5q0-3 3-3zm-3 10h16']
  }
  const icons={next:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',link:'M6 18 18 6M7 6h11v11',
    reset:'M4 3v6h6M4 9a8.5 8.5 0 1 1 0 6',grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
    close:'m6 6 12 12M18 6 6 18',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
    return:'M21 18v-3q0-6-7-6H3m6-6L3 9l6 6'}
  const icon=(name,cls='')=>'<svg viewBox="0 0 24 24" class="svg '+cls+'" aria-hidden="true"><path d="'+(icons[name]||name)+'"/></svg>'
  const num=n=>String(n).padStart(2,'0')
  const mark=(i,total)=>'<div class="index-mark"><b>'+num(i+1)+'</b><i></i>'+num(total)+'</div>'
  const memory=()=>{
    const map=new Map()
    return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),clear:()=>map.clear()}
  }
  const storage=memory(),guestStorage=memory()
  const api=()=>(activeExample?lab:web)?.contentWindow?.tour
  let device='slab',stage='tour',key='H01',chapter=0,live={},usingGuest=false,invitation='',lang='zh'
  let loaded=false,errTimer,layoutTick,actLock=false,initialOpen=true
  const warnings=[]
  function error(msg){
    warnings.push(String(msg).slice(0,200))
    $('alert').textContent='这个页面没有成功打开。请从目录重试。'
    $('alert').hidden=false
    clearTimeout(errTimer)
    errTimer=setTimeout(()=>$('alert').hidden=true,5000)
  }
  function voiceBytes(line){
    // decodeAudioData transfers its input, so even replay needs a new buffer.
    if(Object.hasOwn(voices,line))return unpack(voices[line]).buffer
  }
  function art(path){
    if(!path || typeof path!=='string' || path.startsWith('data:') || path.startsWith('blob:')) return path
    const id=assetPaths[path] || assetPaths[path.replace(/^\.\//,'')]
    if(!id){
      if(/\.(jpe?g|png|svg|webp)$/i.test(path))misses.add(path)
      return path
    }
    if(!urls.has(id)){
      const [type,range]=binaries[id]
      urls.set(id,URL.createObjectURL(new Blob([unpack(range)],{type})))
    }
    return urls.get(id)
  }
  function buildPage(html){
    return html.replace(/url\((\.\.\/sg-satay\.jpg|taste\.svg)\)/g,(_,file)=>'url("'+art(file)+'")')
  }
  function openRoom(secret){
    if(invitation!==secret)guestStorage.clear()
    invitation=secret
  }
  function endRoom(){
    invitation=''
    guestStorage.clear()
    if(usingGuest)host()
    guestFrame.removeAttribute('srcdoc')
  }
  async function relay(_,request){
    const msg=JSON.parse(request.body)
    const response=invitation&&msg.key===invitation?api().receive(msg):{error:'邀请已失效',code:'closed'}
    const copy=JSON.parse(JSON.stringify(response))
    return {ok:true,status:200,json:async()=>copy}
  }
  function guest(){
    if(!invitation)return
    usingGuest=true
    web.hidden=true
    guestFrame.hidden=false
    if(guestFrame.dataset.invite!==invitation || !guestFrame.hasAttribute('srcdoc')){
      guestFrame.dataset.invite=invitation
      guestFrame.srcdoc=documents.guest
    }
    key='Guest'
    refresh()
  }
  function guestReady(){if(usingGuest)refresh()}
  function host(){
    usingGuest=false
    guestFrame.hidden=true
    web.hidden=false
    key=api()?.current()||'H01'
    refresh()
  }
  function resize(){
    cancelAnimationFrame(layoutTick)
    layoutTick=requestAnimationFrame(()=>{
      if(stage!=='tour')return
      const [,w,h]=modes[device]
      const t=$('theater')
      const wrap=$('tour')
      const gap=parseFloat(getComputedStyle(wrap).columnGap)||0
      const padding=parseFloat(getComputedStyle(wrap).paddingLeft)||0
      const compact=getComputedStyle($('context')).display==='none'
      const used=compact?0:
        document.querySelector('.scenes').getBoundingClientRect().width+
        $('context').getBoundingClientRect().width+gap*2
      const availableWidth=wrap.clientWidth-2*padding-used-10
      const availableHeight=t.clientHeight-8
      const scale=Math.max(.2,Math.min(1.07,availableWidth/(w+24),availableHeight/(h+24)))
      $desk.style.setProperty('--scale',scale.toFixed(5))
    })
  }
  function size(mode){
    device=mode
    hardware.dataset.device=mode
    const [,w,h]=modes[mode]
    $desk.style.setProperty('--cw',(w+24)+'px')
    $desk.style.setProperty('--ch',(h+24)+'px')
    document.body.classList.toggle('narrow-scenes',innerWidth>856 &&
      ((mode==='duoOpen'&&innerWidth<1310)||(mode==='duoPort'&&innerWidth<1070)))
    const selected=mode==='duoTurn'?'duoFold':mode.replace(/Turn$/,'')
    for(const button of $$('[data-size]'))button.setAttribute('aria-pressed',button.dataset.size===selected)
    resize()
  }
  function frame(){
    hardware.dataset.bars=!usingGuest&&live.bars==='dark'?'dark':'light'
    const show=live.mode===device && (live.rail || live.utility) && !usingGuest
    if(show) {
      hardware.dataset.rail=device==='duoOpen'&&live.expanded && !live.utility && !live.modal?'full':'compact'
      hardware.dataset.edge=live.side
    } else {
      delete hardware.dataset.rail
      delete hardware.dataset.edge
    }
    const [name,w,h]=modes[device]
    const canChoose=show&&['duoFold','duoOpen','duoTurn'].includes(device)
    let controls=''
    if(device.startsWith('slab')){
      controls='<div class="device-options"><button data-rotate>'+icon('reset')+'旋转</button></div>'
    }else if(canChoose){
      controls='<div class="device-options">'+['left','right'].map(side=>'<button data-side="'+side+'" aria-pressed="'+(live.side===side)+'">'+(side==='left'?'左侧栏':'右侧栏')+'</button>').join('')+
        (device==='duoOpen' && live.rail && !live.modal ?'<button data-expand>'+(live.expanded?'收起':'展开')+'</button>':'')+
        (['duoFold','duoTurn'].includes(device)?'<button data-rotate>'+icon('reset')+'旋转</button>':'')+'</div>'
    }
    return '<div class="device-info"><div><b>'+name+'</b><span>'+w+' × '+h+' pt</span></div>'+controls+'</div>'
  }
  const locationIndex=route=>{
    const top=scenes.findIndex(([id])=>route===id)
    if(top!==-1)return top
    if(scenes!==primaryScenes)return -1
    const group=paths.find(([,parent,keys])=>keys.split(' ').includes(route))?.[1]
    const parent=route==='L03'||route==='L01'?'Plans':route==='D03'?'House':group
    return scenes.findIndex(([id])=>id===parent)
  }
  // A second WebView protects the user's main walkthrough, including an
  // open sheet and unsaved typing. Switching examples retires that view.
  let lab,mainState={},stepID='',sourceID='',activeExample=false,worked=false,lastSide,showNight=false
  const scratch=memory()
  function catalogue(active){
    document.body.toggleAttribute('data-examples',active)
    $('sceneScope').hidden=active
    $('sceneRows').hidden=active
    $('exampleRows').hidden=!active
    document.querySelector('.scenes .side-label').textContent=active?'细节走查':'预览场景'
    const label=active?'全部细节':'全部页面'
    document.querySelector('.all-pages').innerHTML=icon('grid')+'<span>'+label+'</span>'+icon('next','chev')
    document.querySelector('.all-pages').title=label
    document.querySelector('.all-pages').setAttribute('aria-label',label)
    $('directory-title').textContent=label
    $('routes').hidden=active
    $('detailRoutes').hidden=!active
    for(const b of document.querySelectorAll('.mode button'))b.setAttribute('aria-pressed',
      b.dataset.mode===(stage==='study'?'study':active?'moments':'tour'))
    $('reset').title=active?'重放本例':'重置演示'
    $('reset').setAttribute('aria-label',$('reset').title)
    $('reset').innerHTML=icon('reset')+'<span>'+(active?'重放':'重置')+'</span>'
  }
  function leaveExamples(){
    if(!activeExample)return
    activeExample=false
    lab?.remove()
    lab=null
    scratch.clear()
    web.hidden=false
    live=mainState
    key=live.key||'H01'
    lang=live.language||'zh'
    loaded=true
    catalogue(false)
    hardware.classList.add('ready')
    refresh()
    api().report()
  }
  function renderExample(){
    const index=examples.findIndex(e=>e[0]===stepID)
    const [id,label,,title,body,call]=examples[index]
    const next=examples[(index+1)%examples.length]
    const action=live.busy?'正在识别…':worked?'重新体验':call
    const caption=live.night && id==='Meals'?'左右滑换餐厅。轻点大图看整桌搭配。':
      id==='Translated' && lab?.contentDocument?.querySelector('.caption-rail:not([hidden]) button')?
        '横滑左侧菜图，点开详情。按住右侧菜单看原文。':
      id==='Translated' && !lab?.contentDocument?.querySelector('.caption-links button')?
        '按住查看原图，松手看双语对照。轻点菜单放大。':body
    const currentRow=document.querySelector('#exampleRows [data-example="'+id+'"]')
    if(currentRow?.getAttribute('aria-current')!=='true'){
      for(const b of $$('[data-example]'))b.setAttribute('aria-current',b.dataset.example===id)
      currentRow?.scrollIntoView({block:'nearest',inline:'nearest'})
    }
    $('context').innerHTML=mark(index,examples.length)+'<h1>'+title+'</h1><p>'+caption+'</p>'+
      '<button class="action" data-try="'+id+'" '+(!loaded||live.busy?'disabled':'')+'>'+action+icon('next')+'</button>'+frame()+
      '<div class="stepper"><button data-example="'+examples[(index-1+examples.length)%examples.length][0]+'" aria-label="上一个细节">'+icon('back')+'</button>'+
      '<button data-example="'+next[0]+'"><span>下一项 · '+next[1]+'</span>'+icon('next')+'</button></div>'+
      '<small class="note">每项使用独立示例，可在手机里直接操作。</small>'
    $('jumpMenu').innerHTML=icon('grid')+'<span>'+label+'</span>'
    $('jumpMenu').setAttribute('aria-label','全部细节，当前为'+label)
    const mobile=$('mobileNext')
    delete mobile.dataset.act
    mobile.dataset.try=id
    mobile.innerHTML='<span>'+action+'</span>'+icon('next')
    mobile.setAttribute('aria-label',action)
    mobile.disabled=!loaded||!!live.busy
    $('appearance').disabled=!loaded||!!live.busy
    resize()
  }
  function launchExample(id,initialSide){
    if(!exampleByKey(id))return
    if(stage==='study')view('tour')
    if(usingGuest)host()
    if($('directory').open)$('directory').close()
    lastSide=initialSide||live.side||lastSide
    if(!activeExample){
      mainState=live
      showNight=!!live.night
    }
    activeExample=true
    sourceID=''
    worked=false
    catalogue(true)
    stepID=id
    lab?.remove()
    scratch.clear()
    web.hidden=true
    loaded=false
    live={...live,busy:false,modal:false}
    lab=document.createElement('iframe')
    lab.id='example-view'
    lab.title='ENJOY · '+exampleByKey(id)[1]
    lab.setAttribute('allow','clipboard-write')
    const local=buildPage(documents.main)
      .replaceAll('parent.studio.','parent.studio.sample.')
      .replace('</head>','<script>'+documents.examples+'<\/script></head>')
    $('glass').insertBefore(lab,guestFrame)
    lab.srcdoc=local
    renderExample()
  }
  function exampleChanged(info){
    if(!activeExample)return
    live=info
    if(sourceID && sourceID!==info.key)worked=true
    if(info.busy)worked=true
    if(info.side)lastSide=info.side
    if(loaded)showNight=!!info.night
    refresh()
  }
  async function exampleReady(){
    const instance=lab
    if(!instance||!activeExample)return
    try{
      const page=instance.contentWindow
      sourceID=''
      await page.enjoyExample(stepID,showNight,lastSide)
      if(instance!==lab)return
      sourceID=page.tour.current()
      live.key=sourceID
      worked=false
      loaded=true
      instance.dataset.ready=stepID
      refresh()
    }catch(e){
      if(instance!==lab)return
      loaded=true
      error(e.message)
      console.error(e)
      refresh()
    }
  }
  async function exampleAction(id){
    if(!loaded || !activeExample || live.busy)return
    if(worked || id!==stepID)return launchExample(id)
    const w=lab.contentWindow
    try {
      await w.enjoyTrigger(id)
      if(!['Meals','Portions','Translated','PlateSize','Split'].includes(id))worked=true
      w.tour.report()
      refresh()
    }catch(e){error(e.message)}
  }
  const sample={storage:scratch,art,widgets,language:()=>lang,ready:exampleReady,changed:exampleChanged,error,
    openRoom:()=>{},endRoom:()=>{},guest:()=>launch('Guest')}
  const aliases={
    Consult:'顾问建议',SideBySide:'餐厅对比',Tune:'日期与人数',Tasting:'套餐详情',
    House:'餐厅菜单',Host:'主人安排',G01:'客人请柬',H01:'首页推荐',H02:'城市与筛选',H03:'餐厅地图',H04:'搜索餐厅',H05:'消息中心',H06:'整组推荐',H07:'双人搭配',
    D01:'餐厅菜单',Details:'分店详情',Guide:'双语图文',D02:'菜单来源',D03:'菜品详情',Cart:'购物车',Options:'菜品规格',
    X01:'餐饮顾问',X03:'拍菜单',X04:'核对菜单',X05:'和店员沟通',F01:'发现',F02:'写短评',F03:'帖子详情',Compare:'同菜对比',Resume:'继续点菜',
    T01:'这一桌',T02:'搭配条件',T03:'搭配预览',T04:'费用与营养',T05:'给店员看',T06:'搭配方案',Present:'逐道展示',
    C01:'发起邀请',C02:'成员与记录',Guest:'客人点菜',L01:'我的餐桌',L02:'美食清单',L03:'编辑用餐计划',
    S01:'食旅地球',Places:'到访餐厅',VisitHistory:'同店足迹',FootprintCard:'分享星图',S02:'记一顿',S03:'用餐详情',S05:'食旅回顾',Awards:'美食成就',BadgeOrbit:'徽章星球',Badge:'徽章详情',AwardCard:'成就分享卡',Map:'足迹地图',Find:'搜索手记',Want:'想吃',Plans:'用餐计划',
    M01:'我的',M03:'饮食档案',M04:'设置与隐私',M06:'数据与权限',M07:'意见反馈',M08:'关于 ENJOY',M09:'iCloud 同步',
    M10:'存储空间',M11:'版本与更新',M12:'隐私政策',M13:'用户协议',M14:'常见问题',Capture:'照片检查',
    People:'同行人',Quiz:'口味测试',Read:'识别结果',Widgets:'桌面小组件'
  }
  function navigation(){
    const groups=exampleGroups.map((label,i)=>[label,examples.slice(boundaries[i],boundaries[i+1])])
    $('exampleRows').innerHTML=groups.map(([label,items])=>'<section><h3>'+label+'</h3>'+
      items.map(([id,title,symbol])=>'<button data-example="'+id+'" aria-label="'+title+'" title="'+title+'">'+
        icon(symbol)+'<span>'+title+'</span>'+icon('next','chev')+'</button>').join('')+'</section>').join('')
    $('detailRoutes').innerHTML=groups.map(([label,items])=>'<section><h2>'+label+'</h2><div class="route-grid">'+
      items.map(([id,title,,heading])=>'<button data-index="'+title+' '+heading+'" data-example="'+id+'">'+title+'</button>').join('')+
      '</div></section>').join('')+'<p id="no-details" hidden>没有找到这个细节</p>'
    for(const button of $$('#sceneScope button'))button.setAttribute('aria-pressed',
      (button.dataset.scope==='details')===(scenes===detailScenes))
    $('sceneRows').innerHTML=scenes.map(([id,caption,symbol],n)=>
      ([3,6,9].includes(n)?'<div class="rule"></div>':'')+
      '<button title="'+caption+'" aria-label="'+caption+'" data-jump="'+id+'">'+icon(symbol)+'<span>'+caption+'</span>'+icon('next','chev')+'</button>').join('')
    document.querySelector('.all-pages').innerHTML=icon('grid')+'<span>全部页面</span>'+icon('next','chev')
    document.querySelector('.all-pages').setAttribute('aria-label','全部页面')
    document.querySelector('.all-pages').title='全部页面'
    $('routes').innerHTML=paths.map(([title,n,keys])=>'<section><h2>'+title+'</h2><div class="route-grid">'+keys.split(' ').map(id=>
      '<button data-jump="'+id+'" data-index="'+id+' '+aliases[id]+' '+notes[id][0]+' '+title+'">'+aliases[id]+'</button>').join('')+'</div></section>').join('')+
      '<p id="no-pages" hidden>没有找到这个页面</p>'
  }
  function refresh(){
    if(stage!=='tour')return
    $('appearance').setAttribute('aria-pressed',String(!!live.night))
    $('appearance').disabled=!loaded||!!live.busy||usingGuest
    $('appearance').title=live.night?'切换浅色':'切换深色'
    $('appearance').setAttribute('aria-label',$('appearance').title)
    $('appearance').innerHTML=icon(live.night?'M12 4v-2m0 18v2M4 12H2m18 0h2M6 6 4.6 4.6M18 18l1.4 1.4M6 18l-1.4 1.4M18 6l1.4-1.4M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0':'M20 14.4A8.8 8.8 0 0 1 9.6 4a8.7 8.7 0 1 0 10.4 10.4Z')
    if(activeExample)return renderExample()
    delete $('mobileNext').dataset.try
    const note=(!usingGuest&&notes[live.detail])||notes[key]||notes.H01
    const custom=!usingGuest && (figuresStart || live.detail==='Directory') && figureNotes[live.detail||key]
    const [heading,description,cta,action]=custom||note
    const [a,b]=note.slice(4)
    const lead=description
    const selected=locationIndex(key)
    for(const button of $$('#sceneRows button'))button.setAttribute('aria-current',button.dataset.jump===scenes[selected]?.[0])
    for(const button of $$('#routes button'))button.setAttribute('aria-current',button.dataset.jump===key)
    const primary=live.busy&&!usingGuest?'正在识别…':action==='splitBill'&&live.modal?'增加一位付款人':cta
    const refs=[a,b].map(id=>{
      const [name,feature,decision]=studies[id]
      return '<button class="ref-row" data-study="'+id+'"><div class="ref-link">'+name+icon('link')+'</div>'+
        '<small>'+(hints[id]||decision)+'</small></button>'
    }).join('')
    const ctaHTML='<span>'+primary+'</span>'+icon('next')
    const repeat=live.priceSample&&!usingGuest?'<button class="price-sample" data-act="priceSample">'+
      icon('M3 10v4h4l5 4V6L7 10H3m13-1a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12')+
      (live.priceSample==='normal'?'用正常语速再听金额':'慢一点听金额')+'</button>':''
    const old=$('context').querySelector('button:focus')
    const last=old?.dataset.side||''
    $('context').innerHTML=(selected<0?'':mark(selected,scenes.length))+'<h1>'+heading+'</h1><p>'+lead+'</p>'+
      '<button class="action" data-act="'+action+'" '+(live.busy?'disabled':'')+'>'+ctaHTML+'</button>'+repeat+
      frame()+(custom?'':'<section class="reference"><div class="side-label">设计借鉴</div>'+refs+
      '<button class="study-more" data-study="'+a+'">查看交互研究 '+icon('next')+'</button></section>')
    if(last)$('context').querySelector('[data-side="'+last+'"]')?.focus({preventScroll:true})
    $('jumpMenu').innerHTML=icon('grid')+'<span>'+aliases[key]+'</span>'
    $('jumpMenu').setAttribute('aria-label','全部页面，当前为'+aliases[key])
    $('mobileNext').innerHTML=ctaHTML
    $('mobileNext').dataset.act=action
    $('mobileNext').disabled=!!live.busy
    $('mobileNext').setAttribute('aria-label',primary)
    resize()
  }
  function changed(info){
    mainState=info
    if(activeExample)return
    live=info
    lang=info.language
    if (usingGuest)return
    key=info.key
    refresh()
  }
  function ready(routes,glyph){
    Object.assign(icons,glyph)
    document.body.dataset.routes=routes.length
    loaded=true
    hardware.classList.add('ready')
    navigation()
    refresh()
    if(initialOpen){
      initialOpen=false
      const [target,form,theme]=location.hash.slice(1).split('@')
      const tier=$desk.hasAttribute('data-atlas')?['Country','Province','City'].indexOf(target)+1:0
      const venue=$desk.dataset.venue
      const route=tier?'S01':target==='M15'?'M11':target || $desk.dataset.advisor || ($desk.hasAttribute('data-earth') && 'S01') || ($desk.hasAttribute('data-awards') && 'Awards') || ($desk.hasAttribute('data-menu') && 'D01') ||
        (venuesStart?'H04':figuresStart?$desk.dataset.figures:detailStart?'D03':voiceStart?'X01':advisorStart?'Consult':venue?'House':'')
      if(Object.hasOwn(modes,form))size(form)
      if(theme==='day')api().appearance()
      if(!target && $desk.hasAttribute('data-bilingual'))perform(()=>api().launch('Bilingual'))
      if(!target && $desk.hasAttribute('data-portions'))perform(()=>api().launch('Portions'))
      if(exampleByKey(route))requestAnimationFrame(()=>launchExample(route,form==='duoOpen'?'right':null))
      if(paths.some(([,n,list])=>list.split(' ').includes(route)))requestAnimationFrame(()=>{
        // The paired Device Hub capture uses a right-hand bar when open.
        if (form==='duoOpen') api().side('right')
        // The first frame already shows Home. Re-opening it here can
        // reshuffle the draw order under a pointer that's already down.
        if(route!=='H01')perform(()=>api().launch(route,true,venue,tier))
      })
    }
  }
  const hints={
    juice:'滑动切换时，主要动作留在原位。',clock:'上拉展开，下拉回到刚才的封面。',receipt:'先看原图，识别后再核对金额。',
    tv:'大图先给推荐，点进去看菜单。',prime:'点一下就能换一家餐厅。',disney:'点一次收藏，再点一次取消。',
    spotify:'在导航边上接着上一次操作。',music:'在当前页展开或收起清单。',netflix:'收起快捷入口，保留记录。',
    uber:'一起选择，由发起人核对。',doordash:'按人和按桌分别看预算。',translate:'看译文时随时能核对原图。',
    beli:'把去过和想去的店分开。',maps:'用清单整理地点，记下备注。',airbnb:'把日期和收藏放在一起。',resy:'计划和预订分别处理。',
    photos:'沿着时间翻看照片。',journal:'从手记正文找回一顿饭。',letterboxd:'记一次经历，短评可以以后再写。',
    apple:'让内容有更多阅读空间。',duo:'让导航随可用宽度变化。',sheets:'改完就回到原来的位置。'
  }


  function view(name){
    const study=name==='study'
    stage=name
    document.body.dataset.mode=name
    for(const b of $$('button[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===name)
    $('study').hidden=!study
    $('tour').inert=study
    $('tour').style.position=study?'fixed':''
    $('tour').style.width=study?'100%':''
    $('tour').style.visibility=study?'hidden':''
    window.scrollTo(0,0)
    if(!study){refresh();size(device)}
  }
  function research(index=chapter,highlight=''){
    chapter=index
    view('study')
    const [tab,title,desc,ids,where,label]=chapters[index]
    $('chapterList').innerHTML='<div class="side-label">产品研究</div>'+chapters.map(([title],i)=>
      '<button data-chapter="'+i+'" aria-current="'+(i===index)+'"><span class="section-index">'+num(i+1)+'</span>'+title+'</button>').join('')+
      '<div class="rule"></div><button data-mode="tour">'+icon('return')+'返回交互原型</button><div class="count-note">16 款产品 · 3 份平台资料 · 3 段视频</div>'
    const linkTo=route=>exampleByKey(route)?'data-example="'+route+'"':'data-jump="'+route+'"'
    const heading=exampleByKey(where)?.[3]||notes[where]?.[0]
    $('article').innerHTML=mark(index,chapters.length)+'<h1>'+title+'</h1><p>'+desc+'</p>'+
      '<div class="study-lead"><b>'+heading+'</b><button class="high" '+linkTo(where)+(index===5?' data-wide="true"':'')+'>'+label+icon('next')+'</button></div>'+
      ids.map(id=>{
        const [product,feature,choice,route,link]=studies[id]
        return '<article id="study-'+id+'" class="study-card'+(id===highlight?' selected':'')+'"><header><h2>'+product+
          '</h2><a href="'+sources[id]+'" target="_blank" rel="noopener noreferrer">'+link+icon('link')+'</a></header>'+
          '<div class="columns"><div><small>参考交互</small><p>'+feature+'</p></div><div><small>在 ENJOY 里</small><p>'+choice+
          '</p><button class="study-more" '+linkTo(route)+(id==='duo'?' data-wide="true"':'')+'>试试「'+(exampleByKey(route)?.[1]||aliases[route])+'」'+icon('next')+'</button></div></div></article>'
      }).join('')+
      '<p class="source-note">右上角可打开原资料。原型里的拍摄、语音、位置和同桌加入均使用本地示例，不会向餐厅发出订单。</p>'+
      (index<chapters.length-1?'<button class="chapter-next" data-chapter="'+(index+1)+'">下一章 · '+chapters[index+1][0]+icon('next')+'</button>':
        '<button class="chapter-next" data-mode="tour">返回交互原型'+icon('next')+'</button>')
    document.querySelector('#chapterList [aria-current=true]').scrollIntoView({block:'nearest',inline:'nearest'})
    window.scrollTo(0,0)
    if(highlight && ids.indexOf(highlight)>0)$('study-'+highlight)?.scrollIntoView({block:'center'})
    $('article').focus({preventScroll:true})
  }
  function filter(value){
    const text=value.toLowerCase().trim().split(/\s+/)
    let count=0
    for(const section of $$(activeExample?'#detailRoutes section':'#routes section')){
      let visible=0
      for(const b of section.querySelectorAll('button')){
        b.hidden=!text.every(v=>b.dataset.index.toLowerCase().includes(v))
        if(!b.hidden)visible++
      }
      section.hidden=!visible
      count+=visible
    }
    $(activeExample?'no-details':'no-pages').hidden=count!==0
    $(activeExample?'detailRoutes':'routes').scrollTop=0
  }
  function directory(){
    const input=document.querySelector('.search-dir input')
    input.value=''
    filter('')
    $('directory').showModal()
    if(innerWidth>700)input.focus()
    else $('directory').querySelector('[data-close]').focus()
  }
  async function perform(job,navigating=false){
    // The walkthrough cancels an in-flight read when leaving the scanner.
    // Keep the old job's finally block from unlocking the replacement.
    if(!loaded || (actLock&&!(navigating&&live.busy)))return
    const token=actLock={}
    try{
      await job()
      if(actLock===token)api().report()
    }catch(e){if(actLock===token){error(e.message);console.error(e)}}
    finally{if(actLock===token)actLock=false}
  }
  function launch(route,wide=false){
    if(activeExample)leaveExamples()
    if(!loaded)return
    if (stage==='study')view('tour')
    if (usingGuest)host()
    if (wide)size('duoOpen')
    if ($('directory').open)$('directory').close()
    $('context').scrollTop=0
    return perform(()=>api().launch(route),true)
  }
  function clock(){
    const t=new Date()
    $('time').textContent=t.toLocaleTimeString('en-GB',{timeZone:'Asia/Singapore',hour:'2-digit',minute:'2-digit'})
  }
  function start(kind){
    loaded=false
    actLock=false
    hardware.classList.remove('ready')
    if (usingGuest)host()
    endRoom()
    live={}
    key='H01'
    lang='zh'
    storage.clear()
    if(kind==='new')storage.setItem($desk.hasAttribute('data-atlas')?'enjoy.rehearsal.atlas.v2':'enjoy.rehearsal.v2',JSON.stringify({libraryInitialized:true}))
    web.srcdoc=buildPage(documents.main)
  }
  function init(){
    $('logo').src=art('logo.png')
    const ico=document.createElement('link')
    ico.rel='icon';ico.href=art('logo.png');document.head.append(ico)
    document.querySelector('.devices').innerHTML=Object.entries(modes).filter(([mode])=>!mode.endsWith('Turn')).map(([mode,[name,w,h,path]])=>
      '<button data-size="'+mode+'" title="'+name+' '+w+' × '+h+' pt">'+icon(path)+'<span>'+name+'</span><small>'+w+'×'+h+'</small></button>').join('')
    $('reset').innerHTML=icon('reset')+'<span>重置</span>'
    document.querySelector('#directory [data-close]').innerHTML=icon('close')
    document.querySelector('.search-dir span').innerHTML=icon('search')
    const search=document.querySelector('.search-dir input')
    search.oninput=()=>filter(search.value)
    search.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing)document.querySelector(activeExample?'#detailRoutes button:not([hidden])':'#routes button:not([hidden])')?.click()}
    for (const d of $$('dialog'))d.onclick=event=>{
      if(event.target!==d)return
      const rect=d.getBoundingClientRect()
      if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)d.close()
    }
    document.addEventListener('click',event=>{
      const b=event.target.closest('button')
      if(!b || b.disabled)return
      const v=b.dataset
      if(v.scope){
        scenes=v.scope==='details'?detailScenes:mainScenes
        navigation()
        refresh()
        return
      }
      if(v.mode==='moments')return launchExample(stepID||'Meals')
      if(v.mode==='tour') { leaveExamples();return view('tour') }
      if(v.mode==='study'){ leaveExamples();return research() }
      if(b.id==='appearance'){
        if(activeExample)showNight=!showNight
        return api().appearance()
      }
      if(b.id==='reset'&&activeExample)return launchExample(stepID)
      if(v.example)return launchExample(v.example)
      if(v.try)return exampleAction(v.try)
      if(device.startsWith('slab') && ('rotate' in v || (v.size===device && innerWidth<=856))){
        size(device.endsWith('Turn')?device.slice(0,-4):device+'Turn');return refresh()
      }
      if('rotate' in v || (v.size==='duoFold' && device==='duoFold' && innerWidth<=856)){
        size(device==='duoTurn'?'duoFold':'duoTurn');return refresh()
      }
      if(v.size){size(v.size);return refresh()}
      if(v.side)return api().side(v.side)
      if('expand' in v)return api().toggle()
      if(v.jump)return launch(v.jump,v.wide==='true')
      if('directory' in v)return directory()
      if(v.act)return v.act==='host'?host():perform(()=>api().action(v.act))
      if(v.study)return research(chapters.findIndex(row=>row[3].includes(v.study)),v.study)
      if(v.chapter!=null)return research(+v.chapter)
      if(v.start){$('restart').close();return start(v.start)}
      if('close' in v)return b.closest('dialog')?.close()
      if(b.id==='reset')return $('restart').showModal()
    })
    document.addEventListener('keydown',e=>{
      if(e.metaKey || e.ctrlKey || e.altKey || e.isComposing || document.querySelector('dialog[open]'))return
      if(e.key==='Escape' && stage==='study')view('tour')
      if(e.key==='/' && stage==='tour'){e.preventDefault();directory()}
    })
    window.addEventListener('resize',()=>size(device))
    document.addEventListener('visibilitychange',clock)
    new ResizeObserver(resize).observe($('theater'))
    clock()
    setInterval(clock,30000)
    size('slab')
    start('demo')
  }
  window.studio={art,voiceBytes,storage,widgets,guestStorage,sample,openRoom,endRoom,relay,guest,guestReady,ready,changed,error,figuresStart,venuesStart,
    guestKey:()=>invitation,language:()=>lang,issues:()=>({warnings,misses:[...misses]})}
  init()
})().catch(error=>{
  console.error(error)
  const alert=document.getElementById('alert')
  alert.textContent='无法打开演示。请用新版 Safari 或 Chrome 打开完整文件。'
  alert.hidden=false
})
