// Native entry points can be delivered after the first frame or when the app is already open.
function openMealLink(action, value = '') {
  switch (action) {
    case 'scan': return go('X03')
    case 'find': return go('H04')
    case 'log': return go('S02')
    case 'saved': return root('S01',{shelf:'want'})
    case 'search': return root('S01',{view:'time',query:String(value).trim()})
    case 'suggest': return root('S01',{shelf:'want'})
    case 'reminder': return root('S01',{shelf:'plans'})
  }
}

const diningCloud = (() => {
  const lists = ['meals','extraStores','extraDishes','favStores','favDishes']
  const send = body => window.webkit.messageHandlers.enjoyMedia.postMessage(body)
  let busy = false
  const encode = state => {
    const result = {}
    for (const list of lists) for (const item of state[list]) {
      const id = list.startsWith('fav') ? item : item.id
      if (!id) throw Error('Missing ID')
      result[list + '/' + id] = item
    }
    if (Object.values(state.profile).some(Boolean)) result.profile = state.profile
    return result
  }
  function decode(data) {
    const result = {profile:{avoid:'',taste:''}}
    for (const list of lists) result[list] = []
    for (const [key,item] of Object.entries(data)) {
      if (key === 'profile' && item && typeof item === 'object' && !Array.isArray(item)) {
        result.profile = item
        continue
      }
      const list = key.split('/')[0]
      if (!lists.includes(list) || !item ||
          (list.startsWith('fav') ? typeof item !== 'string' || key !== list+'/'+item :
            typeof item.id !== 'string' || key !== list+'/'+item.id) ||
          (list === 'meals' && (!Array.isArray(item.items) || typeof item.date !== 'string')))
        throw Error('Invalid record')
      result[list].push(item)
    }
    return result
  }
  async function fingerprint(rows) {
    const entries = await Promise.all(Object.entries(rows).map(async ([key,item]) => {
      const bytes = new TextEncoder().encode(JSON.stringify(item))
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
      return [key,btoa(String.fromCharCode(...digest))]
    }))
    return Object.fromEntries(entries)
  }
  // A missing key is a deletion only if this device has seen that record before.
  async function merge(local, remote, base, choice) {
    const [here,there] = await Promise.all([fingerprint(local),fingerprint(remote)])
    const result = {}, conflicts = []
    for (const key of new Set([...Object.keys(local),...Object.keys(remote)])) {
      const clash = here[key] !== there[key] && here[key] !== base[key] && there[key] !== base[key]
      if (clash) conflicts.push(key)
      const pick = clash ? choice === 'remote' : here[key] === base[key]
      const item = pick ? remote[key] : local[key]
      if (item !== undefined) result[key] = item
    }
    return {result,conflicts}
  }
  async function sync(p,choice) {
    if (storageBlocked) return toast(t('请先恢复本机数据读取','Local records unavailable'))
    if (busy || current().p !== p) return
    busy = true
    p.syncState = 'working'
    render()
    const currentData = () => JSON.stringify(encode(s))
    try {
      const snapshot = currentData()
      const response = await send({action:'cloudRead'})
      if (response?.state !== 'ready') { p.syncState = 'unavailable'; return }
      const {account,contents} = response
      if (!account || (s.cloud?.account && s.cloud.account !== account)) {
        p.syncState = 'account'
        return
      }
      const remote = JSON.parse(contents)
      if (!remote || Array.isArray(remote) || typeof remote !== 'object') throw Error('Invalid library')
      decode(remote)
      const {result,conflicts} = await merge(JSON.parse(snapshot),remote,s.cloud?.base || {},choice)
      if (conflicts.length && (!choice || p.remote !== contents || p.local !== snapshot || p.account !== account)) {
        Object.assign(p,{syncState:'conflict',count:conflicts.length,remote:contents,local:snapshot,account,
          conflicts:conflicts.map(id=>id.split('/')[0])})
        return
      }
      const base = await fingerprint(result)
      if (current().p !== p || currentData() !== snapshot) { p.syncState = 'changed'; return }
      const payload = JSON.stringify(result)
      if (payload !== contents) {
        const written = await send({action:'cloudWrite',account,contents:payload})
        if (written.state !== 'saved') throw Error('Write failed')
      }
      if (currentData() !== snapshot || current().p !== p) { p.syncState = 'changed'; return }
      const next = {...s,...decode(result),cloud:{account,base,time:Date.now()}}
      if (!save(next,'render()')) throw Error('Local storage full')
      s = next
      delete p.remote
      delete p.local
      delete p.conflicts
      delete p.account
      p.syncState = 'done'
    } catch { p.syncState = 'error' }
    finally {
      busy = false
      if (current().p === p) render()
    }
  }
  return {sync,get busy(){return busy}}
})()

// A readable personal export, independent of CloudKit state.
// Only copy the requested fields. In particular never include GPS, account IDs or transient drafts.
function personalRecords(options) {
  const result = {format:'ENJOY-records',version:1,createdAt:new Date().toISOString()}
  const pick = (source,fields) => Object.fromEntries(fields.filter(k=>source[k]!=null && source[k]!=='')
    .map(k=>[k,source[k]]))
  const photo = value => options.photos && /^data:image\/jpeg;base64,/.test(value) ? {photo:value} : {}
  const identity = v => v ? pick(v,['name','en','currency']) : {}
  const review = v => options.privateNotes ? pick(v,['note','companions']) : {}
  if (options.meals) result.meals = s.meals.map(m=>({
    ...pick(m,['date','time','country','city','place','occasion','count','currency','paid','like','again']),
    ...(m.paid != null && m.paid !== '' ? {paidCurrency:m.paidCurrency || m.currency || store(m.store)?.currency || 'SGD'} : {}),
    venue:identity(store(m.store)), ...review(m), ...photo(m.photo),
    dishes:m.items.filter(i=>!i.skip).map(i=>({
      ...pick(i,['name','en','qty','price','like','again']), ...review(i), ...photo(i.photo),
    })),
  }))
  if (options.saved) {
    result.savedPlaces=s.favStores.map(store).filter(Boolean).map(identity)
    result.savedDishes=s.favDishes.map(dish).filter(Boolean).map(d=>({venue:identity(store(d.store)),...identity(d)}))
    result.lists=s.lists.filter(l=>!l.left && l.owner!==false).map(l=>({
      name:l.name,places:l.stores.map(store).filter(Boolean).map(identity),
      dishes:l.dishes.map(dish).filter(Boolean).map(d=>({venue:identity(store(d.store)),...identity(d)})),
    }))
  }
  if (options.menus) result.menus=s.extraStores.filter(v=>v.scan).map(v=>({
    ...identity(v),scannedAt:v.scannedAt,
    items:s.extraDishes.filter(d=>d.store===v.id).map(d=>
      pick(d,['name','en','category','spec','price','kcal','kcalRange','verified'])),
    ...(options.photos ? {pages:v.scan.shots.map(p=>photo(p.photo).photo || null)} : {}),
  }))
  if (options.profile) result.profile={
    ...pick(s.profile,['taste','style','goal','allergy','exclusions','diet','avoid','appetite','budget','budgetCurrency','occasion']),
    choices:Object.entries(s.profile.tasting || {}).map(([id,vote])=>({dish:identity(dish(id)),vote})),
  }
  return result
}
