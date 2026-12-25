'use strict'
// Local-only cross-client acceptance for the deployed Worker format.
// Run from the Site checkout with Node >=22. No outbound requests or disk DB.
const assert = require('node:assert/strict')
const {DatabaseSync} = require('node:sqlite')
const {readFileSync,readdirSync} = require('node:fs')
const {resolve} = require('node:path')
const {pathToFileURL} = require('node:url')
const {createHash} = require('node:crypto')
const {setImmediate:yieldToQueue}=require('node:timers/promises')
const origin = 'https://enjoy-food-atlas.maomuyi.chatgpt.site'
const synthetic = 'ENJOY-FIXTURE-0000000000000000000000000'
const originalDate = Date
let at = +new Date('2027-01-31T23:00:00Z')
const setTime = iso => { at = originalDate.parse(iso); assert(Number.isFinite(at)) }
globalThis.Date = class ControlledDate extends originalDate {
  constructor(...args){super(...(args.length ? args : [at]))}
  static now(){return at}
}
let external=0
globalThis.fetch = async () => {external++;throw Error('Network disabled in isolated test')}
const db = new DatabaseSync(':memory:')
db.exec('PRAGMA foreign_keys=ON')
const migrations = readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort()
assert(migrations.length,'waiting for generated migration')
for (const name of migrations) db.exec(readFileSync('drizzle/'+name,'utf8'))
const readRows = ()=>db.prepare('SELECT month, loads, carried, web, mac, ios FROM map_months ORDER BY month').all().map(r=>({...r}))
const D1 = {
  prepare(text) {
    const stmt=db.prepare(text)
    return {
      bind(...args) {
        return {
          async first(field) {
            // Delay every statement to allow interleaving if quota reads
            // and writes are implemented as separate statements.
            await yieldToQueue()
            const row=stmt.get(...args)
            return field ? row?.[field]??null : row??null
          }
        }
      }
    }
  }
}
const clients = ['web','mac','ios']
const env={DB:D1, ENJOY_MAPS_WEB_KEY:synthetic}
const makeRequest=(client,opts={})=>{
  const web=client==='web'
  const headers=web?
     {'Sec-Fetch-Dest':'iframe','Referer':origin+'/','Sec-Fetch-Site':'same-origin'} :
     {'X-Enjoy-Client':client,'Content-Length':'0'}
  for (const [k,v] of Object.entries(opts.headers??{})){
    if(v===null)delete headers[k]
    else headers[k]=v
  }
  return new Request((opts.origin||origin)+(web?'/atlas-render':'/atlas-admission')+(opts.search||''),{
    method:opts.method|| (web?'GET':'POST'), headers, ...(opts.body!==undefined?{body:opts.body}:{})
  })
}
function checkFallback(response,text) {
  // Execute only the generated, keyless failure document in a DOM stub.
  assert.equal(response.status,200,'fallback iframe must complete loading')
  assert.match(response.headers.get('Cache-Control')||'',/no-store/)
  const match=text.match(/<script nonce="([^"]+)">([\s\S]*?)<\/script>/)
  assert(match,'no fallback bootstrap')
  assert(response.headers.get('content-security-policy').includes("'nonce-"+match[1]+"'"))
  let onMessage,loads=0
  const events=[],parent={}
  const root={
    parent,
    window:{
      addEventListener(name,fn){if(name==='message')onMessage=fn},
      removeEventListener(){}
    },
    document:{
      currentScript:{nonce:match[1],remove(){}},createElement(){return {}},
      head:{append(){loads++}}
    }
  }
  require('node:vm').runInNewContext(match[2],root,{timeout:1000})
  const port={postMessage(e){events.push(e)}}
  onMessage({origin,source:parent,data:'earth-init',ports:[port]})
  port.onmessage({data:{action:'init'}})
  assert.equal(loads,0,'rejected request tried to launch Maps SDK')
  assert.equal(events.length,1)
  assert.equal(events[0].event,'failed')
  return events[0].quota
}
let worker
async function call(client,opts={},bindings=env) {
  const response=await worker.fetch(makeRequest(client,opts), bindings)
  const body=await response.text()
  const status=response.status
  assert(!JSON.stringify([...response.headers]).includes(synthetic),'key in headers')
  const key=body.includes(synthetic)
  if (client!=='web') assert(!key,'web credential in non-web response')
  const ok=client==='web' ? key && status===200 : status===204
  if(!ok) assert(!key,'key in rejected response')
  if(ok) assert.match(response.headers.get('Cache-Control')||'',/no-store/,'admission must not be cached')
  const quota = client==='web' && !key && status===200 ? checkFallback(response,body) : undefined
  return {client,ok,status,key,quota}
}
async function admit(client){
  const actual=await call(client)
  assert.equal(actual.ok,true,JSON.stringify(actual))
}
function row(month) {
  const r=readRows().find(x=>x.month===month)
  assert(r,'missing row '+month+' '+JSON.stringify(readRows()))
  assert.equal(r.loads,r.carried+r.web+r.mac+r.ios,'inconsistent monthly sum')
  return r
}
async function check() {
  const target=resolve('dist/server/index.js')
  console.log('Worker digest',createHash('sha256').update(readFileSync(target)).digest('hex').slice(0,16),'migration',migrations.join(','))
  worker=(await import(pathToFileURL(target).href)).default
  assert.equal(typeof worker.fetch,'function')
  const bad=[
    ['web',{headers:{'Sec-Purpose':'prefetch'}}],['web',{headers:{Purpose:'prerender'}}],
    ['mac',{headers:{'Transfer-Encoding':'chunked'}}],['ios',{headers:{'Sec-Fetch-Site':'same-origin'}}],
    ['web',{headers:{Referer:null}}],['web',{headers:{Referer:'https://unrelated.invalid/'}}],
    ['web',{headers:{'Sec-Fetch-Dest':'document'}}],['web',{method:'POST'}],
    ['web',{origin:'https://another.invalid'}],['web',{search:'?invalid=1'}],
    ['ios',{method:'GET'}],['mac',{headers:{'X-Enjoy-Client':null}}],
    ['ios',{headers:{'X-Enjoy-Client':'not-a-client'}}],
    ['ios',{origin:'https://another.invalid'}],['mac',{search:'?invalid=1'}],
    ['ios',{body:'1',headers:{'Content-Length':'1'}}],
    ['mac',{headers:{Origin:'https://another.invalid'}}]
  ]
  for(const [client,o] of bad) {
    const result=await call(client,o)
    assert(!result.ok,'invalid request accepted '+JSON.stringify([client,o,result]))
    assert.deepEqual(readRows(),[],'invalid request counted')
  }
  for(const b of [
    {}, {DB:{prepare(){throw Error('mock outage')}}},
    {DB:{prepare(){return {bind(){return {async first(){throw Error('mock failure')}}}}}}}
  ]){
    for (const client of clients) {
      const result=await call(client,{}, {...b,ENJOY_MAPS_WEB_KEY:synthetic})
      assert(!result.ok,'request accepted during storage failure')
      if(client==='web')assert.equal(result.quota,false)
      else assert.equal(result.status,503)
    }
  }
  const missingKey=await call('web',{}, {DB:D1})
  assert.equal(missingKey.ok,false)
  assert.deepEqual(readRows(),[],'missing key or service error spent quota')
  console.log('PASS validation and fail-closed cases',bad.length+10)
  setTime('2027-01-01T09:30:00Z')
  for(let j=0;j<78;j++) await admit(clients[j%3])
  assert.deepEqual(row('2027-01'),{month:'2027-01',loads:78,carried:0,web:26,ios:26,mac:26})
  setTime('2027-01-02T10:00:00Z')
  await admit('web')
  assert.equal(row('2027-01').loads,79)
  console.log('PASS no 40/day gate, no daily reset')
  setTime('2027-02-01T07:59:59.900Z')
  const n=4988
  for(let j=79;j<n;j+=51){
    await Promise.all(Array.from({length:Math.min(51,n-j)},(_,i)=>admit(clients[(j+i)%3])))
  }
  const before=row('2027-01')
  assert.equal(before.loads,n)
  const race=await Promise.all(Array.from({length:120},(_,i)=>call(clients[i%3])))
  const accepted=race.filter(r=>r.ok)
  const denied=race.filter(r=>!r.ok)
  assert.equal(accepted.length,5000-n,'overbooked or lost admission')
  for(const r of denied){
    if(r.client!=='web')assert.equal(r.status,429)
    else assert.equal(r.quota,true)
    assert(!r.key)
  }
  const complete=row('2027-01')
  assert.equal(complete.loads,5000)
  for(const c of clients){
    assert.equal(complete[c]-before[c],accepted.filter(r=>r.client===c).length)
    const r=await call(c)
    assert(!r.ok && !r.key)
    if(c!=='web')assert.equal(r.status,429)
  }
  assert.deepEqual(row('2027-01'),complete)
  console.log('PASS exactly 5000, contenders',race.length,'allowed',accepted.length,'rejected',denied.length)
  setTime('2027-02-01T08:00:00.000Z')
  await Promise.all(clients.map(admit))
  assert.equal(row('2027-02').loads,3)
  setTime('2027-07-01T06:59:59.999Z')
  await admit('web')
  assert.equal(row('2027-06').loads,1)
  setTime('2027-07-01T07:00:00Z')
  await admit('ios')
  assert.equal(row('2027-07').loads,1)
  setTime('2028-01-01T07:59:59Z')
  await admit('mac')
  assert.equal(row('2027-12').loads,1)
  setTime('2028-01-01T08:00:00Z')
  await admit('web')
  assert.equal(row('2028-01').loads,1)
  assert.equal(row('2027-01').loads,5000)
  console.log('PASS America/Los_Angeles calendar rollover including winter, summer and year boundary')
  setTime('2026-12-25T07:00:00Z')
  await Promise.all(clients.map(admit))
  const first=row('2026-12')
  assert(first.carried===Number(process.argv[2]??9),'historical usage mismatch')
  assert.equal(first.loads,first.carried+3)
  console.log('PASS historical usage included once',first.carried)
  db.prepare("UPDATE map_months SET loads=4999,web=4999-carried-ios-mac WHERE month='2026-12'").run()
  const end=await Promise.all(Array.from({length:12},(_,i)=>call(clients[i%3])))
  assert.equal(end.filter(x=>x.ok).length,1)
  assert.equal(row('2026-12').loads,5000)
  assert.equal(row('2026-12').carried,first.carried)
  console.log('PASS last shared slot with carryover, 200 fallback posted failure without Maps SDK')
  assert.equal(external,0)
  assert.equal(readRows().length,7)
}
check().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>{db.close();globalThis.Date=originalDate})
