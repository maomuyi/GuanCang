// Directory prices are labels, never substitutes for the main-course median.
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {webkit}=require('playwright')
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const p=await browser.newPage({locale:'zh-SG',offline:true,hasTouch:true,
      viewport:{width:390,height:844},reducedMotion:'reduce'})
    await p.goto(pathToFileURL(resolve(process.argv[2],'V2/index.html')).href)
    await p.locator('.salon-directory').tap({timeout:5000})
    const labels=await p.evaluate(()=>{
      const {venues,rows,instanceCount}=sgGuide
      const before=instanceCount()
      const mismatch=venues.filter(v=>
        rows(v.id).some(d=>d.price>0)!==(averagePrice(v)!=='价格待核'))
      const created=instanceCount()-before
      const codes=['odette','lesamis','lab','sro','sro-d','katong','dtf','tori-2',
        'putien-k','kei-9','hotpot-22','beauty-0','sushitei']
      s.favStores=codes.map(code=>venues.find(v=>v.guide.code===code).id)
      s.filter={saved:true}
      const mode=lang=>{
        s.lang=lang
        render(0)
        return Object.fromEntries(codes.map((code,i)=>[code,document.querySelector(
          '[data-motion-key="venue-'+s.favStores[i]+'"] .venue-price').textContent]))
      }
      const zh=mode('zh'),en=mode('en')
      s.filter.max=1000
      return {zh,en,created,mismatch:mismatch.map(v=>v.id),budget:filtered().map(v=>v.guide.code)}
    })
    assert.deepEqual(labels.mismatch,[])
    assert.equal(labels.created,0)
    assert.deepEqual(labels.budget,['katong'])
    for(const [code,price] of Object.entries({
      odette:'每位 S$288++ 起',lesamis:'每位 S$420++ 起',lab:'每位 S$208++ 起',
      katong:'主餐中位价 $6.50',dtf:'价格待核',sro:'每盘 $2.30 起','sro-d':'每盘 $2.60 起',
      'tori-2':'每串 $1.50 起','putien-k':'2 人套餐 $78 起','kei-9':'套餐 $23.90 起',
      'hotpot-22':'下午场 $19.90/位起','beauty-0':'部分菜品有标价',sushitei:'寿司 $3.30 起'
    })) assert(labels.zh[code].includes(price),code+' '+labels.zh[code])
    assert(labels.en.odette.includes('From S$288++ per guest'))
    assert(labels.en['tori-2'].includes('From $1.50 per skewer'))
    console.log('PASS directory prices, branch units, translations, budget filter and lazy menu access')
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
