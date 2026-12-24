// One set of dies is used for the realtime coin, its cabinet impressions
// and the JPEG. No image downloads or third-party artwork are required.
const awardArt=(()=>{
  const tau=2*Math.PI
  function ramp(gradient,colors){
    colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color))
    return gradient
  }
  function sparkle(c,x,y,r,paint){
    c.save();c.translate(x,y);c.scale(r,r)
    c.fillStyle=paint;c.fill(new Path2D('M0 -1Q.1 -.1 .8 0Q.1 .1 0 1Q-.1 .1 -.8 0Q-.1 -.1 0 -1'));c.restore()
  }
  // Colour ramps from the deepest contact shadow through to a clear reflection.
  const alloys={
    bronze:['160e0b','472619','835034','ad734d','ca9469','e8b98d','f7d3aa','ffede0'],
    silver:['0c1017','29303b','58616c','868e96','b2b8bc','d1d5d8','ebeced','ffffff'],
    gold:['1d1308','583715','956129','c08c43','e1b76a','f4d798','ffe9bb','fff8e6'],
    platinum:['0e1114','303235','626665','939695','c0c1bc','dfe0d9','f5f4eb','fffffc'],
    rose:['1f0d0b','4f271f','874b40','b77357','d69780','efbd9c','ffdbc4','fff8de'],
    pale:['201408','64401c','9f722f','d09b44','ecb955','ffdc81','fff1b5','fffcf0'],
    black:['06070a','161619','252629','35363a','535559','74787b','969698','cdcfc9']
  }
  const metals=[['bronze'],['silver'],['gold'],['platinum','gold'],['rose','platinum'],['pale','black']]
  const colors=[['#f1c5a0','#965635'],['#ebeef2','#8d969e'],['#ffe6b6','#c2944e'],
    ['#f3efe2','#aa9d77'],['#ffdfc7','#ae7059'],['#ffedba','#d4a342']]
  const accent=tier=>colors[tier-1]||colors[0]
  const clamp=n=>Math.max(0,Math.min(1,n))
  const table=new Map()
  function palette(tier){
    if(table.has(tier))return table.get(tier)
    const [body,trim=body]=metals[tier-1]
    const data=new Uint8Array(256*2*4)
    for(const [j,key] of [body,trim].entries()){
      const swatch=alloys[key].map(x=>[0,2,4].map(i=>parseInt(x.slice(i,i+2),16)))
      for(let n=0;n<256;n++){
        const x=n*(swatch.length-1)/255,i=Math.min(swatch.length-2,Math.floor(x))
        const index=(j*256+n)*4
        for(let k=0;k<3;k++)data[index+k]=swatch[i][k]+(x-i)*(swatch[i+1][k]-swatch[i][k])
        data[index+3]=255
      }
    }
    table.set(tier,data)
    return data
  }

  // Studio light cards reflected in the metal. Two lobes in the same lookup
  // store the polished fields and the softer, frosted relief independently.
  let studio
  function lightMap(){
    if(studio)return studio
    const data=new Uint8Array(256*256*4)
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){
      let x=i/127.5-1,y=j/127.5-1
      const d=Math.max(1,Math.hypot(x,y))
      x/=d;y/=d
      const z=Math.sqrt(Math.max(0,1-x*x-y*y))
      const k=(i+j*256)*4
      const a=x-.58*y,b=y+.28*x
      const band=(p,r)=>Math.exp(-p*p/(r*r))
      const direct=clamp(.41*z-.65*x+.63*y)
      const bounce=clamp(.56*x-.78*y+.14*z)
      const key=band(a+.32,.175)*(.5+z*.5)
      const edge=band(a-.53,.067)*z
      const fill=band(b-.49,.25)
      const flag=band(a-.16,.084)
      const trace=band(b+.48,.042)
      const polished=.128+.19*direct+.15*bounce+.64*key+.48*edge+.36*fill-.095*flag+.31*trace
      const satin=.24+.44*direct+.23*bounce+.25*key+.14*edge+.21*fill-.07*flag+.12*trace
      data[k]=255*clamp(polished)
      data[k+1]=255*clamp(satin)
      data[k+2]=Math.trunc(255*direct)
      data[k+3]=255
    }
    return studio=data
  }
  // A shallow die has radiused shoulders. Use the same height field for the
  // mesh and normals, with a wider neighbourhood for recessed contact shadows.
  function relief(item,back,size){
    const raw=coinDies.die(item,back,size)
    const count=size*size,s=size/200,k=s*(3.6/255)*.5
    const h=new Float32Array(count),tmp=new Float32Array(count)
    const data=new Uint8Array(count*4)
    for(let i=0;i<count;i++)h[i]=raw[i*4]
    const radius=Math.max(1,Math.round(s*.23))
    for(let pass=0;pass<2;pass++){
      const r=pass===1?1:radius
      for(let i=r;i<count-r;i++)tmp[i]=h[i]*.5+.25*(h[i-r]+h[i+r])
      const dr=r*size
      for(let i=dr;i<count-dr;i++)h[i]=tmp[i]*.5+.25*(tmp[i-dr]+tmp[i+dr])
    }
    const d1=Math.max(1,Math.round(s*.64)),d2=Math.max(2,Math.round(s*1.75))
    let seed=173793
    for(let y=1;y<size-1;y++){
      const v=(.5-(y+.5)/size)*2
      for(let x=1;x<size-1;x++){
        const i=x+size*y,u=((x+.5)/size-.5)*2
        if(u*u+v*v>.956)continue
        const z=h[i]
        const neighbours=h[i-d1]+h[i+d1]+h[i-size*d1]+h[i+size*d1]
        const near=h[i-d2]+h[i+d2]+h[i-size*d2]+h[i+size*d2]
        const cavity=Math.max(0,.25*neighbours-z)*.005+Math.max(0,.25*near-z)*.0024
        const contact=Math.max(0,h[i-size*d2-d2]-z)*.002
        const frost=z<13?.004:.018
        seed=Math.imul(seed,1664525)+1013904223|0
        const nx=(h[i-1]-h[i+1])*k+frost*(((seed>>>16)&255)/127-1)
        const ny=(h[i+size]-h[i-size])*k+frost*((seed&255)/127-1)
        const inv=127.5/Math.sqrt(1+nx*nx+ny*ny)
        data[i*4]=Math.round(127.5+nx*inv)
        data[i*4+1]=Math.round(127.5+ny*inv)
        data[i*4+2]=255*clamp(1-cavity-contact)
        data[i*4+3]=Math.round(z)
      }
    }
    return {size,data}
  }
  function shade(map,tier,angle=-.08,elevation=.02){
    const {size,data}=map,lights=lightMap(),metal=palette(tier)
    const cv=document.createElement('canvas')
    cv.width=cv.height=size
    const c=cv.getContext('2d'),pixels=c.createImageData(size,size),out=pixels.data
    const cos=Math.cos(angle),sin=Math.sin(angle),up=Math.sin(elevation),flat=Math.cos(elevation)
    let seed=9237
    for(let j=0;j<size;j++){
      const v=1-(j+.5)*2/size
      for(let i=0;i<size;i++){
        const u=(i+.5)*2/size-1
        const r2=u*u+v*v
        if(r2>.954)continue
        const index=(j*size+i)*4
        const nx=data[index]/127.5-1,ny=data[index+1]/127.5-1
        const nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny))
        const x=nx*cos+nz*sin+u*.126
        const y=ny*flat+(nz*cos-nx*sin)*up+v*.126
        const offset=(Math.round(255*clamp(x*.5+.5))+256*Math.round(255*clamp(y*.5+.5)))*4
        const height=data[index+3]/255
        const ao=data[index+2]/255
        const frosted=clamp((height-.04)*9)
        const r=Math.sqrt(r2)
        const shine=lights[offset]
        const satin=lights[offset+1]
        seed=Math.imul(seed,1664525)+1013904223|0
        const grain=((seed>>>16)/65535-.5)*(frosted?22:14)
        const satinMix=.15+frosted*.72
        const v1=(shine+satinMix*(satin-shine))*.9+height*51+grain
        const trace=Math.sin(r*822)*2
        const bicolor=r>.69&&r<.933
        const pos=(Math.round(255*clamp((v1+trace)*ao/255))+(bicolor?256:0))*4
        out[index]=metal[pos];out[index+1]=metal[pos+1];out[index+2]=metal[pos+2];out[index+3]=255*clamp((.977-r)*size/2)
      }
    }
    c.putImageData(pixels,0,0)
    return cv
  }
  const cache=new Map()
  function impression(item,size){
    const key=[item.series,item.tier,item.target,size].join('.')
    if(cache.has(key))return cache.get(key)
    const cv=shade(relief(item,false,size),item.tier)
    if(size<=256)cache.set(key,cv)
    return cv
  }
  function draw(c,item,x,y,r){
    const art=impression(item,r<=130?224:Math.min(1056,Math.ceil(r*2.55)))
    c.save()
    c.imageSmoothingQuality='high'
    c.drawImage(art,x-r,y-r,2*r,2*r)
    c.restore()
  }
  return {draw,sparkle,ramp,accent,palette,lightMap,relief,shade,impression}
})()
