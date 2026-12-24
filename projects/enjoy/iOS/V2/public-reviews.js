// Public content stays out of the private library, backups, widget and iCloud.
// The browser uses same-origin cookies. Native code pins the service origin.
const publicReviews=(()=>{
  const native=!rehearsal&&window.enjoyCommunity&&window.webkit?.messageHandlers?.enjoyMedia
  const web=!rehearsal&&/^https?:$/.test(location.protocol)&&
    document.querySelector('meta[name=enjoy-community]')?.content==='same-origin'
  const enabled=!!(native||web)
  const names=new Map(),pool=new Map(),photos=new Map(),fetching=new Set(),writes=new Set()
  const blank='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
  const postID=id=>/^p[1-9]\d*$/.test(id)
  const accountID=id=>/^u[1-9]\d*$/.test(id)
  let profile=null,follows=[],blocks=[],events=[],unread=0,problem='',refreshing=false
  let signature='',epoch=0,visit,observer,timer,mode='all',ids=[],next=null
  let pendingRefresh=false,viewer=0,authenticating=false
  const own=id=>profile?.id===id
  let threads=new WeakMap()
  const thread=()=>threads.get(current())
  function note(code){
    const copy={
      name:['昵称可用中文、字母、数字，长度为 2 到 24 个字符。','Use 2–24 letters or numbers.'],
      taken:['这个昵称已经有人用了。','This name is taken.'],
      credentials:['昵称或密码不正确。','Check your name and password.'],
      password:['密码至少 8 位，最多 128 位。','Use 8–128 characters.'],
      signIn:['请重新登录后再试。','Sign in again to continue.'],
      missing:['内容已撤回或不可见。','This item is no longer available.'],
      dish:['请从餐厅目录选择菜品。','Choose a dish from the directory.'],
      photo:['照片无法处理，请换一张。','Try another photo.'],
      photoUnavailable:['照片服务暂不可用。可保留草稿稍后重试。','Photos unavailable. Your draft is kept.'],
      size:['照片总量过大，请减少照片后重试。','Too many large photos. Remove a few and try again.'],
      local:['草稿还没存好，请检查本机存储后重试。','Save your draft on this device before publishing.'],
      limit:['操作较多，请稍后再试。','Please try again in a minute.'],
      owner:['只能修改自己发布的内容。','Only the author can change this.'],
      invalid:['请检查填写的内容。','Check your entries.']
    }
    return t(...(copy[code]||['暂时无法连接，稍后再试。','Unable to connect. Try again later.']))
  }
  async function request(op,fields={}){
    if(!enabled)throw Error('offline')
    const payload={op,...fields}
    if(profile&&['publish','follow','block','withdraw','report','like','reply','removeReply','deleteAccount','seen'].includes(op))
      payload.expected=profile.id
    let result
    if(native)result=await native.postMessage({action:'community',payload})
    else {
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),16000)
      try{
        const response=await fetch('/api/community',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
          headers:{'Content-Type':'application/json','X-Enjoy-Client':'1'},body:JSON.stringify(payload),signal:controller.signal})
        result=await response.json()
      }finally{clearTimeout(timeout)}
    }
    if(!result||result.error)throw Error(result?.error||'unavailable')
    return result
  }
  function clearPublic(){
    ++epoch;++viewer
    ids=[];next=null;mode='all';signature=''
    pool.clear();photos.clear();names.clear();threads=new WeakMap()
    follows=[];blocks=[];events=[];unread=0
    profile=null
    community.resetReplies()
  }
  function session(data){
    if(!Object.hasOwn(data,'me'))return
    if(profile?.id!==data.me?.id)clearPublic()
    profile=data.me
    if(profile)names.set(profile.id,profile.name)
    follows=data.following||[]
    for(const user of data.followingPeople||[])names.set(user.id,user.name)
    blocks=data.blocked||[]
    events=data.events||[]
    unread=data.unread||0
  }
  function remember(row){
    if(!row||!postID(row.id)||!accountID(row.author?.id)||!sgGuide.find(row.dish))return
    names.set(row.author.id,row.author.name)
    const post={...row,remote:true,who:row.author.id,replies:row.replies.map(r=>{
      names.set(r.who,r.name)
      return [r.who,r.text,r.id]
    })}
    pool.set(row.id,post)
    return post
  }
  const feedMode=()=>current().p.mine?'mine':current().p.following?'following':'all'
  const canPaint=()=>!document.hidden&&!document.querySelector('dialog[open]')&&
    !document.activeElement?.matches('input,textarea,[contenteditable=true]')
  // Poll only while a public surface is visible. Reuse the DOM when nothing changed.
  async function refresh(more=false,force=false){
    if(!enabled||!canPaint())return
    if(refreshing||writes.size||authenticating){pendingRefresh=true;return}
    const page=current(),id=page.id,token=epoch
    const feed=id==='F01',detail=id==='F03'&&postID(page.p.post)
    const scoped=id==='F04'
    const selection=feed?feedMode():scoped?(page.p.author?'author':'dish'):''
    if(!feed&&!detail&&!scoped&&!['H01','H05','M01','M07','F02'].includes(id))return
    const before=scoped?thread()?.next:next
    if(more&&!before)return
    refreshing=true
    try{
      const data=feed||scoped?await request('feed',{filter:selection,...(scoped?{[selection]:page.p[selection]}:{}),...(more?{before}:{})}):
        detail?await request('detail',{post:page.p.post}):await request('session')
      if(current()!==page||token!==epoch||writes.size||!canPaint()||feed&&selection!==feedMode())return
      const fingerprint=id+selection+JSON.stringify(data)
      if(fingerprint===signature&&!force&&!more&&!problem&&(!scoped||thread()))return
      session(data)
      if(id==='H01'){
        document.querySelector('.salon-brand [onclick*="H05"]')?.classList.toggle('has-unread',!!unread||s.messages.some(m=>!m.read))
        signature=fingerprint
        return
      }
      if(scoped){
        const seen=thread(),rows=data.posts.map(remember).filter(Boolean).map(post=>post.id)
        const keep=more&&seen?seen.ids:[]
        if(data.subject)names.set(data.subject.id,data.subject.name)
        // In a paged profile, update the visible head without losing the tail.
        const tail=!more&&!force&&seen?.ids.length>12&&data.next?
          seen.ids.filter(id=>pool.has(id)&&Number(id.slice(1))<Number(data.next.slice(1))):[]
        threads.set(page,{ids:[...new Set([...keep,...rows,...tail])],next:tail.length?seen.next:data.next})
      }
      if(feed){
        const list=data.posts.map(remember).filter(Boolean).map(post=>post.id)
        if(more&&selection===mode)ids=[...new Set([...ids,...list])]
        else if(mode===selection&&ids.length>12&&!force){
          // Keep previously paged posts and their cursor under a refreshed first page.
          if(!data.next)ids=list
          else {
            const boundary=Number(data.next.slice(1))
            // Keep the previous page tail even if new reviews arrived at the top.
            ids=[...list,...ids.filter(id=>Number(id.slice(1))<boundary&&pool.has(id))]
          }
        }else ids=list
        if(more||ids.length<=12||mode!==selection||force)next=data.next
        mode=selection
      }
      if(detail)remember(data.post)
      signature=more?'':fingerprint
      problem=''
      render()
    }catch(err){
      if(page!==current()||token!==epoch)return
      if(id==='H01')return
      if(err.message==='missing'&&scoped)threads.set(page,{ids:[],next:null})
      if(err.message==='missing'&&detail){
        pool.delete(page.p.post)
        ids=ids.filter(id=>id!==page.p.post)
        if(s.publicOrigins)delete s.publicOrigins[page.p.post]
      }
      const issue=note(err.message)
      if(problem!==issue||force){
        problem=issue
        render()
      }
    }finally{refreshing=false;drain()}
  }
  function drain(){
    if(!pendingRefresh||writes.size||authenticating||refreshing)return
    pendingRefresh=false
    queueMicrotask(()=>refresh())
  }
  function retry(){signature='';return refresh(false,true)}
  function schedule(){
    if(!enabled)return
    clearTimeout(timer)
    const page=current()
    if(!['H01','F01','F02','F03','F04','H05','M01','M07'].includes(page.id)){visit=null;observer?.disconnect();return}
    const view=page.id+(page.id==='F01'?feedMode():page.p.post||'')
    if(visit?.page!==page||visit.view!==view){
      visit={page,view}
      queueMicrotask(()=>{if(current()===page)refresh()})
    }
    if(['F01','F03','F04'].includes(page.id))watchPhotos()
    else observer?.disconnect()
    if(!['F01','F03','F04','M01','H05'].includes(page.id)||document.hidden)return
    timer=setTimeout(async()=>{await refresh();if(current()===page)schedule()},8500)
  }
  async function loadPhoto(id){
    if(!/^i[1-9]\d*$/.test(id)||photos.has(id)||fetching.has(id))return
    const token=viewer
    fetching.add(id)
    try{
      const result=await request('photo',{image:id})
      if(viewer!==token||!/^data:image\/jpeg;base64,/.test(result.image))return
      if(photos.size>=96)photos.delete(photos.keys().next().value)
      photos.set(id,result.image)
      document.querySelectorAll('[data-review-image="'+id+'"]').forEach(n=>{n.src=result.image;n.alt='';n.classList.remove('photo-failed');n.classList.add('photo-ready')})
    }catch{
      if(viewer!==token)return
      document.querySelectorAll('[data-review-image="'+id+'"]').forEach(n=>{n.alt=t('照片暂不可用','Photo unavailable');n.classList.add('photo-failed')})
    }finally{
      fetching.delete(id)
      if(viewer!==token&&document.querySelector('[data-review-image="'+id+'"]'))loadPhoto(id)
    }
  }
  function watchPhotos(){
    observer?.disconnect()
    observer??=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        observer.unobserve(entry.target)
        // Start with the visible album. A hold may reach photos past the grid.
        const p=pool.get(entry.target.dataset.post)
        p?.photos.forEach(loadPhoto)
      }
    },{rootMargin:'220px'})
    document.querySelectorAll('.post-grid[data-post]').forEach(grid=>{
      const post=pool.get(grid.dataset.post)
      if(!post)return
      grid.querySelectorAll('img').forEach((img,i)=>{
        img.dataset.reviewImage=post.photos[i]
        if(photos.has(post.photos[i])){img.src=photos.get(post.photos[i]);img.classList.add('photo-ready')}
      })
      observer.observe(grid)
    })
  }
  if(enabled){
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else{schedule();refresh()}})
    window.addEventListener('online',retry)
  }
  const signed=()=>{
    if(profile)return true
    account()
    return false
  }
  async function change(key,op,data){
    if(writes.has(key))throw Error('limit')
    writes.add(key);++epoch
    const before=profile?.id
    try{
      const result=await request(op,data)
      if(profile?.id!==before)throw Error('signIn')
      session(result)
      if(result.post)remember(result.post)
      signature=''
      return result
    }catch(e){
      if(e.message==='signIn')clearPublic()
      if(e.message==='missing'&&data.post){pool.delete(data.post);ids=ids.filter(id=>id!==data.post)}
      throw e
    }finally{writes.delete(key);drain()}
  }
  function toolbar(){
    if(!enabled)return ''
    return '<div class="social-tools">'+
      btn(icon('user')+esc(profile?.name||t('登录或注册','Sign in or join')),'publicReviews.account()','social-profile')+
      (profile?'<button class="social-bell" aria-label="'+t('互动消息','Activity')+(unread?' '+unread:'')+'" onclick="go(\'H05\')">'+
        icon('bell')+(unread?' '+unread:'')+'</button>':'')+
      ib('restore',t('刷新发现','Refresh Discover'),'publicReviews.retry()','social-refresh')+'</div>'+
      (problem?'<p role="status" class="social-error">'+esc(problem)+'</p>':'')
  }
  function login(register=false){
    const submit=register?t('注册并登录','Create account'):t('登录','Sign in')
    const alt=register?t('已有账号，登录','Already a member? Sign in'):t('注册新账号','Create account')
    journey.sheet(register?t('注册发现账号','Join Discover'):t('登录发现','Sign in to Discover'),
      '<form class="social-login task-body" autocomplete="on"><label>'+t('昵称','Name')+
      '<input name="handle" autocomplete="username" maxlength="24" required minlength="2" placeholder="'+t('2 至 24 个字符','2–24 characters')+'"></label>'+
      '<label>'+t('密码','Password')+'<input type="password" autocomplete="'+(register?'new-password':'current-password')+'" name="pass" minlength="8" maxlength="128" required placeholder="'+t('至少 8 位','8 characters or more')+'"></label>'+
      '<p>'+t('昵称会显示在公开短评和评论上。手记、餐桌和饮食档案保留在本机。','Your name appears on public posts and comments. Personal meals and preferences stay on this device.')+'</p>'+
      '<small role="alert"></small><button type="submit" class="primary">'+submit+'</button>'+
      '<button type="button" class="plain switch-auth">'+alt+'</button></form>','social-sheet',panel=>{
        const form=panel.querySelector('form'),button=form.querySelector('.primary'),other=form.querySelector('.switch-auth')
        other.onclick=()=>{picker.close();login(!register)}
        form.onsubmit=async e=>{
          e.preventDefault()
          if(button.disabled||authenticating)return
          authenticating=true;++epoch
          const data={name:form.elements.handle.value.trim(),password:form.elements.pass.value}
          button.disabled=other.disabled=true
          const notice=form.querySelector('[role=alert]')
          notice.textContent=''
          try{
            const result=await request(register?'register':'login',data)
            session(result);problem=''
            if(panel.isConnected&&picker.open)picker.close()
            render()
            toast(t('已登录 ','Signed in as ')+profile.name)
            await retry()
          }catch(e){
            if(panel.isConnected&&picker.open)notice.textContent=note(e.message)
            else toast(note(e.message))
          }finally{authenticating=false;button.disabled=other.disabled=false;drain()}
        }
        return ()=>{form.elements.pass.value=''}
      })
  }
  function subscriptions(){
    picker.close()
    const body='<div class="task-body social-options">'+follows.map(id=>btn(
      icon('user')+'<span class="grow">'+esc(names.get(id)||t('食友','Diner'))+'</span>'+icon('next'),
      jump('F04',{author:id}),'line')).join('')+'</div>'
    journey.sheet(t('我关注的人','Following'),body,'social-sheet',null,t('关闭','Close'))
  }
  function account(){
    if(!enabled)return
    if(!profile)return authenticating?toast(t('正在登录…','Signing in…')):login()
    const rows=blocks.map(item=>btn(esc(item.name)+' · '+t('取消屏蔽','Unblock'),
      "publicReviews.block("+arg(item.id)+",false)",'line unblock'))
    journey.sheet(profile.name,
      '<div class="task-body social-options">'+
        btn(icon('edit')+t('我的公开短评','My public reviews'),"publicReviews.mine()",'line')+
        (follows.length?btn(icon('people')+t('我关注的人','Following')+' · '+follows.length,"publicReviews.subscriptions()",'line'):'')+
        btn(icon('bell')+t('互动消息','Activity'),"go('H05')",'line')+rows.join('')+
        btn(t('退出登录','Sign out'),'publicReviews.leave()','line')+
        '<details><summary>'+t('注销发现账号','Delete Discover account')+'</summary>'+
        '<form><p>'+t('将永久删除此账号及其公开内容。本机手记不受影响。','This removes your account and public activity permanently. Local meals stay on your device.')+
        '</p><input type="password" autocomplete="current-password" aria-label="'+t('确认密码','Confirm password')+'" required placeholder="'+t('输入密码','Password')+'">'+
        '<small role="alert"></small><button class="plain remove-account">'+t('永久注销','Delete permanently')+'</button></form></details></div>',
      'social-sheet',panel=>{
        const form=panel.querySelector('form')
        form.onsubmit=async e=>{
          e.preventDefault()
          if(!confirm(t('确认永久注销此账号和公开内容？','Permanently delete this account and its public activity?')))return
          await leave(form.querySelector('input').value,form.querySelector('[role=alert]'))
        }
      },t('关闭','Close'))
  }
  async function leave(password,error){
    try{
      const user=profile?.id
      await change('account',password?'deleteAccount':'logout',password?{password}:{})
      if(password&&user)for(const [id,link] of Object.entries(s.publicOrigins||{})){
        if(link?.author===user)delete s.publicOrigins[id]
      }
      picker.close()
      clearPublic()
      root('F01')
      toast(password?t('账号已注销','Account deleted'):t('已退出登录','Signed out'))
      await retry()
    }catch(e){if(error)error.textContent=note(e.message);else{picker.close();toast(note(e.message))}}
  }
  function mine(){picker.close();root('F01',{mine:true},0)}
  function audience(p,dish){
    if(!enabled||!dish?.store?.startsWith('sg-'))return ''
    const shared=profile&&p.sharingAs===profile.id
    return '<button type="button" class="review-audience" onclick="publicReviews.audienceChoice()">'+
      icon(shared?'people':'lock')+'<span>'+ (shared?t('公开到发现','Public on Discover'):t('仅存本机','Only on this device'))+'</span>'+icon('next')+'</button>'+
      '<p class="muted">'+(shared?t('公开昵称、这家分店、菜品、短评和你选择的照片。','Share your name, venue, dish, review and selected photos.'):
        t('草稿和私人手记不会自动发布。','Drafts and private notes are never posted automatically.'))+'</p>'
  }
  function audienceChoice(){
    const page=current()
    choose(t('谁可以看','Audience'),[
      [t('仅存本机','Only on this device'),()=>{delete page.p.sharingAs;render()}],
      [t('公开到发现','Public on Discover'),()=>{if(signed()){page.p.sharingAs=profile.id;render()}}]
    ])
  }
  async function publish(entry,dish,draft,done,panel){
    const button=panel.querySelector('.primary'),alert=panel.querySelector('[role=alert]')
    if(button.disabled)return
    if(!profile||entry.p.sharingAs!==profile.id){
      picker.close()
      delete entry.p.sharingAs
      render()
      return account()
    }
    button.disabled=true
    try{
      if(draft.photos.length>12)throw Error('size')
      const photos=[]
      for(const src of draft.photos){
        if(!src.startsWith('data:image/'))throw Error('photo')
        photos.push(await localPhoto(src,960))
      }
      if(!picker.open||!panel.isConnected||entry!==current())return
      // Persist the same request ID before every attempt. An earlier save
      // may have failed, even when the draft already has an ID in memory.
      draft.publishId??=uid()
      if(!save())throw Error('local')
      const value=await change('publish','publish',{draft:draft.publishId,dish,text:draft.text,again:draft.again||'',photos})
      if(!ids.includes(value.post.id))ids.unshift(value.post.id)
      if(entry===current()){picker.close();done(value.post.id)}
      else toast(t('短评已公开','Review published'))
    }catch(e){alert.textContent=note(e.message);button.disabled=false}
  }
  async function follow(user){
    if(!signed()||writes.has(user))return
    try{
      await change(user,'follow',{user,on:!follows.includes(user)})
      if(current().id==='F01'&&current().p.following&&!follows.length)current().p.following=false
      render()
    }
    catch(e){render();toast(note(e.message))}
  }
  async function like(post,ensure=false){
    if(!signed())return false
    const row=pool.get(post),page=current()
    if(!row||writes.has(post)||ensure&&row.liked)return !!row?.liked
    try{
      await change(post,'like',{post,on:!row.liked})
      if(['F01','F03','F04'].includes(current().id))render()
      const liked=!!pool.get(post)?.liked
      if(liked&&!ensure&&page===current())document.dispatchEvent(new CustomEvent('enjoy-review-liked',{detail:post}))
      return liked
    }catch(e){render();toast(note(e.message));return false}
  }
  async function block(user,on=true){
    if(!signed())return
    try{
      await change(user,'block',{user,on})
      if(picker.open)picker.close()
      if(on){
        for(const [id,row] of pool){
          if(row.who===user)pool.delete(id)
          else row.replies=row.replies.filter(([who])=>who!==user)
        }
        if(current().id==='F03'&&!pool.has(current().p.post)||current().id==='F04'&&current().p.author===user)back()
      }
      render()
      await retry()
      toast(on?t('已屏蔽对方','Blocked'):t('已取消屏蔽','Unblocked'))
    }catch(e){if(picker.open)picker.close();toast(note(e.message))}
  }
  function manage(id){
    const row=pool.get(id)
    if(!row||!signed())return
    if(own(row.who))return choose(t('我的公开短评','My public review'),[[t('撤回公开短评','Withdraw review'),async()=>{
      if(!confirm(t('撤回这篇短评及其评论？','Remove this review and its comments?')))return
      try{
        await change(id,'withdraw',{post:id})
        if(s.publicOrigins)delete s.publicOrigins[id]
        pool.delete(id);ids=ids.filter(k=>k!==id)
        if(current().id==='F03')back();else render()
        toast(t('已撤回公开短评','Review withdrawn'))
      }catch(e){toast(note(e.message))}
    }]])
    reportOptions(id,row.who)
  }
  function reportOptions(id,user,reply){
    if(!signed())return
    choose(reply?t('管理评论','Comment options'):t('管理内容','Review options'),[
      [t('屏蔽作者','Block author'),()=>block(user)],
      [t('举报内容','Report content'),()=>choose(t('举报原因','Report reason'),
        [t('广告或垃圾信息','Spam'),t('骚扰或不当内容','Harassment'),t('内容失实','Misleading information')].map(reason=>[reason,async()=>{
          try{await change(id,'report',{post:id,reason,...(reply?{reply}:{})});toast(t('已收到举报','Report received'))}catch(e){toast(note(e.message))}
        }]))]
    ])
  }
  function inbox(){
    if(!profile||!events.length)return ''
    return '<section class="community-events"><div class="between"><h2>'+t('发现互动','Activity')+'</h2>'+
      (unread?btn(t('全部已读','Mark all read'),'publicReviews.readAll()','plain'):'')+'</div>'+
      events.map(event=>{
        const desc=event.kind==='like'?t('赞了你的短评','liked your review'):event.kind==='reply'?
          t('评论了你的短评','commented on your review'):t('关注了你','followed you')
        return btn('<span class="grow">'+esc(event.name)+' '+desc+'</span>'+icon('next'),
          event.post?jump('F03',{post:event.post}):jump('F04',{author:event.actor}),'line'+(event.read?'':' new'))
      }).join('')+'</section>'
  }
  async function readAll(){
    if(!events.length)return
    try{await change('seen','seen',{last:events[0].id});render()}catch(e){toast(note(e.message))}
  }
  async function feedback(button,text,version){
    if(!text||button.disabled)return
    if(!confirm(t('向 ENJOY 反馈服务发送这段文字和版本号？','Send this message and app version to ENJOY feedback?')))return
    button.disabled=true
    const result=button.parentElement.querySelector('.feedback-result')
    const field=document.getElementById('feedback-text')
    field.readOnly=true
    button.dataset.delivery??=crypto.randomUUID?.()||uid()
    try{
      const value=await request('feedback',{text,version,delivery:button.dataset.delivery})
      result.textContent=t('已收到反馈，编号 ','Feedback received · ')+value.receipt
    }catch(e){result.textContent=note(e.message);button.disabled=false}
    finally{field.readOnly=false}
  }
  return {enabled,web:!!web,account,subscriptions,toolbar,schedule,retry,mine,audience,audienceChoice,publish,like,follow,block,manage,reportOptions,leave,signed,inbox,readAll,feedback,
    get me(){return profile},get unread(){return unread},get following(){return follows},get problem(){return problem},
    posts:()=>ids.map(id=>pool.get(id)).filter(Boolean),post:id=>pool.get(id),
    thread:()=>thread()?.ids.map(id=>pool.get(id)).filter(Boolean),
    loaded:row=>row.photos.every(id=>photos.has(id)),loadAlbum:row=>row.photos.forEach(loadPhoto),
    name:id=>names.get(id),own,isPost:postID,isUser:accountID,images:row=>row.photos.map(id=>photos.get(id)||blank),
    more:()=>refresh(true),footer:()=>(current().id==='F04'?thread()?.next:next)?btn(t('查看更多短评','More reviews'),'publicReviews.more()','plain social-more'):'',
    async comment(post,text,draft){await change('comment','reply',{post,text,draft})},
    async remove(post,reply){await change('comment','removeReply',{post,reply})},message:note}
})()

