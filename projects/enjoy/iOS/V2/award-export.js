// Only a tap on the card preview can start a share or a save. No source
// journal, photo, caption or link travels alongside the exported JPEG.
const {awardExport,journalMapExport}=(()=>{
  let busy=false
  function download(file){
    const link=document.createElement('a')
    link.download=file.name
    link.href=URL.createObjectURL(file)
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }
  function alternatives(file,text,caption){
    choose(caption,[
      [t('保存图片','Save image'),()=>download(file)],
      [t('复制文案','Copy text'),async()=>{
        const screen=current()
        try{
          await navigator.clipboard.writeText(text)
          if(screen===current())toast(t('文案已复制','Text copied'))
        }catch{
          if(screen!==current())return
          choose(t('请选择文字复制','Select the text to copy'),[])
          const field=document.createElement('textarea')
          field.readOnly=true
          field.rows=4
          field.value=text
          picker.append(field)
          field.focus()
          field.select()
        }
      }]
    ])
  }
  async function send(channel,kind,{jpeg,title,text,filename}){
    if(busy || (kind!=='save' && kind!=='share'))return
    const screen=current()
    const saving=kind==='save'
    const host=window.enjoyPreviewBar?null:window.webkit?.messageHandlers?.enjoyMedia
    busy=true
    clearNotice()
    try{
      const prefix='data:image/jpeg;base64,'
      if(!jpeg?.startsWith(prefix)||jpeg.length>=6000000)throw Error('Invalid JPEG')
      if(host){
        const result=await host.postMessage(saving?{action:channel.save,photo:jpeg}:
          {action:channel.share,photo:jpeg,title})
        if(screen!==current()||!saving)return
        if(result===true)toast(t(...channel.saved))
        else if(result==='denied')toast(t('请允许 ENJOY 添加照片','Allow ENJOY to add photos'),
          ()=>host.postMessage({action:'appSettings'}).catch(()=>{}),t('设置','Settings'))
        else throw Error('Save failed')
        return
      }
      // Keep the user's gesture active through navigator.share().
      const data=jpeg.slice(prefix.length)
      const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0))
      const file=new File([bytes],filename||'ENJOY.jpg',{type:'image/jpeg'})
      if(saving)return download(file)
      const payload={files:[file]}
      try{
        if(navigator.share&&navigator.canShare?.(payload))return await navigator.share(payload)
      }catch(error){
        if(error.name==='AbortError'||screen!==current())return
      }
      alternatives(file,text||title,t(...channel.caption))
    }catch{
      if(screen===current())toast(saving?t('保存失败，请重试','Could not save. Try again.'):
        t('无法分享，请试试保存图片','Could not share. Try saving the image.'))
    }finally{
      busy=false
    }
  }
  const exporter=channel=>({send:(kind,card)=>send(channel,kind,card)})
  return {
    awardExport:exporter({
      share:'shareAward',save:'saveAward',caption:['分享成就','Share achievement'],
      saved:['成就卡已保存到相册','Achievement saved to Photos']
    }),
    journalMapExport:exporter({
      share:'shareFootprint',save:'saveFootprint',caption:['分享食旅星图','Share food map'],
      saved:['食旅星图已保存到相册','Food map saved to Photos']
    })
  }
})()
