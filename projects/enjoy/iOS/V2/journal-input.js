// Only the sentence is sent to the device model. Resolve menu and profile IDs locally.
const journalInput = (() => {
  const norm = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[\s·]/g,'')
  const pad = n => String(n).padStart(2,'0')
  const shift = (date,n) => new Date(Date.parse(date) + n*86400000).toISOString().slice(0,10)
  // Calendar expressions are shared by search, planning and the advisor. A
  // malformed date must never become a clock-only edit to an earlier visit.
  function calendar(text, today, plan) {
    const input=String(text||'').normalize('NFKC')
    const token=input.match(/(?:20\d\d\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号]?|\b20\d\d[-/]\d{1,2}[-/]\d{1,2}\b|(?:本|这|下|上)?(?:周|星期)[一二三四五六日天末]|大后天|前天|昨天|昨晚|今天|今晚|今早|明天|明日|明早|明晚|后天|\b(?:day before yesterday|day after tomorrow|last night|today|tonight|yesterday|tomorrow|(?:this |next )?weekend)\b/i)
    if(!token)return {raw:'',day:'',uncertain:false}
    const raw=token[0].trim()
    const explicit=raw.match(/^(?:(20\d\d)\s*[-年/]\s*)?(\d{1,2})\s*[-月/]\s*(\d{1,2})/)
    if(explicit){
      const [,year,m,d]=explicit
      const tail='-'+pad(m)+'-'+pad(d)
      let full=Number(year||today.slice(0,4))
      // The next occurrence for plans, the most recent one for journal entries.
      if(!year && (plan?full+tail<today:full+tail>today))full+=plan?1:-1
      const day=full+tail
      const valid=Number.isFinite(Date.parse(day))&&shift(day,0)===day
      return {raw,day:valid?day:'',uncertain:!valid,yearInferred:!year}
    }
    if(/末|weekend/i.test(raw))return {raw,day:'',uncertain:true}
    const weekday=raw.match(/(上|下|本|这)?(?:周|星期)([一二三四五六日天])/)
    if (weekday) {
      const now = new Date(today).getUTCDay() || 7
      const target = '一二三四五六日'.indexOf(weekday[2].replace('天','日')) + 1
      let offset = target-now
      if (weekday[1]==='上') offset -= 7
      if (weekday[1]==='下') offset += 7
      if (!weekday[1] && plan && offset<0) offset += 7
      if (!weekday[1] && !plan && offset>0) offset -= 7
      return {raw,day:shift(today,offset),uncertain:false}
    }
    const days=[/前天|day before yesterday/i,/昨天|昨晚|yesterday|last night/i,
      /今天|今晚|今早|today|tonight/i,/明天|明日|明早|明晚|tomorrow/i,/后天|day after tomorrow/i,/大后天/]
    const index=days.findIndex(re=>re.source&&new RegExp('^(?:'+re.source+')$','i').test(raw))
    return {raw,day:index<0?'':shift(today,index-2),uncertain:index<0}
  }
  const dayOf=(text,today,plan)=>calendar(text,today,plan).day
  function clockOf(text, model, previousService) {
    const q = text.replace(/(十一|十二|[一二两三四五六七八九十])(?=点)/g, x=>
      x==='十一' ? '11' : x==='十二' ? '12' : String('零一二三四五六七八九十'.indexOf(x.replace('两','二'))))
    // “七点6人” gives a party size, not six minutes past seven.
    const match = q.replace(/点(?=\d+\s*(?:位|个?人|桌|pax|guests?))/gi,'点 ')
      .match(/(\d{1,2})(?:[:：](\d\d)|点(半|\d{1,2})?|\s*(?=[ap]m\b))/i)
    if (!match) return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(model) ? model : ''
    let hour = +match[1]
    const minutes = match[3] === '半' ? 30 : +(match[2] || match[3] || 0)
    // Explicit dayparts override the previous meal. Only early afternoon
    // hours need conversion at lunch (11:30 and 12:30 stay unchanged).
    const morning=/[今明]早|早上|早晨|上午|凌晨|清晨|早[餐饭]|morning|\bam\b|\dam\b/i.test(q)
    const lunch=/中午|正午|午[餐饭市]|lunch/i.test(q)
    const evening=/晚|下午|傍晚|dinner|evening|tonight|night|pm\b/i.test(q)
    const service=morning?'morning':lunch?'lunch':evening?'dinner':previousService
    if (hour > 0 && (service==='dinner' && hour < 12 || service==='lunch' && hour < 4)) hour += 12
    if (hour === 12 && /凌晨|am\b/i.test(q)) hour = 0
    return hour < 24 && minutes < 60 ? pad(hour)+':'+pad(minutes) : ''
  }
  // Treat a plan as Singapore wall time even when the phone changes time zones.
  function moveTime(date, minutes) {
    return new Date(Date.parse(date+'Z') + minutes*60000).toISOString().slice(0,16)
  }
  function relativeMinutes(text) {
    const q = text.replace(/半个?小时/g,'30分钟').replace(/一个?小时/g,'1小时')
      .replace(/half an hour/ig,'30 minutes')
    const match = q.match(/(?:提前|提早|推迟|延后|晚点?|后延|往后|往前)\s*(\d+)\s*(分钟|分|个?小时)/) ||
      q.match(/(\d+)\s*(minutes?|mins?|hours?|hrs?)\s*(earlier|later)/i)
    if (!match) return 0
    const sign = /提前|提早|往前|earlier/i.test(match[0]) ? -1 : 1
    return sign * Number(match[1]) * (/小时|hour|hr/i.test(match[2]) ? 60 : 1)
  }
  function proposal(text, facts, draft, plan, chosen) {
    const q = norm(text)
    const quoted = value => typeof value === 'string' && norm(value) && q.includes(norm(value))
    const present = item => [item.name,item.en].some(quoted)
    const changes = {}, rows = [], warnings = []
    const put = (key,value,label,display=value) => {
      if (!value || String(draft[key]) === String(value)) return
      changes[key] = value
      const before = plan && draft[key] && ['date','count'].includes(key) ? String(draft[key]).replace('T',' ') : ''
      rows.push({key,label,before,display})
    }
    const venues = stores().filter(v=>!s.offline || locallyAvailable(v.id))
    const hits = venues.filter(present)
    const match = hits.filter(v=>!hits.some(other=>other!==v && [v.name,v.en].some(n=>
      quoted(n) && [other.name,other.en].some(o=>quoted(o) && norm(o)!==norm(n) && norm(o).includes(norm(n))))))
    const resolved=agentTools.resolve(text,false)
    const confirmed=resolved.ambiguous && resolved.brands.find(v=>v.id===draft.store)
    const place = chosen || confirmed || resolved.venue || (match.length === 1 ? match[0] : null)
    if ((!confirmed && match.length > 1) || (place && (draft.store ? draft.store !== place.id : draft.place || draft.items?.length))) {
      return {warnings:[t('请先核对门店和分店，再整理这句话。','Check the restaurant and branch first.')],rows,changes}
    }
    if (place && !draft.store && !draft.place && !draft.items?.length) {
      put('store',place.id,t('门店','Venue'),name(place))
      if (!plan && !place.private) {
        if (!draft.city) changes.city = 'Singapore'
        if (!draft.country) changes.country = 'Singapore'
      }
    } else if (!plan && !draft.store && !draft.place && quoted(facts.venue)) {
      put('place',facts.venue,t('店名','Place'))
    }
    const today = plan ? localPlanDay() : new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
    const {day,uncertain}=calendar(text,today,plan)
    const time = clockOf(text,facts.time)
    if(uncertain)return {warnings:[t('请先确认具体日期。','Choose an exact date first.')],rows:[],changes:{}}
    if (!day && /周[一二三四五六日天末]|星期|下周|上周|下月|上月|\d+月\d+|weekend|next week|last week/i.test(text))
      warnings.push(t('没有确定日期，请手动核对。','Check the date manually.'))
    if (plan) {
      const minutes = relativeMinutes(text)
      const date = day || draft.date.slice(0,10), clock = time || draft.date.slice(11,16)
      if (minutes && draft.date && Math.abs(minutes)<=1440 && !day) {
        const moved = moveTime(draft.date,minutes)
        put('date',moved,t('用餐时间','Meal time'),moved.replace('T',' '))
      } else if (date && clock) put('date',date+'T'+clock,t('用餐时间','Meal time'),date+' '+clock)
      else if (day || time) warnings.push(t('请补全用餐日期和时间。','Complete the date and time.'))
      const request = parseRequest(text)
      const count = request.explicitCount ? request.count : quoted(facts.count) ? +facts.count : 0
      if (Number.isInteger(count) && count > 0 && count <= 100) {
        put('count',count,t('人数','Guests'))
        if(request.children!=null)put('children',request.children,t('其中儿童','Children'))
      }
    } else {
      if (day && day > today) return {warnings:[t('这顿还没吃，可以先建用餐计划。','This is a future meal. Create a plan instead.')],rows:[],changes:{}}
      put('date',day,t('日期','Date'))
      put('time',time,t('时间','Time'))
      const request=parseRequest(text)
      if(request.explicitCount && Number.isInteger(request.count) && request.count>0 && request.count<=100)
        put('count',request.count,t('用餐人数','Party size'))
      const payment = text.match(/(?:实付|付了|花了|共花|\bpaid\b|\bspent\b)\s*[:：]?\s*(.*)/i)
      if (!/预算|人均|每人|budget|each|per person/i.test(text) && (draft.paid == null || draft.paid === '')) {
        const unit = draft.paidCurrency || draft.currency || store(draft.store || changes.store)?.currency || s.currency || 'SGD'
        const fact = quoted(facts.paid) && /^\d+(\.\d{1,2})?$/.test(facts.paid) ? facts.paid : ''
        // A device model can return just the digits. Read the printed currency
        // alongside them, never infer a payment from an isolated count or time.
        const written = !payment && fact && scanMoney.budget(scanMoney.spoken(text))
        const result = payment ? scanMoney.amountAt(payment[1],unit) :
          written && written.value === +fact ? scanMoney.amountAt(written.raw,unit) : null
        if (result?.code) {
          const {value,code} = result
          const ref = enjoyRates.reference(value,code)
          put('paid',String(value),t('实付','Paid'),[value+' '+code,ref].filter(Boolean).join(' '))
          changes.paidCurrency = code
        } else if (payment || written) warnings.push(t('请手动核对实付币种和金额。','Check the payment currency and amount manually.'))
      }
    }
    const companions = [...new Set([...s.people.filter(o=>quoted(o.name)).map(o=>o.name),
      ...(facts.companions || []).filter(quoted)])]
    if (companions.length) {
      const key = plan ? 'people' : 'companions'
      const names = new Set((draft[key] || '').split(/[、,，]/).filter(Boolean))
      for (const person of companions)
        if (!plan || !s.people.some(o=>o.name===person && draft.party.includes(o.id))) names.add(person)
      put(key,[...names].join('、'),t('同行人','With'))
    }
    const venue = draft.store || changes.store
    const menu = venue ? menuFor(venue) : []
    const matches = menu.filter(present).filter(d=>!menu.some(other=>other!==d && present(other) &&
      [d.name,d.en].some(n=>quoted(n) && [other.name,other.en].some(o=>quoted(o) && norm(o).includes(norm(n))))))
    if (!/没吃|不吃|不要|忌口|过敏|avoid|allerg|didn.t|without/i.test(text)) {
      if (plan && !draft.wish && matches.length === 1) put('wish',matches[0].id,t('想吃','Wish'),name(matches[0]))
      if (!plan) {
        const additions = matches.filter(d=>!draft.items.some(i=>i.dish===d.id)).map(menuItem)
        const literal = text.match(/(?:吃了|点了|ate |had )([^，。,；;]+?)(?=实付|付了|花了|，|。|,|；|;|$)/i)?.[1]?.trim()
        const names = facts.dishes?.length ? facts.dishes :
          literal && !matches.length && literal.length <= 28 && !/在|花费|\d|新币/.test(literal) ? literal.split('、') : []
        for (const n of names.filter(quoted)) {
          if (![...draft.items,...additions].some(i=>[i.name,i.en].some(x=>norm(x).includes(norm(n)))))
            additions.push({name:n,en:n,qty:1})
        }
        if (additions.length) put('items',[...draft.items,...additions],t('新增菜品','Add dishes'),additions.map(name).join('、'))
      }
    }
    return {changes,rows,warnings}
  }
  function view(p,plan=false) {
    const editing = plan && !!p.plan
    const example=editing ? t('推迟半小时，改成三人','30 minutes later, 3 guests') :
      p.draft?.store || p.draft?.place ?
        (plan ? t('明晚7点，三个人','Tomorrow 7pm, 3 guests') : t('昨晚7点，实付 S$35','Last night at 7pm, paid S$35')) :
        (plan ? t('明晚7点，三人去珍宝海鲜河畔坊','Tomorrow 7pm, 3 people at JUMBO Seafood Riverside Point') :
          t('昨晚在鼎泰丰百利宫吃了小笼包','Last night at Din Tai Fung Paragon, paid S$24'))
    return `<form class="journal-input" onsubmit="event.preventDefault();journalInput.read(this)">
      <label for="journal-sentence">${icon('spark')}${editing?t('一句话改计划','Adjust this plan'):plan?t('一句话安排','Describe your plans'):t('一句话记一顿','Describe your meal')}</label>
      <div><input id="journal-sentence" maxlength="500" autocomplete="off" enterkeyhint="go"
        placeholder="${esc(example)}"
        value="${esc(p.sentence || '')}" oninput="current().p.sentence=this.value">
        <button type="submit">${t('整理','Review')}</button></div>
      ${window.enjoyCloud ? '<button type="button" class="cloud-action" onclick="journalInput.read(this.form,true)">'+t('用千问整理','Review with Qwen')+'</button>' : ''}</form>`
  }
  async function read(form,cloud=false,extracted) {
    const page = current(), {p} = page
    const input = form.querySelector('input')
    const raw = input.value.trim()
    if (!raw) return input.focus()
    // A marked pinyin composition can split English tokens before focus leaves the field.
    const text = raw.normalize('NFKC').replace(/(\d)\s*([ap])\s*m(?=\s|p|$)/gi,'$1$2m ')
      .replace(/p\s*a\s*i\s*d(?=\s*[$\d])/gi,'paid ')
    input.blur()
    input.value = p.sentence = raw
    const snapshot = JSON.stringify(p.draft)
    if (cloud && !confirm(t('将这句话发给阿里云百炼整理，可能产生费用。继续吗？','Send this sentence to Alibaba Cloud? Usage charges may apply.'))) return
    const button = form.querySelector(cloud ? '.cloud-action' : 'button')
    if (button.disabled) return
    const label = button.textContent
    form.querySelectorAll("button").forEach(b=>b.disabled=true)
    button.textContent = t('整理中','Reading…')
    let facts = {}
    try {
      const bridge = window.webkit?.messageHandlers?.enjoyMedia
      if (extracted) facts=extracted
      else if (cloud) facts = await agentTools.journal(text)
      else if (bridge) facts = await Promise.race([bridge.postMessage({action:'journalFacts',text}),
        new Promise(resolve=>setTimeout(()=>resolve({}),8000))]) || {}
    } catch {
      if (cloud) {
        if (current()===page) toast(t('千问暂不可用，可点「整理」在本机处理。','Qwen unavailable. Use Review on device.'))
        return
      }
    } finally {
      form.querySelectorAll('button').forEach(b=>b.disabled=false)
      button.textContent=label
    }
    const fresh = () => current()===page && form.isConnected && input.value.trim()===raw &&
      JSON.stringify(p.draft)===snapshot
    if (!fresh() || picker.open || assistant.open) return
    const resolved=agentTools.resolve(text,false)
    if (resolved.ambiguous && !resolved.brands.some(v=>v.id===p.draft.store)) {
      return venuePicker.open({venues:resolved.brands,accept:id=>{if(fresh()) review(store(id))}})
    }
    review()
    function review(chosen) {
      const {changes,rows,warnings} = proposal(text,facts,p.draft,page.id==='L03',chosen)
      if (changes.date && page.id==='L03') {
        const conflict = planConflict({...p.draft,date:changes.date})
        if (conflict) warnings.push(conflict)
      }
      if (!rows.length) return toast(warnings[0] || t('没找到可填的新内容，请补充店名或时间。','No new details found. Add a venue or time.'))
      const venue=store(changes.store || p.draft.store)
      const art=venuePhoto(venue,dish(changes.wish || p.draft.wish))
      const place=venue && !changes.store ? '<div class="change-origin">'+
        (art?.src?pic(art.src):icon('food'))+'<b>'+esc(name(venue))+'</b></div>':''
      const body='<div class="task-body">'+place+'<div class="journal-preview">'+
        rows.map(({key,label,before,display})=>{
          if(key==='date' && before && before.slice(0,10)===display.slice(0,10)){
            label+=' · '+before.slice(0,10)
            before=before.slice(11)
            display=display.slice(11)
          }
          return '<label data-bind="'+esc(key)+'">'+
          '<span class="grow"><small>'+esc(label)+'</small><span class="change-to">'+
          (before?'<span>'+esc(before)+'</span>'+icon('next'):'')+'<b>'+esc(display)+'</b></span></span>'+
          (rows.length>1?'<input type="checkbox" aria-label="'+esc(label)+'" checked>':'')+'</label>'
        }).join('')+'</div>'+
        warnings.map(w=>'<p class="caution">'+esc(w)+'</p>').join('')+'</div>'+
        '<footer><button type="button" class="primary">'+t('填入草稿','Apply to draft')+'</button></footer>'
      journey.sheet(t('核对这次填写','Review changes'),body,'change-sheet',panel=>{
        const submit=panel.querySelector('footer button')
        const choices=new Map(Array.from(panel.querySelectorAll('[data-bind]'),node=>[node.dataset.bind,node.querySelector('input')]))
        const includes=k=>!choices.get(k) || choices.get(k).checked && !choices.get(k).disabled
        panel.onchange=()=>{
          // A menu row and its branch must travel together. Currency and
          // geography below follow the parent field, never their own switch.
          for(const k of ['wish','items']){
            const control=choices.get(k)
            if(control)control.disabled=!!changes.store && !includes('store')
          }
          submit.disabled=!rows.some(({key})=>includes(key))
        }
        submit.onclick=()=>{
          if(!picker.open||!panel.isConnected||submit.disabled)return
          picker.close()
          if(!fresh())return
          const parent={city:'store',country:'store',paidCurrency:'paid'}
          const patch=Object.fromEntries(Object.entries(changes).filter(([key])=>includes(parent[key]||key)))
          const before={...p.draft}, flags={partyEdited:p.partyEdited,extraOpen:p.extraOpen}
          const value=p.sentence || input.value
          Object.assign(p.draft,patch)
          if (patch.companions || patch.time) p.extraOpen=true
          if (patch.people || patch.count) p.partyEdited=true
          input.value=p.sentence=''
          const applied=JSON.stringify(p.draft)
          render(0)
          toast(t('已填入草稿','Draft updated'),()=>{
            if(current()!==page||JSON.stringify(p.draft)!==applied||p.sentence)return
            p.draft=before
            Object.assign(p,flags,{sentence:value})
            render(0)
          })
        }
      },t('关闭','Close'))
    }
  }
  return {view,read,moveTime,calendar,dayOf,clockOf,relativeMinutes}
})()
