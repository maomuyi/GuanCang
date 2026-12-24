// Original bas-relief masters. All grey values in this file are heights,
// not colours or painted reflections. One unit is 1/200 of the diameter.
const coinDies=(()=>{
  const tau=Math.PI*2
  const legend={places:'PLACES',meals:'MEALS',party:'AT THE TABLE',dishes:'FLAVOURS',
    returns:'RETURN VISITS',cities:'CITIES',together:'GATHERINGS',photos:'PHOTOGRAPHS',
    notes:'JOURNAL',months:'SEASONS'}
  const roman=['I','II','III','IV','V','VI']
  const ink=v=>typeof v==='number'?'rgb('+v+','+v+','+v+')':v
  function tools(c){
    function gradient(g,a){a.forEach((v,i)=>g.addColorStop(i/(a.length-1),ink(v)));return g}
    function across(x,y,u,v,...a){return gradient(c.createLinearGradient(x,y,u,v),a)}
    function round(x,y,r,...a){return gradient(c.createRadialGradient(x,y,0,x,y,r),a)}
    function path(d,h,edge=0,width=0){
      const p=typeof d==='string'?new Path2D(d):d
      if(h!=null){c.fillStyle=ink(h);c.fill(p,'evenodd')}
      if(width){c.strokeStyle=ink(edge);c.lineWidth=width;c.stroke(p)}
    }
    function line(d,h,width=1){path(d,null,h,width)}
    function ellipse(x,y,a,b,h,edge=0,w=0,rot=0){
      const p=new Path2D()
      p.ellipse(x,y,a,b,rot,0,tau)
      path(p,h,edge,w)
    }
    const circle=(x,y,r,h,e,w)=>ellipse(x,y,r,r,h,e,w)
    const pearl=(x,y,r,high=167,low=43)=>circle(x,y,r,round(x,y,r,high,high*.89,low))
    function rect(x,y,w,h,z,e=0,d=0){
      const p=new Path2D();p.rect(x,y,w,h);path(p,z,e,d)
    }
    function place(x,y,a,fn,sx=1,sy=sx){
      c.save();c.translate(x,y);c.rotate(a);c.scale(sx,sy);fn();c.restore()
    }
    function twin(fn){fn();place(0,0,0,fn,-1,1)}
    function type(str,x,y,sz,z,max=150,font='Georgia, "Times New Roman", "Songti SC", serif',weight=600){
      c.fillStyle=ink(z);c.textAlign='center';c.font=weight+' '+sz+'px '+font;c.fillText(str,x,y,max)
    }
    function arc(str,off,r,size,spacing,down=false,depth=91){
      const dir=down?-1:1
      c.font='bold '+size+'px Georgia, "Times New Roman", serif'
      const chars=Array.from(str)
      const len=chars.map(s=>c.measureText(s).width+spacing)
      let angle=off-dir*len.reduce((a,b)=>a+b,0)/(2*r)
      c.textAlign='center';c.fillStyle=ink(depth)
      chars.forEach((s,i)=>{
        const da=dir*len[i]/r
        c.save()
        c.rotate(angle+da*.5)
        c.fillText(s,0,dir*(-r)+size*.35)
        c.restore()
        angle+=da
      })
    }
    function leaf(x,y,a,height,width,depth=115){
      place(x,y,a,()=>{
        const p='M0 0Q-9 -7 0 -21Q10 -5 0 0'
        path(p,across(-4,0,4,0,depth*.25,depth*.77,depth,depth*.8,depth*.22))
        line('M0 0Q1 -9 0 -18',depth*.55,.8)
      },width/8,height/21)
    }
    c.lineCap=c.lineJoin='round'
    return {path,line,circle,ellipse,pearl,place,twin,rect,type,arc,across,round,leaf}
  }
  // The Venetian shutters, keystone, cornices and folding canopy belong to a
  // little Straits shophouse. The central arch is in front of the side bays.
  function places({rect,path,line,ellipse,across,pearl,twin,circle,place}){
    const post=(x,y,h,w=4)=>{
      rect(x-w*.5,y,w,h,across(x-w*.5,0,x+w*.5,0,62,156,120,69))
      for(const k of [0,h-3]){
        rect(x-w*.76,y+k,w*1.52,3,109)
        rect(x-w*.82,y+k+1,w*1.64,1.4,165)
      }
    }
    rect(-45,-26,90,59,61,30,1)
    twin(()=>{
      rect(29,-21,20,53,73,32,1)
      rect(31,-17,14,23,41)
      for(let j=-16;j<6;j+=2.9)line('M32 '+j+'h12',95,1.35)
      line('M38 -17V6',120,1.45)
      rect(31,12,14,19,35)
      for(let i=0;i<3;i++)rect(32+i*4.5,13,2.7,16,79)
      rect(26,-25,22,3.4,104,60,.6)
      rect(25,-27,21,2,119)
      rect(25,7,25,3,128)
      post(48,-21,55,3)
    })
    rect(-29,-34,58,68,97)
    rect(-30,-35,60,4,120,62,1)
    path('M-30 -35L-21 -40L-13 -41Q0 -54 13 -41L21 -40L30 -35Z',85,132,1.85)
    path('M-13 -36Q0 -51 13 -36Z',111,64,1)
    pearl(0,-40,3.4,173,90)
    twin(()=>{
      circle(23,-38,1.8,128)
      line('M5 -36Q16 -42 23 -36',152,1)
      for(let i=0;i<9;i++)rect(i*3,-31,1.5,2,139)
      post(26,-29,38)
      post(8,-29,37,3)
      path('M11 3V-18A6 6 0 0 1 23 -18V3Z',45,122,1.6)
      line('M11 -17H23M17 -23V2',127,1.25)
      for(let i=-14;i<3;i+=3)line('M12 '+i+'h10',99,1.5)
      pearl(17,-26.7,1.45)
    })
    path('M-6 5V-19A6 6 0 0 1 6 -19V5Z',38,144,2)
    line('M-6 -18H6M0 -25V6M-6 -10H6M-6 -2H6',114,1.2)
    rect(-31,3,62,4,143,84,.8)
    for(let i=-10;i<=10;i++)rect(i*2.8-.65,-2,1.3,5,128)
    line('M-30 -3H30',159,1.5)
    path('M-13 34V22A13 13 0 0 1 13 22V34',36,156,2.1)
    rect(-11,21,22,12,78)
    line('M0 18V33M-9 23H-2V31H-9Z M2 23H9V31H2Z',49,1.3)
    twin(()=>{
      rect(17,16,8,16,28,97,1.5)
      line('M21 16V31M17 23H25',113,1.1)
      post(15,14,21,3.4);post(27,13,21,4)
      line('M32 10V15',142,1.4)
      ellipse(32,18,3,4.6,across(29,0,35,0,84,174,125),70,.6)
      line('M32 22V26M30 14H34M30 22H34',158,1)
      for(let i=0;i<6;i++){
        const a=i*1.5,u=40+4*Math.cos(a),v=23+3*Math.sin(a)
        pearl(u,v,2.8,133,65)
      }
      path('M35 27H45L43 34H37Z',across(35,0,45,0,73,155,91),64,.6)
      line('M35 27H45',146,1.8)
    })
    for(let i=-5;i<=5;i++){
      const x=i*5.2,u=i*6.35
      path('M'+(x-2.6)+' 6h5.2L'+(u+3.18)+' 15q-3.18 5.3 -6.36 0Z',across(u-3,0,u+3,0,104,i%2?203:158,111),83,.52)
    }
    line('M-29 5H29',180,1.7)
    line('M-45 34H45',139,2.3);line('M-39 37H39',102,1.3)
    line('M-18 40H18',94,1.3)
  }
  function meals({path,line,ellipse,across,round,twin,pearl,leaf}){
    // Fluted cloche and a gadrooned footed platter.
    twin(()=>{
      for(let n=0;n<7;n++){
        const a=.18+n*.165
        leaf(51*Math.cos(a),-43*Math.sin(a)+8,.15-a,10,4,89)
      }
      line('M52 10Q51 -18 18 -34',73,1)
    })
    path('M-17 -27Q-4 -29 -4 -35H4Q4 -29 17 -27Z',127,79,1)
    ellipse(0,-37,7.2,5,round(0,-37,7.5,209,169,62),69,1)
    line('M-6 -32H6M-11 -28H11',161,1.9)
    path('M-46 12C-45 -11 -25 -27 0 -27S45 -11 46 12Q0 21 -46 12',round(0,12,47,218,205,162,70),65,1.7)
    for(let n=-6;n<=6;n++){
      const a=n/6.5
      const x=Math.sin(a*1.54)
      if(!n)continue
      line('M'+(x*9)+' -25 Q'+(x*44)+' -15 '+(x*45)+' 12',158-Math.abs(n)*10,.68)
    }
    line('M-46 8Q0 15 46 8',113,1.6)
    line('M-47 11Q0 19 47 11',199,2.45)
    ellipse(0,17,56,7,across(0,10,0,24,52,171,106),83,1.5)
    ellipse(0,16,46,3.4,113,165,1)
    path('M-54 18Q-43 31 0 33Q43 31 54 18Q2 30 -54 18Z',across(0,18,0,32,117,196,75),75,1)
    for(let i=-15;i<=15;i++){
      const x=i*3
      line('M'+x+' '+(24-x*x*.002)+'l'+(-i*.21)+' '+(6-.009*i*i),131,.9)
    }
    line('M-54 19Q0 32 54 19',190,1.7)
    ellipse(0,35,25,3.6,across(0,31,0,38,58,167,83),58,1)
    pearl(0,17,1.6)
  }
  function party({path,line,ellipse,across,twin,place,leaf,pearl}){
    twin(()=>{
      place(-20,-3,.29,()=>{
        path('M-13 -35C-14 -23 -19 -14 -13 -4Q-10 2 -2 4L-1 29Q-1 33 -14 35L-14 37Q0 40 14 37V35Q1 33 1 29L2 4Q10 2 13 -4C19 -14 14 -23 13 -35Z',across(-16,0,16,0,49,140,183,129,56),57,1)
        ellipse(0,-35,13,2,50,173,1.45)
        path('M-14 -20Q1 -15 14 -20Q15 -1 0 2Q-15 -2 -14 -20Z',across(-14,0,14,0,76,146,120,79))
        ellipse(0,-20,14,2.3,89,168,1.1)
        for(let j=-2;j<=2;j++)line('M'+j*5+' -15Q'+j*5+' -6 '+j*2+' -2',174,1.2)
        line('M-1 4V31',130,2)
        ellipse(0,36,14,2.5,across(0,33,0,39,62,185,97))
        pearl(0,6,2.4);pearl(0,29,2)
      })
      line('M-31 35Q-51 22 -53 -5',70,1.5)
      for(let n=0;n<4;n++){
        const a=.28+n*.19
        leaf(-52*Math.cos(a),34*Math.sin(a)+2,-a*.65-.6,9,4.5,102)
      }
    })
    line('M0 -36V-48M-4 -38L-9 -46M4 -38L9 -46',124,1.4)
    path('M0 14Q2 5 10 6Q4 10 0 14',115)
    for(let i=0;i<4;i++)for(let j=0;j<=3-i;j++)pearl((j-(3-i)/2)*5,16+i*4.9,2.96,162,48)
    leaf(1,14,1.21,12,6);leaf(0,14,-1.02,12,6)
  }
  function dishes({line,path,ellipse,pearl,place,across,round}){
    // A leaping sea bream. Each overlapping row of scales is cut separately.
    place(0,-2,-.34,()=>{
      path('M-33 0Q-54 -7 -61 -19Q-64 -5 -52 1Q-65 13 -60 22Q-47 9 -30 5Z',
        across(-55,-14,-51,22,57,106,69,131,54),55,1.4)
      for(let i=-3;i<=3;i++){
        const y=i*4
        line('M-34 2Q-49 '+(2+i*.66)+' -59 '+(2+y),136,1)
      }
      path('M-29 -9Q-23 -24 -9 -27L-3 -31L-3 -27L4 -32L5 -27L12 -32L11 -25L18 -27L16 -21L23 -20L23 -12Z',79,118,1.2)
      for(let i=0;i<9;i++)line('M'+(-24+i*5.2)+' -11l'+(-3-i*.6)+' -13',131,1.25)
      path('M-24 13Q-14 30 6 28L0 17M10 16Q16 32 28 28L21 11',
        across(0,15,0,30,122,83,66),106,1.2)
      for(let i=0;i<6;i++)line('M'+(-21+i*3)+' 14l7 11',132,.9)
      path('M-43 2C-22 -18 -3 -26 26 -18Q44 -14 56 -1L50 2L56 5C30 23 1 29 -31 10Z',
        across(0,-20,0,22,65,138,220,157,78),66,1.7)
      for(let j=-3;j<=3;j++){
        const y=j*4.6
        for(let i=0;i<8;i++){
          const x=-31+i*7+(Math.abs(j)%2)*3.5
          if(x<-30+Math.abs(j)*6||x>18)continue
          line('M'+x+' '+(y-4)+'q-7 4 0 8',164-22*Math.abs(j),1.2)
          line('M'+(x+.9)+' '+(y-3.3)+'q-5 3.3 0 6.6',211-19*Math.abs(j),.75)
        }
      }
      path('M26 -17C12 -5 16 8 30 16Q47 10 55 5L50 2L55 -2Q42 -15 26 -17',
        round(36,-1,18,206,189,115),87,1.35)
      line('M25 -14Q15 7 36 12M44 4Q46 7 52 4',95,1.5)
      line('M28 -13Q20 3 35 8',185,1.2)
      ellipse(38,-5,6,5,80,210,1.35)
      pearl(38,-5,3.7,173,68);pearl(39,-6,1.3,219,147)
      path('M20 1C11 3 0 7 -5 17C9 15 15 12 20 1',across(6,1,8,18,183,209,113),112,1.4)
      for(let i=0;i<4;i++)line('M18 '+(3+i)+'Q10 10 '+(i*4-1)+' '+(15-i*.8),130,1)
    })
    for(let i=0;i<3;i++){
      const w=47-i*5
      line('M'+(-w)+' '+(26+i*5)+'q9 -4 18 0t18 0t18 0t18 0t18 0',99-i*17,1.3)
    }
    for(let i=0;i<3;i++)ellipse(34+i*4,-33-i*5,2.4-i*.5,2.4-i*.5,null,105,1.3)
  }
  function returns({ellipse,path,line,across,round,place,leaf}){
    ellipse(0,26,56,11,across(0,15,0,37,59,166,98),122,1.35)
    path('M-56 25Q-45 41 0 41Q45 41 56 25Q47 36 0 36Q-47 36 -56 25Z',
      across(0,31,0,41,87,137,89),85,1)
    ellipse(0,26,46,7,91,147,1.6)
    line('M27 -5C63 -25 61 12 29 16',76,8)
    line('M27 -5C63 -25 61 12 29 16',159,4.4)
    ellipse(-6,24,21,4,120,74,1)
    path('M-43 -10Q-41 25 -6 25Q30 25 32 -10Q-6 1 -43 -10',
      across(-43,0,32,0,79,168,217,175,79),83,1.3)
    for(let i=-8;i<=8;i++){
      const x=Math.sin(i*.175)
      line('M'+(x*36-6)+' -3Q'+(x*34-6)+' 13 '+(x*15-6)+' 23',
        166-Math.abs(i)*9,1.07)
    }
    ellipse(-5.5,-10,37.7,8.7,across(0,-19,0,-1,117,197,152),90,1)
    ellipse(-5.5,-10,33.7,6.3,round(-5.5,-10,35,94,78),178,1.5)
    line('M-35 -8Q-15 0 18 -7Q29 -11 17 -12Q-2 -15 -18 -10Q-17 -7 -2 -9',
      149,1.1)
    for(let j=-1;j<=1;j++){
      place(j*14-5,j===0?-5:2,.04,()=>{
        path('M3 -20C-16 -28 10 -35 -3 -48C16 -37 -9 -30 3 -20',across(0,-45,0,-20,56,128,52))
      },j===0?1:.86)
    }
    for(let i=0;i<2;i++)place(-37+i*13,28+i*4,i*1.4-.6,()=>{
      ellipse(0,0,6.5,4.2,across(0,-4,0,4,113,217,122),76,.9)
      line('M-5 0Q-2 2 0 0T5 0',117,1)
    })
  }
  function cities({path,line,rect,across,twin,place,circle}){
    // Trading junk under full sail, city blocks and tide lines.
    circle(30,-23,12,across(0,-35,0,-11,102,60),92,1)
    for(let i=0;i<20;i++){
      const x=-52+i*5.2,h=[9,20,11,18,16,8,13,16,7,9,21,28,19,12,18,27,20,15,24,9][i]
      rect(x,13-h,5.4,h,65,26,.75)
      for(let n=0;n<h-3;n+=3)rect(x+1,11-n,2.2,1,31)
    }
    path('M-50 6Q-11 20 49 4L39 14L33 20Q1 29 -33 23Z',across(0,6,0,26,147,196,83),69,1.6)
    line('M-47 9Q-4 24 45 8M-42 14Q-10 26 38 14',104,1.3)
    for(let i=-5;i<=5;i++)circle(i*6,21-i*i*.17,1.25,75,194,.8)
    for(const [dx,dy,sx] of [[-23,3,.75],[5,-1,1],[31,4,.64]]){
      place(dx,dy,0,()=>{
        line('M0 -50V13',169,2.4)
        line('M0 -50L-23 9M0 -44L15 8',92,1)
        path('M0 -49Q-10 -55 -17 -50Q-9 -51 0 -45',130)
        for(let i=0;i<7;i++){
          const y=-42+6.55*i,x0=-8-i*1.83,x1=7+i*1.24
          path('M'+x0+' '+(y+3)+'L'+x1+' '+(y-3)+' Q'+(x1+2.5)+' '+(y+1)+' '+(x1+1.25)+' '+(y+3.4)+'L'+(x0-1.8)+' '+(y+9.5)+'Z',
            across(x0,0,x1,0,90,177,117),58,.92)
        }
        line('M0 -44V9',186,1.52)
      },sx)
    }
    for(let i=0;i<6;i++){
      const w=53-i*4
      for(let j=-w;j<w-4;j+=9){
        const y=24+i*3.25+1.5*Math.sin(j*.18+i*2)
        line('M'+j+' '+y+'l7 -1',60+24*Math.cos(i*.38+j),1)
      }
    }
  }
  function together({ellipse,path,line,round,across,place}){
    // Bamboo basket and three pleated dumplings.
    ellipse(0,17,52,19,77,46,1)
    path('M-52 -3L-50 23Q-3 49 50 23L52 -3Z',across(-50,0,50,0,78,126,169,137,79))
    for(const y of [0,5,21,25]){
      const d='M-50 '+y+'C-40 '+(y+17)+' 40 '+(y+17)+' 50 '+y
      line(d,63,2.6);line(d,145,1.5)
    }
    for(let i=-10;i<=10;i++){
      const x=i*4.63
      const y=18-Math.pow(x/49,2)*11
      line('M'+x+' '+y+'l'+(i%2?-.82:.82)+' 12.8',110-5.8*Math.abs(i),1.15)
      for(let n=0;n<3;n++)line('M'+(x-1.8)+' '+(y+n*4.1)+'l3.4 '+(i%2?3.7:-2.3),151-4.1*Math.abs(i),.76)
    }
    ellipse(0,-3,52,17,122,65,1.5)
    ellipse(0,-3,48,14,47,152,1.5)
    function bun(){
      path('M-21 0C-22 -13 -10 -13 -4 -21Q0 -24 5 -21C11 -13 22 -13 21 0C20 14 -20 14 -21 0',
        round(0,-4,22,211,192,100),82,1.2)
      for(let i=-4;i<=4;i++){
        const x=i*4.5
        line('M'+(i*.75)+' -20Q'+(x+4)+' -12 '+x+' 2',127-Math.abs(i)*8,.96)
      }
      ellipse(0,-21,5.4,2.6,89,184,1.3)
      ellipse(0,-21,2.3,1.15,59)
    }
    place(0,-16,-.08,bun,.89)
    place(-23,-3,-.1,bun,.96)
    place(19,1,.11,bun,1.06)
    line('M-51 -2C-39 19 39 19 51 -2',63,2)
    line('M-50 -1C-39 20 39 20 50 -1',167,1.42)
    for(const x of [9,15]){
      line('M'+x+' -18l37 -'+(15+x*.52),60,4)
      line('M'+x+' -18l37 -'+(15+x*.52),158,2.6)
    }
  }
  function photos({path,line,rect,across,place,ellipse,pearl,circle,round}){
    // Rangefinder. Real dials, knurling, viewfinder and an aperture iris.
    function dial(x,w,y){
      ellipse(x,y+4,w,2,75)
      rect(x-w,y,w*2,4,across(x-w,0,x+w,0,76,172,91))
      for(let i=-w+1;i<w;i+=1.7)line('M'+(x+i)+' '+y+'v3.8',90,.65)
      ellipse(x,y,w,1.8,129,61,.8)
    }
    dial(-31,11,-32);dial(-13,5,-30);dial(33,10,-33)
    path('M-46 -26H45Q51 -26 51 -20V26Q51 31 46 31H-46Q-51 31 -51 26V-20Q-51 -26 -46 -26',
      across(-51,0,51,0,64,120,124,119,63),43,2)
    path('M-49 -22Q-49 -26 -45 -26H44Q50 -26 50 -21V-9H-49Z',across(0,-26,0,-9,87,144,125),80,.7)
    rect(-49,-8,98,34,68,114,1)
    for(let y=-7;y<26;y+=2.6)for(let x=-47+((y|0)&1);x<50;x+=2.7)if((x-6)**2+(y-5)**2>550)circle(x,y,.72,94)
    line('M-46 27H46M-48 -9H49',165,1.36)
    for(const [x,w] of [[-41,10],[-28,16],[23,19]]){
      rect(x,-22,w,9,52,172,1)
      rect(x+2,-20,w-4,5,across(x,0,x+w,0,150,63,116))
    }
    for(const x of [46,-46])pearl(x,-17,1.42,219,103)
    const metal=across(-19,0,30,0,90,149,109,184,78)
    const X=6,Y=5
    for(const [r,h] of [[26,64],[24.8,metal],[23,183],[22,119],[20,193],[17.9,77],[17,139],[15,83]])circle(X,Y,r,h)
    for(let i=0;i<56;i++){
      place(X,Y,i*tau/56,()=>{
        line('M0 -23.6V-21.4',107,.64)
        if(i%4===0)line('M0 -19.8V-18.4',81,.93)
      })
    }
    circle(X,Y,15,round(X,Y,15,140,82,109))
    for(let i=0;i<8;i++)place(X,Y,i*tau/8,()=>{
      path('M0 -14A14 14 0 0 1 9.9 -9.9L1 -6L-4 -4.8Z',111,65,.88)
    })
    circle(X,Y,6.2,round(X,Y,7,118,53,76),143,.8)
    pearl(3.7,2.8,1.2,163,62)
    circle(-31,6,5.4,76,146,1.1)
    line('M-34 4L-28 8',146,1)
  }
  function notes({path,line,across,place,ellipse,twin}){
    // Open menu with ruled signatures and a feather quill.
    twin(()=>{
      path('M0 39Q19 27 54 33L45 -14Q24 -24 0 -8Z',across(4,0,53,0,149,108,68),51,2)
      for(let i=0;i<3;i++)line('M1 '+(36-i*2)+'Q24 '+(26-i*2)+' 52 '+(30-i*2),142-i*5,1)
      path('M1 33Q18 20 51 27L42 -17Q23 -26 1 -9Z',across(0,0,49,0,95,192,169,89),84,1.4)
      for(let i=0;i<7;i++){
        const k=i*4.3
        line('M8 '+(-5+k)+'Q23 '+(-18+k)+' '+(37+i)+' '+(-12+k),91,1.05)
      }
    })
    line('M0 -9V33',65,1.4)
    place(3,-13,.73,()=>{
      path('M0 42C-4 20 -35 5 -23 -20L-18 -12L-21 -26Q-17 -39 0 -52Q18 -32 20 -10L12 -4L20 -6Q18 6 10 13L3 15L10 15Q1 23 0 42',
        across(-20,0,21,0,128,205,163,223,143),72,1.6)
      for(let i=0;i<16;i++){
        const y=-40+4.1*i
        const v=Math.sin((i+2)/19*Math.PI)
        line('M0 '+y+'Q'+(-13*v)+' '+(y-5)+' '+(-20*v)+' '+(y-12),123,1.06)
        line('M0 '+y+'Q'+(10*v)+' '+(y-4)+' '+(18*v)+' '+(y-13),125,1.05)
      }
      line('M-6 53Q8 -7 0 -48',96,3.3)
      line('M-6 53Q8 -7 0 -48',219,1.95)
    })
  }
  function months({path,line,circle,pearl,place,leaf,round,twin,ellipse,across}){
    // Harvest moon. The relief of the ears of rice overlaps the disc.
    circle(3,-11,33,round(3,-11,34,142,121,65),115,1.8)
    for(const [x,y,r] of [[-11,-29,5],[-2,-33,3],[-18,-18,5],[8,0,5],[15,-4,4],[-9,-3,2],[24,-17,2]]){
      circle(x,y,r,round(x,y,r,77,91,114))
    }
    path('M13 -42A33 33 0 0 1 -16 16Q9 18 18 -6Q24 -24 13 -42',across(0,-41,0,17,153,190,108),100,.85)
    for(const [dx,y] of [[-46,-27],[24,17],[-22,23]]){
      place(dx,y,0,()=>{
        line('M0 1H27Q35 -1 28 -4Q24 -5 24 -2H17C20 -8 9 -9 10 -4H4',146,1.65)
        line('M11 5H35',83,1.4)
      })
    }
    twin(()=>{
      line('M-10 39Q30 34 41 -11',122,1.5)
      line('M10 33Q38 27 53 3Q40 31 19 32',65,1.2)
      for(let n=0;n<10;n++){
        const a=.28+n*.108,x=43*Math.cos(a),y=33*Math.sin(a)-13
        place(x,y,a,()=>{
          leaf(0,0,.55,12,5.1,174);leaf(0,0,-.53,11,4.8,152)
          line('M5 -9L7 -15M-5 -9L-7 -14',90,.7)
        })
      }
    })
  }
  const motifs={places,meals,party,dishes,returns,cities,together,photos,notes,months}
  function outer(g,tier,series){
    const {path,line,circle,ellipse,leaf,place,twin,arc}=g
    // Turned rims, beading and an incuse channel inside the rim.
    for(const [r,h] of [[98,39],[96.8,129],[95.5,164],[94,119],[93,37],[91.9,80],[91.2,19],[89.9,9]])circle(0,0,r,h)
    for(let i=0;i<132;i++){
      const a=i*tau/132
      place(Math.cos(a)*89,Math.sin(a)*89,a,()=>{
        if(tier===2||tier===5)ellipse(0,0,1.65,.74,109)
        else ellipse(0,0,1.08,1.08,91)
      })
    }
    circle(0,0,86.9,5,48,.55)
    if(tier>=4)circle(0,0,68.8,null,58,.74)
    if(tier===6)circle(0,0,67.2,null,84,.75)
    arc('ENJOY',0,77,14.3,3.6,false,127)
    const word=legend[series]
    arc(word,0,77,word.length>=11?9.1:11.2,word.length>8?1.15:2.2,true,112)
    twin(()=>{
      // Branches follow the coin edge, as on an engraved wreath.
      const start=2.46,end=.69
      const point=a=>[77*Math.sin(a),-77*Math.cos(a)]
      const d=new Path2D()
      for(let j=0;j<=30;j++)d.lineTo(...point(start+(end-start)*j/30))
      line(d,80,1.25)
      for(let j=0;j<10;j++){
        const a=start-.075-.154*j,[x,y]=point(a)
        leaf(x,y,a-Math.PI/2+.53,11.2,4.4,105)
        leaf(x,y,a-Math.PI/2-.48,10.7,4.5,95)
      }
      const [x,y]=point(end+.12)
      leaf(x,y,end-Math.PI/2,10.3,3.7,123)
      for(const a of [2.53,.60])circle(...point(a),1.2,102)
    })
  }
  function die(item,reverse,size){
    const cv=document.createElement('canvas')
    cv.width=cv.height=size
    const c=cv.getContext('2d',{willReadFrequently:true})
    c.translate(size/2,size/2)
    c.scale(size/200,size/200)
    const g=tools(c)
    outer(g,item.tier,item.series)
    const {type,line,place,circle,twin,leaf,rect,arc}=g
    c.save()
    c.beginPath();c.arc(0,0,67,0,tau);c.clip()
    if(!reverse){
      place(0,-10,0,()=>motifs[item.series](g))
      type(String(item.target),0,60.3,28.5,155,59,'Times New Roman,serif',650)
      const gap=[13,20,26,34][String(item.target).length-1]
      twin(()=>line('M'+gap+' 51h'+(40-gap),87,1.1))
    }else{
      type(roman[item.tier-1],0,-24,23,145)
      line('M-31 -17H31',65,.7)
      type(item.name,0,8,18,141,110)
      const date=item.earned?(item.date.replaceAll('-',' · ')||'ENJOY'):item.value+' / '+item.target
      type(date,0,28,11.2,106,99)
      line('M-28 36H28',65,.7)
      twin(()=>leaf(0,46,.95,12,4.5))
    }
    c.restore()
    return c.getImageData(0,0,size,size).data
  }
  return {die}
})()
