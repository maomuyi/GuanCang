// A single sheet for choosing a branch from a plan, meal, photo or new table.
// Venue IDs and the owning form's change guards stay with the caller.
const venuePicker=(()=>{
  const fold=value=>String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[\s’'·.,\-#]/g,'')
  const label=(id,fallback)=>name(store(id)) || fallback
  function field(title,selection,action) {
    return '<button type="button" class="choose-venue" aria-haspopup="dialog" onclick="'+esc(action)+'">'+
      '<span>'+esc(title)+'</span><strong>'+esc(selection)+'</strong>'+icon('next')+'</button>'
  }
  function open({value,extras=[],accept,local=false,venues}) {
    const origin=current()
    const items=(venues || stores()).filter(v=>!local || !s.offline || locallyAvailable(v.id))
    const recent=new Set([value,...activeTables().map(a=>a.store),...s.favStores,...s.meals.slice(0,12).map(m=>m.store)])
    const entries=items.map(v=>({v,words:fold([v.name,v.en,v.address,v.area].join(' '))}))
    entries.sort((a,b)=>Number(b.v.id===value)-Number(a.v.id===value) ||
      Number(recent.has(b.v.id))-Number(recent.has(a.v.id)))
    const sheet=document.createElement('section')
    sheet.className='venue-picker'
    sheet.innerHTML='<div class="between"><h2 id="branch-prompt">'+(venues?t('选择分店','Choose a branch'):t('选择门店','Choose a place'))+'</h2>'+
      ib('close',t('关闭','Close'),'picker.close()')+'</div>'+
      '<label class="picker-query">'+icon('search')+'<input type="search" autocomplete="off" aria-label="'+
      t('搜索门店','Search places')+'" placeholder="'+t('店名、地址或邮编','Name, address or postcode')+'"></label>'+
      (extras.length ? '<div class="place-shortcuts">'+extras.map(([key,text],i)=>
        '<button type="button" data-extra="'+i+'" class="chip"'+(key===value?' aria-current="true"':'')+'>'+esc(text)+'</button>').join('')+'</div>' : '')+
      '<div class="branch-results"></div>'
    const input=sheet.querySelector('input'), list=sheet.querySelector('.branch-results')
    let matches=[]
    function draw() {
      const terms=input.value.trim().split(/\s+/).map(fold).filter(Boolean)
      matches=terms.length ? entries.filter(entry=>terms.every(term=>entry.words.includes(term))) : entries
      lazyList.fill(list,matches,({v},i)=>
        '<button type="button" class="line" data-choice="'+i+'" aria-label="'+
        esc(venues && v.address ? name(v)+' · '+v.address : name(v))+'"'+
        (!venues && v.address?' aria-describedby="venue-address-'+i+'"':'')+
        (v.id===value?' aria-current="true"':'')+'>'+
        (v.img ? pic(v.img) : icon('map'))+'<span class="grow"><b>'+esc(name(v))+'</b>'+
        (v.address?'<small id="venue-address-'+i+'">'+esc(v.address)+'</small>':'')+'</span>'+
        (v.id===value?icon('check'):'')+'</button>',
        {empty:'<p role="status">'+t('找不到这家店','No matching places')+'</p>'})
    }
    input.oninput=()=>draw()
    input.onkeydown=event=>{
      if (event.key==='Enter' && !event.isComposing && matches.length===1) {
        event.preventDefault()
        list.querySelector('[data-choice]')?.click()
      }
    }
    sheet.onclick=event=>{
      const node=event.target.closest('button')
      if (!node || current()!==origin || !picker.open || !sheet.isConnected) return
      const key=node.hasAttribute('data-extra')?extras[+node.dataset.extra]?.[0]:matches[+node.dataset.choice]?.v.id
      if (key==null) return
      picker.close()
      accept(key)
    }
    draw()
    picker.replaceChildren(sheet)
    picker.setAttribute('aria-labelledby','branch-prompt')
    picker.addEventListener('close',()=>{
      if (!picker.querySelector('.venue-picker') || !picker.open) picker.removeAttribute('aria-labelledby')
      if (!picker.open && sheet.isConnected) sheet.remove()
    },{once:true})
    if (!picker.open) picker.showModal()
    picker.scrollTop=0
  }
  // Use the same filter and branch-owned IDs when logging several dishes
  // or choosing a single wish. A closed sheet never commits a partial edit.
  function menu({store:id,chosen=[],multiple=false,accept}) {
    const entry=current(), venue=store(id)
    if (!venue) return
    const options=menuFor(id)
    const rows=options.map((d,i)=>({i,d,
      query:fold([d.name,d.en,d.spec,d.category,d.categoryEn].join(' ')),
      spec:sgGuide.portion(d).spec,
    }))
    const selected=new Set()
    const sheet=document.createElement('section')
    sheet.className='venue-picker menu-picker'
    const prompt=t('选择菜品','Choose dishes')
    sheet.innerHTML='<div class="between"><h2 id="dish-prompt">'+prompt+'</h2>'+
      ib('close',t('取消','Cancel'),'picker.close()')+'</div>'+
      '<label class="picker-query">'+icon('search')+'<input type="search" autocomplete="off" aria-label="'+
      t('搜索菜品','Search dishes')+'" placeholder="'+t('菜名或规格','Dish or portion')+'"></label>'+
      '<div class="branch-results"></div>'+(multiple ?
        '<div class="menu-pending" hidden></div><footer><output class="added-price"></output><button class="primary menu-accept"></button></footer>':'')
    const input=sheet.querySelector('input'), list=sheet.querySelector('.branch-results')
    const apply=sheet.querySelector('.menu-accept'),pending=sheet.querySelector('.menu-pending')
    const price=sheet.querySelector('.added-price')
    const currentRows=()=>[...selected].map(i=>rows[i])
    let visible=rows
    function draw() {
      const terms=input.value.trim().split(/\s+/).map(fold).filter(Boolean)
      const query=fold(input.value)
      const key=query && dishArt.identity({en:input.value})
      const exact=query ? rows.filter(({d})=>
        (key && d.artKey===key) || [d.name,d.en].some(n=>fold(n)===query)) : []
      visible=exact.length ? exact : rows.filter(row=>terms.every(k=>row.query.includes(k)))
      lazyList.fill(list,visible,({d,spec,i})=>{
        const on=chosen.includes(d.id)
        const sub=[d.ambiguousName && name(d)!==d.en && d.en,spec].filter(Boolean)
        const image=menuPhoto(d)
        const price=d.price!=null || d.kind==='market' ? displayPrice(d) : ''
        return '<button class="line" type="button" data-index="'+i+'" aria-pressed="'+(on || selected.has(i))+'"'+
          (multiple && on?' disabled':'')+'>'+pic(image?.src)+'<span class="grow"><b>'+esc(name(d))+'</b>'+
          (sub.length?'<small>'+esc(sub.join(' · '))+'</small>':'')+'</span>'+
          (price?'<span class="price">'+esc(price)+
            enjoyRates.hint(d.price,d.currency || venue.currency,{unit:priceUnit(d)})+'</span>':'')+
          (multiple || on ? '<span class="menu-check">'+icon('check')+'</span>':icon('next'))+'</button>'
      },{empty:'<p role="status">'+t('没有匹配的菜品','No matching dishes')+'</p>'})
      refresh()
    }
    function refresh() {
      if (!apply) return
      pending.hidden=!selected.size
      const choices=currentRows()
      pending.innerHTML=choices.map(({d,spec,i})=>{
        const label=[name(d),spec].filter(Boolean).join(' · ')
        return '<button type="button" data-drop="'+i+'" aria-label="'+esc(t('移除 ','Remove ')+label)+'">'+
          pic(menuPhoto(d)?.src,'')+'<span>'+esc(label)+'</span>'+icon('close')+'</button>'
      }).join('')
      const currency=venue.currency || 'SGD'
      const known=choices.filter(({d})=>d.price!=null && d.price!=='' && Number.isFinite(+d.price) &&
        d.kind!=='market' && (!d.currency||d.currency===currency))
      price.hidden=!choices.length
      motion.sync(price,choices.length===known.length ? '<small>'+t('新增小计','Added subtotal')+'</small>'+
        '<b>'+esc(money(known.reduce((sum,{d})=>sum+Math.round(+d.price*100),0)/100,currency))+'</b>' :
        '<small>'+t('有待确认价格','Some prices pending')+'</small>',{track:false})
      apply.disabled=!selected.size
      figures.write(apply,selected.size ? t('添加 '+selected.size+' 道菜','Add '+selected.size+(selected.size===1?' dish':' dishes')) :
        t('添加菜品','Add dishes'),'pop')
    }
    input.oninput=()=>draw()
    input.onkeydown=event=>{
      if(event.key!=='Enter'||event.isComposing||visible.length!==1)return
      event.preventDefault()
      if(!multiple || !selected.has(visible[0].i))list.querySelector('[data-index]')?.click()
    }
    sheet.onclick=event=>{
      const button=event.target.closest('button')
      if (!button || button.disabled || current()!==entry || !sheet.isConnected || !picker.open) return
      if (button.hasAttribute('data-drop')) {
        const id=Number(button.dataset.drop)
        const pos=[...selected].indexOf(id)
        selected.delete(id)
        list.querySelector('[data-index="'+id+'"]')?.setAttribute('aria-pressed','false')
        refresh()
        if(event.detail===0)(pending.children[Math.min(pos,selected.size-1)]||input).focus({preventScroll:true})
        return
      }
      if (button.hasAttribute('data-index')) {
        const n=Number(button.dataset.index)
        if (selected.has(n)) selected.delete(n)
        else selected.add(n)
        if (multiple) {
          button.setAttribute('aria-pressed',String(selected.has(n)))
          refresh()
          if(selected.has(n))pending.scrollLeft=pending.scrollWidth
          return
        }
      } else if (button!==apply) return
      const items=currentRows().map(r=>r.d)
      if (!items.length || items.some(d=>dish(d.id)?.store!==id)) return
      picker.close()
      accept(items)
    }
    draw()
    picker.replaceChildren(sheet)
    picker.setAttribute('aria-labelledby','dish-prompt')
    picker.addEventListener('close',()=>{
      if (picker.getAttribute('aria-labelledby')==='dish-prompt' && !picker.open) picker.removeAttribute('aria-labelledby')
      if (!picker.open && sheet.isConnected) sheet.remove()
    },{once:true})
    if (!picker.open) picker.showModal()
    picker.scrollTop=0
  }
  return {open,field,label,menu}
})()
