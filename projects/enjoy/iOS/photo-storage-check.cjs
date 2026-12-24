// Real browser quota and IndexedDB. Only the database failure is injected.
// Each check owns its storage area; no pre-existing records are read or removed.
const {webkit,chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync,readdirSync}=require('node:fs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const dir=join(process.argv[2],'V2')
const chrome=process.argv.includes('--chrome')
;(async()=>{
  const browser=await (chrome?chromium.launch({channel:'chrome'}):webkit.launch({executablePath:process.env.WEBKIT_BIN}))
  try{
    const p=await browser.newPage({locale:'zh-CN',viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',offline:true})
    p.setDefaultTimeout(7000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('external')})
    const read=(fn,v)=>p.evaluate(fn,v)
    const tap=name=>p.getByRole('button',{name,exact:true}).first().tap()
    const move=async accept=>{
      p.once('dialog',d=>accept?d.accept():d.dismiss())
      await tap('整理照片并重试')
      await p.waitForFunction(()=>!privatePhotos.busy)
    }
    await p.goto(pathToFileURL(join(dir,'index.html')).href)
    const album=readdirSync(join(dir,'images')).filter(n=>/^menu-.*\.jpg$/.test(n)).slice(0,32)
      .map(n=>'data:image/jpeg;base64,'+readFileSync(join(dir,'images',n)).toString('base64'))
    assert(album.length>=8)
    const before=await read(photos=>{
      const photo=photos[0]
      s.meals.push({id:'first',date:'2026-03-01',items:[],photo})
      save()
      const start=localStorage.getItem(key)
      const size=photos.reduce((sum,p)=>sum+p.length,0)
      for(let i=0;i<Math.ceil(7200000/size);i++){
        for(const [j,photo] of photos.entries())s.meals.push({id:i+'-'+j,date:'2026-04-10',items:[],photo})
      }
      return {saved:save(),start,size:s.meals.length}
    },album)
    assert.equal(before.saved,false)
    await move(false)
    assert.equal(await read(()=>localStorage.getItem(key)),before.start)
    await read(()=>{
      window.original=IDBObjectStore.prototype.add
      let count=0
      IDBObjectStore.prototype.add=function(...args){
        if(++count===3)throw new DOMException('insufficient space','QuotaExceededError')
        return original.apply(this,args)
      }
    })
    await move(true)
    assert.equal(await read(()=>localStorage.getItem(key)),before.start)
    assert.equal(await read(()=>privatePhotos.bytes),0)
    await read(()=>{IDBObjectStore.prototype.add=original;save()})
    await move(true)
    assert.equal(await p.isVisible('#storage-warning'),false)
    const stored=await read(()=>localStorage.getItem(key))
    assert(stored.length<before.start.length+before.size*300)
    assert(!stored.includes('base64,'))
    await p.reload()
    await p.locator('.premiere-actions').first().waitFor()
    assert.equal(await read(()=>storageBlocked),false)
    assert.equal(await read(()=>s.meals.length),before.size)
    assert(await read(photos=>s.meals.every((m,i)=>m.photo===photos[i?(i-1)%photos.length:0]),album))
    assert.equal(await read(()=>personalRecords({meals:true,photos:false}).meals[0].photo),undefined)
    assert.equal(await read(()=>personalRecords({meals:true,photos:true}).meals[0].photo),album[0])
    const count=()=>read(()=>new Promise(resolve=>{
      const db=indexedDB.open(key+'.meal-photos',1)
      db.onsuccess=()=>{
        const req=db.result.transaction('photos').objectStore('photos').count()
        req.onsuccess=()=>{resolve(req.result);db.result.close()}
      }
    }))
    assert.equal(await count(),new Set(album).size)
    await read(()=>{s.meals=s.meals.slice(0,1);save()})
    assert.equal(await count(),1)
    const healthy=await read(()=>localStorage.getItem(key))
    await read(()=>new Promise(resolve=>{
      const db=indexedDB.open(key+'.meal-photos',1)
      db.onsuccess=()=>{
        const tx=db.result.transaction('photos','readwrite')
        tx.objectStore('photos').clear()
        tx.oncomplete=()=>{db.result.close();resolve()}
      }
    }))
    await p.reload()
    await p.locator('#storage-warning').waitFor()
    assert.equal(await read(()=>storageBlocked),true)
    assert.equal(await read(()=>localStorage.getItem(key)),healthy)
    assert.deepEqual(errors,[])
    console.log('PASS',chrome?'Chrome':'WebKit',before.size,'records,',new Set(album).size,'distinct JPEGs, actual quota, cancel, rollback, lossless reload, export, cleanup, missing asset protection')
  }finally{await browser.close()}
})().catch(e=>{console.error(e.name,e.message.slice(0,320),e.stack?.split('\n').find(l=>l.includes('.cjs:')));process.exitCode=1})
