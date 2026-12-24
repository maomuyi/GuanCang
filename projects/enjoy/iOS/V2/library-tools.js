// Everything in Settings is read locally. Permission checks only inspect
// authorization status and never request access or retain a device snapshot.
const libraryTools=(()=>{
  const size=value=>new TextEncoder().encode(value).length
  const amount=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?(n/1024).toFixed(1)+' KB':n+' B'
  const limit=20000000
  const asFile=options=>JSON.stringify(personalRecords(options),null,2)
  let pending=0
  function permissions(){
    const groups=[
      ['location','map',t('位置','Location'),t('查找附近的餐厅，也可手动选城市。','Find nearby venues or choose a city manually.')],
      ['camera','camera',t('相机','Camera'),t('拍摄现场菜单和用餐照片。','Capture menus and meals.')],
      ['microphone','mic',t('麦克风','Microphone'),t('语音点菜。','Speak your order.')],
      ['speech','rows',t('语音识别','Speech recognition'),t('把说话内容转成文字。','Transcribe spoken requests.')]
    ]
    return groups.map(([id,glyph,label,info])=>
      '<div class="permission-row">'+icon(glyph)+'<div class="grow"><b>'+label+'</b><small>'+info+'</small></div>'+
      '<output data-access="'+id+'" hidden></output></div>').join('')
  }
  async function refreshPermissions(){
    const version=++pending
    const entry=current()
    const bridge=window.webkit?.messageHandlers?.enjoyMedia
    if(!window.enjoyApp || !bridge || entry.id!=='M06' || document.hidden)return
    try{
      const result=await bridge.postMessage({action:'permissionStatus'})
      if(!result||version!==pending||current()!==entry||document.hidden)return
      const words={allowed:t('已允许','Allowed'),denied:t('未允许','Denied'),restricted:t('受限','Restricted'),
        undecided:t('未询问','Not requested'),unknown:t('未知','Unknown')}
      for(const node of document.querySelectorAll('[data-access]')){
        const state=result[node.dataset.access]
        if(!Object.hasOwn(words,state))continue
        node.dataset.state=state
        node.textContent=words[state]
        node.hidden=false
      }
    }catch{/* Older hosts keep the usage descriptions and the Settings link. */}
  }
  document.addEventListener('visibilitychange',refreshPermissions)
  function tally(options){
    const sheet=document.querySelector('.export-records[open]')
    if(!sheet||storageBlocked||diningCloud.busy)return
    const box=sheet.querySelector('.file-size')
    const submit=sheet.querySelector('.primary')
    if(!box || !submit)return
    try {
      const n=size(asFile(options))
      figures.write(box,amount(n),'count')
      const large=n>limit
      const hint=sheet.querySelector('.export-limit')
      hint.hidden=!large
      submit.disabled=large
    }catch{box.textContent=''}
  }
  function estimates(options){
    const selected=['meals','saved','menus','profile'].some(key=>options[key])
    if(storageBlocked||diningCloud.busy||!selected)return ''
    // The estimate is calculated after render. Retain its visible value while
    // checkboxes add or remove rows so a second choice can start from it.
    const prior=document.querySelector('.export-records[open] .file-size')?.textContent || ''
    return '<div class="export-ticket">'+icon('document')+
      '<div class="grow"><b>ENJOY-records.json</b><small>'+t('未加密','Unencrypted')+'</small></div>'+
      '<output class="file-size">'+esc(prior)+'</output></div>'+
      '<small hidden role="alert" class="export-limit">'+t('文件过大，请分开导出或取消照片。','Export fewer categories or omit photos.')+'</small>'
  }
  function exportCount(key) {
    if(key==='meals')return s.meals.length
    if(key==='saved')return s.favStores.filter(store).length+s.favDishes.filter(dish).length+s.lists.filter(l=>!l.left&&l.owner!==false).length
    if(key==='menus')return s.extraStores.filter(v=>v.scan).length
  }
  function toggleExport(key,label,on,handler){
    const n=exportCount(key)
    return '<label class="jtick" data-export="'+esc(key)+'"><input type="checkbox" aria-label="'+esc(label)+'" '+
      (on?'checked ':'')+'onchange="'+handler+'"><span>'+esc(label)+'</span>'+
      (n!==undefined?'<small aria-hidden="true" data-figure-mode="count" data-figure-enter data-figure-key="export-'+esc(key)+'">'+n+'</small>':'')+'</label>'
  }
  // Commit all three collections together. The live review composer retains
  // a reference to s.community, so only swap its drafts after a successful save.
  function saveDrafts(changes,reviews){
    if(!save({...s,...changes,community:{...s.community,drafts:reviews}},'render()'))return false
    Object.assign(s,changes)
    s.community.drafts=reviews
    return true
  }
  function drafts(){
    const entry=current()
    const types={plan:t('用餐计划','Meal plan'),meal:t('用餐记录','Meal record'),
      dining:t('桌上偏好','Table preferences'),profile:t('饮食档案','Food profile'),
      'scan-review':t('菜单核对','Menu review'),capture:t('拍菜单','Scanned menu')}
    const rows=['captureDrafts','formDrafts'].flatMap(key=>(s[key]||[]).map(record=>{
      const value=record.value || record
      const type=key==='captureDrafts'?'capture':record.id.split(':')[0]
      const title=record.id==='profile:quiz'?t('口味测试','Taste quiz'):types[type]||t('草稿','Draft')
      const location=name(store(value.store || value.target))
      const details=[location,value.date?.replace?.('T',' ')].filter(Boolean)
      return {key,record,title,details,bytes:size(JSON.stringify(record))}
    }))
    for(const [id,record] of community.reviewDrafts()){
      rows.push({key:'review',id,record,title:t('短评','Review'),details:community.draftDetails(id),
        bytes:size(JSON.stringify(record))})
    }
    rows.sort((a,b)=>b.bytes-a.bytes)
    if(!rows.length)return
    const body='<div class="task-body">'+rows.map(({title,details,bytes},i)=>
      '<label class="draft-choice"><input type="checkbox" value="'+i+'">'+
      '<span class="grow"><b>'+esc(title)+'</b>'+(details.length?'<small>'+esc(details.join(' · '))+'</small>':'')+'</span>'+
      '<span>'+esc(amount(bytes))+'</span></label>').join('')+'</div><footer>'+
      '<output></output><button class="primary" type="button" disabled>'+t('删除所选','Delete selected')+'</button></footer>'
    journey.sheet(t('整理草稿','Manage drafts'),body,'draft-cleanup',panel=>{
      const selected=()=>Array.from(panel.querySelectorAll('input:checked'),el=>rows[+el.value])
      const submit=panel.querySelector('.primary')
      const size=panel.querySelector('output')
      panel.onchange=()=>{
        const list=selected()
        figures.write(size,list.length?amount(list.reduce((sum,row)=>sum+row.bytes,0)):'','count')
        submit.disabled=!list.length
      }
      submit.onclick=()=>{
        const list=selected()
        if(!list.length || !picker.open || !panel.isConnected || entry!==current() || storageBlocked || diningCloud.busy)return
        if(!confirm(t('删除选中的 '+list.length+' 份草稿？已保存的内容会保留。',
          'Delete '+list.length+' selected draft(s)? Saved records will be kept.')))return
        const remaining={},before={}
        for(const key of ['captureDrafts','formDrafts']){
          before[key]=s[key]||[]
          remaining[key]=before[key].filter(record=>!list.some(row=>row.record===record))
        }
        const reviews={...s.community.drafts}
        const removed=list.filter(row=>row.key==='review' && reviews[row.id]===row.record)
        for(const row of removed)delete reviews[row.id]
        if(!saveDrafts(remaining,reviews)){
          picker.close()
          return
        }
        picker.close()
        render()
        toast(t('已移除草稿','Drafts removed'),()=>{
          if(current()!==entry)return
          const restored={}
          for(const [key,records] of Object.entries(before)){
            const live=s[key]||[]
            restored[key]=[...live,...records.filter(x=>list.some(row=>row.record===x) && !live.some(r=>r.id===x.id))]
          }
          const reviews={...s.community.drafts}
          for(const row of removed)if(!Object.hasOwn(reviews,row.id))reviews[row.id]=row.record
          if(!saveDrafts(restored,reviews))return
          render()
        })
      }
    })
  }
  function conflict(p){
    const labels={profile:t('饮食档案','Food profile'),meals:t('用餐记录','Meals'),extraStores:t('门店','Venues'),
      extraDishes:t('菜品','Dishes'),favStores:t('想吃的店','Saved places'),favDishes:t('想吃的菜','Saved dishes')}
    const counts=new Map()
    for(const key of p.conflicts||[]){
      const label=labels[key]
      if(label)counts.set(label,(counts.get(label)||0)+1)
    }
    if(!counts.size)return ''
    return '<div class="sync-conflicts">'+Array.from(counts,([key,n])=>'<span>'+esc(key)+
      ' <b data-figure-mode="count" data-figure-enter data-figure-key="conflict-'+esc(key)+'">'+n+'</b></span>').join('')+'</div>'
  }
  function searchHelp(value){
    if(current().id!=='M14')return
    const p=current().p
    const raw=String(value||'')
    p.helpQuery=raw
    const words=raw.toLowerCase().trim().split(/\s+/).filter(Boolean)
    const topics=Array.from(document.querySelectorAll('#app [data-topic]'))
    let total=0
    for(const el of topics){
      const match=el.textContent.toLowerCase()
      const hide=!words.every(word=>match.includes(word))
      if(!hide)total++
      el.hidden=hide
    }
    const empty=document.querySelector('.help-empty')
    if(empty)empty.hidden=!!total
  }
  function visibleSection(){
    const sections=Array.from(document.querySelectorAll('.policy h2'))
    const top=document.querySelector('#app .topbar')?.getBoundingClientRect().bottom||0
    const currentIndex=sections.findLastIndex(el=>el.getBoundingClientRect().top<=top+34)
    return scrollY>0&&scrollY+innerHeight>=document.documentElement.scrollHeight-2 ? sections.length-1:Math.max(0,currentIndex)
  }
  function chapter(index){
    const target=document.getElementById('chapter-'+index)
    if(!target || !target.closest('.policy'))return
    if(picker.open)picker.close()
    target.focus({preventScroll:true})
    target.scrollIntoView({block:'start',behavior:motion.reduce.matches?'instant':'smooth'})
  }
  function contents(title,index){
    const active=visibleSection()
    const panel=journey.sheet(title,'<div class="task-body">'+index+'</div>','chapter-picker')
    panel?.querySelector('[data-chapter="'+active+'"]')?.setAttribute('aria-current','location')
  }
  function reading(){
    if(!['M12','M13'].includes(document.body.dataset.screen))return
    const on=visibleSection()
    for(const row of document.querySelectorAll('.chapter-list button')){
      const match=+row.dataset.chapter===on
      if(match && !row.hasAttribute('aria-current'))row.setAttribute('aria-current','location')
      if(!match && row.hasAttribute('aria-current'))row.removeAttribute('aria-current')
    }
  }
  window.addEventListener('scroll',reading,{passive:true})
  window.addEventListener('enjoy-layout',reading)
  function rendered(){
    if(['M12','M13'].includes(current().id))return reading()
    if(current().id==='M14')return searchHelp(current().p.helpQuery)
    if(current().id!=='M06')return
    refreshPermissions()
    if(document.querySelector('.export-records[open]'))tally(current().p.exportOptions)
  }
  return {size,amount,asFile,limit,rendered,permissions,tally,estimates,toggleExport,drafts,saveDrafts,conflict,searchHelp,contents,chapter}
})()
