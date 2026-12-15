// Run against an ENJOY.app bundle. Vision values here are injected into the same file-picker flow.
const assert = require('node:assert/strict')
const { webkit } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const media = require('./media-fixture.cjs')
const [app,out] = process.argv.slice(2)
// Render printed test menus locally so the review page can be compared with a legible original.
async function uploadMenus(p,menus) {
  const pngs=await p.evaluate(pages=>pages.map(rows=>{
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=540
    const g=canvas.getContext('2d')
    g.fillStyle='#f9f5eb';g.fillRect(0,0,1024,540)
    g.fillStyle='#222';g.font='600 32px Georgia';g.fillText('LUNCH MENU',60,85)
    g.fillRect(60,118,904,2)
    g.font='44px Georgia'
    rows.forEach(([name,price],i)=>{
      g.textAlign='left';g.fillText(name,60,215+i*82)
      g.textAlign='right';g.fillText(price,964,215+i*82)
    })
    return canvas.toDataURL().split(',')[1]
  }),menus)
  await p.locator('.capture-actions input[multiple]').setInputFiles(pngs.map((png,i)=>({
    name:'page-'+i+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64'),
  })))
  await p.waitForFunction(n=>!current().p.busy && current().p.shots.length===n,menus.length)
}
;(async()=>{
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const errors=[]
  try {
    for (const late of [false,true]) {
      const p = await browser.newPage({locale:'zh-CN',hasTouch:true,reducedMotion:'reduce',
        viewport:late?{width:320,height:568}:{width:390,height:844}})
      p.setDefaultTimeout(5500)
      p.on('pageerror',e=>errors.push(e.message))
      const tap = name=>p.getByRole('button',{name,exact:true}).first().tap()
      const snap = async name=>{
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
        if(out) await p.screenshot({path:path.join(out,name+'.png')})
      }
      await media.bridge(p)
      await p.goto(pathToFileURL(path.join(app,'V2/index.html')).href)
      await tap('拍菜单')
      const menus=[[['Chicken Satay','$10.00']],[['Nasi Lemak','$12.00']]]
      await uploadMenus(p,late ? menus.reverse() : menus)
      await p.evaluate(late=>{
        const first = [{text:'Nasi Lemak $12',confidence:.99}]
        const unclear = [{text:'Chicken Satay $95.00',confidence:.52}]
        window.visionQueue=late ? [first,new Promise(r=>window.finishVision=()=>r(unclear))] : [unclear,first]
      },late)
      await tap('识别菜单')
      if(late){
        await p.locator('.scan-pending').waitFor()
        await p.locator('.m-add').first().tap()
        await p.evaluate(()=>finishVision())
        await p.locator('.scan-pending').waitFor({state:'detached'})
        assert.equal(await p.locator('.m-sheet-row').count(),1)
        assert.equal(await p.evaluate(()=>bill(table())),12)
        assert(!await p.evaluate(()=>s.extraDishes.some(x=>x.price===95)))
        await snap('later-page')
        await tap('核对第 2 页')
      }else{
        await p.waitForFunction(()=>current().id==='X04')
        assert.equal(await p.evaluate(()=>s.extraStores.length),0)
        assert.equal(await p.evaluate(()=>s.tables.length),0)
      }
      const verified=p.getByLabel('已核对这道菜')
      assert.equal(await p.inputValue('#scan-0-price'),'')
      assert.match(await p.innerText('.read-check'),/Satay \$95/)
      await tap('使用已核对菜单')
      assert.equal(await p.evaluate(()=>current().id),'X04')
      await verified.check()
      await p.locator('#scan-0-price').fill('10')
      assert(!await verified.isChecked())
      await p.locator('#scan-0-price').blur()
      await p.waitForFunction(()=>!document.querySelector('#notice').classList.contains('show'))
      await snap(late?'review-narrow':'review')
      if(!late) {
        await tap('返回')
        await tap('识别菜单')
        assert.equal(await p.inputValue('#scan-0-price'),'10')
      }
      if (!late) {
        await p.locator('.review-extra summary').first().tap()
        await p.locator('#scan-0-kcalMin').fill('280')
        await p.locator('#scan-0-kcalMax').fill('230')
        await tap('使用已核对菜单')
        assert.equal(await p.evaluate(()=>document.activeElement.id),'scan-0-spec')
        await p.locator('#scan-0-spec').fill('4 skewers')
        await tap('使用已核对菜单')
        assert.equal(await p.evaluate(()=>document.activeElement.id),'scan-0-kcalMax')
        await p.locator('#scan-0-kcalMax').fill('350')
      }
      await verified.check()
      await tap('使用已核对菜单')
      await p.locator('.scan-summary').waitFor()
      assert.equal(await p.locator('.m-sheet-row').count(),2)
      assert.deepEqual(await p.evaluate(()=>s.extraDishes.map(d=>d.price).sort((a,b)=>a-b)),[10,12])
      assert.equal(await p.evaluate(()=>s.extraDishes.find(d=>d.price===10).confidence),.52)
      assert.equal(await p.evaluate(()=>s.captureDrafts?.length || 0),0)
      if(late) assert.equal(await p.evaluate(()=>bill(table())),12)
      else {
        assert.deepEqual(await p.evaluate(()=>s.extraDishes[0].kcalRange),[280,350])
        await p.locator('.m-add').first().tap()
        if (await p.locator('#m-submit').count()) await p.locator('#m-submit').tap()
        await p.locator('.m-add').last().tap()
        await p.locator('.table-receipt').tap()
        await p.locator('#picker .cart-review').tap()
        await p.locator('.d-total').tap()
        const energy=async()=>(await p.innerText('.intake-result .energy-value')).replace(/\s+/g,'')
        const tableEnergy=async()=>{
          assert.equal(await energy(),'280–350kcal')
          assert.match(await p.textContent('.coverage-ring'),/1\s*\/\s*2/)
          assert.match(await p.innerText('.intake-result'),/均分约\s*140–175\s*kcal\/人/)
          assert.match(await p.innerText('.intake-result'),/未计入.*椰浆鸡饭/)
        }
        await tableEnergy()
        await tap('我的摄入')
        await p.locator('#dn-portion0').waitFor({state:'visible'})
        await p.fill('#dn-portion0','0.5')
        await tap('更新个人估算')
        assert.equal(await energy(),'140–175kcal')
        await tap('整桌')
        await tableEnergy()
        await snap('calorie-coverage')
      }
      await p.reload()
      assert.equal(await p.evaluate(()=>s.extraStores.length),1)
      assert.equal(await p.evaluate(()=>s.extraDishes.find(d=>d.price===10).verified),true)
      await p.close()
    }
    const p=await browser.newPage({locale:'zh-CN',hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'})
    p.setDefaultTimeout(4500)
    p.on('pageerror',e=>errors.push(e.message))
    await media.bridge(p)
    await p.goto(pathToFileURL(path.join(app,'V2/index.html')).href)
    const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
    await tap('拍菜单')
    await uploadMenus(p,[[['Tofu','¥800'],['Soda','4.00 / 5.00'],['Tea','']]])
    await p.evaluate(()=>window.visionQueue=[[
      {text:'Tofu ¥800',confidence:.99},{text:'Soda 4.00 / 5.00',confidence:.98},
      {text:'Tea',confidence:.99},
    ]])
    await tap('识别菜单')
    await p.waitForFunction(()=>current().id==='X04')
    assert.equal(await p.locator('.verified-row').count(),3)
    assert.equal(await p.inputValue('#scan-1-en'),'Soda')
    assert.match(await p.locator('.read-check').nth(1).innerText(),/4\.00 \/ 5\.00/)
    assert.match(await p.innerText('main'),/菜单的币种[\s\S]*多个价格/)
    assert.deepEqual(await p.locator('input[id$="-price"]').evaluateAll(all=>all.map(e=>e.value)),['','',''])
    await p.locator('#scan-0-verified').check()
    await p.selectOption('.review-currency select','JPY')
    assert(!await p.locator('#scan-0-verified').isChecked())
    await p.fill('#scan-0-price','800')
    for(let j=0;j<3;j++) await p.locator('#scan-'+j+'-verified').check()
    await tap('使用已核对菜单')
    await p.locator('.scan-summary').waitFor()
    assert.deepEqual(await p.evaluate(()=>[s.extraStores[0].currency,...s.extraDishes.map(d=>d.price)]),['JPY',800,null,null])
    assert.equal(await p.locator('.blank-art').count(),3)
    assert.equal(await p.locator('.blank-art svg.scan-food').count(),0)
    if(out) await p.screenshot({path:path.join(out,'yen.png')})
    await p.close()
    assert.deepEqual(errors,[])
    console.log('PASS Vision confidence, manual review, corrections, late pages, previous table, reload, foreign currencies and unknown dishes')
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
