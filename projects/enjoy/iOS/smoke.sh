#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
device=${1:?Pass a booted simulator UDID}
id=studio.wukong.enjoy.qa
build="${ENJOY_QA_BUILD:-${TMPDIR:-/tmp}/Enjoy-QA}"
xcodebuild -quiet -scheme ENJOY -configuration Debug -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$build" PRODUCT_BUNDLE_IDENTIFIER=$id SWIFT_ACTIVE_COMPILATION_CONDITIONS=ENJOY_QA build
xcrun simctl install "$device" "$build/Build/Products/Debug-iphonesimulator/ENJOY.app"
dir="$(xcrun simctl get_app_container "$device" "$id" data)/Documents"
run(){
 : > "$dir/result"
 cat > "$dir/test.js"
 xcrun simctl launch --terminate-running-process "$device" "$id"
 for i in {1..90}; do
   if test -s "$dir/result";then cat "$dir/result"; echo; grep -q '^PASS' "$dir/result";return;fi
   sleep 1
 done
 echo 'Timed out' >&2;exit 1
}
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
for(let i=0;i<100&&!document.querySelector('.card img')?.naturalWidth;i++)await new Promise(r=>setTimeout(r,50));check(document.querySelector('.card img').naturalWidth>0,'missing assets');
localStorage.removeItem('meals');localStorage.removeItem('pendingMeals');logs=[];drafts={};sessionStorage.removeItem('tables');
mutateCatalog(x=>{x.places=[{name:'测试小馆',city:'深圳',address:'测试街',currency:'CNY'}];x.dishes=['午市','晚市'].map(period=>({store:4,raw:period+'饭',cn:'',price:80,group:'主食',period}))});
sgDirectory('鼎泰丰 牛车水');check(sgList.querySelectorAll('.place').length===1,'Singapore search');check(sgCentres.length>0&&sgCentres.every(inSG),'NEA');d.close();
time='12:00';n=1;budget=100;openShop(4);check(table.join()==='8','lunch');
home();time='19:00';openShop(4);check(table.join()==='9','dinner');
home();budget=20;openShop(4);check(!table.length,'budget');
home();budget=100;openShop(4);comparePlans();check(d.querySelector("[data-plan]"),"options");d.close();checkTable();for(let i=0;i<50&&!feesForm.textContent.includes("人均");i++)await new Promise(r=>setTimeout(r,30));check(feesForm.textContent.includes("人均"),"fees");d.close();record();document.querySelector('form.journal button[type=submit]').click();
await new Promise(r=>setTimeout(r,700));
check(JSON.parse(localStorage.meals||'[]')[0]?.snapshot[9][0]==='晚市饭','journal '+document.body.innerText);
const c=document.createElement('canvas');c.width=900;c.height=200;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,900,200);ctx.fillStyle='black';ctx.font='60px Arial';ctx.fillText('Grilled Salmon 42.00',35,110);
const rows=await api('read',await new Promise(r=>c.toBlob(r)));
check(JSON.stringify(rows).includes('Salmon'),'Vision '+JSON.stringify(rows));
return 'PASS Singapore, alternatives, fees, menu, budget, journal, Vision '+JSON.stringify(rows);
JS
run <<'JS'
if(logs[0]?.snapshot?.[9]?.[0]!=='晚市饭'||shops[4][0]!=='测试小馆')throw Error('persistence');
await makeCard(0);if(!document.querySelector('a[download]'))throw Error('share card');
exportPrivate();await new Promise(r=>setTimeout(r,800));
return 'PASS persistence and card, inspect native share sheet';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
sgDirectory('JUMBO Riverside');sgList.querySelector('.place').click();
check(menu().length===16,'branch menu');
const chicken=menu().find(i=>food[i][1]==='Garlic Fried Chicken');
inspectDish(chicken);setSize(chicken,1);check(food[chicken][2]===40 && d.innerText.includes('S$40'),'size');
sgDirectory('鼎泰丰 牛车水');sgList.querySelector('.place').click();
check(totalText(table)==='总价待核','unknown price');
inspectDish(menu()[0]);check(d.innerText.includes('查看品牌原图'),'official image');
for(const key of Object.keys(sgMenuData.credits)){const img=new Image();img.src='sg-'+key+'.jpg';await img.decode()}
sgDirectory('Beach Road');sgList.querySelector('.place').click();
check(menu().length===16 && food[menu()[0]][2]===22,'Beach Road');
switchMode('menu');
return 'PASS Singapore branch menus, price variants, unknown totals, brand links and nine bundled photos';
JS

