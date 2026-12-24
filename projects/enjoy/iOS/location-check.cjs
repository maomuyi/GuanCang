// Exercise native location priority, foreground changes and storage boundaries.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},locale:'zh-CN'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(()=>{
      window.enjoyRehearsal=true
      window.enjoyCurrency='CNY'
      window.calls=[]
      window.fix={lat:1.30443,lng:103.83181}
      window.webkit={messageHandlers:{enjoyMedia:{postMessage:async m=>{
        calls.push(m)
        if(m.action==='discoveryLocation'){
          if(!fix)throw new Error('denied')
          return fix
        }
        if(m.action==='discoveryCity')return '上海市'
        if(m.action==='locationSettings')return true
        throw new Error('Unexpected request')
      }}}}
    })
    const run=f=>p.evaluate(f)
    const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const resume=async()=>{
      await run(()=>document.dispatchEvent(new Event('visibilitychange')))
      await p.waitForFunction(()=>!locating)
    }
    await p.goto(pathToFileURL(process.argv[2]+'/V2/index.html').href)
    await require('./sample-catalog.cjs')(p, 'H03')
    await run(()=>locateCity(false,true))
    await p.waitForFunction(()=>!locating)
    assert.deepEqual(await run(()=>calls),[{action:'discoveryLocation',prompt:false}])
    assert.deepEqual(await run(()=>[s.currency,locatedCity,store('bay').distance]),['CNY','sg',3.8])
    await run(()=>{s.bounds={lat:1.30443,lng:103.83181};save();s.bounds=null})
    assert.doesNotMatch(await run(()=>localStorage.getItem(key)),/1\.30443|103\.83181|"bounds"|"viewport"/)
    await run(()=>window.fix=null)
    await resume()
    assert.deepEqual(await run(()=>[calls.at(-1).prompt,locatedCity,locationIssue]),[false,'','denied'])
    await tap('筛选')
    await tap('去设置开启定位')
    await run(()=>window.fix={lat:31.2304,lng:121.4737})
    await resume()
    assert.deepEqual(await run(()=>calls.at(-1)),{action:'discoveryCity',lat:31.23,lng:121.47})
    await tap('返回')
    assert.match(await p.innerText('main'),/上海市暂无收录/)
    assert.doesNotMatch(await run(()=>localStorage.getItem(key)),/上海市|121\.47/)
    await tap('筛选')
    await tap('东京')
    await run(()=>{s.currency='JPY';save()})
    await p.reload()
    await require('./sample-catalog.cjs')(p, 'H03')
    assert.deepEqual(await run(()=>[calls.length,s.city,s.currency]),[0,'tokyo','JPY'])
    await tap('筛选')
    await tap('使用当前位置')
    await p.waitForFunction(()=>locatedCity==='sg')
    await run(()=>{const a=newTable('bay');a.items=[menuItem(dish('bay-nasi'))];go('T01',{table:a.id})})
    await tap('我已点好')
    const start=await run(()=>table().startedLocal)
    assert.match(start,/T\d\d:\d\d$/)
    await tap('结束并记一顿')
    assert.deepEqual(await run(()=>[current().id,table().status]),['S02','dining'])
    assert.equal(await run(()=>current().p.draft.time),start.slice(11))
    assert.deepEqual(errors,[])
    console.log('PASS native priority, denial, settings, manual overrides, coarse city, storage, actual meal start')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
