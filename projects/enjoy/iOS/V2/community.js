// Feed content is device-local. Published reviews never reference a private meal object.
const community = (() => {
  const state = s.community ??= {posts:[], follows:[], likes:[], comments:{}, drafts:{}}
  const people = () => ({an:t('阿南','An'), tong:t('小桐','Tong'), kai:'Kai'})
  const publicDish = id => sampleDishes.find(d => d.id === id)
  const author = id => id === 'self' ? t('我','Me') : people()[id]
  const picks = () => [
    {id:'katong', who:'an', dish:'bay-laksa', again:'yes',
      text:t('椰香很浓，汤底越喝越辣。最喜欢吸饱汤汁的豆卜，下次要多加一份。','Rich coconut broth with a slow burn. I’d order extra tofu puffs next time.'),
      photos:['laksa','satay'], companions:[null,'bay-satay'], replies:[['tong',t('沙爹也值得点吗？','How was the satay?')],['an',t('值得，趁热吃。','Worth it. Eat it hot!')]]},
    {id:'beach', who:'tong', dish:'coconut-nasi', again:'yes',
      text:t('炸鸡趁热撕开，配一口椰浆饭。参巴酱先加一点就够了。','Pull the chicken apart while it’s hot. A little sambal goes a long way.'),
      photos:['nasi']},
    {id:'river', who:'kai', dish:'jumbo-crab', again:'yes',
      text:t('两个人点一只刚好，记得留点酱汁蘸馒头。','One crab was plenty for two. Save some sauce for the buns.'),
      photos:['crab']},
    {id:'bridge', who:'an', dish:'song-ribs',
      text:t('胡椒味很足，我喜欢把油条泡进汤里再吃。','A peppery broth. I like to dip the dough fritters in it.'),
      photos:['ribs']}
  ]
  const all = () => [...state.posts,...picks()]
  const get = id => all().find(post => post.id === id)
  const images = p => p.who === 'self' ? p.photos : p.photos.map(key => '../sg-' + key + '.jpg')
  const shortDate = p => p.created ? new Date(p.created).toLocaleDateString(t('zh-CN','en-GB'),{month:'short',day:'numeric'}) : ''
  const drafts = new Map()
  const slides = new Map()
  const command = (fn,id) => 'community.' + fn + '(' + arg(id) + ')'
  const toggle = (label,fn,id,on,cls) =>
    `<button class="${cls}" aria-pressed="${on}" onclick="${esc(command(fn,id))}">${label}</button>`
  function flip(list,key) {
    const i = list.indexOf(key)
    if (i < 0) list.push(key)
    else list.splice(i,1)
    render()
  }
  function gallery(post,open) {
    const urls = images(post)
    if (!urls.length) return ''
    return `<div class="feed-media">
      <div class="feed-slides" data-post="${esc(post.id)}" onscroll="community.track(this)">
        ${urls.map((src,i) => {
          const extra = publicDish(post.companions?.[i])
          const caption = extra ? '<span class="feed-related">'+t('同桌 · ','Also ordered · ')+
            esc(name(extra))+icon('next')+'</span>' : '<span class="feed-alt">'+esc(name(publicDish(post.dish)))+' · '+(i+1)+'</span>'
          return btn(pic(esc(src),'feed-image')+caption,
            extra ? jump('D03',{store:extra.store,dish:extra.id}) : open,'feed-slide')
        }).join('')}
      </div>
      ${urls.length>1 ? '<span class="feed-count">'+((slides.get(post.id)||0)+1)+' / '+urls.length+'</span>':''}
    </div>`
  }
  function track(el) {
    if (!el.isConnected || el.children.length < 2 || !el.clientWidth) return
    const index = Math.max(0,Math.min(el.children.length-1, Math.round(el.scrollLeft / el.clientWidth)))
    slides.set(el.dataset.post,index)
    el.nextElementSibling.textContent = (index+1)+' / '+el.children.length
  }
  function restorePhotos() {
    for (const el of document.querySelectorAll('.feed-slides')) {
      const left = (slides.get(el.dataset.post)||0)*el.clientWidth
      if (Math.abs(left-el.scrollLeft)>1) el.scrollLeft=left
    }
  }
  function card(post) {
    const d = publicDish(post.dish)
    if (!d) return ''
    const v = store(d.store), mine = post.who === 'self'
    const open = jump('D03',{store:d.store,dish:d.id})
    const follow = state.follows.includes(post.who), saved = s.favDishes.includes(d.id)
    const count = (post.replies?.length || 0)+(state.comments[post.id]?.length || 0)
    const person = author(post.who)
    const tried = s.meals.some(m=>m.items.some(i=>i.dish===d.id))
    return `<article class="feed-post" data-motion-key="post-${esc(post.id)}">
      <div class="feed-by row"><span aria-hidden="true" class="face face-${post.who}">${esc(s.lang === 'en' ? person[0] : person.slice(-1))}</span>
        <div class="grow"><b>${esc(person)}</b><small>${esc(shortDate(post) || v.area.split(' · ')[s.lang==='en'?1:0])}</small></div>
        ${mine ? ib('more',t('管理短评','Manage review'),command('manage',post.id)) :
          toggle(follow?t('已关注','Following'):t('关注','Follow'),'follow',post.who,follow,'feed-follow')}
      </div>
      ${gallery(post,open)}
      <div class="feed-dish between">${btn(esc(name(d)),open,'plain')}
        ${post.again ? '<span class="verdict">'+(post.again==='yes'?t('想再点','Order again'):t('不再点','Skip next time'))+'</span>' : ''}</div>
      ${btn(icon('map')+esc(name(v))+icon('next'),jump('D01',{store:v.id}),'feed-venue')}
      <p>${esc(post.text)}</p>
      <div class="feed-actions row">
        ${toggle(icon('heart')+t('赞','Like'),'like',post.id,state.likes.includes(post.id),'feed-like')}
        ${btn(icon('comment')+t('评论','Reply')+(count?' '+count:''),command('comments',post.id))}
        ${!mine && !tried ? btn(t('也吃过','Tried it'),command('log',d.id),'also-tried') : ''}
        ${toggle(icon('list')+(saved?t('已收藏','Saved'):t('想吃','Save')),'want',d.id,saved,'feed-save')}
      </div>
    </article>`
  }
  function feed(p) {
    const following = !!p.following
    const items = all().filter(post => !following || state.follows.includes(post.who))
    return `<header class="feed-head">
      <h1>${t('发现','Discover')}</h1>
      ${btn(icon('edit')+t('写短评','Review'),"go('F02')",'plain compose-entry')}
      <div class="feed-switch">
        ${[t('推荐','For you'),t('关注','Following')].map((l,i)=>
          `<button aria-pressed="${following===!!i}" onclick="community.switchFeed(${i})">${l}</button>`).join('')}
      </div></header>` +
      (items.length ? items.map(card).join('') :
        '<section class="first-meal">'+icon('people')+'<h2>'+t('关注喜欢的人，在这里看他们吃了什么','Follow people to see their dishes here')+'</h2>'+
          btn(t('去看推荐','Browse picks'),'community.switchFeed(0)','primary')+'</section>')
  }
  function switchFeed(i) {
    current().p.following=!!i
    render(0)
  }
  function follow(id) {
    clearNotice()
    const was = state.follows.includes(id)
    flip(state.follows,id)
    if (was) toast(t('已取消关注','Unfollowed'),()=>{if(!state.follows.includes(id))flip(state.follows,id)})
  }
  function manage(id) {
    choose(t('我的短评','My review'),[[t('撤回短评','Withdraw review'),()=>{
      const index=state.posts.findIndex(p=>p.id===id)
      if(index<0)return
      const [post]=state.posts.splice(index,1)
      const replies=state.comments[id], liked=state.likes.includes(id)
      delete state.comments[id]
      state.likes=state.likes.filter(k=>k!==id)
      if (!save()) {
        state.posts.splice(index,0,post)
        if(replies)state.comments[id]=replies
        if(liked)state.likes.push(id)
        toast(t('撤回失败，请稍后重试','Could not withdraw. Try again.'))
        return
      }
      render()
      toast(t('短评已撤回，用餐记录保留','Review removed. Meal kept.'),()=>{
        state.posts.splice(index,0,post)
        if(replies)state.comments[id]=replies
        if(liked)state.likes.push(id)
        render()
      })
    }]])
  }
  function comments(id) {
    const post=get(id)
    if(!post)return
    const d=publicDish(post.dish)
    const rows=[...(post.replies||[]),...(state.comments[id]||[]).map((text,i)=>['self',text,i])]
    // A focused input can move the WKWebView viewport. Keep the post in place while typing.
    if (!picker.open) {
      const origin = current(), y = scrollY
      document.body.style.setProperty('--reply-y', -y+'px')
      document.body.classList.add('reading-replies')
      picker.addEventListener('close',()=>{
        document.body.classList.remove('reading-replies')
        document.body.style.removeProperty('--reply-y')
        if (origin===current()) render(y)
      },{once:true})
    }
    picker.innerHTML=`<div class="discussion">
      <div class="between"><h2>${t('评论','Comments')} · ${rows.length}</h2>${ib('close',t('关闭','Close'),'picker.close()')}</div>
      <div class="comment-source">${pic(esc(images(post)[0]||d.img))}<div><b>${esc(name(d))}</b><small>${esc(author(post.who))} · ${esc(post.text)}</small></div></div>
      <div class="comment-rows" aria-live="polite">${rows.map(([who,text,i])=>'<div class="row"><p class="grow"><b>'+esc(author(who))+'</b>'+esc(text)+'</p>'+
        (who==='self'?ib('trash',t('删除我的评论','Delete my comment'),'community.removeComment('+arg(id)+','+i+')'):'')+'</div>').join('')||empty(t('还没有评论','No comments yet'))}</div>
      <small role="alert" class="reply-error"></small>
      <form class="row"><input aria-label="${t('评论内容','Comment')}" maxlength="500" placeholder="${t('写评论…','Write a comment…')}" autocomplete="off">
        <button class="primary">${t('发送','Send')}</button></form></div>`
    const form=picker.querySelector('form'), input=form.querySelector('input'), send=form.querySelector('button')
    input.value=drafts.get(id)||''
    input.oninput=()=>{ drafts.set(id,input.value); send.disabled=!input.value.trim() }
    input.oninput()
    form.onsubmit=e=>{
      e.preventDefault()
      if(!input.value.trim())return
      const thread = state.comments[id] ??= []
      thread.push(input.value.trim())
      if (!save()) {
        thread.pop()
        picker.querySelector('.reply-error').textContent = t('评论未发送，请检查存储空间后重试','Comment not saved. Check device storage and retry.')
        return
      }
      drafts.delete(id)
      comments(id)
      const list=picker.querySelector('.comment-rows')
      list.scrollTop=list.scrollHeight
    }
    if(!picker.open)picker.showModal()
  }
  function removeComment(id,index) {
    if(!confirm(t('删除这条评论？','Delete this comment?')))return
    const [removed] = state.comments[id].splice(index,1)
    if (!save()) {
      state.comments[id].splice(index,0,removed)
      picker.querySelector('.reply-error').textContent = t('评论未删除，请稍后重试','Comment not deleted. Try again later.')
      return
    }
    comments(id)
  }
  function log(id) {
    const d=publicDish(id)
    if(!d)return
    go('S02',{store:d.store,fromDish:id,candidate:{items:[menuItem(d)]}})
  }
  function dishContext(d) {
    if(!publicDish(d.id))return ''
    const reviews=all().filter(post=>post.dish===d.id)
    const logged=s.meals.find(m=>m.items.some(i=>i.dish===d.id))
    const action=logged ? jump('F02',{dish:d.id}) : command('log',d.id)
    const label=logged?t('写短评','Write a review'):t('也吃过这道菜？','Tried this dish?')
    return '<section class="dish-reviews"><div class="between"><h3>'+t('食友短评','Reviews')+'</h3>'+
      btn(label,action,'plain')+'</div>'+reviews.map(post=>
        btn('<b>'+esc(author(post.who))+'</b><span>'+esc(post.text)+'</span>'+icon('comment'),command('comments',post.id),'review-line')).join('')+'</section>'
  }
  function mealAction(meal) {
    const choices=meal.items.filter(i=>publicDish(i.dish))
    if(!choices.length)return ''
    return btn(icon('edit')+t('写短评到发现','Review on Discover'),
      jump('F02',choices.length===1?{dish:choices[0].dish}:{meal:meal.id}),'meal-review')
  }
  function chooseDish(p) {
    const ids = new Set(Object.keys(state.drafts).filter(id=>!p.meal && hasDraft(state.drafts[id])))
    for(const m of s.meals) {
      if(p.meal && p.meal!==m.id)continue
      for(const i of m.items)if(publicDish(i.dish))ids.add(i.dish)
    }
    const items = [...ids].map(publicDish).filter(Boolean)
    const list = p.venue ? sampleDishes.filter(d=>d.store===p.venue) : items
    const rows = list.map(d=>btn(pic(d.img)+'<span class="grow">'+esc(name(d))+
      '<small>'+esc(name(store(d.store)))+'</small></span>'+
      (hasDraft(state.drafts[d.id])?'<small>'+t('草稿','Draft')+'</small>':'')+icon('next'),
      jump('F02',{dish:d.id}),'line')).join('')
    const venues=sampleStores.filter(v=>sampleDishes.some(d=>d.store===v.id))
    return title(t('写短评','Write a review')) +
      (rows?'<h2>'+esc(p.venue?name(store(p.venue)):t('选一道吃过的菜','Choose a dish you tried'))+'</h2>'+rows:'') +
      (p.venue||p.meal?'':'<h2 class="other-places">'+t('按餐厅选菜','Choose by restaurant')+'</h2>'+
        venues.map(v=>line(name(v),jump('F02',{venue:v.id}),'food')).join(''))
  }
  const hasDraft = d => !!(d && (d.text.trim() || d.photos.length || d.again))
  function composer(p) {
    const d=publicDish(p.dish)
    if(!d)return chooseDish(p)
    const draft=state.drafts[d.id] ??= {text:'',photos:[],again:''}
    const label=t('短评内容','Review text')
    return title(t('写短评','Write a review'))+`
      <section class="compose-body" data-motion-key="compose-${d.id}">
        <div class="row">${pic(d.img)}<div class="grow"><h2>${esc(name(d))}</h2><small>${esc(name(store(d.store)))}</small></div></div>
        <textarea aria-label="${label}" maxlength="800" placeholder="${t('味道怎么样？下次还会点吗？','How was it? Would you order it again?')}" oninput="community.edit(this)">${esc(draft.text)}</textarea>
        <div class="review-photos">${draft.photos.map((src,i)=>'<div>'+pic(esc(src))+
          ib('close',t('移除照片 ','Remove photo ')+(i+1),command('removePhoto',i))+'</div>').join('')}
          ${draft.photos.length<6?`<label class="photo-input">${icon('camera')}${t('添加照片','Add photos')}
            <input type="file" accept="image/*" multiple onchange="community.addPhotos(this)" ${p.reading?'disabled':''}></label>`:''}
        </div>
        <div class="chips">${[['yes',t('想再点','Order again')],['no',t('不再点','Skip next time')]].map(([k,l])=>
          toggle(l,'verdict',k,draft.again===k,'chip')).join('')}</div>
        <p class="muted">${t('仅发布菜名、门店和你在这里添加的内容。私人手记不会分享。','Only the dish, venue and what you add here are shared. Private notes stay private.')}</p>
      </section>
      <div class="sticky review-dock">
        <button class="plain" onclick="community.discard()">${t('放弃','Discard')}</button>
        <button class="primary grow" id="post-review" onclick="community.publish()" ${p.reading||!draft.text.trim()?'disabled':''}>
        ${p.reading?t('读取照片…','Reading photos…'):t('发布到发现','Post to Discover')}</button>
      </div>`
  }
  const draftNow=()=>state.drafts[current().p.dish]
  function edit(el) {
    draftNow().text=el.value
    document.getElementById('post-review').disabled=!!current().p.reading||!el.value.trim()
    save()
  }
  function verdict(key) {
    const d=draftNow()
    d.again=d.again===key?'':key
    render()
  }
  async function addPhotos(input) {
    const entry=current(), d=draftNow(), files=[...input.files]
    if(!files.length||entry.p.reading)return
    entry.p.reading=true
    render()
    try {
      clearNotice()
      const room=6-d.photos.length
      for(const file of files.slice(0,room)) {
        const photo=await localPhoto(file,960)
        if(current()!==entry)return
        d.photos.push(photo)
      }
      if(files.length>room)toast(t('每条短评最多 6 张照片','Up to 6 photos per review'))
    } catch {
      if(current()===entry)toast(t('无法读取照片，请重新选择','Could not open photo. Try another.'))
    } finally {
      entry.p.reading=false
      if(current()===entry)render()
    }
  }
  function removePhoto(i) {
    const draft=draftNow()
    if(current().p.reading)return
    const [photo]=draft.photos.splice(i,1)
    render()
    toast(t('已移除照片','Photo removed'),()=>{draft.photos.splice(i,0,photo);render()})
  }
  function discard() {
    if(hasDraft(draftNow())&&!confirm(t('放弃这条短评草稿？','Discard this review draft?')))return
    delete state.drafts[current().p.dish]
    back()
  }
  function publish() {
    const id=current().p.dish, draft=draftNow()
    if(current().p.reading || !publicDish(id) || !draft?.text.trim())return
    const post={id:uid(),who:'self',created:Date.now(),dish:id,text:draft.text.trim(),
      photos:[...draft.photos],again:draft.again}
    state.posts.unshift(post)
    delete state.drafts[id]
    if(!save()){
      state.posts.shift()
      state.drafts[id]=draft
      return
    }
    root('F01',{following:false})
    toast(t('已发布到本机发现页','Posted to Discover on this device'))
  }
  pages.F01=feed
  pages.F02=composer
  return {track,restorePhotos,follow,comments,removeComment,manage,switchFeed,log,dishContext,mealAction,
    like:id=>flip(state.likes,id),want:id=>favorite('dish',id),edit,verdict,addPhotos,removePhoto,discard,publish}
})()
