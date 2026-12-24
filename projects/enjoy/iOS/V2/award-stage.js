// An interactive case for the journal's own badges. State is scoped to this
// history entry. Swapping medals never touches a meal or the share bitmap.
const awardStage=(()=>{
  const pi=Math.PI, tau=2*pi
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
  const unit=v=>clamp(v,0,1)
  const ease=v=>1-(1-unit(v))**3
  const quiet=()=>motion.reduce.matches
  let live,prepared,context,sound=false

  // Opt in once per session. Play only on deliberate input, never on load.
  function chime(tier,full){
    if(!sound||!context||document.hidden)return
    const when=context.currentTime
    const root=662*2**([0,2,4,5,7,9][tier-1]/12)
    // Short, inharmonic partials imitate the attack and decay of a small
    // metal disc. A tick on a rail is much quieter than the actual strike.
    for(const [n,ratio] of (full?[1,1.58,2.34,3.91,5.12]:[1.58,3.91]).entries()){
      const wave=context.createOscillator(),gain=context.createGain()
      const start=when+.002*n
      wave.frequency.value=root*ratio
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime((full?.048:.013)/(1+.6*n),start+.003)
      gain.gain.exponentialRampToValueAtTime(.0001,start+(full?.87/(1+.4*n):.1))
      wave.connect(gain);gain.connect(context.destination)
      wave.start(start);wave.stop(start+1)
    }
  }
  function audioIcon(){
    return sound?icon('speaker'):
      '<svg viewBox="0 0 24 24" aria-hidden="true" class="ic"><path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/></svg>'
  }
  function view(p,m,next,byDate,medal){
    const first=m.feature[0]
    const items=p.filter==='next'?next.slice():p.filter==='earned'||!first?byDate.slice():
      [first,...byDate.filter(i=>i!==first)]
    if(!items.length)items.push(...byDate)
    const lead=Math.min(Math.floor(items.length/2),4)
    if(lead)items.unshift(...items.splice(-lead))
    if(!p.filter||p.filter==='all')items.push(...m.all.filter(i=>!i.earned))
    if(!items.length)items.push(...next)
    const count=m.earned.length
    const previous=items.findIndex(i=>i.id===p.display)
    const index=previous<0?lead:previous
    prepared={p,items,index}
    const rail=items.map((item,n)=>'<button type="button" class="case-token" data-slot="'+n+
      '" data-locked="'+!item.earned+'" aria-label="'+esc(item.name+(item.earned?'':t(' · 未点亮',' · Locked')))+
      '" aria-pressed="'+(n===index)+'">'+medal(item)+'</button>').join('')
    return '<section class="badge-stage" aria-label="'+t('徽章展厅','Badge showcase')+'">'+
      '<div class="case-head"><button class="case-orbit" type="button" onclick="badgeOrbit.open()">'+
      '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="12" ry="3" transform="rotate(-33 12 12)"/></svg>'+
      t('徽章星球','Orbit')+'<span data-figure-mode="count" data-figure-enter data-figure-key="award-total">'+count+' / '+m.all.length+'</span></button>'+
      '<button class="case-audio" type="button" aria-label="'+t('徽章音效','Badge sounds')+'" aria-pressed="'+sound+'">'+audioIcon()+'</button>'+
      btn(icon(count?'share':'plus')+'<span>'+(count?t('分享成就','Share card'):t('记一顿','Log meal'))+'</span>',
        count?"awards.open('collection')":"go('S02')",'award-hero')+'</div>'+
      '<div class="case-scene"><canvas class="case-sky" aria-hidden="true"></canvas>'+
      '<button type="button" class="case-medal" aria-label="'+t('翻转徽章','Flip badge')+'">'+
        '<canvas width="768" height="768" class="case-model" aria-hidden="true"></canvas></button>'+
      '<button type="button" class="case-loupe" aria-label="'+t('放大看刻纹','Magnify engraving')+'" aria-pressed="false">'+icon('search')+'</button>'+
      ib('restore',t('重播点亮动效','Replay reveal'),'awardStage.replay()','case-replay')+'</div>'+
      '<button type="button" class="case-name"><span aria-live="polite"></span>'+icon('next')+'</button>'+
      '<div class="case-sub"><button type="button" class="case-turn"><span class="case-hint"></span>'+icon('replace')+'</button>'+
        '<button type="button" hidden class="case-moment">'+t('回看这餐','View meal')+icon('next')+'</button></div>'+
      '<div class="case-rail" role="group" aria-label="'+t('切换徽章','Browse badges')+'">'+rail+'</div></section>'
  }

  // A velvet backing and a narrow key light. The working strokes only appear
  // during a press, never while the reader is looking at the inscription.
  function sky(canvas){
    const c=canvas.getContext('2d')
    const grounds=[]
    let w,h,dpr,R
    const dust=Array.from({length:56},(_,n)=>{
      const f=x=>x-Math.floor(x)
      return [n*2.39996,f(Math.sin(n*72.43)*927),f(Math.sin(n*6.84)*915)]
    })
    function resize(){
      w=canvas.clientWidth;h=canvas.clientHeight
      dpr=Math.min(2,devicePixelRatio||1)
      R=canvas.parentElement.querySelector('.case-medal').clientWidth*.457
      canvas.width=Math.round(w*dpr)
      canvas.height=Math.round(h*dpr)
      c.setTransform(dpr,0,0,dpr,w*dpr/2,h*dpr/2)
      grounds.length=0
    }
    function fabric(tier){
      const silver=tier===2||tier===4
      const key=Number(silver)
      if(grounds[key])return grounds[key]
      const ground=document.createElement('canvas')
      ground.width=Math.ceil(w);ground.height=Math.ceil(h)
      const g=ground.getContext('2d',{willReadFrequently:true})
      const W=ground.width,H=ground.height
      const image=g.createImageData(W,H),px=image.data
      let seed=11377
      for(let j=0;j<H;j++){
        for(let i=0;i<W;i++){
          const u=(i-W*.50)/R,v=(j-H*.50)/R
          const k=(i+j*W)*4
          seed=Math.imul(seed,1664525)+1013904223|0
          const nap=((seed>>12)&1023)/1023-.5
          const wave=1+.024*Math.sin(i*.76+j*.51)+.12*Math.sin(u*2.9+v*1.7+.5)
          const lum=Math.max(0,1-.23*((u+.34)**2+(v+.2)**2))
          const pool=(lum**2.15*43+3)*(.96+nap*.46)*wave
          px[k]=9+pool*(silver?.87:1.04)
          px[k+1]=9+pool*(silver?.95:.91)
          px[k+2]=10+pool*(silver?1:.76)
          px[k+3]=255
        }
      }
      g.putImageData(image,0,0)
      return grounds[key]=ground
    }
    function paint({item,power,burst,x,y,angle,scale}){
      if(!w||!h||!R)return
      const tier=item.earned?item.tier:2
      const [light,mid]=awardArt.accent(tier)
      c.globalCompositeOperation='source-over'
      c.globalAlpha=1
      c.drawImage(fabric(tier),-w/2,-h/2,w,h)
      c.save()
      c.translate((.115+x*.055)*R,(.134-.05*y)*R)
      c.rotate(.05)
      c.scale(.32+.68*Math.abs(Math.cos(angle)),1)
      const size=R*(scale+.23)
      c.fillStyle=awardArt.ramp(c.createRadialGradient(0,0,R*.61,0,0,size),['#030201f0','#020102cd','#020102ab','#04030444','#0000'])
      c.fillRect(-size,-size,size*2,size*2)
      c.restore()
      c.globalCompositeOperation='lighter'
      if(power>0){
        // The charge tracks the edge of the blank.
        const r=R*(1.05-power*.035)
        c.lineCap='round';c.strokeStyle=light
        c.lineWidth=1.6;c.globalAlpha=.88
        c.beginPath();c.arc(0,0,r,-pi/2,-pi/2+tau*power);c.stroke()
        c.fillStyle=light
        for(let i=0;i<60*power;i++){
          const a=i*tau/60
          c.save();c.rotate(a)
          c.globalAlpha=.6;c.fillRect(-.5,-r-3,1,i%5===0?-5:-2.3);c.restore()
        }
      }
      if(burst>=0&&burst<1){
        const open=ease(burst)
        const ring=R*(.78+open*.78)
        c.globalAlpha=(1-burst)**2*.85
        c.fillStyle=awardArt.ramp(c.createRadialGradient(0,0,ring*.55,0,0,ring*1.14),[mid+'00',mid+'64',light+'38',light+'00'])
        c.fillRect(-w/2,-h/2,w,h)
        c.beginPath();c.arc(0,0,ring,0,tau)
        c.strokeStyle=light;c.lineWidth=1.5*(1-burst);c.stroke()
        for(const [a,z,k] of dust){
          const s=unit((burst-.1*k)*1.2)
          if(!s||s===1)continue
          const r=R*(.90+ease(s)*(.14+.53*z))
          const u=Math.cos(a)*r,v=Math.sin(a)*r+s*s*29
          c.save();c.translate(u,v);c.rotate(a+k*s*3)
          c.globalAlpha=Math.sin(s*pi)**.68*.92
          c.fillStyle=k>.67?'#fff8de':light
          c.fillRect(0,0,(1.3+4*(1-s)**3)*(.65+k),.6+k*.95)
          c.restore()
        }
      }
      c.globalAlpha=1;c.globalCompositeOperation='source-over'
    }
    resize()
    return {paint,resize}
  }

  function mount(el,{items,index,p}){
    const controller=new AbortController()
    const listen=(node,name,handler,options={})=>node.addEventListener(name,handler,{...options,signal:controller.signal})
    const find=s=>el.querySelector(s)
    const player=find('.case-medal'),rail=find('.case-rail'),tokens=[...rail.children]
    const soundKey=find('.case-audio'),label=find('.case-name'),hint=find('.case-hint')
    const loupe=find('.case-loupe'),moment=find('.case-moment'),replayKey=find('.case-replay')
    const turn=find('.case-turn')
    const skybox=sky(find('.case-sky')),coin=medallion.mount(find('.case-model'))
    let active=-1,grab,slide,refine,raf=0,last=0,burstAt=-Infinity,awake=0,pass=-Infinity
    let visible=true,destroyed=false,ignore=0,scrolled=false,power=0,flare=0
    let yaw=0,speed=0,goal=0,pitch=0,mx=0,my=0,x=0,y=0,phase=0
    let inspecting=false,ux=0,uy=0,strikeAt=-Infinity,hit=false
    const resting=()=>Math.round(yaw/pi)*pi
    const playable=()=>!destroyed&&el.isConnected&&visible&&!document.hidden&&!document.querySelector('dialog[open]')
    const face=()=>Math.cos(yaw)<0
    const item=()=>items[active]
    function describe(){
      const i=item(),reverse=face()
      moment.hidden=!reverse||!i.earned||!i.date||inspecting
      player.dataset.face=reverse?'back':'front'
      const copy=reverse?(i.earned?(i.date?t(i.date+' 点亮',i.date):t('已点亮','Unlocked')):i.value+' / '+i.target):
        i.rule
      hint.textContent=inspecting?t('拖动查看刻纹 · 轻点还原','Drag to inspect · Tap to close'):copy
      turn.setAttribute('aria-label',inspecting?t('退出放大','Close loupe'):copy+t(' · 翻面',' · Flip'))
      player.setAttribute('aria-label',i.name+' · '+copy)
      player.setAttribute('aria-description',inspecting?t('拖动查看刻纹，轻点还原','Drag to inspect. Tap to close.'):
        !i.earned||quiet()?t('轻点翻面','Tap to flip'):
          t('轻点翻面，横划旋转，按住再松手重播压印','Tap to flip, swipe to spin, hold and release to replay the strike'))
      player.setAttribute('aria-pressed',String(reverse))
    }
    function positionLoupe(){
      const d=Math.max(.62,Math.hypot(ux,uy))
      if(d>.62){ux*=.62/d;uy*=.62/d}
      player.style.setProperty('--inspect-x',ux*100+'%')
      player.style.setProperty('--inspect-y',uy*100+'%')
    }
    function inspect(value){
      inspecting=value
      el.dataset.inspect=String(value)
      loupe.setAttribute('aria-pressed',String(value))
      loupe.setAttribute('aria-label',value?t('退出放大','Close loupe'):t('放大看刻纹','Magnify engraving'))
      loupe.innerHTML=icon(value?'shrink':'search')
      yaw=goal=resting();mx=my=x=y=power=flare=speed=pitch=ux=uy=0
      burstAt=pass=strikeAt=-Infinity
      positionLoupe();describe();wake(470)
    }
    listen(loupe,'click',()=>{inspect(!inspecting);reservation.tick()})
    listen(turn,'click',flip)
    listen(moment,'click',()=>{
      p.showReverse=item().id
      awards.revisit(item().id)
    })
    function frame(now){
      raf=0
      if(!playable())return
      const dt=last?clamp((now-last)*.001,0,.034):.016
      last=now
      const still=quiet()
      phase+=still?0:dt*1000
      const oldPower=power
      power=grab&&!grab.drag&&!still&&!inspecting&&item().earned?unit((now-grab.time-165)/665):0
      if(oldPower<1&&power===1){reservation.tick();chime(item().tier,false)}
      if(power===1&&oldPower<1)hint.textContent=t('松手压印','Release to strike')
      else if(power>0&&!oldPower){moment.hidden=true;hint.textContent=t('按住蓄力，松手压印','Hold, then release to strike')}
      else if(!power&&oldPower)describe()
      if(!grab && !still){
        // A damped spring chooses the nearer engraved face after a free flick.
        const k=goal==null?4.8:16
        if(goal==null){
          speed*=Math.exp(-dt*k);yaw+=speed*dt
          if(Math.abs(speed)<4.2)goal=Math.round((yaw+speed*.15)/pi)*pi
        }else{
          const distance=yaw-goal,v=speed+k*distance
          const decay=Math.exp(-k*dt)
          yaw=goal+(distance+v*dt)*decay;speed=(speed-k*v*dt)*decay
          if(Math.abs(speed)<.012&&Math.abs(distance)<.002){yaw=goal;speed=0}
        }
      }
      if((player.dataset.face==='back')!==face()&&power===0&&now>=strikeAt&&(grab||Math.abs(speed)<14)){
        describe()
        if(!still&&Math.abs(speed)<14)reservation.tick()
      }
      const w=1-Math.exp(-dt*12)
      x+=(mx-x)*w;y+=(my-y)*w
      const drift=still||inspecting?0:unit((awake-now)/850)
      const float=Math.sin(phase*.00156)*drift
      const pitchGoal=inspecting?0:.078-y*.34+.039*float
      pitch=still?pitchGoal:pitch+(pitchGoal-pitch)*w
      flare*=Math.exp(-dt*4)
      const burst=still?2:(now-burstAt)/880
      const since=now-strikeAt
      if(!hit&&since>=0&&since<1200&&!still){hit=true;reservation.tick();chime(item().tier,true)}
      const press=still?1:unit(since/265)
      const sweep=still?2:clamp((now-pass)/255-1.6,-1.6,2)
      const impact=still||since<0||since>1000?0:Math.exp(-since/126)*Math.sin(since*.042)
      const scale=1-.105*power+.034*flare-.067*impact
      const angle=yaw+(inspecting?0:-.105+float*.06+x*.165)
      coin.paint({yaw:angle,pitch,x,y,scale,sweep,press})
      skybox.paint({item:item(),power,burst,x,y,angle,scale})
      player.style.setProperty('--hover-y',(float*1.8+impact*3.4)+'px')
      if(!still&&(now<awake||grab||speed!==0||Math.abs(pitchGoal-pitch)>.002||Math.abs(mx-x)+Math.abs(my-y)>.005))
        raf=requestAnimationFrame(frame)
      else last=0
    }
    function wake(duration=2100){
      awake=performance.now()+duration
      if(!raf&&playable())raf=requestAnimationFrame(frame)
    }
    function pulse(direction=1,force=1){
      const now=performance.now()
      strikeAt=quiet()?-Infinity:now+355
      burstAt=strikeAt;pass=strikeAt+22;flare=force;hit=false
      mx=my=0
      if(!quiet()){
        const rotations=force>1.7?2:1
        goal=0
        yaw=-direction*(tau*rotations-(face()?pi:0))
        speed=direction*5
      }else{yaw=goal=speed=0}
      describe();wake()
    }
    function replay(){
      if(!playable()||grab)return
      if(inspecting)inspect(false)
      if(!item().earned||quiet())return flip()
      pulse(1,1.45);reservation.tick()
    }
    function flip(){
      if(inspecting)return inspect(false)
      strikeAt=burstAt=-Infinity
      const dir=goal!=null&&goal>yaw?1:-1
      goal=resting()+dir*pi
      if(quiet())yaw=goal
      speed=quiet()?0:dir*3
      pass=performance.now();reservation.tick();chime(item().tier,false);wake()
    }
    function center(n){
      const token=tokens[n]
      rail.scrollLeft=token.offsetLeft+token.offsetWidth/2-rail.clientWidth/2
    }
    function select(n,source){
      n=clamp(n,0,items.length-1)
      if(source!=='scroll')center(n)
      if(n===active)return
      if(inspecting)inspect(false)
      strikeAt=burstAt=pass=-Infinity
      const dir=n>active?1:-1
      active=n
      const i=item()
      p.display=i.id
      el.dataset.selected=i.id
      el.dataset.locked=String(!i.earned)
      replayKey.setAttribute('aria-label',i.earned&&!quiet()?t('重播压印动效','Replay strike'):t('翻转徽章','Flip badge'))
      label.querySelector('span').textContent=i.name
      label.setAttribute('aria-label',i.name+' · '+i.rule)
      tokens.forEach((b,k)=>b.setAttribute('aria-pressed',String(n===k)))
      clearTimeout(refine)
      const scrubbing=source==='scroll'||source==='drag'
      coin.set(i,scrubbing)
      if(scrubbing)refine=setTimeout(()=>{
        if(destroyed||!el.isConnected||active!==n)return
        coin.refine();wake(600)
      },130)
      if(source==='initial'&&!p.displayed&&i.earned&&p.fresh?.includes(i.id)){
        p.displayed=true
        pulse()
      }else{
        goal=speed=0
        const reverse=source==='initial'&&p.showReverse===i.id
        delete p.showReverse
        if(reverse)yaw=goal=pi
        else yaw=quiet()?0:source==='initial'?(p.displayed?0:-.82):-dir*.87
        if(source==='initial'&&!p.displayed&&i.earned)pass=performance.now()-20
        p.displayed=true
        flare=.66
        if(source!=='initial'){reservation.tick();chime(i.tier,false);pass=performance.now()-130}
        describe();wake()
      }
    }
    function point(e){
      const rect=player.getBoundingClientRect()
      mx=clamp((e.clientX-rect.left)*2/rect.width-1,-1,1)
      my=clamp(1-(e.clientY-rect.top)*2/rect.height,-1,1)
    }
    listen(player,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||e.clientX<23||grab)return
      strikeAt=burstAt=-Infinity
      speed=0
      grab={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),stamp:e.timeStamp,last:e.clientX,yaw,ux,uy,drag:false}
      point(e);wake()
    })
    listen(player,'pointermove',e=>{
      if(!grab){
        if(e.pointerType==='mouse'&&!quiet()){point(e);wake(1550)}
        return
      }
      if(grab.id!==e.pointerId)return
      const dx=e.clientX-grab.x,dy=e.clientY-grab.y
      if(inspecting){
        if(!grab.drag&&Math.hypot(dx,dy)<4)return
        if(!grab.drag){
          grab.drag=true
          try{player.setPointerCapture(grab.id)}catch{return cancel()}
        }
        ux=grab.ux+dx/player.offsetWidth;uy=grab.uy+dy/player.offsetHeight
        positionLoupe();point(e);wake(330)
        return
      }
      if(!grab.drag&&Math.abs(dx)<7)return
      if(!grab.drag){
        if(Math.abs(dy)>Math.abs(dx)*1.35)return cancel()
        grab.drag=true
        try{player.setPointerCapture(grab.id)}catch{return cancel()}
      }
      point(e)
      const ratio=pi*1.7/player.offsetWidth
      const rate=(e.clientX-grab.last)*ratio*1000/Math.max(8,e.timeStamp-grab.stamp)
      speed=quiet()?0:clamp(speed*.38+rate*.62,-31,31)
      yaw=quiet()?Math.round((grab.yaw+dx*ratio)/pi)*pi:grab.yaw+dx*ratio
      grab.last=e.clientX;grab.stamp=e.timeStamp
      wake()
    })
    function release(e){
      if(!grab||e.pointerId!==grab.id)return
      const pointer=grab,charge=power
      grab=null;mx=my=power=0
      ignore=performance.now()+420
      if(inspecting){
        if(!pointer.drag)inspect(false)
        else {describe();wake(420)}
      }else if(pointer.drag){
        if(e.timeStamp-pointer.stamp>90)speed=0
        goal=Math.abs(speed)>4.2?null:resting()
        if(quiet())yaw=goal
        reservation.tick();chime(item().tier,false);describe();wake()
      }else if(charge>.12){
        reservation.tick()
        pulse(1,1+charge)
      }else flip()
    }
    function cancel(){
      if(grab)ignore=performance.now()+360
      grab=undefined;speed=mx=my=power=0;goal=resting()
      if(quiet())yaw=goal
      describe();wake(900)
    }
    listen(player,'pointerup',release)
    listen(player,'pointercancel',e=>{if(grab?.id===e.pointerId)cancel()})
    listen(player,'lostpointercapture',e=>{if(grab?.id===e.pointerId)cancel()})
    listen(player,'pointerleave',e=>{
      if(grab&&!grab.drag&&e.pointerType==='mouse')cancel()
      if(!grab){mx=my=0;wake(1350)}
    })
    listen(player,'contextmenu',e=>e.preventDefault())
    listen(player,'click',e=>{
      if(e.detail===0||performance.now()>ignore)flip()
    })
    listen(el,'keydown',e=>{
      if(e.key==='Escape'&&inspecting){e.preventDefault();return inspect(false)}
      if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
      e.preventDefault()
      const n=e.key==='Home'?0:e.key==='End'?items.length-1:(active+items.length+(e.key==='ArrowRight'?1:-1))%items.length
      select(n,'key')
      if(rail.contains(e.target))tokens[n].focus({preventScroll:true})
    })
    listen(label,'click',()=>awards.open(item().id))
    listen(soundKey,'click',async()=>{
      try{
        context??=new AudioContext()
        sound=!sound
        if(sound){await context.resume();chime(item().tier,true)}
        else{const old=context;context=null;await old.close()}
      }catch{sound=false;toast(t('音效暂不可用','Sound is unavailable'))}
      soundKey.setAttribute('aria-pressed',String(sound))
      soundKey.innerHTML=audioIcon()
    })
    listen(rail,'scroll',()=>{
      if(!playable())return
      const n=Math.round(rail.scrollLeft/tokens[0].offsetWidth)
      if(n!==active)select(n,'scroll')
    },{passive:true})
    listen(rail,'click',e=>{
      const token=e.target.closest('.case-token')
      if(!token||scrolled)return
      const n=Number(token.dataset.slot)
      if(n===active)return awards.open(item().id)
      select(n,'click')
    })
    listen(rail,'pointerdown',e=>{
      scrolled=false
      if(e.pointerType==='mouse'&&e.button===0)slide={id:e.pointerId,x:e.clientX,offset:rail.scrollLeft}
    })
    listen(rail,'pointermove',e=>{
      if(!slide||slide.id!==e.pointerId)return
      const dx=slide.x-e.clientX
      if(Math.abs(dx)<5&&!scrolled)return
      scrolled=true
      rail.classList.add('scrubbing')
      if(!rail.hasPointerCapture(e.pointerId))rail.setPointerCapture(e.pointerId)
      rail.scrollLeft=slide.offset+dx
    })
    function endSlide(){
      if(!slide)return
      slide=null;rail.classList.remove('scrubbing')
      if(scrolled)select(Math.round(rail.scrollLeft/tokens[0].offsetWidth),'drag')
      setTimeout(()=>scrolled=false,240)
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(rail,type,endSlide)
    function resize(){
      if(active<0)return
      if(grab)cancel()
      skybox.resize()
      center(active);wake()
    }
    function pause(){
      cancelAnimationFrame(raf);raf=last=0
      grab=slide=null
      rail.classList.remove('scrubbing')
      mx=my=x=y=speed=power=pitch=0
      yaw=goal=resting()
      if(playable()){describe();wake()}
    }
    const watch=new IntersectionObserver(([entry])=>{
      if(visible===entry.isIntersecting)return
      visible=entry.isIntersecting;pause()
    })
    const bounds=new ResizeObserver(resize)
    listen(motion.reduce,'change',pause)
    listen(document,'visibilitychange',pause)
    listen(window,'pagehide',pause)
    listen(window,'pageshow',pause)
    listen(window,'enjoy-layout',resize)
    for(const d of document.querySelectorAll('dialog')){
      listen(d,'beforetoggle',()=>queueMicrotask(pause))
      listen(d,'close',pause)
    }
    select(index,'initial')
    // A changing caption must not cancel a long press on the coin above it.
    watch.observe(el);bounds.observe(find('.case-scene'))
    return {el,replay,dispose(){
      destroyed=true;controller.abort();watch.disconnect();bounds.disconnect()
      clearTimeout(refine);cancelAnimationFrame(raf);coin.dispose()
    }}
  }
  function sync(){
    const el=document.querySelector('#app .badge-stage')
    if(el&&el===live?.el){
      const canvas=el.querySelector('.case-model')
      canvas.replaceWith(canvas.cloneNode(false))
    }
    live?.dispose()
    live=null
    if(el&&prepared&&prepared.p===current().p)live=mount(el,prepared)
    prepared=null
  }
  return {view,sync,replay:()=>live?.replay()}
})()