run <<'JS'
scanMenu(true);
await new Promise(r=>setTimeout(r,900));
if(!(await api('sheetState')).camera)throw Error('native camera actions');
if(scanStatus.value || !scanSettings.hidden || sourceSheet.hidden)throw Error("source sheet");
await api('tapCamera');
for(let i=0;i<60&&!scanStatus.value;i++)await new Promise(r=>setTimeout(r,50));
if(!scanStatus.value.includes('相机不可用'))throw Error('simulator camera fallback '+scanStatus.value);
const c=document.createElement('canvas');c.width=900;c.height=200;
const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,900,200);ctx.fillStyle='black';ctx.font='60px Arial';ctx.fillText('Grilled Salmon 42.00',35,110);
const file=new File([await new Promise(r=>c.toBlob(r))],'menu.png',{type:'image/png'});
await albumPhoto.onchange({target:{files:[file]}});
for(let i=0;i<120&&!reviewMenu.querySelector('.layerTools');i++)await new Promise(r=>setTimeout(r,100));
if(!reviewMenu.querySelector('[name=raw]')?.value.includes('Salmon')||!reviewMenu.querySelector('.artLayer')||!reviewMenu.querySelector('.wordLayer'))throw Error('scan '+scanStatus.value);
const tile=reviewMenu.querySelector('.paperDish');
if(!tile || !tile.textContent.includes('42') || !reviewMenu.querySelector('.scanDish').hidden)throw Error('menu layout');
for(let i=0;i<40 && (document.documentElement.classList.contains('nativeMounted') || (await api('sheetState')).presented);i++)await new Promise(r=>setTimeout(r,80));
await new Promise(r=>setTimeout(r,120));
const bar=reviewMenu.querySelector('.previewBar');
if(!bar || bar.getBoundingClientRect().bottom>innerHeight+1)throw Error('preview bar');
reviewMenu.querySelector('.openMore').click();
const more=reviewMenu.querySelector('.previewMore');
await new Promise(r=>setTimeout(r,800));
if(!more.open || !more.contains(scanSettings) || !(await api('sheetState')).mounted)throw Error('native more sheet');
more.close();
tile.click();
if(reviewMenu.querySelector('.scanDish').hidden)throw Error('dish editor');
return 'PASS simulator camera fallback, Vision, menu grid and dish editor';
JS

run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
home();
await new Promise(r=>setTimeout(r,400));
const lead=document.querySelector('.restaurantGrid .card');
check(lead.querySelector('.storeFacts') && document.querySelector('.dishLinks button'),'discovery');
check([...document.querySelectorAll('.dishLinks,.dishLinks strong')].every(x=>x.scrollWidth<=x.clientWidth+1),'dish price clipping');
const cuisine=document.querySelector('.branchFilters select');
cuisine.value='dm';cuisine.dispatchEvent(new Event('change',{bubbles:true}));
check([...document.querySelectorAll('.branchTile')].every(b=>b.innerText.includes('Din Tai Fung')),'filter by cuisine');
document.querySelector('.pricedOnly').click();
check(document.querySelector('.noBranch'),'empty filter');
document.querySelector('.noBranch button').click();
document.querySelector('.layoutChoice').click();
check(document.querySelectorAll('.discoverRail .branchTile').length>1,'photo view');
document.querySelector('.seeBranches').click();
check(document.querySelectorAll('.branchList .card').length===sgRestaurants.length,'all branches');
document.querySelector('.collapseBranches').click();document.querySelector('.layoutChoice').click();
sgQuery.value='娘惹菜';sgQuery.oninput();
check([...document.querySelectorAll('.restaurantGrid .card')].some(b=>b.innerText.includes('Violet Oon')),'cuisine');
sgQuery.value='';sgQuery.oninput();
const save=document.querySelector('.saveBranch'),before=save.getAttribute('aria-pressed');
save.click();check(save.getAttribute('aria-pressed')!==before,'save from home');save.click();
document.querySelector('.dishLinks button').click();
check(d.open && d.querySelector('.dishSheet'),'dish shortcut');
d.close();
check(getComputedStyle(document.querySelector('header')).display==='none','home hidden');
check(document.documentElement.scrollWidth<=innerWidth,'restaurant overflow');
document.querySelector('.visitRow .visitButton').click();
const visit=document.querySelector('#visitForm');
check(d.scrollWidth<=d.clientWidth+1,'visit overflow');
visit.elements.party.value='3';visit.elements.day.value='2030-06-17';visit.querySelector('.visitTimes button:last-child').click();visit.requestSubmit();
check(n===3&&time==='20:00','visit details');
if(table.length){saveForLater();check(d.querySelector('[name=date]').value==='2030-06-17','plan date');d.close()}
document.querySelector('.photoCount').click();check(d.querySelectorAll('.allPhotos button').length>1,'photo browser');
d.querySelector('.allPhotos button').click();check(d.querySelector('.dishSheet'),'open gallery dish');
d.querySelector('.dismiss').click();check(d.querySelector('.allPhotos'),'return to gallery');d.close();
const gallery=document.querySelector('.plating');
check(gallery.scrollWidth>gallery.clientWidth,'gallery');
gallery.scrollLeft=gallery.scrollWidth;
await new Promise(r=>setTimeout(r,450));
check(gallery.scrollLeft>0,'gallery scroll');
gallery.lastElementChild.click();
check(d.open && d.querySelector('.dishSheet'),'photo details');
d.close();
check(document.querySelector('.actions a[title="Google Maps"]').href.includes('/maps/dir/'),'directions');
document.querySelector('.phoneMore').click();
check(d.open && d.querySelector('.menuSource[open]') && d.innerText.includes('拍照核价'),'store actions');
d.close();
document.querySelector('.stripRail button').click();
check(d.open && d.querySelector('.dishSheet'),'photo menu');
d.close();
const add=document.querySelector('.stripPrice .quantity button:last-child');
const beforeTotal=Object.values(table).reduce((a,i)=>a+qty(i),0);
add.click();
check(table.reduce((a,i)=>a+qty(i),0)===beforeTotal+1,'add from photo');
document.querySelector('.stripPrice .quantity button:first-child').click();
check(table.reduce((a,i)=>a+qty(i),0)===beforeTotal,'reduce from photo');
document.querySelector('.fullMenuLink').click();
check(document.querySelector('.menuGrid .course'),'full menu');
check(document.documentElement.scrollWidth<=innerWidth,'menu overflow');
document.querySelector('.phoneTotal').click();
await new Promise(r=>setTimeout(r,350));
const order=document.querySelector('.ordered'),tabs=document.querySelector('.tabs').getBoundingClientRect();
check(order && order.getBoundingClientRect().top<document.querySelector('.tray').getBoundingClientRect().top && (tabs.top<55 || scrollY+innerHeight>=document.documentElement.scrollHeight-2),'jump to order');
return 'PASS phone discovery, gallery, dish details, directions, more and full menu';
JS

