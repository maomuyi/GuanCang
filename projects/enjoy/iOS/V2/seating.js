// A tasting menu is priced per cover, unlike a shared dish or a course.
// Use stable menu identifiers, never a keyword from a guest's note or scan.
const seating=(()=>{
  const menus=new Map()
  for(const group of singaporeMenus){
    if(!['lesamis','odette','lab'].includes(group.code))continue
    for(const [postal] of group.outlets){
      const g=guides.get('sg-'+group.code+'-'+postal)
      if(!g)continue
      for(const d of guides.menus(g))menus.set(d.id,{g,d,period:guides.period(d),whole:g.key==='amis'})
    }
  }
  const kind=i=>menus.get(i?.dish||i?.id)
  const covers=a=>(a.items||[]).filter(i=>kind(i))
  // Children's seats stay in the party. Never manufacture a children's
  // price by assigning them an adult tasting menu.
  const adults=a=>Number(a.count)-Number(a.children||0)
  const sum=rows=>rows.reduce((n,i)=>n+Number(i.qty),0)
  const changeGuests=()=>t('已覆盖全桌。请在「这一桌」调整人数。','Everyone is covered. Change the party size in My table.')
  function issue(a){
    if(!a||a.status==='ended')return ''
    const selections=covers(a)
    if(!selections.length)return ''
    if(selections.some(i=>kind(i).g.id!==a.store))return t('菜单与餐厅不符，请重新选择。','Choose a menu from this restaurant.')
    if(selections.some(i=>kind(i).whole)&&new Set(selections.map(i=>i.dish)).size>1)
      return t('全桌须选同一套品鉴菜单，请保留其中一套。','Choose one tasting menu for the entire table.')
    const times=new Set(selections.map(i=>kind(i).period).filter(Boolean))
    if(times.size>1)return t('午餐和晚餐菜单不能同桌混用。','Choose one service, lunch or dinner.')
    if(times.size && plannedPeriod(a) && !times.has(plannedPeriod(a)))
      return t('菜单与用餐时段不符，请核对时间或改选菜单。','The menu is for a different service. Check the time or menu.')
    const gap=adults(a)-sum(selections)
    return gap>0?t('还有 '+gap+' 位未选菜单。','Menus still needed for '+gap+'.'):
      gap<0?t('菜单多选了 '+(-gap)+' 位，请调整。','Menus exceed the party size by '+(-gap)+'.'):''
  }
  function prepare(a,item){
    const info=kind(item)
    if(!info)return null
    const rows=covers(a),n=adults(a)
    if(info.g.id!==a.store||!(n>0)||!Number.isInteger(n)||a.owner===false||a.guestView){
      toast(t('请由发起人选择菜单。','Ask the host to choose the menu.'))
      return false
    }
    if(info.period && plannedPeriod(a) && info.period!==plannedPeriod(a)){
      toast(t('请按用餐时间选择午餐或晚餐菜单。','Select a menu for the planned service.'))
      return false
    }
    const different=rows.some(i=>i.dish!==item.dish)
    const replace=info.whole&&different||rows.some(i=>info.period&&kind(i).period&&info.period!==kind(i).period)
    const qty=Number(item.qty)||1
    const remainder=n-sum(rows)
    const fresh={...item,qty,locked:true}
    const booked=a.status==='dining'||a.told?.length||a.served?.length
    if(replace){
      if(booked||rows.some(i=>i.partyMember)){
        toast(t('已有菜单告知餐厅或由同桌选择，请先核对原菜单。','Check the existing menus with the restaurant and guests first.'))
        return false
      }
      const fee=item.price==null?'':guides.cost({...item,price:item.price*n})
      if(!confirm(t('将全桌 '+n+' 位改为 '+info.d.en+'？原品鉴菜单将替换。','Switch all '+n+' guests to '+info.d.en+'? This replaces the previous tasting menu.')+' '+fee))return false
      return [...a.items.filter(i=>!kind(i)),{...fresh,qty:n}]
    }
    if(qty>n||qty<=0||!Number.isInteger(qty)){toast(changeGuests());return false}
    if(!rows.length){
      // One tap on a new menu covers the table. Respect explicit partial
      // quantities on flexible menus, and flag unassigned seats until filled.
      if(info.whole||qty===1)fresh.qty=n
      return [...a.items,fresh]
    }
    const next=a.items.map(i=>({...i}))
    const same=next.find(i=>i.dish===item.dish&&!i.partyMember&&i.price===item.price&&i.spec===item.spec&&(i.note||'')===(item.note||''))
    if(info.whole&&remainder>0)fresh.qty=remainder
    if(remainder<fresh.qty){
      // Switching one guest (e.g. to a vegetarian menu) never silently
      // replaces anyone else's choice, note or acknowledged order.
      const choices=next.filter(i=>kind(i)&&i.dish!==item.dish&&!i.partyMember&&!i.note)
      if(info.whole||remainder!==0||booked||choices.length!==1||choices[0].qty<qty){
        toast(changeGuests())
        return false
      }
      if(!confirm(t('已选齐 '+n+' 位。将其中 '+qty+' 位的 '+choices[0].en+' 改为 '+item.en+'？',
        'All seats covered. Switch '+qty+' from '+choices[0].en+' to '+item.en+'?')))return false
      choices[0].qty-=qty
      if(!choices[0].qty)next.splice(next.indexOf(choices[0]),1)
    }
    if(same)same.qty+=fresh.qty
    else next.push(fresh)
    return next
  }
  // Preserve allocated vegetarian places on resize. If the party shrinks
  // below that allocation, require an explicit edit instead of guessing.
  function resized(a,count){
    const rows=covers(a)
    if(!rows.length||a.status==='dining'||a.told?.length||a.served?.length||rows.some(i=>i.partyMember)||issue(a))return
    const adjust=rows.length===1?rows[0]:rows.find(i=>!guides.isVeg(kind(i).d))
    if(!adjust||adjust.qty+count-a.count<1)return
    return {index:a.items.indexOf(adjust),qty:adjust.qty+count-a.count}
  }
  function summary(a){
    const rows=covers(a)
    if(!rows.length)return ''
    const invalid=issue(a)
    const fee=a.children?t('仅计成人套餐，儿童入席和费用待确认，税费另计。','Adult menus only. Confirm child seating and cost. Fees extra.'):t('仅计菜单，未含服务费和消费税。','Menu only, before service and GST.')
    const mixed=rows.length>1&&new Set(rows.map(i=>i.dish)).size>1
    return '<div class="seat-summary">'+(invalid?'<p class="caution" role="alert" data-figure-mode="slide">'+esc(invalid)+'</p>':
      '<span>'+esc(mixed?t('不同菜单同桌，请先联系餐厅确认。','Confirm mixed menus with the restaurant.'):
        kind(rows[0]).whole?t('全桌同选 · 按位','Same menu for the table'):t('每位一套','One menu per guest'))+'</span>')+
      '<small>'+fee+'</small></div>'
  }
  return {kind,issue,prepare,resized,summary,covers,adults,changeGuests}
})()
