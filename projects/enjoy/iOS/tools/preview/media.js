// Offline-only image resolver, installed inside the preview's WebViews.
// Native V2 files, menu IDs and credits are left untouched.
;(()=>{
  const resource=path=>parent.studio.art(path)
  const inner=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML')
  const image=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src')
  const attr=Element.prototype.setAttribute
  const insert=Element.prototype.insertAdjacentHTML
  function mapped(html) {
    if (typeof html!=='string' || !html.includes('<img')) return html
    return html.replace(/(<img\b[^>]*?\bsrc\s*=\s*["'])([./a-zA-Z0-9_-]+\.(?:jpg|png|svg|webp))(["'])/gi,
      (_,open,src,close)=>open+resource(src)+close)
  }
  Object.defineProperty(Element.prototype,'innerHTML',{...inner,set(value){inner.set.call(this,mapped(value))}})
  Object.defineProperty(HTMLImageElement.prototype,'src',{...image,set(value){image.set.call(this,resource(value))}})
  Element.prototype.insertAdjacentHTML=function(position,html){return insert.call(this,position,mapped(html))}
  Element.prototype.setAttribute=function(name,value){
    return attr.call(this,name,name==='src' && this.tagName==='IMG'?resource(value):value)
  }
  document.addEventListener('click',event=>{
    const a=event.target.closest('a[href]')
    if (!a) return
    if (!/^https?:/.test(a.href)) {
      if(!a.href.startsWith('blob:') && !a.href.startsWith('data:')) event.preventDefault()
      return
    }
    a.target='_blank'
    a.rel='noreferrer noopener'
  },true)
  window.enjoyLineAudio=line=>parent.studio.voiceBytes(line)
  window.enjoyRehearsal=true
  window.enjoyPreviewBar=true
  window.enjoyCurrency='SGD'
  addEventListener('error',e=>{if (e.message) parent.studio.error(e.message)})
})()
