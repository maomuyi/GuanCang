// Offline verification of the generated lookup, no journal or network required.
// node earth-cities-check.cjs [path/to/ENJOY.app]
'use strict'
const {strict:assert} = require('node:assert')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {runInNewContext} = require('node:vm')
const source=readFileSync(resolve(process.argv[2]||__dirname,'V2/earth-cities.js'),'utf8')
const {find}=runInNewContext(source+'\nearthCities')
const same=(city,country,names)=>{
  const result=find(city,country)
  assert(result,city+' / '+country)
  assert(Object.isFrozen(result))
  assert.deepEqual(Object.keys(result).sort(),['en','id','lat','lng','zh'])
  for(const [name,nation] of names)assert.equal(find(name,nation),result,name+' / '+nation)
  return result
}
const sg=same('Singapore','Singapore',[
  ['  新加坡  ',' 新加坡 '],['ＳＧ','SGP'],['SG'],['Singapore','sg'],['新加坡市','singapore'],
])
assert.equal(sg.id,'ne-1159151627')
assert(Math.abs(sg.lat-1.295)<.01&&Math.abs(sg.lng-103.854)<.01)
same('Kuala Lumpur','Malaysia',[['kl'],['  吉隆坡 市 ','马来西亚'],['吉隆坡','MY'],['KUALA    LUMPUR','大馬']])
same('Tokyo','Japan',[['东京','日本'],['  東京  ',' 日本 '],['東京都','JPN'],['东京市','JP'],['東京']])
same('New York City','USA',[['纽约','美国'],['  紐約市','US'],['NYC'],['New York','United States']])
same('香港','中国',[['Hong Kong','HK'],['中國香港'],['香港特别行政区','中国香港'],['HK','China']])
same('澳门','中国',[['Macao','MO'],['澳門','中國'],['中国澳门'],['Macau','PRC']])
same('上海市','中国',[['Shanghai','CN'],['上海','China']])
same('北京','中华人民共和国',[['Beijing','CHN'],['北京  市']])
same('Xi’an','CN',[['西安','中国'],['Xian'],["Xi'an",'China']])
same('Penang','MY',[['槟城','马来西亚'],['George Town','MYS']])
same('São Paulo','Brazil',[['Sao Paulo','巴西']])
same('Paris','France',[['巴黎','法国'],['paris']])
same('London','UK',[['伦敦','英国'],['  LONDON ','United Kingdom']])
assert.notEqual(find('London','GB').id,find('London','加拿大').id)
assert.notEqual(find('悉尼','澳大利亚').id,find('悉尼','CA').id)
for(const [name,nation] of [
  ['London'],['伦敦'],['Sydney'],['Springfield','US'],['苏州','JP'],['Suzhou','中国'],
  ['Tokyo','中国'],['Paris','Japan'],['新加坡','加拿大'],['上海','unknown'],['HK','澳门'],
  ['未绑定门店'],['My private restaurant'],[''],['  '],[null],['Singapore',{}],['__proto__'],
])assert.equal(find(name,nation),null,String(name)+' / '+nation)
// Independently verify every encoded row. Homonyms must not silently select
// another record, even when their coordinates are close together.
const records=source.split(String.fromCharCode(96))[3].split('\n')
assert.equal(records.length,7342)
let id=0,located=0
for(const row of records){
  const [delta,code,lat,lng,en,zh,...aliases]=row.split('|')
  assert(parseInt(delta,36)>0)
  id+=parseInt(delta,36)
  assert(Math.abs(+lat)<=90000&&Math.abs(+lng)<=180000)
  let resolved=false
  for(const label of [zh,en,...aliases]){
    const point=find(label,code)
    if(!point)continue
    assert.equal(point.id,'ne-'+id,label)
    assert.equal(point.lat,lat/1000)
    assert.equal(point.lng,lng/1000)
    assert.equal(point.en,en)
    assert.equal(point.zh,zh)
    resolved=true
  }
  if(resolved)located++
}
assert(located>=7253,'Lost coverage for one or more settlement names')
console.log('PASS',records.length,'Natural Earth places,',located,'uniquely matched with at least one label and region code, alias, conflict and ambiguity checks')
