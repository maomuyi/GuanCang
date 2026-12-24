// Re-render, return and disclosure paths where the old counter can disappear.
// node journal-figures-check.cjs /path/to/ENJOY.app
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const page=await browser.newPage({locale:'zh-SG',isMobile:true,hasTouch:true,offline:true,
      viewport:{width:402,height:1024},reducedMotion:'no-preference'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(4500)
    await page.clock.setFixedTime(new Date('2026-12-17T11:30:00Z'))
    await page.addInitScript(()=>{window.enjoyRehearsal=true})
    await page.goto(pathToFileURL(resolve(process.argv[2],'V2/index.html')).href)
    const press=css=>page.locator(css).first().tap()
    const tap=name=>page.getByRole('button',{name,exact:true}).first().tap()
    // Collect real transition starts, including fast feedback on single-digit totals.
    await page.evaluate(()=>{
      window.figuresSeen=[]
      new MutationObserver(records=>{
        for(const r of records) for(const el of r.addedNodes){
          if(el.nodeName!=='ENJOY-FIGURE')continue
          const key=r.target.dataset.figureKey || r.target.className
          figuresSeen.push([key,el.dataset.figure,r.target.textContent])
        }
      }).observe(document.body,{childList:true,subtree:true})
    })
    const clear=()=>page.evaluate(()=>{figuresSeen.length=0})
    const seen=async(suffix,mode,value)=>{
      const events=await page.evaluate(()=>figuresSeen)
      assert(events.some(([k,m,v])=>k.endsWith(suffix) && mode===m && v===value),
        JSON.stringify({suffix,mode,value,events}))
    }
    await tap('食旅星图')
    await tap('月度与年度回顾')
    await page.locator('.jgrid enjoy-figure').first().waitFor({state:'detached'})
    await clear()
    await tap('月度')
    assert.deepEqual(await page.locator('.jgrid strong').allTextContents(),['3','3','1'])
    await seen('summary-0','count','3')
    assert(!await page.evaluate(()=>figuresSeen.some(([key])=>key==='summary-2')),'unchanged city total replayed')

    await tap('返回')
    await tap('想吃')
    await press('.saved-list')
    const remove=async()=>{
      await page.locator('.saved-entry').first().getByRole('button',{name:/更多操作/}).tap()
      await page.getByText('从清单移除',{exact:true}).first().tap()
    }
    await remove()
    await clear()
    await remove()
    assert.equal(await page.locator('.poster-meta button').count(),0)
    await seen('-stores','count','0')
    await tap('撤销')
    assert.equal(await page.locator('.poster-meta button').count(),2)
    await seen('-stores','count','1')

    await tap('返回')
    await tap('计划')
    await press('.plan-venue')
    await tap('增加人数')
    await tap('推迟半小时')
    await clear()
    await tap('保存计划')
    await seen('plan-party-size','slide','3')
    assert.equal(await page.locator('.visit-plan time').first().textContent(),'19:00')

    await tap('发现')
    await press('.feed-post .post-tile')
    await page.locator('.post-detail').waitFor()
    await press('.feed-like')
    const likes=await page.locator('.feed-like .reaction-count').first().textContent()
    await clear()
    await tap('返回')
    const key=await page.locator('.feed-like .reaction-count').first().getAttribute('data-figure-key')
    await seen(key,'pop',likes)

    await tap('我的')
    await press('.recent-meal')
    await tap('编辑')
    await page.locator('#paid-value').fill('36')
    await tap('保存修改')
    await seen(await page.locator('.visit-paid b').getAttribute('data-figure-key'),'slide','$36.00')
    await tap('返回')
    await page.getByText('设置与隐私',{exact:true}).tap()
    await page.getByText('数据与权限',{exact:true}).tap()
    await press('.export-records summary')
    const size=page.locator('.file-size')
    await size.waitFor({state:'visible'})
    await size.scrollIntoViewIfNeeded()
    const old=await size.textContent()
    await clear()
    await page.getByLabel('用餐记录和评价',{exact:true}).uncheck()
    const current=await size.textContent()
    assert.notEqual(current,old)
    await seen('file-size',current.split(' ')[1]===old.split(' ')[1]?'count':'blur',current)
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.getByLabel('用餐记录和评价',{exact:true}).check()
    assert.equal(await size.textContent(),old)
    assert.equal(await page.locator('enjoy-figure').count(),0)
    assert.deepEqual(errors,[])
    console.log('PASS monthly recap, last-list-row removal and undo, plans, detail return, payment and export size')
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
