// Isolated WebKit sessions. No device clock changes or personal records.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const url=pathToFileURL(join(process.argv[2]||__dirname,'V2/index.html')).href
const cases=[
  ['morning','03-03T08','sg',/午餐想吃什么/,/今天午餐/],
  ['weekend','03-07T09','sg',/周末午餐/,/今天午餐/],
  ['noon','03-03T12','sg',/晚餐需要包间/,/今晚四位/],
  ['afternoon','03-03T15','sg',/今晚去哪吃/,/今晚两位/],
  ['winter','12-21T17','sg',/明晚在哪儿聚/,/明晚六位/],
  ['late','03-03T23','sg',/明天午餐去哪吃/,/明天午餐/],
  ['overnight','03-03T02','sg',/今天午餐/,/今天午餐/],
  ['regular','03-03T18','sg',/明晚想试试哪家/,/明晚两位/],
  ['saved','03-03T18','sg',/收藏的餐厅/,/Odette/],
  ['plan','03-03T18','sg',/今天的安排/,/19:00/,'L03'],
  ['table','03-03T18','sg',/加道菜/,/回到/,'T01'],
  ['spring','04-01T10','tokyo',/晚餐想吃什么/,/几位、想吃什么/,null],
  ['summer','07-01T13','tokyo',/今晚去哪吃/,/几位、想吃什么/,null],
  ['autumn','10-01T15','tokyo',/今晚去哪吃/,/几位、想吃什么/,null],
  ['snow','12-01T15','tokyo',/今晚去哪吃/,/几位、想吃什么/,null],
  ['kl','12-01T15','kl',/今晚去哪吃/,/几位、想吃什么/,null],
  ['english','03-03T12','sg',/dinner plans/,/four tonight/]
]
;(async()=>{
  const b=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  const errors=[]
  async function check([id,date,city,title,example,destination='advice']){
    const p=await b.newPage({viewport:{width:402,height:874},locale:id==='english'?'en-SG':'zh-SG',
      timezoneId:'America/New_York',isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'})
    p.setDefaultTimeout(3500)
    p.on('pageerror',e=>errors.push(e.message))
    try{
      await p.clock.setFixedTime(new Date('2026-'+date+':30:00+08:00'))
      await p.goto(url)
      await p.addStyleTag({path:join(__dirname,'tools/preview/insets.css')})
      await p.evaluate(([city,id])=>{
        s.city=city
        if(id==='regular'){s.meals.push({date:'2026-02-28',items:[]});s.favDishes.push('din-dumpling')}
        if(id==='saved')s.favStores.push('sg-odette-178957')
        if(id==='table')newTable('sg-odette-178957').countSet=true
        if(id==='plan')for(const time of ['17:00','20:00','19:00'])s.plans.push({
          id:time,date:'2026-03-03T'+time,store:'sg-odette-178957',count:2,party:[],people:'',table:''
        })
      },[city,id])
      await p.locator('#tabs button:nth-child(3)').tap()
      const c=p.locator('.plan-voice p'),line=await c.innerText()
      assert.match(await p.innerText('.voice-title'),title)
      assert.match(line,example)
      if(process.argv[3])await p.screenshot({path:join(process.argv[3],id+'.png')})
      if(!destination)assert.equal(await c.getAttribute('role'),null)
      if(destination){
        await c.tap()
        if(destination==='advice'){
          await p.locator('.advice-view').waitFor()
          await p.locator('.advice-history').tap()
          assert.equal((await p.innerText('.advisor-history .history-turn span')).trim(),line)
        }else{
          assert.equal(await p.evaluate(()=>current().id),destination)
          if(id==='plan')assert.equal(await p.evaluate(()=>current().p.plan),'19:00')
        }
      }
      console.log('PASS',id,line)
    }catch(e){errors.push([id,e.message.slice(0,180)])}finally{await p.close()}
  }
  try{
    for(let i=0;i<cases.length;i+=4)await Promise.all(cases.slice(i,i+4).map(check))
    assert.deepEqual(errors,[])
  }finally{await b.close()}
})()
