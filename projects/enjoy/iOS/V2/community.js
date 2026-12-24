// Local reviews and downloaded public posts have different ownership and
// persistence. Private meals are never submitted as post objects.
const community = (() => {
  const state = s.community ??= {posts:[], follows:[], likes:[], comments:{}, drafts:{}}
  const people = () => ({an:t('阿南','An'), tong:t('小桐','Tong'), kai:'Kai'})
  const publicDish = id => sgGuide.find(id)
  // A review can reference a catalogue dish, never a private menu or its notes.
  const mealDishes = meal => [...new Set((meal?.items || []).filter(i=>!i.skip)
    .map(i=>dish(i.dish)?.publicDish || i.dish))].map(publicDish).filter(Boolean)
  const visits = () => [...s.meals].sort((a,b)=>
    (b.date+(b.time||'')).localeCompare(a.date+(a.time||'')))
  function author(id){
    if(publicReviews.isUser(id))return publicReviews.name(id)||t('食友','Diner')
    const profile=rehearsal?.profiles[id]
    return id==='self'?t('我','Me'):profile?t(profile[0],profile[1]):people()[id]
  }
  function avatar(id){
    const cover=rehearsal?.profiles[id]&&'social-'+id
    const person=author(id)||t('食友','Diner')
    return '<span aria-hidden="true" class="face face-'+esc(id)+'">'+
      (cover?pic('images/'+cover+'.jpg','profile-photo'):esc(s.lang==='en'?person[0]:person.slice(-1)))+'</span>'
  }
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
  // Sample posts belong to the rehearsal. Keep older followed authors and
  // conversations accessible to users who already interacted with them.
  function all() {
    const samples=rehearsal ? rehearsal.reviews() :
      picks().filter(post=>state.follows.includes(post.who) || state.likes.includes(post.id) ||
        state.comments[post.id]?.length || sgGuide.venues.includes(store(publicDish(post.dish)?.store)))
    return state.posts.concat(samples)
  }
  const get = id => publicReviews.post(id)||all().find(post => post.id === id)
  const images = p => p.remote ? publicReviews.images(p) : p.who === 'self' || p.publicPreview || rehearsal ? p.photos : p.photos.map((key,i) => publicDish(p.companions?.[i] || p.dish)?.img || '../sg-' + key + '.jpg')
  const shortDate = p => p.created ? new Date(p.created).toLocaleDateString(t('zh-CN','en-GB'),{month:'short',day:'numeric'}) : ''
  function postedAt(post){
    const minutes=Math.max(1,Math.floor((Date.now()-post.created)/60000))
    if(minutes<60)return t(minutes+' 分钟前',minutes+'m ago')
    if(minutes<1440)return t(Math.floor(minutes/60)+' 小时前',Math.floor(minutes/60)+'h ago')
    if(minutes<10080)return t(Math.floor(minutes/1440)+' 天前',Math.floor(minutes/1440)+'d ago')
    return shortDate(post)
  }
  const drafts = new Map()
  const command = (fn,id) => 'community.' + fn + '(' + arg(id) + ')'
  const toggle = (label,fn,id,on,cls) =>
    `<button class="${cls}" aria-pressed="${on}" onclick="${esc(command(fn,id))}">${label}</button>`
  function flip(list,key) {
    const i = list.indexOf(key)
    if (i < 0) list.push(key)
    else list.splice(i,1)
    render()
  }
  function gallery(post,preview,detail){
    const urls=images(post)
    if(!urls.length)return ''
    if(preview)return '<div class="feed-media"><div class="feed-slides">'+urls.map(src=>
      '<div class="feed-slide">'+pic(src,'feed-image')+'</div>').join('')+'</div></div>'
    const photos=detail?urls:urls.slice(0,9)
    const cols=photos.length===1?1:[2,4].includes(photos.length)?2:3
    const total=urls.length
    const tiles=photos.map((src,i)=>{
      if(detail)return mn.photo(src,t('帖子照片 ','Post photo ')+(i+1),'feed-open','feed-image')
      const more=i===8&&total>9?'<span class="post-more" aria-hidden="true">+'+(total-9)+'</span>':''
      return '<span class="post-tile">'+pic(src,'feed-image')+more+'</span>'
    }).join('')
    const attrs='class="post-grid" data-cols="'+cols+'" data-post="'+esc(post.id)+'"'
    if(detail)return '<div '+attrs+(total>3&&total%3===1&&cols===3?' data-lead':'')+'>'+tiles+'</div>'
    return '<button type="button" '+attrs+' aria-label="'+esc(t('查看帖子，共 '+total+' 张照片','Open post, '+total+' photos'))+
      '" onclick="'+esc(jump('F03',{post:post.id}))+'">'+tiles+'</button>'
  }
  function card(post,latest,preview=false,detail=false) {
    const d = publicDish(post.dish)
    if (!d) return ''
    const v = store(d.store), mine = post.remote?publicReviews.own(post.who):post.who==='self'
    const open = detail?jump('D03',{store:d.store,dish:d.id}):jump('F03',{post:post.id})
    const follow = (post.remote?publicReviews.following:state.follows).includes(post.who), saved = s.favDishes.includes(d.id)
    const count = (post.replies?.length || 0)+(post.remote?0:state.comments[post.id]?.length || 0)
    const person = author(post.who)
    const price = d.price == null ? '' : '<span class="feed-price">'+esc(displayPrice(d))+
      enjoyRates.hint(d.price,v.currency,{unit:priceUnit(d)})+'</span>'
    const tried = latest.get(d.id)
    const byline=post.remote?postedAt(post):post.publicPreview?t('公开预览','Public preview'):mine?[window.enjoyPreviewBar?t('本次演示','This demo'):t('仅本机','On device'),shortDate(post)].filter(Boolean).join(' · '):
      rehearsal?postedAt(post):t('样本短评','Sample review')
    const liked=post.remote?post.liked:state.likes.includes(post.id)
    const likes=(post.likes||0)+(post.remote?0:Number(liked))
    const area=v.area?.split(' · ')[s.lang==='en'?1:0]
    const location=[name(v),area&&!name(v).includes(area)?area:''].filter(Boolean).join(' · ')
    const sameAuthor=current().id==='F04'&&current().p.author===post.who
    const profile=sameAuthor?'':post.remote?'<button class="open-author" aria-label="'+esc(t('查看 '+person+' 的短评','Reviews by '+person))+
      '" onclick="'+esc(jump('F04',{author:post.who}))+'">'+avatar(post.who)+'</button>':avatar(post.who)
    const enter=preview||detail?'':` onclick="if(!event.target.closest('button'))community.readPost(this)" data-id="${esc(post.id)}"`
    return `<article class="feed-post"${enter} data-motion-key="post-${esc(post.id)}">
      <div class="feed-by row">${profile}
        <div class="grow feed-author">${sameAuthor?'':'<b>'+esc(person)+'</b>'}<small${rehearsal&&!mine?' data-figure-mode="blur"':''}>${esc(byline)}</small>
          ${detail?'':'<div class="post-location">'+esc(location)+'</div>'}
        </div>
        ${preview?'':mine ? ib('more',t('管理短评','Manage review'),command('manage',post.id)) :sameAuthor?'':
          toggle((follow?icon('check'):icon('plus'))+(follow?t('已关注','Following'):t('关注','Follow')),'follow',post.who,follow,'feed-follow')}
      </div>
      ${preview?gallery(post,true):''}
      <div class="feed-dish between">${preview?'<b>'+esc(name(d))+'</b>':btn(esc(name(d)),open,'plain')}${price}
        ${post.again ? '<span class="verdict">'+(post.again==='yes'?t('想再点','Order again'):t('不再点','Skip next time'))+'</span>' : ''}</div>
      <p>${esc(post.text)}</p>
      ${detail?'<div class="post-place">'+line(name(v),jump('D01',{store:v.id}),'food',v.address||area)+'</div>':''}
      ${preview?'':gallery(post,false,detail)}
      ${preview?'':`<div class="feed-actions row">
        ${toggle(icon('heart')+'<span class="visually-hidden">'+t('赞','Like')+'</span> <span class="reaction-count" data-figure-key="likes-'+esc(post.id)+'">'+(likes||'')+'</span>','like',post.id,liked,'feed-like')}
        ${btn(icon('comment')+'<span class="visually-hidden">'+t('评论','Reply')+'</span> <span class="reaction-count" data-figure-key="replies-'+esc(post.id)+'">'+(count||'')+'</span>',command('comments',post.id))}
        ${post.remote&&!mine?ib('more',t('更多操作','More actions'),command('manage',post.id)):''}
        ${!mine ? tried ? btn(t('我也评','Review'),jump('F02',{dish:d.id,meal:tried.id}),'also-tried')
          : btn(t('也吃过','Tried it'),command('log',d.id),'also-tried') : ''}
        ${toggle(icon('list')+(saved?t('已收藏','Saved'):t('想吃','Save')),'want',d.id,saved,'feed-save')}
      </div>`}
    </article>`
  }
  function readPost(el){go('F03',{post:el.dataset.id})}
  function detail(p){
    const post=get(p.post)
    const header=title(t('帖子详情','Post'))
    if(!post||!publicDish(post.dish)){
      if(publicReviews.enabled&&publicReviews.isPost(p.post))
        return header+empty(publicReviews.problem||t('正在读取短评…','Loading review…'))+
          (publicReviews.problem?btn(t('重试','Retry'),'publicReviews.retry()','plain'):'')
      return header+empty(t('这条短评已撤回','This review was withdrawn'))
    }
    const latest=new Map([[post.dish,visits().find(m=>mealDishes(m).some(d=>d.id===post.dish))]])
    const rows=replies(post)
    return header+'<section class="post-detail">'+card(post,latest,false,true)+
      '<section class="post-thread"><h2>'+t('评论','Comments')+' · '+rows.length+'</h2>'+
      '<div class="comment-rows">'+replyList(post,rows,false)+'</div>'+
      btn(icon('comment')+t('写评论…','Write a comment…'),command('comments',post.id),'post-reply')+'</section></section>'
  }
  // When nobody has posted yet, lead with actual catalogue entries. These
  // are dishes, never reviews attributed to a fictitious person.
  function directoryPicks() {
    const choices=[], seen=new Set()
    const candidates=sgGuide.venues.filter(v=>v.guide&&v.img&&!v.highlights&&(!s.offline||locallyAvailable(v.id)))
    const budget=usualBudget()
    for (const v of candidates) {
      if(seen.has(v.brand)||journal.placeAffinity(v)<0)continue
      const rows=sgGuide.rows(v.id)
      const d=rows.find(d=>d.img&&d.price>0&&!d.soldOut&&d.signature&&!dishConflict(null,d))||
        rows.find(d=>d.img&&d.price>0&&!d.soldOut&&!dishConflict(null,d)&&
          ['主食','主菜','面食','海鲜','点心','寿司','吐司'].includes(d.category))
      if(!d)continue
      choices.push({v,d})
      seen.add(v.brand)
      if(choices.length>=16)break
    }
    if(budget)choices.sort((a,b)=>Number(b.d.price<=budget)-Number(a.d.price<=budget))
    const label=t('今日选菜','On the menu')
    return '<section class="catalog-tastes"><header><h2>'+label+'</h2>'+
      btn(t('全部餐厅','All restaurants')+icon('next'),"go('H04',{all:true})",'plain')+'</header>'+
      (s.profile.avoid?'<p class="muted">'+t('按菜名初筛，请向店员核对配料。','Check ingredients with the restaurant.')+'</p>':'')+
      '<div class="taste-grid">'+choices.slice(0,8).map(({v,d:row})=>{
        const d=sgGuide.atVenue(v.id,row),art=menuPhoto(d)
        return '<article class="catalog-taste" data-motion-key="pick-'+esc(d.id)+'">'+
          btn('<div class="catalog-taste-photo">'+pic(art?.src||v.img,'')+
          '<small>'+t('AI 示意图','AI illustration')+'</small></div>'+
          '<div class="catalog-taste-copy"><strong>'+esc(name(d))+'</strong><span>'+esc(name(v))+'</span>'+
          '<b>'+esc(displayPrice(d))+'</b></div>',jump('D01',{store:v.id,featured:[d.token]}),'catalog-taste-open')+
          ib('heart',s.favStores.includes(v.id)?t('取消收藏 ','Unsave ')+name(v):t('收藏 ','Save ')+name(v),
            "favorite('store',"+arg(v.id)+")",'catalog-heart'+(s.favStores.includes(v.id)?' active':''))+'</article>'
      }).join('')+'</div>'+
      btn(t('写下第一篇短评','Write a review'),"go('F02')",'plain catalog-write')+'</section>'
  }
  function feed(p) {
    const latest = new Map()
    for (const meal of visits()) for (const d of mealDishes(meal))
      if (!latest.has(d.id)) latest.set(d.id,meal)
    const remote=publicReviews.posts()
    const mine=!!p.mine&&!!publicReviews.me
    const posts=mine?remote.filter(row=>publicReviews.own(row.who)):[...remote,...all()]
    const canFollow=!!p.following||posts.some(post=>post.who!=='self'&&!publicReviews.own(post.who))||state.follows.length>0||publicReviews.following.length>0
    const following=!!p.following&&canFollow&&!mine
    const items=posts.filter(post=>!following||(post.remote?publicReviews.following:state.follows).includes(post.who))
    const write="go('F02')"
    const header='<header class="feed-head"><h1>'+t('发现','Discover')+'</h1>'+
      ib('search',t('搜索餐厅','Search restaurants'),"openSearch()",'feed-search')+
      '<div class="feed-switch" role="group" aria-label="'+t('短评','Reviews')+'">'+
      (mine?btn(t('返回推荐','For you'),'community.switchFeed(0)','plain mine-exit')+'<b>'+t('我的短评','My posts')+'</b>':
        canFollow?[t('推荐','For you'),t('关注','Following')].map((l,i)=>
          `<button aria-pressed="${following===!!i}" onclick="community.switchFeed(${i})">${l}</button>`).join(''):
        '<strong>'+t('发现','Discover')+'</strong>')+'</div>'+
      ib('edit',t('写短评','Review'),write,'compose-entry')+'</header>'
    const empty=following
      ? icon('people')+'<h2>'+(publicReviews.following.length||state.follows.length?
        t('关注的人还没有发布短评','No posts from people you follow yet'):t('还没有关注的人','No follows yet'))+'</h2>'+
        btn(t('去看推荐','Browse picks'),'community.switchFeed(0)','primary')
      : icon('comment')+'<h2>'+t('哪道菜让你念念不忘？','Which dish stayed with you?')+'</h2>'+
        btn(t('写下第一篇短评','Write a review'),write,'primary')
    const catalog=!mine&&!following&&!rehearsal&&s.city==='sg'&&!posts.some(post=>post.who!=='self')
    return header+'<section class="local-reviews">'+publicReviews.toolbar()+(items.length?items.map(post=>card(post,latest)).join(''):
      catalog?'':'<section class="first-meal">'+empty+'</section>')+(catalog?directoryPicks():'')+publicReviews.footer()+'</section>'
  }
  function switchFeed(i) {
    const p=current().p
    if(p.mine){delete p.mine;p.following=false;return render(0)}
    if(!!p.following===!!i)return scrollTo({top:0,behavior:motion.reduce.matches?'instant':'smooth'})
    p.positions ??= {}
    p.positions[Number(!!p.following)]=scrollY
    p.following=!!i
    render(p.positions[i]??0)
  }
  function follow(id) {
    if(publicReviews.isUser(id))return publicReviews.follow(id)
    clearNotice()
    const was = state.follows.includes(id)
    flip(state.follows,id)
    if (was) toast(t('已取消关注','Unfollowed'),()=>{if(!state.follows.includes(id))flip(state.follows,id)})
  }
  function manage(id) {
    if(get(id)?.remote)return publicReviews.manage(id)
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
      if(current().id==='F03')back()
      else render()
      toast(t('短评已撤回，用餐记录保留','Review removed. Meal kept.'),()=>{
        state.posts.splice(index,0,post)
        if(origin)s.reviewOrigins[id]=origin
        if(replies)state.comments[id]=replies
        if(liked)state.likes.push(id)
        render()
      })
    }]])
  }
  const replies=post=>post.remote?post.replies:[...(post.replies||[]),...(state.comments[post.id]||[]).map((text,i)=>['self',text,i])]
  function replyList(post,rows,manage){
    const id=post.id
    return rows.map(([who,text,i])=>'<div class="row">'+avatar(who)+'<p class="grow"><b>'+esc(author(who))+(who===post.who?' · '+t('作者','Author'):'')+'</b>'+esc(text)+'</p>'+
        (manage&&(who==='self'||post.remote&&publicReviews.own(who))?ib('trash',t('删除我的评论','Delete my comment'),'community.removeComment('+arg(id)+','+arg(i)+')'):
          post.remote&&!publicReviews.own(who)?ib('more',t('管理评论','Comment options'),
            'publicReviews.reportOptions('+arg(id)+','+arg(who)+','+arg(i)+')'):'')+'</div>').join('')||empty(t('还没有评论','No comments yet'))
  }
  function comments(id) {
    const post=get(id)
    if(!post)return
    const d=publicDish(post.dish),rows=replies(post)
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
    const previous = picker.querySelector('.discussion h2')?.textContent
    picker.innerHTML=`<div class="discussion">
      <div class="between"><h2>${t('评论','Comments')} · ${rows.length}</h2>${ib('close',t('关闭','Close'),'picker.close()')}</div>
      <div class="comment-source">${pic(esc(images(post)[0]||d.img))}<div><b>${esc(name(d))}</b><small>${esc(author(post.who))} · ${esc(post.text)}</small></div></div>
      <div class="comment-rows" aria-live="polite">${replyList(post,rows,true)}</div>
      <small role="alert" class="reply-error"></small>
      <form class="row"><input aria-label="${t('评论内容','Comment')}" maxlength="500" placeholder="${t('写评论…','Write a comment…')}" autocomplete="off">
        <button class="primary">${t('发送','Send')}</button></form></div>`
    if(previous)figures.change(picker.querySelector('.discussion h2'),previous,'pop')
    const form=picker.querySelector('form'), input=form.querySelector('input'), send=form.querySelector('button')
    input.value=drafts.get(id)||''
    input.oninput=()=>{ delete form.dataset.draft;drafts.set(id,input.value); send.disabled=!input.value.trim() }
    input.oninput()
    form.onsubmit=async e=>{
      e.preventDefault()
      if(!input.value.trim()||send.disabled)return
      if(post.remote){
        if(!publicReviews.me){picker.close();publicReviews.account();return}
        const content=input.value.trim()
        send.disabled=true;input.readOnly=true
        const attempt=form.dataset.draft||(form.dataset.draft=uid())
        try{
          await publicReviews.comment(id,content,attempt)
          drafts.delete(id)
          if(picker.open&&form.isConnected){
            comments(id)
            const list=picker.querySelector('.comment-rows')
            list.scrollTop=list.scrollHeight
          }else if(['F01','F03','F04'].includes(current().id))render()
        }catch(error){
          if(form.isConnected){
            picker.querySelector('.reply-error').textContent=publicReviews.message(error.message)
            input.readOnly=false;send.disabled=false
          }
        }
        return
      }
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
  async function removeComment(id,index) {
    if(!confirm(t('删除这条评论？','Delete this comment?')))return
    if(get(id)?.remote){
      const page=current(),form=picker.querySelector('form')
      try{
        await publicReviews.remove(id,index)
        if(picker.open&&page===current()&&form?.isConnected)comments(id)
        else if(page===current())render()
      }catch(error){
        const el=picker.querySelector('.reply-error')
        if(el)el.textContent=publicReviews.message(error.message)
      }
      return
    }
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
    const reviews=[...publicReviews.posts(),...all()].filter(post=>post.dish===d.id)
    const logged=visits().find(m=>mealDishes(m).some(x=>x.id===d.id))
    const action=logged ? jump('F02',{dish:d.id,meal:logged.id}) : command('log',d.id)
    const label=logged?t('写短评','Write a review'):t('也吃过这道菜？','Tried this dish?')
    const more=publicReviews.enabled?btn(icon('comment')+'<span class="grow">'+t('查看公开短评','View public reviews')+'</span>'+icon('next'),
      jump('F04',{dish:d.id}),'line dish-review-action browse-reviews'):''
    if (!reviews.length) return more+btn(icon(logged?'edit':'star')+'<span class="grow">'+label+'</span>'+icon('next'),action,'line dish-review-action')
    return '<section class="dish-reviews"><div class="between"><h3>'+(reviews.some(x=>x.remote)?t('相关短评','Reviews'):t('本机短评','Local reviews'))+'</h3>'+
      btn(label,action,'plain')+'</div>'+reviews.map(post=>
        btn('<b>'+esc(author(post.who))+'</b><span>'+esc(post.text)+'</span>'+icon('comment'),command('comments',post.id),'review-line')).join('')+more+'</section>'
  }
  const hasDraft = d => !!(d && (d.text.trim() || d.photos.length || d.again))
  const keyFor = p => p.meal ? JSON.stringify([p.meal,p.dish]) : p.dish
  const mealKey = (meal,d) => keyFor({meal:meal.id,dish:d.id})
  // Opening the composer creates an empty entry. Count only drafts that
  // would actually show a draft marker on the review list.
  const reviewDrafts = (library=s) =>
    Object.entries(library.community?.drafts||{}).filter(([,draft])=>hasDraft(draft))
  function draftDetails(key) {
    let mealID, dishID=key
    if (key.startsWith('[')) {
      try { [mealID,dishID]=JSON.parse(key) } catch {}
    }
    const item=publicDish(dishID)
    const visit=s.meals.find(m=>m.id===mealID)
    return [name(item),name(store(item?.store)),visit?.date].filter(Boolean)
  }
  const reviewed = (meal,d) => state.posts.some(post=>s.reviewOrigins?.[post.id]===meal.id && post.dish===d.id) ||
    !!publicReviews.me&&Object.values(s.publicOrigins||{}).some(o=>o?.author===publicReviews.me.id&&o.meal===meal.id&&o.dish===d.id)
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
      (done ? '<small data-figure-mode="pop" data-figure-key="reviewed-'+esc(meal.id)+'">'+
        t('已评 ','Reviewed ')+done+' / '+mealDishes(meal).length+'</small>' : '') +icon('next'),
      jump('F02',params),'meal-review')
  }
  const reviewDish = d=>btn(pic(menuPhoto(d)?.src)+'<span class="grow">'+esc(name(d))+
    '<small>'+esc([d.ambiguousName && d.en!==name(d) && d.en,name(store(d.store)),sgGuide.portion(d).spec].filter(Boolean).join(' · '))+'</small></span>'+icon('next'),
    jump('F02',{dish:d.id}),'line')
  function* reviewMatches(query) {
    const words=query.split(/\s+/)
    const byMenu=new Map()
    // Repeated chain menus share the text search. Materialise only results
    // being shown. Keep branch identity when a user writes about a dish.
    for (const v of sgGuide.venues) {
      const menu=sgGuide.rows(v.id)
      if (!menu.length) continue
      const place=[v.name,v.en,v.address].join(' ').toLowerCase()
      const brand=[v.guide?.zh,v.guide?.en].filter(Boolean).map(x=>x.toLowerCase()).find(key=>query.includes(key))
      const rest=(brand ? query.replace(brand,' ').split(/\s+/) : words).filter(word=>word && !place.includes(word))
      if (!rest.length) yield line(name(v),command('chooseAt',v.id),'food',v.address)
      else {
        if (!byMenu.has(menu)) byMenu.set(menu,new Map())
        const bucket=byMenu.get(menu), key=rest.join(' ')
        if (!bucket.has(key)) bucket.set(key,menu.filter(d=>{
          const value=[d.name,d.en,d.spec,d.category,d.categoryEn].join(' ').toLowerCase()
          return rest.every(word=>value.includes(word))
        }))
        for (const d of bucket.get(key))yield reviewDish(sgGuide.atVenue(v.id,d))
      }
    }
  }
  let results
  function syncReviews(){
    if(results)lazyList.clear(results)
    results=current().id==='F02'&&document.querySelector('#app .review-matches')
    if(!results)return
    const p=current().p,query=(p.reviewQuery||'').trim().toLowerCase()
    document.querySelector('#app .review-history').hidden=!!query
    if(!query)return results.replaceChildren()
    lazyList.fill(results,reviewMatches(query),html=>html,{
      initial:p.reviewLimit||12,dialog:null,progress:n=>p.reviewLimit=n,
      empty:empty(t('没找到这家店或这道菜','No matching places or dishes'))
    })
  }
  function filterReviews(query) {
    if(current().id!=='F02')return
    Object.assign(current().p,{reviewQuery:query,reviewLimit:12})
    if(scrollY)scrollTo(0,0)
    syncReviews()
  }
  function chooseDish(p) {
    const loose = Object.keys(state.drafts).filter(id=>publicDish(id)&&hasDraft(state.drafts[id]))
    if(p.venue)return title(name(store(p.venue)))+resultsPage(menuFor(p.venue),'menuLimit',reviewDish)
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
        (label?'<small class="review-state" data-figure-mode="pop" data-figure-key="reviewed-'+esc(m.id)+'">'+label+'</small>':'')+
        icon('next'),jump('F02',params),'line visit-review')
    }).join('')
    return title(t('写短评','Write a review')) +
      '<label class="review-search">'+icon('search')+'<input type="search" aria-label="'+t('搜索餐厅或菜品','Search restaurants or dishes')+
      '" placeholder="'+t('店名或菜名','Restaurant or dish')+'" value="'+esc(p.reviewQuery || '')+'" oninput="community.filterReviews(this.value)"></label>'+
      '<div class="review-matches"></div><div class="review-history"'+(p.reviewQuery?.trim()?' hidden':'')+'>'+
      (loose.length?'<h2>'+t('草稿','Drafts')+'</h2>'+loose.map(id=>reviewDish(publicDish(id))).join(''):'')+
      (rows?'<h2 class="visit-title">'+t('想写哪一顿？','Which meal?')+'</h2>'+rows:
        '<section class="first-meal">'+cinema.artworkStack('visits')+'<h2>'+t('还没有可评价的用餐记录','No meals to review yet')+'</h2>'+
        btn(t('记一顿','Log a meal'),jump('S02',{}),'primary')+'</section>')+
      '<details class="other-places"><summary>'+t('全部餐厅','All restaurants')+'</summary>'+
        resultsPage(sgGuide.venues.filter(v=>sgGuide.rows(v.id).length),'reviewVenues',
          v=>line(name(v),command('chooseAt',v.id),'food'))+'</details></div>'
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
    const art=menuPhoto(d)
    const alternatives=dishes.length>1 ? '<div class="review-dishes">'+dishes.map(x=>
      toggle((x===d?icon('check'):pic(menuPhoto(x)?.src))+esc(name(x))+(hasDraft(state.drafts[mealKey(meal,x)]) && x!==d ? ' · '+t('草稿','Draft'):
        reviewed(meal,x)?' · '+t('已评','Reviewed'):''),'changeDish',x.id,x.id===d.id,'review-choice')).join('')+'</div>' : ''
    const label=t('短评内容','Review text')
    const publishPublic=!!publicReviews.me&&p.sharingAs===publicReviews.me.id
    const audience=publicReviews.audience(p,d)
    const preview='<button type="button" class="plain review-preview" aria-haspopup="dialog" onclick="community.preview()" '+
      (p.reading||!draft.text.trim()?'disabled':'')+'>'+t('预览','Preview')+'</button>'
    const heading='<h2>'+esc(alternatives?name(store(d.store)):name(d))+'</h2>'
    const info=[alternatives?'':name(store(d.store)),meal?.date,meal?.time].filter(Boolean).join(' · ')
    const origin=art ? '<div class="review-origin poster" data-cover>'+cinema.art(art)+cinema.credit(art)+heading+
      (info?'<div class="poster-meta">'+esc(info)+'</div>':'')+'</div>' :
      '<div class="review-origin">'+heading+'<small>'+esc(info)+'</small></div>'
    return title(t('写短评','Write a review'),preview)+`
      <section class="compose-body" data-motion-key="compose-${d.id}">
        ${origin}
        ${alternatives}
        <div class="review-paper"><textarea aria-label="${label}" maxlength="800" placeholder="${t('味道怎么样？下次还会点吗？','How was it? Would you order it again?')}" oninput="community.edit(this)">${esc(draft.text)}</textarea>
        <div class="review-count" ${draft.text.length<640?'hidden':''}>${draft.text.length} / 800</div>
        <div class="review-photos">${draft.photos.map((src,i)=>'<div>'+mn.photo(src,t('短评照片 ','Review photo ')+(i+1))+
          ib('close',t('移除照片 ','Remove photo ')+(i+1),command('removePhoto',i))+'</div>').join('')}
          ${rehearsal ? btn(icon('camera')+t('添加照片','Add photos'),'community.pickPhoto()','photo-input') : `<label class="photo-input">${icon('camera')}${t('添加照片','Add photos')}
            <input type="file" accept="image/*" multiple onchange="community.addPhotos(this)" ${p.reading?'disabled':''}></label>`}
        </div>
        </div>
        ${photo && !draft.photos.includes(photo) ?
          btn(pic(photo)+t('使用这顿的照片','Use meal photo')+icon('plus'),'community.usePhoto()','use-meal-photo'):''}
        <div class="chips">${[['yes',t('想再点','Order again')],['no',t('不再点','Skip next time')]].map(([k,l])=>
          toggle(l,'verdict',k,draft.again===k,'chip')).join('')}</div>
        ${audience||'<p class="muted">'+(window.enjoyPreviewBar?t('短评和草稿只在本次演示可见，刷新后清空。','Reviews and drafts are cleared when you reload this demo.'):t('短评仅在本机可见，不会带入私人手记。','Reviews stay on this device. Private notes are excluded.'))+'</p>'}
      </section>
      <div class="sticky review-dock">
        <button class="plain" onclick="community.discard()">${t('放弃','Discard')}</button>
        <button class="primary grow" id="post-review" onclick="community.${publishPublic?'preview':'publish'}()" ${p.reading||!draft.text.trim()?'disabled':''}>
        ${p.reading?t('读取照片…','Reading photos…'):publishPublic?t('预览并发布','Preview post'):t('存到发现','Save to Discover')}</button>
      </div>`
  }
  const draftNow=()=>state.drafts[keyFor(current().p)]
  function edit(el) {
    delete draftNow().publishId
    draftNow().text=el.value
    const counter=document.querySelector('.review-count')
    counter.hidden=el.value.length<640
    figures.write(counter,el.value.length+' / 800')
    for(const button of document.querySelectorAll('#post-review,.review-preview'))button.disabled=!!current().p.reading||!el.value.trim()
    save()
  }
  function verdict(key) {
    const d=draftNow()
    delete d.publishId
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
    if(current().p.reading || !src || draft.photos.includes(src))return
    delete draft.publishId
    draft.photos.push(src)
    render()
  }
  function pickPhoto() {
    const draft = draftNow()
    rehearsal.pickPhoto(src => {
      draft.photos.push(src)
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
      for(const file of files) {
        const photo=await localPhoto(file,960)
        if(current()!==entry)return
        delete d.publishId
        d.photos.push(photo)
      }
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
    delete draft.publishId
    const [photo]=draft.photos.splice(i,1)
    render()
    toast(t('已移除照片','Photo removed'),()=>{delete draft.publishId;draft.photos.splice(i,0,photo);render()})
  }
  function discard() {
    if(hasDraft(draftNow())&&!confirm(t('放弃这条短评草稿？','Discard this review draft?')))return
    delete state.drafts[keyFor(current().p)]
    back()
  }
  function postFields(id,draft) {
    return {who:'self',created:Date.now(),dish:id,text:draft.text.trim(),photos:[...draft.photos],again:draft.again}
  }
  function preview(){
    const entry=current(),draft=draftNow()
    if(entry.id!=='F02'||entry.p.reading||!draft?.text.trim()||!publicDish(entry.p.dish))return
    const visible=!!publicReviews.me&&entry.p.sharingAs===publicReviews.me.id
    const post={...postFields(entry.p.dish,draft),id:'preview',publicPreview:visible}
    if(visible)post.who=publicReviews.me.id
    const body='<div class="task-body">'+card(post,new Map(),true)+
      (visible?'<p class="muted">'+t('其他人可看到以上内容并评论。','Others can read and comment on this post.')+'</p><p class="social-error" role="alert"></p>':'')+
      '</div><footer>'+
      '<button type="button" class="plain" onclick="picker.close()">'+t('继续写','Keep editing')+'</button>'+
      '<button type="button" class="primary">'+(visible?t('公开发布','Publish publicly'):t('存到发现','Save to Discover'))+'</button></footer>'
    journey.sheet(t('预览','Preview'),body,'review-proof',panel=>{
      panel.querySelector('.primary').onclick=()=>{
        if(!picker.open||!panel.isConnected||current()!==entry||draftNow()!==draft)return
        if(visible)return publicReviews.publish(entry,entry.p.dish,draft,id=>{
          delete state.drafts[keyFor(entry.p)]
          if(entry.p.meal)(s.publicOrigins??={})[id]={meal:entry.p.meal,dish:entry.p.dish,author:publicReviews.me.id}
          root('F01',{following:false},0)
          toast(t('短评已公开','Review published'))
          publicReviews.retry()
        },panel)
        picker.close()
        publish()
      }
    },t('关闭','Close'))
  }
  function photosFor(source){
    if(source.matches('.review-photos .picture-open') && current().id==='F02'){
      const draft=draftNow(),d=publicDish(current().p.dish)
      if(!draft?.photos?.length || !d)return
      const start=Array.from(source.closest('.review-photos').children).indexOf(source.parentNode)
      return {start,images:draft.photos.map((src,n)=>({src,title:name(d),meta:n+1+' / '+draft.photos.length}))}
    }
    if((source.matches('.feed-open')&&current().id==='F03')||
       (source.matches('.post-tile')&&['F01','F04'].includes(current().id))){
      const grid=source.closest('.post-grid'),post=grid&&get(grid.dataset.post)
      if(!post)return
      if(post.remote&&!publicReviews.loaded(post)){
        publicReviews.loadAlbum(post)
        toast(t('照片正在载入，请稍后再试。','Loading photos. Try again shortly.'))
        return
      }
      const urls=images(post),start=Array.from(grid.children).indexOf(source)
      return {start,images:urls.map((src,n)=>({
        src,title:author(post.who),meta:(n+1)+' / '+urls.length
      }))}
    }
  }
  function publish() {
    const id=current().p.dish, draft=draftNow()
    if(current().p.reading || !publicDish(id) || !draft?.text.trim())return
    const post={id:uid(),...postFields(id,draft)}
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
    toast(window.enjoyPreviewBar?t('已存入本次演示，刷新后清空','Saved for this demo until reload'):t('短评已存到本机','Review saved on this device'))
  }
  function thread(p){
    const remote=publicReviews.thread()
    const venue=p.dish&&publicDish(p.dish)
    const author=p.author&&publicReviews.name(p.author)
    const follow=p.author&&publicReviews.following.includes(p.author)
    const subject=venue?line(name(venue),jump('D01',{store:venue.store}),'food',name(store(venue.store))):
      author?'<div class="row public-author">'+avatar(p.author)+'<b class="grow">'+esc(author)+'</b>'+
        (publicReviews.own(p.author)?'':toggle((follow?icon('check'):icon('plus'))+(follow?t('已关注','Following'):t('关注','Follow')),
          'follow',p.author,follow,'feed-follow'))+'</div>':''
    const top=title(t('公开短评','Public reviews'),ib('restore',t('刷新短评','Refresh reviews'),'publicReviews.retry()'))
    const issue=publicReviews.problem
    const label=issue||(remote?t('还没有公开短评','No public reviews yet'):t('正在读取短评…','Loading reviews…'))
    const action=issue?btn(t('重试','Retry'),'publicReviews.retry()','plain'):
      venue&&remote?btn(t('写短评','Write a review'),jump('F02',{dish:venue.id}),'plain'):''
    const latest=new Map()
    for(const meal of visits())for(const d of mealDishes(meal))if(!latest.has(d.id))latest.set(d.id,meal)
    return top+'<section class="local-reviews public-thread"><div class="thread-heading">'+subject+'</div>'+
      (remote?.length?remote.map(post=>card(post,latest)).join('')+publicReviews.footer():
        '<div class="first-meal"><p role="status">'+esc(label)+'</p>'+action+'</div>')+'</section>'
  }
  pages.F01=feed
  pages.F02=composer
  pages.F03=detail
  if(publicReviews.enabled)pages.F04=thread
  const chooseAt=id=>venuePicker.menu({store:id,accept:([d])=>go('F02',{dish:d.id})})
  return {mealParams,preview,photosFor,chooseAt,changeDish,readPost,follow,comments,removeComment,manage,switchFeed,log,dishContext,mealAction,
    filterReviews,syncReviews,reviewDrafts,draftDetails,
    resetReplies(){drafts.clear()},
    like(id,ensure=false){
      if(get(id)?.remote)return publicReviews.like(id,ensure)
      if(!ensure||!state.likes.includes(id))flip(state.likes,id)
    },
    want:id=>favorite('dish',id),edit,verdict,addPhotos,usePhoto,pickPhoto,removePhoto,discard,publish}
})()
