// Rebuild only from a local Natural Earth 1:10m populated places GeoJSON.
// node tools/earth-cities.cjs /path/to/ne_10m_populated_places.json
// https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/
// No network, application storage, location data or private names are read.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {gzipSync} = require('node:zlib')
const {strict: assert} = require('node:assert')
const input = process.argv[2]
if (!input) throw Error('Expected the path to a local populated places GeoJSON')
const {features} = JSON.parse(fs.readFileSync(input, 'utf8'))
const labels = ['en','zh-Hans','zh-Hant'].map(locale=>new Intl.DisplayNames(locale,{type:'region'}))
const regions = {
  CN:['PRC','P.R. China',"People's Republic of China",'中华人民共和国','中華人民共和國','中国大陆','中國大陸','大陆','大陸','Mainland China'],
  HK:['香港','中国香港','中國香港','香港特别行政区','香港特別行政區','Hong Kong','HKSAR','Hong Kong China'],
  MO:['澳门','澳門','中国澳门','中國澳門','澳门特别行政区','澳門特別行政區','Macau','Macao','Macau China','Macao China'],
  TW:['中国台湾','中國台灣','中國臺灣','Taiwan China'],
  US:['美国','US','USA','United States','美利坚合众国','美利堅合眾國'],
  GB:['UK','Great Britain','Britain','England','Scotland','Wales','Northern Ireland','英格兰','蘇格蘭','苏格兰','联合王国'],
  SG:['Singapore','新加坡共和国','新加坡共和國','星加坡','狮城','獅城','Singapura','Republic of Singapore'],
  MY:['Malaysia','大马','大馬'], JP:['日本国','日本國','日本','Nippon','Nihon'],
  KR:['Korea','Republic of Korea','南韩','大韩民国','大韓民國','南韓'],
  ID:['印尼'],TH:['暹罗'],AE:['UAE','阿联酋','阿聯酋','阿拉伯联合酋长国'],
  AU:['澳洲'],NZ:['紐西蘭','纽西兰'],VN:['Viet Nam'],MM:['Burma'],
  FR:['France','法國'],DE:['Deutschland'],IT:['義大利','Italia'],ES:['España'],CH:['Switzerland'],
  RU:['Russian Federation'],NL:['Holland'],ZA:['南非共和国'],XK:['Kosovo'],
}
// These are alternate spellings for a specific city, never country fallbacks.
// Key by NE_ID because a translated city name may refer to several points.
const aliases = {
  1159151627:['sg','sgp','Singapura','星加坡','狮城','獅城','新加坡共和国','新加坡共和國','シンガポール'],
  1159151317:['kl','KL City','Kuala Lumpur City','Wilayah Persekutuan Kuala Lumpur','吉隆坡联邦直辖区'],
  1159151609:['東京都','东京都','Tokyo Metropolis','Tokyo-to','東京特別区','东京特别区'],
  1159151537:['大阪府','Osaka-shi'],1159149967:['京都府','Kyoto-shi'],
  1159147165:['神户'],1159147123:['鹿儿岛'],1159151523:['서울','汉城','漢城','首尔特别市','首爾特別市'],
  1159149599:['부산','釜山广域市'],1159149597:['光州'],1159149595:['大田'],1159149125:['仁川','仁川广域市'],
  1159146597:['蔚山'],1159151629:[...regions.HK,'HK','HKG','中国香港特别行政区','中國香港特別行政區'],
  1159149085:[...regions.MO,'MO','中国澳门特别行政区','中國澳門特別行政區'],
  1159151703:['奥克兰','奧克蘭'],1159151567:['Taipei City','臺北'],1159151595:['Peking'],1159151331:['Canton'],
  1159149129:['Amoy'],1159151363:["Xi’an"],1159149765:['槟城','檳城','槟岛','檳島','Penang','George Town Penang','乔治市','槟城乔治市','檳城喬治市'],
  1159146479:['JB','柔佛新山'],1159148335:['哥打基纳巴卢','Kota Kinabalu City'],1159148319:['Melaka'],
  1159147537:['普吉岛','普吉島','Phuket Town','Phuket City'],1159151509:['Krung Thep','กรุงเทพมหานคร'],
  1159151253:['Saigon','西贡','西貢','HCMC','Ho Chi Minh'],1159149351:['Da Nang City','岘港市'],
  1159151543:['Bangalore'],1159151611:['Bombay'],1159151575:['New York','NYC','纽约城','紐約市','City of New York'],
  1159151573:['Washington DC','华盛顿','華盛頓'],1159151479:['San Fran','SF','三藩市','旧金山','舊金山'],
  1159151569:['LA','洛城'],1159151351:['法兰克福','法蘭克福'],1159151497:['杜拜'],
  1159151593:['Roma'],1159151577:['London UK','London England'],1159151579:['伊斯坦布尔','伊斯坦堡'],
}
// Recover the correct settlement name in records where a second row inherits
// the neighbouring city's English/Chinese translation in this release.
const nameCorrections = {
  1159139827:['Kuta','库塔'],1159130129:['Dali County','大荔县'],
  1159149765:['George Town','乔治市'],1159147165:['Kobe','神户'],1159147123:['Kagoshima','鹿儿岛'],
  1159149125:['Incheon','仁川'],1159146597:['Ulsan','蔚山'],1159149597:['Gwangju','光州'],1159149595:['Daejeon','大田'],
}
function normalize(raw){
  return raw.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
    .replace(/[\s.'’·,，()\/\-‐‑–—]+/g,'').replace(/臺/g,'台')
    .replace(/ø/g,'o').replace(/ł/g,'l').replace(/đ/g,'d')
}

// String data stays dormant until the first search. Never persist query text.
function lookup(normalize,regions,packed){
  let cities,countries
  function index(){
    cities=new Map()
    countries=new Map()
    for(const [code,...names] of regions.split('\n').map(r=>r.split('|'))){
      for(const name of [code,...names]){
        const key=normalize(name)
        if(!countries.has(key))countries.set(key,new Set())
        countries.get(key).add(code)
      }
    }
    let id=0
    for(const line of packed.split('\n')){
      const [delta,code,lat,lng,en,zh,...other]=line.split('|')
      id+=parseInt(delta,36)
      const point=Object.freeze({id:'ne-'+id,zh,en,lat:Number(lat)/1000,lng:Number(lng)/1000})
      for(const key of new Set([en,zh,...other].map(normalize))){
        if(!key)continue
        let matches=cities.get(key)
        if(!matches)cities.set(key,matches=[])
        matches.push({code,point})
      }
    }
    packed=regions=null
  }
  // Return the one matching city centre, or null if absent, ambiguous, or
  // contradicted by a supplied country/region. Never a restaurant coordinate.
  function find(city,country=''){
    if(typeof city!=='string'||!city.trim()||city.length>180)return null
    if(country!=null&&(typeof country!=='string'||country.length>180))return null
    if(!cities)index()
    const nation=(country||'').trim()
    const codes=nation?countries.get(normalize(nation)):null
    if(nation&&!codes)return null
    const key=normalize(city)
    const matches=cities.get(key)||(/\p{Script=Han}市$/u.test(key)&&cities.get(key.slice(0,-1)))
    if(!matches)return null
    let result=null
    for(const {code,point} of matches){
      if(codes&&!codes.has(code)&&!(codes.has('CN')&&['HK','MO','TW'].includes(code)))continue
      if(result)return null
      result=point
    }
    return result
  }
  return Object.freeze({find})
}

const seen=new Set(),countries=new Map(),rows=[]
let previous=0
for(const {properties:p,geometry:g} of features.sort((a,b)=>a.properties.NE_ID-b.properties.NE_ID)){
  const id=p.NE_ID
  assert(Number.isSafeInteger(id)&&id>previous,'Invalid NE_ID')
  seen.add(id)
  const code=({NIU:'NU',TKL:'TK',KOS:'XK'})[p.ADM0_A3] || (p.ISO_A2==='-99'?p.ADM0_A3:p.ISO_A2)
  assert(/^[A-Z]{2,3}$/.test(code))
  if(!countries.has(code)){
    const names=[...(regions[code]||[])]
    if(code.length===2)for(const lang of labels)names.push(lang.of(code))
    countries.set(code,new Set(names))
  }
  const [lng,lat]=g.coordinates
  assert(g.type==='Point'&&Number.isFinite(lng)&&Math.abs(lng)<=180&&Number.isFinite(lat)&&Math.abs(lat)<=90)
  for(const name of [p.ADM0NAME,p.ADM0_A3])if(name&&name!=='-99')countries.get(code).add(name)
  const [en,zh]=nameCorrections[id]||[p.NAME_EN,p.NAME_ZH]
  const keys=new Set([normalize(en),normalize(zh)])
  const extra=[]
  const traditional=p.POP_MAX>=500000 || p.ADM0CAP || /^(CN|HK|MO|TW|JP|MY|KR|SG|TH|VN|ID|PH)$/.test(code)
  const options=[p.NAME,p.NAMEASCII,...(aliases[id]||[])]
  if(traditional&&id!==1159139827&&id!==1159130129)options.push(p.NAME_ZHT)
  for(const label of options){
    if(!label||keys.has(normalize(label)))continue
    keys.add(normalize(label));extra.push(label)
  }
  assert([en,zh,...extra].every(name=>name&&!/[|\n\r]/.test(name)))
  rows.push([(id-previous).toString(36),code,Math.round(lat*1000),Math.round(lng*1000),en,zh,...extra].join('|'))
  previous=id
}
for(const key of [...Object.keys(aliases),...Object.keys(nameCorrections)])assert(seen.has(+key),'Stale alias '+key)
const labelsByCode=[...countries].map(([code,values])=>[code,...values].join('|')).join('\n')
const literal=text=>{
  assert(!/[\x60$<>\\\r]/.test(text))
  return String.fromCharCode(96)+text+String.fromCharCode(96)
}
const output='// Generated by tools/earth-cities.cjs from Natural Earth populated places (1:10m, public domain).\n'+
  '// Source: https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/\n'+
  '// Rows: NE_ID delta in base 36, region, latitude/longitude in thousandths of a degree, English, Chinese, aliases.\n'+
  'const earthCities=('+lookup.toString()+')('+normalize.toString()+',\n'+literal(labelsByCode)+',\n'+literal(rows.join('\n'))+')\n'
fs.writeFileSync(path.join(__dirname,'../V2/earth-cities.js'),output)
console.log(rows.length,'places,',countries.size,'regions,',Buffer.byteLength(output),'bytes,',gzipSync(output,{level:9}).length,'gzip bytes')
