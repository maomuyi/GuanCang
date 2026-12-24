// Double-sided struck coin. A displaced surface and a turned, reeded edge
// share a single camera. The reverse (including dates) stays on this device.
const medallion=(()=>{
  const tau=2*Math.PI
  const uniforms=`
  uniform sampler2D obverse;
  uniform sampler2D reverseFace;
  uniform mat3 turn;
  uniform float press;
  float struck(float r){
    // Keep the finished collar in place while striking the central design.
    return max(smoothstep(.665,.695,r),smoothstep(-.08,.2,press*1.24-r));
  }`
  const vertex=`#version 300 es
  precision highp float;
  in vec3 point;
  in vec3 normal;
  in float face;
  uniform float size;
  out vec3 pos,fn;
  out vec2 uv;
  flat out float side;
  ${uniforms}
  void main(){
    side=face;
    uv=.5+.5*vec2(point.x*face,-point.y);
    vec3 p=point;
    if(abs(face)>.5){
      float level=face>0.?textureLod(obverse,uv,0.).a:textureLod(reverseFace,uv,0.).a;
      float r=length(point.xy);
      p.z+=face*(level*.042*struck(r)*(1.-smoothstep(.948,.976,r))+.011*smoothstep(.926,.975,r));
    }
    pos=turn*p;
    fn=turn*normal;
    gl_Position=vec4(size*pos.xy,-.45*pos.z,1.-.115*pos.z);
  }`
  const fragment=`#version 300 es
  precision highp float;
  in vec3 pos,fn;
  in vec2 uv;
  flat in float side;
  uniform sampler2D studio;
  uniform sampler2D metal;
  uniform vec2 light;
  uniform float sweep;
  uniform float unlock;
  ${uniforms}
  out vec4 color;
  float grain(vec2 xy){
    vec3 p=fract(vec3(xy.xyx)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  void main(){
    float r=length(uv-.5)*2.;
    vec3 normal=normalize(fn);
    bool edge=abs(side)<.5;
    float ht=0.,ao=1.,frost=.11,brushed=0.;
    float die=struck(r);
    if(!edge){
      vec4 detail=side>0.?texture(obverse,uv):texture(reverseFace,uv);
      vec2 slope=(detail.xy*2.-1.)*die;
      vec3 n=vec3(slope,sqrt(max(.001,1.-dot(slope,slope))));
      normal=normalize(turn*(n*vec3(side,1.,side)));
      ao=mix(1.,detail.b,die);
      ht=detail.a*die;
      frost+=.76*smoothstep(.025,.155,ht);
      brushed=(grain(floor(uv*880.))-.5)*(.046+.042*frost)+sin(r*822.)*.007;
    }
    vec2 eye=(normal.xy+pos.xy*.126)-light*vec2(.18,.14);
    vec3 reflection=texture(studio,clamp(eye*.5+.5,vec2(.002),vec2(.998))).rgb;
    float value=.9*mix(reflection.r,reflection.g,frost)+ht*.2+brushed;
    float glint=exp(-29.*pow(abs(pos.x-.33*pos.y-sweep),2.));
    float flash=smoothstep(.03,.19,press)*exp(-76.*pow(abs(r-press*1.24),2.));
    if(edge){
      value=.08+reflection.b*.57+reflection.r*.53;
    }else{
      value+=(1.-max(0.,normal.z))*.025;
      value+=flash*.26;
      value*=ao;
    }
    float trim=!edge&&r>.69&&r<.933?.75:.25;
    vec3 rgb=texture(metal,vec2(clamp(value,.002,.998),trim)).rgb;
    rgb+=vec3(1.,.97,.89)*glint*(edge?.19:.21-.10*frost);
    float gray=dot(rgb,vec3(.29,.59,.12));
    color=vec4(mix(vec3(gray)*vec3(.54,.57,.62),rgb,unlock),1.);
  }`

  let geometry
  function mesh(){
    if(geometry)return geometry
    const values=[],indices=[]
    function ring(radius,z,nr,nz,face,steps,reed=0){
      const start=values.length/7
      for(let i=0;i<=steps;i++){
        const a=tau*i/steps,x=Math.sin(a),y=Math.cos(a)
        const b=reed*Math.sin(a*144)*.74
        const r=radius+.005*reed*Math.cos(a*144)
        values.push(x*r,y*r,z,nr*(x+b*y),nr*(y-b*x),nz,face)
      }
      return start
    }
    function strip(a,b,steps){
      for(let i=0;i<steps;i++)indices.push(a+i,b+i,a+i+1,a+i+1,b+i,b+i+1)
    }
    const sides=288,steps=864
    // Concentric face rings follow the relief. Finer sampling across the
    // silhouette keeps the reeding visible even during a slow edge-on turn.
    for(const face of [-1,1]){
      const z=.055*face
      let start=ring(0,z,0,face,face,sides)
      for(let j=1;j<=80;j++){
        const next=ring(j*.975/80,z,0,face,face,sides)
        strip(start,next,sides);start=next
      }
      let edge=ring(.975,.066*face,.24,face,0,steps)
      for(const [r,h,n,a,grooves] of [[.983,.063,.55,.84,0],[.988,.057,.88,.54,0],[.989,.048,1,.07,0],[.987,.043,1,0,1]]){
        const next=ring(r,h*face,n,a*face,0,steps,grooves)
        strip(edge,next,steps);edge=next
      }
    }
    strip(ring(.987,.043,1,0,0,steps,1),ring(.987,-.043,1,0,0,steps,1),steps)
    return geometry=[new Float32Array(values),new Uint16Array(indices)]
  }
  function gpu(gl){
    const program=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const sh=gl.createShader(type)
      gl.shaderSource(sh,source);gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(program,sh)
      gl.deleteShader(sh)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const vertices=gl.createBuffer(),indices=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
    const [verts,tris]=mesh()
    gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,tris,gl.STATIC_DRAW)
    for(const [name,n,offset] of [['point',3,0],['normal',3,3],['face',1,6]]){
      const slot=gl.getAttribLocation(program,name)
      gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,n,gl.FLOAT,false,28,offset*4)
    }
    const loc=name=>gl.getUniformLocation(program,name)
    const u=['turn','size','light','sweep','unlock','press'].map(loc)
    const textures=['obverse','reverseFace','studio','metal'].map((name,i)=>{
      const texture=gl.createTexture()
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i<2?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.uniform1i(loc(name),i)
      return texture
    })
    function upload(i,w,h,data){
      gl.activeTexture(gl.TEXTURE0+i)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
      if(i<2)gl.generateMipmap(gl.TEXTURE_2D)
    }
    upload(2,256,256,awardArt.lightMap())
    const blank={size:1,data:new Uint8Array([128,128,255,0])}
    const put=(i,{size,data})=>upload(i,size,size,data)
    gl.enable(gl.DEPTH_TEST)
    gl.clearColor(0,0,0,0)
    return {
      set(item,faces){
        put(0,faces[0]);put(1,faces[1]||blank)
        upload(3,256,2,awardArt.palette(item.tier))
        gl.uniform1f(u[4],item.earned?1:0)
      },
      put,
      paint({yaw,pitch,x,y,scale,sweep,press=1}){
        const a=Math.cos(yaw),b=Math.sin(yaw),d=Math.cos(pitch),e=Math.sin(pitch)
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        gl.uniformMatrix3fv(u[0],false,[a,b*e,-b*d,0,d,e,b,-a*e,a*d])
        gl.uniform1f(u[1],scale*.93);gl.uniform2f(u[2],x,y)
        gl.uniform1f(u[3],sweep);gl.uniform1f(u[5],press)
        gl.drawElements(gl.TRIANGLES,tris.length,gl.UNSIGNED_SHORT,0)
      },
      dispose(){
        textures.forEach(texture=>gl.deleteTexture(texture))
        gl.deleteBuffer(vertices);gl.deleteBuffer(indices);gl.deleteProgram(program)
      }
    }
  }
  // The same relief and metal ramps also work on 2D-only WebViews.
  function software(canvas){
    const c=canvas.getContext('2d')
    const rim=document.createElement('canvas')
    rim.width=rim.height=576
    const g=rim.getContext('2d')
    g.setTransform(288,0,0,288,288,288)
    let pictures,metal,tier
    const put=(i,face)=>{pictures[i]=awardArt.shade(face,tier)}
    return {
      set(item,faces){
        tier=item.tier
        pictures=[]
        faces.forEach((face,i)=>put(i,face))
        metal=awardArt.accent(tier)
        g.clearRect(-1,-1,2,2)
        g.lineWidth=.018
        for(let j=0;j<288;j++){
          g.beginPath();g.arc(0,0,.979,j*tau/288,(j+1.12)*tau/288)
          g.strokeStyle=metal[j%2];g.stroke()
        }
        canvas.style.filter=item.earned?'':'grayscale(1) brightness(.67)'
      },
      put,
      paint({yaw,pitch,x,y,scale,sweep,press=1}){
        const s=canvas.width/2,cos=Math.cos(yaw),sin=Math.sin(yaw)
        c.clearRect(0,0,2*s,2*s)
        c.save();c.translate(s,s);c.scale(.93*scale*s,.93*scale*s)
        const side=cos>=0?1:-1
        const art=pictures[cos>=0?0:1],h=Math.sin(pitch)*Math.abs(cos)
        for(let n=-9;n<=9;n++){
          c.save()
          c.translate(sin*n*.0072*side,-h*n*.0072)
          c.transform(Math.max(.005,Math.abs(cos)),side*sin*Math.sin(pitch),0,Math.cos(pitch),0,0)
          if(n===9){
            c.drawImage(art,-1,-1,2,2)
            if(press<.72){
              const die=new Path2D()
              die.arc(0,0,.664,0,tau);die.moveTo(.92*press,0);die.arc(0,0,.92*press,0,tau)
              c.fillStyle=awardArt.ramp(c.createLinearGradient(-1,-1,1,1),[metal[1],metal[0],metal[1]])
              c.fill(die,'evenodd')
            }
          }else c.drawImage(rim,-1,-1,2,2)
          c.restore()
        }
        c.globalCompositeOperation='source-atop'
        const u=sweep<1.8?sweep:sin*1.4+x*.4-.6
        c.globalAlpha=sweep<1.8?.48:.19
        c.fillStyle=awardArt.ramp(c.createLinearGradient(u-.38,-.22,u+.38,.22),['#fff0','#ffec','#fff0'])
        c.fillRect(-1.3,-1.3,2.6,2.6)
        c.restore()
      },
      dispose(){pictures=null}
    }
  }
  function mount(canvas){
    let impl,item,faces,last,gl
    const full=()=>canvas.dataset.engine==='webgl'?816:576
    function detail(side){
      if(faces[side]?.size===full())return
      faces[side]=awardArt.relief(item,!!side,full())
      impl.put(side,faces[side])
    }
    function fallback(){
      const node=canvas.cloneNode(false)
      canvas.replaceWith(node)
      canvas=node
      impl=software(canvas)
      canvas.dataset.engine='canvas'
      if(item)impl.set(item,faces)
      if(last)impl.paint(last)
    }
    try{
      gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'low-power'})
      if(gl){
        impl=gpu(gl)
        canvas.dataset.engine='webgl'
        canvas.addEventListener('webglcontextlost',fallback,{once:true})
      }else fallback()
    }catch{fallback()}
    return {
      set(next,draft=false){
        item=next
        // During a scrub, spend no time engraving dates on the hidden face.
        // Refine only the coin the reader settles on.
        faces=[awardArt.relief(item,false,draft?288:full())]
        impl.set(item,faces)
      },
      refine:()=>detail(0),
      paint(state){
        last=state
        if(Math.cos(state.yaw)<.36&&!faces[1])detail(1)
        impl.paint(state)
      },
      dispose(){
        canvas.removeEventListener('webglcontextlost',fallback)
        impl.dispose()
        gl?.getExtension('WEBGL_lose_context')?.loseContext()
        faces=null
      }
    }
  }
  return {mount}
})()
