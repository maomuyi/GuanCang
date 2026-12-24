// Select by available space, never by model name. Resize updates geometry
// in place. A menu draft, a focused field and a presented sheet keep their DOM.
const duo=(()=>{
  const root=document.documentElement, body=document.body
  const toolbar=document.getElementById('rail-tools')
  const nav=document.getElementById('tabs')
  const edges={duoFold:'right',duoOpen:'left',duoTurn:'left'}
  const probe=document.getElementById('screen-insets')
  let systemEdge='',utility=false
  const hasBar=()=>!!edges[mode]
  const sideNow=()=>hasBar()?(systemEdge || edges[mode]):''
  const hardwareEdge=()=>probe.offsetWidth>=76?'left':probe.offsetHeight>=76?'right':''
  let expanded=true, mode='', signature='', frame=0, watch=0, anchor, seen
  // WebKit may deliver window.resize before it updates MediaQueryList.matches.
  // Read the current layout viewport, not a cached matcher or keyboard height.
  const measure=()=>{
    const width=root.clientWidth, height=root.clientHeight || innerHeight
    const ratio=width / Math.max(height,1)
    if (width>=800 && height>=510 && ratio>=1.15) return 'duoOpen'
    if (width>=448 && width<560 && ratio>=.6 && ratio<=.9) return 'duoFold'
    if (width>=595 && width<785 && height>=400 && height<535 && ratio>=1.25 && ratio<1.7) return 'duoTurn'
    if (width>=580 && ratio<=1) return 'duoPort'
    return 'slab'
  }
  const hasRail=()=>!nav.hidden && hasBar()
  const status=()=>({mode,side:sideNow(),expanded,rail:hasRail(),utility,systemEdge})
  const iconButton=(path,action,label)=>'<button type="button" aria-label="'+esc(label)+'" title="'+esc(label)+'" onclick="'+action+
    '"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg></button>'
  function sync(measureViewport=true){
    // Resize and the inset observer refresh geometry. During a route swap
    // the previous page is still mounted with the next page's body classes;
    // measuring it here would force a full, immediately discarded layout.
    if(measureViewport || !signature){
      mode=measure()
      systemEdge=hasBar()?hardwareEdge():''
    }
    const rail=hasRail(),wide=mode==='duoOpen' && expanded,left=sideNow()==='left'
    // A WKWebView receives the vertical system area through env(). A plain
    // desktop browser has no such reservation and can simulate either edge.
    utility=hasBar() && !rail && !!(systemEdge || window.enjoyPreviewBar)
    const key=[mode,rail,wide,left,systemEdge,utility,s.lang].join('/')
    if (key!==signature) {
      signature=key
      root.dataset.device=mode
      root.dataset.edge=(rail || utility)?sideNow():''
      root.dataset.rail=rail?(wide?'full':'compact'):utility?'detail':''
      root.dataset.system=systemEdge
      toolbar.hidden=!(rail || utility)
      if (utility) {
        toolbar.setAttribute('aria-label',t('页面导航','Page navigation'))
        toolbar.innerHTML=ib('back',t('返回','Back'),'back()')+ib('home',t('回首页','Home'),"root('H01')")
      } else if (rail) {
        body.classList.remove('low-tabs')
        const flip=iconButton('M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4','duo.flip()',
          left?t('移到右侧','Move right'):t('移到左侧','Move left'))
        const expand=mode==='duoOpen'?iconButton('M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm5 0v16'+
          (wide?'m7-11-3 3 3 3':'m-2-6 3 3-3 3'),'duo.toggle()',wide?t('收起侧栏','Collapse sidebar'):t('展开侧栏','Expand sidebar')):''
        toolbar.setAttribute('aria-label',t('导航栏位置','Sidebar placement'))
        toolbar.innerHTML=expand+(systemEdge?'':flip)
        toolbar.hidden=!toolbar.childElementCount
      } else toolbar.replaceChildren()
      window.dispatchEvent(new CustomEvent('enjoy-layout',{detail:status()}))
    }
    if (seen!==current()) {seen=current();anchor=null}
    remember()
  }
  function remember(){
    if (watch) return
    watch=requestAnimationFrame(()=>{
      watch=0
      if (scrollY<30 || document.querySelector('dialog[open]') || body.classList.contains('exploring')) {
        anchor=null
        return
      }
      const rect=document.getElementById('app').getBoundingClientRect()
      const y=Math.min(innerHeight*.43,(document.querySelector('#app .topbar')?.offsetHeight || 45)+122)
      const hit=document.elementFromPoint(rect.left+rect.width*(mode==='duoOpen' ? .71 : .52),y)
      const el=hit?.closest('.m-dish,.m-group,.line,.jrow,.review-item,.jfield,.d-block,.meal-pick,.salon-rail,.salon-card,.host-courses,.food-rail,.dish-rail,.jblock,.feed-post,.saved-entry')
      anchor=el?{el,offset:el.getBoundingClientRect().top,entry:current()}:null
    })
  }
  function resize() {
    cancelAnimationFrame(frame)
    const entry=current(), remembered=anchor
    const chosen=document.querySelector('.spotlight[aria-hidden=false]')?.dataset.idea
    const idx=[...document.querySelectorAll('[data-strip=discover] > .film-tile')].findIndex(el=>!el.inert)
    sync()
    frame=requestAnimationFrame(()=>{
      // A link or tab can replace the screen before WebKit lays out the new
      // bounds. Its new focus and scroll position belong to the new entry.
      if (current()!==entry) return
      if (entry.id==='H01' && chosen) {
        entry.p.focus=chosen
        tonight.sync()
      }
      if (entry.id==='F01' && idx>=0) {
        const el=document.querySelector('[data-strip=discover]')
        if (el) {
          el.scrollLeft=idx*el.clientWidth
          cinema.remember(el)
        }
      }
      if (body.classList.contains('exploring')) {
        mapSheet.sync()
        syncGoogleMap()
      }
      if (remembered?.entry===entry && remembered.el.isConnected && !document.querySelector('dialog[open]') &&
        !document.activeElement.matches('input,textarea,select')) {
        const top=remembered.el.getBoundingClientRect().top
        if (Math.abs(top-remembered.offset)>1) scrollBy(0,top-remembered.offset)
      }
      const focused=document.activeElement
      if (focused?.matches('input,textarea,select')) {
        const box=focused.getBoundingClientRect()
        if (box.top<0 || box.bottom>innerHeight || box.right>innerWidth) focused.scrollIntoView({block:'center',inline:'nearest'})
      }
      remember()
    })
  }
  function side(edge){
    if (!systemEdge && edges[mode] && ['left','right'].includes(edge)) {
      edges[mode]=edge
      resize()
    }
  }
  function flip(){side(edges[mode]==='left'?'right':'left')}
  function toggle(){if (mode==='duoOpen') {expanded=!expanded;resize()}}
  window.addEventListener('resize',resize)
  window.addEventListener('scroll',remember,{passive:true})
  mode=measure()
  new ResizeObserver(()=>{
    if (hasBar() && hardwareEdge()!==systemEdge) resize()
  }).observe(probe)
  return {sync,side,flip,toggle,status,hasRail}
})()
