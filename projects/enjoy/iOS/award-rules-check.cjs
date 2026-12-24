// Node-only regression check for the journal's 60 achievements. No browser or storage.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const vm=require('node:vm')
const base=resolve(process.argv[2] || __dirname,'V2')
// Use a local noon so journal validation also works in non-Singapore time zones.
class FixedDate extends Date {
  constructor(...args){super(...(args.length ? args : [2026,11,22,12]))}
}
const s={lang:'zh',tables:[],people:[],meals:[],plans:[],lists:[],favStores:[],favDishes:[],messages:[],extraStores:[]}
let id=0
const ctx=vm.createContext({
  addEventListener(){},optionsDialog:{addEventListener(){}},document:{addEventListener(){}},
  Date:FixedDate,uid:()=>String(++id),pages:{},s,storageBlocked:false,enjoyRehearsal:true,defaultGuests:2,
  foodPhotos:require(resolve(base,'food-photos.js')),singaporeMenus:require(resolve(base,'sg-catalog.js')),
  dishArt:require(resolve(base,'dish-art.js')),
  t:(zh,en)=>s.lang==='en'?en:zh,localPlanDay:()=>'2026-12-22',
  table:id=>s.tables.find(a=>a.id===id),
})
ctx.window=ctx
const run=code=>vm.runInContext(code,ctx)
for(const name of ['rehearsal','calories','menu','catalog','personal','award-rules']){
  const file=resolve(base,name+'.js')
  vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file})
}
const rules=run(`
  const store=id=>sgGuide.byID.get(id) || s.extraStores.find(v=>v.id===id)
  const dish=id=>sgGuide.find(id)
  rehearsal.populate()
  awardRules
`)

const totals=()=>Object.fromEntries(rules.read().map(group=>[group.id,group.value]))
const medals=()=>rules.read().flatMap(group=>group.items)
const earned=()=>medals().filter(item=>item.earned)
const get=id=>medals().find(item=>item.id===id)

// The real demo journal is shared with the interactive prototype.
const initial=JSON.stringify(s)
assert.deepEqual(totals(),{places:5,meals:6,party:2,dishes:6,returns:2,cities:1,together:4,photos:6,notes:6,months:2})
assert.equal(earned().length,13)
assert.equal(get('places-1').date,'2026-11-04')
assert.equal(get('places-2').date,'2026-12-17')
assert.equal(get('returns-1').date,'2026-12-20')
assert.equal(get('meals-2').earned,false)
assert.equal(JSON.stringify(s),initial)

const ids=medals().map(m=>m.id)
assert.equal(new Set(ids).size,60)
for (s.lang of ['zh','en']) {
  const definitions=rules.read()
  assert.equal(definitions.length,10)
  assert.equal(new Set(medals().map(m=>m.name)).size,60)
  assert.deepEqual(medals().map(m=>m.id),ids)
  for (const group of definitions) {
    assert(group.title)
    assert.equal(group.items.length,6)
    for (const [i,item] of group.items.entries()) {
      assert.equal(item.id,group.id+'-'+(i+1))
      assert.equal(item.series,group.id)
      assert.equal(item.tier,i+1)
      assert.equal(item.value,group.value)
      assert.equal(item.earned,group.value>=item.target)
      assert(item.target>(group.items[i-1]?.target || 0))
      assert(item.rule.includes(String(item.target)))
      assert.equal(!!item.date,item.earned)
      assert.equal(/\p{Script=Han}/u.test(item.name),s.lang==='zh')
    }
  }
}
s.lang='zh'

// Drafts, planned visits, invalid dates, absent evidence and skipped dishes
// cannot manufacture meals or sharing rights.
const visit=(v={})=>({id:String(++id),date:'2026-09-22',items:[],...v})
s.tables=[{id:'ready',status:'ended',count:9},{id:'implicit',status:'ended',count:2},
  {id:'pair',status:'ended',count:2,countSet:true},{id:'draft',status:'draft',count:50}]
s.formDrafts=[{value:visit({store:'bay',count:50})}]
s.meals=[
  visit(),visit({count:50,place:'  ',note:' '}),
  visit({place:'Future',date:'2026-12-23'}),visit({place:'Future',date:'2027-01'}),
  visit({place:'Leap',date:'2026-02-29'}),visit({place:'Bad',date:'2026-13'}),
  visit({items:[{name:'Soup',qty:0},{name:'Bread',skip:true,photo:'private-photo',note:'private-note'}]}),
]
assert(Object.values(totals()).every(n=>n===0))
assert.equal(earned().length,0)

