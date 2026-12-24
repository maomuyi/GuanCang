// Generated illustrations are stored once, separately from menus, personal
// photos and iCloud records. Reading a menu must never trigger a model call.
const artLibrary = (() => {
  const memory = new Map(), inFlight = new Map(), available = new Set()
  const valid = src => typeof src==='string' && src.length<=8_000_000 &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(src)
  const photo = src => ({src,kind:'ai'})
  const db = new Promise(resolve => {
    try {
      const open = indexedDB.open(key+'.illustrations',1)
      open.onupgradeneeded = () => open.result.createObjectStore('photos')
      open.onerror = open.onblocked = () => resolve(null)
      open.onsuccess = () => resolve(open.result)
    } catch { resolve(null) }
  })
  async function storage(method, ...args) {
    const library = await db
    if (!library) return
    return new Promise((resolve, reject) => {
      const tx = library.transaction('photos',method.startsWith('get') ? 'readonly' : 'readwrite')
      const request = tx.objectStore('photos')[method](...args)
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error)
    })
  }
  let redraw = 0, cleared = false, version = 0
  const refresh = () => {
    if (!redraw) redraw = requestAnimationFrame(() => {
      redraw = 0
      if (!cleared && !document.activeElement?.matches('input,textarea,[contenteditable]') &&
          ['D01','D02','D03','T01','T03','H04','H06','H07','L01','S01','S03'].includes(current().id)) render()
    })
  }
  const ready = storage('getAllKeys').then(async ids => {
    for (const id of ids || []) available.add(id)
    // Migrate older per-row AI illustrations without dropping the original
    // if this device cannot persist them in the library.
    for (const d of s.extraDishes) {
      if (d.imageKind!=='ai' || !valid(d.img) || cleared) continue
      const id=dishArt.identity(d)
      if (!id || available.has(id) || dishArt.files.has(id) || memory.has(id)) continue
      memory.set(id,photo(d.img))
      if (await storage('put',d.img,id).catch(()=>null)) available.add(id)
    }
    if (available.size) refresh()
  }).catch(()=>{})
  function once(id, work) {
    if (!inFlight.has(id)) inFlight.set(id,Promise.resolve().then(work).finally(()=>inFlight.delete(id)))
    return inFlight.get(id)
  }
  function lookup(d) {
    if (!d?.store && !d?.illustration) return
    const id = d.illustration || d.artKey || dishArt.identity(d)
    const bundled=dishArt.catalogueImage(id)
    if (bundled && !d.illustration) return bundled
    if (memory.has(id)) return memory.get(id)
    if (available.has(id)) {
      if (!inFlight.has(id)) read(id).then(refresh).catch(()=>{})
    } else return bundled
  }
  function read(id) {
    const start=version
    return once(id,async () => {
      const src = await storage('get',id)
      if (valid(src) && !cleared && version===start) memory.set(id,photo(src))
      else available.delete(id)
      return memory.get(id)
    })
  }
  async function obtain(d, generate) {
    const start=version
    if (d.img && (!d.imageKind || ['ai','reference'].includes(d.imageKind)))
      return {src:d.img,kind:d.imageKind || 'reference'}
    const bundled = dishArt.lookup(d)
    if (bundled) return bundled
    const id = dishArt.identity(d)
    if (!id) throw Error('Empty dish name')
    await ready
    if (memory.has(id)) return memory.get(id)
    if (available.has(id)) {
      const existing = await read(id)
      if (existing) return existing
    }
    return once(id,async () => {
      if (cleared || start!==version) return
      const result = await generate()
      if (!result || cleared || start!==version) return
      if (!valid(result.src)) throw Error('Invalid dish illustration')
      const decoded = new Image()
      decoded.src = result.src
      await decoded.decode()
      if (cleared || start!==version) return
      const entry = photo(result.src)
      memory.set(id,entry)
      try {
        if (await storage('put',result.src,id)) available.add(id)
        else entry.temporary = true
      } catch { entry.temporary = true }
      return entry
    })
  }
  async function clear() {
    version++
    cleared = true
    await ready
    try {
      await storage('clear')
      available.clear()
      memory.clear()
    } finally { cleared = false }
  }
  return {lookup,obtain,clear}
})()
