const { webkit } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')

;(async () => {
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const page = await browser.newPage({locale:'zh-CN', viewport:{width:390,height:844},hasTouch:true})
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.setDefaultTimeout(3000)
    // Drive native callback states independently of device permissions and microphone hardware.
    await page.addInitScript(() => {
      window.audioEvents = []
      window.webkit ??= {}
      window.webkit.messageHandlers ??= {}
      window.webkit.messageHandlers.enjoyMedia = {async postMessage(message) {
        window.audioEvents.push(message)
      }}
    })
    await page.goto(pathToFileURL(path.join(process.argv[2],'V2/index.html')).href)
    const run = fn => page.evaluate(fn)
    const tap = name => page.getByRole('button',{name,exact:true}).first().tap()
    const speech = (id,state,text) => page.evaluate(args=>enjoySpeech(...args), [id,state,text])
    const open = async () => {
      const before = await run(()=>audioEvents.length)
      await tap('AI 助手')
      await page.locator('#assistant').waitFor()
      assert.equal(await run(()=>audioEvents.length),before)
      await tap('语音输入')
      const event = await run(()=>audioEvents.at(-1))
      assert.equal(event.mode,'start')
      return event.token
    }
    const input = page.locator('#dn-question')
    const old = await open()
    await speech(old,'listening')
    assert.equal(await input.getAttribute('placeholder'),'我在听…')
    if (process.argv[3]) {
      await page.waitForTimeout(480)
      await page.screenshot({path:path.join(process.argv[3],'listening.png')})
    }
    await speech(old,'partial','多人')
    await input.tap()
    assert(await input.evaluate(el=>el===document.activeElement))
    assert.equal(await run(()=>audioEvents.at(-1).mode),'stop')
    await speech(old,'final','多人点菜')
    assert.equal(await input.inputValue(),'多人')
    await input.fill('我上次吃了什么')
    await tap('发送')
    assert.match(await page.innerText('.ai-log'),/还没有匹配/)
    await input.fill('附近 3 公里营业中的海鲜餐厅')
    await tap('发送')
    assert.match(await page.innerText('.ai-place'), /珍宝海鲜/)
    if (process.argv[3]) {
      await page.waitForTimeout(340)
      await page.screenshot({path:path.join(process.argv[3],'answer.png')})
    }
    await tap('语音输入')
    const token = await run(()=>audioEvents.at(-1).token)
    await speech(token,'denied')
    assert.match(await page.innerText('.ai-hint'),/麦克风/)
    await tap('关闭助手')
    await speech(token,'final','开始点菜')
    assert.equal(await run(()=>picker.open || assistant.open),false)
    const group = await open()
    await speech(group,'final','我们三个人在南岸小馆一起点菜')
    assert.deepEqual(await run(()=>[current().id,table().store,table().count]),['C01','bay',3])
    await tap('回首页')
    const record = await open()
    await speech(record,'listening')
    await speech(record,'partial','帮我记一顿')
    await page.waitForFunction(()=>current().id==='S02')
    assert.equal(await run(()=>s.meals.length),0)
    await tap('回首页')
    const order = await open()
    await speech(order,'idle')
    await input.tap()
    await input.fill('在南岸小馆开始点菜，预算60新币')
    await input.press('Enter')
    assert.deepEqual(await run(()=>[current().id,table().budget]),['D01',60])
    await tap('回首页')
    const closing = await open()
    await speech(closing,'listening')
    await page.touchscreen.tap(165,245)
    assert.equal(await run(()=>assistant.open),false)
    assert.equal(await run(()=>audioEvents.at(-1).mode),'stop')
    await speech(closing,'final','记一顿')
    assert.equal(await run(()=>current().id),'H01')
    await run(()=>root('F01'))
    await open()
    await run(()=>back())
    assert.equal(await run(()=>current().id),'F01')
    assert.deepEqual(errors,[])
    console.log('PASS assistant voice callback lifecycle, text, focus, cancellation, shared table, journal, order and tab restoration')
  } finally { await browser.close() }
})().catch(err=>{console.error(err);process.exitCode=1})
