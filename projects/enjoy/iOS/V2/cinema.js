// Shared artwork for the browsing and dining screens. Images are local
// references or the user's own photos. Never look up artwork over the network.
const cinema = (() => {
  const title = (text, right='') =>
    '<div class="cinema-title"><h1>'+esc(text)+'</h1>'+right+'</div>'
  const art = (image, css='',priority=true) => image?.src
    ? '<div class="poster-art '+css+'"'+(image.src==='images/xiao-long-bao.jpg'?' data-focus="dumpling"':'')+
      '><img alt="" src="'+esc(image.src)+'" '+(priority?'fetchpriority="high"':'loading="lazy" decoding="async"')+'></div>' : ''
  // The featured covers are explained once in Help. Keep individual dish credits.
  const credit = image => image?.label && !image.src?.startsWith('images/salon-') ? '<small class="poster-credit">'+esc(image.label)+'</small>' : ''
  const restaurant = v => v.guide ? t(v.guide.zh,v.guide.en) : name(v)
  const branch = v => v.guide ? t(v.zhBranch,v.branch) : ''
  function itemArt(item) {
    if (item?.photo) return {src:item.photo}
    if (!itemImage(item)) return null
    return {src:itemImage(item),kind:item.photoKind,label:itemPhotoLabel(item)}
  }
  function mealArt(meal) {
    if (meal?.photo) return {src:meal.photo}
    const items=(meal?.items || []).filter(i=>!i.skip)
    return itemArt(items.find(i=>i.photo) || items.find(itemImage))
  }
  // Decorative, unnamed examples for an empty library. They are never
  // written into a visit, a recommendation or the saved collection.
  function artworkStack(kind) {
    const sources={
      visits:['salon-pavilion','salon-esplanade','salon-gallery'],
      saved:['salon-gallery','salon-amis','salon-candle'],
      plans:['salon-candle','salon-pavilion','salon-dempsey'],
      tables:['salon-amis','salon-dempsey','salon-esplanade'],
    }
    return '<div aria-hidden="true" class="artwork-stack">'+sources[kind].map(key=>pic('images/'+key+'.jpg','')).join('')+'</div>'
  }
  // A shelf owns its scroll position in the navigation entry. Adding a
  // favourite or returning from a detail must not rewind the shelf.
  function shelf(id,label,items) {
    if (!items) return ''
    return '<section class="film-strip" data-strip="'+esc(id)+'" aria-label="'+esc(label)+
      '" onscroll="cinema.remember(this)">'+items+'</section>'
  }
  function remember(el) {
    if (!el.isConnected) return
    const key=el.dataset.strip
    ;(current().p.shelves ??= {})[key]=el.scrollLeft
    if (key==='discover') dishShelves.mark(el)
  }
  let priorEntry
  function restore() {
    const fresh=priorEntry!==current()
    priorEntry=current()
    const saved=current().p.shelves
    for (const el of document.querySelectorAll('[data-strip]')) {
      const left=saved?.[el.dataset.strip] || 0
      if ((!fresh || left) && Math.abs(left-el.scrollLeft)>1) el.scrollLeft=left
      if (el.dataset.strip==='discover') dishShelves.mark(el)
    }
  }
  // Keep the navigation controls reachable as a cover scrolls out of view.
  function scroll(y) {
    const body=document.body
    body.classList.toggle('past-cover',body.classList.contains('has-cover') && y>38)
  }
  function prepare(html,y) {
    // Only a leading cover can share the safe area with the top bar.
    document.body.classList.toggle('has-cover',!s.offline &&
      (html.includes(' data-cover>') || html.includes('class="discovery-cover"')))
    scroll(y)
  }
  window.addEventListener('scroll',()=>scroll(scrollY),{passive:true})
  return {title,art,credit,restaurant,branch,mealArt,artworkStack,prepare,shelf,remember,restore}
})()
