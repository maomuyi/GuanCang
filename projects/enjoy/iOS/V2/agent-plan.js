// A plan only describes a read and a preview. No model-supplied IDs, URLs or callbacks.
const mealPlanner=(()=>{
  const goals=new Map([['compose','T02'],['menu','D01'],['schedule','L03']])
  const cheapest=/最便宜|最低|最省钱|最划算|cheapest|lowest (?:average|price)/i
  const nearest=/最近的|离我最近|距离最近|路程最短|nearest|closest/i
  const previous=/上次|上一顿|上回|之前吃|last (?:visit|meal|time)/i
  const discovery=/找(?:一家|家|个|店|餐厅)|推荐.*(?:店|餐厅)|附近|挑一家|选一家|find (?:a|me)|nearby/i

  function plan(q,hint,command) {
    if (['S02','X05','scan','profile','C01','L01','T01'].includes(command)) return
    const steps=hint?.steps
    const valid=Array.isArray(steps) && steps.every(x=>typeof x==='string') && goals.has(steps.at(-1)) &&
      ((steps.length===2 && steps[0]==='lastVisit') ||
       (steps.length===3 && steps[0]==='search' && ['choose','lowestAverage','nearest'].includes(steps[1])))
    const localGoal=/配一桌|搭一桌|搭一套菜|配菜|帮我点|安排一桌|怎么点|what to order/i.test(q) ? 'T02' :
      /看.*菜单|show.*menu/i.test(q) ? 'D01' : command==='L03' ? command : null
    const goal=localGoal || (valid && goals.get(steps.at(-1)))
    if (!goal) return
    if (previous.test(q) && !discovery.test(q)) return {source:'lastVisit',goal}
    if (valid && steps[0]==='lastVisit') return
    if (!discovery.test(q) && !valid && !cheapest.test(q) && !nearest.test(q)) return
    // An inferred ranking preference alone never authorizes choosing a branch.
    const byPrice=cheapest.test(q) && !/不要最便宜|别选最便宜|not the cheapest/i.test(q)
    const byDistance=nearest.test(q)
    const explicit=byPrice===byDistance ? 'choose' : byPrice ? 'lowestAverage' : 'nearest'
    const pick=valid && steps[1]!==explicit ? 'choose' : explicit
    return {source:'search',goal,pick}
  }

  function criteria(q,hint,r) {
    const words=r.words
      .replace(/(?:吃)?(?:早|午|中|晚)(?:饭|餐)|(?:用餐|吃饭)?\s*地方|选好店|替我们|替我|帮我们/g,' ')
      .replace(/(?:然后|顺便|接着|再)?(?:帮我|给我)?(?:配一桌|搭一桌|搭一套菜|配菜|点菜|怎么点|看看菜单|看菜单|安排用餐|约饭).*$/,'')
      .replace(/(?:人均|价格|距离)?(?:最便宜|最低|最省钱|最划算|离我最近|最近|路程最短)的?|(?:帮我|给我|请|先|挑一家|选一家|一家|然后|顺便|接着|再|并|为我)|[，,。]/g,' ')
      .replace(/明晚|今晚|明早|明天|(^|\s)家(?=\s|$)/g,' ')
      .replace(/\b(?:cheapest|nearest|closest|and|show|menu|what to order|suggest dishes)\b/gi,' ').trim()
    const keyword=typeof hint?.keyword==='string' && q.includes(hint.keyword) ? hint.keyword.trim() : ''
    return {...r,words:keyword || (hint?.steps?.[0]==='search' && hint.keyword==='' ? '' : words)}
  }

  function select(search,pick) {
    const {hits}=search
    if (hits.length===1) return hits[0]
    const field=pick==='lowestAverage' ? 'avg' : pick==='nearest' ? 'distance' : null
    if (!field || !hits.length || hits.some(v=>!Number.isFinite(v[field]) || v[field]<0 || (field==='avg' && !v.avg))) return
    const best=Math.min(...hits.map(v=>v[field]))
    const winners=hits.filter(v=>v[field]===best)
    return winners.length===1 ? winners[0] : null
  }
  return Object.freeze({plan,criteria,select})
})()
