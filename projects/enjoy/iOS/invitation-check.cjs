// Run against an ENJOY.app or an offline preview. No recipients or real clipboard.
const {webkit,chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const source=resolve(process.argv[2]),preview=source.endsWith('.html')
;(async()=>{
  const b=process.argv.includes('--chrome')?await chromium.launch({channel:'chrome'}):
    await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const p=await b.newPage({offline:true,locale:'zh-SG',reducedMotion:'reduce',hasTouch:true,
    viewport:preview?{width:1440,height:1024}:{width:375,height:667}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  p.setDefaultTimeout(6000)
  try{
    await p.clock.setFixedTime(new Date('2026-12-21T09:30:00Z'))
    if(preview){
      await p.goto(pathToFileURL(source).href+'#Host')
      await p.locator('.case.ready').waitFor()
    }else{
      await p.goto(pathToFileURL(join(source,'V2/index.html')).href)
      await p.evaluate(()=>root('H01',{focus:'gallery'},0))
      await p.locator('.premiere-action').first().tap()
      await p.getByRole('button',{name:'晚餐',exact:true}).tap()
      await p.locator('.salon-menu-item').first().tap()
      await p.locator('.tasting-dock .primary').tap()
      await p.locator('.host-veg .more').tap()
    }
    const frame=preview?p.frameLocator('#webview'):p
    const q=sel=>frame.locator(sel).first(),tap=sel=>q(sel).click()
    const run=(fn,arg)=>q('body').evaluate(fn,arg)
    await q('.host-plan').waitFor()
    const original=await run(()=>JSON.stringify(current().p.draft))
    await tap('.host-guest')
    await q('.guest-actions').waitFor()
    const cover=preview?null:'data:image/jpeg;base64,'+fs.readFileSync(join(source,'V2/images/salon-invitation.jpg'),'base64')
    await run((_,cover)=>{
      window.calls=[]
      window.painted=[]
      const paint=CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        if(this.canvas.width===1080)painted.push(text)
        return paint.call(this,text,...args)
      }
      if(cover){
        window.webkit={messageHandlers:{enjoyMedia:{postMessage:async data=>{
          if(data.action==='invitationCover')return cover
          if(data.action.endsWith('Invitation')){
            calls.push(data)
            return data.action==='saveInvitation'?(window.denied?'denied':true):false
          }
        }}}}
      }else{
        Object.defineProperty(navigator,'canShare',{value:()=>!window.unsupported})
        Object.defineProperty(navigator,'share',{value:async data=>{
          calls.push({file:data.files[0],keys:Object.keys(data)})
          throw new DOMException('Cancelled','AbortError')
        }})
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}})
      }
    },cover)
    const ready=()=>q('.guest-share:enabled').waitFor()
    for(const lang of ['zh','en']){
      if(lang==='en')await tap('.guest-language')
      await run(()=>{painted.length=0;calls.length=0})
      await tap('.guest-share')
      await ready()
      assert.equal(await run(()=>calls.length),1)
      assert.equal(await run(()=>picker.open||document.querySelector('#notice').classList.contains('show')),false)
      const copy=await run(()=>painted.join(' '))
      assert.match(copy,lang==='zh'?/诚\s*邀[\s\S]*Odette[\s\S]*以餐厅确认为准/:/An invitation to dine[\s\S]*Odette[\s\S]*Subject to confirmation/)
      assert.match(copy,/19:00[\s\S]*Andrew/)
      assert.doesNotMatch(copy,/素食|vegetarian|budget|S\$|2888|分享|保存|Save image|Share/i)
      let jpeg
      if(preview){
        assert.deepEqual(await run(()=>calls[0].keys),['files'])
        const [download]=await Promise.all([p.waitForEvent('download'),tap('.guest-save')])
        assert.equal(download.suggestedFilename(),'ENJOY-Odette-'+lang+'.jpg')
        jpeg=fs.readFileSync(await download.path())
        const shared=await run(()=>new Promise(resolve=>{
          const reader=new FileReader()
          reader.onload=()=>resolve(reader.result)
          reader.readAsDataURL(calls[0].file)
        }))
        assert(jpeg.equals(Buffer.from(shared.split(',')[1],'base64')))
      }else{
        await tap('.guest-save')
        await ready()
        assert.deepEqual(await run(()=>calls.map(c=>Object.keys(c).sort())),[['action','photo','title'],['action','photo']])
        assert.deepEqual(await run(()=>calls.map(c=>c.action)),['shareInvitation','saveInvitation'])
        assert(await run(()=>calls[0].photo===calls[1].photo))
        assert.match(await q('#notice').innerText(),/已保存到相册/)
        jpeg=Buffer.from((await run(()=>calls[0].photo)).split(',')[1],'base64')
      }
      assert.deepEqual(await run(async(_,bytes)=>{
        const img=new Image()
        img.src='data:image/jpeg;base64,'+bytes
        await img.decode()
        return [img.naturalWidth,img.naturalHeight]
      },jpeg.toString('base64')),[1080,1920])
    }
    if(preview){
      await run(()=>{window.unsupported=true})
      await tap('.guest-share')
      await tap('#picker .line')
      assert.match(await run(()=>window.copied),/An invitation to dine[\s\S]*Subject to confirmation/)
      assert.doesNotMatch(await run(()=>window.copied),/2888|budget|vegetarian|6 guests|S\$/i)
    }else{
      await run(()=>{window.denied=true})
      await tap('.guest-save')
      await ready()
      assert.match(await q('#notice').innerText(),/请允许 ENJOY 添加照片/)
    }
    await tap('.guest-invite header button:last-child')
    await q('.host-plan').waitFor()
    assert.equal(await run(()=>JSON.stringify(current().p.draft)),original)
    assert.deepEqual(errors,[])
    console.log('PASS bilingual invitation, guest privacy, share cancellation, identical JPEG, draft preserved,',
      preview?'browser download & copy fallback':'native bridge payload & permission denial')
  }finally{await b.close()}
})().catch(e=>{console.error(e.stack?.slice(0,800));process.exitCode=1})
