"""Build iOS adapters around shared markup. Fail the build if a boundary changes."""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)

def replace(start, end, body):
    global page
    if page.count(start) != 1:
        raise ValueError("Review iOS adapter boundary: " + start)
    a = page.index(start)
    b = page.index(end, a + len(start))
    page = page[:a] + body + page[b:]

page = (root/'index.html').read_text()
replace('function locate(latest, original)', 'function record(index', '''function editJournal(fields) {
      const write=()=>{logs=enjoyDomain.commitJournal(fields)};
      return navigator.locks ? navigator.locks.request("enjoy-meals",write) : write();
    }
    function queryJournal(filters={}) {
      return enjoyDomain.call("journalQuery", {
        rows:logs.map(({s,date,liked,again})=>({s,date,liked,again,city:cityOf(s)})), ...filters
      });
    }
    ''')
replace('await writeMeals((latest) => {\n            if (pending)', '} catch (err)', '''await editJournal({
            item, original:pending ? null : x,
            pending:pending?.id
          });
        ''')
replace('await writeMeals((latest) => latest.splice', '} catch (err)', '''await editJournal({original:removed});
      ''')
replace('await writeMeals((latest) => {\n            if (!removed.id', 'stars();', '''await editJournal({item:removed,position:i});
          ''')
replace('const scoped = logs.filter(', 'const markup =', '''const result=queryJournal({city:cityFilter,period:monthFilter,store:filter,again:againOnly}),
        scoped=result.scope.map(i=>logs[i]), ids=result.stores.sort(),
        rows=result.visible.map(i=>({x:logs[i],i}));
      ''')
replace('if (history.state?.view === "home"', '        d.inert = false;', '')
replace('function leaveShop() {','    function planConditions',"""function leaveShop() {
      if (!window.enjoyPageMove("leaveShop")) home();
    }
""")
replace('function navigate(view, id) {','    let needsRefresh',"""function navigate(view,id) {
      if(view!=="stars") journalObserver?.disconnect();
      const result=enjoyDomain.call("page",{action:"visit",view,id,y:window.discoveryScroll ?? scrollY});
      if(result.changed) document.querySelector("#toast")?.replaceChildren();
      pageEdges(result);
    }
""")
replace('if (!d.open && history.state?.sheet)', '      refreshCatalog();','')
replace('history.scrollRestoration = "manual";','  </script>',"""function pageEdges(result) {
      window.webkit.messageHandlers.device.postMessage({
        action:"pageEdges",back:result.back,forward:result.forward
      });
    }
    window.enjoyPageMove = (action,y=window.discoveryScroll ?? scrollY) => {
      if(d.open) return false;
      const result=enjoyDomain.call("page",{action,y});
      pageEdges(result);
      if(!result.changed) return false;
      const state=result.page;
      if(state.view==="shop" && shops[state.id]) openShop(state.id);
      else if(state.view==="stars") stars(logs.some(x=>x.s===state.id)?state.id:-1);
      else home();
      if(state.view==="home") window.discoveryRestoreY=state.y;
      if(state.view==="shop") window.restaurantRestoreY=state.y;
      scrollTo(0,state.y);
      return true;
    };
    enjoyDomain.call("page",{action:"reset"});
    home();
""")
replace('const b = await createImageBitmap(file),','            if (image) extra.push(url);',
        'const url = await dishPhoto(file,1200,0.75);\n')
# UIKit and the shared draft guard handle both toolbar and interactive dismissal.
a=page.index("function record(index")
b=page.index("function stars(",a)
journal=page[a:b]
journal=journal.replace('      f.oninput = () => (dirty = true);','')
journal=journal.replace('dirty = true;', '').replace('dirty = false,','').replace('dirty = false;','')
journal=journal.replace('if (busy || (dirty && !confirm("放弃这次未保存的修改？"))) return;', 'if (busy) return;')
journal=journal.replace('        leave();','        d.querySelector(".dismiss").click();')
page=page[:a]+journal+page[b:]
(out/'index.html').write_text(page)

