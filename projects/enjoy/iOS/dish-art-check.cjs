// Offline only. A throwaway cache and a stubbed bridge must never call a model.
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const {join} = require('node:path')
const {mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync} = require('node:fs')
const {tmpdir} = require('node:os')
const {pathToFileURL} = require('node:url')
const {webkit} = require('playwright')
const media = require('./media-fixture.cjs')
const art = require('./V2/dish-art.js')
const app = process.argv[2]
const image = readFileSync(join(app,'V2','images','rice.jpg'))
const dataURL = 'data:image/jpeg;base64,'+image.toString('base64')
const id = (en,category) => art.identity({en,category})
const uuid = 'Spice Garden Mock Ravioli'
const d1 = {en:uuid, name:'测试意饺', store:'scan-one', category:'主食',price:8}
const d2 = {en:'  spice-garden mock ravioli™ (6 pcs) ', name:'另一家店的译名', store:'scan-two',category:'面食',price:19}

async function serviceTest() {
  const {dishCache} = await import('./tools/dish-cache.mjs')
  const folder=mkdtempSync(join(tmpdir(),'enjoy-art-check-'))
  try {
    const cache=dishCache(folder)
    let calls=0
    const create=async()=>{calls++;return {bytes:image}}
    assert.equal(id(uuid),id(d2.en))
    assert.equal(id('Chilli Crab'),id('新加坡辣椒蟹'))
    assert.equal(id('Chilli Crab'),id('Singapore Chili Crab'))
    assert.notEqual(id('Chilli Crab'),id('Singapore Chilli Crab Pasta'))
    assert.equal(art.displayName({en:'Soft-Boiled Eggs'}),'半熟蛋')
    assert.equal(id('xiao long bao (6 pieces)'),id('鲜肉小笼包'))
    assert.equal(id('French Fries (Large)'),id('薯条'))
    assert.equal(id('Fried Heng Hwa Bee Hoon'),id('兴化炒米粉'))
    assert.equal(id('Tuna','寿司'),id('金枪鱼握寿司'))
    assert.notEqual(id('Tuna','寿司'),id('Tuna','Sandwiches'))
    assert.notEqual(id('Salmon','Sushi'),id('Salmon','刺身'))
    assert.notEqual(id('Black Pepper Crab'),id('Chilli Crab'))
    assert.notEqual(id('Pork Xiao Long Bao'),id('Steamed Chicken Xiao Long Bao'))
    assert.notEqual(id('Beef Rendang'),id('Rendang Chicken'))
    assert.notEqual(id('Dry Laksa'),id('Katong Laksa'))
    for (const [key,file] of art.files) {
      const local = readFileSync(join(app,'V2',file.src))
      assert.equal(local.readUInt16BE(0),0xffd8,key)
      assert.equal(local.readUInt16BE(local.length-2),0xffd9,key)
    }
    // Covers, a local Commons file and an existing app-level image bypass generation.
    for (const en of ['Xiao Long Bao','French Fries','Pork Ribs Soup']) {
      const result=await cache({name_original:en},null,create)
      assert.equal(result.cached,true)
      assert.deepEqual(result.bytes,readFileSync(join(app,'V2',art.lookup({en}).src)))
    }
    assert.equal(calls,0)
    const results=await Promise.all([cache(d1,null,create),cache(d2,null,create)])
    assert.deepEqual(results[0].bytes,results[1].bytes)
    assert.equal(calls,1)
    const restart=dishCache(folder)
    assert.equal((await restart({name_original:d2.en,name_translated:'改译',category:'other'},null,create)).cached,true)
    assert.equal(calls,1)
    assert.equal(readdirSync(folder).length,1)
    const legacy=join(folder,'prior.jpg')
    writeFileSync(legacy,image)
    const migrated=await restart({en:'Old recipe'},legacy,create)
    assert.equal(migrated.cached,true)
    assert.equal((await dishCache(folder)({en:'Old recipe'},null,create)).cached,true)
    assert.equal(calls,1)
    await assert.rejects(cache({en:'Broken'},null,async()=>({bytes:Buffer.from('xxx')})),/InvalidImage/)
    assert.deepEqual((await cache({en:'Broken'},null,create)).bytes,image)
    const bad=join(folder,createHash('sha256').update(id('damaged')).digest('hex')+'.jpg')
    writeFileSync(bad,'interrupted')
    await assert.rejects(cache({en:'damaged'},null,create),/InvalidCachedImage/)
    await assert.rejects(cache({en:'  '},null,create),/EmptyDish/)
    assert.equal(calls,2)
  } finally {
    rmSync(folder,{recursive:true,force:true})
  }
}

