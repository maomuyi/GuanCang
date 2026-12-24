const {webkit}=require('playwright'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const out=process.argv[3],record=!!process.env.ENJOY_RECORD
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    const size={width:390,height:844}
    const p=await browser.newPage({hasTouch:true,locale:'zh-CN',viewport:size,...(record?{recordVideo:{dir:out,size}}:{})})
    const errors=[]
    p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
    p.setDefaultTimeout(3400)
    await p.addInitScript(()=>window.enjoyRehearsal=true)
    const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const txt=name=>p.getByText(name,{exact:true}).first().tap()
    const shot=async label=>{
      await p.waitForTimeout(350)
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label)
      if(out) await p.screenshot({path:out+'/'+label+'.png'})
      if(record)await p.waitForTimeout(1230)
      console.log(label)
    }
    await p.goto(pathToFileURL(process.argv[2]+'/V2/index.html').href)
    await p.evaluate(() => go('D01', {store:'bay'}))
    await txt('详情')
    await shot('01-details')
    if(!record) {
      await txt('安排用餐')
      await p.getByLabel('同行人',{exact:true}).fill('周周')
      await shot('11-plan')
      await txt('门店详情与路线')
      await txt('返回用餐计划')
      assert.equal(await p.getByLabel('同行人',{exact:true}).inputValue(),'周周')
      await tap('返回')
    }
    await txt('点什么')
    await txt('海鲜叻沙')
    await shot('02-dish')
    if(!record){
      await txt('帮我问店员')
      assert.match(await p.locator('.phrase-context').innerText(),/海鲜叻沙/)
      await tap('返回')
    }
    await tap('同菜比一比')
    await shot('03-compare')
    if(!record){
      await tap('看这道菜')
      assert.equal(await p.evaluate(()=>current().id),'D03')
      await tap('同菜比一比')
    }
    await tap('返回')
    await tap('加入这一桌')
    await p.locator('.table-receipt').tap()
    await p.locator('#picker .cart-review').tap()
    await p.locator('.d-total').tap()
    await shot('04-cost')
    await txt('调整本桌收费与汇率')
    if(!record) {
      await p.locator('#dn-service').fill('-1')
      await txt('重新计算')
      assert.equal(await p.locator('.amount-error').count(),1)
      assert(await p.locator('#dn-service').evaluate(el=>!el.validity.valid))
    }
    await p.locator('#dn-service').fill('10')
    assert.equal(await p.locator('.amount-error').count(),0)
    await p.locator('#dn-tax').fill('9')
    assert.match(await p.locator('.charge-apply output').innerText(),/16[.]79/)
    await shot('05-fees')
    await txt('重新计算')
    await shot('06-total')
    assert.match(await p.locator('.cost-overview').innerText(),/8[.]40/)
    const unknownEnergy=async()=>{
      assert.match(await p.innerText('.intake-result .energy-value'),/^\s*—\s*kcal\s*$/)
      const result=await p.innerText('.intake-result')
      assert.match(result,/营养数据不足/)
      assert.match(result,/热量未计入 · 海鲜叻沙/)
      assert.doesNotMatch(result,/\d+([.]\d+)?\s*kcal/)
    }
    await unknownEnergy()
    await tap('我的摄入')
    const portion=p.locator('#dn-portion0')
    if(!record){
      await portion.fill('2')
      await tap('更新个人估算')
      assert(await portion.evaluate(el=>!el.validity.valid))
    }
    await portion.fill('0.5')
    await tap('更新个人估算')
    // Editing intake is allowed, but a fraction cannot make an unknown serving measurable.
    await unknownEnergy()
    if(!record){
      await tap('整桌')
      await unknownEnergy()
      await tap('我的摄入')
      assert.equal(await portion.inputValue(),'0.5')
      await txt('调整本桌收费与汇率')
      await p.locator('#dn-included').check()
      await tap('更新个人估算')
      assert(await p.locator('#dn-included').isChecked())
      assert.match(await p.locator('.charge-apply output').innerText(),/15[.]40/)
      await txt('调整本桌收费与汇率')
    }
    await p.waitForTimeout(1000)
    await shot('07-nutrition')
    await tap('返回')
    await txt('给店员看')
    await tap('沟通')
    await shot('08-talk')
    await p.locator('#dn-phrase').fill('我对虾过敏')
    await txt('查看双语表达')
    if(!record){
      await p.locator('#dn-phrase').fill('少辣')
      assert.equal(await p.locator('.phrase-result').count(),0)
      await p.locator('#dn-phrase').fill('我对虾过敏')
      await txt('查看双语表达')
    }
    await shot('09-phrase')
    await txt('加入店员展示')
    await shot('10-staff')
    if(!record){
      await tap('沟通')
      await p.locator('#dn-phrase').fill('我对虾过敏')
      await txt('查看双语表达')
      await txt('加入店员展示')
      assert.equal((await p.locator('#staff-message').innerText()).split('shrimp').length,2)
      await tap('返回')
      assert.equal(await p.evaluate(()=>current().id),'T01')
    }
    assert.deepEqual(errors,[])
    await p.close()
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