page=(root/'dining.js').read_text()
replace('await writeMeals(rows=>{ rows[locate', ');\n', 'await editJournal({original,item:updated}')
replace('function recap() {','  show(','''function recap() {
  const {periods}=queryJournal();
''')
replace('const rows = logs.filter((x) => x.date.startsWith(period.value))','report.innerHTML', '''const {scope,cities,liked}=queryJournal({period:period.value}), rows=scope.map(i=>logs[i]);
    ''')
replace('for (const entry of entries) entry.store = store;', '        });\n      } catch', """data.dishes=enjoyDomain.call("scanMerge",{store,dishes:data.dishes,entries});
""")
replace('function portableMenu(place, rows) {','function previewBranch',"""function portableMenu(place,rows) {
  return enjoyDomain.call("portable",{place,rows,units:currencies});
}
""")
replace('let index = c.places.findIndex(x=>x.name.trim()', '      });\n    } catch(error)', """const variants=c.dishes.flatMap(x=>menuVariants(x).map(({raw,portion,period,until})=>({store:x.store,raw,portion,period,until})));
        const result=enjoyDomain.call("importBranch",{places:c.places,branch,variants,selected});
        if(result.currencyConflict)throw Error("currency");
        store=result.store;
        if(result.create)c.places.push(branch);
        c.dishes.push(...result.additions);
        added=result.additions.length;
""")
replace('const dishes = new Map();\n  for (const x of visits)', '  return `<details class=more>', """const {dishes}=journalHistory(visits);
  for(const dish of dishes) dish.name=pastDish(visits[dish.first],dish.id)[0];
""")
replace('[...dishes.values()].sort((a,b)=>b.times-a.times)', '.map(dish =>', 'dishes')
replace('function validateBackup(data) {','// Keep unfinished orders', '')
replace('function anniversaryDays(date, now = new Date()) {','function memoryInbox',"""let anniversaryCache;
function anniversaryDays(date, now = new Date()) {
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  if(anniversaryCache?.logs!==logs || anniversaryCache.today!==today || !anniversaryCache.dates.has(date)){
    const dates=new Set([...logs.map(x=>x.date),date]);
    const days=enjoyDomain.call("anniversaries",{today,dates:[...dates]});
    anniversaryCache={logs,today,dates,days};
  }
  return anniversaryCache.days[date] ?? Infinity;
}
""")
replace('async function dishPhoto(file, limit = 840)', 'const privateKeys', """async function dishPhoto(file,limit=840,quality=0.78) {
  return api("resizePhoto",{file,limit,quality});
}
""")
replace('async function makeCard(i, photo = false, dishes = true, place = false) {','  const version = ++cardVersion',"""async function makeCard(i, photo=false, dishes=true, place=false, restore=window.cardReturnTarget()) {
""")
replace('const x = logs[i],\n    canvas = document.createElement("canvas")','  show(\n    `<h2>分享卡预览',"""const x=logs[i];
  const source=photo ? x.image || (x.table[0]<8 ? String(x.table[0]) : "") : "";
  const wasOpen=d.open;
  const active=()=>version===cardVersion && d.open===wasOpen && origin===d.querySelector("h2");
  let data;
  try {
    data=await api("renderCard",{
      source,title:shops[x.s][0],
      subtitle:x.date+(place?"   "+cityOf(x.s):"")+(source&&!x.image?"   菜品示意":""),
      dishes:dishes?x.table.slice(0,5).map(j=>pastDish(x,j)[0]):[]
    });
  } catch {
    if(!active())return;
    if(!source){if(previous)previous.hidden=false;toast("分享卡生成失败，请重试");return;}
    await makeCard(i,false,dishes,place,restore);
    if(version+1===cardVersion && d.open)d.querySelector("h2")?.insertAdjacentHTML("afterend","<p>照片无法读取，已生成无图版本。</p>");
    return;
  }
  if(!active())return;
  restore();
""")
(out/'dining.js').write_text(page)