run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const settle=()=>new Promise(r=>setTimeout(r,60));
const errors=[];
window.addEventListener('error',e=>errors.push(e.message));
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
checkTable();await settle();
const fees=feesForm;
fees.querySelector('details').open=true;
fees.elements.rate.value=5;
fees.dispatchEvent(new Event('input',{bubbles:true}));
for(let i=0;i<40&&!fees.querySelector('output').value.includes('CNY');i++)await settle();
check(fees.querySelector('output').value.includes('CNY'),'fee conversion');
d.querySelector('[onclick="comparePlans(3)"]').click();await settle();
check(d.querySelector('.dismiss').textContent==='返回','fees back');
d.querySelector('.dismiss').click();await settle();
check(feesForm===fees && fees.elements.rate.value==='5' && fees.querySelector('details').open,'retain fee fields');
d.close();inspectDish(menu()[0]);await settle();
d.querySelector('.editDish').click();await settle();
check(correction.elements.raw && correction.elements.price && correction.elements.until.closest('details'),'dish fields');
d.querySelector('.dismiss').click();await settle();
check(d.querySelector('.dishSheet'),'return to dish');
d.close();together();await settle();
const vote=()=>d.querySelector('.voteButtons [data-vote=yes]');
vote().click();await settle();
check(vote().getAttribute('aria-pressed')==='true','vote');
d.querySelector('[data-person="1"]').click();await settle();
check(vote().getAttribute('aria-pressed')==='false','independent votes');
d.querySelector('[data-person="0"]').click();await settle();
check(vote().getAttribute('aria-pressed')==='true','vote retained');
d.close();
for(const open of [ask,quiz,checkTable,saveForLater,record,waiter,groupHub,appSettings,()=>pick(table[0]),()=>correctDish(menu()[0])]){
 open();await settle();
 check(d.scrollWidth<=d.clientWidth+1,'overflow '+d.getAttribute('aria-label'));
 check(d.querySelector('.sheetHeading'),'title '+d.getAttribute('aria-label'));
 d.close();
}
check(!errors.length,errors.join('; '));
return 'PASS phone sheets, nested returns, fees, voting and form widths';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const settle=()=>new Promise(r=>setTimeout(r,100));
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
saveForLater();await settle();
const f=futureMeal,field=f.elements.memo,original=window.confirm;
field.value='保留这条备注';field.dispatchEvent(new Event('input',{bubbles:true}));
let prompted=false;
window.confirm=()=>{prompted=true;return false};
try{d.querySelector('.dismiss').click()}finally{window.confirm=original}
check(prompted&&d.open&&field.value==='保留这条备注','cancel discard');
await new Promise(r=>setTimeout(r,850));
check((await api("sheetState")).protected,"native discard protection");
const height=Math.min(innerHeight,420);
document.documentElement.style.setProperty('--keyboard','310px');
document.documentElement.style.setProperty('--visible-height',height+'px');
d.scrollTop=d.scrollHeight;
await settle();
const action=f.querySelector('.blue').getBoundingClientRect(),input=field.getBoundingClientRect();
check(action.bottom<=height+1 && input.top>=d.querySelector('.sheetHeading').getBoundingClientRect().bottom-1 && input.bottom<=action.top,'reduced viewport');
return 'PASS cancel discard and simulated keyboard inset';
JS

