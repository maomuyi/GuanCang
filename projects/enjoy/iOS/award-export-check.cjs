// WebKit / Chrome regression for the two export channels. No OS share sheet,
// clipboard or Photos access. The browser downloads one file in a test context.
const {webkit,chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {resolve,join}=require('node:path')
const source=resolve(process.argv[2]),html=source.endsWith('.html')
;(async()=>{
  const chrome=process.argv.includes('--chrome')
  const b=chrome?await chromium.launch({channel:'chrome'}):await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const p=await b.newPage({offline:true,locale:'zh-SG',reducedMotion:'reduce',hasTouch:true,
    viewport:html?{width:1440,height:944}:{width:390,height:844}})
  const errors=[]
  p.on('pageerror',error=>errors.push(error.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  try{
    await p.goto(pathToFileURL(html?source:join(source,'V2/index.html')).href)
    if(html)await p.locator('#hardware.ready').waitFor()
    const f=html?p.frameLocator('#webview'):p
    const run=(fn,arg)=>f.locator('body').evaluate(fn,arg)
    const bytes=await run(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=1080
      canvas.height=1440
      const jpeg=canvas.toDataURL('image/jpeg',.94)
      window.card={jpeg,title:'ENJOY',text:'A public achievement',filename:'ENJOY-medal.jpg'}
      window.sendCard=kind=>awardExport.send(kind,card)
      window.saved=[]
      window.shared=[]
      window.webkit={messageHandlers:{enjoyMedia:{postMessage:async payload=>{
        saved.push(payload)
        return payload.action==='saveAward'?(window.denied?'denied':true):false
      }}}}
      const mock=(key,value)=>Object.defineProperty(navigator,key,{configurable:true,value})
      mock('canShare',()=>!window.unsupported)
      mock('share',async payload=>{
        shared.push(payload)
        throw new DOMException('Cancelled','AbortError')
      })
      mock('clipboard',{writeText:async text=>{window.copied=text}})
      return jpeg.split(',')[1]
    })
    if(!html){
      await run(()=>Promise.all([sendCard('share'),sendCard('share')]))
      assert.deepEqual(await run(()=>saved.map(v=>v.action)),['shareAward'])
      assert(!await run(()=>picker.open||document.querySelector('#notice').classList.contains('show')))
      await run(()=>sendCard('save'))
      assert.deepEqual(await run(()=>saved.map(v=>Object.keys(v).sort())),[['action','photo','title'],['action','photo']])
      assert(await run(()=>saved.every(v=>v.photo===card.jpeg)&&saved[1].action==='saveAward'))
      assert.match(await f.locator('#notice').innerText(),/已保存到相册/)
      await run(()=>{window.denied=true;return sendCard('save')})
      assert.match(await f.locator('#notice').innerText(),/请允许 ENJOY 添加照片/)
      await f.locator('#notice button').click()
      assert.deepEqual(await run(()=>saved.at(-1)),{action:'appSettings'})
      await run(()=>{window.enjoyPreviewBar=true})
    }
    await run(()=>sendCard('share'))
    assert(!await run(()=>picker.open||document.querySelector('#notice').classList.contains('show')))
    assert.deepEqual(await run(()=>shared.map(payload=>Object.keys(payload))),[['files']])
    assert(await run(async()=>{
      const files=shared[0].files,read=new FileReader()
      if(files.length!==1||files[0].type!=='image/jpeg')return false
      return new Promise(resolve=>{
        read.onload=()=>resolve(read.result===card.jpeg)
        read.readAsDataURL(files[0])
      })
    }))
    const [download]=await Promise.all([p.waitForEvent('download'),run(()=>sendCard('save'))])
    assert.equal(download.suggestedFilename(),'ENJOY-medal.jpg')
    assert(readFileSync(await download.path()).equals(Buffer.from(bytes,'base64')))
    await run(()=>{window.unsupported=true;return sendCard('share')})
    assert.equal(await f.locator('#picker .line').count(),2)
    await f.locator('#picker .line').filter({hasText:'复制文案'}).click()
    assert.equal(await run(()=>window.copied),'A public achievement')
    assert.deepEqual(errors,[])
    console.log('PASS single award JPEG, cancellation, download, copy fallback'+(html?'':', native bridge, permission and reentry'))
  }finally{await b.close()}
})().catch(error=>{console.error(error.stack?.slice(0,800));process.exitCode=1})
