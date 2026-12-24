// This bridge exists only in the exported document, never in the iOS app.
// Use the app's own table reducer for both sides of a local invitation.
const tour=(()=>{
  s.lang=parent.studio.language()
  s.langMode=s.lang
  let scene='', scheduled=0
  const one=sel=>document.querySelector(sel)
  const press=sel=>{const el=one(sel); if(!el || el.disabled) return false; el.click();return true}
  const result=()=>current().id
  const fav=()=>tonight.resolve(tonight.plans.find(x=>x.id==='river')) || tonight.plans.map(tonight.resolve).find(Boolean)
  const sample=()=>s.meals.find(m=>m.items?.length) || s.meals[0]
  const visitMatch='.visit-matches > div:not([hidden]) button'
  const reviewMeal=()=>s.meals.find(meal=>meal.id===current().p.meal)
  const keyFor=()=>{
    const {id,p}=current()
    if (picker.open&&one('#picker .advisor-editor:not(.letter-sheet)'))return 'Tune'
    if (assistant.open) return one('.advice-pair')?'SideBySide':one('.advice-view')?'Consult':'X01'
    if (id==='D03'&&p.consultation)return 'Tasting'
    if (id==='M15') return 'M11'
    if (id==='S05' && p.footprints) return p.footprints==='share'?'FootprintCard':p.footprints==='venue'?'VisitHistory':'Places'
    if (id==='S05' && p.awards) return p.awards==='orbit'?'BadgeOrbit':p.awards==='collection'?'AwardCard':p.awards==='all'?'Awards':'Badge'
    if (id==='X03' && one('.read-menu')) return 'Capture'
    if (id==='H01' && p.resumeFocus && one('#current-meal:not([hidden])')) return 'Resume'
    if (picker.open && one('#picker .presenter')) return 'Present'
    if (optionsDialog.open) return 'Options'
    if (picker.open && one('#picker .cart-sheet')) return 'Cart'
    if (id==='M03') return p.people ? 'People' : p.quiz ? 'Quiz' : id
    if (id==='S01') return p.showMap ? 'Map' : p.shelf==='want'?'Want':p.shelf==='plans'?'Plans':p.findVisits?'Find':id
    if (id==='H04' && p.compare) return 'Compare'
    if (id==='D01' && salon.isFeature(p))return 'House'
    if (id==='L03' && one('.host-plan'))return 'Host'
    if (id==='D01' && one('.scan-summary')) return 'Read'
    if (id==='D01' && p.tab==='details') return 'Details'
    if (id==='D01' && p.illustrated) return 'Guide'
    return id
  }
  window.enjoyFX=typeof parent.previewRates==='function' && window.frameElement?.id==='webview'
  const bridge={async postMessage(message) {
    switch(message.action) {
      case 'exchangeRates':return parent.previewRates()
      case 'roomRelayInfo':return null
      case 'roomStart':
        parent.studio.openRoom(message.key)
        return {url:'offline',qr:'offline'}
      case 'roomStop':parent.studio.endRoom();return true
      case 'discoveryLocation':case 'speech':return rehearsal.postMessage(message)
      case 'voiceIntent':return null
      case 'appSettings':case 'locationSettings':return false
      case 'checkUpdate':return {state:'error'}
      case 'cloudRead':case 'cloudWrite':return {error:'unavailable'}
      case 'exportRecords':{
        // The app already applied the user's export scope and file size limit.
        const link=document.createElement('a')
        const url=URL.createObjectURL(new Blob([message.contents],{type:'application/json'}))
        link.href=url
        link.download='ENJOY-records.json'
        try{link.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
        return // The browser owns the download. Only iOS can confirm a save.
      }
      default:throw Error('Device operation unavailable in this preview')
    }
  }}
  Object.defineProperty(window,'webkit',{value:{messageHandlers:{enjoyMedia:bridge}},configurable:true})
  function report(){
    if (scheduled) return
    scheduled=requestAnimationFrame(()=>{
      scheduled=0
      const key=keyFor(),info=duo.status()
      const modal=!!document.querySelector('dialog[open]')
      const phase=assistant.open?assistant.dataset.phase:''
      const voiceState=assistant.open&&assistant.classList.contains('sample-voice')
      const detail=key==='H04'&&current().p.all&&one('.venue .photoBtn')?'Directory':
        key==='Find'&&!one(visitMatch)?'NoVisitsFound':
        key==='S01'&&!s.meals.length?'FirstVisit':
        key==='Want'&&!s.lists.some(list=>!list.left)?'FirstList':
        key==='F02'&&!reviewMeal()?'UnlinkedReview':
        key==='D02'&&one('.bilingual-paper')?'Bilingual':
        picker.open&&one('#picker .letter-sheet')?'Letter':
        picker.open&&one('#picker .advisor-history')?'Previous':
        voiceState&&['starting','listening','breath'].includes(phase)?'Listening':
        voiceState&&['review','transcribing'].includes(phase)?'VoiceReview':
        voiceState&&phase==='thinking'?'VoiceThinking':
        phase==='held'?'VoiceHold':
        phase==='speaking'&&!voiceState?'VoiceRead':
        assistant.open&&one('#assistant .ai-send:not([hidden])')&&!voiceState?'VoiceComposed':
        key==='Consult'&&one('.advice-view[data-private-figures]')?'VoicePrivate':
        key==='Consult'&&one('.proposal-diff')?'VoiceRevision':
        key==='Consult'&&one('.advice-view[data-voice-origin]')?'VoiceAdvice':
        key==='X01'&&!assistant.classList.contains('in-chat')&&!assistant.classList.contains('planning')?'VoiceWelcome':
        key==='T01'&&one('.waiting-table')?'Waiting':
        key==='Host'&&!one('.host-subtotal')?'PrivateTable':''
      const priceSample=s.lang==='zh'&&!assistant.hasAttribute('data-quiet-prices')&&['VoiceRevision','VoiceAdvice'].includes(detail)&&
        one('.advice-view[data-voice-origin] .estimate-total')?(rehearsal.slowRead()?'normal':'slow'):''
      const status=[key,detail,priceSample,info.mode,info.side,info.expanded,info.rail,info.utility,modal,s.lang,!!one('#current-meal:not([hidden])'),
        !!one('.preview-guest'),current().p.processing,document.documentElement.dataset.bars,s.appearance,current().p.focus,one('.caption-links')?.childElementCount,one('.caption-rail:not([hidden])')?.childElementCount].join('::')
      if(status===scene)return
      scene=status
      parent.studio.changed({key,detail,priceSample,modal,language:s.lang,tray:!!one('#current-meal:not([hidden])'),room:!!one('.preview-guest'),
        busy:!!current().p.processing,bars:document.documentElement.dataset.bars,night:!plating.day(),...info})
    })
  }
  function ready(){
    const observer=new MutationObserver(report)
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-screen','data-phase','data-voice-origin','data-quiet-prices','hidden']})
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-bars','data-appearance']})
    window.addEventListener('enjoy-layout',report)
    document.addEventListener('click',report,true)
    report()
    parent.studio.ready(Object.keys(pages),glyph)
    if(parent.studio.widgets)pages.Widgets=()=>{
      const actions=[['scan',t('拍菜单','Scan menu')],['find',t('找餐厅','Find a restaurant')],
        ['log',t('记一顿','Log a meal')],['saved',t('想吃','Saved')]]
      const image=size=>'<img src="widget-'+s.lang+'-'+size+'-photo.png" alt="">'
      const link=([name,label])=>'<button aria-label="'+label+'" onclick="openMealLink(&quot;'+name+'&quot;)"></button>'
      return title(t('桌面小组件','Home Screen widgets'))+'<div class="widget-pair">'+
        '<div class="sample-widget small" role="group" aria-label="'+t('小号','Small')+'">'+image('small')+link(actions[0])+'</div>'+
        '<div class="sample-widget medium" role="group" aria-label="'+t('中号','Medium')+'">'+image('medium')+
        '<div>'+actions.map(link).join('')+'</div></div></div>'
    }
  }
  function toMeal(){
    const a=recentTables().find(x=>x.items.length && !x.guestView)
    if (a) {go('T01',{table:a.id});return a}
    const plan=fav()
    if (!plan) return null
    go('H07',{idea:plan.id})
    tonight.start(plan.id)
    return current().id==='T01'?table(current().p.table):null
  }
  function openVisit(){
    root('S01',{},0)
    const meal=sample()
    if (meal) go('S03',{meal:meal.id, sequence:s.meals.map(m=>m.id)})
    else go('S02')
  }
  async function scan(review){
    const saved=s.extraStores.find(v=>v.scan && !v.scan.shots.some(x=>x.failed))
    if (saved) go('D01',{store:saved.id})
    else {
      go('X03')
      rehearsal.capture(0)
      await mn.review()
    }
    if (review && result()==='D01' && one('.scan-summary')) press('.scan-actions button:nth-child(2)')
  }
  async function launch(key,fromReview=false,venue='',tier=0){
    if (current().p.processing && result()==='X03') mn.cancelScan()
    const focus=key==='House'&&venue?venue:
      ['Host','G01'].includes(key)?'gallery':['House','Tasting'].includes(key)?'amis':''
    root('H01',{focus},0)
    const plan=fav()
    const storeID=plan?.venue || 'bay'
    const firstDish=plan?.rows[0]?.d?.id || 'bay-laksa'
    if (key==='H01') return
    if (key==='Widgets' && pages.Widgets) return go('Widgets')
    if (key==='H04' && parent.studio.venuesStart)return press('.salon-directory')||go('H04',{all:true})
    if (['H04','H05','H03'].includes(key)) return go(key)
    if (key==='H02') {
      go('H04')
      go('H02')
      if(parent.studio.figuresStart){
        showFilterSection('km')
        distance(.5)
      }
      return
    }
    if (key==='H06') return go('H06',{topic:'private'})
    if(['Consult','SideBySide','Tune'].includes(key)){
      openPlus()
      const input=one('#dn-question')
      input.value=key==='SideBySide'?
        t('明晚八位，比较 Burnt Ends 和夏苑的包间','Compare private rooms at Burnt Ends and Summer Pavilion for eight tomorrow night'):
        t('Odette 明晚六位，一位吃素，预算3000','Odette tomorrow dinner for six, one vegetarian, budget SGD 3000')
      input.dispatchEvent(new Event('input',{bubbles:true}))
      input.form.requestSubmit()
      if(key==='Tune')press('.advice-brief')
      return
    }
    if(['House','Tasting','Host','G01'].includes(key)){
      press('.premiere[aria-hidden=false] .premiere-action')
      if(key==='House')return
      if(key==='Tasting'){
        if(parent.studio.figuresStart)press('.salon-chapters button:first-child')
        return press('.salon-course .salon-menu-item')
      }
      const g=guides.get(current().p.store)
      if(!g)return
      const date=journalInput.moveTime(localPlanDay()+'T19:00',1440)
      if(key==='G01'){
        go('L03',{store:g.id,intent:{stamp:date,count:6}})
        if(current().p.draft.date)return hosting.guest()
        return go('G01',{store:g.id,date,count:6})
      }
      const menuId=guides.menus(g).find(d=>d.en==='Épicure')?.id
      return go('L03',{store:g.id,intent:{stamp:date,count:6,quiet:true,business:true,vegCount:1},menuId})
    }
    if (key==='Portions'){
      go('H07',{idea:'river'})
      press('.meal-adjust')
      return press('.course-row:nth-child(2) .meal-step button:last-child')
    }
    if (key==='H07'){
      go('H07',{idea:plan?.id})
      if(parent.studio.figuresStart) press('.meal-adjust')
      return
    }
    if (key==='F01'){
      openTab('F01')
      if(parent.studio.figuresStart) one('.feed-like')?.scrollIntoView({block:'center'})
      return
    }
    if (parent.studio.figuresStart && ['T01','Cart','T04','Present'].includes(key)){
      // Keep the locally editable sample separate from the guest invitation.
      const idea=key==='T01'?'sushi':'bakery'
      go('H07',{idea})
      tonight.start(idea)
      if(result()!=='T01')return
      const a=table(current().p.table)
      if(key==='Cart'){go('D01',{store:a.store,forTable:a.id});return press('.table-receipt')}
      if(key==='T04')return go('T04',{table:a.id})
      if(key==='Present'){go('T05',{table:a.id});return press('.staff-copy')}
      return
    }
    if (key==='F03'){
      root('F01',{},0)
      return press('.feed-post .feed-dish button')
    }
    if (key==='F02') {
      root('F01',{},0)
      // A hand-entered visit has no public dish to review.
      for(const meal of s.meals){
        const params=community.mealParams(meal)
        if(params)return go('F02',params)
      }
      return go('F02')
    }
    if (key==='Compare') {go('H04',{q:'salmon'});return go('H04',{q:'salmon',compare:true})}
    if (['D01','Details','Guide','D02','D03','Options'].includes(key)){
      if(key==='D01' && fromReview && parent.document.documentElement.hasAttribute('data-menu')) press('.salon-directory')
      go('D01',{store:storeID,...(key==='Details'?{tab:'details'}:key==='Guide'?{illustrated:true}:{})})
      if (key==='D02') go('D02',{store:storeID})
      if (key==='D03') go('D03',{store:storeID,dish:firstDish})
      if (key==='Options') press('.m-dish .m-add')
      return
    }
    if (['T01','T02','T03','T04','T05','T06','C01','C02','Cart','Present','Guest','Resume'].includes(key)){
      const table=toMeal()
      if (!table) {toast(t('先核对这家店的配料','Check ingredients first'));return}
      if (key==='T01')return
      if (key==='Resume') return root('H01',{resumeFocus:true,...(fromReview?{focus:'river'}:{})},0)
      if (key==='Cart'){
        go('D01',{store:table.store,forTable:table.id})
        return press('.table-receipt')
      }
      if (key==='Present'){go('T05',{table:table.id});return press('.staff-copy')}
      if (key==='Guest'){
        go('C01',{table:table.id})
        if (!tableParty.active(table)) await tableParty.act('start')
        if (tableParty.active(table)) parent.studio.guest()
        return
      }
      return go(key,{table:table.id})
    }
    if (key==='X01') return openPlus()
    if (key==='X03')return go('X03')
    if (key==='Capture'){go('X03');rehearsal.capture(0);return}
    if (key==='Bilingual'){
      await scan(false)
      if(result()==='D01')press('.scan-original-link')
      return
    }
    if (['X04','Read'].includes(key)) return scan(key==='X04')
    if (key==='X05') {
      go('D03',{store:storeID,dish:firstDish})
      return go('X05',{dish:firstDish,table:recentTables().find(a=>a.store===storeID)?.id})
    }
    if (['Places','VisitHistory','FootprintCard'].includes(key)){
      root('S01',{},0)
      if(key==='FootprintCard')return press('.earth-share')
      press('.earth-places,.globe-subject')
      if(key==='VisitHistory')press('.earth-row')
      return
    }
    if (['S01','Map','Want','Plans','Find'].includes(key)) {
      root('S01',key==='Map'?{showMap:true}:key==='Want'?{shelf:'want'}:key==='Plans'?{shelf:'plans'}:{},0)
      if(key==='S01'&&tier){
        // Initial pageshow and the first canvas resize both stop an active flight.
        if(document.readyState!=='complete')await new Promise(done=>window.addEventListener('load',done,{once:true}))
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        press('.earth-levels [data-tier="'+tier+'"]')
      }
      if (key==='Find')press('.visit-find')
      return
    }
    if (key==='S03')return openVisit()
    if (['Awards','Badge','AwardCard','BadgeOrbit'].includes(key)){
      root('M01',{},0)
      awards.open()
      if(key==='BadgeOrbit')badgeOrbit.open()
      if(key==='Badge')awards.open(awardRules.read().flatMap(group=>group.items).find(item=>item.earned)?.id || 'places-1')
      if(key==='AwardCard' && awards.unlocked().size)awards.open('collection')
      return
    }
    if (['S02','S05'].includes(key)){root('S01',{},0);return go(key)}
    if (key==='L01') {root('S01',{shelf:'plans'},0);return go('L01')}
    if (key==='L02') {
      root('S01',{shelf:'want'},0)
      const list=s.lists.find(x=>!x.left)
      if (list)go('L02',{list:list.id})
      else newList()
      return
    }
    if (key==='L03'){root('S01',{shelf:'plans'},0);return go('L03',s.plans[0]?{plan:s.plans[0].id}:{})}
    if (key==='M01') return root('M01',{},0)
    if (['M03','Quiz','People'].includes(key)) {root('M01',{},0);return go('M03',key==='Quiz'?{quiz:true}:key==='People'?{people:true}:{})}
    if (pages[key] && key.startsWith('M')){
      root('M01',{},0)
      go('M04')
      if (key!=='M04')go(key)
    }
  }
  function distance(value){
    const slider=one('input[name=km]')
    if(!slider)return
    slider.value=value
    slider.dispatchEvent(new Event('input',{bubbles:true}))
  }
  // Feed the same guest messages as the offline QR preview. This has no
  // network transport, and the kitchen and subtotal use the app's own logic.
  const sampleID=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  let diner
  async function peerOrder(){
    const a=table(current().p.table)
    if(!a)return
    if(!tableParty.active(a)){
      go('C01',{table:a.id})
      await tableParty.act('start')
      back()
    }
    if(!tableParty.active(a))return
    diner??=sampleID()
    const send=msg=>tableParty.receive({...msg,key:parent.studio.guestKey(),token:diner,requestId:sampleID()})
    const info=send({op:'join',nick:'小夏'})
    const line=info.items?.find(i=>i.mine)
    const extra=info.menu?.find(d=>!d.kind&&d.price>1)
    if(line)send({op:'change',id:line.id,delta:-1})
    else if(extra)send({op:'add',dish:extra.id})
  }
  async function action(key){
    if(key==='places')return press('.earth-places,.globe-subject') || press('.visit-results .journal-entry') || go('S02')
    if(key==='firstPlace')return press('.earth-row')
    if(key==='placeCard')return press('.earth-shop-share')
    if(key==='openRestaurant')return press('.venue .photoBtn')
    if(key==='changeMenu')return press('.tasting-turn')
    if(key==='changeCart')return press('.cart-quantity [data-step="1"]')
    if(key==='splitBill')return press('#picker[open] .split-counter button:last-child')||press('.d-split')
    if(key==='advanceDish')return press('.presenter footer button:last-child')||experience.present(0)
    if(key==='switchPeriod')return press('.jchoices button[aria-pressed=false]')
    if(key==='peerOrder')return peerOrder()
    if(key==='morePortions')return press('.course-row:nth-child(2) .meal-step button:last-child')
    if(key==='moreGuests')return press('[data-wheel=guests] .more')
    if(key==='likePost')return press('.feed-like')
    if(key==='changeDistance')return distance(one('input[name=km]')?.value==='1' ? .5 : 1)
    if (key.startsWith('go:')) return launch(key.slice(3))
    if (key==='scanWidget')return press('.sample-widget.small button')
    if (key==='homeMeal')return press('.premiere[aria-hidden=false] .premiere-action')
    if (key==='startHosting')return press('.salon-menu-item')||press('.salon-dishes .m-title')
    if (key==='askTyped')return press('#assistant[open] .ai-send:not([hidden])')
    if (key==='priceSample')return rehearsal.tryPrice(()=>press('#assistant[open] .ai-mic:not([hidden])'))
    if (key==='listen')return press('#assistant[open] .ai-mic:not([hidden])')
    if (key==='voicePause')return press('#assistant[open] .voice-toggle:not([hidden])')
    if (key==='voiceMore')return press('#assistant[open] .voice-wait:not([hidden]) button')
    if (key==='stopRead')return press('.voice-read[aria-pressed=true]')
    if (key==='voiceUndo')return press('.advice-undo')
    if (key==='tuneVisit')return press('.advice-brief')
    if (key==='applyVisit')return press('.advisor-editor [data-cmd=apply]')
    if (key==='secondVenue')return press('.paired-actions>div:nth-child(2) button')
    if (key==='planMenu')return press('.tasting-dock .primary')
    if (key==='letter')return press('.waiting-actions button')
    if (key==='flipLetter')return press('.letter-language')
    if (key==='leaveHistory')return press('.advisor-history [data-cmd=close]')
    if (key==='write')return advisorView.letter(current().p.draft)
    if (key==='invitation')return hosting.guest()
    if (key==='request')return searchNow(t('明晚六位，商务宴请，需要安静包间，一位客人吃素','Private dining for 6 tomorrow night, quiet, 1 vegetarian'))
    if (key==='takeMeal') return press('.meal-actions .tonight-main')
    if (key==='next') return press('.episode-controls button:last-child') || press('.dish-menu')
    if (key==='dish') return press('.feed-post .feed-dish button')
    if (key==='postVenue') return press('.post-place button')
    if (key==='search') return press('.topbar [onclick="mn.findDish()"]') || press('.m-title')
    if (key==='shutter') {
      if (current().p.album) press('.cam-album button')
      if (!one('.read-menu')) press('.capture-camera')
      if (one('.read-menu')) await mn.review()
      return
    }
    if (key==='review')return press('.scan-actions button:nth-child(2)')
    if (key==='cost' && result()==='T01') return go('T04',{table:current().p.table})
    if (key==='one')return press('.staff-copy') || press('.staff-tools .plain')
    if (key==='ask')return press('.phrase-group .line')
    if (key==='chat'){
      const input=one('#dn-question')
      if (!input) return
      if (!input.value.trim())input.value=t('明晚六位，商务宴请，需要安静包间，一位客人吃素','Private dining for 6 tomorrow night, quiet, 1 vegetarian')
      input.dispatchEvent(new Event('input',{bubbles:true}))
      input.form.requestSubmit()
      return
    }
    if (key==='return')return back()
    if (key==='join'){
      const a=table(current().p.table)
      if (!tableParty.active(a)) await tableParty.act('start')
      if (tableParty.active(a)) parent.studio.guest()
      return
    }
    if (key==='menu')return press('.meal-menu,.dish-menu')
    if (key==='find')return press('.visit-find') || openVisit()
    if (key==='showJournal')return press(visitMatch)
    if (key==='clearVisitSearch'){
      const input=one('#find-meal')
      if(!input)return
      input.value=''
      input.dispatchEvent(new Event('input',{bubbles:true}))
      return input.focus()
    }
    if (key==='reviewVisit'){
      const meal=reviewMeal()
      if(meal)return go('S03',{meal:meal.id})
    }
    if (key==='newList'&&!picker.open)return newList()
    if (key==='quiz')return press('.taste-entry')
    if (key==='vote')return press('.taste-quiz .jchoices button:first-child') || press('.taste-check .jrow')
    if (key==='price')return one('.bill-details summary')?.click()
    if (key==='page')return press('.original-pages button:last-child') || press('.original-page')
    if (key==='zoomMenu')return press('.original-page')
    if (key==='zoom')return mn.openOriginal()
    if (key==='inPerson')return go('T05',{table:current().p.table})
    if (key==='pick')return press('.salon-card .salon-link')||press('.collection-card')
    if (key==='compare')return press('.compare-edit')
    if (key==='editMeal')return press('.topbar .plain:nth-of-type(2)')
    if (key==='help')return press('.answers summary')
    if (key==='chapter')return press('.topbar .plain:nth-of-type(2)')
    if (key==='resize')return press('.d-tools .d-link')
    if (key==='later')return press('.plan-times .chip:nth-child(2)') || press('.plan-times .chip')
    if (key==='hide')return press('#current-meal .plain')
  }
  return {ready,report,launch,action,appearance:()=>plating.select(plating.day()?'cinema':'day'),receive:q=>tableParty.receive(q),side:duo.side,toggle:duo.toggle,
    current:keyFor,focus:()=>window.focus(),cancel:()=>back()}
})()
window.tour=tour
