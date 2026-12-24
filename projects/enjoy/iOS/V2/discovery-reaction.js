// Only a post's inline pictures have a second-tap gesture. The full-screen
// viewer, keyboard activation, photo drafts and ordinary links stay native.
;(()=>{
  const delay=235
  const picture=target=>target.closest('#app .feed-post .post-grid :is(.post-tile,.feed-open)')
  const hidden=()=>document.hidden||!!document.querySelector('dialog[open]')
  let pending,press,stop,preview,holdTimer
  function clearPreview(){
    clearTimeout(holdTimer)
    if(!preview)return
    preview.layer.remove()
    preview=null
  }
  function cancel(){
    clearPreview()
    clearTimeout(pending?.timer)
    pending=press=null
    stop?.()
  }
  function same(photo){
    return current()===photo.entry && photo.tile.isConnected && !hidden() &&
      photo.tile.closest('.post-grid')?.dataset.post===photo.post
  }
  // A stationary hold lifts the actual photo. Horizontal movement scrubs the
  // complete post, including pictures beyond the nine visible thumbnails.
  function peek(input){
    if(input!==press||input.drag||!same(input))return
    const set=community.photosFor(input.tile)
    if(!set?.images[set.start])return
    try{input.tile.setPointerCapture(input.id)}catch{return}
    const layer=document.createElement('div')
    layer.className='discovery-peek'
    layer.setAttribute('aria-hidden','true')
    layer.innerHTML='<figure><img alt="" draggable="false"><figcaption><span></span><b></b></figcaption><i></i></figure>'
    const figure=layer.firstElementChild
    const width=Math.min(innerWidth-36,innerHeight*.56,550)
    const gap=Math.max(0,(innerHeight-width)/2-110)
    const offset=Math.max(-gap,Math.min(gap,(innerHeight*.5-input.y)*.6))
    figure.style.translate='0 '+offset+'px'
    document.body.append(layer)
    const image=figure.querySelector('img'),caption=figure.querySelector('figcaption')
    caption.querySelector('span').textContent=set.images[set.start].title
    preview={layer,index:-1,start:set.start,images:set.images,image,count:caption.querySelector('b')}
    input.drag=true
    showImage(set.start)
    if(!motion.reduce.matches){
      const r=input.tile.getBoundingClientRect()
      const end=figure.getBoundingClientRect()
      const dx=r.left+r.width/2-end.left-end.width/2,dy=r.top+r.height/2-end.top-end.height/2
      figure.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+Math.min(1,r.width/end.width)+')',opacity:.76},
        {transform:'none',opacity:1}],{duration:220,easing:'cubic-bezier(.17,.84,.25,1)'})
    }
  }
  function showImage(i){
    if(!preview||!preview.images[i]||preview.index===i)return
    const {image,images,index,count,layer}=preview
    preview.index=i
    image.src=images[i].src
    figures.write(count,images[i].meta,'slide')
    layer.style.setProperty('--position',100*(i+1)/images.length+'%')
    if(index>=0&&!motion.reduce.matches)image.animate([{opacity:.72,transform:'translateX('+Math.sign(i-index)*10+'px)'},{opacity:1,transform:'none'}],{duration:145,easing:'ease-out'})
    reservation.tick()
  }

  document.addEventListener('pointerdown',e=>{
    clearPreview()
    const first=pending
    clearTimeout(first?.timer)
    pending=press=null
    if(!e.isPrimary || e.button!==0 || !['F01','F03','F04'].includes(current().id))return
    const tile=picture(e.target)
    if(!tile||hidden())return
    const x=e.clientX,y=e.clientY
    const second=first?.tile===tile && same(first) && Math.hypot(x-first.x,y-first.y)<34
    press={id:e.pointerId,tile,x,y,entry:current(),post:tile.closest('.post-grid').dataset.post,second}
    if(!second)holdTimer=setTimeout(peek,335,press)
  },true)
  document.addEventListener('pointermove',e=>{
    if(press?.id!==e.pointerId)return
    const dx=press.x-e.clientX
    if(preview){
      if(!same(press))return cancel()
      const last=preview.images.length-1
      const remaining=dx>0?last-preview.start:preview.start
      if(!remaining)return showImage(preview.start)
      // Fit every picture into the available travel on either side of
      // the original touch. At the edge the album always reaches its end.
      const room=dx>0?press.x:innerWidth-press.x
      const inset=Math.min(18,room*.18)
      const travel=Math.max(1,Math.min(room-inset,remaining*54))
      const step=Math.round(Math.min(1,Math.abs(dx)/travel)*remaining)
      showImage(preview.start+Math.sign(dx)*step)
    }else if(Math.hypot(dx,press.y-e.clientY)>12){
      clearTimeout(holdTimer)
      press.drag=true
    }
  },{passive:true,capture:true})
  document.addEventListener('pointerup',e=>{
    if(press?.id===e.pointerId)clearPreview()
  },true)
  document.addEventListener('contextmenu',e=>{
    if(press&&picture(e.target))e.preventDefault()
  },true)
  document.addEventListener('click',e=>{
    if(!['F01','F03','F04'].includes(current().id))return
    const input=press
    press=null
    const like=e.target.closest('#app .feed-actions .feed-like')
    if(like){
      cancel()
      // The existing button already animates its icon and provides the tick.
      if(like.closest('.feed-post')?.dataset.motionKey?.startsWith('post-p')&&publicReviews.enabled)return
      if(like.getAttribute('aria-pressed')==='false'){
        const page=current()
        requestAnimationFrame(()=>{
          if(current()===page && like.isConnected && like.getAttribute('aria-pressed')==='true')burst(like)
        })
      }
      return
    }
    if(!input || !e.detail || !picture(e.target))return
    e.preventDefault()
    e.stopPropagation()
    if(input.drag || !same(input) || input.tile!==picture(e.target))return
    if(!input.second){
      pending=input
      input.timer=setTimeout(()=>{
        if(pending!==input)return
        pending=null
        // Reuse the original gallery button, including its exact album index.
        if(same(input))input.tile.closest('button')?.click()
      },delay)
      return
    }
    const button=input.tile.closest('.feed-post').querySelector('.feed-like')
    if(!button)return
    const finish=()=>{
      if(!same(input)||button.getAttribute('aria-pressed')!=='true')return
      document.getElementById('announcement').textContent=t('已点赞','Liked')
      reservation.tick()
      burst(button,input)
    }
    const result=community.like(input.post,true)
    if(result?.then)result.then(ok=>{if(ok)finish()})
    else finish()
  },true)
  // A network reaction has its own acknowledgement. A one-frame check
  // would often finish before the server responds.
  document.addEventListener('enjoy-review-liked',e=>{
    if(hidden()||!publicReviews.isPost(e.detail))return
    const button=document.querySelector('#app [data-motion-key="post-'+e.detail+'"] .feed-like[aria-pressed=true]')
    if(!button)return
    reservation.tick()
    burst(button)
  })
  for(const name of ['scroll','resize','pagehide','enjoy-layout','pointercancel','dragstart','keydown'])
    window.addEventListener(name,cancel,{passive:true,capture:true})
  window.addEventListener('blur',cancel)
  document.addEventListener('visibilitychange',cancel)
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('beforetoggle',cancel)
  motion.reduce.addEventListener('change',cancel)

  // A stamped heart lit from the upper left. The short glint lives on a
  // transparent layer, never on the saved photograph.
  function enamel(c){
    const heart=new Path2D('M0 31C-6 27 -36 9 -36 -9C-36 -30 -13 -38 0 -21C13 -38 36 -30 36 -9C36 9 6 27 0 31Z')
    const red=c.createRadialGradient(-15,-18,0,0,-8,40)
    for(const [k,v] of [[0,'#ffdfc3'],[.27,'#ff9581'],[.52,'#ff5067'],[.82,'#e61448'],[1,'#920b36']])red.addColorStop(k,v)
    c.save()
    c.shadowColor='#58062288';c.shadowBlur=14;c.shadowOffsetY=6
    c.fillStyle=red;c.fill(heart)
    c.restore()
    const rim=c.createLinearGradient(0,-30,8,34)
    rim.addColorStop(0,'#fffbdc');rim.addColorStop(.5,'#ff967e');rim.addColorStop(1,'#ffce8b')
    c.strokeStyle=rim;c.lineWidth=1.65;c.stroke(heart)
    c.strokeStyle='#fffbeac9';c.lineCap='round';c.lineWidth=3
    c.stroke(new Path2D('M-29 -11Q-27 -21 -17 -22M15 -23Q24 -23 28 -18'))
    c.strokeStyle='#ffab8d9c';c.lineWidth=1.5
    c.stroke(new Path2D('M4 22Q23 10 27 1'))
  }
  function burst(button,input){
    stop?.()
    if(motion.reduce.matches||hidden()||!button.isConnected)return
    const page=current()
    const icon=button.querySelector('svg'),box=icon.getBoundingClientRect()
    const tx=box.left+box.width/2,ty=box.top+box.height/2
    const visible=box.top>0 && box.bottom<innerHeight && button.contains(document.elementFromPoint(tx,ty))
    if(!input&&!visible)return
    const x=input?.x??tx,y=input?.y??ty,dx=visible?tx-x:0,dy=visible?ty-y:-30
    const layer=document.createElement('canvas')
    const pad=input?112:54,w=Math.abs(dx)+pad*2,h=Math.abs(dy)+pad*2
    const ratio=Math.min(2,devicePixelRatio)
    layer.width=Math.ceil(w*ratio);layer.height=Math.ceil(h*ratio)
    layer.className='discovery-burst'
    layer.setAttribute('aria-hidden','true')
    const left=x+Math.min(0,dx)-pad,top=y+Math.min(0,dy)-pad
    layer.style.cssText='left:'+left+'px;top:'+top+'px;width:'+w+'px;height:'+h+'px'
    const c=layer.getContext('2d')
    if(!c)return
    c.setTransform(ratio,0,0,ratio,(x-left)*ratio,(y-top)*ratio)
    document.body.append(layer)
    let frame
    stop=()=>{cancelAnimationFrame(frame);layer.remove();stop=null}
    const start=performance.now(),end=input?795:435
    const star=new Path2D('M0 -1Q.1 -.1 .8 0Q.1 .1 0 1Q-.1 .1 -.8 0Q-.1 -.1 0 -1')
    function paint(now){
      const t=Math.max(0,(now-start)/end)
      if(page!==current()||hidden()||!button.isConnected||button.getAttribute('aria-pressed')!=='true')return stop()
      if(t>=1){
        if(input&&visible)icon.animate([{scale:1},{scale:1.45,offset:.35},{scale:1}],{duration:225,easing:'ease-out'})
        return stop()
      }
      c.clearRect(left-x,top-y,w+1,h+1)
      const phase=Math.min(1,t*(input?1.4:1))
      for(let i=0;i<(input?20:12);i++){
        const a=i*2.4+.31*phase
        const r=((input?46:20)+(i%4)*(input?11:5))*(1-(1-phase)**3)
        const k=(i%3?2.2:6.6)*Math.sin(Math.PI*phase)**.72*(input?1:.72)
        c.save()
        c.translate(r*Math.cos(a),r*Math.sin(a)+phase*phase*9)
        c.rotate(a*.17);c.scale(k,k)
        c.fillStyle=['#ffe9a0','#ff6376','#fffde5','#ffab68'][i%4]
        c.fill(star);c.restore()
      }
      if(input){
        const rise=Math.min(t/.26,1),u=Math.max(0,(t-.48)/.52)
        const jump=rise<1?1+(rise-1)**2*(2.8*rise-1):1
        const travel=u*u*(3-2*u)
        const size=jump*(1-.82*travel)
        c.save()
        c.translate(dx*travel,dy*travel-4*u*(1-u)*(visible?54:12))
        c.scale(size,size);c.rotate(-.16+.26*travel)
        c.globalAlpha=visible?Math.min(1,(1-t)*9):1-travel
        enamel(c)
        c.restore()
      }
      frame=requestAnimationFrame(paint)
    }
    frame=requestAnimationFrame(paint)
  }
})()
