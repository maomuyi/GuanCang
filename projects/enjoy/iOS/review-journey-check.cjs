// Use the packaged app with a fresh, isolated rehearsal library.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const record=!!process.env.ENJOY_RECORD, out=process.argv[3]
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const size={width:390,height:844}
    const p=await browser.newPage({hasTouch:true,locale:'zh-CN',viewport:size,
      ...(record?{recordVideo:{dir:out,size}}:{})})
    p.setDefaultTimeout(4000)
    const errors=[]
    p.on('pageerror',e=>{console.error(e.message); errors.push(e.message)})
    await p.addInitScript(()=>window.enjoyRehearsal=true)
    const run=fn=>p.evaluate(fn)
    const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const shot=async label=>{
      await p.waitForTimeout(350)
      if(out)await p.screenshot({path:out+'/'+label+'.png'})
      if(record)await p.waitForTimeout(1450)
      console.log(label)
    }
    const text=p.getByLabel('短评内容')
    const write=async value=>record?text.pressSequentially(value,{delay:95}):text.fill(value)
    await p.goto(pathToFileURL(process.argv[2]+'/V2/index.html').href)
    await tap('发现')
    await shot('01-feed')
    await tap('写短评')
    await shot('02-history')
    assert.equal(await p.locator('.visit-review').count(),6)
    await p.locator('.visit-review').first().tap()
    await shot('03-compose')
    assert.equal(await text.inputValue(),'')
    if(!record){
      assert.equal(await p.locator('.review-photos img').count(),0)
      await tap('使用这顿的照片')
      assert.equal(await p.locator('.review-photos img').count(),1)
      await write('第一道草稿')
    }
    await p.locator('.review-choice').last().tap()
    assert.equal(await text.inputValue(),'')
    assert.equal(await p.locator('.review-photos img').count(),0)
    await write('沙爹炭香很足，趁热蘸花生酱最好吃。')
    await tap('添加照片')
    await p.locator('.rehearsal-photos button').filter({has:p.locator('img[src*="satay"]')}).first().tap()
    await tap('想再点')
    await shot('04-write')
    if(!record){
      await p.locator('.review-choice').first().tap()
      assert.equal(await text.inputValue(),'第一道草稿')
      await p.locator('.review-choice').last().tap()
      assert.match(await text.inputValue(),/沙爹/)
      assert.equal(await p.locator('.review-photos img').count(),1)
    }
    await tap('发布到发现')
    await shot('05-post')
    assert.equal(await run(()=>s.community.posts[0].dish),'bay-satay')
    assert.equal(await run(()=>s.meals.length),6)
    await tap('分享短评')
    await shot('06-share')
    await p.getByLabel('短评首图').check()
    await shot('07-photo')
    assert.doesNotMatch(await p.innerText('.jpreview'),/小林|参巴酱|实付/)
    if(!record){
      await run(()=>window.webkit={messageHandlers:{enjoyMedia:{postMessage:async m=>{window.payload=m;return false}}}})
      await tap('分享')
      assert.match(await run(()=>payload.photo),/satay/)
      assert.doesNotMatch(await run(()=>payload.text),/小林|参巴酱|实付/)
    }
    await tap('返回')
    await tap('也吃过')
    await shot('08-log')
    await tap('保存并写短评')
    assert.equal(await run(()=>s.meals.length),7)
    assert.equal(await run(()=>current().p.dish),'bay-laksa')
    assert.equal(await text.inputValue(),'')
    await write('豆卜吸满了汤汁，椰香浓，后劲有点辣。')
    await shot('09-direct')
    await tap('发布到发现')
    await shot('10-new')
    assert.equal(await run(()=>s.community.posts.length),2)
    if(!record){
      await p.reload()
      await tap('发现')
      await tap('写短评')
      assert.equal(await p.locator('.visit-review').count(),7)
      await p.locator('.visit-review').nth(1).tap()
      assert.equal(await text.inputValue(),'第一道草稿')
      await run(()=>{
        const same = {...s.meals[1],id:uid(),date:'2024-01-01'}
        s.meals.push(same)
        root('F02')
      })
      await p.locator('.visit-review').last().tap()
      assert.equal(await text.inputValue(),'')
      assert.equal(await p.locator('.review-photos img').count(),0)
      await p.setViewportSize({width:320,height:568})
      for(const lang of ['zh','en']){
        await p.evaluate(l=>{s.lang=l;render()},lang)
        for(const id of ['F01','F02','S03','P01']){
          await p.evaluate(id=>root(id,id==='S03'?{meal:s.meals[1].id}:id==='P01'?{kind:'meal',id:s.meals[1].id}:{}),id)
          assert(await run(()=>document.documentElement.scrollWidth<=innerWidth),id+lang)
        }
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
