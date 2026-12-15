// A single canvas travels between the voice control and the message composer.
// Sound levels are ephemeral; this renderer never receives PCM or transcripts.
function createVoiceLight(dialog, dock = null) {
  const canvas=document.createElement('canvas')
  canvas.className='voice-light'
  canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let spin=0, phase='idle', mini=false, frame=0, clock=0, last=0, energy=0, level=0, speed=.65
  const {sin,cos,PI}=Math
  const tau=PI*2
  const spectrum=['#ffbd83','#fff6de','#ff9b52','#ff634a','#f56283','#be91ff','#ff7982','#ffbd83']
  function disc(radius,fill) {
    ctx.beginPath()
    ctx.arc(0,0,radius,0,tau)
    ctx.fillStyle=fill
    ctx.fill()
  }
  function gradient(angle,colors) {
    const ink=ctx.createConicGradient ? ctx.createConicGradient(angle,0,0) : ctx.createLinearGradient(-95,0,95,0)
    colors.forEach((c,i)=>ink.addColorStop(i/(colors.length-1),c))
    return ink
  }
  function glow(x,y,r,colors) {
    const fill=ctx.createRadialGradient(x,y,0,x,y,r)
    colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c))
    return fill
  }
  // All edges, reflections and the travelling light sample one evolving surface.
  // Slowly drifting harmonics keep the silhouette asymmetric even at rest.
  function surface(time,energy,small) {
    const n=small ? 56 : 156
    const phi=.38*sin(time*.68)+spin*.52
    const radius=(a)=>{
      const v=a-phi
      const shape=8*sin(2*v+time*.81+.4)+12*cos(3*v-time*.87+.65)
        +5*sin(4*v+time*.57-1)+3.4*cos(5*v+time*.94)
      const r=89+2*sin(time*1.53)+energy*5+shape*(small ? .75 : 1)+energy*4*sin(5*v-2*time)
      return r>103 ? 103+9*Math.tanh((r-103)/9) : r
    }
    function point(a,outer) {
      const r=radius(a)+(outer ? 10+3.2*sin(3*a+time*.96)+1.5*cos(2*a-time) : 0)
      return [r*cos(a),r*sin(a)]
    }
    function path(outer) {
      const curve=new Path2D()
      for(let i=0;i<n;i++){
        const [x,y]=point(tau*i/n,outer)
        if (!i) curve.moveTo(x,y)
        else curve.lineTo(x,y)
      }
      curve.closePath()
      return curve
    }
    return {body:path(false),rim:small?null:path(true),point}
  }
  function glass(time,response,small) {
    const angle=-PI+.48*sin(.57*time)+spin
    const {body,rim,point}=surface(time,response,small)
    ctx.save()
    ctx.lineJoin='round'
    ctx.strokeStyle=gradient(angle,spectrum)
    for(const [width,alpha] of [[32,.025],[20,.04],[11,.07],[5,.11]]){
      ctx.globalAlpha=alpha
      ctx.lineWidth=width
      ctx.stroke(body)
    }
    ctx.globalAlpha=1
    ctx.clip(body)
    ctx.fillStyle=glow(-20,-44,162,['#7a3628','#321423','#180f24','#1a1529'])
    ctx.fillRect(-134,-134,268,268)
    ctx.globalCompositeOperation='lighter'
    disc(134,glow(60*cos(time),59*sin(.74*time),102,['#ed602284','#f4513733','#ff511000']))
    disc(134,glow(-56*sin(.8*time),76,103,['#ad67ff83','#bd47763b','#cd428800']))
    // Moving folds in the same glass volume. Each strip carries its own
    // highlight. Light is concentrated where the curves converge.
    const lines=small ? 18 : 58, steps=small ? 32 : 72
    ctx.save()
    ctx.rotate(-.32+.26*sin(.53*time)+spin)
    for (let layer=0;layer<3;layer++) {
      const t=time*(layer===1 ? -.93 : .78)+layer*2.13
      const ink=ctx.createLinearGradient(-104,-20,104,20)
      const shades=[['#ff620d','#ffc069','#ff7330','#e62925'],['#f66264','#ad418b','#e583ff','#ff9346'],['#ff6a20','#ffad67','#ffe0a2','#ff6a29']][layer]
      shades.forEach((c,i)=>ink.addColorStop(i/3,c))
      ctx.strokeStyle=ink
      const curves=[]
      for(let j=0;j<=steps;j++) {
        const v=j/steps*2-1
        const y=26*sin(v*3.1+t)+22*cos(t*.67+v*1.4)+(layer-1)*20+response*10*sin(v*5+t)
        const gap=44*sin(v*2.2-.76*t)+12*cos(v*3+t)
        const bend=28*sin(v*3.4+t*1.32)
        curves.push([v*135,y,gap,bend])
      }
      for(let i=0;i<=lines;i++) {
        const f=i/lines, w=1-cos(f*PI), b=sin(f*PI)
        ctx.beginPath()
        for(const [x,y,gap,bend] of curves) ctx.lineTo(x,y+.56*gap*w+bend*b)
        ctx.lineWidth=small ? 3 : 1.38
        ctx.globalAlpha=(small ? .19 : .068)*(1+.6*cos(f*tau))
        if(!i) {ctx.lineWidth=small ? 3 : 1.05;ctx.globalAlpha=.7}
        ctx.stroke()
      }
    }
    ctx.restore()
    // Clip soft highlights to the actual contour, including the concave folds.
    ctx.globalAlpha=1
    disc(134,glow(-44+18*sin(time*.8),-95,80,['#ffe7c479','#fba77725','#ffae7700']))
    disc(134,glow(32+8*cos(time),112,68,['#ffc8ee84','#9d70f52c','#c473ff00']))
    ctx.strokeStyle=gradient(angle,spectrum)
    for(const [width,alpha] of [[25,.018],[20,.02],[15,.023],[11,.04],[8,.05],[5,.07],[3,.12],[1.5,.22]]) {
      ctx.lineWidth=width
      ctx.globalAlpha=alpha
      ctx.stroke(body)
    }
    ctx.restore()
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    ctx.strokeStyle=gradient(angle,spectrum)
    ctx.lineWidth=small ? 2.7 : 1.1
    ctx.globalAlpha=.8
    ctx.stroke(body)
    if (rim) {
      const a=time*.62+spin
      ctx.globalAlpha=.85
      ctx.strokeStyle=gradient(a,['#fff9e4','#ffac7e48','#ff70413c','#ffa278a8','#ff6b9b58','#bd8eff48','#fda87855','#fff9e4'])
      ctx.lineWidth=.86+response*.6
      ctx.stroke(rim)
      const [x,y]=point(a,true)
      ctx.translate(x,y)
      disc(11,glow(0,0,11,['#fff6dbed','#ffa96440','#ff985300']))
      disc(1.9,'#fff8e4')
    }
    ctx.restore()
  }
  let travelling=false
  function draw(now) {
    frame=0
    if (!ctx || (dock ? !dock.isConnected || assistant.open : !dialog.open) || document.hidden) return
    if (!visible) return
    const moving=!reduce.matches && phase!=='paused'
    if (moving) frame=requestAnimationFrame(draw)
    const step=mini ? 1000/24 : 1000/30
    if (moving && last && now-last<step-1) return
    const dt=Math.min(.08,(now-last)/1000)
    last=now
    const thinking=phase==='thinking', talking=phase==='speaking'
    const target=thinking ? 1.52 : talking ? 1.12 : phase==='listening' ? .73 : phase==='breath' ? .31 : .46
    speed+=(target-speed)*.12
    energy=reduce.matches ? 0 : energy+(level-energy)*(level>energy ? .58 : .21)
    level*=.77
    if (moving) {
      clock+=dt*(speed+energy*.72)
      if (thinking) spin+=dt*speed*.58
    }
    const time=clock
    const amount=Math.round(energy*12)/12
    if (dialog.style.getPropertyValue('--voice-energy')!==String(amount))
      dialog.style.setProperty('--voice-energy',amount)
    const response=energy+(talking && moving ? .23*(1+sin(time*7)*cos(time*3)) : 0)
    const size=mini && !travelling ? 120 : Math.round(268*Math.min(devicePixelRatio,2))
    if (canvas.width!==size) canvas.width=canvas.height=size
    ctx.setTransform(size/268,0,0,size/268,size/2,size/2)
    ctx.clearRect(-134,-134,268,268)
    ctx.globalCompositeOperation='source-over'
    glass(time,response,mini && !travelling)
  }
  let bounds,visible=false
  function update(next,compact) {
    const slot=dock || dialog.querySelector(compact ? '.ai-input .ai-mic' : '.voice-seat')
    if (!slot) return
    const moved=canvas.parentNode!==slot
    if (moved) {
      const before=bounds || canvas.getBoundingClientRect()
      slot.prepend(canvas)
      mini=compact
      const after=canvas.getBoundingClientRect()
      canvas.getAnimations().forEach(a=>a.cancel())
      travelling=false
      if (before.width && after.width && !reduce.matches) {
        travelling=compact
        const x=before.x-after.x+(before.width-after.width)/2
        const y=before.y-after.y+(before.height-after.height)/2
        canvas.animate([{transform:'translate('+x+'px,'+y+'px) scale('+before.width/after.width+')'},{transform:'none'}],
          {duration:470,easing:'cubic-bezier(.22,.8,.24,1)'}).onfinish=()=>{travelling=false;bounds=canvas.getBoundingClientRect()}
      }
    }
    visible=canvas.clientWidth>0
    if (!travelling && visible) bounds=canvas.getBoundingClientRect()
    if (phase!==next || moved || !frame) {
      phase=next
      last=0
      cancelAnimationFrame(frame)
      draw(performance.now())
    }
  }
  function restart() {cancelAnimationFrame(frame);last=0;draw(performance.now())}
  document.addEventListener('visibilitychange',restart)
  reduce.addEventListener('change',restart)
  return {
    update,
    meter(value) {if (!reduce.matches) level=Math.max(level,Math.min(1,value))},
    destroy() {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange',restart)
      reduce.removeEventListener('change',restart)
      canvas.remove()
      dialog.style.removeProperty('--voice-energy')
    },
  }
}
