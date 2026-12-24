// Render only the public invitation, independently of scroll position, device
// chrome and the clock's entrance animation. No host state or screenshot.
const invitation=(()=>{
  function hands(time){
    const [h,m]=time.split(':').map(Number)
    return [(h%12)*30+m/2,m*6]
  }
  function clock(ctx,x,y,time){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(.8,.8)
    ctx.strokeStyle=ctx.fillStyle='#d3b58e'
    ctx.lineCap='round'
    const circle=r=>{ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI)}
    const mark=(degrees,from,to,width)=>{
      ctx.save()
      ctx.rotate(degrees*Math.PI/180)
      ctx.lineWidth=width
      ctx.beginPath();ctx.moveTo(0,from);ctx.lineTo(0,to);ctx.stroke()
      ctx.restore()
    }
    ctx.lineWidth=.8
    circle(30);ctx.stroke()
    ctx.globalAlpha=.45
    circle(28);ctx.stroke()
    ctx.globalAlpha=1
    for(let i=0;i<60;i++) mark(i*6,-26,i%5?-24.8:-22.35,.8)
    const [hour,minute]=hands(time)
    mark(hour,3,-15,1.8);mark(minute,4,-21,1.1)
    circle(2);ctx.fill()
    ctx.restore()
  }
  function artwork(info,photo){
    const canvas=document.createElement('canvas')
    canvas.width=1080
    canvas.height=1920
    const ctx=canvas.getContext('2d',{alpha:false})
    ctx.scale(3,3)
    const serif=getComputedStyle(document.documentElement).getPropertyValue('--serif').trim()||'Baskerville,serif'
    const sans='system-ui,sans-serif'
    const zh=info.lang==='zh'
    function lines(text,font){
      if(!text)return []
      ctx.font=font
      // The catalogue's addresses and dress codes fit one or two lines.
      // Balance long English sentences instead of leaving one word alone.
      const width=value=>ctx.measureText(value).width
      if(width(text)<=316)return [text]
      let best=[text],widest=width(text)
      for(const space of text.matchAll(/\s/g)){
        const pair=[text.slice(0,space.index),text.slice(space.index+1)]
        const length=Math.max(...pair.map(width))
        if(length<widest){best=pair;widest=length}
      }
      return best
    }
    const addressFont='400 13px '+sans,dressFont='400 14px '+sans
    const address=lines(info.address,addressFont),dress=lines(info.dress,dressFont)
    const extra=(address.length-1)*20+(dress.length-1)*21
    const cover=316-Math.round(extra/2)+(info.time?0:37)
    ctx.fillStyle='#090909'
    ctx.fillRect(0,0,360,640)
    const scale=Math.max(360/photo.naturalWidth,cover/photo.naturalHeight)
    const w=360/scale,h=cover/scale
    ctx.drawImage(photo,(photo.naturalWidth-w)/2,(photo.naturalHeight-h)*.48,w,h,0,0,360,cover)
    const shade=ctx.createLinearGradient(0,0,0,cover)
    shade.addColorStop(0,'#0008')
    shade.addColorStop(.46,'#0000')
    shade.addColorStop(1,'#090909')
    ctx.fillStyle=shade
    ctx.fillRect(0,0,360,cover)
    ctx.textBaseline='middle'
    function line(text,y,font,color='#faf9f6',x=180,width=316){
      ctx.font=font
      ctx.fillStyle=color
      ctx.textAlign=x===180?'center':'left'
      ctx.fillText(text,x,y,width)
    }
    line('E N J O Y',32,'500 19px '+serif,'#fff',22)
    let y=cover-3
    line(zh?[...info.headline].join(' '):info.headline,y,zh?'500 15px '+sans:'italic 18px '+serif,'#e8d6bd')
    line(info.name,y+=46,'400 46px '+serif)
    if(info.time){
      const font='500 15px '+sans
      ctx.font=font
      const width=Math.min(246,ctx.measureText(info.date).width)
      const x=180-(width+64)/2
      y+=62
      clock(ctx,x+24,y,info.time)
      line(info.date,y-12,font,'#f5eee6',x+64,width)
      line(info.time,y+13,'500 25px '+serif,'#f5eee6',x+64)
    }
    line(info.area,y+=55,'500 15px '+sans,'#e2e1df')
    y+=5
    for(const row of address)line(row,y+=20,addressFont,'#c5c2c0')
    y+=13
    for(const row of dress)line(row,y+=21,dressFont,'#e2e1df')
    line(info.note,Math.round((y+646)/2),'400 12px '+sans,'#bdbdbf')
    // Keep the browser's tap active through navigator.share().
    return canvas.toDataURL('image/jpeg',.95)
  }
  function download(file){
    const link=document.createElement('a')
    link.download=file.name
    link.href=URL.createObjectURL(file)
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }
  function alternatives(info,file){
    const text=[info.headline+' · '+info.name,[info.date,info.time].filter(Boolean).join(' '),
      info.area,info.address,info.dress,info.note].filter(Boolean).join('\n')
    choose(t('分享请柬','Share invitation'),[
      [t('复制请柬文字','Copy invitation text'),async()=>{
        try{
          await navigator.clipboard.writeText(text)
          toast(t('请柬已复制','Invitation copied'))
        }catch{
          choose(t('请选择文字复制','Select the text to copy'),[])
          const field=document.createElement('textarea')
          field.readOnly=true
          field.rows=8
          field.lang=info.lang
          field.value=text
          picker.append(field)
          field.focus()
          field.select()
        }
      }],
      [t('保存图片','Save image'),()=>download(file)]
    ])
  }
  async function send(button,action,info){
    const bar=button.closest('.guest-actions')
    if(!bar?.isConnected||bar.ariaBusy==='true')return
    const active=()=>bar.isConnected&&current().id==='G01'&&bar.lang===info.lang
    const host=window.enjoyPreviewBar?null:window.webkit?.messageHandlers?.enjoyMedia
    const saving=action==='save'
    bar.ariaBusy='true'
    for(const b of bar.children)b.disabled=true
    clearNotice()
    try{
      let photo=button.closest('.guest-invite').querySelector('.guest-art img')
      // Local file images taint WKWebView canvases. Only the bundled cover is readable.
      if(host){
        photo=new Image()
        photo.src=await host.postMessage({action:'invitationCover'})
      }
      if(!photo.complete||!photo.naturalWidth)await photo.decode()
      if(!active())return
      const jpeg=artwork(info,photo)
      if(host){
        const result=await host.postMessage(saving?{action:'saveInvitation',photo:jpeg}:
          {action:'shareInvitation',photo:jpeg,title:info.name+' · '+info.headline})
        if(!active()||!saving)return
        if(result===true)toast(t('请柬已保存到相册','Invitation saved to Photos'))
        else if(result==='denied')toast(t('请允许 ENJOY 添加照片','Allow ENJOY to add photos'),
          ()=>host.postMessage({action:'appSettings'}).catch(()=>{}),t('设置','Settings'))
        else throw Error('Save failed')
        return
      }
      const bytes=Uint8Array.from(atob(jpeg.split(',')[1]),c=>c.charCodeAt(0))
      const file=new File([bytes],'ENJOY-'+info.name+'-'+info.lang+'.jpg',{type:'image/jpeg'})
      if(saving)return download(file)
      const data={files:[file]}
      try{
        if(navigator.share&&navigator.canShare?.(data))return await navigator.share(data)
      }catch(e){
        if(e.name==='AbortError'||!active())return
      }
      alternatives(info,file)
    }catch{
      if(active())toast(saving?t('保存失败，请重试','Could not save. Try again.'):
        t('无法分享，请试试保存图片','Could not share. Try saving the image.'))
    }finally{
      bar.ariaBusy='false'
      for(const b of bar.children)b.disabled=false
    }
  }
  return {hands,send}
})()
