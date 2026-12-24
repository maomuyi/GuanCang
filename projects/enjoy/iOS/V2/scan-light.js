// One gesture, one selected sheet, one transition. The sweep is a visual
// reading pass, never a fake percentage or a timer that approves a row.
const scanLight=(()=>{
  let session,curtain
  const clamp=n=>Math.max(0,Math.min(n,1))
  const pause=ms=>new Promise(r=>setTimeout(r,ms))
  const reduced=()=>motion.reduce.matches || document.hidden
  const position=row=>{
    const band=row?.imageBand
    if(!Array.isArray(band) || band.length!==2 || !band.every(Number.isFinite) ||
        band[0]<0 || band[1]>1 || band[0]>=band[1] || band[1]-band[0]>=.26)return
    return {y:(band[0]+band[1])*.5,h:band[1]-band[0]}
  }
  function artwork(shot){
    if(shot?.photo)return shot.photo
    return ''
  }
  function loader(q){
    const index=q.shots[q.selected]?.photo && !q.shots[q.selected].failed ? q.selected:q.step
    const src=artwork(q.shots[index])
    const reading=t('正在读菜单','Reading menu')
    return '<section class="scan-progress" data-sheet="'+index+'">'+
      '<div class="scan-scene" aria-hidden="true">'+(src?pic(src,'still-paper'):icon('document'))+'</div>'+
      '<div class="scan-caption"><h2 role="status">'+reading+'</h2><small></small></div>'+
      btn(t('取消识别','Cancel scan'),'mn.cancelScan()','m-outline scan-cancel')+'</section>'
  }
  function source(){
    const img=document.querySelector('.rehearsal-lens img,.capture-frame img.capture-preview')
    if(!img?.naturalWidth || !img.offsetHeight)return
    const r=img.getBoundingClientRect(),k=Math.min(img.offsetWidth/img.naturalWidth,img.offsetHeight/img.naturalHeight)
    const w=img.naturalWidth*k,h=img.naturalHeight*k
    return [r.x+(r.width-w)/2,r.y+(r.height-h)/2,w,h]
  }
  function label(row,target=t('zh-Hans','en')){
    if(!row?.en && !row?.name)return ''
    if(language(row.en)===target)return row.en
    return mn.scanLabel(row,target)
  }
  function destination(shot){
    const preferred=t('zh-Hans','en')
    const same=shot.rows.every(row=>!row.en || language(row.en)===preferred)
    return same?(preferred==='en'?'zh-Hans':'en'):preferred
  }
  // Estimate the paper under each line from two narrow gaps. Only the
  // non-destructive caption canvas is painted. Keep dark, uneven and
  // cross-origin photos legible with a solid fallback.
  function paperTone(image){
    if(!image?.naturalWidth)return
    try{
      const tile=document.createElement('canvas')
      tile.width=48;tile.height=112
      const ctx=tile.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(image,0,0,48,112)
      const pixels=ctx.getImageData(0,0,48,112).data
      return (y,span)=>{
        const colors=[[],[],[]]
        for(const band of [-.53,.53]){
          const row=Math.round(clamp(y.y+band*y.h)*111)
          for(let i=0;i<10;i++){
            const x=Math.round(47*clamp(span[0]+(span[1]-span[0])*(.1+i*.065)))
            for(let c=0;c<3;c++)colors[c].push(pixels[(row*48+x)*4+c])
          }
        }
        const rgb=colors.map(values=>values.sort((a,b)=>a-b)[11])
        const steady=colors.every(values=>values[16]-values[4]<30)
        if(steady && Math.min(...rgb)>158)return 'rgb('+rgb.join(',')+')'
      }
    }catch{}
  }
  // Never infer geometry from the number of rows. Each annotation has to
  // come from the OCR observation for this page, or an exact demo baseline.
  function paint(marks,shot,compact=false){
    const ctx=marks.getContext('2d')
    const w=marks.width,h=marks.height
    ctx.clearRect(0,0,w,h)
    const tone=paperTone(shot.source)
    const boxes=shot.rows.map((row,i)=>({row,i,at:position(row)})).filter(x=>x.at)
      .sort((a,b)=>a.at.y-b.at.y)
    let drawn=0
    for(const [i,{row,at}] of boxes.entries()){
      const room=Math.min(at.y-(boxes[i-1]?.at.y??-.12),(boxes[i+1]?.at.y??1.12)-at.y)*h
      const height=Math.min(room*.86,Math.max(h*at.h*1.58,w*(compact ? .104 : .088)),h*.092)
      if(height<8 || height<w*.018)continue
      const center=h*at.y
      const top=Math.max(0,Math.min(h-height,center-height/2))
      const left=Math.max(.004,(row.imageSpan?.[0]??.05)-.01)*w
      const right=Math.min(.996,(row.imageSpan?.[1]??.95)+.01)*w
      const unknown=row.uncertain && !row.verified
      const price=unknown || row.price==null || row.price==='' ? '' : Number(row.price).toFixed(2)
      const text=compact?row.caption:label(row)
      if(!text)continue
      const paired=!!row.en&&text!==row.en&&height>=w*.072
      const font=Math.min(height*(paired ? .425 : .62),w*(paired ? .043 : .049))
      ctx.font='600 '+font+'px -apple-system,system-ui,sans-serif'
      ctx.textBaseline='middle'
      const pad=height*(paired ? .14 : .22)
      const paper=tone&&tone(at,row.imageSpan||[.05,.95])
      const draw=(value,x,width,align)=>{
        ctx.beginPath()
        ctx.roundRect(x,top,width,height,height*.22)
        ctx.fillStyle=unknown?'#634527':paper||'#17171a'
        ctx.fill()
        ctx.fillStyle=unknown?'#ffdeb2':paper?'#141416':'#fff'
        ctx.textAlign=align
        const tx=align==='left'?x+pad:x+width-pad
        if(paired&&align==='left'){
          ctx.fillText(value,tx,center-height*.19,width-2*pad)
          ctx.save()
          ctx.globalAlpha=.78
          ctx.font='450 '+font*.8+'px -apple-system,system-ui,sans-serif'
          ctx.fillText(row.en,tx,center+height*.23,width-2*pad)
          ctx.restore()
        }else ctx.fillText(value,tx,center+height*.005,width-2*pad)
      }
      const sum=price?Math.min(w*.35,ctx.measureText((compact?'$':'')+price).width+2*pad):0
      // If Vision did not isolate the price column, leave the trailing
      // portion of the line clear. Never paint a replacement price.
      const stop=Number.isFinite(row.priceStart)&&row.priceStart*w>left&&row.priceStart*w<=right?
        row.priceStart*w-pad*.35:right-Math.max(sum,(right-left)*.31)
      const cap=compact?stop-left:right-left-sum-pad*.68
      if(cap<font*2)continue
      const originalWidth=paired?ctx.measureText(row.en).width*.8:0
      const labelWidth=Math.max(ctx.measureText(text).width,originalWidth)+2*pad
      const width=Math.min(cap,Math.max(labelWidth,shot.lines?w*.48:cap))
      if(!compact || text!==row.en)draw(text,left,width,'left')
      if(compact && row.localId && !unknown && text!==row.en){
        const used=Math.min(width,labelWidth)
        shot.points?.push({id:row.localId,before:(left+used)/w,end:(left+width)/w,y:at.y})
      }
      if(price&&!compact)draw(price,right-sum,sum,'right')
      drawn++
    }
    return drawn
  }
  function caption(q,view,ready,shot){
    const count=q.shots.reduce((n,x)=>n+(x.rows?.length||0),0)
    const total=q.shots.length
    const head=view.querySelector('h2'),sub=view.querySelector('.scan-caption small')
    const review=q.shots.some(x=>x.rows?.some(row=>row.uncertain&&!row.verified))
    const translated=shot?.rows?.some(r=>r.en!==label(r))
    const text=!ready?t('正在读菜单','Reading menu'):!count?t('未读到菜品','No dishes found'):
      review?t('有几处需要核对','A few details to check'):translated?t('正在整理双语菜单','Preparing bilingual menu'):t('正在整理菜单','Preparing menu')
    if(head.textContent!==text)head.textContent=text
    const page=total>1 ? t('第 '+(q.step+1)+' / '+total+' 页','Page '+(q.step+1)+' / '+total) : ''
    const dishes=count && !review?t('已读到 '+count+' 道菜',count+(count===1?' dish':' dishes')):''
    sub.hidden=!page && !dishes
    if(sub.textContent!==[page,dishes].filter(Boolean).join(' · '))motion.sync(sub,
      (page?'<span data-figure-mode="slide">'+esc(page)+'</span>':'')+(page&&dishes?' · ':'')+
      (dishes?'<span data-figure-mode="count" data-figure-enter>'+esc(dishes)+'</span>':''),{track:false})
  }
  // A light DOM fallback uses the same source and the very same labels
  // when a device cannot allocate a GPU context.
  function plain(host,image,marks){
    const frame=document.createElement('div')
    frame.className='flat-document'
    const beam=document.createElement('i')
    beam.className='prism-line'
    frame.append(image.cloneNode(true),marks,beam)
    host.append(frame)
    const ring=document.createElement('span')
    ring.className='prism-echo'
    host.append(ring)
    host.classList.add('use-fallback')
    return (rect,v)=>{
      frame.style.cssText='left:'+rect[0]+'px;top:'+rect[1]+'px;width:'+rect[2]+'px;height:'+rect[3]+'px;transform:rotate('+(-3.4*(1-v.settle))+'deg)'
      beam.style.top=(v.sweep*100)+'%'
      beam.style.opacity=v.gain
      marks.style.clipPath='inset(0 0 '+((1-clamp(v.sweep))*100)+'% 0)'
      if(v.burst){
        const radius=v.burst*(Math.hypot(innerWidth,innerHeight)*.5+Math.min(innerWidth,innerHeight)*.23)
        host.style.setProperty('--expansion',radius+'px')
        ring.style.transform='translate(-50%,-50%) scale('+Math.max(.001,radius/128)+')'
        ring.style.opacity=1-clamp((v.burst-.55)/.45)
        host.classList.add('revealing')
      }
    }
  }
  function mount(view,image,shot,from){
    const host=document.createElement('div')
    host.className='scan-optics'
    host.setAttribute('aria-hidden','true')
    const marks=document.createElement('canvas')
    const factor=Math.min(1.7,1600/Math.max(image.naturalWidth,image.naturalHeight))
    marks.width=Math.max(1,Math.round(image.naturalWidth*factor))
    marks.height=Math.max(1,Math.round(image.naturalHeight*factor))
    const canvas=document.createElement('canvas')
    let gpu=scanOptics.create(canvas,image,marks),fallback
    const usePlain=()=>{
      gpu?.release()
      gpu=null
      canvas.remove()
      fallback=plain(host,image,marks)
    }
    if(gpu)host.append(canvas)
    else usePlain()
    view.append(host)
    view.classList.add('optical')
    const target=view.querySelector('.scan-scene')
    let rect,disposed=false
    function layout(){
      const width=innerWidth,height=innerHeight
      if(disposed||!width||!height)return
      const r=target.getBoundingClientRect()
      if(!r.width||!r.height)return
      // The shader coordinates are viewport-relative. Its first parent
      // can begin after the iOS side bar, then become the full viewport
      // on reveal. Keep the same coordinate origin in both phases.
      const frame=view.getBoundingClientRect()
      host.style.setProperty('--frame-x',-frame.left+'px')
      host.style.setProperty('--frame-y',-frame.top+'px')
      const label=view.querySelector('.scan-caption').getBoundingClientRect()
      const available=Math.max(1,Math.min(r.height,label.top-r.top-18))
      const fit=Math.min(r.width/image.naturalWidth,available/image.naturalHeight)
      const w=image.naturalWidth*fit,h=image.naturalHeight*fit
      rect=[r.x+(r.width-w)*.5,r.y+(available-h)*.5,w,h]
      gpu?.size(width,height)
    }
    layout()
    const changed=()=>{from=null;layout()}
    window.addEventListener('resize',changed)
    window.addEventListener('enjoy-layout',changed)
    const born=performance.now()
    let data={sweep:-.11,gain:0,settle:0,burst:0,clock:0,pulse:0}
    const push=values=>{
      if(disposed||!rect)return
      data={...data,...values}
      const mix=1-Math.pow(1-data.settle,3)
      const box=from&&mix<1 ? rect.map((n,i)=>n*mix+from[i]*(1-mix)):rect
      if(gpu && !gpu.draw(box,data))usePlain()
      if(!gpu)fallback(box,data)
    }
    const stop=()=>{
      if(disposed)return
      disposed=true
      window.removeEventListener('resize',changed)
      window.removeEventListener('enjoy-layout',changed)
      host.remove()
      view.classList.remove('optical')
      gpu?.release()
      marks.width=marks.height=1
    }
    return {host,stop,push,born,stamp(){
      paint(marks,{...shot,source:image})
      gpu?.refresh()
    }}
  }
  function cancel(){
    session?.effect?.stop()
    session=null
    curtain?.()
  }
  async function present(q,ready,active,from){
    cancel()
    const view=document.querySelector('.scan-progress')
    if(!view)return
    const token={q}
    session=token
    const shot=q.shots[+view.dataset.sheet]||q.shots[0]
    const image=view.querySelector('img.still-paper')
    let effect
    if(!reduced() && image){
      try{
        await Promise.race([image.decode(),pause(400)])
        if(!active()||session!==token)return
        if(image.naturalWidth&&!reduced())effect=token.effect=mount(view,image,shot,from)
      }catch{/* A decode problem cannot prevent retry or review. */}
    }
    let start,stage,frame=0
    try{
      while(session===token && active()){
        const finished=ready(),now=performance.now()
        const age=effect?now-effect.born:0
        if(!view.isConnected){if(finished)return;await pause(70);continue}
        const next=Number(finished)+':'+q.step+':'+shot.rows?.length
        if(stage!==next){caption(q,view,finished,shot);stage=next}
        if(finished && (!effect || reduced() || !q.shots.some(x=>x.rows?.length)))return
        if(reduced() && effect){effect.stop();effect=token.effect=null}
        if(finished && start==null){
          start=Math.max(effect.born+(from?135:55),now)
          effect.stamp()
        }
        if(effect){
          const duration=q.shots.length>1 && !shot.lines ? 580 : shot.lines?1250:880
          const fraction=start==null?0:clamp((now-start)/duration)
          const phase=fraction*fraction*(3-2*fraction)*.67+fraction*.33
          const sweep=-.105+1.23*phase
          const gain=clamp(fraction*8)*clamp((1-fraction)*8)
          effect.push({sweep,gain,burst:0,clock:age/1000,settle:clamp(age/260),pulse:start==null ? .48+.36*Math.sin(age/290):0})
          if(fraction>=1){
            view.classList.add('ready')
            await pause(shot.lines?155:75)
            return
          }
        }
        if(effect && start!=null){
          await new Promise(resolve=>{
            const timer=setTimeout(()=>{cancelAnimationFrame(frame);resolve()},90)
            frame=requestAnimationFrame(()=>{clearTimeout(timer);resolve()})
          })
        }else await pause(effect&&age<300?17:76)
      }
    }catch{
      effect?.stop()
      token.effect=null
      while(session===token && active() && !ready())await pause(65)
    }finally{
      if(!active() || session!==token){
        effect?.stop()
        if(session===token)session=null
      }
    }
  }
  function reveal(q){
    const effect=session?.q===q && session.effect
    session=null
    if(!effect||reduced()){effect?.stop();return}
    const moved=effect.host
    document.body.append(moved)
    moved.classList.add('transition')
    const entry=current(),start=performance.now()
    let frame,timer
    function done(){
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      effect.stop()
      if(curtain===done)curtain=null
      document.removeEventListener('visibilitychange',done)
      window.removeEventListener('resize',done)
      document.removeEventListener('pointerdown',done,true)
      document.removeEventListener('keydown',done,true)
    }
    function next(now){
      if(current()!==entry || reduced())return done()
      const t=clamp((now-start)/850)
      const burst=1-Math.pow(1-t,2.16)
      effect.push({burst,clock:1.61+t*.84,sweep:1.3,gain:0,pulse:0,settle:1})
      if(t<1)frame=requestAnimationFrame(next)
      else done()
    }
    curtain=done
    // No input is held behind a decorative layer. Interacting, leaving or
    // changing screen posture completes the transition immediately.
    document.addEventListener('visibilitychange',done)
    document.addEventListener('pointerdown',done,true)
    document.addEventListener('keydown',done,true)
    window.addEventListener('resize',done)
    timer=setTimeout(done,1120)
    next(start)
  }
  // Translation is an optional display layer. Keep the original page, its
  // OCR, prices, manual corrections and restaurant identity intact.
  const translated=new WeakMap()
  let translation=0
  async function askDevice(message){
    let timer
    try{
      return await Promise.race([
        deviceRequest(message),
        new Promise(resolve=>{timer=setTimeout(resolve,15000)})
      ])
    }finally{clearTimeout(timer)}
  }
  function resetPage(p){
    translation++
    delete p.annotation
    delete p.requestedTranslation
  }
  function annotateAction(shot,p){
    const usable=shot.rows?.filter(row=>position(row)&&row.en&&(!row.uncertain||row.verified))
    if(!usable?.length)return ''
    const target=destination(shot)
    if(!window.enjoyMenuTranslation && !prepare(shot).rows.some(row=>position(row)&&row.caption))return ''
    const title=target===t('zh-Hans','en')?t('原图翻译','Translate photo'):t('查看英文','Show Chinese')
    const text=p.requestedTranslation?t('翻译中…','Translating…'):p.annotation?t('看原图','Original'):title
    return '<button class="m-outline translate-photo" aria-pressed="'+!!p.annotation+
      '" onclick="scanLight.translate()" '+(p.requestedTranslation?'disabled':'')+'>'+text+'</button>'
  }
  function language(line){
    if(/[ぁ-ヿ]/.test(line))return 'ja'
    if(/[가-힣]/.test(line))return 'ko'
    if(/[一-鿿]/.test(line))return 'zh-Hans'
    return 'en'
  }
  // Keep the pairing on the scan, never write translations back into the OCR
  // rows. A corrected line or a language change invalidates the old pairing.
  const fingerprint=shot=>JSON.stringify([s.lang,shot.rows.map(r=>[r.en,r.name,r.price,r.imageBand,
    r.imageSpan,r.priceStart,r.localId,r.verified,r.uncertain])])
  function prepare(shot,retry=false){
    const original=fingerprint(shot),cached=translated.get(shot)
    if(cached?.original===original && !(retry&&cached.missed))return cached
    const target=destination(shot)
    const rows=shot.rows.map(row=>({...row,en:row.en?.trim()||'',name:row.name?.trim()||'',caption:''}))
    const requests=new Map()
    for(const row of rows){
      if(!row.en || (row.uncertain&&!row.verified))continue
      const source=language(row.en)
      // Mixed-language pages may need the opposite direction on just one row.
      const to=source===target?(target==='en'?'zh-Hans':'en'):target
      const match=row.name && row.name!==row.en ? row.name : label(row,to)
      if(match && match!==row.en){row.caption=match;continue}
      if(!window.enjoyMenuTranslation || row.en.length>200)continue
      if(!requests.has(source))requests.set(source,{target:to,rows:[]})
      requests.get(source).rows.push(row)
    }
    return {original,target,rows,requests}
  }
  function comparison(shot){
    const entry=current(),info=prepare(shot)
    // Render known names immediately. Only ask installed language packs for gaps.
    if(info.requests?.size && !entry.p.requestedTranslation)queueMicrotask(()=>{
      if(current()===entry && entry.p.cn && store(entry.p.store)?.scan?.shots?.[entry.p.index||0]===shot)
        translate(true)
    })
    return info.rows.map(row=>{
      const raw=row.en||row.name,other=row.caption
      if(!other||other.toLowerCase()===raw.toLowerCase())return [raw]
      return language(raw)===t('zh-Hans','en')?[raw,other]:[other,raw]
    })
  }
  async function translate(list=false){
    const entry=current(),p=entry.p
    if(entry.id!=='D02'||!!p.cn!==list||p.requestedTranslation)return
    const shot=store(p.store)?.scan?.shots?.[p.index||0]
    if(!shot)return
    if(!list&&p.annotation){resetPage(p);render();return}
    const pass=++translation
    const {target,original,rows,requests}=prepare(shot,!list)
    const valid=()=>current()===entry && pass===translation && !!p.cn===list &&
      store(p.store)?.scan?.shots?.[p.index||0]===shot && fingerprint(shot)===original
    let missed=false
    if(requests?.size){
      p.requestedTranslation=true
      if(!list)render()
      try{
        for(const [source,batch] of requests){
          for(let first=0;first<batch.rows.length;first+=40){
            const names=batch.rows.slice(first,first+40)
            const message={action:'translateMenu',source,target:batch.target,lines:names.map(x=>x.en)}
            const result=await askDevice(message)
            if(!valid())return
            if(!result?.installed || result.lines?.length!==names.length){missed=true;break}
            result.lines.forEach((value,i)=>{
              if(typeof value==='string' && value.trim() && value.trim()!==names[i].en)names[i].caption=value.trim()
            })
          }
        }
      }catch{missed=true}
      finally{if(pass===translation)delete p.requestedTranslation}
    }
    if(!valid())return
    translated.set(shot,{target,original,rows,missed})
    if(!list && rows.some(row=>row.caption&&position(row)))p.annotation=true
    render()
    if(list){
      const zoom=picker.open && picker.querySelector('.menu-zoom #preview-paper')
      const paper=document.querySelector('#original-paper.bilingual-paper')
      if(zoom&&paper)zoom.replaceChildren(...figures.copy(paper).childNodes)
    }
    if(missed || (!list&&!p.annotation))toast(missed?t('部分译名暂不可用，已保留原文。','Some translations are unavailable. Original names retained.'):
      t('这一页没有可显示的译名。','No translations to show on this page.'))
  }
  function annotations(node,rect){
    if(!node)return
    const p=current().p
    const old=node.querySelector('.live-labels')
    const shot=p.annotation && !p.cn && current().id==='D02' && store(p.store)?.scan?.shots?.[p.index||0]
    const info=shot && translated.get(shot)
    if(!rect || !info || info.target!==destination(shot)){
      old?.remove()
      if(node.dataset.captioned){delete node.dataset.captioned;node.removeAttribute('aria-description')}
      return
    }
    const canvas=old||document.createElement('canvas')
    // Re-rasterize only when the zoom viewer or a new layout needs it.
    const scale=Math.min(3,2200/Math.max(rect.width,rect.height))
    const width=Math.ceil(rect.width*scale),height=Math.ceil(rect.height*scale)
    if(canvas._source!==info || canvas.width!==width || canvas.height!==height){
      canvas.className='live-labels'
      canvas.setAttribute('aria-hidden','true')
      canvas.width=width
      canvas.height=height
      canvas._source=info
      canvas._points=[]
      paint(canvas,{rows:info.rows,source:node.querySelector('img'),points:canvas._points},true)
      node.dataset.captioned='true'
      node.setAttribute('aria-description',info.rows.filter(r=>r.caption).map(r=>r.en+' · '+r.caption).join('。'))
      if(!old)node.append(canvas)
    }
    Object.assign(canvas.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'})
    const links=node.closest('.paper-photo')?.querySelector('.caption-links')
    if(links)photoLinks(links,node,canvas._points,rect,p)
  }

  // Only attach a photo to a row that has its own local identifier and
  // enough room for an independent target. A tap outside it still zooms.
  function photoLinks(links,node,points,rect,p){
    const visible=[],collection=[]
    for(const point of points){
      const d=dish(p.store+'-'+point.id)
      if(!d || d.store!==p.store || d.soldOut || d.sourcePage!==(p.index||0))continue
      const image=menuPhoto(d)
      if(!image && !window.enjoyLocalArtwork)continue
      if(image)collection.push({d,image})
      if((point.end-point.before)*rect.width<52)continue
      const y=point.y*rect.height
      if(y<22 || rect.height-y<22 || points.some(other=>other!==point && Math.abs(point.y-other.y)*rect.height<44))continue
      visible.push({d,image,x:Math.round(point.end*rect.width)-24,y:Math.round(y)})
    }
    Object.assign(links.style,{left:node.offsetLeft+rect.x+'px',top:node.offsetTop+rect.y+'px',width:rect.width+'px',height:rect.height+'px'})
    // When the folded screen is sideways, a full page can have lines
    // closer together than a tap target. Keep its price column clear and
    // offer the same dishes beneath the translation control instead.
    const rail=node.closest('.m-view')?.querySelector('.caption-rail')
    const compact=duo.status().mode==='duoTurn' && !visible.length && collection.length
    if(rail){
      rail.hidden=!compact
      const key=compact?collection.map(({d})=>d.id).join('/'):''
      if(rail._key!==key || (compact && !rail.childElementCount)){
        rail._key=key
        rail.innerHTML=compact?collection.map(({d,image})=>'<button type="button" data-dish="'+esc(d.id)+
          '" aria-label="'+esc(t('查看','View ')+name(d))+'" onclick="scanLight.openDish(this)">'+
          pic(image.src,'')+'<span>'+esc(name(d))+'</span></button>').join(''):''
      }
    }
    const signature=visible.map(r=>[r.d.id,!!r.image,r.x,r.y].join(':')).join('/')
    if(signature===links._signature && visible.length===links.childElementCount)return
    links._signature=signature
    links.replaceChildren()
    for(const {d,image,x,y} of visible){
      const link=document.createElement('button')
      link.type='button'
      link.dataset.dish=d.id
      link.setAttribute('aria-label',t('查看','View ')+name(d))
      link.setAttribute('onclick','scanLight.openDish(this)')
      link.style.left=x+'px'
      link.style.top=y+'px'
      link.innerHTML=image?pic(image.src,'') : icon('spark')
      links.append(link)
    }
  }
  function openDish(link){
    const {id,p}=current()
    const d=dish(link.dataset.dish)
    if(id!=='D02' || !p.annotation || !d || d.store!==p.store || d.sourcePage!==(p.index||0))return
    const before=historyV2.at(-2)
    if(before?.id==='D03' && before.p.dish===d.id)return back()
    const from=link.querySelector('img')?.getBoundingClientRect()
    go('D03',{store:p.store,dish:d.id,targetTable:p.targetTable,chooseTable:p.chooseTable,fromPhoto:true})
    const target=document.querySelector('.dish-lead .m-hero')
    if(!from || !target || reduced())return
    const to=target.getBoundingClientRect()
    if(to.width<=0 || to.height<=0)return
    const x=Math.max(0,Math.min(to.width,from.x+from.width*.5-to.x))
    const y=Math.max(0,Math.min(to.height,from.y+from.height*.5-to.y))
    target.classList.add('iris-opening')
    const finish=()=>target.classList.remove('iris-opening')
    const iris=target.animate([{clipPath:'circle(16px at '+x+'px '+y+'px)'},{clipPath:'circle('+Math.hypot(to.width,to.height)+'px at '+x+'px '+y+'px)'}],
      {duration:415,easing:'cubic-bezier(.21,.73,.26,1)'})
    iris.finished.then(finish,finish)
  }
  // Hold a translated photo to compare it with the original. A short tap,
  // magnification, sideways paging and pinch gestures remain independent.
  let hold,preventTap
  function releaseHold(event){
    if(!hold || (event?.pointerId!=null && event.pointerId!==hold.id))return
    clearTimeout(hold.timer)
    if(hold.show){
      hold.node.classList.remove('show-paper')
      preventTap=hold.node.closest('.paper-photo')||hold.node
    }
    hold=null
  }
  document.addEventListener('pointerdown',e=>{
    releaseHold()
    preventTap=null
    if(!e.isPrimary || e.button!==0 || current().id!=='D02')return
    const node=e.target.closest('.original-page,.menu-zoom')||e.target.closest('.paper-photo')?.querySelector('.original-page')
    if(!node?.querySelector('.live-labels'))return
    hold={node,id:e.pointerId,x:e.clientX,y:e.clientY}
    hold.timer=setTimeout(()=>{
      if(!node.isConnected || !node.querySelector('.live-labels'))return releaseHold()
      hold.show=true
      node.classList.add('show-paper')
    },240)
  },{capture:true,passive:true})
  document.addEventListener('pointermove',e=>{
    if(hold && Math.hypot(hold.x-e.clientX,hold.y-e.clientY)>11)releaseHold(e)
  },{capture:true,passive:true})
  for(const event of ['pointerup','pointercancel','visibilitychange'])document.addEventListener(event,releaseHold,true)
  window.addEventListener('blur',()=>releaseHold())
  document.addEventListener('contextmenu',e=>{if(hold?.node.contains(e.target))e.preventDefault()})
  document.addEventListener('click',e=>{
    if(e.detail && preventTap?.contains(e.target)){
      e.stopImmediatePropagation()
      e.preventDefault()
    }
    preventTap=null
  },true)
  function arrive(node){
    if(!node||reduced()||curtain)return
    node.classList.remove('ink-arrived')
    node.classList.add('ink-arrived')
    node.addEventListener('animationend',()=>node.classList.remove('ink-arrived'),{once:true})
  }
  return {loader,present,cancel,reveal,source,paint,position,arrive,annotateAction,comparison,translate,annotations,resetPage,openDish}
})()
