// Pickers, inline search and assistant answers can replace their results
// without re-rendering the current page. Each list owns its own cursor.
const lazyList=(()=>{
  const streams=new WeakMap()
  function clear(host){streams.get(host)?.()}
  function fill(host,source,row,{step=12,initial=step,empty='',dialog=picker,progress}={}){
    clear(host)
    host.replaceChildren()
    host.scrollTop=0
    const cursor=source[Symbol.iterator]()
    let count=0,observer
    function append(size){
      const html=[]
      for(let i=0;i<size;i++){
        const next=cursor.next()
        if(next.done)break
        const item=row(next.value,count++)
        if(typeof item==='string')html.push(item)
        else host.append(item)
      }
      if(html.length)host.insertAdjacentHTML('beforeend',html.join(''))
      if(!count&&empty)host.innerHTML=empty
      progress?.(count)
    }
    function stop(){
      observer?.disconnect()
      dialog?.removeEventListener('close',closed)
      streams.delete(host)
    }
    function closed(){
      // A queued close can arrive after the same dialog has been reopened.
      if(!dialog.open||!dialog.contains(host))stop()
    }
    function watch(size){
      const before=count
      append(size)
      if(count-before<size||count===source.length)return stop()
      // Observe the actual last rows, not an extra control. The document
      // clips through the inner scrollport, even when rotation moves scrolling
      // from the result list to the surrounding sheet.
      observer??=new IntersectionObserver(entries=>{
        if(streams.get(host)!==stop)return
        if(!host.isConnected||dialog&&(!dialog.open||!dialog.contains(host)))return stop()
        if(!entries.some(e=>e.isIntersecting))return
        observer.disconnect()
        watch(step)
      },{root:document,rootMargin:'0px 0px 80px 0px'})
      observer.observe(host.lastElementChild)
      if(dialog&&size>=9&&host.lastElementChild.previousElementSibling)
        observer.observe(host.lastElementChild.previousElementSibling)
    }
    streams.set(host,stop)
    dialog?.addEventListener('close',closed)
    watch(initial)
  }
  return {fill,clear}
})()
