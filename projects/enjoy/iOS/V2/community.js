// Feed content is device-local. Published reviews never reference a private meal object.
const community = (() => {
  const state = s.community ??= {posts:[], follows:[], likes:[], comments:{}, drafts:{}}
  const people = () => ({an:t('阿南','An'), tong:t('小桐','Tong'), kai:'Kai'})
  const publicDish = id => sampleDishes.find(d => d.id === id)
  // A review can reference a catalogue dish, never a private menu or its notes.
  const mealDishes = meal => [...new Set((meal?.items || []).filter(i=>!i.skip)
    .map(i=>dish(i.dish)?.publicDish || i.dish))].map(publicDish).filter(Boolean)
  const visits = () => [...s.meals].sort((a,b)=>
    (b.date+(b.time||'')).localeCompare(a.date+(a.time||'')))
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
  const morePicks = () => [
    {id:'orchard',who:'tong',dish:'din-dumpling',again:'yes',
      text:t('第一笼上来就分完了。小笼包配姜丝和醋，牛肉面两个人分一碗。','The first basket vanished. We had the dumplings with ginger and vinegar and split the noodles.'),
      photos:['dumpling','beefnoodle'],companions:[null,'din-beef']},
    {id:'katong-satay',who:'kai',dish:'branch-satay',
      text:t('下雨躲进来，点了四串沙爹。花生酱很浓，黄瓜蘸着也好吃。','Stopped in for four skewers when it started raining. Even the cucumber was great with the peanut sauce.'),
      photos:['satay']},
    {id:'rendang',who:'tong',dish:'coconut-rendang',again:'yes',
      text:t('牛肉炖得很软，辣味慢慢才上来。下次想再配一份椰浆饭。','Tender beef with a slow heat. Next time I’ll have it with coconut rice.'),
      photos:['rendang'],replies:[['kai',t('我喜欢拌饭吃，酱汁一点都不剩。','I mix the sauce into the rice to get the last drop.')]]},
  ]
  const all = () => [...state.posts,...picks(),...(rehearsal ? morePicks() : [])]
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
  function gallery(post) {
    const urls = images(post)
    if (!urls.length) return ''
    return `<div class="feed-media">
      <div class="feed-slides" data-post="${esc(post.id)}" onscroll="community.track(this)">
        ${urls.map((src,i) => {
          const extra = publicDish(post.companions?.[i])
          const caption = extra ? btn(t('同桌 · ','Also ordered · ')+esc(name(extra))+icon('next'),
            jump('D03',{store:extra.store,dish:extra.id}),'feed-related') : ''
          const label = post.who==='self' ? '' : '<span class="feed-origin">'+t('菜式示意','Illustration')+'</span>'
          return '<div class="feed-slide">'+mn.photo(src,name(extra || publicDish(post.dish))+' · '+(i+1),
            'feed-open','feed-image')+label+caption+'</div>'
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
  function card(post,latest) {
    const d = publicDish(post.dish)
    if (!d) return ''
    const v = store(d.store), mine = post.who === 'self'
    const open = jump('D03',{store:d.store,dish:d.id})
    const follow = state.follows.includes(post.who), saved = s.favDishes.includes(d.id)
    const count = (post.replies?.length || 0)+(state.comments[post.id]?.length || 0)
    const person = author(post.who)
    const price = d.price == null ? '' : '<span class="feed-price">'+esc(displayPrice(d))+
      enjoyRates.hint(d.price,v.currency,{unit:priceUnit(d)})+'</span>'
    const tried = latest.get(d.id)
    return `<article class="feed-post" data-motion-key="post-${esc(post.id)}">
      <div class="feed-by row"><span aria-hidden="true" class="face face-${post.who}">${esc(s.lang === 'en' ? person[0] : person.slice(-1))}</span>
        <div class="grow"><b>${esc(person)}</b><small>${esc((mine ? t('仅本机 · ','On device · ') : t('样本短评 · ','Sample review · '))+(shortDate(post) || v.area.split(' · ')[s.lang==='en'?1:0]))}</small></div>
        ${mine ? ib('more',t('管理短评','Manage review'),command('manage',post.id)) :
          toggle(follow?t('已关注','Following'):t('关注','Follow'),'follow',post.who,follow,'feed-follow')}
      </div>
      ${gallery(post)}
      <div class="feed-dish between">${btn(esc(name(d)),open,'plain')}${price}
        ${post.again ? '<span class="verdict">'+(post.again==='yes'?t('想再点','Order again'):t('不再点','Skip next time'))+'</span>' : ''}</div>
      <p>${esc(post.text)}</p>
      ${btn(icon('map')+esc(name(v))+icon('next'),jump('D01',{store:v.id}),'feed-venue')}
      <div class="feed-actions row">
        ${toggle(icon('heart')+t('赞','Like'),'like',post.id,state.likes.includes(post.id),'feed-like')}
        ${btn(icon('comment')+t('评论','Reply')+(count?' '+count:''),command('comments',post.id))}
        ${!mine ? tried ? btn(t('我也评','Review'),jump('F02',{dish:d.id,meal:tried.id}),'also-tried')
          : btn(t('也吃过','Tried it'),command('log',d.id),'also-tried') : ''}
        ${toggle(icon('list')+(saved?t('已收藏','Saved'):t('想吃','Save')),'want',d.id,saved,'feed-save')}
        ${ib('share',t('分享短评','Share review'),jump('P01',{kind:'review',id:post.id}),'feed-share')}
      </div>
    </article>`
  }
  function feed(p) {
    const latest = new Map()
    for (const meal of visits()) for (const d of mealDishes(meal))
      if (!latest.has(d.id)) latest.set(d.id,meal)
    const following = !!p.following
    const items = all().filter(post => !following || state.follows.includes(post.who))
    return `<header class="feed-head">
      <h1>${t('发现','Discover')}</h1>
      ${btn(icon('edit')+t('写短评','Review'),"go('F02')",'plain compose-entry')}
      <div class="feed-switch">
        ${[t('推荐','For you'),t('关注','Following')].map((l,i)=>
          `<button aria-pressed="${following===!!i}" onclick="community.switchFeed(${i})">${l}</button>`).join('')}
      </div></header>` +
      (items.length ? items.map(post=>card(post,latest)).join('') :
        '<section class="first-meal">'+icon('people')+'<h2>'+t('关注喜欢的人，在这里看他们吃了什么','Follow people to see their dishes here')+'</h2>'+
          btn(t('去看推荐','Browse picks'),'community.switchFeed(0)','primary')+'</section>')
  }
  function switchFeed(i) {
    const p = current().p
    if (!!p.following === !!i) return scrollTo(0,0)
    p.positions ??= {}
    p.positions[Number(!!p.following)] = scrollY
    p.following=!!i
    render(current().p.positions[i] || 0)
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
      const origin=s.reviewOrigins?.[id]
      if(origin)delete s.reviewOrigins[id]
      const replies=state.comments[id], liked=state.likes.includes(id)
      delete state.comments[id]
      state.likes=state.likes.filter(k=>k!==id)
      if (!save()) {
        state.posts.splice(index,0,post)
        if(origin)s.reviewOrigins[id]=origin
        if(replies)state.comments[id]=replies
        if(liked)state.likes.push(id)
        toast(t('撤回失败，请稍后重试','Could not withdraw. Try again.'))
        return
      }
      render()
      toast(t('短评已撤回，用餐记录保留','Review removed. Meal kept.'),()=>{
        state.posts.splice(index,0,post)
        if(origin)s.reviewOrigins[id]=origin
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
    if(!picker.open){
      picker.showModal()
      input.focus({preventScroll:true})
    }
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
    const logged=visits().find(m=>mealDishes(m).some(x=>x.id===d.id))
    const action=logged ? jump('F02',{dish:d.id,meal:logged.id}) : command('log',d.id)
    const label=logged?t('写短评','Write a review'):t('也吃过这道菜？','Tried this dish?')
    return '<section class="dish-reviews"><div class="between"><h3>'+t('本机短评','Local reviews')+'</h3>'+
      btn(label,action,'plain')+'</div>'+reviews.map(post=>
        btn('<b>'+esc(author(post.who))+'</b><span>'+esc(post.text)+'</span>'+icon('comment'),command('comments',post.id),'review-line')).join('')+'</section>'
  }
  const hasDraft = d => !!(d && (d.text.trim() || d.photos.length || d.again))
  const keyFor = p => p.meal ? JSON.stringify([p.meal,p.dish]) : p.dish
  const mealKey = (meal,d) => keyFor({meal:meal.id,dish:d.id})
  const reviewed = (meal,d) => state.posts.some(post=>s.reviewOrigins?.[post.id]===meal.id && post.dish===d.id)
  function mealParams(meal) {
    const dishes = mealDishes(meal)
    const first = dishes.find(d=>hasDraft(state.drafts[mealKey(meal,d)])) ||
      dishes.find(d=>!reviewed(meal,d)) || dishes[0]
    return first && {meal:meal.id,dish:first.id}
  }
  function mealAction(meal) {
    const params = mealParams(meal)
    if(!params)return ''
    const done = mealDishes(meal).filter(d=>reviewed(meal,d)).length
    return btn(icon('edit')+t('写短评到发现','Review on Discover') +
      (done ? '<small>'+t('已评 ','Reviewed ')+done+' / '+mealDishes(meal).length+'</small>' : '') +icon('next'),
      jump('F02',params),'meal-review')
  }
  function chooseDish(p) {
    const loose = Object.keys(state.drafts).filter(id=>publicDish(id)&&hasDraft(state.drafts[id]))
    const dishRow = d=>btn(pic(d.img)+'<span class="grow">'+esc(name(d))+
      '<small>'+esc(name(store(d.store)))+'</small></span>'+icon('next'),jump('F02',{dish:d.id}),'line')
    if(p.venue)return title(name(store(p.venue)))+sampleDishes.filter(d=>d.store===p.venue).map(dishRow).join('')
    const rows = visits().map(m=>{
      const params=mealParams(m)
      if(!params)return ''
      const dishes=mealDishes(m)
      const pending=hasDraft(state.drafts[keyFor(params)])
      const done=dishes.filter(d=>reviewed(m,d)).length
      const label=pending?t('草稿','Draft'):done?t('已评 ','Reviewed ')+done+'/'+dishes.length:''
      return btn(pic(dishes[0].img)+
        '<span class="grow"><small>'+esc([m.date,m.time].filter(Boolean).join(' · '))+'</small>'+
        '<b>'+esc(name(store(dishes[0].store)))+'</b><span>'+esc(dishes.map(name).join(t('、',', ')))+'</span></span>'+
        (label?'<small class="review-state">'+label+'</small>':'')+icon('next'),jump('F02',params),'line visit-review')
    }).join('')
    const venues=sampleStores.filter(v=>sampleDishes.some(d=>d.store===v.id))
    return title(t('写短评','Write a review')) +
      (loose.length?'<h2>'+t('草稿','Drafts')+'</h2>'+loose.map(id=>dishRow(publicDish(id))).join(''):'')+
      (rows?'<h2 class="visit-title">'+t('想写哪一顿？','Which meal?')+'</h2>'+rows:
        '<section class="first-meal">'+icon('food')+'<h2>'+t('还没有可评价的用餐记录','No meals to review yet')+'</h2>'+
        btn(t('记一顿','Log a meal'),jump('S02',{}),'primary')+'</section>')+
      '<details class="other-places"><summary>'+t('从其他餐厅选菜','Find another dish by restaurant')+'</summary>'+
        venues.map(v=>line(name(v),jump('F02',{venue:v.id}),'food')).join('')+'</details>'
  }
  function changeDish(id) {
    const p=current().p
    if(p.reading || id===p.dish)return
    p.dish=id
    clearNotice()
    render(0)
    const selected=document.querySelector('.review-choice[aria-pressed=true]')
    selected?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function composer(p) {
    const meal=s.meals.find(m=>m.id===p.meal)
    const dishes=mealDishes(meal)
    const d=publicDish(p.dish)
    if(!d || (p.meal && !dishes.some(x=>x.id===d.id)))return chooseDish(p)
    const draft=state.drafts[keyFor(p)] ??= {text:'',photos:[],again:''}
    const photo = visitPhoto(p)
    const alternatives=dishes.length>1 ? '<div class="review-dishes">'+dishes.map(x=>
      toggle(pic(x.img)+esc(name(x))+(hasDraft(state.drafts[mealKey(meal,x)]) && x!==d ? ' · '+t('草稿','Draft'):
        reviewed(meal,x)?' · '+t('已评','Reviewed'):''),'changeDish',x.id,x.id===d.id,'review-choice')).join('')+'</div>' : ''
    const label=t('短评内容','Review text')
    return title(t('写短评','Write a review'))+`
      <section class="compose-body" data-motion-key="compose-${d.id}">
        <div class="review-origin row">${alternatives?'':pic(d.img)}<div class="grow"><h2>${esc(alternatives?name(store(d.store)):name(d))}</h2>
          <small>${esc([alternatives?'':name(store(d.store)),meal?.date,meal?.time].filter(Boolean).join(' · '))}</small></div></div>
        ${alternatives}
        <div class="review-paper"><textarea aria-label="${label}" maxlength="800" placeholder="${t('味道怎么样？下次还会点吗？','How was it? Would you order it again?')}" oninput="community.edit(this)">${esc(draft.text)}</textarea>
        <div class="review-photos">${draft.photos.map((src,i)=>'<div>'+mn.photo(src,t('短评照片 ','Review photo ')+(i+1))+
          ib('close',t('移除照片 ','Remove photo ')+(i+1),command('removePhoto',i))+'</div>').join('')}
          ${draft.photos.length<6 ? rehearsal ? btn(icon('camera')+t('添加照片','Add photos'),'community.pickPhoto()','photo-input') : `<label class="photo-input">${icon('camera')}${t('添加照片','Add photos')}
            <input type="file" accept="image/*" multiple onchange="community.addPhotos(this)" ${p.reading?'disabled':''}></label>`:''}
        </div>
        </div>
        ${photo && !draft.photos.includes(photo) && draft.photos.length<6 ?
          btn(pic(photo)+t('使用这顿的照片','Use meal photo')+icon('plus'),'community.usePhoto()','use-meal-photo'):''}
        <div class="chips">${[['yes',t('想再点','Order again')],['no',t('不再点','Skip next time')]].map(([k,l])=>
          toggle(l,'verdict',k,draft.again===k,'chip')).join('')}</div>
        <p class="muted">${t('短评仅在本机可见，不会带入私人手记。','Reviews stay on this device. Private notes are excluded.')}</p>
      </section>
      <div class="sticky review-dock">
        <button class="plain" onclick="community.discard()">${t('放弃','Discard')}</button>
        <button class="primary grow" id="post-review" onclick="community.publish()" ${p.reading||!draft.text.trim()?'disabled':''}>
        ${p.reading?t('读取照片…','Reading photos…'):t('存到发现','Save to Discover')}</button>
      </div>`
  }
  const draftNow=()=>state.drafts[keyFor(current().p)]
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
  // A private photo is not attached until explicitly selected.
  function visitPhoto(p) {
    const meal=s.meals.find(m=>m.id===p.meal)
    if(!meal)return
    const item=meal.items.find(i=>(dish(i.dish)?.publicDish || i.dish)===p.dish)
    return item?.photo || meal.photo
  }
  function usePhoto() {
    const draft=draftNow(), src=visitPhoto(current().p)
    if(current().p.reading || !src || draft.photos.length>=6 || draft.photos.includes(src))return
    draft.photos.push(src)
    render()
  }
  function pickPhoto() {
    const draft = draftNow()
    rehearsal.pickPhoto(src => {
      if (draft.photos.length < 6) draft.photos.push(src)
      render()
    })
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
    delete state.drafts[keyFor(current().p)]
    back()
  }
  function publish() {
    const id=current().p.dish, draft=draftNow()
    if(current().p.reading || !publicDish(id) || !draft?.text.trim())return
    const post={id:uid(),who:'self',created:Date.now(),dish:id,text:draft.text.trim(),
      photos:[...draft.photos],again:draft.again}
    state.posts.unshift(post)
    const key=keyFor(current().p)
    delete state.drafts[key]
    const meal=s.meals.find(m=>m.id===current().p.meal)
    if(meal) (s.reviewOrigins ??= {})[post.id]=meal.id
    // Do not infer a private preference for another visit or an ambiguous variant.
    const matches=meal?.items.filter(i=>(dish(i.dish)?.publicDish || i.dish)===id) || []
    const item=matches.length===1 && !matches[0].again && draft.again ? matches[0] : null
    const previous=item?.again
    if(item)item.again=draft.again
    if(!save()){
      if(item)item.again=previous
      if(s.reviewOrigins)delete s.reviewOrigins[post.id]
      state.posts.shift()
      state.drafts[key]=draft
      return
    }
    root('F01',{following:false},0)
    toast(t('短评已存到本机','Review saved on this device'))
  }
  pages.F01=feed
  pages.F02=composer
  function reviewShare(id) {
    const post=get(id), d=publicDish(post?.dish)
    if(!post || !d)return
    return {heading:name(d),lines:[name(store(d.store)),post.who==='self'?post.text:t('样本短评 · ','Sample review · ')+author(post.who)+' · '+post.text],photo:images(post)[0],source:post.who==='self'?'':t('菜式示意','Illustration')}
  }
  return {mealParams,reviewShare,changeDish,track,restorePhotos,follow,comments,removeComment,manage,switchFeed,log,dishContext,mealAction,
    like:id=>flip(state.likes,id),want:id=>favorite('dish',id),edit,verdict,addPhotos,usePhoto,pickPhoto,removePhoto,discard,publish}
})()
