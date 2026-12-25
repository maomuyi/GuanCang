// Use one live WebKit document throughout the sizing sequence. No mock
// navigation or duplicate forms: a sheet, a draft and a table must survive.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const sizes={slab:[393,852],duoFold:[466,678],duoTurn:[678,466],duoOpen:[951,669],duoPort:[669,951]}
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const errors=[]
  try {
    const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,locale:'zh-SG',reducedMotion:'reduce'})
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(4400)
    await page.addInitScript(()=>window.enjoyRehearsal=true)
    await page.goto(pathToFileURL(join(process.argv[2],'V2/index.html')).href)
    const read=fn=>page.evaluate(fn)
    await read(()=>window.identity=document)
    const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))))
    const resize=async mode=>{
      const [width,height]=sizes[mode]
      await page.setViewportSize({width,height})
      await settle()
      assert.equal(await read(()=>identity===document),true)
      assert.equal(await read(()=>duo.status().mode),mode)
      assert(await read(()=>document.documentElement.scrollWidth<=innerWidth+1),mode+' overflow')
    }
    const tap=async label=>{await page.getByRole('button',{name:label,exact:true}).first().tap();await settle()}
    const click=async selector=>{await page.locator(selector).first().tap();await settle()}
    const first=selector=>page.locator(selector).first()
    const layout=()=>read(()=>{
      const b=document.querySelector('#tabs').getBoundingClientRect()
      const r=app.getBoundingClientRect()
      return [Math.round(r.width),Math.round(r.x),b.height>b.width,...[...document.querySelectorAll('#tabs button,#advisor-action,#rail-tools button')].map(el=>{
        const q=el.getBoundingClientRect()
        return q.width>=44 && q.height>=44 && el.contains(document.elementFromPoint(q.left+q.width/2,q.top+q.height/2))
      })]
    })
    async function rail(width,left) {
      const [w,x,tall,...buttons]=await layout()
      assert.deepEqual([w,x,tall],[width,left,true])
      assert.equal(await page.locator('#tabs button').count(),4)
      assert.equal(await page.locator('button#advisor-action').count(),1)
      assert(buttons.every(Boolean),'unreachable side button')
    }
    await click('.premiere[aria-hidden=false] .premiere-deal')
    await click('.premiere[aria-hidden=false] .premiere-deal')
    const hero=()=>read(()=>document.querySelector('.premiere[aria-hidden=false]').dataset.feature)
    const selected=await hero()
    for (const mode of ['duoFold','duoOpen','duoPort','slab']) {
      await resize(mode)
      assert.equal(await hero(),selected,'hero changed on '+mode)
      if(mode==='duoFold'){
        await rail(382,0)
        await tap('移到左侧')
        await rail(382,84)
      }else if(mode==='duoOpen'){
        await rail(755,196)
        await tap('收起侧栏')
        await rail(867,84)
        await tap('移到右侧')
        await rail(867,0)
        await tap('展开侧栏')
        await rail(755,0)
      } else {
        const [,,tall,...buttons]=await layout()
        assert.equal(tall,false)
        assert.equal(buttons.length,5,'four destinations and a separate advisor action')
        assert(buttons.every(Boolean),'unreachable bottom control')
        assert.equal(await first('#rail-tools').isVisible(),false)
      }
      assert.equal(await hero(),selected)
    }
    await resize('duoOpen')
    // A new link may open between the geometry change and the next frame.
    // The previous home entry cannot overwrite its selected recommendation.
    const destination=await read(()=>{
      const focus=document.querySelector('.premiere[aria-hidden=true]').dataset.feature
      duo.flip()
      root('H01',{focus},0)
      return focus
    })
    await settle()
    assert.equal(await hero(),destination,'previous page overwrote the incoming meal')
    await tap('发现')
    await click('.feed-follow')
    await click('.feed-switch button:nth-child(2)')
    for(const mode of ['duoFold','duoPort','duoOpen']){
      await resize(mode)
      assert(await read(()=>current().p.following && !document.querySelector('.salon-grid') &&
        document.querySelectorAll('.feed-post').length>0 && [...document.querySelectorAll('.feed-follow')].every(b=>b.getAttribute('aria-pressed')==='true')))
    }
    await tap('食旅星图')
    await tap('足迹地图')
    await settle()
    assert(await read(()=>{const r=s=>document.querySelector(s).getBoundingClientRect()
      return r('.map-base').right<=r('.sheet-track').left+1 && r('.map-base').height>640}))
    await resize('duoFold')
    assert(await read(()=>document.querySelector('.sheet-track').clientHeight>550))
    await resize('duoOpen')
    await tap('返回清单')
    await tap('计划')
    await tap('新建用餐计划')
    const field=page.getByLabel('同行人',{exact:true})
    await field.fill('纸飞机')
    await field.evaluate(el=>window.retained=el)
    for(const mode of ['duoFold','duoOpen','duoPort','slab']) {
      await resize(mode)
      assert.equal(await field.inputValue(),'纸飞机')
      assert(await field.evaluate(el=>el===retained))
    }
    await click('.choose-venue')
    await first('.picker-query input').fill('648886')
    await resize('duoOpen')
    assert.equal(await first('.picker-query input').inputValue(),'648886')
    await click('.branch-results .line')
    assert.equal(await field.inputValue(),'纸飞机')
    console.log('PASS tab and hero continuity, rail sides, map, live field and modal')
    await tap('回首页')
    await read(()=>go('H07',{idea:'river'}))
    await click('.meal-actions .tonight-main')
    const snapshot=()=>read(()=>JSON.stringify([current().id,historyV2.length,s.active,s.tables.map(a=>a.items)]))
    const meal=await snapshot()
    await resize('duoFold')
    await resize('duoPort')
    await resize('duoOpen')
    assert.equal(await snapshot(),meal)
    assert(await read(()=>document.querySelector('.table-heading').getBoundingClientRect().right<=document.querySelector('.d-tools').getBoundingClientRect().left))
    await tap('给店员看')
    await click('.staff-copy')
    const title=await first('.present-copy .d-big').innerText()
    await resize('duoPort')
    await resize('duoFold')
    assert.equal(await first('.present-copy .d-big').innerText(),title)
    await tap('收起展示')
    await tap('返回')
    await tap('继续选菜')
    await resize('duoOpen')
    await click('.m-dish .m-add')
    assert(await first('dialog[open]').isVisible())
    const notes=page.locator('dialog[open] input[type=text],dialog[open] textarea').last()
    if (await notes.count()) await notes.fill('分开装')
    await resize('duoFold')
    assert(await first('dialog[open]').isVisible())
    if (await notes.count()) assert.equal(await notes.inputValue(),'分开装')
    await read(()=>back())
    await tap('回首页')
    await tap('拍菜单')
    await click('.capture-mode')
    await click('.capture-camera')
    await resize('duoOpen')
    await click('.read-menu')
    await first('.scan-summary').waitFor({timeout:7000})
    await tap('核对菜单')
    await first('#scan-0-price').fill('16')
    await resize('duoFold')
    await click('.quick-original')
    await resize('duoOpen')
    assert(await first('.menu-viewport').isVisible())
    await tap('关闭预览')
    assert.equal(await first('#scan-0-price').inputValue(),'16')
    assert(await read(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect()
      return r('.scan-picture').right<=r('.review-item').left && r('.scan-picture').height>410
    }))
    await tap('回首页')
    await tap('餐饮顾问')
    await first('#dn-question').fill('两个人想吃海鲜')
    await resize('slab')
    assert.equal(await first('#dn-question').inputValue(),'两个人想吃海鲜')
    await tap('关闭助手')
    console.log('PASS table identity, full-screen handoff, options, photo viewer, review and assistant drafts')
    // Emulate iOS's left/right safe area changes, including rotation at a
    // constant window size. Geometry-only previews don't have this inset.
    const setEdge=async side=>{
      await page.evaluate(side=>{
        const sensor=document.getElementById('screen-insets')
        sensor.style.width=side==='left'?'84px':'0px'
        sensor.style.height=side==='right'?'84px':'0px'
      },side)
      await settle()
    }
    await resize('duoOpen')
    await setEdge('right')
    await rail(755,0)
    await setEdge('left')
    await rail(755,196)
    await resize('duoTurn')
    await rail(594,84)
    await click('.premiere[aria-hidden=false] .premiere-action')
    assert(await read(()=>duo.status().utility))
    assert.equal(await page.getByRole('button',{name:'返回',exact:true}).count(),1)
    await tap('返回')
    assert.equal(await read(()=>current().id),'H01')
    await setEdge('right')
    await resize('duoFold')
    await rail(382,0)
    await tap('搜索餐厅')
    await resize('duoOpen')
    await read(()=>go('H03'))
    await settle()
    assert(await read(()=>document.querySelector('.map-return .searchbox').getBoundingClientRect().right<=
      document.querySelector('.sheet-track').getBoundingClientRect().left))
    await tap('回首页')
    console.log('PASS system bar, outer landscape, detail controls and split map alignment')
    // The trail popover is anchored at the back control. Generic sheet
    // sizing once pushed its first 12 points off the other edge.
    await read(()=>{root('H01',{focus:'river'},0);go('H07',{idea:'river'})})
    await click('.meal-menu')
    await click('.m-dish-photo')
    await click('.trail-open')
    for(const mode of ['duoFold','duoTurn','duoOpen']){
      await resize(mode)
      for(const side of ['left','right']){
        await setEdge(side)
        assert(await read(()=>{
          const edge=duo.status().systemEdge
          const inset=edge==='left'?84:0,end=innerWidth-(edge==='right'?84:0)
          const rect=picker.getBoundingClientRect()
          return picker.open && rect.left>=inset && rect.right<=end &&
            [...picker.querySelectorAll('.trail-row')].every(b=>{
              const r=b.getBoundingClientRect()
              return r.left>=inset && r.right<=end && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            })
        }),'trail clipped '+mode+' '+side)
      }
    }
    await read(()=>back())
    await tap('回首页')
    console.log('PASS history popover on both sides of three Duo layouts')
    // Reproduce the right-side system area and the home indicator together.
    // With the recommended three dishes, undo used to land under the receipt.
    await page.addStyleTag({content:'html{--bottom:34px;font-size:17px}'})
    await page.evaluate(key=>root('T01',{table:key},0),JSON.parse(meal)[2])
    await resize('duoFold')
    const visibleActions=()=>read(()=>{
      const dock=document.querySelector('.d-bar').getBoundingClientRect()
      const buttons=[...document.querySelectorAll('.d-block + .d-actions button')]
      return buttons.length>=3 && buttons.every(el=>{
        const r=el.getBoundingClientRect()
        return r.height>=44 && r.bottom<=dock.top && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      }) && document.querySelector('.order-status').getBoundingClientRect().bottom<=dock.top
    })
    assert(await visibleActions())
    const quantity=()=>read(()=>table().items[1].qty)
    const old=await quantity()
    await page.locator('.order-line').nth(1).locator('.d-qty button').last().tap()
    await settle()
    assert.equal(await quantity(),old+1)
    assert(await visibleActions())
    await resize('duoOpen')
    assert.equal(await quantity(),old+1)
    assert(await visibleActions())
    assert(await read(()=>document.documentElement.scrollHeight-innerHeight<10))
    await resize('duoFold')
    assert.equal(await quantity(),old+1)
    await tap('撤销选菜')
    assert.equal(await quantity(),old)
    await tap('给店员看')
    await page.locator('.staff-copy').nth(1).tap()
    await resize('duoTurn')
    const copy=first('.presenter .present-copy')
    assert.match(await copy.innerText(),/4 pcs[\s\S]*Fried, please[\s\S]*选炸馒头/)
    assert(await copy.evaluate(el=>el.scrollHeight<=el.clientHeight+1),'Preparation note outside the folded landscape screen')
    await tap('收起展示')
    await tap('回到这一桌')
    await resize('duoOpen')
    await tap('继续选菜')
    await read(()=>scrollTo(0,document.documentElement.scrollHeight))
    await settle()
    assert(await read(()=>{
      const poster=document.querySelector('.venue-heading').getBoundingClientRect()
      const bar=document.querySelector('.m-dock').getBoundingClientRect()
      return scrollY>0 && Math.abs(poster.top)<=2 && Math.abs(poster.bottom-innerHeight)<=2 && Math.abs(bar.bottom-innerHeight)<=2
    }))
    await read(()=>{root('H07',{idea:'sushi'},0);tonight.start('sushi')})
    await tap('增加一份')
    assert(await visibleActions())
    await resize('duoFold')
    assert(await read(()=>{
      const receipt=document.querySelector('.d-bar').getBoundingClientRect()
      const actions=document.querySelectorAll('.d-block + .d-actions button')
      return actions.length===4 && [...actions].every(b=>b.getBoundingClientRect().bottom<=receipt.top)
    }))
    await tap('给店员看')
    assert.match(await first('.staff-copy').innerText(),/3 plates · Salmon/)
    await resize('duoOpen')
    assert.match(await first('.staff-copy').innerText(),/3 盘 · 三文鱼/)
    assert.deepEqual(errors,[])
    console.log('PASS receipt clearance, quantity and undo across folds, end of long menu')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
