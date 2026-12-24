// Local records are authoritative. Remote calls take one explicit input, never the conversation or profile.
const agentTools = (() => {
  // Match only named quiz dishes, never prices or meal feedback. A vote on
  // seasonal greens from an older profile must not become a vote on sushi.
  const sushi=sgGuide.rows('sg-sro-168732').find(row=>row.artKey==='salmon-nigiri')
  const lead=sushi ? sgGuide.atVenue('sg-sro-168732',sushi).id : 'bay-greens'
  const questions=['bay-laksa','song-ribs','din-dumpling','bay-satay','coconut-rendang']
  const tastes=new Map([...questions,lead,'bay-greens'].map(id=>[dishArt.identity(dish(id)),id]))
  const memory = {
    quizIDs(answers) {
      return [answers?.['bay-greens']?'bay-greens':lead,...questions]
    },
    thread(threads,key) {
      if (!threads.has(key)) threads.set(key,{entries:[],turn:0})
      return threads.get(key)
    },
    preference(d) {
      const votes=s.profile.tasting
      if (!votes) return 0
      const canonical=tastes.get(d.artKey)
      const vote=votes[d.id] ?? (canonical && votes[canonical])
      return vote==='like' ? 1 : vote==='dislike' ? -1 : 0
    },
    visits(place,guest) {
      if (guest) return []
      const branch=id=>store(id)?.publicId || store(id)?.privateParent || id
      return s.meals.filter(m=>!place || branch(m.store)===branch(place.id))
        .sort((a,b)=>(b.date+(b.time||'')).localeCompare(a.date+(a.time||'')))
    },
  }
  async function cloud(request) {
    if (!window.enjoyCloud || s.offline) throw Error('Cloud unavailable')
    return window.webkit.messageHandlers.enjoyMedia.postMessage({action:'enjoyCloud',request})
  }
  const vision = {
    async read(photo) {
      const rows=await cloud({action:'menu',photo})
      if (!Array.isArray(rows)) throw Error('Invalid menu')
      return rows.filter(row=>typeof row?.en==='string' && row.en.trim()).map((row,sourceLine)=>{
        const price=Number.isFinite(row.price) && row.price>=0 ? row.price : null
        const uncertain=row.uncertain===true || price==null
        const unit=typeof row.currency==='string' && scanMoney.printed(row.currency)
        return {en:row.en.trim(),name:String(row.name || row.en),category:String(row.category || t('菜品','Dishes')),
          ...(unit ? {unit,readPrice:uncertain ? null : price} : {}),
          price:uncertain ? null : price,uncertain,spec:String(row.spec || ''),sourceLine,img:'',cloud:true}
      })
    },
    image(d, approve) {
      return artLibrary.obtain(d, () => approve?.() &&
        cloud({action:'photo',dish:{name_original:d.en||d.name,name_translated:d.name,category:d.category||''}}))
    },
  }
  async function translate(text) {
    const {translation}=await cloud({action:'translate',text})
    if (typeof translation!=='string' || !translation.trim() || translation.length>1000) throw Error('No translation')
    return /[\u3400-\u9fff]/.test(text) ? [text,translation] : [translation,text]
  }
  const normalize=text=>String(text || '').normalize('NFKC').toLowerCase().replace(/[\s·,，’‘']/g,'')
  function resolve(text, guest) {
    let q=text
    const link=text.match(/https?:\/\/[^\s]+/i)?.[0]
    if (link) {
      try {
        const url=new URL(link)
        if (url.username || url.password || url.port) return {link}
        if (url.hostname==='uri.amap.com' && url.pathname==='/marker') {
          q=url.searchParams.get('name') || ''
        } else if (/^(?:(?:www|maps)\.)?google\.(?:com|com\.sg)$|^maps\.apple\.com$/i.test(url.hostname)) {
          q=url.searchParams.get('query') || url.searchParams.get('destination') ||
            url.searchParams.get('q') || url.searchParams.get('name') ||
            decodeURIComponent(url.pathname.split('/place/')[1]?.split('/')[0] || '').replaceAll('+',' ')
        } else return {link}
        if (!q) return {link}
      } catch { return {link} }
    }
    const query=normalize(q)
    // Historical sample venues support existing records but never displace a
    // public restaurant with the same name.
    const archive=guest ? [] : sgGuide.legacy.filter(v=>!sgGuide.venues.includes(v) &&
      locallyAvailable(v.id) && !sgGuide.venues.some(x=>x.brand===v.brand || x.name.split(' · ')[0]===v.name.split(' · ')[0]))
    const available=[...cityStores(),...archive,...(guest?[]:s.extraStores)].filter(v=>!s.offline || locallyAvailable(v.id))
    // A private menu can be opened from its venue. It is not a separate branch.
    const ids=new Set(available.map(v=>v.id))
    const options=available.filter(v=>!ids.has(v.publicId || v.privateParent))
    const includes=label=>!!normalize(label) && query.includes(normalize(label))
    const address=options.filter(v=>v.address && normalize(v.address)===query)
    if (address.length===1) return {query,options,brands:address,venue:address[0],link}
    const named=options.filter(v=>includes(v.name)||includes(v.en))
    const brands=options.filter(v=>[v.name,v.en].some(label=>label && includes(label.split(' · ')[0])))
    const specific=brands.filter(v=>includes(v.address) || [v.name,v.en,v.area].some(label=>
      label?.split(' · ').slice(label===v.area?0:1).some(includes)))
    const namedBranch=named.length===1 && [named[0].name,named[0].en].some(label=>label?.includes(' · ') && includes(label))
    const venue=namedBranch ? named[0] : specific.length===1 ? specific[0] : brands.length===1 ? brands[0] : null
    return {query,options,brands,venue,link,ambiguous:brands.length>1 && !venue}
  }
  function suggest(criteria,guest) {
    return journal.withSignals(()=>rankVenues(criteria,guest))
  }
  function rankVenues(criteria,guest) {
    const {allHits:hits,matches}=searchMatches(criteria,0)
    const ranked=hits.map(v=>{
      const {why,selected,rank,sceneScore}=venueAdvice(v,criteria,guest,matches.get(v.id))
      const reason=[selected && name(selected),why].filter(Boolean).join(' · ') || catName(v)
      return {v,reason,selected,rank:rank+sceneScore}
    })
    if (criteria.economy) ranked.sort((a,b)=>(a.v.avg??Infinity)-(b.v.avg??Infinity))
    else if (guest) ranked.sort((a,b)=>(a.v.distance??Infinity)-(b.v.distance??Infinity))
    else ranked.sort((a,b)=>b.rank-a.rank)
    return ranked
  }
  function mainOptions(task,text) {
    if (task.a?.items.length || /只喝|只要饮料|drinks only|soup only/i.test(text)) return []
    const mains=menuFor(task.venue.id).filter(d=>!d.soldOut && (d.signature || ['主菜','主食','海鲜'].includes(d.category)))
    return mains.some(d=>!d.kind && d.price!=null) ? [] : mains.filter(d=>d.kind)
  }
  return Object.freeze({memory,vision,translate,resolve,normalize,suggest,mainOptions,
    async voiceIntent(text) {
      let timeout
      try {
        return await Promise.race([
          window.webkit.messageHandlers.enjoyMedia.postMessage({action:'voiceIntent',text}),
          new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),10000)}),
        ])
      } finally { clearTimeout(timeout) }
    },
    interpret:text=>cloud({action:'agent',text}),journal:text=>cloud({action:'journal',text}),
    compose:(task,text,prior)=>chatMeal(task,text,prior),
    answer:(...args)=>diningAnswer(...args)})
})()
