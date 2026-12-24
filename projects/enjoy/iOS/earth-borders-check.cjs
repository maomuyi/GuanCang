// node earth-borders-check.cjs [path/to/ENJOY.app]
// Exercise the baked, offline assets without accessing any user meals.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const read=name=>fs.readFileSync(path.join(process.argv[2]||__dirname,'V2',name+'.js'),'utf8')
const cities=read('earth-cities')
const [b,c]=vm.runInNewContext(read('earth-borders')+'\n'+cities+'\n;[earthBorders,earthCities]')
const lookup=(city,country)=>b.forCity(c.find(city,country)?.id)
assert.equal(lookup('Singapore','SG').province,null)
assert.equal(lookup('新加坡','SG').country.zh,'新加坡')
assert.equal(lookup('香港','中国').province,null)
assert.equal(b.forCity('ne-unrecognized').country,null)
assert.equal(b.country('not a code'),null)
assert.equal(b.province('not a code'),null)
for(const [city,code,province] of [
  ['深圳','CN','广东省'],['广州','CN','广东省'],['北京','CN','北京市'],
  ['上海','CN','上海市'],['西安','CN','陕西省'],['南京','CN','江苏省'],
  ['厦门','CN','福建省'],['三亚','CN','海南省'],['东京','JP','东京都'],
  ['大阪','JP','大阪府'],['纽约','US','纽约州'],['旧金山','US','加利福尼亚州'],
  ['多伦多','CA','安大略省'],['悉尼','AU','新南威尔士州'],['São Paulo','BR','圣保罗州']
]){
  const result=lookup(city,code)
  assert.equal(result.country?.id,code,city)
  assert.equal(result.province?.zh,province,city)
  assert.equal(b.country(code),result.country)
  assert.equal(b.province(result.province.id),result.province)
}
assert.notEqual(lookup('London','GB').country,lookup('London','CA').country)
assert.equal(b.view([103.64,1.264,104.003,1.449]).filter(x=>x.country==='SG').length,5)
assert(b.view([113.9,22.45,114.12,22.6]).includes(lookup('深圳','CN').province))
assert(!b.view([-122.5,37.7,-122.3,37.9]).includes(lookup('深圳','CN').province))
const dateline=b.view([174,-21,-178,-14])
assert(dateline.some(p=>p.country==='FJ'))
assert.deepEqual(dateline,b.view([174,-21,182,-14]))
assert.deepEqual(dateline,b.view([-186,-21,-178,-14]))
assert.equal(b.view([-180,-90,180,90]).length,b.provinces.length)
let last=0,total=0,placed=0
for(const row of cities.split(String.fromCharCode(96))[3].split('\n')){
  const [delta,code]=row.split('|')
  last+=parseInt(delta,36)
  const {country,province}=b.forCity('ne-'+last)
  assert.equal(country?.id,code,'ne-'+last)
  if(province){
    assert.equal(province.country,country.id)
    placed++
  }
  total++
}
assert.equal(total,7342)
assert(placed>7250)
const arcs=new Map()
const covers=([w,s,e,n],x,y)=>s<=y&&n>=y&&((x>=w&&x<=e)||(x+360>=w&&x+360<=e))
for(const r of [...b.countries,...b.provinces]){
  assert(r.en&&r.zh&&r.id)
  assert(covers(r.bbox,r.lng,r.lat),r.id)
}
let rings=0
for(const p of b.provinces){
  const paths=b.rings(p)
  assert.equal(paths,b.rings(p),'geometry should be reused')
  assert(paths.length)
  const country=b.country(p.country)
  for(const path of paths){
    assert(path.length>=4,p.id)
    assert.deepEqual(path.at(-1),path[0],p.id)
    let area=0
    for(const [i,[x,y]] of path.entries()){
      assert(Math.abs(x)<=180&&Math.abs(y)<=90)
      assert(covers(p.bbox,x,y)&&covers(country.bbox,x,y),p.id)
      if(i)area+=(path[i-1][0]-x)*(y+path[i-1][1])
    }
    assert(Math.abs(area)>1e-12,p.id)
    rings++
  }
  for(const edge of b.edges(p)){
    if(!arcs.has(edge))arcs.set(edge,[])
    arcs.get(edge).push(p.country)
  }
}
for(const [edge,parents] of arcs){
  assert(parents.length===1||parents.length===2)
  assert.equal(edge.type,parents.length===1?'coast':parents[0]===parents[1]?'province':'country')
}
console.log('Offline borders OK',JSON.stringify({regions:b.countries.length,divisions:b.provinces.length,
  rings,arcs:arcs.size,cities:total,withProvince:placed}))