run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const settle=()=>new Promise(r=>setTimeout(r,260));
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
document.querySelector('.visitRow .visitButton').click();await settle();
const f=visitForm,original=confirm;let warnings=0;
window.confirm=()=>{warnings++;return false};
try{
 const selected=f.querySelector('.partyChoices [aria-pressed=true]');
 f.querySelector('.partyChoices [aria-pressed=false]').click();
 d.querySelector('.dismiss').click();check(d.open&&warnings===1,'guard changed party');
 selected.click();d.querySelector('.dismiss').click();check(!d.open&&warnings===1,'unchanged party');
 document.querySelector('.visitRow .visitButton').click();await settle();
 const tomorrow=visitForm.querySelectorAll('.dateChoices button')[1];tomorrow.click();
 check(visitForm.elements.day.value===tomorrow.dataset.value,'quick date');
 d.close();together();await settle();
 const b=d.querySelectorAll('.voteButtons [data-vote=yes]')[8];b.scrollIntoView({block:'center'});await settle();
 const y=b.getBoundingClientRect().top;b.click();await settle();
 check(b.isConnected&&Math.abs(y-b.getBoundingClientRect().top)<3,'vote scroll anchor');
 const neutral=b.parentElement.querySelector('[data-vote=""]');neutral.click();neutral.click();d.querySelector('.dismiss').click();
 check(!d.open&&warnings===1,'cleared votes');
 pick(table[0]);await settle();
 const input=d.querySelector('.swapSearch');input.value='not-a-dish';input.oninput();
 check(!d.querySelector('.phoneSwap:not([hidden])'),'swap filter');
 input.value='';input.oninput();check(d.querySelector('.phoneSwap:not([hidden])'),'clear filter');
}finally{window.confirm=original}
return 'PASS party, dates, reverted edits, stable vote position and dish filtering';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const settle=()=>new Promise(resolve=>setTimeout(resolve,350));
if(d.open)d.close();
home();
const first=catalog.dishes.findIndex(x=>shops[x.store]);
check(first>=0,'missing test menu');
openShop(catalog.dishes[first].store);
table=[first+8];counts={[first+8]:2};switchMode('table');
waiter();await settle();
largeTicket();await settle();
check(d.querySelector('.largeTicket').textContent.includes('×2'),'large ticket');
d.querySelector('#backToTicket').click();
await keepOrder(d.querySelector('.ticket .blue'),true);
check(d.textContent.includes('90 分钟后提醒我'),'reminder choice');
const order=pendingOrders()[0];
d.close();home();await settle();
check(m.querySelector('[data-order] button').getBoundingClientRect().height>0,'home inbox');
openMealLink('reminder',order.id);
d.querySelector('[name=milestone]').value='测试纪念日';
d.querySelector('form.journal').requestSubmit();await settle();
check(logs.some(x=>x.id===order.id)&&!pendingOrders().some(x=>x.id===order.id),'journal completion');
d.close();openMealLink('search','测试纪念日');await settle();
check(d.querySelector('#memoriesList .memory'),'shortcut search');
d.close();home();
return 'PASS large ticket, reminder entry, pending order, journal and shortcut search';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const settle=()=>new Promise(resolve=>setTimeout(resolve,350));
if(d.open)d.close();
stars();await settle();
milestoneList();await settle();
check(d.textContent.includes('测试纪念日'),'milestone list');
d.close();openMealLink('suggest','');await settle();
check(d.textContent.includes('下次去哪吃'),'return visit shortcut');
d.close();openShop(logs.find(x=>x.milestone==='测试纪念日').s);await settle();
m.querySelector('.phoneMore').click();await settle();
const share=d.querySelector('.sendBranch');
check(share?.getBoundingClientRect().height>0,'menu share entry');
share.click();await settle();
check(d.textContent.includes('导出菜单文件'),'menu preview');
d.close();home();
return 'PASS milestone list, return visit shortcut and phone menu preview';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const settle=()=>new Promise(r=>setTimeout(r,350));
if(d.open)d.close();
home();await settle();
const recent=m.querySelector('.recentRail button');
check(recent?.getBoundingClientRect().height>0,'recent meals');
recent.click();await settle();check(d.textContent.includes('编辑手记'),'recent detail');
d.close();
const mealLog=logs.find(x=>x.milestone==='测试纪念日'),id=mealLog.table[0];
openShop(mealLog.s);switchMode('menu');await settle();
check(m.querySelector('.phonePast'),'menu history');
inspectDish(id);await settle();
check(d.querySelector('.phoneDishHistory button')?.textContent.includes(mealLog.date),'dish timeline');
d.querySelector('.phoneDishHistory').open=true;
d.querySelector('.phoneDishHistory button').click();await settle();
d.querySelector('.dismiss').click();await settle();
check(d.querySelector('.phoneDishHistory')?.open,'restore dish history');
d.close();
record(logs.indexOf(mealLog));await settle();
const yes=d.querySelector('.phoneFeedback button[value="还想吃"]');
check(yes?.getBoundingClientRect().height>=44,'quick rating visible');
if(yes.getAttribute('aria-pressed')==='true')yes.click();
yes.click();check(d.querySelector('[name=liked]').checked,'like sync');
yes.click();check(!d.querySelector('[name=liked]').checked,'clear rating');
d.querySelector('.phoneFeedback button[value="不会再点"]').click();
d.querySelector('form.journal').requestSubmit();await settle();
check(logs.find(x=>x.id===mealLog.id).ratings[id]==='不会再点','saved rating');
d.close();openShop(mealLog.s);table=[id];counts={[id]:2};switchMode('table');
waiter();largeTicket();await settle();
const awake=()=>webkit.messageHandlers.device.postMessage({action:'idleTimerState'});
check(await awake(),'ticket must stay awake');
d.querySelector('#backToTicket').click();await settle();
check(!(await awake()),'restore auto-lock on return');
largeTicket();await settle();
d.querySelector('.phoneTicketActions .blue').click();await settle();
check(!(await awake()),'restore auto-lock after ordering');
check(d.textContent.includes('已留好这桌菜单'),'direct order');
d.close();home();
return 'PASS recent meals, dish history, quick ratings and direct order';
JS
run <<'JS'
const settle=()=>new Promise(r=>setTimeout(r,360));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
if(d.open)d.close();
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
editBranch();await settle();
const form=d.querySelector('#branchForm');
check(form.querySelectorAll('input').length===6,'store fields');
form.querySelector('details').open=true;await settle();
check(form.elements.official.offsetWidth>120,'editable menu link');
inviteTable();await settle();
check(d.querySelector('.systemShare') && packetText.closest('details')?.open===false && JSON.parse(packetText.value),'share preview');
groupHub();await settle();
const join=incoming.closest('details');
check(!join.open && readPacket.disabled,'compact join');
join.open=true;incoming.value='invalid';incoming.dispatchEvent(new Event('input',{bubbles:true}));
readPacket.click();await settle();
check(packetError.value && incoming.value==='invalid','retry invalid invitation');
d.close();home();
return 'PASS secondary sheets';
JS
run <<'JS'
const wait=()=>new Promise(r=>setTimeout(r,360));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
async function nativeLevel(depth) {
  for(let i=0;i<30;i++){
    const state=await api('sheetState');
    if(state.presented && state.mounted && state.depth===depth)return state;
    await new Promise(r=>setTimeout(r,100));
  }
  throw Error('native stack '+depth+' '+JSON.stringify(await api('sheetState')));
}
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
inviteTable();await wait();const raw=packetText.value;
groupHub();await wait();incoming.closest('details').open=true;incoming.value=raw;
incoming.dispatchEvent(new Event('input',{bubbles:true}));readPacket.click();await wait();
check(!(await api('historyGestureState')),'nested sheet owns edge swipe');
const vote=friendVote,bar=d.querySelector('.sheetHeading');
vote.elements.alias.value='小林';vote.querySelector('select').value='yes';
d.scrollTop=250;const y=d.scrollTop;
check(y>0,'long ballot scroll');
await nativeLevel(1);
vote.requestSubmit();await wait();
check(d.querySelector('.levelBack') && JSON.parse(packetText.value).yes.length===1,'reply navigation');
await nativeLevel(2);await wait();await api('popSheet');await wait();await wait();await nativeLevel(1);
check(vote.isConnected && vote.elements.alias.value==='小林' && vote.querySelector('select').value==='yes' && Math.abs(d.scrollTop-y)<3,'edge return restores ballot');
vote.elements.alias.value='';vote.querySelector('select').value='';
vote.dispatchEvent(new Event('input',{bubbles:true}));await wait();await api('popSheet');await wait();await wait();await nativeLevel(0);
check(incoming.value===raw && incoming.closest('details').open,'pull returns one level');
check(!(await api('historyGestureState')),'root sheet also owns gestures');
d.close();await wait();await wait();
check(await api('historyGestureState'),'restore native page gestures after dismissal');
home();return 'PASS native navigation stack, two UIKit pops, preserved reply and scroll';
JS
run <<'JS'
const wait=()=>new Promise(r=>setTimeout(r,340));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
home();appSettings();await wait();
const setting=sourcePreference;
d.querySelector('[onclick*="scanMenu"]').click();await wait();
check(d.querySelector('.manualBar .levelBack') && rawMenu.offsetWidth>200,'manual entry from settings');
rawMenu.value='Chicken 12\nRice 3';language.value='en';parseMenu.click();await wait();
check(!d.querySelector('.manualBar') && d.querySelector('.previewBar') && d.querySelector('.layerTools .dismiss'),'full preview');
d.querySelector('.openMore').click();await wait();
const more=d.querySelector('.previewMore');
check(more.open && more.contains(language),'preview settings');
more.querySelector('.moreHead button').click();await wait();
check(!more.open && d.open,'only dismiss more');
d.querySelector('.layerTools .dismiss').click();await wait();
check(rawMenu.value==='Chicken 12\nRice 3' && language.value==='en' && d.querySelector('.manualBar .levelBack'),'return with original menu');
let prompted=false;const old=window.confirm;
window.confirm=()=>{prompted=true;return false};
try{d.querySelector('.dismiss').click()}finally{window.confirm=old}
check(prompted && rawMenu.value,'protect draft');
rawMenu.value='';d.querySelector('.dismiss').click();await wait();
check(sourcePreference===setting,'return to settings');
ask();await wait();wish.value='4人 晚上7点 人均50 不吃花生';wish.dispatchEvent(new Event('input',{bubbles:true}));
check(d.querySelector('#count').value==='4' && cap.value==='50' && ban.value.includes('花生'),'filter parsing');
cap.closest('details').open=true;await wait();
check(cap.offsetWidth>150 && d.scrollWidth<=d.clientWidth+1,'expanded filters');
d.close();home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
inspectDish(menu()[0]);await wait();d.querySelector('.editDish').click();await wait();
const f=correction;for(const box of f.querySelectorAll('details'))box.open=true;await wait();
for(const name of ['raw','price','source','serves','portion'])check(f.elements[name].offsetWidth>100,'editor '+name);
check(d.scrollWidth<=d.clientWidth+1,'expanded editor width');
d.querySelector('.dismiss').click();await wait();check(d.querySelector('.dishSheet'),'dish return');
check(!errors.length,errors.join(', '));d.close();home();
return 'PASS settings, manual preview, nested more, retained draft, filters and expanded editor';
JS
run <<'JS'
const wait=()=>new Promise(r=>setTimeout(r,350));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const back=async()=>{d.querySelector('.levelBack').click();await wait()};
home();memories();await wait();
const search=memoryQuery;search.value=shops[logs[0].s][0];search.dispatchEvent(new Event('input',{bubbles:true}));
d.querySelector('#memoriesList .memory').click();await wait();
d.querySelector('[onclick^="shareMeal("]').click();await wait();
check(withDishes.checked && preview.value,'journal preview');await back();
d.querySelector('[onclick^="makeCard("]').click();await wait();
d.querySelector('[name=dishes]').click();await wait();await back();await back();
check(memoryQuery===search && search.value,'retain journal filters');
appSettings();await wait();d.querySelector('[onclick="quiz()"]').click();await wait();
const initial=less.value;less.value='test';less.dispatchEvent(new Event('input',{bubbles:true}));
let warned=false;const original=window.confirm;
window.confirm=()=>{warned=true;return false};
try{await back()}finally{window.confirm=original}
check(warned && less.value==='test','retain taste edits');less.value=initial;await back();
check(sourcePreference.isConnected,'return after reverting taste edits');
d.close();home();return 'PASS memory filters, nested sharing, regenerated card and taste draft';
JS
run <<'JS'
scanMenu(true);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
await pause(950);
await api('tapAlbum');
await pause(1500);
if(!(await api('cancelTestAlbum')))throw Error('system album did not present');
await pause(650);
if(!d.open || !(await api('sheetState')).camera)throw Error('return from album');
window.enjoyReturn();
await pause(700);
if(d.open || (await api('sheetState')).presented || document.documentElement.classList.contains('nativeMounted'))throw Error('restore main page');
return 'PASS native album, cancellation and return to the main document';
JS
run <<'JS'
const wait=ms=>new Promise(r=>setTimeout(r,ms)),check=(ok,msg)=>{if(!ok)throw Error(msg)};
const list=()=>api('formTest',{op:'list'});
const tap=async(name,value='',index=0)=>{
  if(!await api('formTest',{name,value,index}))throw Error('missing native control '+name+' '+JSON.stringify(await list()));
  await wait(420);
};
home();appSettings();await wait(1200);
await tap('手动录入菜单');await wait(450);
await tap('菜单原文','Chicken 12\nRice 3');
check(rawMenu.value.includes('Rice') && (await api('sheetState')).protected,'manual native draft');
await tap('预览菜单');await wait(650);
check(d.querySelectorAll('.paperDish').length===2,'native preview');
d.close();home();await wait(700);
ask();await wait(1100);
await tap('这顿想怎么吃','4人 晚上7点 人均50 不吃花生');
check(cap.value==='50' && ban.value.includes('花生') && d.querySelector('#count').value==='4','native parsed filters');
check((await list()).some(x=>x.includes('人均预算')),'expanded native filters');
d.close();home();await wait(650);sgDirectory('Beach Road');sgList.querySelector('.card').click();
document.querySelector('.visitRow .visitButton').click();await wait(1000);
check((await list()).some(x=>x.includes('UIDatePicker')),'native date picker');
await tap('时间','18:30');check(visitForm.elements.hour.value==='18:30','native time update');
await tap('人数','',2);check(visitForm.elements.party.value==='3','party segment');
d.close();await wait(650);
const dish=menu()[0],originalDish=structuredClone(catalog.dishes[dish-8]),before=originalDish.raw;
inspectDish(dish);await wait(1000);await tap('编辑菜品');await wait(500);
await tap('食材、份量和吃法');await tap('已知食材','测试食材');
await tap('原菜名',before+' QA');
check((await api('sheetState')).protected,'native editor draft');
await tap('保存修改');await wait(550);
const saved=JSON.parse(localStorage.catalog).dishes[dish-8];
check(saved.raw===before+' QA' && saved.ingredients==='测试食材','native save persistence');
mutateCatalog(data=>{data.dishes[dish-8]=originalDish});
shareMeal(0);await wait(1000);
const included=withDishes.checked;await tap('附上菜名和份数');
check(withDishes.checked!==included,'native switch');
d.close();home();
return 'PASS UIKit input, menu preview, parsed filters, picker, party segment, disclosure and persisted dish edit';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
const expected=assess(table),summary=n+' 人 · '+table.length+' 道 · '+totalText(table);
checkTable();await wait(950);
check(mealSummary.textContent===summary && expected.every(note=>d.innerText.includes(note)),'Swift assessment parity');
const output=feesForm.querySelector('output');
for(const [name,value] of [['服务费 %','10'],['税率 %','9'],['服务费也计税','']]){
  check(await api('formTest',{name,value}),'native fee control '+name);
  await wait(150);
}
const total=subtotal()*1.1*1.09;
check(output.value.includes(cash(Math.round(total*100)/100)),'compound payment '+output.value);
checkTable();await wait(400);
check(feesForm.elements.compound.checked && feesForm.elements.tax.value==='9','restore store fee draft');
confirmPrices();await wait(400);
const form=priceSheet,first=form.elements.p0,original=first.value;
form.querySelector('details').open=true;
form.querySelector('textarea').value=food[menu()[0]][1]+' S$17.25++';
await form.querySelector('[data-match]').onclick();
check(first.value==='17.25' && food[menu()[0]][2]===Number(original),'only prefill a unique price');
const pending=form.querySelector('[data-match]').onclick();
first.value='19';await pending;
check(first.value==='19','do not overwrite newer edits');
d.close();home();
return 'PASS Swift assessment, native fee edits, draft restoration and price matching';
JS

