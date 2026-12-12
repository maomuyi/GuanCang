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
      assert(await run(()=>document.documentElement.scrollWidth<=innerWidth),label)
      if(out)await p.screenshot({path:out+'/'+label+'.png'})
      if(record)await p.waitForTimeout(1450)
      console.log(label)
    }
    const txt=name=>p.getByText(name,{exact:true}).first().tap()
    await p.goto(pathToFileURL(process.argv[2]+'/V2/index.html').href)
    await tap('我的')
    await txt('我的饮食档案')

    const taste=p.getByLabel('口味、菜系和食材')
    await taste.fill('爱吃酸辣，喜欢清蒸鱼')
    await shot('01-profile')
    await tap('返回')
    await txt('我的饮食档案')
    assert.match(await taste.inputValue(),/清蒸/)
    if(!record){
      await run(()=>{window.setOriginal=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error('full')}})
      await tap('保存档案')
      assert.equal(await run(()=>current().id),'M03')
      assert.doesNotMatch(await run(()=>s.profile.taste || ''),/清蒸/)
      assert.doesNotMatch(await p.innerText('#notice'),/已保存/)
      await run(()=>Storage.prototype.setItem=window.setOriginal)
      await tap('重试保存')
    }else await tap('保存档案')
    assert.match(await run(()=>s.profile.taste),/清蒸/)
    await p.locator('.recent-meal').tap()
    await shot('02-visit')
    await tap('编辑')
    if(!record){
      const qty=p.getByLabel('实际份数').first()
      await qty.fill('0')
      await tap('保存修改')
      assert(await qty.evaluate(el=>document.activeElement===el))
      await qty.fill('1')
    }
    await shot('03-edit')
    await p.locator('.meal-paid input').fill('36')
    if(record)await p.waitForTimeout(850)
    await tap('保存修改')
    assert.deepEqual(await run(()=>historyV2.map(e=>e.id)),['M01','S03'])
    assert.match(await p.innerText('.visit-paid'),/36[.]00/)
    assert.equal(await run(()=>s.meals.length),6)
    await shot('04-saved')
    await tap('分享这一顿')
    await shot('05-share')
    await p.getByLabel('实付',{exact:true}).check()
    await shot('06-paid')
    if(!record){
      await run(()=>window.webkit={messageHandlers:{enjoyMedia:{postMessage:async m=>{window.payload=m;return false}}}})
      await tap('分享')
      assert.equal(await run(()=>current().id),'P01')
      assert.match(await run(()=>payload.text),/36[.]00/)
      assert.doesNotMatch(await run(()=>payload.text),/小林|参巴酱|清蒸/)
      assert.equal(await run(()=>payload.photo),'')
      await p.getByLabel('实付',{exact:true}).uncheck()
      await tap('分享')
      assert.doesNotMatch(await run(()=>payload.text),/36[.]00/)
    }
    await tap('返回')
    await tap('返回')
    assert.equal(await run(()=>current().id),'M01')
    await tap('食旅星图')
    await txt('想吃')
    await p.getByRole('button',{name:/新加坡周末觅食/}).first().tap()
    await shot('07-list')
    if(record){
      await tap('回首页')
      await tap('发现')
      await tap('写短评')
      await p.locator('.visit-review').first().tap()
      await p.locator('.review-choice').last().tap()
      await p.getByLabel('短评内容').pressSequentially('鸡肉烤得很香，趁热蘸花生酱。',{delay:100})
      await tap('添加照片')
      await p.locator('.rehearsal-photos button').filter({has:p.locator('img[src*="satay"]')}).first().tap()
      await tap('想再点')
      await shot('08-review')
      await tap('发布到发现')
      await shot('09-discover')
      await tap('分享短评')
      await p.getByLabel('短评首图').check()
      await shot('10-preview')
    }
    if (!record) {
      const more=p.locator('.saved-entry').first().getByRole('button',{name:/更多操作/})
      await more.tap()
      p.once('dialog',dialog=>dialog.accept('周六晚饭'))
      await txt('备注')
      const first=p.locator('.saved-entry').first()
      assert.match(await first.innerText(),/周六晚饭/)
      assert.match(await first.innerText(),/Merchan/)
      await more.tap()
      await txt('从清单移除')
      await tap('撤销')
      assert.match(await first.innerText(),/周六晚饭/)
      const list=await run(()=>current().p.list)
      await p.setViewportSize({width:320,height:568})
      await p.emulateMedia({reducedMotion:'reduce'})
      for (const lang of ['zh','en']) {
        await p.evaluate(lang=>{s.lang=lang;document.documentElement.style.fontSize='19px'},lang)
        for(const [id,params] of [
          ['L02',{list}],['M03',{}],['M03',{person:'new'}],['S03',{meal:await run(()=>s.meals[0].id)}],
          ['S02',{meal:await run(()=>s.meals[0].id)}],
          ['P01',{kind:'meal',id:await run(()=>s.meals[0].id)}],
          ['F02',await run(()=>community.mealParams(s.meals[0]))]
        ]) {
          await p.evaluate(([id,params])=>root(id,params),[id,params])
          await p.waitForTimeout(100)
          const sizes=await run(()=>[innerWidth,document.documentElement.scrollWidth,
            [...document.querySelectorAll('#app button,#app label.jtick,#app summary')].filter(el=>el.offsetHeight&&(el.offsetHeight<44||el.offsetWidth<44)).map(el=>[el.className,el.offsetWidth,el.offsetHeight])])
          if(id==='S02'){
            const overlap=await run(()=>[...document.querySelectorAll('.meal-portion')].some(row=>{
              const photo=row.previousElementSibling.querySelector('img')?.getBoundingClientRect()
              const label=row.querySelector('label').getBoundingClientRect()
              return photo && photo.bottom>label.top && photo.right>label.left
            }))
            assert.equal(overlap,false,lang+' portions overlap dish photo')
          }
          assert.equal(sizes[0],sizes[1],lang+id)
          assert.deepEqual(sizes[2],[],lang+id+' touch targets')

        }
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
