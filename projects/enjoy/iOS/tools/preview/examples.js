// This file is injected into isolated detail previews only. Every step
// operates on the very same app UI as the main preview. Nothing is written
// back when the reader switches to another example.
window.enjoyExample=async function(key,night,side){
  const $=selector=>document.querySelector(selector)
  const click=selector=>{
    const el=$(selector)
    if(!el || el.disabled)throw Error('Detail unavailable: '+key+' '+selector)
    el.click()
  }
  const type=(selector,value)=>{
    const input=$(selector)
    input.value=value
    input.dispatchEvent(new Event('input',{bubbles:true}))
  }
  const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  const until=async selector=>{
    for(let n=0;n<96;n++){
      if($(selector))return $(selector)
      await new Promise(r=>setTimeout(r,32))
    }
    throw Error('Detail pending: '+selector)
  }
  s.appearance=night?'cinema':'day'
  const plan=tonight.plans[0],v=store(plan.venue)
  if(side)duo.side(side)
  root('H01',{},0)
  const start=()=>{go('H07',{idea:plan.id});tonight.start(plan.id)}
  const visit=()=>{root('S01',{},0);go('S03',{meal:s.meals[0].id,sequence:s.meals.map(m=>m.id)})}
  const manual=()=>{root('S01',{shelf:'plans'},0);go('L03',{plan:s.plans[0].id})}
  const price=()=>{
    start()
    click('.d-total')
    click('.d-quote')
    type('[data-quote]','72.73')
  }
  const leaveCapture=async()=>{
    go('X03')
    rehearsal.capture(0)
    // The photo and its exact row positions are created by the same
    // sample-menu renderer. This setup skips only the entrance animation.
    const q=current().p
    const shot=q.shots[0]
    scanMoney.read(shot,shot.lines)
    for(const row of shot.rows){
      const match=sampleDishes.find(d=>d.en===row.en)
      if(match)Object.assign(row,{name:match.name,category:match.category})
    }
    scanMoney.resolve(q,shot)
    shot.original=structuredClone(shot.rows)
    mn.useScan(true)
    await waitFrame()
  }
  switch(key){
    case 'Meals': break
    case 'Portions':
      await tour.launch('Portions')
      break
    case 'Light':
      go('X03')
      break
    case 'Translated':
      await leaveCapture()
      click('.scan-original-link')
      click('.original-dock .m-main')
      await waitFrame()
      click('.translate-photo')
      break
    case 'Match':
      await leaveCapture()
      click('.scan-actions button:nth-child(2)')
      await waitFrame()
      mn.inspect(0,2,'price')
      await waitFrame()
      mn.openOriginal()
      break
    case 'PlateSize': {
      const branch=store('sg-putien-s-648886')
      go('D01',{store:branch.id})
      const d=menuFor(branch.id).find(x=>detailMedia.sizes(x,branch))
      go('D03',{store:branch.id,dish:d.id})
      break
    }
    case 'Route':
      go('H07',{idea:'river'})
      click('.meal-address')
      break
    case 'Gallery':
    case 'History':
      go('H07',{idea:'river'})
      click('.meal-menu')
      await waitFrame()
      click('.m-dish-photo')
      if(key==='Gallery')click('.m-hero .picture-open')
      else click('.trail-open')
      break
    case 'MenuIndex':
      go('D01',{store:v.id})
      await waitFrame()
      click('.section-index')
      break
    case 'Replace':
    case 'SwapOptions':
      start()
      click('.order-edit')
      type('#dn-note',t('酱料另放','Sauce on the side'))
      click('.swap-open')
      if(key==='SwapOptions'){
        type('.swap-query input',t('胡椒蟹','Pepper crab'))
        click('.swap-list .d-alternate')
      }
      break
    case 'Edit':start();click('.order-edit');break
    case 'CartEdit':
      start()
      go('D01',{store:v.id,forTable:table().id})
      click('.table-receipt')
      Array.from(document.querySelectorAll('.cart-edit')).at(-1).click()
      click('.quick-requests [data-request="1"]')
      break
    case 'Price': price();break
    case 'Split':
      price()
      click('.price-sheet .primary')
      clearNotice()
      await waitFrame()
      click('.d-split')
      click('.split-counter button:last-child')
      break
    case 'Staff':
      start()
      go('T05',{table:table().id})
      document.querySelectorAll('.staff-copy')[1].click()
      break
    case 'Ask':
      start()
      go('T05',{table:table().id})
      go('X05',{table:table().id})
      type('#dn-phrase','我对虾过敏')
      $('.phrase-form').requestSubmit()
      break
    case 'SameTime':
      manual()
      setPlan('date',s.plans[1].date)
      savePlan()
      break
    case 'Change':
      manual()
      type('#journal-sentence',t('推迟半小时，改成三人','30 minutes later, 3 guests'))
      $('.journal-input').requestSubmit()
      await until('.change-sheet')
      break
    case 'JournalNote':
      visit()
      click('.meal-more')
      click('.memory-segment [data-field="like"][value="yes"]')
      type('.memory-copy textarea',t('炸鸡趁热吃，参巴酱留一点拌饭。','Save a little sambal for the rice.'))
      break
    case 'Proof':
      visit()
      click('.meal-review')
      click('.use-meal-photo')
      click('.compose-body .chips button')
      type('.review-paper textarea',t('炸鸡的皮很脆。掰一小块，拌着椰浆饭和参巴酱吃。','Break off a little crisp chicken skin and mix it into the coconut rice with the sambal.'))
      click('.review-preview')
      break
    case 'Calendar':
      root('S01',{},0)
      go('S05',{period:'month'})
      break
    case 'Album':visit();click('.visit-index');break
    case 'Together':
      root('M01',{},0)
      go('M03',{people:true})
      click('.companion-link')
      break
    case 'TasteResult':
      root('M01',{},0)
      go('M03',{quiz:true})
      for(const i of [0,2,1,3,1,0])document.querySelectorAll('.taste-quiz .jchoices button')[i].click()
      break
    case 'Backup':
      root('M01',{},0)
      go('M04')
      go('M06')
      click('.export-records summary')
      await waitFrame()
      $('.export-records').scrollIntoView({block:'center',behavior:'instant'})
      break
    default:throw Error('Unknown example')
  }
  await waitFrame()
  tour.report()
  return current().id
}
window.enjoyTrigger=key=>{
  const click=q=>document.querySelector(q)?.click()
  switch(key){
    case 'Meals':return premieres.draw()
    case 'Light':return click('.capture-camera')
    case 'Translated':return click('.translate-photo')
    case 'Gallery':return click('.reel-thumbs button[aria-pressed=true]+button')||true
    case 'Match':return click('.page-controls .next')
    case 'Portions':return click('.course-row:nth-child(2) .meal-step button:last-child')
    case 'Split':return click('.split-counter button:last-child')
    case 'Price':return click('.price-sheet .primary')
    case 'PlateSize':return click('.portion-switch [aria-pressed=false]')
    case 'MenuIndex':return click('.menu-sections [data-section]:not([aria-current=true])')
    case 'Replace':return click('.swap-list .d-alternate')
    case 'Edit':return click('.swap-open')
    case 'Backup':return document.querySelector('.export-records summary')?.click()
    case 'SwapOptions':case 'CartEdit':case 'Route':case 'Proof':return back()
    case 'History':return click('.back-trail [data-previous="1"]')
    case 'Staff':return click('.presenter footer button:last-child')
    case 'Ask':return click('.enlarge-phrase')
    case 'SameTime':return click('.schedule-check footer .primary')
    case 'Change':return click('.change-sheet .primary')
    case 'JournalNote':return click('.memory-editor .primary')
    case 'Calendar':return click('.memory-days button')
    case 'Album':return click('[data-visit="1"]')
    case 'Together':return click('.with-visits')
    case 'TasteResult':return click('.taste-check .jrow')
  }
}
