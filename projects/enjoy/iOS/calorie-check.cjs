// Check the actual menu, saved order lines and intake summary offline.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
;(async()=>{
  const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const errors=[]
  try{
    const page=await b.newPage({locale:'zh-SG',hasTouch:true,isMobile:true,offline:true,
      reducedMotion:'reduce',viewport:{width:390,height:844}})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())})
    page.setDefaultTimeout(6000)
    await page.goto(pathToFileURL(resolve(process.argv[2],'V2/index.html')).href)
    const tap=s=>page.locator(s).first().tap()
    const read=fn=>page.evaluate(fn)
    const stats=await read(()=>{
      let counted=0, references=0, unknown=0, total=0
      for(const g of singaporeMenus){
        for(const d of menuFor('sg-'+g.code+'-'+g.outlets[0][0])){
          const e=dishEnergy.get(d)
          total++
          if(!e){unknown++;continue}
          if(!(e.rough && e.range[0]>=0 && e.range[0]<=e.value && e.range[1]>=e.value &&
            Number.isFinite(e.range[1])))throw Error(g.code+' '+d.name)
          const snapshot=menuItem(d)
          if(energyFor([snapshot]).known!==Number(e.include))throw Error('Basis: '+g.code+' '+d.name)
          if(e.include)counted++;else references++
        }
      }
      return {total,counted,references,unknown}
    })
    assert.equal(stats.total,8028)
    assert(stats.counted>6500 && stats.references>500 && stats.unknown>0)
    const examples=await read(()=>{
      const find=(brand,name,spec)=>menuFor(sgGuide.venues.find(v=>v.guide.code===brand).id)
        .find(d=>d.name===name && (!spec||spec===d.spec))
      const value=(...args)=>dishEnergy.get(find(...args))?.value
      const manual={...find('katong','加东叻沙'),kcal:0}
      const range={...manual,kcalRange:[280,350]}
      const meal=menuItem(find('coco-br','鸡肉沙爹'))
      const xlb=find('dtf','小笼包')
      const crab=find('jumbo-jr','招牌辣椒蟹')
      return {
        rice:['S','M','L','XL'].map(size=>value('sukiya','牛丼',size)),
        egg:value('sukiya','半熟蛋牛丼','M'),
        pc:dishEnergy.get(xlb).unit,crab:dishEnergy.get(crab).unit,
        manual:[dishEnergy.compact(manual),dishEnergy.compact(range)],
        guests:energyFor([menuItem(xlb),menuItem(crab),{...meal,qty:2}],2).label,
        single:energyFor([meal]).total,
        edited:energyFor([{...meal,noServing:true}]).known,
        buffet:value('beauty-buffet-3','丰盛套餐'),
        tea:[value('yakun','奶茶'),value('subway','茶')],
        unknown:dishEnergy.get({name:'随便做的菜',store:'private-test'})===undefined
      }
    })
    const {rice,egg,tea}=examples
    assert(rice.every((v,i)=>v>0&&(!i||v>rice[i-1])))
    assert(egg>rice[1] && tea[0]>tea[1])
    assert.equal(examples.pc,'pc')
    assert.equal(examples.crab,'hundred')
    assert.match(examples.manual[0],/>0 kcal</)
    assert.match(examples.manual[1],/280–350 kcal/)
    assert(examples.guests.includes('1/3') && examples.guests.includes(examples.single))
    assert.equal(examples.edited,0)
    assert.equal(examples.buffet,undefined)
    assert(examples.unknown)
    await tap('.salon-directory')
    await tap('[data-motion-key^="venue-sg-katong-"] .photoBtn')
    const sizes=await page.locator('.m-dish .dish-kcal').allTextContents()
    assert.deepEqual(sizes,['≈ 470 kcal','≈ 740 kcal'])
    await tap('.m-dish .m-title')
    await tap('.portion-switch button:last-child')
    const detail='.calorie-info'
    assert.equal(await page.innerText(detail+' summary'),sizes[1])
    await tap(detail+' summary')
    assert.match(await page.innerText(detail+' p'),/550–920 kcal/)
    await tap('.dish-dock .m-main')
    await tap('.table-receipt')
    await tap('.cart-line [data-step="1"]')
    assert.match(await page.innerText('.cart-line .dish-kcal'),/1480 kcal/)
    assert.match(await page.innerText('.cart-total strong'),/15\.00/)
    assert.deepEqual(await read(()=>{const a=table();return [a.items[0].qty,energyFor(a.items).total]}),[2,'1100–1840'])
    await tap('.cart-collapse')
    await page.setViewportSize({width:320,height:680})
    const issues=await read(()=>{
      const problems=[]
      for (const lang of ['zh','en']) {
        s.lang=lang
        document.documentElement.style.fontSize='21px'
        for (const code of ['katong','jumbo-jr','dtf','sro','coco-br','odette','sukiya','teochew-23']) {
          const store=sgGuide.venues.find(v=>v.guide.code===code).id
          root('D01',{store})
          const rows=Array.from(document.querySelectorAll('.dish-kcal'))
          if (!rows.length || document.documentElement.scrollWidth>innerWidth+1 ||
            rows.some(x=>x.scrollWidth>x.clientWidth+2))problems.push([lang,code])
        }
      }
      return problems
    })
    assert.deepEqual(issues,[])
    assert.deepEqual(errors,[])
    console.log('PASS',stats,'sizes, per-piece/weight, manual data, totals, cart, EN/ZH large text')
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
