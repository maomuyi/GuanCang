// Two isolated WebKit profiles, one stubbed private database. No real account or device data.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const bundle=process.argv[2], out=process.argv[3]
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  let contents='{}',account='test-A',state='unlisted',writes=0
  const errors=[]
  try {
    const setup=async()=>{
      const p=await browser.newPage({locale:'zh-CN',hasTouch:true,viewport:{width:390,height:844}})
      p.on('pageerror',e=>errors.push(e.message))
      p.setDefaultTimeout(5000)
      await p.exposeFunction('exchange',async msg=>{
        switch(msg.action){
          case 'cloudRead':return {account,contents,state:'ready'}
          case 'cloudWrite':contents=msg.contents;writes++;return {state:'saved'}
          case 'checkUpdate':return {state,version:'0.2',storeID:'123'}
          case 'openStore':assert.equal(msg.id,'123');return true
          default:return null
        }
      })
      await p.addInitScript(()=>{window.webkit={messageHandlers:{enjoyMedia:{postMessage:m=>window.exchange(m)}}}})
      await p.goto(pathToFileURL(path.join(bundle,'V2/index.html')).href)
      const tap=label=>p.getByText(label,{exact:true}).first().tap()
      const goBack=()=>p.getByRole('button',{name:'返回',exact:true}).first().tap()
      const confirm=accept=>p.once('dialog',d=>accept?d.accept():d.dismiss())
      const sync=async (first=false)=>{
        if(first)confirm(true)
        await tap('立即同步')
        await p.waitForFunction(()=>!diningCloud.busy)
        return p.evaluate(()=>current().p.syncState)
      }
      const shot=async n=>{
        if(!out)return
        await p.waitForTimeout(350)
        await p.screenshot({path:path.join(out,n+'.png')})
      }
      await tap('我的')
      await tap('设置与隐私')
      await tap('iCloud 同步')
      return {p,tap,goBack,sync,shot,confirm}
    }
    const a=await setup(),b=await setup()
    await a.shot('cloud')
    await a.p.evaluate(()=>{
      s.favStores=['bay']
      s.meals=[{id:'meal1',date:'2026-12-01',store:'bay',items:[],note:'one'}]
      s.people=[{name:'private-name',id:'person1'}]
      s.formDrafts=[{id:'draft',value:{note:'private-draft'}}]
      save()
    })
    a.confirm(false)
    await a.tap('立即同步')
    assert.equal(writes,0)
    assert.equal(await a.sync(true),'done')
    assert.doesNotMatch(contents,/private-name|private-draft/)
    await b.p.evaluate(()=>{s.favStores=['song'];save()})
    assert.equal(await b.sync(true),'done')
    assert.deepEqual(await b.p.evaluate(()=>[s.favStores.sort(),s.meals[0].note]),[['bay','song'],'one'])
    await a.p.evaluate(()=>{s.meals[0].note='alpha';save()})
    await b.p.evaluate(()=>{s.meals[0].note='beta';save()})
    assert.equal(await a.sync(),'done')
    assert.equal(await b.sync(),'conflict')
    await b.tap('保留 iCloud 修改')
    await b.p.waitForFunction(()=>current().p.syncState==='done')
    assert.equal(await b.p.evaluate(()=>s.meals[0].note),'alpha')
    await b.p.evaluate(()=>{s.favStores=['song'];save()})
    assert.equal(await b.sync(),'done')
    assert.equal(await a.sync(),'done')
    assert.deepEqual(await a.p.evaluate(()=>s.favStores),['song'])
    account='test-B'
    assert.equal(await a.sync(),'account')
    await a.goBack()
    await a.tap('关于 ENJOY')
    for(const name of ['隐私政策','用户协议']){
      await a.tap(name)
      assert.match(await a.p.innerText('main'),/悟空造物/)
      await a.goBack()
    }
    await a.tap('版本与更新')
    for(const [key,text] of [['unlisted','尚无'],['current','已是最新'],['new','前往 App Store']]){
      state=key
      await a.tap('检查更新')
      await a.p.waitForFunction(k=>current().p.check===k,key)
      assert((await a.p.innerText('main')).includes(text))
    }
    await a.tap('前往 App Store')
    await a.goBack()
    await a.goBack()
    await a.tap('存储空间')
    await a.shot('storage')
    a.confirm(true)
    await a.tap('清空草稿')
    assert.deepEqual(await a.p.evaluate(()=>[s.formDrafts.length,s.meals.length]),[0,1])
    a.confirm(false)
    await a.tap('删除本机全部数据')
    assert.equal(await a.p.evaluate(()=>s.meals.length),1)
    const before=contents
    a.confirm(true)
    await Promise.all([a.p.waitForEvent('load'),a.tap('删除本机全部数据')])
    assert.deepEqual(await a.p.evaluate(()=>[s.meals.length,s.favStores.length,s.people.length]),[0,0,0])
    assert.equal(contents,before)
    for (const [route,screen] of Object.entries({scan:'X03',find:'H04',saved:'S01',log:'S02',suggest:'S01',search:'S01'})) {
      assert.equal(await b.p.evaluate(r=>{openMealLink(r,'南岸');return current().id},route),screen)
    }
    assert.match(await b.p.innerText('main'),/南岸小馆/)
    assert.deepEqual(errors,[])
    console.log('PASS cloud merge/conflict/deletion/account isolation, policies, update states, local deletion and shortcuts')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