page=(root/'ideas.js').read_text()
replace('check(room && v.token === room.value.token);','    mergeGroup();','''const updated=enjoyDomain.call("voteReceive",{room,packet:v});
    sessionStorage.setItem("enjoyInvite",JSON.stringify(updated));
''')
replace('const votes = room.votes,','  show(','''const votes=room.votes;
  const candidates=room.value.dishes.filter(x=>food[x.id]?.[1]===x.raw && eligible(x.id)).map(x=>x.id);
  const result=enjoyDomain.call("voteRank",{votes,candidates});
  const {ids,missing}=result, blocked=new Set(result.blocked), wanted=i=>result.counts[i]||0;
''')
replace('if (locks.some((i) => blocked.has(i)))','    change(next, next.slice());','''const plan=enjoyDomain.call("voteApply",{locks,blocked:[...blocked],ids,prior:drafts[s].blocked||[]});
    if(plan.conflict)return alert("锁定菜与同伴选择冲突，请解锁后再合并。");
    drafts[s].blocked=plan.blocked;
    undo=[];
    const next=plan.next;
''')
replace('const rows = JSON.parse(await file.text());','    for (const { dishes } of batch)', '''const batch=enjoyDomain.call("menuBatch",{rows:JSON.parse(await file.text()),units:currencies});
''')
replace('for (const { place, dishes } of batch) {','        });\n        home();','''const result=enjoyDomain.call("menuMerge",{places:c.places,dishes:c.dishes,batch,enrich:enrichMenu.checked});
          c.places=result.places;
          c.dishes=result.dishes;
          added=result.added;
''')
replace('const token = crypto.randomUUID(),\n    value = {','  packet(', """const room=enjoyDomain.call("invitation",{s,shop:shops[s][0],unit:currency(),dishes});
  const value=room.value;
  sessionStorage.setItem("enjoyInvite",JSON.stringify(room));
""")
replace('const check = (ok) => {','  if (v.kind === "ENJOY-replies"', '')
replace('check(\n    str(v.shop)', '    show(', """enjoyDomain.call("validatePacket",{packet:v,units:currencies});
  if(v.kind==="ENJOY-vote"){
""")
replace('const f = new FormData(e.target),\n        select =', '        "发回给发起人",', """const fields=Object.fromEntries(new FormData(e.target));
      packet(enjoyDomain.call("voteReply",{invite:v,fields}),
""")
replace('check(\n    v.kind === "ENJOY-meal"', '  show(', '')
replace('function latestRatings() {','function fit(i)',"""function journalHistory(visits) {
  const rows=visits.map(({date,table,liked,ratings})=>({date,table,liked,ratings:{...ratings}}));
  return enjoyDomain.call("history",{rows});
}
function latestRatings() {
  if(ratedMeals!==logs){
    currentRatings=new Map(Object.entries(journalHistory(logs).ratings).map(([id,rating])=>[Number(id),rating]));
    ratedMeals=logs;
  }
  return currentRatings;
}
""")
replace('const ids = [],\n      amounts = {};\n    for (const x of v.dishes)', '    if (!ids.length)', """const {ids,amounts}=enjoyDomain.call("matchShared",{
      dishes:v.dishes,menu:menu().filter(eligible).map(id=>({id,raw:food[id][1]}))
    });
""")
replace('function validateExtras(data, places, dishes, ok) {','// Explicit, portable invitations','')
replace('function comparePlans(focus = -1, ref = -1) {','  show(', """function comparePlans(focus = -1, ref = -1) {
  const candidates=(focus<0?[0,1,2]:[focus]).map(k=>{
    const ids=compose(k,logs[ref]);
    return {k,ids,eligible:true,cost:costOf(ids),priced:ids.every(i=>food[i][2]!=null)};
  });
  const options=enjoyDomain.call("previews",{
    fixed:[],options:candidates,currentCount:table.length,currentCost:costOf(table)
  }).map(i=>candidates[i]);
""")
(out/'ideas.js').write_text(page)

page=(root/'feed.js').read_text()
replace('if (d.open && history.state?.sheet)', '  scrollTo(0, 0);', 'home();\n')
(out/'feed.js').write_text(page)
