#!/bin/bash
# Run after smoke.sh against the isolated QA app and a running loopback model.
set -euo pipefail
device=${1:?Pass the QA simulator UDID}
id=studio.wukong.enjoy.qa
dir="$(xcrun simctl get_app_container "$device" "$id" data)/Documents"
: > "$dir/result"
cat > "$dir/test.js" <<'JS'
const check=(yes,message)=>{if(!yes)throw Error(message)};
const wait=async(test,why)=>{
  for(let i=0;i<1200;i++){
    if(test())return;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw Error(why+" "+d.innerText.slice(0,350));
};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const report=[];
try {
  if(d.open)d.close();
  home();
  ask();
  await sleep(450);
  const wishField=d.querySelector("#wish");
  wishField.value="四位用餐，总预算 160，不吃花生";
  wishField.dispatchEvent(new Event("input",{bubbles:true}));
  const understand=[...d.querySelectorAll("button")].find(b=>b.textContent==="用本机模型理解需求");
  understand.click();
  await wait(()=>!understand.disabled,"home intent");
  check(d.querySelector("#count").value==="4" && cap.value==="40" && ban.value.includes("花生"),"home conditions "+d.innerText);
  report.push("home intent");
  d.close();pendingWish=null;
  await sleep(400);
  const name="本机模型验收"+Date.now();
  mutateCatalog(c=>c.places.push({name,address:"测试街",city:"新加坡",currency:"SGD"}));
  const store=catalog.places.length+3;
  openShop(store);
  scanMenu();
  const canvas=document.createElement("canvas");
  canvas.width=1100;canvas.height=620;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="white";ctx.fillRect(0,0,1100,620);
  ctx.fillStyle="black";ctx.font="46px Arial";
  ["DINNER MENU (SGD)","Chicken Rice 12.00","Garlic Greens 8.00","Shrimp Soup 16.00","Steamed Tofu 10.00","Laksa 15.00"].forEach((line,i)=>ctx.fillText(line,60,70+i*92));
  const file=new File([await new Promise(resolve=>canvas.toBlob(resolve))],"menu.png",{type:"image/png"});
  const transfer=new DataTransfer();transfer.items.add(file);
  albumPhoto.files=transfer.files;albumPhoto.dispatchEvent(new Event("change",{bubbles:true}));
  await wait(()=>d.querySelector(".localRead button"),"Vision preview");
  d.querySelector(".localRead button").click();
  await wait(()=>!d.querySelector(".localRead button").disabled,"model recognition");
  const use=d.querySelector(".reviewActions .blue");
  check(use,d.querySelector(".localRead").innerText);
  use.click();
  await sleep(600);
  const form=d.querySelector("#reviewMenu form");
  check(form.querySelectorAll(".scanDish").length===5,"expected five dishes "+d.innerText.slice(0,200));
  check(form.querySelector("[name=readIngredients]"),"editable ingredients");
  report.push("Vision + Qwen menu");
  form.requestSubmit();
  await wait(()=>!d.open,"save reviewed menu");
  const ids=catalog.dishes.flatMap((x,i)=>x.store===store?[i+8]:[]);
  check(ids.length===5 && ids.every(i=>dishInfo(i).cn),"saved translations");
  const shrimp=ids.find(i=>/shrimp/i.test(dishInfo(i).raw));
  const rice=ids.find(i=>/chicken/i.test(dishInfo(i).raw));
  check(food[rice][2]===12 && food[shrimp][2]===16,"prices");
  n=1;budget=0;avoid="";table=[rice];locks=[rice];counts={};meal();
  comparePlans();
  const input=d.querySelector("[name=request]");
  input.value="两个人一共三十五新币，不吃虾，想吃清淡一点，多一点蔬菜";
  input.form.requestSubmit();
  await wait(()=>!input.form.querySelector(".blue").disabled,"intent");
  const card=d.querySelector(".localPlans .proposal");
  check(card,d.innerText.slice(0,400));
  check(n===1 && budget===0 && table.length===1,"preview changed order");
  await wait(()=>!card.querySelector("output").value.startsWith("正在"),"explanation");
  const reason=card.querySelector("output").value;
  check(reason && !reason.includes("暂时"),"missing explanation");
  report.push(reason);
  card.querySelector(".blue").click();await sleep(500);
  check(n===2 && budget===17.5 && costOf(table)<=35 && locks.includes(rice) && table.includes(rice) && !table.includes(shrimp),"constraints "+JSON.stringify({n,budget,table,locks,avoid}));
  report.push(totalText(table),avoid);
  revert();
  check(n===1 && budget===0 && avoid==="" && table.length===1,"undo conditions");
  const bridge=window.api;
  try {
    window.api=(action,body)=>action==="localMenuModel" ? Promise.reject(Error("offline")) : bridge(action,body);
    comparePlans();
    const request=d.querySelector("[name=request]");
    request.value="两人吃饭";
    await request.form.onsubmit(new Event("submit"));
    check(d.querySelector("#adjustHint").value.includes("不可用") && d.querySelector("[data-plan]:not([hidden])"),"offline fallback");
    window.api=(action,body)=>action==="localMenuModel" ? Promise.resolve(JSON.stringify({people:2,amount:999,perPerson:true,favorIds:[99999]})) : bridge(action,body);
    request.value="2 人，总预算 5";
    await request.form.onsubmit(new Event("submit"));
    check(!d.querySelector(".localPlans .proposal") && d.querySelector(".localPlans").textContent.includes("冲突"),"locked dish over budget");
    report.push("undo + offline + locked budget");
  } finally {window.api=bridge;}
  d.close();await sleep(400);
  inspectDish(rice);await sleep(300);
  const lookup=d.querySelector(".photoLookup");
  lookup.open=true;lookup.querySelector("input").value="Hainanese chicken rice";
  lookup.querySelector("button").click();
  await wait(()=>!lookup.querySelector("button").disabled,"photo search");
  check(lookup.querySelector("section button"),lookup.innerText);
  lookup.querySelector("section button").click();await sleep(400);
  check(dishInfo(rice).referencePhoto?.page.includes("commons.wikimedia.org") && imageLabel(dishInfo(rice)).includes("参考"),"reference attribution");
  report.push("Commons photo saved");
  return "PASS "+report.join(" · ");
} catch(error) {return "FAIL "+report.join(" · ")+" "+error.message+" "+error.stack;}
JS
xcrun simctl launch --terminate-running-process "$device" "$id"
for i in {1..420}; do
  if test -s "$dir/result"; then
    cat "$dir/result"
    echo
    grep -q '^PASS' "$dir/result"
    exit
  fi
  sleep 1
done
exit 1
