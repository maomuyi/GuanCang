// The public footprint image must be the only attachment sent. Use an isolated
// page, mock both share sheets and the clipboard, and inspect a local download.
const {webkit,chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const source=resolve(process.argv[2]),html=source.endsWith('.html')
;(async()=>{
  const browser=await (process.argv.includes('--chrome')?chromium.launch({channel:'chrome'}):
    webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const page=await browser.newPage({offline:true,locale:'zh-SG',reducedMotion:'reduce',
      viewport:html?{width:1440,height:944}:{width:390,height:844}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    await page.goto(pathToFileURL(html?source:join(source,'V2/index.html')).href)
    if(html)await page.locator('#hardware.ready').waitFor()
    const f=html?page.frameLocator('#webview'):page
    const run=fn=>f.locator('body').evaluate(fn)
    const jpeg=await run(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=1080;canvas.height=1440
      canvas.getContext('2d').fillText('ENJOY',40,40)
      window.publicMap={jpeg:canvas.toDataURL('image/jpeg',.94),title:'ENJOY',text:'2 cities',filename:'ENJOY-map.jpg'}
      window.exportMap=kind=>journalMapExport.send(kind,publicMap)
      window.sent=[]
      if(!window.enjoyPreviewBar)window.webkit={messageHandlers:{enjoyMedia:{postMessage:async payload=>{
        sent.push(payload)
        if(payload.action==='saveFootprint')return window.denied?'denied':true
        return false
      }}}}
      for(const [key,value] of Object.entries({
        canShare:()=>!window.unsupported,
        share:async payload=>{window.payload=payload;throw new DOMException('Cancelled','AbortError')},
        clipboard:{writeText:async text=>{window.copied=text}}
      }))Object.defineProperty(navigator,key,{value,configurable:true})
      return publicMap.jpeg
    })
    if(!html){
      await run(()=>Promise.all([exportMap('share'),exportMap('share')]))
      assert.deepEqual(await run(()=>sent),[{action:'shareFootprint',photo:jpeg,title:'ENJOY'}])
      await run(()=>exportMap('save'))
      assert.deepEqual(await run(()=>sent[1]),{action:'saveFootprint',photo:jpeg})
      assert.match(await f.locator('#notice').innerText(),/食旅星图已保存/)
      await run(()=>{window.denied=true;return exportMap('save')})
      assert.match(await f.locator('#notice').innerText(),/请允许 ENJOY 添加照片/)
      await run(()=>{window.enjoyPreviewBar=true})
    }
    await run(()=>exportMap('share'))
    assert(await run(()=>Object.keys(payload).join()==='files' && payload.files.length===1 &&
      payload.files[0].type==='image/jpeg' && !picker.open && !document.querySelector('#notice.show')))
    const [file]=await Promise.all([page.waitForEvent('download'),run(()=>exportMap('save'))])
    assert.equal(file.suggestedFilename(),'ENJOY-map.jpg')
    assert(readFileSync(await file.path()).equals(Buffer.from(jpeg.split(',')[1],'base64')))
    await run(()=>{window.unsupported=true;return exportMap('share')})
    assert.match(await f.locator('#picker h2').innerText(),/分享食旅星图/)
    await f.locator('#picker .line').filter({hasText:'复制文案'}).click()
    assert.equal(await run(()=>window.copied),'2 cities')
    assert.deepEqual(errors,[])
    console.log('PASS footprint-only JPEG, cancellation, browser download and copy'+(html?'':', mock iOS permissions, single request'))
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack?.slice(0,380));process.exitCode=1})
