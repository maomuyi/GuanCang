// Menu photo alignment, edits and navigation. The printed pages have fixed,
// known baselines, so a neighbouring highlight cannot satisfy this check.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
 const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
 const errors=[]
 try{
  const p=await browser.newPage({locale:'zh-SG',isMobile:true,hasTouch:true,
    viewport:{width:402,height:874},reducedMotion:'reduce'})
  p.setDefaultTimeout(7000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(new URL(r.url()).hostname)})
  await p.addInitScript(()=>{window.enjoyRehearsal=true;window.enjoyCurrency='SGD'})
  await p.goto(pathToFileURL(path.resolve(process.argv[2],'V2/index.html')).href)
  await p.addStyleTag({content:'html{font-size:17px!important;--safe:62px!important;--bottom:34px!important}@media(min-width:800px){html{--safe:9px!important}#screen-insets{height:84px}}'})
  const read=fn=>p.evaluate(fn)
  const first=q=>p.locator(q).first()
  const tap=q=>first(q).tap()
  const pace=()=>read(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
  const band=async (j,selector='.scan-picture')=>{
    await pace()
    const actual=await first(selector).evaluate(el=>{
      const img=el.querySelector('img')
      const box=img.getBoundingClientRect()
      const h=Math.min(box.width/img.naturalWidth,box.height/img.naturalHeight)*img.naturalHeight
      const y=box.top+(box.height-h)/2, b=el.querySelector('.paper-band').getBoundingClientRect()
      return (b.top+b.height/2-y)/h
    })
    assert(Math.abs(actual-(320.5+83*j)/840)<.006,'Wrong original line '+actual+' at '+j)
  }
  await read(()=>root('X03'))
  await tap('.capture-camera')
  await tap('.scan-actions button:nth-child(2)')
  await first('.scan-picture img').evaluate(img=>img.decode())
  await band(0)
  await first('#scan-2-price').fill('11.80')
  await band(2)
  await p.keyboard.press('Enter')
  assert.equal(await read(()=>document.activeElement.id),'scan-3-price')
  await band(3)
  await tap('.quick-original')
  await band(3,'.menu-zoom')
  await tap('.page-controls .previous')
  await band(2,'.menu-zoom')
  await tap('.page-controls .viewer-toggle')
  await pace()
  assert.equal(await read(()=>document.activeElement.id),'scan-2-price')
  assert.equal(await first('#scan-2-price').inputValue(),'11.80')
  assert(await read(()=>{
    const box=document.activeElement.getBoundingClientRect()
    return box.bottom<document.querySelector('.m-dock').getBoundingClientRect().top &&
      box.top>document.querySelector('.review-jump').getBoundingClientRect().bottom
  }))
  await p.setViewportSize({width:951,height:669})
  await band(2)
  const pos=await first('.scan-picture img').evaluate(img=>{
    const r=img.getBoundingClientRect()
    const h=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight)*img.naturalHeight
    return [r.left+r.width/2,r.top+(r.height-h)/2+h*403.5/840]
  })
  await p.touchscreen.tap(...pos)
  await pace()
  assert.equal(await read(()=>document.activeElement.id),'scan-1-price')
  await band(1)
  await read(()=>mn.scanOp(0,0,'remove'))
  await read(()=>mn.inspect(0,1,'price'))
  await band(2)
  await read(()=>mn.scanOp(0,0,'add'))
  await read(()=>mn.inspect(0,current().p.draft.shots[0].rows.length-1,'en'))
  assert.equal(await p.locator('.scan-picture .paper-band').count(),0)
  const res=await read(()=>{
    const shot={}
    scanMoney.read(shot,[{text:'SGD',confidence:1,imageBand:[.02,.04]},
      {text:'Soup $3',confidence:1,imageBand:[.4,.43]},
      {text:'Tea $2',confidence:.34,imageBand:[.7,.69]},
      {text:'Cake $6',confidence:1,imageBand:[-1,3]}])
    return shot.rows.map(r=>[r.en,r.price,r.imageBand||null])
  })
  assert.deepEqual(res,[['Soup',3,[.4,.43]],['Tea',null,null],['Cake',6,null]])
  assert.deepEqual(errors,[])
  console.log('PASS photo sync, keyboard, line selection, modal return, rotation, insert/remove, invalid data and price confidence')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
