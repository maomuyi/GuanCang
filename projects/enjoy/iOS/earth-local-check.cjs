// node earth-local-check.cjs [path/to/ENJOY.app]
'use strict'
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {runInNewContext}=require('node:vm')
const {gzipSync}=require('node:zlib')
const source=readFileSync(resolve(process.argv[2]||__dirname,'V2/earth-local.js'),'utf8')
const map=runInNewContext(source+'\nearthLocal')
const bytes=gzipSync(source,{level:9}).length
assert(bytes<300*1024)
assert.equal(map.credits.length,2)
for(const {source,url,license,link} of map.credits){
  assert(source&&license&&url.startsWith('https://')&&link.startsWith('https://'))
}

// Removing shared sides from the child polygons must recover the parent
// exactly. Also checks islands and inner holes independently of hit testing.
function outline(shapes){
  const edges=new Set()
  for(const shape of shapes)for(const ring of shape.rings){
    assert(ring.length>=4)
    assert.deepEqual(ring[0],ring.at(-1))
    for(let i=1;i<ring.length;i++){
      const a=String(ring[i-1]),b=String(ring[i])
      assert.notEqual(a,b)
      const key=a<b?a+'|'+b:b+'|'+a
      if(!edges.delete(key))edges.add(key)
    }
  }
  return edges
}
const seen=new Set()
for(const [code,large,small] of [['SG',5,55],['CN',34,372]]){
  const regions=map.regions(code),areas=map.areas(code)
  assert.equal(regions.length,large)
  assert.equal(areas.length,small)
  for(const shape of [...regions,...areas]){
    const {id,rings,lng,lat,zh,en,bbox}=shape
    assert(!seen.has(id)&&zh&&en&&rings.length)
    seen.add(id)
    assert(id.startsWith(code+'-'))
    const points=rings.flat(),xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    assert(xs.every(v=>Math.abs(v)<=180)&&ys.every(v=>Math.abs(v)<=90))
    assert.deepEqual([...bbox],[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)])
    const hit=map.find(code,lng,lat)
    if(shape.region)assert.equal(hit,shape)
    else {
      assert.equal(hit.region,shape.id)
      const children=areas.filter(a=>a.region===shape.id)
      assert(children.length)
      assert.deepEqual(outline([shape]),outline(children),shape.zh)
    }
  }
}
for(const [code,x,y,id] of [
  ['CN',114.061,22.548,'CN-440300'],['CN',113.262,23.125,'CN-440100'],
  ['CN',121.47,31.23,'CN-310000'],['CN',116.4,39.9,'CN-110000'],
  ['SG',103.8514,1.29,'SG-DT'],['SG',103.844744,1.288907,'SG-SR'],
  ['SG',103.83,1.305,'SG-OR'],['SG',103.99,1.36,'SG-CH']
])assert.equal(map.find(code,x,y)?.id,id)
assert.equal(map.city('深圳市'),map.city(' 深圳 '))
assert.equal(map.city('深圳').region,'CN-44')
for(const value of [null,'','广东省','台湾省','新加坡','Suzhou','深圳北站','__proto__']){
  assert.equal(map.city(value),null)
}
for(const args of [['SG',0,0],['SG',null,1.29],['CN',104,NaN],['SG',1.29,103.85],['__proto__',103.85,1.29]]){
  assert.equal(map.find(...args),null)
}
const branches=require('./V2/sg-catalog.js').flatMap(g=>g.outlets).filter(r=>r[5]!=null)
const unlocated=branches.filter(r=>!map.find('SG',r[6],r[5]))
// This Northshore Plaza coordinate falls outside URA's 2019 shoreline.
// Do not snap a location in the water to a nearby planning area.
assert.deepEqual(unlocated.map(r=>r[0]),['820407'])
console.log('PASS',seen.size,'areas, exact shared borders, labels, name and coordinate lookups,',
  branches.length-unlocated.length,'of',branches.length,'catalogue points on land,',bytes,'gzip bytes')
