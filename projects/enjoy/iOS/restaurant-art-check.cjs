// Offline artwork regression. Run against the built iOS bundle, not the live catalogue.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const p=await browser.newPage({locale:'zh-SG',isMobile:true,hasTouch:true,offline:true,
      viewport:{width:402,height:874},reducedMotion:'reduce'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    p.setDefaultTimeout(5500)
    await p.clock.setFixedTime(new Date('2026-12-22T05:28:00Z'))
    await p.goto(pathToFileURL(resolve(process.argv[2],'V2/index.html')).href)
    const tap=selector=>p.locator(selector).first().tap()
    const back=()=>tap('.topbar [onclick="back()"]')
    const photo=async(selector,key)=>{
      const image=p.locator(selector).first()
      const expected='images/dining-'+key+'.jpg'
      assert.equal(await image.getAttribute('src'),expected)
      assert(await image.evaluate(async el=>{
        await el.decode()
        return el.naturalWidth>=800 && el.naturalHeight>=640 && el.clientWidth>0
      }))
    }
    await tap('.salon-directory')
    assert(await p.evaluate(()=>current().id==='H04' && current().p.all))
    const shelf='.film-strip[data-strip=places]'
    const third=shelf+' .venue:nth-child(3)'
    const position=()=>p.locator(shelf).evaluate(el=>[el.scrollLeft,...Array.from(el.children,e=>e.dataset.motionKey)])
    await p.locator(third).evaluate(el=>el.scrollIntoView({inline:'start',block:'nearest',behavior:'instant'}))
    const initial=await position()
    assert(initial[0]>0)
    await tap(third+' .saveBtn')
    assert.deepEqual(await position(),initial,'Saving a card must not move it to another slot')
    await tap(third+' .saveBtn.saved')
    assert.deepEqual(await position(),initial)
    const covers=await p.evaluate(async()=>{
      const venues=filtered()
      const updated=venues.filter(v=>v.img?.startsWith('images/dining-'))
      const missing=venues.filter(v=>!v.img || (guides.get(v.id)?.image!==v.img &&
        !sgGuide.rows(v.id).some(d=>d.img===v.img && d.imageKind===v.imageKind))).map(v=>v.id)
      const files=[...new Set(venues.map(v=>v.img).filter(Boolean))]
      for (const src of files) {
        const image=new Image()
        image.src=src
        try {await image.decode()} catch {missing.push(src)}
      }
      return {updated:updated.length,missing,files:files.length,total:venues.length,
        unmatched:updated.filter(v=>v.imageKind!=='ai' ||
          !sgGuide.rows(v.id).some(d=>d.img===v.img && d.imageKind==='ai')).map(v=>v.id)}
    })
    assert.equal(covers.total,1644)
    assert.deepEqual(covers.missing,[])
    assert.deepEqual(covers.unmatched,[])
    assert(covers.updated>1180)
    const matched=await p.evaluate(()=>{
      const choice=code=>{
        const v=sgGuide.venues.find(v=>v.guide.code===code)
        const d=venueAdvice(v).selected
        return [d.name,d.img===v.img,d.img,d.price]
      }
      return ['beauty-buffet-3','hotpot-22','pgc-65','pgc-85','kei-3','kei-6','kei-8'].map(choice)
    })
    assert(matched.every(([,correct])=>correct))
    assert.equal(matched[0][2],matched[1][2])
    assert.deepEqual([matched[0][3],matched[1][3]],[39.9,30.9])
    assert.equal(matched[2][0],'客家擂茶饭')
    assert.equal(matched[3][0],'鲜榨果汁')
    assert.equal(matched[4][2],matched[5][2])
    assert.notEqual(matched[4][2],matched[6][2])
    for(const [group,key] of [['katong','katong-laksa'],['hawkerchan','soy-chicken'],
        ['boon','white-chicken'],['bak','pork-rib-soup'],['vo-nk','dry-laksa'],['coco-br','nasi-lemak-chicken']]){
      const tile='[data-motion-key^="venue-sg-'+group+'-"]'
      await photo(tile+' .photoBtn img',key)
      assert.equal(await p.locator(tile+' .photoBtn .thumb-ai').first().textContent(),'AI')
    }
    const shop='[data-motion-key="venue-sg-katong-428770"]'
    const open=shop+' .photoBtn'
    await tap(open)
    await photo('.venue-heading img','katong-laksa')
    assert.match(await p.innerText('.venue-heading'),/AI 生成/)
    assert.deepEqual(await p.evaluate(()=>menuFor(current().p.store).map(d=>[d.price,d.spec])),
      [[5.5,'S 小份'],[7.5,'L 大份']])
    await tap('.m-dish .m-title')
    await photo('.m-gallery img','katong-laksa')
    assert.match(await p.innerText('.m-gallery'),/AI 生成/)
    await tap('.portion-switch button:last-child')
    await photo('.m-gallery img','katong-laksa')
    assert.match(await p.innerText('.dish-heading'),/7\.50/)
    await back()
    await back()
    await tap('[data-motion-key^="venue-sg-hawkerchan-"] .photoBtn')
    await photo('.venue-heading img','soy-chicken')
    await photo('.m-dish-photo img','soy-sauce-rice')
    await back()
    await p.locator('.searchbox input').fill('叻沙')
    await p.locator('.searchbox input').press('Enter')
    await photo('.dish-offers header img','katong-laksa')
    assert.match(await p.innerText('.dish-offers header >> nth=0'),/AI 生成/)
    const coconut='[data-motion-key^="venue-sg-coco-br-"]'
    await photo(coconut+' .photoBtn img','seafood-laksa')
    assert.match(await p.innerText(shop+' .dishJump'),/小份.*\$5\.50/)
    assert.doesNotMatch(await p.innerText(shop),/主餐中位价/)
    assert.match(await p.innerText(coconut+' .dishJump'),/新加坡海鲜叻沙.*\$26\.00/)
    await tap(coconut+' .photoBtn')
    await photo('.m-gallery img','seafood-laksa')
    assert.deepEqual(await p.evaluate(()=>{
      const d=dish(current().p.dish)
      return [d.store===current().p.store,d.artKey,d.price]
    }),[true,'seafood-laksa',26])
    await back()
    for (const q of ['Odette','Les Amis']) {
      await p.locator('.searchbox input').fill(q)
      await p.locator('.searchbox input').press('Enter')
      assert.equal(await p.evaluate(()=>current().id),'D01')
      await back()
      assert.equal(await p.locator('.searchbox input').inputValue(),q)
      assert.equal(await p.locator('.branch-choice').count(),1)
      assert.equal(await p.locator('.branch-choice img').count(),1)
      assert((await p.innerText('.branch-choice')).includes(q))
      assert.equal(await p.locator('.dish-offers').count(),0)
    }
    const wrong=await p.evaluate(()=>{
      const issues=[]
      for (const text of ['叻沙','鸡饭','辣椒蟹','炒饭','寿司','鸡肉沙爹','聚餐','约会','Fried rice','Katong Laksa']) {
        const r=parseRequest(text),{hits,matches}=searchMatches(r,0)
        for (const v of hits) {
          const rows=matches.get(v.id)
          const {selected}=venueAdvice(v,r,false,rows)
          if (rows && !rows.some(d=>d.token===selected?.token)) issues.push([text,v.id,'name'])
          if (!selected) continue
          const photo=venuePhoto(v,selected)
          if (selected.store!==v.id || !photo || (photo.src!==menuPhoto(selected)?.src &&
              !(selected.category==='套餐' && guides.get(v.id)))) issues.push([text,v.id,'photo'])
        }
      }
      return issues
    })
    assert.deepEqual(wrong,[])
    // A shared menu template can represent many outlets. Render every
    // distinct list once. Size variants share their family heading.
    const inventory=await p.evaluate(async()=>{
      const issues=[],sources=new Set()
      let lines=0,lists=0,featured=0
      for(const group of singaporeMenus){
        const id='sg-'+group.code+'-'+group.outlets[0][0]
        const special=guides.get(id)
        for(const d of sgGuide.rows(id)){
          if(!d.img || d.imageKind!=='ai') issues.push([group.code,d.token])
          sources.add(d.img)
        }
        if(special){
          // menu-first-check also opens each service and its course list.
          for(const d of guides.menus(special)) {
            if(courses.cover(d)!==d.img) issues.push([id,d.id,'course'])
          }
          featured+=group.items.length
          continue
        }
        go('D01',{store:id})
        const rows=document.querySelectorAll('.m-dish')
        if(rows.length!==group.items.length) issues.push([id,'row count',rows.length])
        for(const row of rows){
          const origin=row.closest('.portion-group')?.querySelector('.portion-heading') || row
          const item=dish(row.dataset.motionKey.slice(5))
          if(!item || origin.querySelector('img')?.getAttribute('src')!==item.img ||
             !origin.querySelector('.thumb-ai')) issues.push([id,row.dataset.art,'thumbnail'])
        }
        lines+=rows.length
        back()
        if(++lists%10===0)await new Promise(resolve=>setTimeout(resolve,0))
      }
      return {lines,lists,featured,files:sources.size,issues:issues.slice(0,10)}
    })
    assert.deepEqual(inventory.issues,[])
    assert.equal(inventory.lines+inventory.featured,8028)
    console.log(inventory.lines,'ordinary menu rows,',inventory.featured,'featured items,',inventory.files,'unique images')
    assert.deepEqual(errors,[])
    console.log('PASS',covers.total,'venues,',covers.files,'decoded covers, shared dishes, AI labels, prices, navigation and search')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