async function deviceTest() {
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const p=await browser.newPage({locale:'zh-CN',viewport:{width:390,height:844}})
    const calls=[],errors=[]
    p.setDefaultTimeout(5500)
    p.on('pageerror',e=>errors.push(e.message))
    await p.exposeFunction('stub',({action,request})=>{
      if (action!=='enjoyCloud') return {}
      assert.equal(request.action,'photo')
      assert.deepEqual(Object.keys(request.dish).sort(),['category','name_original','name_translated'])
      calls.push(request)
      return {src:dataURL}
    })
    await p.addInitScript(()=>{
      window.enjoyCloud=true
      window.webkit={messageHandlers:{enjoyMedia:{postMessage:m=>window.stub(m)}}}
    })
    await p.goto(pathToFileURL(join(app,'V2/index.html')).href)
    const initial=await p.evaluate(async ([one,two])=>{
      let approvals=0
      const approve=()=>{approvals++;return true}
      for (const row of [one,two]) {
        s.extraStores.push({id:row.store,name:row.store,en:row.store,private:true,currency:'SGD',area:'Singapore'})
        s.extraDishes.push({...row,id:row.store+'-1',img:'',kind:''})
      }
      save()
      const preset=await agentTools.vision.image({...one,en:'Kaya Butter Toast'},approve)
      const privateRow={...one,img:'private-only.jpg',imageKind:'authorized',authorized:false}
      const hidden=menuPhoto(privateRow)
      const aborted=await agentTools.vision.image({...one,en:'Decline me'},()=>false)
      const [a,b]=await Promise.all([agentTools.vision.image(one,approve),agentTools.vision.image(two,approve)])
      const second=menuPhoto(two)
      const item=menuItem(dish(two.store+'-1'))
      const table=newTable(two.store)
      table.items.push(item)
      save()
      return {approvals,preset:preset.src,hidden,aborted:!!aborted,temporary:!!a.temporary,
        match:a.src===b.src && a.src===second?.src && a.src===itemImage(item),
        privateCopy:JSON.stringify(item).includes('base64') || localStorage.getItem(key).includes('base64'),
        price:item.price,key:item.illustration}
    },[d1,d2])
    assert.equal(initial.temporary,false,'persistent IndexedDB unavailable')
    assert.deepEqual(initial,{approvals:1,preset:'images/kaya-toast.jpg',hidden:null,aborted:false,temporary:false,
      match:true,privateCopy:false,price:19,key:id(uuid)})
    assert.equal(calls.length,1)
    await p.reload()
    // Reopening a saved basket needs only its dish key.
    await p.evaluate(()=>go('T01',{table:s.active}))
    await p.waitForFunction(()=>document.querySelector('.d-photo')?.naturalWidth>0)
    const restored=await p.evaluate(async ()=>{
      const b=dish('scan-two-1')
      const row=await agentTools.vision.image(b,()=>{throw Error('Asked twice')})
      const ok=menuPhoto(dish('scan-one-1'))?.src===row.src && itemImage(table().items[0])===row.src
      await artLibrary.clear()
      return {ok,cleared:!menuPhoto(b)}
    })
    assert.deepEqual(restored,{ok:true,cleared:true})
    await p.reload()
    assert.equal(await p.evaluate(async()=>{
      let n=0
      await artLibrary.obtain(dish('scan-one-1'),()=>{n++;return null})
      return n
    }),1)
    assert.equal(calls.length,1)
    assert.deepEqual(errors,[])
    await p.close()

    // Exercise the real upload and review screens with a local Vision transcript.
    // The same artwork must not overwrite a second venue's scanned prices.
    const q=await browser.newPage({locale:'zh-CN',viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'})
    q.setDefaultTimeout(6000)
    q.on('pageerror',e=>errors.push(e.message))
    await media.bridge(q)
    await q.addInitScript(()=>{
      window.enjoyCloud=true
      window.cloudRequests=0
      const bridge=window.webkit.messageHandlers.enjoyMedia
      const nativeRead=bridge.postMessage
      bridge.postMessage=message=>{
        if(message.action==='enjoyCloud') {
          window.cloudRequests++
          throw Error('Unexpected paid action')
        }
        return nativeRead(message)
      }
    })
    await q.goto(pathToFileURL(join(app,'V2/index.html')).href)
    const tap=label=>q.getByRole('button',{name:label,exact:true}).first().tap()
    const scans=[]
    for(const transcript of ['Chilli Crab $42.00\nSoft Boiled Eggs $3.50',
        'Singapore Chili Crab $59.00\nSoft-Boiled Eggs $3.00']){
      await tap('拍菜单')
      await media.upload(q)
      await q.evaluate(raw=>window.visionText=raw,transcript)
      await q.locator('.read-menu').first().tap()
      await q.locator('.scan-summary').waitFor()
      scans.push(await q.evaluate(()=>s.extraDishes.filter(d=>d.store===current().p.store)
        .map(d=>[d.store,d.price,menuPhoto(d)?.src,d.name])))
      await q.locator('.m-sheet-image').first().tap()
      await q.locator('.m-hero img').first().evaluate(img=>img.decode())
      assert.equal(await q.getByRole('button',{name:'生成 AI 菜图'}).count(),0)
      await tap('回首页')
    }
    assert.notEqual(scans[0][0][0],scans[1][0][0])
    assert.deepEqual(scans.map(menu=>menu.map(d=>d[1])),[[42,3.5],[59,3]])
    const eggs=art.lookup({en:'Soft Boiled Eggs'})
    assert.equal(eggs.kind,'ai')
    for(const rows of scans){
      assert.deepEqual(rows.map(d=>d[2]),['images/chilli-crab.jpg',eggs.src])
      assert.equal(rows[1][3],'半熟蛋')
    }
    assert.equal(await q.evaluate(()=>window.cloudRequests),0)
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
;(async()=>{
  await serviceTest()
  await deviceTest()
  console.log('Dish art verified with one simulated generation across two venues, reload, migration, distinct recipes and private photos.')
})().catch(e=>{console.error(e);process.exitCode=1})