# Compare the Swift decision path to the shared reference on the same input.
{
  echo 'const referenceRules=(()=>{'
  sed -n '/^function compose(style/,/^}/p; /^function fit(i)/,/^}/p; /^function assess(ids)/,/^}/p' ../ideas.js
  sed -n '/^    function plan() {/,/^    }$/p; /^    function allowed(i) {/,/^    }$/p' ../index.html
  sed -n '/^function repeatScore(i)/,/^}/p; /^function availableForPlan(i)/,/^}/p' ../dining.js
  echo 'return {compose,plan,allowed,fit,repeatScore,availableForPlan,assess}})();'
  cat <<'JS'
if(!window.enjoyDomain)throw Error('native runtime absent');
let comparisons=0;
function same(a,b){if(JSON.stringify(a)!==JSON.stringify(b))throw Error('different results '+JSON.stringify([s,n,budget,a,b]));comparisons++}
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
const store=s;
for(const id of [0,1,2,3,store]){
  s=id;locks=[];counts={};table=[];avoid='';time='19:00';sessionStorage.phoneDay=todayLocal();
  for(const item of food.keys()){
    same(referenceRules.allowed(item),allowed(item));
    same(referenceRules.fit(item),fit(item));
    same(referenceRules.repeatScore(item),repeatScore(item));
    if(item>=8)same(referenceRules.availableForPlan(item)&&(!dishInfo(item).until||dishInfo(item).until>=(sessionStorage.phoneDay||todayLocal())),availableForPlan(item));
  }
  for(const people of [1,2,5])for(const cap of [0,20,60]){
    n=people;budget=cap;
    const ids=menu();table=ids.slice(0,3);locks=ids.slice(0,1);counts={[ids[0]]:2};
    same(referenceRules.assess(table),assess(table));
  if(id<4)same(referenceRules.plan(),plan());
    for(let style=0;style<=6;style++)same(referenceRules.compose(style),compose(style));
  }
}
return 'PASS native parity '+comparisons;
JS
} | run
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
const id=table[0],other=menu().find(i=>!table.includes(i));
const before=JSON.stringify([table,locks,counts,offerPlan]);
changeQty(id,1);check(qty(id)===2&&locks.includes(id),'quantity and lock');
replaceDish(id,other);check(!table.includes(id)&&locks.includes(other)&&qty(id)===1,'replacement');
dropDish(other);check(!locks.includes(other),'remove pin');
revert();revert();revert();check(JSON.stringify([table,locks,counts,offerPlan])===before,'undo order');
const original=localStorage.getItem('catalog');
const payload='照片'.repeat(180000);
localStorage.setItem('migrationProbe',payload);
check(enjoyDomain.call('load',{}).migrationProbe===payload,'native large record');
localStorage.removeItem('migrationProbe');
check(!('migrationProbe' in enjoyDomain.call('load',{}))&&localStorage.catalog===original,'targeted removal');
return 'PASS native quantity, lock, swap, undo and storage';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
home();sgDirectory('Beach Road');sgList.querySelector('.card').click();
const first=table[0];changeQty(first,1);const expected=JSON.stringify([table,locks,counts]);
home();openShop(s);check(JSON.stringify([table,locks,counts])===expected,'resume unchanged order');
const old=avoid;avoid=food[first][0];home();openShop(s);
check(!table.includes(first)&&!locks.includes(first),'exclusion overrides a saved lock');
avoid=old;
const before=localStorage.catalog;
diningPrivacy();await new Promise(r=>setTimeout(r,300));
const input=document.createElement('input');input.type='file';d.append(input);
const dt=new DataTransfer();dt.items.add(new File(['{}'],'invalid.json'));input.files=dt.files;
await restorePrivate(input);
check(restoreStatus.value.includes('无效') && enjoyDomain.call('load',{}).catalog===before,'invalid backup leaves native records untouched');
d.close();home();return 'PASS resume, changed exclusions and rejected backup';
JS
run <<'JS'
const check=(v,m)=>{if(!v)throw Error(m)};
const place={name:"QA",city:"SG",address:"Test",currency:"SGD",private:"hidden"};
const dish={raw:"Rice",group:"主食",price:3,photo:"private"};
const shared=portableMenu(place,[dish]);
check(!JSON.stringify(shared).includes("private"),"portable privacy");
const native=enjoyDomain.call;
const batch=native("menuBatch",{units:currencies,rows:[{...place,source:"QA",owner:"QA",evidence:"QA",rights:"个人自用",checked:"2026-12-01",dishes:shared.dishes}]});
check(native("menuMerge",{places:[],dishes:[],batch:[...batch,...batch]}).added===1,"batch dedup");
const room=native("invitation",{s:0,shop:"QA",unit:"SGD",dishes:[{id:1,raw:"Rice",name:"Rice"}]});
const reply=native("voteReply",{invite:room.value,fields:{alias:"A",vote1:"yes"}});
const updated=native("voteReceive",{room,packet:reply});
check(native("voteRank",{votes:updated.votes,candidates:[1]}).ids[0]===1,"vote round trip");
const item={id:crypto.randomUUID(),date:"2026-12-01",s:0,table:[0],liked:[0]};
await editJournal({item});
try {await editJournal({original:{...item,date:"2025-12-01"}});throw Error("stale write accepted")} catch(e){check(e.message==="conflict","journal conflict")}
check(journalHistory([item]).ratings["0"]==="还想吃","history");
await editJournal({original:item});
check(!JSON.parse(native("load",{}).meals).some(x=>x.id===item.id),"journal delete");
return "PASS native journal conflict, menu privacy, batch deduplication and voting";
JS
run <<'JS'
const values=enjoyDomain.call("load",{});
const backup=Object.fromEntries(privateKeys.map(k=>[k,values[k]==null?null:k==="lastArea"?values[k]:JSON.parse(values[k])]));
const plan=enjoyDomain.call("prepareRestore",{raw:JSON.stringify(backup),units:currencies,tastes});
if(plan.meals!==(backup.meals?.length||0)||plan.places!==(backup.catalog?.places.length||0))throw Error("restore preview");
enjoyDomain.call("cancelRestore",{token:plan.token});
const after=enjoyDomain.call("load",{});
if(Object.keys(values).some(k=>after[k]!==values[k]))throw Error("cancel changed records");
if(anniversaryDays("2024-02-29",new Date(2027,1,28))!==366)throw Error("leap anniversary");
return "PASS native backup preview, cancellation and leap anniversary";
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const wait=()=>new Promise(r=>setTimeout(r,480));
home();sgDirectory('Beach Road');await wait();
scrollTo(0,180);const y=scrollY;
sgList.querySelector('.card').click();await wait();
check(await api('historyGestureState'),'native back edge enabled');
const shop=s;
await api('testPageMove',{back:true});await wait();
check(m.querySelector('#list') && Math.abs(scrollY-y)<4,'back restores discovery position');
await api('testPageMove',{back:false});await wait();
check(m.querySelector('.restaurant') && s===shop,'forward restores shop');
record();await wait();
const note=d.querySelector('form.journal').elements.company,original=note.value;
const update=value=>{note.value=value;note.dispatchEvent(new Event('input',{bubbles:true}))};
update('临时修改');await wait();
check((await api('sheetState')).protected,'journal protected');
await api('testPageMove',{back:true});await wait();
check(d.open && note.value==='临时修改','sheet blocks page edge');
update(original);await wait();
check(!(await api('sheetState')).protected,'reverted journal is clean');
d.close();await wait();leaveShop();await wait();
check(m.querySelector('#list'),'explicit return to discovery');
return 'PASS native page back, forward, scroll, journal protection and revert';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const decode=async url=>{const img=new Image();img.src=url;await img.decode();return img};
const canvas=document.createElement('canvas');canvas.width=900;canvas.height=450;
const file=await new Promise(resolve=>canvas.toBlob(resolve));
const data=await dishPhoto(file,300),thumb=await decode(data);
check(data.startsWith('data:image/jpeg;base64,') && thumb.width===300 && thumb.height===150,'native JPEG dimensions');
const small=await decode(await dishPhoto(file,1200));
check(small.width===900 && small.height===450,'no enlargement');
let rejected=false;try{await dishPhoto(new Blob(['invalid']))}catch{rejected=true}
check(rejected,'invalid image rejected');
const png=await api('renderCard',{source:'0',title:'ENJOY',subtitle:'2026-12-09',dishes:['鸡肉沙爹','海南鸡饭']});
const card=await decode(png);
check(png.startsWith('data:image/png;base64,') && card.width===1080 && card.height===1350,'native card dimensions');
return 'PASS native image resize, invalid input and photo card';
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const settle=()=>new Promise(r=>setTimeout(r,400));
home();sgDirectory("");await settle();
const state=await api("discoveryState");
check(state.active && state.restaurants>0,"native discovery rows");
check(state.dock.join("|")==="找吃的|计划|拍菜单|想去|星图","cold navigation order "+state.dock);
sgQuery.value="JUMBO";sgQuery.dispatchEvent(new Event("input",{bubbles:true}));await settle();
const filtered=await api("discoveryState");
check(filtered.query==="JUMBO" && filtered.restaurants>0 && filtered.restaurants<state.restaurants,"native filtered content");
document.querySelector(".layoutChoice").click();await settle();
check(!(await api("discoveryState")).active,"large photo layout remains available");
document.querySelector(".layoutChoice").click();await settle();
check((await api("discoveryState")).active,"return to native list");
sgCentre.click();await settle();check(!(await api("discoveryState")).active,"hawker view remains available");
sgRestaurant.click();await settle();check((await api("discoveryState")).active,"restaurant return");
return "PASS native discovery, dock order, search, large photos and hawker switching";
JS
run <<'JS'
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const wait=()=>new Promise(r=>setTimeout(r,400));
const state=async(args={})=>{await wait();return api("restaurantState",args)};
home();sgDirectory("Beach Road");sgList.querySelector(".card").click();
const shop=await state();
check(shop.active&&!shop.menu&&shop.count===table.length,"native table");
check(shop.links.some(url=>url.startsWith("https://www.google.com/maps/dir/")),"native navigation destination");
await state({tap:"查看完整菜单"});
const menuState=await state();
check(menuState.menu&&menuState.count===menu().length,"native menu");
await state({query:"Satay"});
const filtered=await state();
check(filtered.count===1&&filtered.visibleRows===1,"native search result");
const id=menu().find(i=>food[i][1].includes("Satay")),old=table.includes(id)?qty(id):0;
await state({tap:"添加"+food[id][0]});
const changed=await state();
check(table.includes(id)&&qty(id)===old+1&&changed.total!==shop.total,"native add and total");
await state({tap:"减少"+food[id][0]+"份数"});
const restored=await state();
check(restored.total===shop.total,"native quantity rollback");
await state({tap:"查看这一桌"});
check(!(await state()).menu,"native tray return");
await state({tap:"份量与费用"});await wait();
check(d.open&&d.querySelector("#feesForm"),"native fee entry");
d.close();await wait();home();
check(!(await state()).active,"release restaurant on exit");
return "PASS UIKit restaurant, menu search, quantities, total, tray and fees";
JS
