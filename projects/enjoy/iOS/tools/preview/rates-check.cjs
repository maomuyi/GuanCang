// Run on a --live-rates export with a fresh --rates-snapshot. Uses the public endpoint.
const {webkit}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
  const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const p=await b.newPage({viewport:{width:1440,height:944},offline:true})
    const url=pathToFileURL(process.argv[2]).href+'#M04'
    const f=p.frameLocator('#webview'),rate=f.locator('.rate-settings')
    const requests=[],errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^http/.test(r.url()))requests.push(r.url())})
    await p.goto(url)
    assert.match(await rate.innerText(),/Frankfurter · 缓存/)
    const fresh=async action=>{
      const response=p.waitForResponse(r=>r.url().startsWith('https://api.frankfurter.dev/v2/rates?'))
      await action()
      const reply=await response
      assert.equal(reply.status(),200)
      const rows=await reply.json()
      assert.equal(rows.length,9)
      await rate.locator('button:enabled').waitFor()
      assert.doesNotMatch(await rate.innerText(),/缓存/)
      return rows
    }
    const rows=await fresh(()=>p.context().setOffline(false))
    assert((await rate.innerText()).includes('1 SGD ≈ '+Number(rows.find(r=>r.quote==='CNY').rate.toPrecision(6))+' CNY'))
    await fresh(()=>rate.locator('button').click())
    await f.locator('.jr select').last().selectOption('JPY')
    assert.match(await rate.innerText(),/JPY/)
    await p.context().setOffline(true)
    await p.reload()
    assert.match(await rate.innerText(),/Frankfurter · 缓存/)
    assert(requests.every(url=>url==='https://api.frankfurter.dev/v2/rates?base=SGD&quotes=CNY,USD,EUR,JPY,THB,MYR,HKD,GBP,KRW'))
    assert.deepEqual(errors,[])
    console.log('PASS snapshot, online recovery, refresh, currency switch and offline reload')
  }finally{await b.close()}
})()
