// In-place navigation on a menu. A portion is still a unique branch SKU.
// Only public menu images can enter the dish reel. Private visit photos
// remain isolated, including when they happen to depict the same dish.
const detailMedia=(()=>{
  function variants(d,v){
    if(!v?.guide || d.kind || !d.spec || d.ambiguousName)return []
    const rows=menuFor(v.id).filter(x=>x.store===v.id && x.name===d.name && x.en===d.en &&
      x.artKey===d.artKey && x.category===d.category && x.period===d.period && !x.soldOut &&
      !x.kind && !!x.spec && !x.ambiguousName)
    if(rows.length<2 || !rows.includes(d))return []
    const names=rows.map(x=>sgGuide.portion(x).spec)
    return names.every(Boolean)&&new Set(names).size===rows.length?rows:[]
  }
  function sizes(d,v){
    const rows=variants(d,v)
    if(!rows.length)return ''
    return '<div class="portion-switch" role="group" aria-label="'+t('切换规格','Change size')+'">'+
      rows.map(x=>'<button type="button" onclick="detailMedia.selectSize('+esc(arg(x.id))+')" aria-pressed="'+
        (d.id===x.id)+'"><b>'+esc(sgGuide.portion(x).spec)+'</b><small>'+esc(displayPrice(x))+'</small></button>').join('')+'</div>'
  }
  function selectSize(id){
    const {id:page,p}=current()
    if(page!=='D03'||p.generating||id===p.dish)return
    const next=variants(dish(p.dish),store(p.store)).find(x=>x.id===id)
    if(!next)return
    const row=document.querySelector('.portion-switch')
    const left=row?.scrollLeft||0
    const prior=p.dish
    const oldPrice=document.querySelector('.dish-heading strong')?.textContent
    if(p.reel)p.reel=p.reel.map(key=>key===prior?id:key)
    p.dish=id
    if(window.speechSynthesis?.speaking)speechSynthesis.cancel()
    render()
    const group=document.querySelector('.portion-switch')
    if(group){
      group.scrollLeft=left
      group.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
    }
    const value=sgGuide.portion(next).spec+' · '+displayPrice(next)
    document.getElementById('announcement').textContent=value
    const price=document.querySelector('.dish-heading strong')
    if(oldPrice && !price?.querySelector('enjoy-figure'))figures.change(price,oldPrice,'blur')
  }
  function revealDish(id){
    if(current().id!=='D01')return
    const node=document.querySelector('[data-motion-key="dish-'+CSS.escape(id)+'"]')
    if(!node || !node.offsetWidth)return
    const nav=document.querySelector('.menu-nav')
    const dock=document.querySelector('.m-dock')
    const gap=(document.querySelector('.topbar')?.offsetHeight||60)+(nav?.offsetHeight||0)+18
    const rect=node.getBoundingClientRect()
    if(rect.bottom>(dock?.getBoundingClientRect().top||innerHeight)-8 || rect.top<gap){
      scrollBy({top:rect.top-gap,behavior:'instant'})
    }
    node.querySelector('.m-title')?.focus({preventScroll:true})
    motion.play(node,[{backgroundColor:'rgba(100,175,255,.25)'},{backgroundColor:'transparent'}],850)
  }
  function sections(){
    const page=current()
    const groups=[...document.querySelectorAll('.m-group:not([hidden])')]
    if(page.id!=='D01'||!groups.length)return
    let selected
    const choices=groups.map((group,n)=>{
      const rows=[...group.querySelectorAll('.m-dish')].filter(el=>el.style.display!=='none')
      const label=group.querySelector('h3').textContent
      const index=group.id.slice(3)
      const active=document.querySelector('[data-group="'+index+'"]')?.getAttribute('aria-current')==='true'
      if(active)selected=n
      return '<button data-section="'+index+'" type="button" aria-current="'+active+'">'+
        '<span>'+esc(label)+'</span><small>'+rows.length+'</small>'+(active?icon('check'):icon('next'))+'</button>'
    }).join('')
    journey.sheet(t('跳到分类','Jump to category'),'<div class="task-body">'+choices+'</div>','menu-sections',panel=>{
      panel.onclick=event=>{
        const row=event.target.closest('[data-section]')
        if(!row || page!==current())return
        picker.close()
        requestAnimationFrame(()=>{
          if(page!==current())return
          mn.jump(Number(row.dataset.section))
          const h=document.querySelector('#m-g'+row.dataset.section+' h3')
          if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
        })
      }
      requestAnimationFrame(()=>{
        const target=panel.querySelector('[aria-current=true]')
        if(target && selected>3)target.scrollIntoView({block:'center'})
      })
    })
  }
  function viewer(source,viewer,tools){
    const entry=current(), p=entry.p
    const isDish=entry.id==='D03' && source.matches('.m-hero:first-child .picture-open') &&
      store(p.store)?.guide && !!menuPhoto(dish(p.dish))
    const paper=entry.id==='D02' && source.matches('.original-page')
    const comparison=paper && !!source.querySelector('.bilingual-paper')
    const album=courses.photosFor(source) || journal.photosFor(source) || community.photosFor(source)
    if(!isDish && !paper && !album)return
    const ids=isDish ? (p.reel || [p.dish]).filter(id=>{
      const d=dish(id)
      return d && d.store===p.store && !d.soldOut && menuPhoto(d)
    }) : []
    const pages=album ? album.images.length : paper?(document.querySelector('.original-pages select')?.options.length||1):ids.length
    let position=album ? album.start : isDish?ids.indexOf(p.dish):Number(p.index||0)
    if(position<0||position>=pages)return
    viewer.classList.add('cinema-viewer')
    const canVisit=album?.images[position].visit
    const title=document.createElement(canVisit?'button':'div')
    if(canVisit)title.onclick=()=>{
      if(!picker.open||!viewer.isConnected)return
      picker.close()
      album.images[position].visit()
    }
    title.className='viewer-title';title.setAttribute('aria-live','polite')
    viewer.prepend(title)
    const footer=document.createElement('footer')
    const pageLabel=t('切换菜单页','Change menu page')
    if((isDish || album) && pages>1){
      footer.className='reel-thumbs'
      footer.setAttribute('aria-label',album?t('用餐照片','Meal photos'):t('同店菜品','Other dishes here'))
      const shots=album?.images || ids.map(id=>({title:name(dish(id)),src:menuPhoto(dish(id)).src}))
      footer.innerHTML=shots.map((shot,i)=>{
        return '<button type="button" aria-label="'+esc([shot.title,shot.meta].filter(Boolean).join(' · '))+'" data-select="'+i+'"><img alt="" loading="lazy" src="'+
          esc(shot.src)+'"></button>'
      }).join('')
    }else if(paper){
      footer.className='page-controls'
      footer.setAttribute('aria-label',pageLabel)
      footer.innerHTML=(pages>1?ib('back',t('上一页','Previous'),'','previous'):'')+
        '<button type="button" class="viewer-toggle"></button>'+(pages>1?ib('next',t('下一页','Next'),'','next'):'')
    }
    if(footer.childElementCount)viewer.append(footer)
    // The wide grid turns into a horizontal strip when the device folds.
    // Only move the strip. The photo and the page behind it stay in place.
    function revealCurrent(){
      const active=footer.children[position]
      if(!active || !footer.clientWidth)return
      if(footer.scrollWidth>footer.clientWidth+1){
        const offset=active.offsetLeft+(active.clientWidth-footer.clientWidth)/2
        footer.scrollTo({left:offset,behavior:'instant'})
      }else if(footer.scrollHeight>footer.clientHeight+1){
        const box=active.getBoundingClientRect(), list=footer.getBoundingClientRect()
        if(box.bottom>list.bottom)footer.scrollTop+=box.bottom-list.bottom
        else if(box.top<list.top)footer.scrollTop-=list.top-box.top
      }
    }
    if(footer.classList.contains('reel-thumbs')){
      const resize=new ResizeObserver(revealCurrent)
      resize.observe(footer)
      picker.addEventListener('close',()=>resize.disconnect(),{once:true})
    }
    function sync(){
      const oldPosition=title.querySelector('small')?.textContent
      if(isDish || album){
        const shot=album?.images[position]
        const d=isDish && dish(p.dish),image=d && menuPhoto(d)
        if(!shot && !image)return
        const nameText=shot?shot.title:name(d)
        const meta=shot ? shot.meta : [image.label,displayPrice(d)].filter(Boolean).join(' · ')
        title.innerHTML='<b>'+esc(nameText)+(canVisit?icon('next'):'')+'</b><small>'+esc(meta)+'</small>'
        if(oldPosition && /^\d+ \/ \d+$/.test(meta))figures.change(title.querySelector('small'),oldPosition)
        Array.from(footer.children).forEach((b,n)=>b.setAttribute('aria-pressed',String(n===position)))
        revealCurrent()
      }else{
        const v=store(p.store)
        const heading=v.scan?.target==='skip'?t('现场菜单','Scanned menu'):name(v)
        title.innerHTML='<b>'+esc(heading)+'</b>'+(pages>1?'<small>'+esc((position+1)+' / '+pages)+'</small>':'')
        if(oldPosition)figures.change(title.querySelector('small'),oldPosition)
        const translate=!comparison && document.querySelector('.original-dock .translate-photo')
        const toggle=translate||document.querySelector('.original-dock button')
        const action=footer.querySelector('.viewer-toggle')
        action.hidden=!toggle
        action.disabled=!!toggle?.disabled
        action.textContent=translate && p.annotation?t('看原图','Original'):toggle?.textContent||''
        if(pages>1){
          footer.querySelector('.previous').disabled=position===0
          footer.querySelector('.next').disabled=position===pages-1
        }
      }
    }
    function move(n,toggle=false){
      if(current()!==entry||!picker.open||!picker.contains(viewer))return
      if(isDish || album)n=(n+pages)%pages
      if(n<0||n>=pages||(n===position&&!toggle))return
      if(album){
        const photo=new Image()
        photo.src=album.images[n].src
        position=n
        tools.change(photo)
        album.changed?.(n)
        sync()
        return
      }
      if(isDish){
        mn.nextDish(ids[n])
        if(p.dish!==ids[n])return
      }else{
        if(!toggle)mn.set('index',n)
        else mn.set('cn',!p.cn)
      }
      position=n
      const next=document.querySelector(isDish?'.m-gallery .m-hero .picture-open img':'.original-page > :first-child')
      if(!next)return picker.close()
      tools.change(next)
      sync()
    }
    footer.onclick=e=>{
      const button=e.target.closest('button')
      if(!button||button.disabled)return
      if(button.dataset.select!=null)return move(Number(button.dataset.select))
      if(button.classList.contains('viewer-toggle')){
        if(comparison||!document.querySelector('.original-dock .translate-photo'))return move(position,true)
        const work=scanLight.translate()
        sync()
        work.then(()=>{if(viewer.isConnected && picker.open && current()===entry)sync()})
        return
      }
      move(position+(button.classList.contains('next')?1:-1))
    }
    viewer.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.metaKey || e.altKey||tools.magnified())return
      e.preventDefault();move(position+(e.key==='ArrowRight'?1:-1))
    }
    const view=viewer.querySelector('.menu-viewport')
    let start,blockClick=false
    view.addEventListener('pointerdown',e=>{
      blockClick=false
      start=e.isPrimary && !tools.magnified() && e.clientX>22 ? {x:e.clientX,y:e.clientY} : null
    })
    view.addEventListener('pointercancel',()=>{start=null})
    view.addEventListener('pointerup',e=>{
      if(!start || tools.magnified())return
      const dx=e.clientX-start.x,dy=e.clientY-start.y
      start=null
      if(Math.abs(dx)<Math.max(45,1.7*Math.abs(dy)))return
      blockClick=true
      move(position+(dx<0?1:-1))
    })
    view.addEventListener('click',e=>{
      if(blockClick && e.detail){e.preventDefault();e.stopImmediatePropagation();blockClick=false}
    },true)
    requestAnimationFrame(()=>{if(picker.contains(viewer))sync()})
  }
  return {sizes,selectSize,sections,viewer,revealDish}
})()