// Meal count overrides inferred counts. Never sum the names and profile IDs.
for (const [entry,size] of [
  [{},0],[{count:1},1],[{count:2.5},0],[{count:'1001'},0],[{count:true},0],
  [{table:'implicit'},0],[{table:'pair'},2],[{table:'ready'},9],[{table:'draft'},0],
  [{companions:' May，ｍａｙ、Lin； Chris , ',party:['A','A','B']},4],
  [{party:['A','B','A']},3],[{count:'3',table:'ready'},3],
  [{count:'',table:'implicit',companions:'Lin'},2],[{count:1,companions:'Lin'},1],
])assert.equal(rules.partySize(entry),size,JSON.stringify(entry))

// Parent-linked private menus count with their original branch. A second
// deliberately separate visit on the same day still counts as another meal.
s.extraStores=[{id:'alias',private:true,publicId:'bay'},{id:'private',private:true,privateParent:'bay'},
  {id:'unbound',private:true,scan:{target:'skip'}}]
s.meals=[
  visit({store:'bay',table:'ready',planId:'P',source:'Q',count:6}),
  visit({store:'alias'}), visit({store:'private'}),visit({store:'branch'}),visit({store:'unbound'}),
  visit({place:'Private Name',city:'新加坡'}), visit({place:' private   name ',city:'Singapore'}),
  visit({place:'Private Name',city:'Tokyo'}),
]
s.meals.push({...s.meals[0],count:20},...['table','planId','source'].map(k=>visit({[k]:s.meals[0][k],store:'din',count:100})))
assert.deepEqual(totals(),{places:4,meals:8,party:6,dishes:0,returns:3,cities:2,together:1,photos:0,notes:0,months:1})
assert.equal(get('party-3').earned,true)
assert.equal(get('party-4').earned,false)

// Confirmed items only. Count multiple notes/photos in one meal once and
// ignore menu illustrations, repeats, serving sizes and private content.
s.meals=[visit({companions:'PRIVATE-GUEST',photo:'PRIVATE-PHOTO',note:'PRIVATE-TEXT',items:[
  {name:'小笼包',qty:3,photo:'PRIVATE-ITEM-PHOTO',note:'PRIVATE-ITEM-TEXT'},
  {name:'Xiao Long Bao',qty:.5},{name:'Chilli Crab',qty:1},
  {name:'Chili Crab (Large)',qty:2},{name:'Laksa',qty:1,skip:true},
]}),visit({items:[{name:'辣椒蟹',qty:1,img:'images/test.jpg'}]}),
visit({items:[{name:'小笼包',qty:1,photo:'PRIVATE2',note:'PRIVATE2'}]})]
assert.equal(totals().dishes,2)
assert.equal(totals().photos,2)
assert.equal(totals().notes,2)
assert(!JSON.stringify(rules.read()).includes('PRIVATE'))
s.meals[0].items.at(-1).skip=false
assert(get('dishes-1').earned)
s.meals[0].items.pop()
assert(!get('dishes-1').earned)

// Backfilling and removing history change the first achievement date.
// Partial dates count towards progress without inventing a specific day.
s.meals=[visit({store:'bay',date:'2026-04-02'}),visit({store:'bay',date:'2026-01-01'})]
assert.equal(get('returns-1').date,'2026-04-02')
s.meals.push(visit({store:'bay',date:'2024-02-29'}))
assert.equal(get('returns-1').date,'2026-01-01')
s.meals.at(-1).date='2024-02'
assert.equal(get('places-1').date,'')
assert(get('places-1').earned)
assert.equal(totals().months,3)
s.meals.splice(1)
assert.equal(get('places-1').date,'2026-04-02')
assert(!get('returns-1').earned)

// Every tier is attainable and resets when the underlying history is gone.
s.meals=Array.from({length:1000},(_,i)=>visit({
  place:i<50?'Same venue':'Venue '+i,city:'City '+(i<50?0:i%20),
  count:20,note:'Note',photo:'Photo',items:[{name:'Recipe '+i,qty:1}],
  date:new Date(Date.UTC(2020,i%36,1)).toISOString().slice(0,10),
}))
assert.equal(earned().length,60)
assert.equal(totals().returns,50)
s.meals=[]
assert.equal(earned().length,0)
console.log('PASS 60 bilingual achievements, 13 demo unlocks, meal identity, party size, backfills, edits, privacy and reset')
