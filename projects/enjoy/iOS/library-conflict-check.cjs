// Two tabs share one actual WebKit storage area. No service or user account.
const {webkit}=require('playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 try{
  const ctx=await browser.newContext({locale:'zh-CN',hasTouch:true,offline:true,viewport:{width:390,height:844}})
  const url=pathToFileURL(join(process.argv[2],'V2/index.html')).href
  const errors=[]
  async function open(){
    const page=await ctx.newPage()
    page.setDefaultTimeout(6000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url)
    return page
  }
  const a=await open(),b=await open()
  const tap=(p,name)=>p.getByRole('button',{name,exact:true}).first().tap()
  const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem(key)))
  await tap(b,'食旅星图')
  await tap(b,'记一顿')
  await b.locator('.meal-extras summary').first().tap()
  const message=b.locator('.meal-extras textarea').first()
  assert.equal(await b.locator('#storage-warning').isVisible(),false)
  await tap(a,'收藏 Les Amis')
  assert.equal((await saved(a)).favStores.length,1)
  await message.fill('本页仍在编辑的文字')
  await b.locator('.sticky .primary').first().tap()
  const warning=b.locator('#storage-warning')
  await warning.waitFor()
  assert.match(await warning.innerText(),/另一页已更新/)
  assert.equal(await message.inputValue(),'本页仍在编辑的文字')
  assert.equal((await saved(a)).meals.length,0)
  assert.equal((await saved(a)).favStores.length,1)
  if(process.argv[3])await b.screenshot({path:join(process.argv[3],'v2-conflict.png')})
  b.once('dialog',d=>d.dismiss())
  await tap(b,'查看最新版本')
  assert.equal(await message.inputValue(),'本页仍在编辑的文字')
  b.once('dialog',d=>d.accept())
  await Promise.all([b.waitForEvent('load'),tap(b,'查看最新版本')])
  assert.equal(await b.evaluate(()=>s.favStores.length),1)
  assert.equal(await warning.isVisible(),false)
  await ctx.close()
  for(const value of [{formDrafts:[{}]},{captureDrafts:[{id:'c1',shots:[null]}]},
     {community:{drafts:{foo:{text:null}}}},{extraStores:[{id:'x',scan:{shots:1}}]}]){
    const page=await browser.newPage({locale:'zh-CN',hasTouch:true,offline:true})
    page.on('pageerror',e=>errors.push(e.message))
    const raw=JSON.stringify({...value,favStores:['sg-lesamis-228208']})
    await page.addInitScript(s=>localStorage.setItem('enjoy.review.v2',s),raw)
    await page.goto(url)
    assert.equal(await page.evaluate(()=>storageBlocked),true)
    await tap(page,'拍菜单')
    await tap(page,'回首页')
    await tap(page,'发现')
    assert.equal(await page.evaluate(()=>localStorage.getItem(key)),raw)
    assert.equal(await page.locator('#storage-warning').isVisible(),true)
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log('PASS actual shared storage, stale tab edit and reload, damaged draft and menu recovery')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
