// Explicit paid test. Isolated WebKit profile, only the native HTTP transport is substituted.
const {webkit}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {homedir}=require('node:os')
const [app,out,flag]=process.argv.slice(2)
if(flag!=='--live') throw Error('Pass ENJOY.app path, output folder and --live for paid tests')
const token=readFileSync(homedir()+'/.config/enjoy/session','utf8').trim()
mkdirSync(out,{recursive:true})
;(async()=>{
  const browser=await webkit.launch()
  try{
    const p=await browser.newPage({locale:'zh-CN',hasTouch:true,viewport:{width:390,height:844}})
    p.setDefaultTimeout(5000)
    const failures=[]
    p.on('pageerror',e=>{console.error(e.message);failures.push(e.message)})
    p.on('dialog',d=>d.accept())
    await p.exposeFunction('cloud',async ({action,request})=>{
      if(action!=='enjoyCloud')throw Error('Unexpected bridge request')
      const r=await fetch('http://127.0.0.1:8436/',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(request)})
      const data=await r.json()
      console.log(request.action,r.status,data.model||data.error||data.kind||'')
      if(!r.ok)throw Error('Failed '+r.status)
      if(data.src){
        const cached=await fetch('http://127.0.0.1:8436/',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify(request)})
        const hit=await cached.json()
        assert(hit.src===data.src && !hit.model,'Expected the same cached image')
      }
      if(data.src)writeFileSync(out+'/'+request.dish.name_original.replace(/[^a-zA-Z0-9]/g,'_')+'.jpg',Buffer.from(data.src.split(',')[1],'base64'))
      return data
    })
    await p.addInitScript(()=>{window.enjoyCloud=true;window.webkit={messageHandlers:{enjoyMedia:{postMessage:m=>window.cloud(m)}}}})
    const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const shot=async name=>{await p.waitForTimeout(380);await p.screenshot({path:out+'/'+name+'.png'})}
    try{
      await p.goto(pathToFileURL(app+'/V2/index.html').href)
      await p.setContent('<main style="font:30px Georgia;color:#242c25;padding:60px;background:#fffbed;width:710px"><center>ENJOY TEST KITCHEN<h1>Lunch Menu</h1></center>'+
        [['Chicken Satay','10.00'],['Seafood Laksa','14.50'],['Iced Lemon Tea','4.00']].map(([n,x])=>'<p style="border-top:1px solid #999;padding:22px">'+n+'<span style="float:right">S$'+x+'</span></p>').join('')+'</main>')
      await p.locator('main').screenshot({path:out+'/menu.jpg',type:'jpeg',quality:95})
      await p.reload()
      await tap('食旅星图')
      await tap('记一顿')
      async function extract(text,label){
        await p.locator('#journal-sentence').fill(text)
        await tap('用千问整理')
        await p.locator('.journal-preview').waitFor({timeout:55000})
        console.log(await p.innerText('.journal-preview'))
        await shot(label)
        await tap('填入草稿')
      }
      await extract('昨晚7点和小白在海边食堂吃了烤鱼，实付32新币','meal')
      assert.deepEqual(await p.evaluate(()=>{const d=current().p.draft;return [d.place,d.companions,d.time,+d.paid,d.items[0]?.name]}),['海边食堂','小白','19:00',32,'烤鱼'])
      await tap('返回')
      await tap('计划')
      await tap('新建用餐计划')
      await p.locator('[type=datetime-local]').fill('2027-02-02T18:00')
      await extract('推迟半小时，改成三人，和小白去南岸小馆','change-plan')
      assert.deepEqual(await p.evaluate(()=>{const d=current().p.draft;return [d.store,d.date,d.count,d.people]}),['bay','2027-02-02T18:30',3,'小白'])
      await tap('回首页')
      await tap('拍菜单')
      await p.locator('.capture-actions input[multiple]').setInputFiles(out+'/menu.jpg')
      await tap('用千问识别菜单')
      await p.locator('.scan-summary').waitFor({timeout:100000})
      await shot('scan')
      const rows=await p.evaluate(()=>s.extraDishes.map(d=>[d.en,d.price]))
      console.log(rows)
      assert.deepEqual(rows,[['Chicken Satay',10],['Seafood Laksa',14.5],['Iced Lemon Tea',4]])
      for (const i of [0,1,2]){
        await p.locator('.m-sheet-image').nth(i).tap()
        await tap('生成 AI 菜图')
        await p.locator('.m-hero img').first().waitFor({timeout:100000})
        assert.match(await p.innerText('.m-gallery'),/AI 生成/)
        await shot('dish-'+i)
        await tap('返回')
      }
      await p.locator('.scan-art[data-ai] img').first().waitFor()
      await p.waitForFunction(()=>document.querySelectorAll('.scan-art[data-ai] img').length===3)
      await shot('illustrated')
      assert.deepEqual(failures,[])
      console.log('PASS real menu, dish images, journal and plan')
    }catch(e){await shot('failure');throw e}
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,500));process.exitCode=1})
