const {webkit} = require('playwright')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {execFileSync} = require('node:child_process')
const path = require('node:path')
const bundle = process.argv[2], out = process.argv[3]
const info = key => execFileSync('plutil',['-extract',key,'raw',path.join(bundle,'Info.plist')],{encoding:'utf8'}).trim()
const meta = {version:info('CFBundleShortVersionString'),build:info('CFBundleVersion')}
;(async()=>{
  assert.equal(info('UILaunchScreen.UIColorName'),'LaunchBackground')
  // SwiftPM embeds Maps 3D as a dynamic framework. Catch a missing search
  // path before install, including on builds without any Google credentials.
  const executable=path.join(bundle,info('CFBundleExecutable'))
  const linked=execFileSync('otool',['-L',executable],{encoding:'utf8'})
  if(linked.includes('@rpath/GoogleMaps3D.framework/GoogleMaps3D')){
    const commands=execFileSync('otool',['-l',executable],{encoding:'utf8'})
    assert.match(commands,/path @executable_path\/Frameworks \(offset /)
    assert(require('node:fs').existsSync(path.join(bundle,'Frameworks/GoogleMaps3D.framework/GoogleMaps3D')))
  }
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    for (const zh of [true,false]) {
      const width=zh?390:320
      const p=await browser.newPage({locale:zh?'zh-CN':'en-US',viewport:{width,height:zh?844:568},hasTouch:true,reducedMotion:zh?'no-preference':'reduce'})
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      p.setDefaultTimeout(5000)
      await p.addInitScript(meta=>{
        window.enjoyApp=meta
        window.eventsQA=[]
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}})
        window.webkit={messageHandlers:{enjoyMedia:{postMessage:async msg=>{
          eventsQA.push(msg)
          if(msg.action==='discoveryLocation') throw Error('undetermined')
          return msg.action!=='share'
        }}}}
      },meta)
      const shot=async label=>{
        await p.waitForTimeout(350)
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if(out)await p.screenshot({path:path.join(out,label+width+'.png')})
      }
      const tap=(cn,en)=>p.getByText(zh?cn:en,{exact:true}).first().tap()
      const back=()=>p.getByRole('button',{name:zh?'返回':'Back',exact:true}).tap()
      await p.goto(pathToFileURL(path.join(bundle,'V2/index.html')).href)
      await p.waitForFunction(()=>eventsQA.some(m=>m.action==='firstFrame'))
      assert.deepEqual(await p.evaluate(()=>eventsQA.filter(m=>m.action==='discoveryLocation').map(m=>m.prompt)),[])
      await p.locator('.tonight-top button').first().tap()
      await p.getByRole('button',{name:zh?'筛选 · 新加坡':'Filters · Singapore',exact:true}).tap()
      await tap('使用当前位置','Use my location')
      assert.equal(await p.evaluate(()=>eventsQA.at(-1).prompt),true)
      await back()
      await back()
      await tap('我的','Me')
      await tap('设置与隐私','Settings & privacy')
      await shot('settings')
      assert.match(await p.innerText('.brand-row'), /悟空造物/)
      assert.equal(await p.innerText('.brand-version'), meta.version)
      await tap('关于 ENJOY','About ENJOY')
      await shot('about')
      assert((await p.innerText('.about-brand')).includes(meta.version+' ('+meta.build+')'))
      assert(await p.locator('.about-brand img').evaluate(el=>el.naturalWidth>0))
      assert.match(await p.innerText('.about-brand'), /悟空造物/)
      await tap('版本与更新','App updates')
      await shot('updates')
      const latest = p.locator('.release-notes').first()
      assert((await latest.locator('p').innerText()).length > 0)
      assert(await latest.locator('li').count() > 0)
      const versions = await p.locator('.release-notes header b').allTextContents()
      assert.equal(new Set(versions).size, versions.length)
      assert.equal(await p.locator('.release-history').count(), versions.length > 1 ? 1 : 0)
      await back()
      assert.equal(await p.evaluate(()=>current().id),'M08')
      await tap('数据与权限','Data & permissions')
      await shot('permissions')
      await tap('打开系统设置','Open iPhone Settings')
      assert.equal(await p.evaluate(()=>eventsQA.at(-1).action),'appSettings')
      await back()
      await tap('意见反馈','Feedback')
      assert(await p.isDisabled('#feedback-copy'))
      await p.fill('#feedback-text','  QA feedback  ')
      await p.tap('#feedback-copy')
      const copied = await p.evaluate(()=>window.copied)
      assert(copied.endsWith('\n\nQA feedback'))
      assert(copied.includes(meta.version+' ('+meta.build+')'))
      assert.equal(await p.evaluate(()=>eventsQA.some(x=>x.action==='share')),false)
      assert.equal(await p.inputValue('#feedback-text'),'  QA feedback  ')
      assert(await p.isEnabled('#feedback-copy'))
      assert(!await p.evaluate(()=>localStorage.getItem(key).includes('QA feedback')))
      assert.deepEqual(errors,[])
      await p.close()
    }
    console.log('PASS launch, settings, build metadata, permissions, feedback privacy and cancellation')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
