// Validate the packaged menu facts and all local references without any network or account.
// Run with --index instead of an app path to update the human-readable source list.
const {readFileSync,writeFileSync,readdirSync}=require('node:fs')
const {join}=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const buildIndex=process.argv[2]==='--index'
const app=buildIndex?null:process.argv[2]
const base=join(__dirname,'V2')
const groups=require('./V2/sg-catalog.js')
const references=require('./V2/food-photos.js')
const art=require('./V2/dish-art.js')
const menuArt=require('./V2/menu-art.js')
const src=file=>readFileSync(join(base,file),'utf8')
const prefix='const menuLinks = '
assert(src('menu-links.js').startsWith(prefix))
const links=JSON.parse(src('menu-links.js').slice(prefix.length))
const outletIds=new Set(),locations=new Set(),usedLinks=new Set(),menuIds=new Set()
const brands=new Map(),keys=new Set(),files=new Set(),refs=new Set(),fingerprints=new Map(),digests=new Set()
const exceptions=new Set()
let rows=0,priced=0,assignments=0,illustrated=0,short=0,translated=0,covered=0,withCoordinates=0
let catalogue='| 餐厅或档口 | 门店 | 菜单记录 | 有标价 | 门店资料 | 菜单或代表菜 |\n| --- | ---: | ---: | ---: | --- | --- |\n'
const creditRows=[]
const referenceMatches=new Set(),portraits=new Set(),portraitKeys=new Set()
const digest=data=>createHash('sha256').update(data).digest('hex')
const label=s=>s.replaceAll('|','&#124;')
const link=(name,url)=>'['+label(name)+'](<'+url+'>)'
function checkURL(value) {
  const url=new URL(value)
  assert(url.protocol==='https:' && !url.username && !url.password && !url.port && !url.hash,value)
  assert.doesNotMatch(value,/\s|[<>"\\]|token=|api[_-]?key=|signature=|session=/i)
}
function jpeg(file) {
  if(fingerprints.has(file))return
  const photo=readFileSync(join(file.startsWith('../')?__dirname:base,file))
  assert.equal(photo.readUInt16BE(0),0xffd8,file)
  assert.equal(photo.readUInt16BE(photo.length-2),0xffd9,file)
  if(app) assert.deepEqual(photo,readFileSync(join(app,'V2',file)),file)
  const hash=digest(photo)
  assert(!digests.has(hash),'Duplicate JPEG: '+file)
  digests.add(hash)
  fingerprints.set(file,hash)
}
if(app) for(const file of ['catalog.js','menu-links.js','sg-catalog.js','food-photos.js','menu-art.js','dish-art.js','art-library.js','tonight.js','tonight.css','guides.js','seating.js','hosting.js','salon.js','salon.css','premieres.js','concierge.js',
  'reservation.js','reservation.css','advisor.js','advisor-view.js','advisor.css','courses.js','tasting.js','tasting.css']){
  assert.equal(digest(src(file)),digest(readFileSync(join(app,'V2',file))),file+' is stale in the app bundle')
}
assert.equal(new Set(links).size,links.length)
for (const url of links) checkURL(url)
for (const [key,aliases,credit] of references) {
  const [author,title,license,source,terms]=credit
  assert(/^[a-z0-9-]+$/.test(key) && author && title && aliases,key)
  assert.match(license,/^(CC BY(-SA)? (2\.0|2\.5|3\.0|4\.0)|CC0|Public domain)$/)
  assert.match(source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
  assert.match(terms,/^https:\/\/creativecommons\.org\//)
  assert(!refs.has(source),'A source photograph was imported twice: '+source)
  refs.add(source)
  const file='images/ref-'+key+'.jpg'
  assert.equal(art.files.get(key)?.src,file)
  assert.equal(art.files.get(key).kind,'reference')
  jpeg(file)
  creditRows.push('| '+link(key,'V2/'+file)+' | '+label(author)+' | '+link(title,source)+' | '+link(license,terms)+' |')
}
assert.equal(readdirSync(join(base,'images')).filter(x=>x.startsWith('ref-')).length,references.length)
for (const group of groups) {
  const {code,brand,en,zh,outlets,items,sources,site,scope,cover}=group
  assert(code && brand && en && zh && group.category && outlets.length && items.length,code)
  assert.match(code,/^[a-z0-9-]+$/)
  assert(!menuIds.has(code),code)
  menuIds.add(code)
  assert(['brand','branch'].includes(scope))
  if(scope==='branch') assert.equal(outlets.length,1,code)
  assert(sources.length && site.length,code)
  for(const index of [...sources,...site]) {
    assert(Number.isInteger(index)&&links[index],code+' has a bad source index')
    usedLinks.add(index)
  }
  const data=brands.get(brand)||{en,zh,count:0,rows:0,priced:0,sources:new Set(),site:new Set()}
  brands.set(brand,data)
  data.count+=outlets.length
  for(const index of sources) data.sources.add(index)
  for(const index of site) data.site.add(index)
  for(const [slug,branch,address,cn,hours,lat,lon] of outlets) {
    const id='sg-'+code+'-'+slug
    assert(branch && address && !outletIds.has(id),id)
    outletIds.add(id)
    assert.match(slug,/^\d{6}(-[a-f0-9]{4})?$/)
    assert(address.endsWith(slug.slice(0,6)),address)
    const unique=brand+'|'+address.toLowerCase().replace(/[^a-z0-9]/g,'')
    assert(!locations.has(unique),'Duplicate outlet: '+id)
    locations.add(unique)
    if(hours)assert.match(hours,/^[012]\d:[0-5]\d–[012]\d:[0-5]\d$/)
    if(lat!=null || lon!=null){
      assert(lat>=1.15 && lat<=1.5 && lon>103.55 && lon<104.15,id)
      withCoordinates++
    }
  }
  const ids=new Set()
  let hasCover=!cover
  for (const [token,title,name,category,price,spec=''] of items) {
    const id=code+'-'+token
    assert.match(token,/^[0-9a-f]{8}$/)
    assert(!ids.has(id),id)
    ids.add(id)
    assert(title && category && typeof name==='string' && typeof spec==='string',id)
    assert.doesNotMatch(title+name+category+spec,/[<>{}\n]|https?:/i)
    assert(price==null || Number.isFinite(price)&&price>0 && Math.abs(Math.round(price*100)-price*100)<1e-6,id)
    rows++; data.rows++
    assert(/\p{Script=Han}/u.test(name),id+" requires a Chinese display name")
    if(name) translated++
    if(price!=null){priced++; data.priced++}
    assignments+=outlets.length
    const d={en:title,name,category}
    const key=art.identity(d)
    assert(key,id)
    keys.add(key)
    if(cover===key) hasCover=true
    const reference=art.files.get(key)
    if(reference){
      jpeg(reference.src)
      referenceMatches.add(reference.src)
    }
    const image=art.menuImage(key,code,token)
    const exception=code+'/'+token
    if(menuArt.variants.has(exception)){
      exceptions.add(exception)
      assert.equal(image,menuArt.variants.get(exception),id)
    } else if(art.branchOnly.has(key)) {
      assert.equal(art.lookup(d),undefined,'An ambiguous name needs restaurant context: '+id)
    } else assert.equal(art.lookup(d),image,'Scan and directory disagree: '+id)
    assert.equal(image?.kind,'ai','Missing or outdated menu illustration: '+id+' '+title)
    if(art.portraits.has(key)){
      assert.equal(image.kind,'ai',key)
      assert.match(image.src,/^images\/dining-[a-z0-9-]+\.jpg$/)
      portraits.add(image.src)
      portraitKeys.add(key)
    }
    assert.match(image.src,/^(?:images\/[a-z0-9-]+|\.\.\/sg-[a-z-]+)\.jpg$/)
    jpeg(image.src)
    files.add(image.src)
    illustrated+=outlets.length
    covered++
  }
  assert(hasCover,code+' cover does not belong to its menu')
  if(items.length<=3 && items.every(row=>row[4]==null)) short+=outlets.length
}
const editorial=Array.from((src('guides.js')+src('salon.js')+src('tasting.js')).matchAll(/(?:site:|rooms:|menu:|signed\()(\d+)/g),m=>Number(m[1]))
for(const file of readdirSync(join(base,'images')).filter(file=>file.startsWith('menu-')))jpeg('images/'+file)
const extras=[...new Set(editorial.filter(n=>!usedLinks.has(n)))].sort((a,b)=>a-b)
for(const n of extras){checkURL(links[n]);usedLinks.add(n)}
assert.equal(usedLinks.size,links.length)
const covers=Array.from(src('guides.js').matchAll(/key:'([a-z]+)', id:'(sg-[a-z0-9-]+)'/g))
assert.equal(covers.length,6)
for(const [,key,id] of covers){
  assert(outletIds.has(id),id)
  jpeg('images/salon-'+key+'.jpg')
}
jpeg('images/salon-invitation.jpg')
const menuForCode=code=>groups.find(g=>g.code===code).items
const menuPhoto=(code,dish)=>{
  const [token,en,name,category]=menuForCode(code).find(r=>r[1]===dish)
  return art.menuImage(art.identity({en,name,category}),code,token).src
}
// Identical spellings can refer to different recipes, even in the same
// category. Equivalent spellings still share the one bundled illustration.
assert.notEqual(menuPhoto('subway','Tea'),menuPhoto('yakun','Tea'))
assert.equal(art.lookup({en:'Tea'}),undefined)
assert.equal(menuPhoto('yakun','Tea'),menuPhoto('killiney','Tea'))
assert.notEqual(menuPhoto('bean','Chocolate'),menuPhoto('ps-0','Chocolate'))
assert.notEqual(menuPhoto('saiz','Bbq Chicken'),menuPhoto('swensens','BBQ Chicken'))
assert.notEqual(menuPhoto('aburi-10','Hamachi'),menuPhoto('sushitei','Hamachi'))
assert.equal(menuPhoto('sro','Broiled Salmon Belly'),menuPhoto('sushitei','Aburi Salmon Belly'))
assert.equal(menuPhoto('genki','Trio Sashimi Platter'),menuPhoto('aburi-10','3 Kinds Sashimi Platter'))
const salmon=['sro','sro-d','sushitei'].map(code=>{
  const [,en,name,category,price]=menuForCode(code).find(r=>r[1]==='Salmon')
  return [art.lookup({en,name,category}).src,price]
})
assert.equal(new Set(salmon.map(x=>x[0])).size,1)
assert.deepEqual(salmon.map(x=>x[1]),[2.3,2.6,4.2])
assert(menuForCode('jacks').every(row=>row[4]==null),'Delivery prices are not dine-in prices')
assert(menuForCode('jumbo-jr').find(row=>row[1]==='Award-Winning Chilli Crab')[4]==null)
assert.equal(menuForCode('kei-3').find(row=>row[1]==='Tonkotsu Ramen')[4],13.9)
assert.equal(menuForCode('kei-5').find(row=>row[1]==='Tonkotsu Ramen')[4],14.9)
assert.equal(groups.find(g=>g.brand==='swensens').outlets.length,23)
assert(!groups.find(g=>g.brand==='jacks').outlets.some(row=>row[0].startsWith('556083')))

assert.equal(illustrated,assignments,'All outlet menu items need an image')
assert.equal(covered,rows,'Every portion needs an image')
assert.deepEqual(exceptions,new Set(menuArt.variants.keys()),'Unknown menu variant')
for(const key of menuArt.dishes.keys())assert(keys.has(key),'Unknown menu picture key: '+key)
assert.deepEqual(new Set([...files].filter(path=>path.startsWith('images/menuitem-'))),
  new Set(readdirSync(join(base,'images')).filter(f=>f.startsWith('menuitem-')).map(f=>'images/'+f)),
  'No orphaned menu artwork')
for(const [id]of references) assert(referenceMatches.has('images/ref-'+id+'.jpg'),id+' has no menu match')
assert.deepEqual(portraitKeys,new Set(art.portraits.keys()),'Unmatched dish portrait')
assert.deepEqual(portraits,new Set(readdirSync(join(base,'images')).filter(f=>f.startsWith('dining-')).map(f=>'images/'+f)),
  'Catalogue portraits and the bundled files should match')
const refsFor=indices=>[...indices].map((i,n)=>link((n+1)+' · '+new URL(links[i]).hostname.replace(/^www\./,''),links[i])).join(' · ')
for (const entry of [...brands.values()].sort((a,b)=>a.en.localeCompare(b.en,'en'))) {
  const title=entry.zh===entry.en?entry.en:entry.zh+' / '+entry.en
  catalogue+='| '+label(title)+' | '+entry.count+' | '+entry.rows+' | '+entry.priced+' | '+refsFor(entry.site)+' | '+refsFor(entry.sources)+' |\n'
}
const counts={brands:brands.size,outlets:outletIds.size,menus:groups.length,rows,priced,translated,short,withCoordinates,
  sources:links.length,assignments,canonicalKeys:keys.size,photos:files.size,illustrated,illustratedRows:covered,
  portraits:portraits.size,commons:refs.size}
const report='# 新加坡餐厅与图片来源\n\n2026 年 12 月 16 日查阅，12 月 21 日补充精选菜单。共 '+counts.brands+' 个品牌或独立档口，'+counts.outlets+
  ' 条门店和档口记录，'+groups.length+' 组菜单。'+rows+' 条菜单记录中，'+priced+' 条有明确标价。\n\n'+
  '菜单记录按原文和规格区分。同一组菜单供多家门店参考时只计一次。不同分店菜单里可能有相同菜名。'+
  '标价为查阅时的新元金额，未标价和时价均不算零元。具体限制见[收录说明](SINGAPORE.md)。\n\n'+catalogue+
  '\n## 精选餐厅与包间\n\n2026 年 12 月 21 日复核。'+
  '星级为 2026 年新加坡版，六家为编辑选录。菜单、订金和座位条件可能变化。未查询余位。'+
  '封面、请柬和精选菜单配图为 AI 示意图。\n\n'+
  'Les Amis 按冬季菜单的印刷顺序列菜。Labyrinth 使用午餐和主厨样例，辣椒蟹须另加价。'+
  'Odette 只列官网标明的餐段、道数和价格，另附代表菜供参考。'+
  '夏苑价格为单点每位价。Burnt Ends 每日换菜，代表菜不标价。\n\n'+
  extras.map(i=>'- '+link(new URL(links[i]).hostname+new URL(links[i]).pathname,links[i])).join('\n')+'\n'+
  '\n## 本次新增的 Wikimedia Commons 参考照片\n\n保留原作者及原许可。文件缩小并压缩，应用显示时可能裁切。照片仅供辨认菜式。\n\n'+
  '| 资源 | 作者 | 原始文件 | 许可 |\n| --- | --- | --- | --- |\n'+creditRows.join('\n')+'\n'
const target=join(__dirname,'SG-SOURCES.md')
if(buildIndex) writeFileSync(target,report)
else assert.equal(digest(readFileSync(target)),digest(report),'Refresh SG-SOURCES.md with --index')
console.log(JSON.stringify(counts))
