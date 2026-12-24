// Orthographic globe. The surface, projected landmarks and exported JPEG all
// use one camera. Everything is drawn locally, including on WKWebView file:.
const earthArt=(()=>{
  const pi=Math.PI,rad=pi/180,tau=2*pi
  const W=2304,H=W/2
  let texture,output
  function random(seed){
    return ()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
  }
  // Bake one equirectangular texture. The etched grain is decorative;
  // only visited locations are lit. No city or guest data in this cache.
  function surface(){
    if(texture)return texture
    const source=document.createElement('canvas')
    source.width=W;source.height=H
    const c=source.getContext('2d')
    const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
    let k=0
    function read(){
      let x=0,i=0,v
      do{v=abc.indexOf(earthCoast[k++]);x|=(v&31)<<i;i+=5}while(v>=32)
      return (x>>>1)^-(x&1)
    }
    const continents=new Path2D()
    while(k<earthCoast.length){
      const count=read()
      let x=0,y=0
      for(let j=0;j<count;j++){
        x+=read();y+=read()
        const u=(180+x/32)*W/360,v=(90-y/32)*H/180
        if(j===0)continents.moveTo(u,v)
        else continents.lineTo(u,v)
      }
      continents.closePath()
    }
    c.fillStyle='#008000';c.fill(continents,'evenodd')
    c.globalCompositeOperation='lighter'
    c.strokeStyle='#ad0000';c.lineWidth=1.2;c.stroke(continents)
    c.lineWidth=5;c.strokeStyle='#280000';c.stroke(continents)
    const data=c.getImageData(0,0,W,H)
    const px=data.data
    const rand=random(91261)
    // Small, periodic value noise for the engraved land fill.
    const noise=Float32Array.from({length:256*256},()=>rand()-.5)
    function grain(x,y){
      const X=x|0,Y=y|0,dx=x-X,dy=y-Y,a=(Y&255)*256,b=((Y+1)&255)*256
      return (noise[a+(X&255)]*(1-dx)+noise[a+((X+1)&255)]*dx)*(1-dy)+
        (noise[b+(X&255)]*(1-dx)+noise[b+((X+1)&255)]*dx)*dy
    }
    const grainTile=new Float32Array(288*288)
    for(let y=0;y<288;y++)for(let x=0;x<288;x++){
      grainTile[y*288+x]=grain(x/36,y/36)*.65+grain(x/9,y/9)*.5+grain(x/3,y/3)*.36+rand()*.18
    }
    for(let j=0;j<H;j++){
      const row=(j%288)*288
      for(let i=0;i<W;i++){
        const index=4*(j*W+i)
        const shore=px[index]/255,land=px[index+1]/128
        const g=grainTile[row+i%288]
        const dot=i%6===0&&j%6===0?1:0
        const line=i%96===0||j%96===0?1:0
        const tone=(.80+g*.64+dot*.48)*land
        const light=shore*95+line*17
        px[index]=8+tone*34+light
        px[index+1]=25+tone*77+light*1.12+g*7
        px[index+2]=44+tone*74+light+g*12
        px[index+3]=255
      }
    }
    c.putImageData(data,0,0)
    texture={pixels:px,source}
    return texture
  }
  const stars=(()=>{
    const rand=random(1121)
    return Array.from({length:355},()=>[rand(),rand(),rand(),rand()])
  })()
  function sky(c,w,h,x,y,r,amber){
    c.fillStyle='#040810';c.fillRect(0,0,w,h)
    const glow=c.createRadialGradient(x-r*.54,y-r*.7,0,x,y,r*1.7)
    glow.addColorStop(0,amber?'#a66f42':'#5393ac');glow.addColorStop(.41,amber?'#422817':'#19384e')
    glow.addColorStop(.66,amber?'#20150c':'#08182b');glow.addColorStop(1,amber?'#100d0c':'#03060c')
    c.fillStyle=glow;c.fillRect(0,0,w,h)
    for(const [a,b,v,f] of stars){
      c.globalAlpha=.14+v*.68
      c.fillStyle=f>.7?'#fff1bb':'#bee3ff'
      const size=Math.min(w,h)*(.00075+v*.0022)
      c.beginPath();c.arc(a*w,b*h,size,0,tau);c.fill()
      if(v>.973)awardArt.sparkle(c,a*w,b*h,size*3.9,'#ffffff')
    }
    c.globalAlpha=1
  }
  function project(point,cam){
    const lat=point.lat*rad,dl=(point.lng-cam.lng)*rad,eye=cam.lat*rad
    const a=Math.cos(lat),b=Math.sin(lat),d=a*Math.cos(dl)
    return {x:a*Math.sin(dl),y:d*Math.sin(eye)-b*Math.cos(eye),z:b*Math.sin(eye)+d*Math.cos(eye)}
  }
  // Rotate the camera in geographic coordinates. The near hemisphere is
  // recovered from the unit sphere and sampled at the original coastline.
  function sphere(c,cam,x,y,r,resolution,amber=false,lights){
    const pixels=surface().pixels
    const size=Math.round(resolution),half=size/2
    output??=document.createElement('canvas')
    const ctx=output.getContext('2d')
    if(output.width!==size){
      output.width=output.height=size
      output.frame=ctx.createImageData(size,size)
    }
    const target=output.frame,rgba=target.data
    const u0=W*(cam.lng/360+1.5)
    const sin=Math.sin(cam.lat*rad),cos=Math.cos(cam.lat*rad)
    const units=W/tau
    for(let j=0;j<size;j++){
      const ny=(half-j-.5)/half,ym=1-ny*ny
      const w=half*Math.sqrt(ym)
      const left=Math.ceil(half-w-.5),right=Math.floor(half+w-.5)
      for(let i=left;i<=right;i++){
        const nx=(i+.5-half)/half,nz=Math.sqrt(Math.max(0,ym-nx*nx))
        const lon=u0+Math.atan2(nx,nz*cos-ny*sin)*units
        const lat=H/2-Math.asin(Math.max(-1,Math.min(1,ny*cos+nz*sin)))*units
        const a=((lon|0)%W+Math.min(H-1,Math.max(0,lat|0))*W)*4
        const l=Math.max(0,.49*nz+.71*ny-.58*nx)
        const day=.28+l*.91,limb=1-nz
        const glow=limb*limb*limb*(.19+.81*l)
        const ice=glow*(1.18+limb*limb)
        const b=(j*size+i)*4
        const red=pixels[a]*day+32*glow
        const green=pixels[a+1]*day+106*ice
        const blue=pixels[a+2]*(day+.13)+152*ice
        rgba[b]=amber?green*1.13:red
        rgba[b+1]=amber?green*.81:green
        rgba[b+2]=amber?blue*.54:blue
        if(lights&&lights[a+3]){
          const heat=(.65+.35*l)*lights[a+3]/255
          rgba[b]+=heat*182
          rgba[b+1]+=heat*75
          rgba[b+2]*=1-heat*.38
        }
        rgba[b+3]=255
      }
    }
    ctx.putImageData(target,0,0)
    c.save()
    const rim=c.createRadialGradient(x,y,r*.97,x,y,r*1.16)
    rim.addColorStop(0,amber?'#ffd88e':'#bfeaff')
    rim.addColorStop(.17,amber?'#ffba5d66':'#65ceff7d')
    rim.addColorStop(.37,amber?'#ffac532b':'#56b6ff37')
    rim.addColorStop(1,'#2684c900')
    c.fillStyle=rim;c.fillRect(x-r*1.2,y-r*1.2,r*2.4,r*2.4)
    c.drawImage(output,x-r,y-r,r*2,r*2)
    const shine=c.createLinearGradient(x-r*.82,y-r*.82,x+r*.77,y+r*.77)
    shine.addColorStop(0,'#fff');shine.addColorStop(.33,amber?'#ffdfb0':'#b4edff')
    shine.addColorStop(.74,'#9aafe970');shine.addColorStop(1,'#4780c34d')
    c.strokeStyle=shine;c.lineWidth=r*.0055
    c.beginPath();c.arc(x,y,r,0,tau);c.stroke()
    c.restore()
  }
  function beacon(c,x,y,r){
    c.save();c.translate(x,y)
    const glow=c.createRadialGradient(0,0,0,0,0,r*5)
    glow.addColorStop(0,'#ffebb6');glow.addColorStop(.17,'#ffbd52cb')
    glow.addColorStop(.46,'#ff983341');glow.addColorStop(1,'#ff983300')
    c.fillStyle=glow;c.fillRect(-r*5,-r*5,10*r,10*r)
    c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle='#fff1bf';c.fill()
    c.strokeStyle='#ffbf5b';c.lineWidth=r*.24;c.stroke()
    c.beginPath();c.arc(0,0,r*1.95,0,tau);c.strokeStyle='#ffd68ea8';c.stroke()
    c.restore()
  }
  function focus(city){
    return {lat:Math.max(-81,Math.min(81,(city?.lat??2)+10)),lng:city?.lng??104}
  }
  function paint(c,w,h,cam,points,moving=false,amber=false,lights){
    const x=w/2,y=h/2,r=Math.min(w*.43,h*.44)*(cam.zoom||1)
    sky(c,w,h,x,y,r,amber)
    sphere(c,cam,x,y,r,moving?Math.min(364,Math.round(r*2)):Math.min(1180,Math.ceil(r*2.1)),amber,lights)
    const pins=[]
    for(const point of points){
      const q=project(point,cam)
      if(q.z<.035)continue
      const u=x+r*q.x,v=y+r*q.y
      if(u<0||v<0||u>w||v>h)continue
      beacon(c,u,v,Math.max(3.6,Math.min(w,h)*.014))
      pins.push({point,x:u,y:v,z:q.z})
    }
    return pins
  }
  // A flat inset on the print keeps the far hemisphere represented too.
  function overview(c,x,y,w,points){
    const h=w/2
    c.save();c.globalAlpha=.83
    c.drawImage(surface().source,x,y,w,h)
    c.restore()
    for(const p of points)beacon(c,x+w*(p.lng/360+.5),y+h*(.5-p.lat/180),w*.007)
  }
  // Rasterise only public admin outlines. Never bake addresses into the globe.
  function lightMask(shapes){
    const source=document.createElement('canvas')
    source.width=W;source.height=H
    const c=source.getContext('2d')
    c.fillStyle='#fffa'
    for(const rings of shapes){
      c.beginPath()
      for(const ring of rings){
        let previous
        for(const [lon,lat] of ring){
          const x=(180+lon)*W/360,y=(90-lat)*H/180
          if(previous==null||Math.abs(x-previous)>W/2)c.moveTo(x,y)
          else c.lineTo(x,y)
          previous=x
        }
        c.closePath()
      }
      c.fill('evenodd')
    }
    return c.getImageData(0,0,W,H).data
  }
  return {paint,sky,project,focus,overview,beacon,lightMask}
})()
