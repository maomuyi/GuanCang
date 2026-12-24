// Exercise the app and preview journal bootstrap with an in-memory device store.
const assert=require('node:assert/strict')
const {readFileSync,existsSync}=require('node:fs')
const {resolve}=require('node:path')
const vm=require('node:vm')
const v2=resolve(process.argv[2]||resolve(__dirname,'../..'),'V2')
const atlas=readFileSync(resolve(__dirname,'atlas.js'),'utf8')
const scripts=['rehearsal','private-photos','core','calories','menu','catalog','personal']
  .map(name=>resolve(v2,name+'.js')).map(file=>new vm.Script(readFileSync(file,'utf8'),{filename:file}))
function launch(flags,records=new Map()){
  const el={addEventListener(){}}
  const context=vm.createContext({
    ...flags,addEventListener(){},navigator:{language:'zh-SG'},location:{protocol:'file:'},
    document:{addEventListener(){},querySelector:()=>el,getElementById:()=>el},
    localStorage:{getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value)},
    localPlanDay:()=> '2026-12-24',
    foodPhotos:require(resolve(v2,'food-photos.js')),singaporeMenus:require(resolve(v2,'sg-catalog.js')),
    dishArt:require(resolve(v2,'dish-art.js'))
  })
  context.window=context
  for(const script of scripts){
    script.runInContext(context)
    if(script===scripts[0]&&flags.frameElement)vm.runInContext(atlas,context)
  }
  return vm.runInContext('rehearsal?.populate();({key,s,save,storageBlocked})',context)
}

const standard={enjoyRehearsal:true}
const demo={...standard,enjoyAtlas:true}
const preview={...standard,frameElement:{id:'webview'}}
const records=new Map()
const personal=launch({},records)
assert.equal(personal.key,'enjoy.review.v2')
assert.equal(personal.s.meals.length,0)
personal.s.user='personal'
assert(personal.save())
const old=launch(standard,records)
assert.equal(old.key,'enjoy.rehearsal.v2')
assert.equal(old.s.meals.length,6)
assert(old.save())
const before=[...records]
const app=launch(demo,records)
assert.equal(app.key,'enjoy.rehearsal.atlas.v2')
assert.equal(app.s.meals.length,13)
assert.equal(new Set(app.s.meals.map(m=>m.store||m.place)).size,11)
assert.equal(new Set(app.s.meals.map(m=>m.city)).size,6)
assert.equal(app.s.meals[0].city,'广州')
assert.equal(app.s.meals.filter(m=>m.place==='榕荫茶楼').length,2)
for(const meal of app.s.meals.filter(m=>!m.store))
  for(const item of meal.items)assert(existsSync(resolve(v2,item.img)),item.img)
const web=launch(preview)
assert.equal(web.key,app.key)
const journal=state=>JSON.stringify(state.s.meals.map(({id,party,...meal})=>meal))
assert.equal(journal(web),journal(app))
assert.equal(launch({...standard,frameElement:{id:'example'}}).s.meals.length,6)
app.s.meals.length=0
assert(app.save())
assert.equal(launch(demo,records).s.meals.length,0)
assert.equal(launch(preview,records).s.meals.length,0)
assert.equal(launch(standard,records).s.meals.length,6)
assert.equal(launch({},records).s.user,'personal')
for(const [key,value] of before)assert.equal(records.get(key),value)
const bad=launch(demo,new Map([[app.key,'{']]))
assert.equal(bad.storageBlocked,true)
assert.equal(bad.s.meals.length,0)
console.log('PASS matching six-city app and HTML journals, 13 meals, 11 venues, isolated profiles, empty and unreadable libraries')
