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
  const allowed = (a,d) => d && d.store === a.store && !d.soldOut &&
    (!d.period || !plannedPeriod(a) || d.period === plannedPeriod(a))
  function menuEntry(d) {
    const i = menuItem(d)
    const img = /^(?:\.\.\/(?:sg-[a-z-]+|[0-7])|images\/(?:greens|soup|tea|rice))\.jpg$/.test(i.img)
      ? '/images/' + i.img.split('/').pop() : ''
    return {id:d.id, name:d.name, en:d.en || '', price:d.price ?? null, kind:d.kind || '', img,
      photoLabel:img ? itemPhotoLabel(i) : '', category:d.category || '', spec:d.spec || ''}
  }
  const headline = a => ({shop:shop(a), currency:a.currency || store(a.store)?.currency || 'SGD', count:a.count})
  function snapshot(r,a,guest) {
    const bill = diningSummary(a)
    const summary = headline(a)
    const view = {
      ...summary, fx:window.enjoyRates?.publicRates(summary.currency) ?? null,
      members:[host(),...members(r).map(x=>x.nick)],
      menu:dishes().filter(d => allowed(a,d)).map(menuEntry),
      items:a.items.map(i => ({
        id:i.motionId ??= id(), dish:i.dish, name:i.name, en:i.en || '', spec:i.spec || '',
        qty:i.qty, price:i.price ?? null, estimated:!!i.estimated, by:i.pickedBy || host(),
      })),
      total:['unknown','empty'].includes(bill.state) ? null : bill.total, uncertain:bill.uncertain,
      estimated:a.items.some(i=>i.estimated),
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
    redraw(a,item.dish)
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
    if (task==='start') return start(a.id)
    if (!active(a)) return
    if (task==='remove') return remove(member)
    if (task==='stop') {
      if (!confirm(t('让邀请失效并停止同步？已选的菜会保留。','End the invitation and stop syncing? Keep all dishes.'))) return
      stop()
      return backTo(a)
    }
    try {
      if (task==='copy') {
        if (!await bridge('roomCopy',{url:room.url})) throw Error()
        toast(t('已复制邀请链接','Link copied'))
      } else if (task==='share') {
        await bridge('share',{text:room.url})
      }
    } catch { toast(t('无法分享，请让朋友扫码加入。','Unable to share. Ask friends to scan the code.')) }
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
      : r?.owner ? t('扫码或打开链接，无需安装','Scan or open the link. No app required.')
      : t('连接同一 Wi-Fi，扫码即可点菜','Scan on the same Wi-Fi to choose dishes')
    const info = !allowedHost ? (available(a) ? t('请联网并同步这一桌后再邀请。','Sync the table before inviting.')
      : t('仅发起人可邀请同行人。','Only the host can invite.')) :
      !usable ? t('请在 ENJOY App 中发起邀请。','Open ENJOY to create an invitation.') : problem
    const cover = r ? [] : dishes().filter(d=>allowed(a,d)).map(menuEntry).filter(d=>d.img).slice(0,3)
    return '<div class="party-page"><section class="party-card"><h2>'+esc(shop(a))+'</h2>' +
      (r ? '<div class="party-status'+(r.retry?' retry':'')+'">'+
        (r.retry ? t('正在重连','Reconnecting') : t('邀请中','Open for guests')) +
        ' · '+ t('有效至 ','Until ')+ new Date(r.until).toTimeString().slice(0,5) + '</div>' +
        '<div class="party-qr"><img alt="'+t('一起点菜二维码','Scan to join')+'" src="'+esc(r.qr)+'"></div>' +
        '<b>'+instruction+'</b><small>'+t('请保持 ENJOY 在前台','Keep ENJOY open on this phone')+'</small>' +
        '<div class="party-buttons">'+control('copy',t('复制链接','Copy link'),'','copy')+
        control('share',t('分享邀请','Share link'),'primary','share')+'</div>' :
        '<div class="party-art" aria-hidden="true">'+(cover.length ? cover.map(d=>
          '<img src="'+esc(d.img.replace('/images/',/^\/images\/(sg-|[0-7]\.)/.test(d.img)?'../':'images/'))+'" alt="">').join('') : icon('people'))+'</div>'+
        '<h3>'+t('各自点菜，合到这一桌','Choose together on your phones')+'</h3>'+
        '<small>'+t('朋友扫码或打开链接即可加入，无需安装。','Join by QR code or link. No installation needed.')+'</small>'+
        (info ? '<p role="status">'+esc(info)+'</p>' : '') +
        (allowedHost && usable ? '<button class="primary" onclick="tableParty.act(\'start\')"'+(opening ? ' disabled':'')+'>'+
          icon('qr')+(opening ? t('正在生成…','Creating…') : t('生成邀请','Create invitation'))+'</button>' : '')) +
      '</section>'+
      btn('<span class="party-faces">'+people.slice(0,4).map(avatar).join('')+'</span><span>'+
        t('成员和操作记录','Members and activity')+'</span><b aria-hidden="true">'+people.length+'</b>'+icon('next'),
        jump('C02',{table:a.id}),'party-activity') +
      '<small class="party-info">'+(r ? (r.owner ? '' : t('仅在可信 Wi-Fi 下使用。','Use only on trusted Wi-Fi. '))+
        t('持链接的人可查看菜单、昵称和已选菜品。','Anyone with the link can see the menu, names and picks.') :
        t('邀请有效 2 小时。只共享本店菜单、昵称和已选菜品。','Guests see the menu, names and selected dishes for 2 hours.'))+'</small>' +
      '</div><div class="sticky d-bar">'+ (r ? leave() : '') +
      control('table',t('回到这一桌','Back to table'),'d-btn d-main')+'</div>'
  }
  function activity(a) {
    const r = active(a) ? room : null
    const rows = [{nick:host()},...(r ? members(r) : [])]
    const group = rows.map(({nick,id},index) => {
      const total = a.items.reduce((n,i) => n + ((id ? i.partyMember === id : !i.partyMember) ? i.qty : 0),0)
      return '<div class="party-person">'+avatar(nick,index)+'<div class="grow"><strong>'+esc(nick)+'</strong>'+
        '<small>'+t('已选 '+total+' 份', total+' selected')+'</small></div>'+
        (id ? btn(t('移除','Remove'),command('remove',id),'plain') : '<small>'+t('我','You')+'</small>')+'</div>'
    }).join('')
    return '<div class="party-page"><div class="between"><h2>'+esc(shop(a))+'</h2>'+
      (available(a) ? btn(icon('people') + t('邀请','Invite'),jump('C01',{table:a.id}),'party-add') : '')+
      '</div><section class="party-list">'+ group + '</section>'+
      '<h3>'+t('操作记录','Activity')+'</h3>'+
      (a.log?.length ? a.log.map(x=>{
        const message = typeof x==='string' ? x : x.name || x.text || ''
        const time = message.match(/^\d\d:\d\d/)?.[0] || ''
        return '<div class="party-event"><time>'+esc(time)+'</time><span>'+esc(message.slice(time.length).trim())+'</span></div>'
      }).join('') : '<small>'+t('暂无操作','No activity yet')+'</small>')+
      (r ? leave() : '') + '</div>'
  }
  return {receive,active,act,invitation,activity,sync,stopped}
})()
