// The host is the single writer. The QR contains an invitation, never the owner's or a member's token.
window.tableParty = (() => {
  let room, opening = false, problem = ''
  const hex = /^[0-9a-f]{32}$/
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('')
  const bridge = async (action, args = {}) => window.webkit.messageHandlers.enjoyMedia.postMessage({action, ...args})
  const relay = (r, op, data) => bridge('roomRelay',{payload:{op,key:r.key,...(r.owner ? {owner:r.owner} : {}),...data}})
  const active = a => !!(a && room?.table === a.id)
  const available = a => a && !a.left && !a.guestView && a.owner !== false && a.status !== 'ended'
  const shop = a => store(a.store)?.private ? t('私人一桌','Private table') : name(store(a.store)) || t('本次菜单','Current menu')
  const host = () => t('发起人','Host')
  const error = (message, code='invalid') => ({error:message,code})
  const closed = () => error(t('邀请已失效','Invitation expired'),'closed')
  const invalid = () => error(t('请重新选择','Please check your selection'))
  const log = (a,nick,what) => {
    a.log = [new Date().toTimeString().slice(0,5)+'  '+nick+' · '+what,...(a.log || [])]
  }
  const members = r => [...r.guests.values()]
  function allowed(a,d){
    if(!d || d.store!==a.store || d.soldOut)return false
    const period=seating.kind(d)?.period||d.period
    return !period||!plannedPeriod(a)||period===plannedPeriod(a)
  }
  function menuEntry(d) {
    const i = menuItem(d)
    const img = /^(?:\.\.\/(?:sg-[a-z-]+|[0-7])|images\/[a-z0-9-]{1,64})\.jpg$/.test(i.img)
      ? '/images/' + i.img.split('/').pop() : ''
    return {id:d.id, name:d.name, en:d.en || '', price:d.price ?? null, kind:d.kind || '', img,
      photoLabel:img ? itemPhotoLabel(i) : '', category:d.category || '', spec:d.spec || '',
      ...(seating.kind(d)?{perGuest:true,hostOnly:!!seating.kind(d).whole}:{})}
  }
  const headline = a => ({shop:shop(a), currency:a.currency || store(a.store)?.currency || 'SGD', count:a.count})
  function snapshot(r,a,guest) {
    const bill = diningSummary(a)
    const summary = headline(a)
    const view = {
      ...summary, fx:window.enjoyRates?.publicRates(summary.currency) ?? null,
      members:[host(),...members(r).map(x=>x.nick)],
      menu:menuFor(a.store).filter(d => allowed(a,d)).map(menuEntry),
      items:a.items.map(i => ({
        id:i.motionId ??= id(), dish:i.dish, name:i.name, en:i.en || '', spec:i.spec || '',
        qty:i.qty, price:i.price ?? null, estimated:!!i.estimated, by:i.pickedBy || host(),
      })),
      total:['unknown','empty'].includes(bill.state) ? null : bill.total, uncertain:bill.uncertain,
      charges:bill.charges,
      estimated:a.items.some(i=>i.estimated),
      menuOnly:bill.menuOnly,childQuote:!!(a.children&&seating.covers(a).length),
      menusFull:seating.covers(a).reduce((n,item)=>n+item.qty,0)>=seating.adults(a),
    }
    const stamp = JSON.stringify(view)
    if (stamp !== r.stamp) { r.stamp = stamp; r.revision++ }
    view.revision = r.revision
    view.items.forEach((i,n) => { i.mine = a.items[n].partyMember === guest.id })
    return view
  }

  // A client selects indices, never a unit price, serving multiplier, or arbitrary note.
  function makeItem(d,q) {
    const {kind} = d
    const valid = (v,max,min=0) => Number.isInteger(v) && v >= min && v <= max
    if (!kind) return menuItem(d)
    const choices = {}
    switch(kind) {
      case 'size':
      case 'cook':
        if (!valid(q[kind],2)) return
        choices[kind] = q[kind]
        break
      case 'set':
        if (!valid(q.main,2) || !valid(q.drink,1)) return
        Object.assign(choices,{main:q.main,drink:q.drink})
        break
      case 'extras':
        for (const k of ['extra0','extra1','extra2']) if (q[k] === true) choices[k] = true
        break
      case 'weight':
        if (!valid(q.grams,100000,1)) return
        choices.grams = q.grams
        break
      case 'buffet':
        if (!valid(q.adults,99) || !valid(q.children,99) || !(q.adults + q.children)) return
        Object.assign(choices,{adults:q.adults, children:q.children})
        break
      // Printed serving details on scanned dishes are fixed by the host.
      case 'custom':
      case 'market': break
      default: return
    }
    return mn.partyItem(d,choices)
  }
  function redraw(a,changed) {
    const {id:page,p} = current()
    if (page === 'D01' || page === 'D03') {
      if (changed && p.store === a.store) mn.refreshParty(a,changed)
    } else if (['C01','C02','T01','T04','T05'].includes(page) && !p.list && (p.table || s.active) === a.id) {
      if (page === 'T04') return changed && refreshSharedBill(a)
      render()
    }
  }
  function modify(r,a,guest,q) {
    if (!hex.test(q.requestId) || typeof q.requestId !== 'string') return invalid()
    if (guest.seen.has(q.requestId)) return
    if (guest.seen.size >= 1000) return error(t('操作次数已达上限','Too many edits'))
    const items = [...a.items]
    let item, delta
    if (q.op === 'add') {
      const d = dish(q.dish)
      if (!allowed(a,d)) return invalid()
      item = makeItem(d,q.options || {})
      if (!item) return invalid()
      const same = items.find(i => i.partyMember === guest.id && i.dish === item.dish &&
        i.price === item.price && i.spec === item.spec && !i.note)
      if (same) item = same
      else {
        if (items.length >= 200) return error(t('这桌菜品已满','This table is full'))
        Object.assign(item,{motionId:id(),pickedBy:guest.nick,partyMember:guest.id,locked:true,qty:0})
        items.push(item)
      }
      delta = 1
    } else {
      item = items.find(i => i.motionId === q.id && i.partyMember === guest.id)
      delta = q.delta
      if (!item || ![1,-1].includes(delta) || (delta > 0 && !allowed(a,dish(item.dish)))) return invalid()
    }
    const course=seating.kind(item)
    if(course && delta>0){
      if(course.whole)return error(t('全桌须选同一菜单，请由发起人安排。','The host selects one menu for this table.'))
      const selected=seating.covers(a)
      if(selected.reduce((sum,i)=>sum+i.qty,0)>=seating.adults(a))return error(t('每位已有菜单，请先联系发起人。','All seats have a menu. Check with the host.'))
      const service=course.period
      if(service && (plannedPeriod(a)&&plannedPeriod(a)!==service||
          selected.some(i=>seating.kind(i).period&&seating.kind(i).period!==service)))
        return error(t('请选择同一时段的菜单。','Choose a menu for the same service.'))
    }
    const n = items.indexOf(item), qty = item.qty + delta
    if (!Number.isInteger(qty) || qty < 0 || qty > 99) return invalid()
    if (qty) items[n] = {...item,qty}
    else items.splice(n,1)
    // A stale undo snapshot must never roll back another person's subsequent selection.
    const next = {...a,items,undo:[],preview:null,riskChecked:false}
    if (next.status === 'confirmed') Object.assign(next,{status:'draft',recheck:true})
    if (!qty) for (const k of ['editing','swapping']) {
      if (next[k] === n) next[k] = null
      else if (next[k] > n) next[k]--
    }
    log(next,guest.nick,(delta > 0 ? '+1 ' : '−1 ') + name(item) + (item.spec ? ' · '+item.spec : ''))
    if (!save({...s,tables:s.tables.map(x=>x === a ? next : x)},'save()'))
      return error(t('发起人设备未能保存，请稍后重试','The host could not save. Try again later.'))
    Object.assign(a,next)
    guest.seen.add(q.requestId)
    motion.incoming(() => redraw(a,item.dish))
  }
  function receive(q) {
    const r = room, a = r && table(r.table)
    if (!r || !available(a) || !a.liveInvite || s.offline || r.key !== q?.key || Date.now() >= r.until) return closed()
    if (q.op === 'preview') return headline(a)
    if (typeof q.token !== 'string' || !hex.test(q.token)) return invalid()
    if (r.blocked.has(q.token)) return error(t('已离开这一桌','No longer a member'),'removed')
    let guest = r.guests.get(q.token)
    if (q.op === 'join' && !guest) {
      const nick = q.nick
      if (typeof nick !== 'string' || !nick || nick !== nick.trim() || nick.length>16 ||
          /[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/.test(nick) || /^(我|发起人|me|host)$/i.test(nick))
        return error(t('请换个昵称','Choose another nickname'))
      if (members(r).some(g=>g.nick===nick) || a.items.some(i=>i.pickedBy===nick))
        return error(t('昵称已使用，请换一个','Nickname taken. Choose another.'))
      if (r.guests.size >= 24 || r.blocked.size >= 100) return error(t('本桌人数已满','Table full'))
      guest = {id:id(),nick,seen:new Set()}
      r.guests.set(q.token,guest)
      log(a,nick,t('加入了这一桌','Joined'))
      save()
      redraw(a)
    }
    if (!guest) return error(t('请重新加入','Please rejoin'),'removed')
    if (q.op === 'leave') {
      remove(guest.id,false)
      return {ok:true}
    }
    if (['add','change'].includes(q.op)) {
      const failed = modify(r,a,guest,q)
      if (failed) return failed
    } else if (!['join','view'].includes(q.op)) return invalid()
    const view = snapshot(r,a,guest)
    return q.op === 'view' && q.revision === view.revision ? {revision:r.revision} : view
  }

  function restore(a) {
    if (!a?.liveInvite) return
    a.shared = a.liveInvite.wasShared
    delete a.liveInvite
  }
  // Sessions, tokens and guest authority never survive a WebView restart.
  s.tables.forEach(restore)
  function stop(reason='') {
    const r = room
    if (!r) return
    room = null
    if(picker.open && picker.querySelector('.invitation-code'))picker.close()
    clearTimeout(r.timeout)
    if (r.owner) relay(r,'close').catch(()=>{})
    else bridge('roomStop').catch(()=>{})
    const a = table(r.table)
    restore(a)
    if (a) log(a,host(),t('结束一起点菜','Ended group ordering'))
    problem = reason
  }
  function stopped() {
    if (!room) return
    stop(t('邀请已失效，请重新生成。','Invitation expired. Create a new one.'))
    render()
  }
  function sync() {
    if (!room) return
    const a = table(room.table)
    if (!available(a) || !a.liveInvite || s.offline || Date.now() >= room.until) stop()
  }
  async function poll(r) {
    let replies = []
    while (room === r) {
      let data
      try { data = await relay(r,'poll',{replies}) } catch {}
      if (room !== r) return
      if (data?.error === 'closed') return stopped()
      const retry = !Array.isArray(data?.requests)
      if (r.retry !== retry) { r.retry = retry; redraw(table(r.table)) }
      if (retry) {
        await new Promise(resolve => setTimeout(resolve,2000))
        continue
      }
      replies = data.requests.map(({id,request})=>({id,data:receive(request)}))
      // Keep even a large menu batch below the native bridge's request limit.
      if (replies.length && r.stamp?.length * replies.length > 400000) {
        const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length
        while (bytes(replies) > 1900000) {
          const [reply] = replies.splice(0,1)
          if (bytes(reply) > 1900000) reply.data = error(t('本店菜单过大','Menu too large'))
          try { await relay(r,'reply',{replies:[reply]}) } catch {}
          if (room !== r) return
        }
      }
    }
  }
  async function start(tableId) {
    const a = table(tableId)
    if (opening || !available(a) || active(a) || a.pending || s.offline) return
    if (room) {
      if (!confirm(t('结束另一桌的邀请？已选菜品会保留。','End the other invitation? Its dishes will be kept.'))) return
      stop()
    }
    opening = true
    problem = ''
    render()
    const r = {table:tableId,key:id(),until:Date.now()+7200000,guests:new Map(),blocked:new Set(),revision:0,retry:false}
    try {
      const origin = await bridge('roomRelayInfo')
      if (origin) {
        r.remote = true
        const data = await relay(r,'open')
        if (!hex64(data?.owner)) throw Error()
        r.owner = data.owner
        r.url = origin + '/#key=' + r.key
        r.qr = (await bridge('roomQR',{url:r.url})).qr
      } else Object.assign(r,await bridge('roomStart',{key:r.key}))
      if (!r.qr || !r.url || table(tableId)!==a || !available(a) || s.offline ||
          current().id!=='C01' || current().p.table!==tableId) throw Error()
      room = r
      a.liveInvite = {wasShared:!!a.shared}
      a.shared = true
      r.timeout = setTimeout(stopped,7200000)
      log(a,host(),t('发起一起点菜','Started group ordering'))
      if (r.owner) poll(r)
    } catch {
      if (r.owner) relay(r,'close').catch(()=>{})
      else bridge('roomStop').catch(()=>{})
      problem = r.remote ? t('邀请服务暂时不可用，请稍后重试。','Invitation service unavailable. Please retry.') :
        t('请连接可信的 Wi-Fi 后重试。','Connect to a trusted Wi-Fi network and retry.')
    } finally {
      opening = false
      render()
    }
  }
  const hex64 = v => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v)
  function remove(memberId,byHost=true) {
    const r = room
    if (!r) return
    for (const [token,g] of r.guests) if (g.id === memberId) {
      if (byHost && !confirm(t('移除'+g.nick+'？已点菜品会保留。','Remove '+g.nick+'? Keep their picks.'))) return
      r.guests.delete(token)
      r.blocked.add(token)
      const a = table(r.table)
      log(a,byHost ? host() : g.nick,byHost ? t('移除 ','Removed ')+g.nick : t('已退出','Left the table'))
      save()
      redraw(a)
      break
    }
  }
  function backTo(a) {
    while (historyV2.length > 1 && ['C01','C02'].includes(current().id)) historyV2.pop()
    if (current().id==='T01' && current().p.table===a.id) return render(current().y || 0)
    go('T01',{table:a.id})
  }
  async function act(task,member) {
    const a = table(current().p.table)
    if (!a) return
    if (task==='table') return backTo(a)
    if (task==='invite' || task==='members'){
      const id=task==='invite'?'C01':'C02',prior=historyV2.at(-2)
      if(prior?.id===id && prior.p.table===a.id)return back()
      return go(id,{table:a.id})
    }
    if (task==='start') return start(a.id)
    if (!active(a)) return
    if (task==='code'){
      if(Date.now()>=room.until || !room.qr)return stopped()
      const tip=room.url?.startsWith('http://127.0.0.1:') ? t('仅限当前设备','This device only') :
        room.owner ? t('扫码加入','Scan to join') : t('连接同一 Wi-Fi 后扫码','Scan on the same Wi-Fi')
      const body='<div class="task-body"><img alt="'+t('一起点菜二维码','Scan to join')+'" src="'+esc(room.qr)+'">'+
        '<p>'+esc(tip)+'</p><small>'+t('有效至 ','Until ')+new Date(room.until).toTimeString().slice(0,5)+'</small></div>'
      journey.sheet(shop(a),body,'invitation-code',null,t('关闭','Close'))
      return
    }
    if (task==='remove') return remove(member)
    if (task==='stop') {
      if (!confirm(t('让邀请失效并停止同步？已选的菜会保留。','End the invitation and stop syncing? Keep all dishes.'))) return
      stop()
      return backTo(a)
    }
  }
  const command = (task,member) => 'tableParty.act('+JSON.stringify(task)+(member ? ','+JSON.stringify(member) : '')+')'
  const control = (task,title,css='',symbol='') => btn((symbol ? icon(symbol) : '')+title,command(task),css)
  const avatar = (nick,index) => '<span aria-hidden="true" class="party-avatar tone-'+index%4+'">'+
    (index ? esc([...nick][0]) : icon('user'))+'</span>'
  const leave = () => control('stop',t('结束一起点菜','End group ordering'),'party-end')
  function invitation(a) {
    const r = active(a) ? room : null
    const people = [host(),...(r ? members(r).map(g=>g.nick) : [])]
    const allowedHost = available(a) && !s.offline && !a.pending
    const usable = window.webkit?.messageHandlers?.enjoyMedia
    const local = r?.url?.startsWith('http://127.0.0.1:')
    const instruction = local ? t('模拟器测试 · 链接仅限本机','Simulator · Local testing only')
      : r?.owner ? t('扫码加入，无需安装','Scan to join. No app required.')
      : t('连接同一 Wi-Fi，扫码即可点菜','Scan on the same Wi-Fi to choose dishes')
    const info = !allowedHost ? (available(a) ? t('请联网并同步这一桌后再邀请。','Sync the table before inviting.')
      : t('仅发起人可邀请同行人。','Only the host can invite.')) :
      !usable ? t('请在 ENJOY App 中发起邀请。','Open ENJOY to create an invitation.') : problem
    const cover = r ? [] : menuFor(a.store).filter(d=>allowed(a,d)).map(menuEntry).filter(d=>d.img).slice(0,3)
    return '<div class="party-page"><section class="party-card"><h2>'+esc(shop(a))+'</h2>' +
      (r ? '<div class="party-status'+(r.retry?' retry':'')+'">'+
        (r.retry ? t('正在重连','Reconnecting') : t('邀请中','Open for guests')) +
        ' · '+ t('有效至 ','Until ')+ new Date(r.until).toTimeString().slice(0,5) + '</div>' +
        '<button type="button" class="party-qr" aria-haspopup="dialog" aria-label="'+t('放大邀请二维码','Enlarge QR code')+
        '" onclick="'+esc(command('code'))+'"><img alt="'+t('一起点菜二维码','Scan to join')+'" src="'+esc(r.qr)+'"></button>' +
        '<b>'+instruction+'</b><small>'+t('请保持 ENJOY 在前台','Keep ENJOY open on this phone')+'</small>' :
        '<div class="party-art" aria-hidden="true">'+(cover.length ? cover.map(d=>
          '<img src="'+esc(d.img.replace('/images/',/^\/images\/(sg-|[0-7]\.)/.test(d.img)?'../':'images/'))+'" alt="">').join('') : icon('people'))+'</div>'+
        '<h3>'+t('各自点菜，合到这一桌','Choose together on your phones')+'</h3>'+
        '<small>'+(window.enjoyPreviewBar?t('在本页切换到客人视角，无需扫码。','Switch to the guest view on this page. No code required.'):t('朋友扫码即可加入，无需安装。','Scan to join. No installation needed.'))+'</small>'+
        (guides.get(a.store) && allowedHost?'<aside class="party-disclosure"><p>'+
          t('同桌客人能看到菜价和整桌金额。若只想展示赴约信息，请使用请柬。',
            'Group ordering shows prices and totals. Use the guest view for a price-free invitation.')+
          '</p>'+hosting.preview()+'</aside>':'')+
        (info ? '<p role="status">'+esc(info)+'</p>' : '') +
        (allowedHost && usable ? '<button class="primary" onclick="tableParty.act(\'start\')"'+(opening ? ' disabled':'')+'>'+
          icon(window.enjoyPreviewBar?'people':'qr')+(opening ? t('正在生成…','Creating…') : window.enjoyPreviewBar?t('模拟邀请','Try an invitation'):t('生成邀请','Create invitation'))+'</button>' : '')) +
      '</section>'+
      btn('<span class="party-faces">'+people.slice(0,4).map(avatar).join('')+'</span><span>'+
        t('成员和操作记录','Members and activity')+'</span><b aria-hidden="true" data-figure-mode="odometer">'+people.length+'</b>'+icon('next'),
        command('members'),'party-activity') +
      '<small class="party-info">'+(window.enjoyPreviewBar?t('这里只演示合点流程，不会发出邀请。','No invitation is sent from this demo.'):r ? (r.owner ? '' : t('仅在可信 Wi-Fi 下使用。','Use only on trusted Wi-Fi. '))+
        t('持链接的人可查看菜单、昵称和已选菜品。','Anyone with the link can see the menu, names and picks.') :
        t('邀请有效 2 小时。只共享本店菜单、昵称和已选菜品。','Guests see the menu, names and selected dishes for 2 hours.'))+'</small>' +
      '</div><div class="sticky d-bar">'+ (r ? leave() : '') +
      control('table',t('回到这一桌','Back to table'),'d-btn d-main')+'</div>'
  }
  function activity(a) {
    const r = active(a) ? room : null
    const rows = [{nick:host()},...(r ? members(r) : [])]
    // A departing guest's selections stay on the bill. Keep those dishes
    // visible with the original nickname and no active-member controls.
    const known=new Set(rows.map(x=>x.id))
    for(const item of a.items){
      if(!item.partyMember || known.has(item.partyMember))continue
      rows.push({nick:item.pickedBy||t('原成员','Former guest'),id:item.partyMember,former:true})
      known.add(item.partyMember)
    }
    const selection=i=>{
      const src=itemImage(i)
      const d=dish(i.dish)
      const visual=src?'<img class="chosen-thumb" loading="lazy" alt="'+esc(itemPhotoLabel(i))+'" src="'+esc(src)+'">':icon('food')
      const spec=sgGuide.portion(d,null,i.spec||'').spec
      const details=[spec, i.price==null ? t('待询价','Ask for price') : ''].filter(Boolean).join(' · ')
      const item=visual+'<span class="grow"><b>'+esc(name(i))+'</b>'+(details?'<small>'+esc(details)+'</small>':'')+
        '</span><strong>× '+esc(i.qty)+'</strong>'
      if(!d || d.store!==a.store)return '<div class="party-selection">'+item+'</div>'
      return btn(item+icon('next'),jump('D03',{store:a.store,dish:d.id,forTable:a.id}),'party-selection')
    }
    const p=current().p
    const group=rows.map(({nick,id,former},index)=>{
      const picks=a.items.filter(i=>id?i.partyMember===id:!i.partyMember)
      const total=picks.reduce((sum,i)=>sum+i.qty,0)
      const label=t('已选 '+total+' 份',total+' selected')
      const key=id || 'host'
      const photos=[...new Set(picks.map(itemImage).filter(Boolean))].slice(0,3)
      const open=p.expandedParty?.[key] ?? (rows.length===1)
      const lines=picks.length ? '<details data-group="'+esc(key)+'" '+(open?'open ':'')+
        'ontoggle="tableParty.expansion(this)"><summary><span data-figure-mode="odometer" data-figure-key="member-'+esc(key)+'">'+esc(label)+'</span>'+
        (photos.length?'<span class="selected-strip">'+photos.map(x=>pic(x,'')).join('')+'</span>':'')+'</summary>'+
        picks.map(selection).join('')+'</details>':'<small data-figure-mode="odometer" data-figure-key="member-'+esc(key)+'">'+esc(label)+'</small>'
      return '<div class="party-person" data-motion-key="member-'+esc(key)+'">'+avatar(nick,index)+'<strong>'+esc(nick)+'</strong>'+
        (former ? '<small>'+t('已离开','Left')+'</small>' : id ? btn(t('移除','Remove'),command('remove',id),'plain') :
          '<small>'+t('我','You')+'</small>')+lines+'</div>'
    }).join('')
    return '<div class="party-page"><div class="between"><h2>'+esc(shop(a))+'</h2>'+
      (available(a) ? btn(icon('people') + t('邀请','Invite'),command('invite'),'party-add') : '')+
      '</div><section class="party-list">'+ group + '</section>'+
      (a.log?.length ? '<section class="event-list"><h3>'+t('操作记录','Activity')+'</h3>'+a.log.map(x=>{
        const message = typeof x==='string' ? x : x.name || x.text || ''
        const time = message.match(/^\d\d:\d\d/)?.[0] || ''
        return '<div class="party-event"><time>'+esc(time)+'</time><span>'+esc(message.slice(time.length).trim())+'</span></div>'
      }).join('')+'</section>' : '')+
      (r ? leave() : '') + '</div>'
  }
  function expansion(el){
    if(!el.isConnected || current().id!=='C02')return
    const memo=current().p.expandedParty??={}
    memo[el.dataset.group]=el.open
  }
  return {receive,active,act,invitation,activity,sync,stopped,expansion}
})()
