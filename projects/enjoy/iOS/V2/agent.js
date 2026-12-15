// The model supplies a hint, never a route, function name, price, or write operation.
function createMealAgent({submit,scan,manualPlan,toggleTables}) {
  const {normalize}=agentTools
  function intent(q,hint) {
    if (/^(?:请)?(?:帮我)?(?:翻译|问店员|translate\b)/i.test(q)) return 'X05'
    const command=commands.find(([,pattern])=>pattern.test(q))?.[0]
    if (command) return command
    if (/口味测试|测测口味|饮食档案|口味档案|taste quiz|my preferences/i.test(q)) return 'profile'
    if (/上次|吃过几|历史|回顾|last visit|history/i.test(q)) return 'history'
    if (/看菜单|看看菜单|show menu/i.test(q)) return 'D01'
    if (/配一桌|来一桌|搭一桌|怎么点|what to order/i.test(q)) return 'T02'
    if (/吃什么|找餐厅|找家|去哪吃|推荐.*店|约会|聚餐|附近|where to eat|nearby/i.test(q)) return 'find'
    const ids=new Map([['find','find'],['menu','D01'],['order','T02'],['history','history'],
      ['scan','scan'],['translate','X05'],['record','S02'],['plan','L03'],['profile','profile']])
    return ids.get(hint?.intent)
  }
  function criteriaFor(q,hint) {
    const r=parseRequest(q.replace(/我俩|我们俩/g,'2人'))
    // “人均最低” ranks venues. It does not turn a total into a per-person budget.
    if (/总预算|总共|一共|total budget/i.test(q) || /人均(?:最低|最便宜)/.test(q) && !/人均\s*\d|每人/.test(q)) r.per=false
    const scene=['date','group','solo'].includes(hint?.scene) ? hint.scene : ''
    const evidence={date:/约会|情侣|浪漫|romantic|date night/i,solo:/独自|一个人|自己吃|solo|alone/i,group:/聚会|团建|聚餐|聚一聚|gathering|party/i}
    if (!r.scene && evidence[scene]?.test(q)) r.scene=scene
    if (!r.explicitCount && Number.isInteger(hint?.guests) && hint.guests>0 && hint.guests<=100) {
      r.count=hint.guests
      r.explicitCount=true
    }
    if (!r.amount && Number.isFinite(hint?.budget) && hint.budget>0 && q.includes(String(hint.budget))) {
      r.amount=hint.budget
      r.per=hint.perPerson===true
    }
    if (!r.restriction && /过敏|忌口|不能吃|不吃|不能碰|不要放|不加|忌食|素食|清真|allegy|allerg|avoid|intoleran|vegan|halal/i.test(q)) r.restriction=q
    if (hint?.restricted===true && !r.restriction) r.restriction=q
    r.quiet ||= hint?.quiet===true
    r.economy ||= hint?.economy===true
    if (hint?.intent==='find' && typeof hint.keyword==='string' && (!hint.keyword || q.toLowerCase().includes(hint.keyword.toLowerCase())))
      r.words=hint.keyword.trim()
    return r
  }
  function findPlaces(r,q,guest,offset=0) {
    const ranked=agentTools.suggest(r,guest)
    const hits=ranked.map(x=>x.v)
    const page=offset<hits.length ? offset : 0
    const summary=[r.when,r.scene && sceneNames()[r.scene],...requestDetails({...r,restriction:''}),
      r.economy && t('优先人均较低','Lower average first')].filter(Boolean).join(' · ')
    const caveats=[
      page>0 && t('已看 '+Math.min(page+3,hits.length)+' / '+hits.length+' 家','Shown '+Math.min(page+3,hits.length)+' of '+hits.length),
      r.when && t('指定时段营业情况待确认','Check hours for your time'),
      r.quiet && t('安静程度需向店家确认','Ask about noise levels'),
      (r.restriction || r.mild || (!guest && hasLimits(null))) && t('需与店员确认食材及交叉接触','Check ingredients and cross-contact with staff'),
      distanceNote(),
    ].filter(Boolean)
    const reply=enjoyRates.budgetValue(r)==null ? enjoyRates.budgetWarning(r) :
      hits.length ? (summary || t('找到 '+hits.length+' 家餐厅','Found '+hits.length+' places')) :
      t('没有匹配的门店，试试换个地点或放宽条件。','No matches. Try a different area or filters.')
    const search={criteria:r,hits,place:hits[page],ranked:ranked.slice(page,page+3),offset:page,q}
    const more=page+3<hits.length ? t('换一批','More picks') : page ? t('回到首批','First picks') : ''
    return {reply,note:caveats.join(' · '),search,match:hits.length?search:null,
      actions:more ? [[more,()=>submit(more)]] : [],
      links:[[hits.length?t('查看全部结果','View all results'):t('调整搜索','Edit search'),'H04',{q,criteria:r}]]}
  }
  function history(q,venue,a,guest) {
    const scope=venue || store(a?.store)
    const records=agentTools.memory.visits(scope,guest)
    const m=records[0]
    if (!m) return {reply:t('还没有匹配的用餐记录。','No matching meals yet.')}
    const total=/几次|多少次|how many/i.test(q)
    return {reply:[name(store(m.store))||m.place,total && t(records.length+' 次','Visits '+records.length),m.date,m.items.map(name).join('、')].filter(Boolean).join(' · '),
      links:[[t('看记录','View meal'),'S03',{meal:m.id}]]}
  }
  const commands = [
    ['scan', /拍菜单|扫菜单|识别菜单|菜单照片|scan (the |a )?menu/i],
    ['C01', /多人点|一起点|轮流点|一起选菜|大家点|group (order|dining)|order together/i],
    ['S02', /记录用餐|记一顿|记这顿|记录这顿|记下这顿|补记|记一餐|记一下|记录一下|记下这餐|log (a |this )?meal|record (a |this )?meal/i],
    ['L03', /安排用餐|安排一顿|约个饭|约饭|新建用餐计划|schedule (a )?(meal|dinner|lunch)/i],
    ['L01', /我的餐桌|所有餐桌|全部餐桌|my tables|all tables/i],
    ['T01', /继续点菜|看看这桌菜|打开这一桌|resume (my )?order/i],
    ['X05', /翻译|问店员|和店员|translate|talk to staff/i],
    ['T02', /帮我点|帮我配菜|plan a meal/i],
    ['D01', /点菜|点单|开始选菜|start (an? )?order/i],
  ]
  // Normalize spoken numbers only in the meal conversation, never in venue names.
  function planContext(base, request) {
    const count = request.explicitCount ? request.count : base.count
    const kids = Math.min(count,request.children ?? base.children ?? 0)
    const currency = base.currency || store(base.store)?.currency
    const budget = request.amount ? request.amount * (request.per ? count : 1)
      : base.per ? base.budget * count / base.count : base.budget
    return [kids ? t((count-kids)+' 大 '+kids+' 小',(count-kids)+' adult(s), '+kids+' child(ren)') : partyText(count),
      budget && request.amountCurrency !== '?' && t('预算 ','Budget ') + money(budget,request.amountCurrency || currency,true),
      base.items.length && t('已选 ' + base.items.length + ' 道菜',base.items.length + ' selected')].filter(Boolean).join(' · ')
  }

  function mergeRequest(prior, next) {
    if (!prior) return next
    const merged = {...prior,
      ...(next.explicitCount && {count:next.count, explicitCount:true, children:next.children ?? prior.children}),
      ...(next.amount && {amount:next.amount, amountCurrency:next.amountCurrency, per:next.per, inferred:next.inferred}),
      km:next.km || prior.km,open:prior.open || next.open,local:prior.local || next.local,
      scene:next.scene || prior.scene,when:next.when || prior.when,
      quiet:prior.quiet || next.quiet,economy:prior.economy || next.economy,
      mild:prior.mild || next.mild,
      restriction:[...new Set([prior.restriction,next.restriction].filter(Boolean))].join(' · '),
    }
    if (next.scene==='solo') Object.assign(merged,{count:1,explicitCount:true,children:0})
    else if (next.scene && !next.explicitCount && prior.count===1 && prior.explicitCount)
      Object.assign(merged,{count:defaultGuests,explicitCount:false,children:0})
    else if (!next.scene && next.explicitCount && (next.count===1 || prior.scene==='solo'))
      merged.scene=next.count===1 ? 'solo' : ''
    return merged
  }

  function requestDetails(r, currency = 'SGD') {
    return [
      r.explicitCount && partyText(r.count),
      r.amount && r.amountCurrency !== '?' && (r.per ? t('人均 ','Each ') : t('总预算 ','Budget ')) +
        money(r.amount,r.amountCurrency || currency,true),
      r.mild && t('不辣','Not spicy'), r.restriction,
    ].filter(Boolean)
  }

  function journalDraft(id, sentence, params = {}, facts) {
    go(id,{...params,sentence})
    const form = document.querySelector('.journal-input')
    if (form && sentence) journalInput.read(form,false,facts)
  }
  function taskTurn(task, options, unknown) {
    const {id, venue, a, request:r} = task
    const record = id === 'S02'
    const actions = []
    if (!venue && !a) {
      if (!options.length) return {
        reply:t('这里还没有收录门店。','No venues listed here yet.'),
        actions:record ? [[t('手动填写','Enter manually'), () => journalDraft('S02',task.sentence,{},task.facts)]] :
          [[t('选择菜单照片','Choose menu photos'), () => scan()]],
      }
      const details = requestDetails(r)
      if (!record && !unknown && details.length)
        return {reply:details.join(' · ') + t('。在哪家店吃？',' · Which restaurant?'), places:options}
      if (record) actions.push([t('手动填写','Enter manually'), () => journalDraft('S02',task.sentence,{},task.facts)])
      return {
        reply: unknown ? t('没找到这家店，再试试店名或分店。','Try a different venue or branch name.') :
          record ? t('这顿在哪家吃的？','Where did you eat?') :
          id === 'C01' ? t('大家在哪家店吃？可以一起告诉我人数。','Where are you eating, and how many are coming?') :
          t('想在哪家点菜？可以直接说店名、人数和预算。','Which restaurant? You can include party size and budget.'),
        places:options, actions,
      }
    }
    const details = [a && id !== 'T02' ? tableLabel(a) : name(venue)]
    if (a && id === 'T02' && !r.explicitCount) details.push(partyText(a.count))
    if (!record && (!a || id === 'T02')) details.push(...requestDetails(r, venue?.currency))
    if (!a && details.length === 1 && venue?.area) {
      const area=venue.area.split(' · ')[s.lang === 'en' ? 1 : 0]
      if (area && !name(venue).includes(area)) details.push(area)
    }
    const note = record ? t('核对吃过的菜再保存。','Check what you ate before saving.') :
      !a && !r.explicitCount ? t('几个人吃？可以再说说预算和口味。','How many guests? Include a budget or taste preference if you like.') : ''
    const labels = {
      S02:t('核对记录','Review meal'), C01:t('邀请一起点菜','Invite to table'),
      T01:t('查看这一桌','View table'), T02:t('核对配菜要求','Review preferences'),
      D01:t('查看菜单','View menu'),
    }
    actions.push([labels[id], () => {
      if (record) return a?.items.length ? go(id,{table:a.id}) :
        journalDraft(id,task.sentence,{store:venue?.id},task.facts)
      if (a) return go(id, id === 'T02' ? {table:a.id, request:r} : {table:a.id})
      startAtVenue(venue, id, r)
    }])
    actions.push([t('换家店','Change venue'), () => submit(t('换家店','Change venue'))])
    return {reply:details.join(' · '), note, actions}
  }

  function resolveTask(id, prior, selected, place, request, change) {
    const existing = prior ? prior.a : selected
    const reuse = existing && !change && (!place || place.id === existing.store) &&
      id !== 'D01' && (id !== 'C01' || canManageTable(existing))
    const a = reuse ? existing : null
    return {
      id:id === 'T01' && !a ? 'D01' : id, request, a,
      venue:change ? null : place || prior?.venue || store(a?.store),
    }
  }

  // A paused search retains its final skill and constraints until a venue is selected.
  function candidates(r,q,guest,offset,plan) {
    const entry=findPlaces(r,q,guest,offset)
    if (!plan) return entry
    entry.search.plan=plan
    if (entry.match) {
      const prompt=plan.goal==='T02' ? t('选一家继续配菜','Choose a restaurant for your meal') :
        plan.goal==='L03' ? t('选一家核对计划','Choose a restaurant for the plan') : t('选一家看菜单','Choose a menu')
      entry.reply=[entry.reply,prompt].join(' · ')
      entry.select=v=>submit(name(v),v,{resolved:plan.goal})
    }
    return entry
  }

  function executePlan(plan,{state,guest,next:request,picked}) {
    if (guest && plan.goal!=='D01') return {reply:t('请先切换到个人餐桌。','Switch to a personal table first.')}
    let venue=picked, reason=''
    if (plan.source==='lastVisit') {
      if (guest) return {reply:t('共享餐桌不能查询个人记录。','Personal history is unavailable at shared tables.')}
      const visit=agentTools.memory.visits(null,false)[0]
      venue=store(visit?.store)
      if (!venue || (s.offline && !locallyAvailable(venue.id)))
        return {reply:t('上次用餐没有可用的门店菜单，请告诉我店名。','No menu available for your last visit. Enter the restaurant name.')}
      reason=t('上次用餐','Last visit')+' · '+visit.date
    } else if (!venue) {
      const entry=candidates(request,plan.sentence,guest,0,plan)
      venue=mealPlanner.select(entry.search,plan.pick)
      if (!venue) {
        state.task=null
        state.search=entry.search
        return entry
      }
      const only=entry.search.hits.length===1
      reason=[only ? t('仅一家符合条件','Only match') : plan.pick==='lowestAverage' ?
        t('候选中参考人均最低','Lowest listed average')+' · '+averagePrice(venue) :
        t('候选中距离最近','Nearest match')+' · '+venue.distance+' km',
        entry.note].filter(Boolean).join(' · ')
    }
    state.search=null
    state.task=null
    // Do not reuse the previously active table when starting from search/history.
    const entry=skills.get(plan.goal)({state,id:plan.goal,q:plan.sentence,hint:plan.hint,
      venue,next:request,options:[],brands:[],query:'',picked:venue})
    if (plan.goal==='L03') entry.reply=name(venue)+' · '+entry.reply
    entry.note=[reason,entry.note].filter(Boolean).join(' · ')
    return entry
  }

  function run(state,selected,q,picked,hint) {
    const prior = state.task
    const last=state.search
    const guest=!!(selected?.guestView || selected?.shared)
    let command=picked ? hint?.resolved : intent(q,hint)
    // A quoted request to staff should never be executed as a meal command.
    if (command==='X05') return translate({q,hint,a:prior ? prior.a : selected})
    if (/不要(?:帮我)?(?:配菜|点菜|配一桌)|先别点|不点菜|don't order/i.test(q) ||
        (last?.plan && /^(取消|算了|取消计划|cancel)$/i.test(q))) {
      if (!state.planning) state.task=null
      state.search=null
      return {reply:t('已停止本次建议，餐桌没有改动。','Suggestion stopped. Your table is unchanged.')}
    }
    const awaitDish=state.awaitDish
    state.awaitDish=false
    if (state.planning && prior?.venue?.scan && ((awaitDish && dishes().some(d=>d.store===prior.venue.id && [d.name,d.en].includes(q))) || /什么味|什么菜|是什么|介绍|口感|配料|食材|含不含|有没有|有.*吗|辣吗|辣不辣|多少钱|價格|价格|what is|tell me about|taste|ingredients|how much|is it spicy/i.test(q))
        && !/帮我点|换一道|不要辣|人均|预算|配一|budget|swap|order/i.test(q)) {
      const named=dishes().filter(d=>d.store===prior.venue.id && [d.name,d.en].some(n=>n && q.toLowerCase().includes(n.toLowerCase())))
      const d=named.length===1 ? named[0] : !named.length && state.focusDish && dish(state.focusDish.id)
      if (!d) {
        state.awaitDish=true
        return {reply:t('想了解哪道菜？可以说出菜单上的菜名。','Which dish? Say its name from the menu.')}
      }
      state.focusDish=d
      const style=scanFlow.style(d)
      const info=s.lang==='en' ? d.ingredientsEn : d.ingredients
      const cost=d.price==null ? t('价格待确认','Price unconfirmed') : [displayPrice(d),
        !guest && enjoyRates.reference(d.price,d.currency || prior.venue.currency,{a:prior.a,unit:priceUnit(d)})].filter(Boolean).join(' ')
      if (/多少钱|價格|价格|how much/i.test(q)) return {reply:name(d)+' · '+cost}
      const ingredients=info && t('常见配料参考 · ','Typical ingredients · ')+info
      const heat=/辣吗|辣不辣|is it spicy/i.test(q)
      const detail=heat && style ? style.flavour+t('。','. ')+style.story :
        /配料|食材|含不含|有没有|有.*吗|ingredients/i.test(q) && ingredients || style?.story || ingredients
      return {reply:name(d)+' · '+(detail || t('菜单没有提供做法。','The menu does not describe the recipe.')),
        note:t('实际配料和过敏风险请向店员确认。','Confirm ingredients and allergens with staff.')}
    }
    if (state.planning) command='T02'
    const previous=state.entries.at(-1)
    const ordinal=q.match(/第([一二三四五六七八九]|[0-9]+)家/)?.[1]
    const list=previous?.branches || previous?.places || (last?.ranked.length ? last.ranked.map(x=>x.v) : null)
    if (!picked && ordinal && !list && !state.planning) return {reply:t('请告诉我店名，或先找几家餐厅。','Please enter a restaurant name or search first.')}
    if (!picked && ordinal && list) {
      const index=Number(ordinal) || '零一二三四五六七八九'.indexOf(ordinal)
      const choice=list[index-1]
      if (!choice) {
        const reply=t('没有这个序号，请从下方选择。','Choose one of the places below.')
        if (previous?.branches || previous?.places) return {...previous,q,reply}
        return {...candidates(last.criteria,last.q,guest,last.offset,last.plan),reply}
      }
      if (previous?.branches) {
        const extra=q.replace(/第.+?家/,'').trim()
        return run(state,selected,previous.branchQuery+(extra?'，'+extra:''),choice,
          {...previous.selection,resolved:command || previous.selection.resolved})
      }
      picked=choice
      command ||= last?.plan?.goal || prior?.id || 'D01'
    }
    if (!picked && last && /^(?:换一批|再来一批|下一批|回到首批|more picks|first picks)$/i.test(q)) {
      const offset=/回到首批|first picks/i.test(q) ? 0 : last.offset+3
      const entry=candidates(last.criteria,last.q,guest,offset,last.plan)
      if (last.hits.length<=3 && offset>0)
        entry.reply=t('符合条件的餐厅都在这里了，可以调整搜索条件。','No more matches. Try adjusting your filters.')
      state.search=entry.search
      return entry
    }
    const {query,options=[],brands=[],venue:matched,link,ambiguous}=agentTools.resolve(q,guest)
    let venue=picked || matched
    const next=criteriaFor(q,hint)
    if (link && !venue && !ambiguous) return {reply:t('无法确认链接对应的门店，请输入店名或分店地址。','Enter a place or branch name to match this link.')}
    const visited=ambiguous && command==='history' ? brands.filter(v=>agentTools.memory.visits(v,guest).length) : []
    if (visited.length===1) venue=visited[0]
    if (!state.planning && !picked && ambiguous && visited.length!==1 && !['X05','L01','profile'].includes(command)) {
      const selection={...hint,resolved:command || prior?.id || 'D01'}
      return {reply:t('你指的是哪家分店？','Which branch?'),branches:brands,selection,branchQuery:q,
        select:place=>submit(q,place,selection)}
    }
    if (!command && !picked && !prior && venue && !/食材|怎么做|ingredient|历史|上次|history|last/i.test(q) &&
        (link || normalize(name(venue))===query || brands.length===1 && !next.explicitCount && !next.amount)) command='D01'
    if (!state.planning && command==='find' && venue) command='D01'
    const invalidParty=/(?:^|[^0-9])(?:0+|零|[-−]\d+|\d+\.\d+)\s*(?:个?人(?!均)|位|people|pax|guests?)/i.test(q)
    if (invalidParty || (next.explicitCount && (next.count < 1 || next.count > 100))) return {reply:t('请核对用餐人数。','Check party size.')}
    if (state.planning && ((venue && venue.id !== prior.venue.id) || /换家店|换一家|change venue/i.test(q))) {
      return {reply:t('当前正在为' + name(prior.venue) + '点菜。换店请先返回菜单。','Return to the menu to switch restaurants.')}
    }
    if (!state.planning && !link) {
      const pending=last?.plan
      if (pending && venue && (picked || !command || command===pending.goal || command==='D01')) {
        const goal=command==='D01' && /看.*菜单|show menu/i.test(q) ? 'D01' : pending.goal
        const sentence=picked && q===name(venue) ? pending.sentence : pending.sentence+'，'+q
        return executePlan({...pending,goal,sentence},{state,guest,picked:venue,next:mergeRequest(last.criteria,next)})
      }
      if (!venue && !ordinal) {
        const plan=mealPlanner.plan(q,hint,command)
        if (plan) {
          const request=plan.source==='search' ? mealPlanner.criteria(q,hint,next) : next
          return executePlan({...plan,sentence:q,hint},{state,guest,next:request})
        }
        if (pending && (!command || command==='find') &&
          (next.amount || next.explicitCount || next.scene || next.km || next.open || next.restriction || next.mild || /改吃|换成/.test(q))) {
          const request={...mergeRequest(last.criteria,next),words:next.words || last.criteria.words}
          return executePlan({...pending,sentence:pending.sentence+'，'+q},{state,guest,next:request})
        }
      }
    }
    if (!command && last && !venue && /改吃|改成|换成|改为|便宜点|只看|再看/.test(q)) command='find'
    const change = /换家店|换一家|change venue/i.test(q)
    const follow = prior && !command && !/上次|历史|吃过|history|last|食材|附近|nearby|推荐|找餐厅/i.test(q)
    const id = command || (follow && prior.id) || (picked && 'D01')
    const a = venue && selected?.store !== venue.id ? null : selected
    if (!['history','scan'].includes(id)) state.task = null
    const skill=skills.get(id) || answer
    const entry=skill({state,selected,q,hint,venue,prior,last,guest,next,id,a,follow,change,options,brands,query,picked})
    if (!['history','scan'].includes(id)) state.search=entry?.search
    if (!entry?.reply) return {reply:t('请补充店名或用餐要求。','Tell me a venue or meal preference.')}
    return entry
  }

  const skills=new Map([
    ['profile',({guest})=>guest ? {reply:t('请先退出共享餐桌。','Leave the shared table first.')} :
      {reply:t('只保存你确认过的偏好。','Only confirmed preferences are saved.'),links:[[t('口味测试','Taste quiz'),'M03',{quiz:true}]]}],
    ['history',({q,venue,prior,a,guest})=>history(q,venue || prior?.venue,a,guest)],
    ['find',search],
    ['scan',({prior,venue,last})=>{
      return {reply:t('选择菜单照片，可以一次选多页。','Choose one or more menu photos.'),
        actions:[[t('选择照片','Choose photos'),()=>scan(venue || prior?.venue || (last?.hits.length===1 ? last.place : null))]]}
    }],
    ['L03',({q,hint,venue})=>({reply:t('先核对时间、门店和人数，保存后才加入计划。','Check the venue, time and party size before saving.'),
      actions:[[t('核对计划','Review plan'),()=>journalDraft('L03',q,{store:venue?.id},hint?.facts)]]})],
    ['L01',()=>({reply:t('查看已保存和进行中的餐桌。','Browse saved and active tables.'),
      links:[[t('我的餐桌','My tables'),'L01']]})],
    ...['D01','T01','T02','C01','S02'].map(id=>[id,mealTask]),
  ])

  function translate({q,hint,a}) {
    const raw=q.replace(/^(请)?(帮我)?(翻译|问店员|translate)[：:，, ]*/i,'')
    const value=hint?.translation
    const phrase=value && (/[一-鿿]/.test(raw) ? [raw,value] : [value,raw])
    return {reply:value || t('核对原文后，再给店员看。','Check the text before showing staff.'),
      note:value && t('机器翻译，请与原文核对。','Machine translation. Verify the original.'),
      links:[[t('查看翻译','Review translation'),'X05',{table:a?.id,raw,phrase,machine:!!phrase}]]}
  }

  function mealTask({state,selected,q,hint,venue,prior,last,next,id,follow,change,options,brands,query,picked}) {
    let entry
    const carry = follow || (prior && id !== 'S02' && prior.id !== 'S02' && id !== 'T01')
    const fromSearch = !prior && !venue && ['D01','C01','T02'].includes(id) ? last : null
    const request = mergeRequest(carry ? prior.request : ['D01','T02','C01'].includes(id) ? last?.criteria : null, next)
    if (!next.restriction && !next.mild && /过敏|忌口|不能吃|不吃|不要辣|不要放|不加|忌食|allerg|avoid|intoleran|no spice/i.test(q))
      request.restriction = [request.restriction,q].filter(Boolean).join(' · ')
    const adjust = !!request.restriction || id === 'T02' && /便宜|省一点|换一道|换一套|swap|try again|再加|多一|少一|加一|减一|过敏|忌口|不吃|不能吃|cheap|less expensive|more|another|one less|remove|allerg|avoid/i.test(q)
    const partial = !adjust && !venue && follow && !change && !next.explicitCount && !next.amount && !next.mild
    const matches = partial ? options.filter(v => [v.name,v.en,v.area].some(x => x && normalize(x).includes(query))) : []
    const place = venue || (fromSearch?.hits.length === 1 ? fromSearch.place : null) || (matches.length === 1 ? matches[0] : undefined)
    const reset = change || (partial && !place)
    const task = state.task = resolveTask(id, carry && prior, fromSearch ? null : selected, place, request, reset)
    if (id === 'S02') {
      const continued=prior?.id === 'S02' && (picked || follow)
      task.sentence=continued ? prior.sentence : q
      task.facts=continued ? prior.facts : hint?.facts
    }
    const choices = matches.length ? matches : brands.length ? brands : (fromSearch?.hits.length ? fromSearch.hits : options)
    entry = state.planning ? {actions:[], reply:planContext(state.base,request)}
      : taskTurn(task, choices, partial && !matches.length)
    if (task.venue && !['S02','C01'].includes(id)) {
      if (id === 'T02') {
        if (!dishes().some(d=>d.store===task.venue.id && !d.soldOut)) {
          entry.note=t('这家店暂无可用菜品。拍菜单后再核对菜名和价格。','No available dishes. Scan the menu to check names and prices.')
          entry.actions.unshift([t('拍菜单','Scan menu'),()=>scan(task.venue)])
          return entry
        }
        if (enjoyRates.budgetValue(request,task.a?.currency || task.venue.currency,task.a)==null) {
          entry.note=enjoyRates.budgetWarning(request)
          if (state.planning) entry.actions.push([t('调整预算','Edit budget'),manualPlan])
          return entry
        }
        const options=agentTools.mainOptions(task,q)
        if (options.length && !request.restriction && !request.mild && !hasLimits(task.a)) {
          const single=options.length===1
          entry.note=single ? name(options[0])+t('需要先选规格，暂未计入费用。',' requires options before pricing.') :
            t('主菜需选择规格或询价，确认后再搭配。','Choose main dish options or check prices first.')
          entry.actions.unshift([single?t('选择主菜规格','Choose main options'):t('查看主菜','View mains'),()=>{
            const params={store:task.venue.id,criteria:request,forTable:task.a?.id}
            go('D01',params)
            if (single && (task.a && canManageTable(task.a) || !activeTables().some(a=>a.store===task.venue.id)))
              mn.quick(options[0].id)
          }])
          if (state.planning) entry.actions.push([t('核对要求','Review preferences'),manualPlan])
          return entry
        }
        const meal = !request.restriction && agentTools.compose(task, q, prior?.meal)
        if (meal) {
          if (state.planning) entry.reply = prior.meal
            ? t('调整后共 ' + meal.preview.length + ' 道菜','Updated selection · ' + meal.preview.length + ' dishes')
            : t('这桌可以这样点','Here’s a suggestion')
          task.meal = entry.meal = meal
          const before = prior?.meal?.summary
          const diff = before && !before.uncertain && !meal.summary.uncertain && prior.venue?.id === task.venue.id ?
            Math.round((before.total-meal.summary.total)*100)/100 : 0
          entry.note = meal.unchanged ? t('暂时没有合适的替换，保留上一套搭配。','No suitable replacement. Your previous choices are unchanged.') :
            diff > 0 ? t('比上一套省 ','Save ') + money(diff,task.venue.currency) :
            before && /便宜|cheap/i.test(q) && diff === 0 ? t('按这些条件暂时找不到更便宜的搭配。','No cheaper match for these preferences.') : ''
          if (meal.excess>0) {
            if (state.planning) entry.reply=t('已保留原来的菜','Kept your selections')
            entry.note=t('已超预算 ','Over budget by ')+money(meal.excess,task.venue.currency)+t('，可调整预算或手动减菜。','. Adjust the budget or remove dishes.')
          } else if (meal.short && !/少一|减一|remove|one less/i.test(q))
            entry.note=t('可选菜品或预算有限，份量可能不足。','Limited options or budget. Check serving sizes.')
          entry.actions.unshift([t('预览搭配','Preview meal'),meal.show])
          if (state.planning && meal.excess>0) entry.actions.unshift([t('调整预算','Edit budget'),manualPlan])
        } else if (request.restriction || request.mild || hasLimits(task.a)) {
          entry.note = t('有饮食限制，请先核对要求，再向店员确认。','Check your restrictions with staff before ordering.')
        } else {
          entry.note = task.a && hasDiningDraft(task.a)
            ? t('有未保存的配置，请先核对，避免覆盖之前的选择。','Check your unsaved preferences first.')
            : t('暂时无法自动搭配，请核对人数、预算和已有设置。','Review the party size, budget and current settings.')
        }
        if (state.planning && !meal) entry.actions.push([t('核对要求','Review preferences'), manualPlan])
      } else {
        entry.actions.splice(1,0,[t('帮我点菜','Plan a meal'), () => submit(t('帮我点菜','Plan a meal'))])
      }
    }
    if (task.a && ['T01','C01'].includes(task.id) && (request.explicitCount || request.amount || request.mild || request.restriction)) {
      entry.reply += t('。保留原桌设置，修改前请先核对。',' · Your existing table is unchanged.')
      if (canManageTable(task.a)) entry.actions.splice(1, 0, [t('核对配菜要求','Review preferences'),
        () => go('T02', {table:task.a.id, request})])
    }
    return entry
  }

  function search({last,next,q,guest}) {
    const refine=last && (!next.words || /改吃|换吃|改成|改为|换成|只看|再看/.test(q))
    const criteria=refine ? {...mergeRequest(last.criteria,next),words:next.words || last.criteria.words} : next
    return findPlaces(criteria,q,guest)
  }

  function answer({last,venue,next:criteria,q,guest,a}) {
    let entry
    if (!venue && !/上次|历史|吃过|last|history|搭配|换|加一道|少一道|便宜|suggest|swap|cheaper|another|食材|原料|ingredients/i.test(q)) {
      return search({last,next:criteria,q,guest})
    }
    entry = agentTools.answer(q, a, venue, guest, criteria)
    if (entry.match) {
      const notes = []
      if (criteria.amount && !criteria.explicitCount) notes.push(partyText(requestGuests(criteria)))
      if (criteria.inferred) notes.push(t('按总预算估算','Assuming a total budget'))
      if (criteria.mild || criteria.restriction) notes.push(t('口味和忌口需向店员核实','Check dietary requests with staff'))
      if (criteria.km || s.filter.km || s.filter.sort === 'distance') notes.push(distanceNote())
      entry.note = notes.filter(Boolean).join(' · ')
    }
    if (entry.chooseTable && activeTables().length)
      entry.actions = [[t('选一桌','Choose table'), toggleTables]]
    return entry
  }
  return {run,planContext}
}
