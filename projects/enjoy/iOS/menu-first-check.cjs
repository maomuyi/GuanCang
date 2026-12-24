// Run with the packaged ENJOY.app. No native bridge, network or real orders.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const target=pathToFileURL(join(process.argv[2],'V2/index.html')).href
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const errors=[]
  async function open(width,height,locale='zh-SG',reduce=true){
    const p=await browser.newPage({viewport:{width,height},locale,isMobile:true,hasTouch:true,
      offline:true,reducedMotion:reduce?'reduce':'no-preference'})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    p.setDefaultTimeout(4800)
    await p.clock.setFixedTime(new Date('2026-12-21T04:00:00Z'))
    await p.goto(target)
    const read=fn=>p.evaluate(fn)
    const tap=sel=>p.locator(sel).first().tap()
    const button=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const focus=()=>read(()=>current().p.focus)
    const visible=sel=>p.locator(sel).first().evaluate(el=>{
      const r=el.getBoundingClientRect()
      return r.top>=0&&r.bottom<=innerHeight+1&&r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })
    const pictures=sel=>p.locator(sel).evaluateAll(async images=>{
      await Promise.all(images.map(i=>{i.loading='eager';return i.decode()}))
      return images.every(i=>i.naturalWidth>0)&&images.length>0
    })
    return {p,read,tap,button,focus,visible,pictures}
  }
  try {
    const {p,read,tap,button,focus,visible,pictures}=await open(390,844)
    await p.addStyleTag({path:join(__dirname,'tools/preview/insets.css')})
    const seen=new Set(),checked=new Set()
    const posters={
      gallery:['现代法餐','迷迭香烟熏蛋','menu-rosemary'],amis:['经典法餐','诺曼底蓝龙虾','menu-lobster'],
      candle:['娘惹菜','花蟹咖喱','salon-candle'],esplanade:['现代新加坡菜','雪蟹与甜豌豆','menu-snow-crab'],
      pavilion:['粤菜','花胶炖鱼骨汤','menu-fish-maw'],dempsey:['柴火烧烤','手撕猪肉汉堡','menu-sanger']
    }
    const poster=p.locator('.premiere[aria-hidden=false]')
    async function checkPoster(style,food,src){
      assert.equal(await poster.locator('.premiere-type p').innerText(),style+' · '+food)
      assert.equal(await poster.locator('.premiere-photo img').getAttribute('src'),'images/'+src+'.jpg')
      assert(await pictures('.premiere[aria-hidden=false] .premiere-photo img'))
    }
    const lengths={dfe398aa:4,d6c3283c:8,'1d550ae6':11,'0422b318':13}
    for(let n=0;n<6;n++){
      const key=await focus()
      assert(!seen.has(key),'Repeated draw: '+key)
      seen.add(key)
      assert.equal(await p.locator('.salon-rail,.premiere-pages,.salon-topics').count(),0)
      assert.equal(await p.locator('.premiere[aria-hidden=false]').count(),1)
      assert(await visible('.premiere[aria-hidden=false] .premiere-deal'))
      assert(await visible('.premiere[aria-hidden=false] .premiere-action'))
      const id=await read(()=>guides.list().find(g=>g.key===current().p.focus).id)
      await checkPoster(...posters[key])
      await button('看菜单')
      assert.deepEqual(await read(()=>[current().id,current().p.store,historyV2.length]),['D01',id,2])
      assert.equal(await p.locator('.salon-art img').getAttribute('src'),'images/'+posters[key][2]+'.jpg')
      assert(!await p.locator('.salon-facts').evaluate(el=>el.open))
      assert(await read(()=>{
        const row=document.querySelector('.salon-menu :is(.salon-course,.m-dish)')
        return row && row.getBoundingClientRect().bottom<innerHeight &&
          row.getBoundingClientRect().top<document.querySelector('.salon-detail-actions').getBoundingClientRect().top
      }),'Menu is not first for '+key)
      assert(await pictures('.salon-menu img'))
      if(['amis','gallery','esplanade'].includes(key)){
        const services=await p.locator('.salon-chapters').count()?['lunch','dinner']:['']
        for(const service of services){
          if(service)await button(service==='lunch'?'午餐':'晚餐')
          if(service==='dinner'&&key==='esplanade')
            assert.equal(await p.locator('.salon-art img').getAttribute('src'),'images/menu-laksa.jpg')
          const rows=p.locator('.salon-menu-item')
          assert(await rows.count())
          for(let i=0;i<await rows.count();i++){
            await rows.nth(i).tap()
            const [token,store,depth]=await read(()=>[dish(current().p.dish).token,current().p.store,historyV2.length])
            assert.equal(store,id)
            assert.equal(depth,3)
            assert.equal(await p.locator('.tasting-bill[open]').count(),0)
            checked.add(token)
            if(lengths[token]){
              assert.equal(await p.locator('.course-photo').count(),lengths[token])
              assert(await pictures('.course-sequence img'))
              if(key==='esplanade')assert.match(await p.innerText('.course-sequence aside'),/另加.*32/)
              if(token==='dfe398aa'){
                const food=await p.innerText('.course-sequence')
                assert.match(food,/蓝龙虾[\s\S]*扇贝[\s\S]*鹿肉[\s\S]*伯爵茶/)
                assert.doesNotMatch(food,/马铃薯|鹅肝/)
                await tap('.course-photo')
                await tap('.reel-thumbs button:nth-child(3)')
                assert.match(await p.innerText('.viewer-title'),/鹿肉/)
                await button('关闭预览')
                await tap('.tasting-bill summary')
                assert.match(await p.innerText('.tasting-bill'),/420[\s\S]*840/)
              }
              if(token==='d6c3283c')assert.match(await p.innerText('.course-sequence'),/马铃薯[\s\S]*鹅肝[\s\S]*舒芙蕾/)
            }else{
              assert.equal(key,'gallery')
              assert.match(await p.innerText('.course-sample'),/未公布/)
              assert.equal(await p.locator('.course-photo').count(),0)
            }
            await button('返回')
            if(service)assert.equal(await p.locator('.salon-chapters').getAttribute('data-service'),service)
          }
        }
      }else{
        const counts={dempsey:3,candle:18,pavilion:4}
        assert.equal(await p.locator('.salon-dishes .m-dish').count(),counts[key])
        if(key==='dempsey')assert.doesNotMatch(await p.innerText('.salon-menu'),/\$0/)
        if(key==='candle'){
          assert.match(await p.locator('.salon-dishes .m-title').first().innerText(),/花蟹咖喱/)
          await button('搜菜')
          await p.locator('.m-view input[type=search]').fill('花蟹')
          assert.equal(await p.locator('.m-dish:visible').count(),1)
          await button('收起搜菜')
        }
        await tap('.salon-dishes .m-dish-photo')
        assert.equal(await read(()=>current().id),'D03')
        await button('返回')
      }
      assert.deepEqual(await read(()=>[s.tables.length,s.plans.length]),[0,0])
      await button(n%2?'回首页':'返回')
      assert.equal(await focus(),key)
      await button('换一家')
    }
    assert.equal(checked.size,9)
    assert.equal(await focus(),'amis')
    assert.deepEqual(await read(()=>[s.favStores.length,s.tables.length,s.plans.length]),[0,0,0])
    console.log('PASS six distinct picks, 25 dishes and nine menus, course lists, image viewer, search and return')
    await read(()=>{
      const g=guides.list().find(g=>g.key==='candle')
      s.favDishes.push(menuFor(g.id).find(d=>d.token==='256501da').id)
      root('H01',{focus:g.key},0)
    })
    await checkPoster('娘惹菜','四角豆沙拉','menu-winged-bean')
    await button('看菜单')
    assert.match(await p.locator('.salon-dishes .m-title').first().innerText(),/四角豆沙拉/)
    await button('返回')
    await read(()=>{s.favDishes=[];s.profile.avoid='鸡蛋';root('H01',{focus:'gallery'},0)})
    await checkPoster('现代法餐','萨巴雍蘑菇茶','menu-mushroom-tea')
    await read(()=>{s.profile.avoid=''})
    await read(()=>root('H01',{focus:'candle'},0))
    await tap('.premiere[aria-hidden=false] .premiere-action')
    const firstAdd=p.locator('.salon-dishes .m-add').first()
    const before=await firstAdd.boundingBox()
    await firstAdd.tap()
    const after=await firstAdd.boundingBox()
    assert(Math.abs(before.x-after.x)<1&&Math.abs(before.y-after.y)<1,'First add shifted the control')
    assert(await visible('.salon-cart .menu-direct'),'Basket hidden below menu')
    await tap('.salon-dishes .m-add')
    assert.deepEqual(await read(()=>[table().items[0].qty,total(table())]),[2,96])
    await tap('.salon-dishes .m-less')
    await tap('.menu-direct')
    assert.deepEqual(await read(()=>[current().id,table().items.length,total(table())]),['T01',1,48])
    await button('回首页')
    for(const avoid of ['素食','吃素','vegetarian']){
      await p.evaluate(value=>{s.profile.avoid=value;render()},avoid)
      assert.deepEqual(await read(()=>current().p.deck),['gallery'])
      await checkPoster('现代法餐','甜菜根变奏（素食）','menu-beetroot')
      await tap('.premiere[aria-hidden=false] .premiere-action')
      assert.match(await p.locator('.salon-art img').getAttribute('src'),/beetroot/)
      assert.match(await p.locator('.salon-menu-item').first().innerText(),/Nature & Découverte[\s\S]*素食/)
      await button('晚餐')
      assert.match(await p.locator('.salon-menu-item').first().innerText(),/素食/)
      await button('返回')
    }
    await read(()=>{s.profile.avoid='vegan';render()})
    assert.equal(await p.locator('.premiere').count(),0)
    await read(()=>{s.profile.avoid='乳制品';render()})
    assert(!await read(()=>current().p.deck.some(key=>['gallery','esplanade','amis'].includes(key))))
    await read(()=>{s.profile.avoid='';s.offline=true;s.favStores=['sg-odette-178957'];s.tables=[];render()})
    assert.equal(await focus(),'gallery')
    assert.equal(await p.locator('.premiere[aria-hidden=false] .premiere-deal').count(),0)
    await read(()=>{s.favStores=[];render()})
    assert.equal(await p.locator('.premiere').count(),0)
    assert(await p.locator('.tonight-empty .tonight-main').isVisible())
    await p.close()
    console.log('PASS quick add, quantities, pinned receipt, exclusions, one and zero recommendations')
    for(const [width,height] of [[320,568],[402,874],[466,678],[678,466],[951,669],[669,951]]){
      const {p,read,tap,visible}=await open(width,height,'en-SG',false)
      if(width===320)await p.addStyleTag({content:'html{font-size:20px!important}'})
      if(width!==402)await read(()=>plating.select('day'))
      assert.deepEqual(await read(()=>Array.from(document.querySelectorAll('.premiere-type p strong'),el=>el.textContent).sort()),
        ['Modern French','Classic French','Modern Singaporean','Cantonese','Wood fire','Peranakan'].sort())
      assert(await visible('.premiere[aria-hidden=false] .premiere-action')&&await visible('.premiere[aria-hidden=false] .premiere-deal'),'Covered home actions: '+width)
      const state=await read(()=>{
        const before=current().p.deck.slice()
        for(let i=0;i<7;i++)document.querySelector('.premiere[aria-hidden=false] .premiere-deal').click()
        const id=guides.list().find(g=>g.key===before[1]).id
        document.querySelector('.premiere[aria-hidden=false] .premiere-action').click()
        return [current().p.store===id,current().id,s.tables.length,s.favStores.length]
      })
      assert.deepEqual(state,[true,'D01',0,0])
      await p.waitForFunction(()=>!document.querySelector('[data-arriving]'))
      assert(await read(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow: '+width)
      await tap('.topbar button')
      assert(await read(()=>current().p.focus===current().p.deck[1]))
      await p.close()
    }
    assert.deepEqual(errors,[])
    console.log('PASS rapid drawing, immediate open, back, English and six viewport sizes')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
