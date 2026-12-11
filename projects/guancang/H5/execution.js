const RockExecution=(()=>{
 const DAY=86400000;
 function schedule(now=new Date()) {
  const d=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Singapore",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  const [y,m,n]=d.split("-").map(Number), ts=Date.UTC(y,m-1,n), next=Date.UTC(y,m-1+(n>15?1:0),15);
  return {date:new Date(next).toISOString().slice(0,10),days:(next-ts)/DAY};
 }
 function allocate(mask,budget,icNeed){
  const buy={btc:0,ic:0,gold:0,sp:0,reserve:0};
  if(!Number.isFinite(budget)||budget<=0)return buy;
  // Leo's current instruction: a BTC hit takes this cycle's entire new-money
  // pool; never pull from existing holdings or the separate IC reserve.
  if(mask&1){buy.btc=budget;return buy;}
  if((mask&2)&&Number.isFinite(icNeed)&&icNeed>0)
    buy.ic=Math.min(4,Math.floor(budget/(icNeed/4)))*(icNeed/4);
  const balance=budget-buy.ic;
  if(mask&4)buy.gold=balance*.1;
  buy.sp=balance-buy.gold;
  return buy;
 }
 function calculate(replay,horizon,{scenario=0,budget=1000000}={}){
  const prices=replay.reference.map((r,i)=>i===0&&scenario===1?{...r,price:Math.round(r.line*.95*100)/100}:r);
  const mask=prices.reduce((v,r,i)=>r.price<=r.line?v|(1<<i):v,0);
  const icNeed=Number.isFinite(replay.icClose)?replay.icClose*200*4*.361:NaN;
  const allocation=allocate(mask,budget,icNeed);
  const sample=replay.replay[scenario]?.[horizon];
  const odds=sample?.n>=30?Object.fromEntries(Object.keys(allocation).map(k=>[k,{
   hits:sample.counts.reduce((n,c,ix)=>n+(allocate(ix,budget,icNeed)[k]>0?c:0),0),n:sample.n
  }])):null;
  const icExtra=!(mask&1)&&(mask&2)&&Number.isFinite(icNeed)&&icNeed>budget?Math.ceil(icNeed-budget):null;
  return {prices,mask,allocation,odds,icNeed,icExtra,budget,icLots:allocation.ic?Math.round(allocation.ic/(icNeed/4)):0};
 }
 function exposure(model,replay,plan){
  const fx=replay.fx, latest=model.equity.at(-1), categories=new Map([
   ["比特币","btc"],["标普 500 ETF","sp"],["黄金","gold"],["中证 500 ETF","ic"]
  ]);
  const before={btc:0,sp:0,gold:0,ic:0};
  if(!Number.isFinite(fx)||fx<=0||!Number.isFinite(latest)||latest<=0)return null;
  for(const l of model.lots) {
   const k=categories.get(l.name), value=l.values.at(-1);
   if(k&&Number.isFinite(value))before[k]+=value*fx;
  }
  const total=latest*fx+plan.budget;
  const rows=Object.fromEntries(Object.keys(before).map(k=>[k,{
   before:before[k],buy:plan.allocation[k],share:(before[k]+plan.allocation[k])/total*100,
   delta:((before[k]+plan.allocation[k])/total-before[k]/(latest*fx))*100
  }]));
  const shown=Object.keys(rows).reduce((sum,k)=>sum+rows[k].before+rows[k].buy,0);
  return {total,otherShare:Math.max(0,(total-shown)/total*100),rows,fx};
 }
 return {schedule,allocate,calculate,exposure};
})();
