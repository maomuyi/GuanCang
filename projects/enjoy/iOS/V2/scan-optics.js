// The captured JPEG stays local. Render a single refracting plane while
// Vision reads it, then uncover the actual menu behind the plane. This is
// a disposable viewport effect, never a change to the user's photograph.
const scanOptics=(()=>{
  const vertex=`
    attribute vec2 position;
    varying vec2 v;
    void main(){
      gl_Position=vec4(position,0.,1.);
      v=vec2(.5+.5*position.x,.5-.5*position.y);
    }`
  const fragment=`
    precision highp float;
    varying vec2 v;
    uniform sampler2D sheet;
    uniform sampler2D labels;
    uniform vec2 size;
    uniform vec4 paper;
    uniform float sweep, burst, gain, settle, clock, pulse;
    float bell(float a){return exp(-a*a);}
    // A warm reading light, slightly cooler at grazing angles.
    vec3 hue(float phase){
      return mix(vec3(.69,.54,.36),vec3(1.,.93,.81),.5+.5*cos(phase));
    }
    float rect(vec2 p){
      vec2 d=(abs(p-.5)-.5)*paper.zw;
      return max(d.x,d.y);
    }
    vec3 readPaper(vec2 uv,float offset,float exposure){
      vec2 sampleUV=uv+vec2(0.,offset);
      vec3 raw=texture2D(sheet,sampleUV).rgb;
      vec3 clean=(raw-.5)*1.075+.54;
      vec4 text=texture2D(labels,sampleUV);
      clean=mix(min(clean,vec3(1.)),text.rgb,text.a);
      return mix(raw*(.8+.08*settle),clean,exposure);
    }
    void main(){
      vec2 screen=v*size;
      float side=min(size.x,size.y);
      vec2 axis=(screen-size*.5)/side;
      float r=max(.0001,length(axis));
      vec2 dir=axis/r;
      float phi=atan(dir.y,dir.x);
      vec2 centre=paper.xy+paper.zw*.5;
      float angle=-.061*(1.-settle);
      vec2 at=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*(screen-centre);
      float radius=mix(-.04,.5*length(size)/side+.26,burst);
      float wobble=.018*sin(3.*phi+.62)+.011*sin(5.*phi+clock);
      float edge=r-radius*(1.+wobble);
      float spread=clamp(min(radius,.45)*.14,.014,.069);
      float rim=bell(edge/spread);
      float bend=clamp(radius*1.4,.0,.9)*rim;
      vec2 uv=.5+(at-dir*side*bend*.095)/paper.zw;
      float y=uv.y-sweep;
      float x=uv.x-.5;
      float lens=bell(y/.043)*bell(x/1.1);
      float exposure=1.-smoothstep(-.021,.024,y);
      float focus=.004*lens*sin(y*38.+.3)*gain;
      float chroma=.00065*lens*gain;
      uv.x+=x*lens*.005*sin(y*26.)*gain;
      vec3 ink=readPaper(uv,focus,exposure);
      if(lens*gain>.002||rim*burst>.002){
        vec2 shift=vec2(chroma,bend*.002)+dir*bend*.009;
        ink.r=readPaper(uv+shift,focus+chroma,exposure).r;
        ink.b=readPaper(uv-shift,focus-chroma,exposure).b;
      }
      float mask=1.-smoothstep(-.55,.55,rect(uv));
      float shade=bell(rect(uv)/14.)*.021;
      vec3 color=mix(vec3(.014+shade),ink,mask);
      float swath=bell(y/.019);
      float flank=bell((abs(x)-.50)/.042);
      float streak=bell(y/.0025);
      float ramp=clamp(1.-smoothstep(.36,.81,abs(x)),0.,1.);
      vec3 prism=hue(x*6.+y*10.+clock*.7+2.);
      float power=gain*ramp;
      color=mix(color,vec3(1.,.92,.77),power*swath*mask*.09);
      // Preserve the ink under the line. Keep the bright bloom outside the paper.
      vec3 spectrum=prism*power*(.20*swath+.76*flank*bell(y/.022)+.045*bell(y/.064));
      color+=spectrum*(1.-mask*clamp(color*.76+.18,.18,.95));
      color+=vec3(1.,.91,.75)*power*(.28*streak+.035*bell(y/.012));
      color+=vec3(.56,.42,.26)*pulse*bell((abs(x)-.496)/.025)*bell(uv.y/.27);
      color=mix(color,vec3(1.),.08*bell(settle/.21));
      // The wave is transparent behind its moving edge. The content seen
      // through it is the live result, not a mock bitmap of another page.
      float shell=smoothstep(-spread*.68,spread*.79,edge);
      float fade=smoothstep(.0,.07,burst)*(1.-smoothstep(.69,1.,burst));
      float light=clamp((rim*.85+bell(edge/(2.25*spread))*.24)*fade,0.,1.);
      vec3 glow=hue(2.*phi+edge*4.+.21*clock+.66*sin(3.*phi))*.64;
      glow+=vec3(.19,.16,.11)*bell(edge/(.16*spread));
      float alpha=burst>0.?max(shell,light*.79):1.;
      vec3 outColor=min(vec3(1.),color)*shell+glow*light;
      if(burst<=0.)outColor=min(vec3(1.),color);
      gl_FragColor=vec4(min(vec3(alpha),outColor),alpha);
    }`
  function makeShader(gl,type,code){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,code)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('Unsupported scan lighting')
    return shader
  }
  function create(canvas,image,marks){
    let gl
    try{
      gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true})
      if(!gl)return
      const program=gl.createProgram()
      const one=makeShader(gl,gl.VERTEX_SHADER,vertex)
      const two=makeShader(gl,gl.FRAGMENT_SHADER,fragment)
      gl.attachShader(program,one)
      gl.attachShader(program,two)
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Unlinked scan shader')
      gl.useProgram(program)
      gl.deleteShader(one)
      gl.deleteShader(two)
      const buffer=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
      const pos=gl.getAttribLocation(program,'position')
      gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
      gl.enableVertexAttribArray(pos)
      const at=key=>gl.getUniformLocation(program,key)
      const uniforms=Object.fromEntries(['size','paper','sweep','burst','gain','settle','clock','pulse'].map(k=>[k,at(k)]))
      function texture(unit,key,source){
        const tex=gl.createTexture()
        gl.activeTexture(gl.TEXTURE0+unit)
        gl.bindTexture(gl.TEXTURE_2D,tex)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
        gl.uniform1i(at(key),unit)
        return tex
      }
      const photo=texture(0,'sheet',image)
      const type=texture(1,'labels',marks)
      if(gl.getError()!==gl.NO_ERROR)throw Error('No scan surface')
      return {
        size(w,h){
          const density=Math.min(devicePixelRatio || 1,2,Math.sqrt(1550000/(w*h)))
          canvas.width=Math.max(1,Math.round(w*density))
          canvas.height=Math.max(1,Math.round(h*density))
          gl.viewport(0,0,canvas.width,canvas.height)
          gl.uniform2f(uniforms.size,w,h)
        },
        refresh(){
          gl.activeTexture(gl.TEXTURE1)
          gl.bindTexture(gl.TEXTURE_2D,type)
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,marks)
        },
        draw(rect,values){
          if(gl.isContextLost())return false
          gl.uniform4f(uniforms.paper,...rect)
          for(const k in values)gl.uniform1f(uniforms[k],values[k])
          gl.drawArrays(gl.TRIANGLES,0,3)
          return true
        },
        release(){
          gl.deleteTexture(photo);gl.deleteTexture(type)
          gl.deleteProgram(program);gl.deleteBuffer(buffer)
          canvas.width=1;canvas.height=1
          gl.getExtension('WEBGL_lose_context')?.loseContext()
        }
      }
    }catch{
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
  return {create}
})()
