// A trackball in journal space. The same rotation is applied to the medals,
// their great-circle connections and the fine stars between them.
const badgeOrbit=(()=>{
  const pi=Math.PI,tau=2*pi
  let pending,dispose
  const open=()=>go('S05',{awards:'orbit',focus:current().p.display,
    all:document.querySelector('.badge-stage')?.dataset.locked==='true'})
  function page(p,m){
    const all=!!p.all||!m.earned.length
    const list=all?m.all:m.earned
    pending={p,list}
    const filter=(id,text,count)=>'<button class="'+(id===all?'on':'')+'" onclick="badgeOrbit.mode('+id+')" aria-pressed="'+(id===all)+'">'+
      text+' <span>'+count+'</span></button>'
    return title(t('徽章星球','Badge orbit'))+
      '<div class="badge-orbit"><div class="orbit-filter seg">'+
      (m.earned.length?filter(false,t('已点亮','Earned'),m.earned.length):'')+filter(true,t('全部','All'),m.all.length)+'</div>'+
      '<div class="orbit-stage"><canvas tabindex="0" role="group" aria-label="'+t('拖动星球，或按方向键切换徽章','Drag the globe or use arrow keys to browse badges')+'"></canvas></div>'+
      '<div class="orbit-readout"><div class="orbit-nav">'+
        ib('back',t('上一枚','Previous badge'),'badgeOrbit.step(-1)')+
        '<div aria-live="polite"><h2></h2><p></p></div>'+
        ib('next',t('下一枚','Next badge'),'badgeOrbit.step(1)')+'</div>'+
        '<button class="orbit-action"></button>'+
        '<small>'+t('拖动旋转 · 轻点选中','Drag to rotate · Tap to select')+'</small></div></div>'
  }
  function mode(all){
    current().p.all=all
    render(0)
  }
  function sprite(i){
    const el=document.createElement('canvas')
    el.width=el.height=224
    const c=el.getContext('2d')
    awardArt.draw(c,i,112,112,110)
    if(!i.earned){
      c.globalCompositeOperation='source-atop'
      c.fillStyle='#142034ba';c.fillRect(0,0,224,224)
      c.fillStyle='#ece9de'
      c.beginPath();c.arc(112,111,40,0,tau);c.fill()
      c.fillStyle='#283241';c.fillRect(94,108,36,26)
      c.strokeStyle='#283241';c.lineWidth=7
      c.beginPath();c.arc(112,106,11,pi,0);c.stroke()
    }
    return el
  }
  function mount({p,list}){
    const root=document.querySelector('.badge-orbit'),canvas=root.querySelector('canvas')
    const c=canvas.getContext('2d'),controller=new AbortController()
    const listen=(el,key,fn)=>el.addEventListener(key,fn,{signal:controller.signal})
    const nodes=list.map((item,index)=>{
      const y=1-(index+.5)*2/list.length,r=Math.sqrt(1-y*y),a=index*pi*(3-Math.sqrt(5))
      return {item,index,x:Math.sin(a)*r,y,z:Math.cos(a)*r,sprite:sprite(item)}
    })
    const stars=Array.from({length:118},(_,n)=>{
      const y=1-(n+.5)*2/118,r=Math.sqrt(1-y*y)
      return {x:Math.sin(n*2.4)*r,y,z:Math.cos(n*2.4)*r}
    })
    const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
    const links=[]
    for(const node of nodes){
      const near=nodes.filter(q=>node!==q).sort((a,b)=>dot(node,b)-dot(node,a))
      for(const other of near.slice(0,Math.min(4,list.length-1))){
        if(dot(node,other)>-.1 && !links.some(([a,b])=>a===other&&b===node))links.push([node,other])
      }
    }
    const all=nodes.concat(stars)
    // Rodrigues rotation avoids sudden pole flips while scrubbing vertically.
    function rotate(u,v,angle){
      const length=Math.hypot(u,v)
      if(length<.000001||!angle)return
      u/=length;v/=length
      const cos=Math.cos(angle),sin=Math.sin(angle)
      for(const point of all){
        const {x,y,z}=point
        const h=(u*x+v*y)*(1-cos)
        point.x=x*cos+v*z*sin+u*h
        point.y=y*cos-u*z*sin+v*h
        point.z=z*cos+(u*y-v*x)*sin
      }
    }
    let active,aim,down,req=0,last=0,until=0,spinX=0,spinY=0,size=0,scale=0,dead=false
    let ordered=[]
    const silent=()=>motion.reduce.matches
    const visible=()=>!dead&&canvas.isConnected&&!document.hidden&&!document.querySelector('dialog[open]')
    const action=root.querySelector('.orbit-action')
    function focus(node,tick=true){
      if(!node||node===active)return
      active=node
      const i=node.item
      p.focus=i.id
      root.dataset.focus=i.id
      root.querySelector('h2').textContent=i.name
      root.querySelector('p').textContent=i.rule+(i.earned?'':' · '+i.value+' / '+i.target)
      action.innerHTML=(i.earned?icon('share')+t('查看分享卡','View card'):icon('lock')+t('查看进度','See progress'))
      if(tick)reservation.tick()
    }
    function center(node,amount){
      const theta=Math.acos(Math.max(-1,Math.min(1,node.z)))
      if(theta<.0001)return true
      const exact=amount===1||theta<.002
      if(Math.abs(node.x)+Math.abs(node.y)<.00001)rotate(0,1,theta*amount)
      else rotate(node.y,-node.x,theta*(exact?1:amount))
      return exact
    }
    function steer(node){
      spinX=spinY=0
      aim=node
      focus(node)
      wake()
    }
    function step(delta){
      steer(nodes[(active.index+delta+nodes.length)%nodes.length])
    }
    function position(q){
      const perspective=1/(1-.18*q.z)
      q.px=q.x*scale*perspective;q.py=q.y*scale*perspective
    }
    function draw(t){
      const r=scale
      c.clearRect(-size/2,-size/2,size,size)
      const tint=active.item.earned?awardArt.accent(active.item.tier)[0]:'#aebcdd'
      const halo=c.createRadialGradient(0,0,0,0,0,r*1.27)
      for(const [at,col] of [[0,'#161718'],[.68,'#101011'],[.79,tint+'12'],[.803,tint+'50'],[.81,tint+'12'],[1,tint+'00']])
        halo.addColorStop(at,col)
      c.fillStyle=halo;c.fillRect(-size/2,-size/2,size,size)
      c.save()
      c.beginPath();c.arc(0,0,r*1.019,0,tau);c.clip()
      c.fillStyle=awardArt.ramp(c.createRadialGradient(-r*.56,-r*.83,0,-r*.56,-r*.83,r*1.9),
        [tint+'47',tint+'27',tint+'0a','#05050430','#03030372'])
      c.fillRect(-size/2,-size/2,size,size)
      c.restore()
      c.lineWidth=.7;c.strokeStyle=tint+'97'
      c.beginPath();c.arc(0,0,r*1.019,0,tau);c.stroke()
      // A single graduated meridian reads like the scale of an armillary sphere.
      c.save();c.rotate(-.55)
      c.strokeStyle=tint+'70';c.lineWidth=.85
      c.beginPath();c.ellipse(0,0,r*1.19,r*.46,0,0,tau);c.stroke()
      for(let n=0;n<120;n++){
        const a=tau*n/120,u=Math.cos(a),v=Math.sin(a)
        const l=n%10===0?7:n%5===0?4:2
        c.beginPath();c.moveTo(r*1.19*u,r*.46*v)
        c.lineTo((r*1.19+l)*u,(r*.46+l)*v);c.stroke()
      }
      c.restore()
      for(const [n,star] of stars.entries()){
        position(star)
        c.globalAlpha=(.42+.31*star.z)*(.83+Math.sin(t*1.7+n)*.16)
        c.fillStyle=tint
        c.fillRect(star.px,star.py,1.15,1.15)
      }
      for(const point of nodes)position(point)
      for(const [a,b] of links){
        c.globalAlpha=.09+.29*(a.z+b.z+2)/4
        c.strokeStyle=a===active||b===active?'#ffd695':tint+'83'
        c.lineWidth=a===active||b===active?1.15:.76
        c.beginPath()
        for(let k=0;k<=12;k++){
          const u=k/12,x=a.x*(1-u)+b.x*u,y=a.y*(1-u)+b.y*u,z=a.z*(1-u)+b.z*u
          const f=r/(Math.hypot(x,y,z)-.18*z)
          c.lineTo(f*x,f*y)
        }
        c.stroke()
      }
      ordered=nodes.slice().sort((a,b)=>a.z-b.z)
      for(const pt of ordered){
        const z=(pt.z+1)*.5
        const radius=r*(nodes.length<=18?.072+.133*z*z:.046+.089*z*z)
        pt.radius=radius+(pt===active?(.11*r*z**6):0)
        const {px,py,radius:d}=pt
        c.globalAlpha=.13+.87*z*z
        if(pt===active){
          c.strokeStyle='#ffe1a2';c.lineWidth=1.2
          c.beginPath();c.arc(px,py,d+4,0,tau);c.stroke()
          c.shadowColor='#120d0999';c.shadowBlur=10
        }
        c.drawImage(pt.sprite,px-d,py-d,2*d,2*d)
        c.shadowBlur=0
      }
      c.globalAlpha=1
    }
    function frame(now){
      req=0
      if(!size||!visible())return
      const dt=last?Math.min((now-last)/1000,.045):.016
      last=now
      if(!down){
        if(aim){
          if(center(aim,silent()?1:1-Math.exp(-dt*9)))aim=null
        }else if(spinX||spinY){
          const velocity=Math.hypot(spinX,spinY)
          rotate(-spinY,spinX,velocity*dt)
          spinX*=Math.exp(-dt*5);spinY*=Math.exp(-dt*5)
          if(velocity<.5)steer(nodes.reduce((a,b)=>a.z>b.z?a:b))
        }
      }
      draw(silent()?0:now*.001)
      if(!silent()&&(down||aim||spinX||spinY||now<until))wake(false)
      else last=0
    }
    function wake(interaction=true){
      if(interaction)until=performance.now()+3800
      if(!req&&visible())req=requestAnimationFrame(frame)
    }
    function resize(){
      size=canvas.clientWidth;scale=size*.39
      const ratio=Math.min(2,devicePixelRatio||1)
      canvas.width=canvas.height=Math.round(size*ratio)
      c.setTransform(ratio,0,0,ratio,canvas.width/2,canvas.width/2)
      if(down)stop()
      wake()
    }
    function stop(){
      down=null;spinX=spinY=0;last=0;aim=active
      cancelAnimationFrame(req);req=0;wake()
    }
    listen(canvas,'keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();action.click();return}
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
      e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
    })
    listen(action,'click',()=>awards.open(active.item.id))
    listen(canvas,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||e.clientX<23||down)return
      down={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp}
      aim=null;spinX=spinY=0
      canvas.setPointerCapture(e.pointerId)
    })
    listen(canvas,'pointermove',e=>{
      if(e.pointerId!==down?.id)return
      const x=e.clientX-down.x,y=e.clientY-down.y
      if(!down.drag&&Math.hypot(x,y)<5)return
      const factor=1.12/Math.max(1,scale)
      down.drag=true
      rotate(-y,x,Math.hypot(x,y)*factor)
      const k=factor*1000/Math.max(e.timeStamp-down.time,12)
      spinX=Math.max(-9,Math.min(9,k*x));spinY=Math.max(-9,Math.min(9,k*y))
      down.x=e.clientX;down.y=e.clientY;down.time=e.timeStamp
      wake()
    })
    listen(canvas,'pointerup',e=>{
      if(e.pointerId!==down?.id)return
      const {drag,time}=down
      down=null
      if(drag){
        if(silent()||e.timeStamp-time>90||Math.hypot(spinX,spinY)<.5)
          steer(nodes.reduce((a,b)=>a.z>b.z?a:b))
        else wake()
        return
      }
      const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left-size/2,y=e.clientY-rect.top-size/2
      const hit=ordered.slice().reverse().find(q=>Math.hypot(q.px-x,q.py-y)<Math.max(22,q.radius+2))
      if(hit===active&&active.z>.98)action.click()
      else steer(hit||active)
    })
    for(const name of ['pointercancel','lostpointercapture'])listen(canvas,name,e=>{if(e.pointerId===down?.id)stop()})
    listen(document,'visibilitychange',stop)
    listen(motion.reduce,'change',stop)
    listen(window,'pagehide',stop)
    listen(window,'pageshow',stop)
    for(const dialog of document.querySelectorAll('dialog'))listen(dialog,'close',stop)
    focus(nodes.find(node=>node.item.id===p.focus)||nodes[0],false)
    center(active,1)
    if(!silent()&&!p.arrived){rotate(.22,1,-1.35);aim=active}
    p.arrived=true
    resize()
    const bounds=new ResizeObserver(resize);bounds.observe(canvas)
    return {step,close(){
      dead=true;bounds.disconnect();controller.abort()
      cancelAnimationFrame(req)
      for(const n of nodes)n.sprite.width=n.sprite.height=0
    }}
  }
  function sync(){
    dispose?.close()
    dispose=pending&&pending.p===current().p?mount(pending):null
    pending=null
  }
  return {open,page,sync,mode,step:n=>dispose?.step(n)}
})()
