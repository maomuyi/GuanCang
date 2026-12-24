// A single translucent light moves between the welcome, voice and reply views.
// The renderer only sees phase, time and a smoothed level. It never sees audio or text.
function createVoiceLight(dialog,dock=null) {
  const reduce=matchMedia('(prefers-reduced-motion:reduce)')
  const clamp=n=>Math.max(0,Math.min(1,n))
  let canvas,renderer,frame=0,disposed=false,visible=false,mini=!!dock
  let phase='idle',time=0,last=0,started=0,reviewDuration=1800
  let level=0,energy=0,thinking=0,review=0,progress=0

  // Sample a flowing field on the front and back of a softly deformed sphere.
  // The two depths catch different highlights as the interior turns.
  function glass(gl){
    const vertex=`#version 300 es
      out vec2 xy;
      void main(){
        xy=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        gl_Position=vec4(xy,0.,1.);
      }`
    const fragment=`#version 300 es
      precision highp float;
      in vec2 xy;
      out vec4 frag;
      uniform vec4 state;
      mat2 turn(float a) {
        float c=cos(a),s=sin(a);
        return mat2(c,s,-s,c);
      }
      float bell(float x){return exp(-x*x);}
      vec3 pearl(float hue) {
        // Warm reflected light over cool smoked glass. As the microphone
        // picks up speech, the moving edge catches a brighter blue caustic.
        vec3 cool=mix(vec3(.26,.58,.72),vec3(.57,.68,.77),smoothstep(-1.,-.23,hue));
        cool=mix(cool,vec3(.17,.56,.98),state.y*.63);
        vec3 warm=mix(vec3(1.,.83,.62),vec3(1.,.54,.23),smoothstep(.34,.91,hue));
        return mix(cool,warm,smoothstep(-.42,.62,hue));
      }
      float flecks(vec2 v,float beat){
        vec2 grid=floor(v);
        vec3 h=fract(vec3(grid.xyx)*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        vec3 rand=fract((h.xxy+h.yzz)*h.zyx);
        vec2 delta=fract(v)-.16-.68*rand.xy;
        return exp(-dot(delta,delta)*85.)*smoothstep(.33,1.,rand.z)*(.68+.32*sin(beat+31.*rand.x));
      }
      vec3 mist(vec3 q,float t,vec3 air) {
        q.xy=turn(t*.23)*q.xy;
        q.xz=turn(.68+.46*sin(.73*t))*q.xz;
        q.yz=turn(.65*sin(.51*t))*q.yz;
        float f=.48*sin(3.1*q.x+.9*sin(q.z*3.+t*.6))+
          .38*cos(3.25*q.z+.88*sin(q.y*3.4+t*.58)+.65*t)+
          .33*sin(3.1*q.y+q.x*1.4-.5*t);
        vec3 dye=pearl(sin(2.5*q.x+f*1.74+1.6*q.y+.67));
        float l=f-.11;
        float caustic=bell(l/.014)+.43*bell((l-.046)/.007);
        float layers=bell(l/.23)*(.5+.5*cos(178.*l+sin(32.*l)));
        vec3 c=dye*(.046+.24*bell(l/.40)+.56*bell(l/.135)+.069*layers);
        c+=mix(dye,vec3(1.),.34)*(.64*bell(l/.042)+.74*caustic);
        c+=mix(dye,air,.56)*(.22*bell((f+.48)/.18)+.22*bell((f+.49)/.034));
        return c;
      }
      void main(){
        float t=state.x,e=state.y,thought=state.z,review=state.w;
        vec2 p=xy*1.48/(1.+.018*sin(t*1.67)+.036*e-.065*thought-.045*review);
        float r=length(p);
        float a=atan(p.y,p.x+0.00001);
        float drift=.6*sin(t*.45);
        float shape=sin(a*3.+t*.72)*.034+.023*sin(2.*a-t*.57)+.012*sin(5.*a-t);
        float R=.975+shape*(1.+.48*thought);
        float d=r-R;
        vec3 air=pearl(sin(a-.67+drift));
        float bright=.33+.67*pow(abs(sin(a*1.5+.6*t)),3.);
        vec3 col=air*(.09+.06*e)*bell(d/.21)+.085*air*bell(d/.092);
        col+=air*.68*bell(d/.038)*bright;
        float z=sqrt(max(0.,1.-pow(r/R,2.)));
        vec3 n=vec3(p/R,z);
        vec3 inner=mist(n,t,air)+mist(vec3(-p.y,p.x,-z),t*.84+4.,air)*.31;
        float flare=r-.77-.13*sin(a*2.+t*.72)-.09*cos(3.*a-.64*t)-.075*sin(a*4.+t*.68);
        inner+=air*(.62*bell(flare/.118)+.5*bell(flare/.037))*(.64+.36*sin(a*3.+t*.65));
        inner+=.65*air*pow(1.-z,2.);
        col+=inner*(1.-smoothstep(-.024,.018,d));
        col+=vec3(.9,.93,1.)*bell(d/.006)*(.12+.9*pow(abs(sin(a*1.5+.6*t)),8.));
        vec2 heart=p-.065*vec2(cos(.6*t),sin(.71*t));
        float star=length(heart);
        float spread=smoothstep(0.,.26,r);
        float plume=star+spread*(.04*sin(4.*a+star*9.-t)-.09*cos(a*2.+t*.67));
        col+=mix(vec3(.13,.31,.48),vec3(.96,.56,.26),.45+.38*spread*sin(a+star*5.+t*.68))*
             (.41+.29*e)*bell(plume/.37);
        col+=vec3(1.,.88,.72)*(.58+.54*thought+.33*review)*bell(star/.14);
        col+=vec3(1.,.92,.84)*(1.4+.5*sin(t*2.))*bell(star/.047);
        vec2 dust=turn(t*.085)*p*(1.+.12*r);
        float points=flecks(dust*26.,t*2.)+.32*flecks(dust*61.,t*1.5);
        col+=points*mix(air,vec3(1.),.45)*(.09+.21*bell(d/.25));
        col=1.-exp(-col*1.32);
        float alpha=1.-smoothstep(-.014,.37,d);
        frag=vec4(col*alpha,alpha);
      }
    `
    const program=gl.createProgram()
    function attach(kind,source){
      const shader=gl.createShader(kind)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    attach(gl.VERTEX_SHADER,vertex)
    attach(gl.FRAGMENT_SHADER,fragment)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      gl.deleteProgram(program)
      return
    }
    gl.useProgram(program)
    const state=gl.getUniformLocation(program,'state')
    return {
      draw(t,e,focus,settle){
        gl.viewport(0,0,canvas.width,canvas.height)
        gl.uniform4f(state,t,e,focus,settle)
        gl.drawArrays(gl.TRIANGLES,0,3)
      },
      destroy(){gl.deleteProgram(program)}
    }
  }

  // The scan shortcut and devices without WebGL use a small layered 2D light.
  function softLight(c){
    if(!c)return
    const {sin,cos}=Math
    function glow(x,y,r,colors){
      const ink=c.createRadialGradient(x,y,0,x,y,r)
      colors.forEach((color,i)=>ink.addColorStop(i/(colors.length-1),color))
      c.fillStyle=ink
      c.fillRect(x-r,y-r,r*2,r*2)
    }
    return {draw(t,e,focus,settle){
      const s=canvas.width/280
      c.setTransform(s,0,0,s,canvas.width/2,canvas.height/2)
      c.clearRect(-140,-140,280,280)
      const r=92+1.6*sin(t*1.67)+3*e-6*focus-4*settle
      glow(0,0,r*1.42,['#433225','#e1ad713b','#bba48200'])
      c.save()
      c.beginPath()
      c.arc(0,0,r,0,2*Math.PI)
      c.clip()
      c.fillStyle='#0b1017'
      c.fillRect(-r,-r,r*2,r*2)
      c.globalCompositeOperation='lighter'
      c.rotate(.5*sin(t*.58))
      glow(0,-r*.82,r*1.04,['#ffd194','#b2704299','#be825300'])
      glow(0,r*.84,r*1.22,['#a6e3f2','#45657690','#526da300'])
      for(let i=0;i<3;i++){
        const x=sin(i*2.1+t*.5)*r*.42,y=cos(t*.74-i)*r*.34
        c.save()
        c.translate(x,y)
        c.rotate(t*.36+i*2.1)
        c.scale(1.22,.68+.24*sin(t*.68+i))
        const tint=['#79bedf','#ffbc79','#edd7be'][i]
        glow(0,0,r,[tint+'00',tint+'19',tint+'24',tint+'cb',tint+'00'])
        c.restore()
      }
      glow(3*cos(t),6*sin(t),r*.46,['#fff8de','#de954c61','#bf9f8100'])
      c.restore()
    }}
  }

  function surface(flat){
    const el=document.createElement('canvas')
    el.className='voice-light'
    el.setAttribute('aria-hidden','true')
    if(!flat){
      const gl=el.getContext('webgl2',{alpha:true,antialias:false,depth:false,
        stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'})
      if(gl){
        renderer=glass(gl)
        if(!renderer)return surface(true)
        el.addEventListener('webglcontextlost',()=>{
          if(disposed||canvas!==el)return
          renderer=null
          surface(true)
          restart()
        },{once:true})
      }
    }
    renderer??=softLight(el.getContext('2d'))
    canvas?.replaceWith(el)
    canvas=el
  }
  surface(!!dock)

  function draw(now){
    frame=0
    if(disposed||!renderer||document.hidden||!visible||(dock?!dock.isConnected||assistant.open:!dialog.open))return
    const moving=!reduce.matches&&!['paused','ready','held'].includes(phase)&&!dock&&!(phase==='idle'&&mini)
    if(moving)frame=requestAnimationFrame(draw)
    const interval=1000/(mini||phase==='idle'?30:60)
    if(last&&now-last<interval-1&&moving)return
    const dt=last?Math.max(0,Math.min(.08,(now-last)/1000)):.016
    last=now
    const smooth=(current,target,rate)=>moving?current+(target-current)*(1-Math.exp(-dt*rate)):target
    thinking=smooth(thinking,Number(phase==='thinking'||phase==='transcribing'),6)
    const checking=phase==='review'
    const elapsed=moving?clamp((now-started)/reviewDuration):0
    review=smooth(review,checking ? .65+.35*elapsed : 0,7)
    energy=moving?smooth(energy,level,level>energy?10:4):0
    level*=Math.exp(-dt*4.5)
    if(moving)time+=dt*((phase==='idle'||phase==='breath' ? .38 : .76)+.57*thinking+.14*energy)
    const amount=String(Math.round(energy*12)/12)
    if(dialog.style.getPropertyValue('--voice-energy')!==amount)dialog.style.setProperty('--voice-energy',amount)
    const size=mini?112:Math.round(340*Math.min(window.devicePixelRatio||1,2))
    if(canvas.width!==size)canvas.width=canvas.height=size
    renderer.draw(time,energy,thinking,review+(phase==='speaking'?progress*.32:0))
  }
  function restart(){
    cancelAnimationFrame(frame)
    last=0
    draw(performance.now())
  }
  function update(next,compact,duration=1800){
    if(disposed)return
    const welcome=!compact&&['idle','paused'].includes(next)&&dialog.querySelector('.advisor-art')
    const slot=dock||welcome||dialog.querySelector(compact?'.ai-input .ai-mic':'.voice-seat')
    if(!slot)return
    reviewDuration=duration
    const moved=canvas.parentNode!==slot
    if(moved)slot.prepend(canvas)
    mini=compact
    const wasVisible=visible
    visible=canvas.clientWidth>0
    if(phase!==next){
      phase=next
      started=performance.now()
      progress=0
      if(next!=='listening')level=0
      restart()
    }else if(moved||wasVisible!==visible)restart()
  }
  document.addEventListener('visibilitychange',restart)
  reduce.addEventListener('change',restart)
  return {
    update,
    meter(value){if(!reduce.matches&&Number.isFinite(value))level=Math.max(level,clamp(value))},
    progress(value){if(Number.isFinite(value))progress=clamp(value)},
    destroy(){
      disposed=true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange',restart)
      reduce.removeEventListener('change',restart)
      renderer?.destroy?.()
      canvas.remove()
      dialog.style.removeProperty('--voice-energy')
    }
  }
}
