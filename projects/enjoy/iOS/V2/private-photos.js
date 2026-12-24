// Normal libraries still use their original synchronous format. When storage is
// full the user can move JPEGs to a private IndexedDB store on the same device.
// References are written only after that transaction has committed.
const privatePhotos=(()=>{
  const tag='__enjoyPrivateJPEG'
  const byPhoto=new Map(), pending=new Map()
  let db,used=new Set(),busy=false
  const jpeg=value=>typeof value==='string'&&value.length>1024&&value.startsWith('data:image/jpeg;base64,')
  const isPhoto=(parent,field)=>field==='photo'||field==='img'||Array.isArray(parent)
  function decode(raw){
    if(!raw.includes(tag))return JSON.parse(raw)
    return JSON.parse(raw,function(field,value){
      if(!value||typeof value!=='object'||!Object.hasOwn(value,tag))return value
      const id=value[tag]
      if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||!isPhoto(this,field))throw Error('Invalid photo reference')
      if(!pending.has(id))pending.set(id,[])
      const holder=this
      pending.get(id).push(src=>{holder[field]=src})
      // The state validator checks the string type synchronously. No screen
      // is shown and no library is saved before references have been resolved.
      return ''
    })
  }
  async function database(){
    if(db)return db
    return new Promise((resolve,reject)=>{
      const opening=indexedDB.open(key+'.meal-photos',1)
      opening.onupgradeneeded=()=>opening.result.createObjectStore('photos')
      opening.onerror=opening.onblocked=()=>reject(Error('Unavailable'))
      opening.onsuccess=()=>{
        db=opening.result
        db.onversionchange=()=>{db.close();db=null}
        resolve(db)
      }
    })
  }
  async function transaction(mode,perform){
    const library=await database()
    return new Promise((resolve,reject)=>{
      const tx=library.transaction('photos',mode)
      tx.onabort=()=>reject(tx.error)
      tx.oncomplete=resolve
      try{perform(tx.objectStore('photos'))}catch(e){tx.abort();reject(e)}
    })
  }
  async function restore(){
    if(!pending.size)return true
    try{
      const resolved=new Map()
      await transaction('readonly',store=>{
        for(const id of pending.keys()){
          const request=store.get(id)
          request.onsuccess=()=>{if(jpeg(request.result))resolved.set(id,request.result)}
        }
      })
      for(const [id,photo] of resolved){
        for(const fill of pending.get(id))fill(photo)
        used.add(id)
        byPhoto.set(photo,id)
      }
      return resolved.size===pending.size
    }catch{return false}
    finally{pending.clear()}
  }
  function encode(state){
    if(!byPhoto.size)return {raw:JSON.stringify(state),refs:new Set()}
    const refs=new Set()
    const raw=JSON.stringify(state,function(field,value){
      if(jpeg(value)&&isPhoto(this,field)){
        const id=byPhoto.get(value)
        if(id){refs.add(id);return {[tag]:id}}
      }
      return value
    })
    return {raw,refs}
  }
  function committed(refs){
    if(!byPhoto.size)return
    // Only retire IDs belonging to our previous durable snapshot. Never
    // sweep the whole store: a second tab could be writing its own photos.
    const removed=[]
    for(const [photo,id] of byPhoto)if(used.has(id)&&!refs.has(id)){
      byPhoto.delete(photo)
      removed.push(id)
    }
    used=refs
    if(removed.length)transaction('readwrite',store=>{for(const id of removed)store.delete(id)}).catch(()=>{})
  }
  function candidates(next){
    const photos=new Set()
    const collect=(value,container,field)=>{
      if(value&&typeof value==='object'){
        for(const key of Object.keys(value))collect(value[key],value,key)
      }else if(jpeg(value)&&isPhoto(container,field)&&!byPhoto.has(value))photos.add(value)
    }
    collect(next)
    return photos
  }
  async function move(button,next,retry){
    if(busy||storageBlocked||libraryConflict)return
    const batch=candidates(next)
    if(!batch.size||!confirm(t('将 '+batch.size+' 张照片单独保存在本机并重试？画质不变，不会上传。清除本机数据也会移除这些照片。',
      'Store '+batch.size+' photos separately on this device and retry? Quality stays the same. Clearing local data also removes these photos.')))return
    const page=current(),revision=libraryRevision
    const added=new Map()
    busy=true
    button.disabled=true
    button.textContent=t('正在整理…','Moving…')
    try{
      await transaction('readwrite',store=>{
        for(const photo of batch){
          const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
          store.add(photo,id)
          added.set(photo,id)
        }
      })
      if(revision!==localStorage.getItem(key)||page!==current()||!button.isConnected){
        if(libraryRevision!==localStorage.getItem(key))showLibraryConflict()
        return
      }
      for(const [photo,id] of added)byPhoto.set(photo,id)
      retry.click()
    }catch{
      if(button.isConnected)button.textContent=t('空间仍不足，原记录已保留','Not enough space. Originals kept.')
    }finally{
      busy=false
      button.disabled=false
      const unused=[]
      for(const [photo,id] of added)if(!used.has(id)){
        byPhoto.delete(photo)
        unused.push(id)
      }
      if(unused.length)await transaction('readwrite',store=>{for(const id of unused)store.delete(id)}).catch(()=>{})
    }
  }
  return {decode,restore,encode,committed,move,
    get pending(){return pending.size>0},
    get bytes(){let n=0;for(const photo of byPhoto.keys())n+=photo.length;return n},
    get busy(){return busy},
    available:next=>!rehearsal&&typeof indexedDB!=='undefined'&&candidates(next).size>0,
    async clear(){
      if(!db&&!byPhoto.size)return
      await transaction('readwrite',store=>store.clear())
      byPhoto.clear()
      used.clear()
    }}
})()
