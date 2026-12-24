// Capture the visible artwork only after the table accepts an addition.
// The dock can be new (first dish) or replaced when an options sheet closes.
const dishFlight=(()=>{
  const flights=[]
  const tau=2*Math.PI
  const clamp=(value,min,max)=>Math.max(min,Math.min(value,max))
  const blocked=()=>document.hidden || motion.reduce.matches
  let canvas,c,frame=0,bounce,rapid,deltaNode
  function endRun(){
    deltaNode?.remove()
    deltaNode=rapid=null
  }
  function quantity(d,delta){
    if(blocked()||!table()||!document.querySelector('#storage-warning').hidden)return false
    const page=current(), now=performance.now(), id=table().id
    const same=rapid?.page===page&&rapid.id===id&&rapid.dish===d.id&&now-rapid.last<300
    const net=(same?rapid.net:0)+delta
    rapid={page,id,dish:d.id,last:now,net}
    if(!same&&delta>0)return false
    const token=rapid
    requestAnimationFrame(()=>{
      if(rapid!==token||current()!==page||blocked()||document.querySelector('dialog[open]'))return
      deltaNode?.remove()
      if(!net)return
      const icon=document.querySelector('#app .table-receipt .cart-icon')
      if(!icon)return
      const rect=icon.getBoundingClientRect()
      if(!rect.width||rect.top<0||rect.bottom>innerHeight)return
      const label=deltaNode=document.createElement('span')
      label.className='cart-delta'
      label.setAttribute('aria-hidden','true')
      label.textContent=(net>0?'+':'−')+Math.abs(net)
      label.style.left=(rect.x+rect.width/2)+'px'
      label.style.top=(rect.top-4)+'px'
      document.body.append(label)
      const effect=label.animate([{opacity:0,translate:'0 4px'},{opacity:1,translate:'0 0',offset:.26},
        {opacity:1,translate:'0 0',offset:.58},{opacity:0,translate:'0 -6px'}],{duration:365,easing:'ease-out'})
      const remove=()=>{label.remove();if(deltaNode===label)deltaNode=null}
      effect.finished.then(remove,remove)
    })
    return true
  }

  function source(d){
    const page=current()
    if(!['D01','D03'].includes(page.id)||page.p.store!==d.store)return
    const option=optionsDialog.open && optionsDialog.querySelector('.option-dish img')
    let images
    if(option?.naturalWidth && option.clientWidth)images=[option]
    else if(page.id==='D03'){
      if(page.p.dish!==d.id)return
      images=document.querySelectorAll('.dish-lead .m-gallery img')
    }else{
      const trigger=document.querySelector('#app [data-add="'+CSS.escape(d.id)+'"]')
      const row=trigger?.closest('.portion-group,.m-sheet-row,.salon-course,.m-dish:not(.portion-option)')
      if(!row)return
      images=row.querySelectorAll('.m-dish-photo img,.portion-heading img,.m-sheet-image img,.salon-menu-item img')
    }
    const dock=document.querySelector('#app .m-dock')
    const bottom=option||!dock?innerHeight:dock.getBoundingClientRect().top
    for(const img of images){
      if(!img.complete||!img.naturalWidth)continue
      const r=img.getBoundingClientRect()
      const x=r.x+r.width/2,y=r.y+r.height/2
      if(r.width<15||r.height<15||x<0||x>innerWidth||y<0||y>bottom)continue
      const hit=document.elementFromPoint(x,y)
      if(!hit || !img.closest('.m-pic,.option-dish,.m-hero,.m-sheet-image,.salon-menu-item')?.contains(hit))continue
      return {page,img,x,y,r:clamp(Math.min(r.width,r.height)*.44,20,46)}
    }
  }

  function clear(){
    cancelAnimationFrame(frame)
    frame=0
    flights.length=0
    canvas?.remove()
    canvas=c=null
    bounce?.cancel()
    bounce=null
  }

  function spark(x,y,r,angle=0){
    c.save()
    c.translate(x,y);c.rotate(angle)
    c.beginPath()
    c.moveTo(0,-r)
    for(let j=0;j<4;j++){
      c.quadraticCurveTo(0,0,r,0)
      c.rotate(Math.PI/2)
    }
    c.fillStyle='#fff1c4';c.fill()
    c.restore()
  }

  function draw(f,end,t){
    // A shallow toss for a long cross-screen move, a bow to the open
    // side for the usual short vertical journey down the dish column.
    const dx=end.x-f.x,dy=end.y-f.y
    const room=f.x+end.x<innerWidth?1:-1
    const bow=room*clamp(98-Math.abs(dx)*.17,18,innerWidth*.25)
    const lift=clamp(f.y-f.r-18,0,Math.min(88,48+Math.abs(dy)*.11))
    const x=u=>f.x+u*dx+bow*4*u*(1-u)
    const y=u=>f.y+u*u*dy-lift*4*u*(1-u)
    const u=t*(1.13-.13*t)
    const progress=clamp(t*5,0,1)
    const radius=f.r*(.91+.2*Math.sin(progress*Math.PI)-.68*t*t)
    const fade=clamp((1-t)*10,0,1)
    c.save()
    c.lineCap='round'
    c.shadowColor='#ffb441c7';c.shadowBlur=6
    for(let k=1;k<=18;k++){
      const a=k/18,v=u-(1-a)*Math.min(u,.37),prior=Math.max(0,v-Math.min(u,.37)/18)
      c.beginPath();c.moveTo(x(prior),y(prior));c.lineTo(x(v),y(v))
      c.globalAlpha=fade*a*.95
      c.lineWidth=.5+3.8*a
      c.strokeStyle=k<14?'#e8ae50':'#fff2ce'
      c.stroke()
      if(k%3===0){
        const side=k%2?1:-1
        const scale=Math.sin(a*Math.PI)
        spark(x(v)+side*scale*14,y(v)-scale*7,scale*5,u*4)
      }
    }
    c.translate(x(u),y(u))
    c.globalAlpha=fade
    c.rotate(room*(.23*Math.sin(u*Math.PI)-.08))
    c.beginPath();c.arc(0,0,radius,0,tau)
    c.fillStyle='#241909';c.shadowColor='#100a0388';c.shadowBlur=14;c.shadowOffsetY=4;c.fill()
    c.shadowOffsetY=c.shadowBlur=0
    c.save();c.clip()
    c.drawImage(f.sprite,-radius,-radius,2*radius,2*radius)
    c.restore()
    const edge=c.createLinearGradient(-radius,-radius,radius,radius)
    edge.addColorStop(0,'#fffad7');edge.addColorStop(.55,'#d39e55');edge.addColorStop(1,'#fff2c5')
    c.strokeStyle=edge;c.lineWidth=2;c.stroke()
    spark(radius*.64,-radius*.74,7*(1-t))
    c.restore()
  }

  function land(f,cart,end,t){
    if(!f.landed){
      f.landed=true
      bounce?.cancel()
      bounce=cart.animate([{scale:'1'},{scale:'1.18 .85',offset:.22},{scale:'.94 1.13',offset:.55},{scale:'1'}],
        {duration:245,easing:'ease-out'})
      reservation.tick()
    }
    c.save()
    c.translate(end.x,end.y)
    const ease=1-(1-t)**3,r=cart.offsetWidth/2
    c.globalAlpha=(1-t)*.9
    c.lineWidth=2*(1-t)+.6
    c.strokeStyle='#efc377';c.beginPath();c.arc(0,0,r*(.8+ease*.92),0,tau);c.stroke()
    for(let k=0;k<7;k++){
      c.rotate(tau/7)
      spark(0,-r*(1+ease*(k%2?.84:1.2)),4*(1-t))
    }
    c.restore()
  }

  function tick(now){
    frame=0
    if(blocked()||document.querySelector('dialog[open],#storage-warning:not([hidden])'))return clear()
    const cart=document.querySelector('#app .m-dock .table-receipt:not(.is-empty) .cart-icon')
    if(!cart)return clear()
    const rect=cart.getBoundingClientRect()
    const end={x:rect.x+rect.width/2,y:rect.y+rect.height/2}
    if(!rect.width||end.x<0||end.x>innerWidth||end.y<0||end.y>innerHeight)return clear()
    if(!canvas){
      canvas=document.createElement('canvas')
      canvas.className='dish-flight'
      canvas.setAttribute('aria-hidden','true')
      const scale=Math.min(2,devicePixelRatio||1)
      canvas.width=Math.round(innerWidth*scale)
      canvas.height=Math.round(innerHeight*scale)
      c=canvas.getContext('2d')
      if(!c)return clear()
      c.scale(scale,scale)
      document.body.append(canvas)
    }
    c.clearRect(0,0,innerWidth,innerHeight)
    for(let n=flights.length-1;n>=0;n--){
      const f=flights[n]
      const elapsed=now-f.start
      if(f.page!==current()||f.table!==table()||f.page.p.dish!==f.detail||elapsed>f.ms+260||
         !f.table.items.some(i=>i.dish===f.id)){
        flights.splice(n,1)
      }else if(elapsed<f.ms)draw(f,end,Math.max(0,elapsed/f.ms))
      else land(f,cart,end,(elapsed-f.ms)/260)
    }
    if(!flights.length)return clear()
    frame=requestAnimationFrame(tick)
  }

  function added(d){
    if(blocked()||quantity(d,1))return
    const from=source(d)
    if(!from||!table())return
    // Downsample once. A gallery picture can be much larger than the
    // flying thumbnail, and the original may unmount at the next render.
    const {page,x,y,r,img}=from,w=img.naturalWidth,h=img.naturalHeight,size=Math.min(w,h)
    const sprite=document.createElement('canvas')
    sprite.width=sprite.height=Math.ceil(r*4.5)
    const ctx=sprite.getContext('2d')
    if(!ctx)return
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(img,(w-size)/2,(h-size)/2,size,size,0,0,sprite.width,sprite.height)
    const ms=440+clamp((innerHeight-y)*.22,0,170)
    if(flights.length>=3)flights.shift()
    flights.push({page,x,y,r,sprite,table:table(),detail:page.p.dish,id:d.id,start:performance.now(),ms})
    if(!frame)frame=requestAnimationFrame(tick)
  }
  for(const type of ['resize','pagehide','enjoy-layout'])window.addEventListener(type,clear)
  document.addEventListener('visibilitychange',clear)
  motion.reduce.addEventListener('change',clear)
  for(const type of ['resize','pagehide','enjoy-layout','scroll'])window.addEventListener(type,endRun,{passive:true})
  document.addEventListener('visibilitychange',endRun)
  motion.reduce.addEventListener('change',endRun)
  for(const el of document.querySelectorAll('dialog'))el.addEventListener('beforetoggle',endRun)
  return {added,quantity,endRun}
})()
