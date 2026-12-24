// Vertical bands are attached to the recognized row itself. Reordering or
// removing rows never assigns a neighbour's coordinates to a new dish.
// Photos without observations keep their regular zoom-only interaction.
const scanLens=(()=>{
  const selections=new WeakMap()
  const currentShot=()=>{
    const {id,p}=current()
    if(id==='X04')return p.draft?.shots?.[p.page||0]
  }
  const valid=row=>{
    const band=row?.imageBand
    return Array.isArray(band)&&band.length===2 && band.every(Number.isFinite) &&
      band[0]>=0 && band[1]<=1 && band[0]<band[1] && band[1]-band[0]<.26
  }
  function reading(){
    const {id,p}=current()
    if(id==='D02'){
      if(p.cn || p.originPage!==(p.index||0) || p.line==null)return
      const v=store(p.store)
      return v?.original?.[p.originPage]?.find(row=>row.sourceLine===p.line)
    }
    const shot=currentShot()
    if(!shot)return
    const last=selections.get(shot)
    if(last && shot.rows.includes(last))return last
    const row=shot.rows.find(r=>r.uncertain&&!r.verified) || shot.rows.find(valid)
    if(row)selections.set(shot,row)
    return row
  }
  function box(img){
    if(!img?.naturalWidth || !img.offsetWidth || !img.offsetHeight)return null
    const scale=Math.min(img.offsetWidth/img.naturalWidth,img.offsetHeight/img.naturalHeight)
    const width=img.naturalWidth*scale,height=img.naturalHeight*scale
    return {x:img.offsetLeft+(img.offsetWidth-width)/2,y:img.offsetTop+(img.offsetHeight-height)/2,width,height}
  }
  function paint(source,row,crop=false){
    if(!source)return
    const img=source.querySelector('img')
    const glow=source.querySelector('.paper-band')
    const framed=valid(row) && !!img
    source.classList.toggle('with-observation',framed)
    source.classList.toggle('is-strip',framed&&crop)
    if(!framed){glow?.remove();return}
    const [start,end]=row.imageBand
    const center=(start+end)/2
    source.style.setProperty('--observed-at',(center*100)+'%')
    if(!img.naturalWidth)return
    const rect=box(img)
    if(!rect)return
    const mark=glow||document.createElement('span')
    mark.className='paper-band'
    mark.setAttribute('aria-hidden','true')
    const left=crop?0:rect.x, width=crop?source.clientWidth:rect.width
    const height=Math.min((crop?source.clientHeight:rect.height),Math.max(crop?30:8,(end-start)*rect.height+(crop?14:6)))
    const mid=crop?source.clientHeight/2:rect.y+center*rect.height
    const top=Math.max(crop?0:rect.y,Math.min((crop?source.clientHeight:rect.y+rect.height)-height,mid-height/2))
    Object.assign(mark.style,{left:left+'px',width:width+'px',top:top+'px',height:height+'px'})
    if(!glow)source.append(mark)
  }
  const original=()=>document.querySelector('#app .m-view > .scan-picture,#app .original-page.scan-original')
  function sync(){
    const id=current().id
    if(id!=='X04'&&id!=='D02')return
    const source=original()
    const row=reading()
    paint(source,row,id==='X04' && !['duoOpen','duoTurn'].includes(duo.status().mode))
    if(id==='X04'){
      const shot=currentShot()
      const target=shot?.rows.indexOf(row)
      for(const node of document.querySelectorAll('.review-item.observed'))node.classList.remove('observed')
      if(valid(row) && source)document.getElementById('review-item-'+target)?.classList.add('observed')
    }
    const zoom=picker.open && picker.querySelector('.menu-viewer .menu-zoom')
    if(zoom)paint(zoom,row)
    if(id==='D02'){
      for(const holder of [source,zoom])if(holder)scanLight.annotations(holder,box(holder.querySelector('img')))
    }
  }
  function select(n){
    const shot=currentShot(),picked=shot?.rows[n]
    if(!picked)return
    selections.set(shot,picked)
    sync()
  }
  // Bring the next questionable amount into view without opening the
  // keyboard, auto-checking a row or stealing a correction in progress.
  let guideToken=0,trail
  function endGuide(){
    ++guideToken
    trail?.remove()
    trail=null
  }
  function guideIssue(after=-1) {
    endGuide()
    const token=guideToken,page=current(),shot=currentShot()
    if(!shot||!page.p.draft.currency)return
    const pending=shot.rows.map((row,n)=>({row,n})).filter(({row})=>row.uncertain&&!row.verified)
    const next=pending.find(({n})=>n>after)||pending[0]
    document.querySelectorAll('.review-item.price-check').forEach(el=>el.classList.remove('price-check'))
    if(!next)return
    const {row,n}=next
    select(n)
    const field=document.getElementById('scan-'+n+'-price')
    if(!field)return
    field.closest('.review-item')?.classList.add('price-check')
    function show(){
      if(token!==guideToken||page!==current()||!field.isConnected||row.verified||document.hidden||
        document.activeElement?.matches('textarea,input:not([type=checkbox])'))return
      keepVisible(field)
      if(motion.reduce.matches)return
      requestAnimationFrame(()=>{
        if(token!==guideToken||!field.isConnected||motion.reduce.matches||currentShot()!==shot)return
        const band=valid(row)&&original()?.querySelector('.paper-band')
        const a=band&&band.getBoundingClientRect(),b=field.getBoundingClientRect()
        if(!a?.width||a.bottom<0||a.top>innerHeight||!b.width||b.top>innerHeight)return
        const target=trail=document.createElement('i')
        target.className='price-guide'
        target.setAttribute('aria-hidden','true')
        target.style.width=b.width+'px'
        target.style.left=b.x+'px'
        target.style.top=(b.bottom-2)+'px'
        document.body.append(target)
        const anim=target.animate([
          {transform:'translate('+(a.x-b.x)+'px,'+(a.bottom-b.bottom)+'px) scaleX('+a.width/b.width+')',opacity:.85},
          {transform:'none',opacity:1,offset:.72},{transform:'none',opacity:0}
        ],{duration:305,easing:'cubic-bezier(.21,.76,.23,1)'})
        const done=()=>{target.remove();if(trail===target)trail=null}
        anim.finished.then(done,done)
      })
    }
    requestAnimationFrame(show)
  }
  for(const type of ['pointerdown','keydown','pagehide','resize'])window.addEventListener(type,endGuide,true)
  motion.reduce.addEventListener('change',endGuide)
  function keepVisible(input){
    if(!input)return
    const bounds=input.getBoundingClientRect()
    const nav=document.querySelector('.review-jump')
    let top=(document.querySelector('.topbar')?.offsetHeight||60)+10
    if(nav && getComputedStyle(nav).position==='sticky'){
      top=Math.max(top,(parseFloat(getComputedStyle(nav).top)||0)+nav.offsetHeight+9)
    }
    const dock=document.querySelector('.m-dock')
    const bottom=Math.min((visualViewport?.height||innerHeight)+(visualViewport?.offsetTop||0),
      dock?.getBoundingClientRect().top||innerHeight)-10
    if(bottom-top<bounds.height+6)return
    if(bounds.top<top)scrollBy(0,bounds.top-top)
    else if(bounds.bottom>bottom)scrollBy(0,bounds.bottom-bottom)
  }
  // Avoid inferring a price when observations touch, overlap or are absent.
  function locate(point,source){
    const img=source.querySelector('img'), rect=box(img)
    if(!rect || source.classList.contains('is-strip'))return -1
    const bounds=source.getBoundingClientRect()
    const x=(point.clientX-bounds.x)*source.offsetWidth/bounds.width
    const y=(point.clientY-bounds.y)*source.offsetHeight/bounds.height
    if(x<rect.x || x>rect.x+rect.width)return -1
    const unit=(y-rect.y)/rect.height
    const rows=currentShot()?.rows||[]
    const hits=rows.filter(row=>valid(row)&&row.imageBand[0]-.009<=unit&&unit<=row.imageBand[1]+.009)
    return hits.length===1?rows.indexOf(hits[0]):-1
  }
  function zoom(source,viewer){
    const {id,p}=current()
    if(id==='D02'){sync();return}
    if(id!=='X04'||!source.matches('.scan-picture'))return
    const shot=currentShot()
    if(!shot?.rows.some(valid))return
    const zoom=viewer.querySelector('.menu-zoom')
    const available=shot.rows.filter(valid)
    let pos=available.indexOf(reading())
    const label=document.createElement('div'),controls=document.createElement('footer')
    viewer.classList.add('cinema-viewer','source-viewer')
    label.className='viewer-title'
    label.setAttribute('aria-live','polite')
    viewer.prepend(label)
    controls.className='page-controls'
    controls.innerHTML=ib('back',t('上一行','Previous line'),'','previous')+
      '<button type="button" class="viewer-toggle">'+t('核对这项','Check this item')+'</button>'+
      ib('next',t('下一行','Next line'),'','next')
    viewer.append(controls)
    function update(){
      const row=available[pos]
      motion.sync(label,'<b>'+esc(row?.en||row?.name||t('菜单原图','Original menu'))+'</b>'+
        (row?'<small data-figure-mode="slide">'+esc((pos+1)+' / '+available.length)+'</small>':''),{track:false})
      controls.querySelector('.previous').disabled=pos<=0
      controls.querySelector('.next').disabled=pos>=available.length-1
      controls.querySelector('.viewer-toggle').disabled=!row
      if(row)select(shot.rows.indexOf(row))
      requestAnimationFrame(()=>paint(zoom,row))
    }
    zoom.addEventListener('click',event=>{
      if(!event.detail||zoom.classList.contains('magnified'))return
      const n=locate(event,zoom)
      if(n<0 || shot.rows[n]===available[pos])return
      event.stopImmediatePropagation()
      pos=available.indexOf(shot.rows[n])
      update()
    },true)
    controls.onclick=event=>{
      const b=event.target.closest('button')
      if(!b || b.disabled || p!==current().p)return
      if(b.classList.contains('viewer-toggle')){
        const row=shot.rows.indexOf(available[pos])
        // The viewer normally returns to the old scroll offset. An explicit
        // row jump is different: focus and offset must follow the selected row.
        viewer.dataset.follow='true'
        picker.close()
        if(row>=0 && currentShot()===shot){
          mn.inspect(p.page||0,row,'price')
          requestAnimationFrame(()=>keepVisible(document.getElementById('scan-'+row+'-price')))
        }
        return
      }
      if(zoom.classList.contains('magnified'))zoom.click()
      pos+=b.classList.contains('next')?1:-1
      update()
    }
    update()
  }
  document.addEventListener('click',event=>{
    if(current().id!=='X04'||!event.detail)return
    const image=event.target.closest('.m-view > .scan-picture:not(.is-strip)')
    if(!image)return
    const index=locate(event,image)
    if(index<0)return
    event.preventDefault();event.stopImmediatePropagation()
    mn.inspect(current().p.page||0,index,'price')
  },true)
  document.addEventListener('focusin',event=>{
    const row=event.target.closest('.review-item')
    if(row){
      select(Number(row.id.slice('review-item-'.length)))
      if(event.target.matches('input'))requestAnimationFrame(()=>{if(event.target===document.activeElement)keepVisible(event.target)})
    }
  })
  document.addEventListener('keydown',event=>{
    if(current().id!=='X04' || event.key!=='Enter' || event.isComposing || !event.target.matches('.review-item input:not([type=checkbox])'))return
    event.preventDefault()
    const [,n,key]=event.target.id.split('-')
    const page=current().p.page||0
    const shot=currentShot()
    if(key==='en')mn.inspect(page,+n,'price')
    else if(key==='price' && shot?.rows[+n+1])mn.inspect(page,+n+1,'price')
    else event.target.blur()
  })
  let frame=0
  function schedule(){
    if(current().id!=='X04' && current().id!=='D02')return
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(sync)
  }
  document.addEventListener('load',e=>{if(e.target.matches?.('.scan-picture img,.scan-original img,.menu-zoom img'))schedule()},true)
  // While scrolling, follow the first fully readable row. Keep an active
  // keyboard field selected until it leaves the working area.
  let following=0
  function follow(){
    following=0
    if(!currentShot() || picker.open || !currentShot().rows.some(valid))return
    const field=document.activeElement?.closest('.review-item')
    const nav=document.querySelector('.review-jump')
    const top=(nav?.getBoundingClientRect().bottom || 0)+2
    const bottom=document.querySelector('.m-dock')?.getBoundingClientRect().top || innerHeight
    if(top>=bottom)return
    if(field){
      const input=document.activeElement.getBoundingClientRect()
      if(input.bottom>top && input.top<bottom)return
    }
    const view=document.querySelector('.review-item')?.getBoundingClientRect()
    if(!view)return
    const x=view.x+view.width*.79
    const y=top+Math.min(115,(bottom-top)*.34)
    const hit=document.elementFromPoint(x,y)?.closest('.review-item')
    if(hit && !hit.classList.contains('observed'))select(Number(hit.id.slice('review-item-'.length)))
  }
  document.addEventListener('scroll',()=>{
    if(current().id==='X04' && !following)following=requestAnimationFrame(follow)
  },{passive:true})
  window.addEventListener('resize',schedule)
  window.addEventListener('enjoy-layout',schedule)
  return {sync,zoom,select,keepVisible,guideIssue,endGuide}
})()
