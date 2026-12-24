// Discover is a selection of menu entries, never a second copy of the menu.
// A card must resolve to exactly one outlet, one dish and one serving.
const dishShelves = (() => {
  const feature = [
    ['dtf-238859','xiao-long-bao'], ['pepper-538766','name:beef pepper rice'],
    ['dian-467360','name:herbal roast duck'], ['putien-s-648886','name:fujian seafood lor mee','例 / Regular'],
    ['lenu-13-467360','name:wagyu beef noodle in braised beef broth'], ['jolli-208539','name:chickenjoy'],
  ]
  const collections = [
    {id:'value', title:['S$10 内的主食','Mains for S$10 or less'], ceiling:10, picks:[
      ['sukiya-038983','gyudon','M'], ['katong-428770','katong-laksa','S 小份'],
      ['saiz-208539','margherita-pizza'], ['yoshi-188024','beef-curry-rice'],
      ['pasta-544964','aglio-olio'], ['qiji-179105','mee-siam'],
    ]},
    {id:'local', title:['南洋风味','Singapore flavours'], picks:[
      ['vo-nk-178957','dry-laksa'], ['tt-069184','chicken-rice'], ['coco-br-199546','chicken-satay'],
      ['song-059383','pork-rib-soup'], ['vo-nk-178957','beef-rendang'],
      ['coco-br-199546','nasi-lemak-chicken'], ['killiney-239525','char-kway-teow'],
    ]},
    {id:'sushi',title:['寿司与小食','Sushi & bites'],picks:[
      ['sro-168732','salmon-nigiri'],['genki-059413','california-roll'],
      ['sro-168732','tuna-nigiri'],['sro-168732','eel-nigiri'],['sukiya-038983','karaage','5pcs'],
    ]},
    {id:'tea',title:['下午茶','Tea & sweets'],picks:[
      ['pasta-544964','affogato'], ['saiz-208539','tiramisu'],
      ['coco-br-199546','pandan-cake'], ['jumbo-jr-058282','mango-sago'],
      ['sb-519612','croissant'], ['yakun-049560','kopi'],
    ]},
    {id:'dim-sum',title:['港式点心','Dim sum'],picks:[
      ['sweet-208882','har-gow'], ['sweet-208882','char-siew-bao'],
      ['sweet-208882','siew-mai'], ['sweet-208882','chee-cheong-fun'],
      ['canton-plus-7-238801','egg-tart'],
    ]},
  ]
  function resolve([address,key,spec],ceiling) {
    const v=store('sg-'+address)
    if (!v?.guide || v.open===false || (s.offline && !locallyAvailable(v.id)) || journal.placeAffinity(v)<0) return
    const rows=sgGuide.rows(v.id).filter(row=>row.artKey===key && (spec==null || spec===row.spec))
    if (rows.length!==1) return
    const d=sgGuide.atVenue(v.id,rows[0]), image=menuPhoto(d)
    if (!image || d.soldOut || dishConflict(null,d) || agentTools.memory.preference(d)<0 || journal.affinity(d)<0) return
    if (ceiling && (!(d.price>0) || d.price>ceiling || d.kind || d.currency!=='SGD')) return
    return {v,d,image}
  }
  const open=d=>jump('D03',{store:d.store,dish:d.id})
  function saveButton(d) {
    const saved=s.favDishes.includes(d.id)
    return '<button class="glass-icon film-save" aria-label="'+esc((saved?t('取消收藏 ','Unsave '):t('加入想吃 ','Save '))+name(d))+
      '" aria-pressed="'+saved+'" onclick="'+esc("favorite('dish',"+arg(d.id)+')')+'">'+icon(saved?'check':'plus')+'</button>'
  }
  function featureTile({v,d,image},index) {
    const price=d.price!=null?displayPrice(d):''
    return '<article class="film-tile" data-motion-key="pick-'+esc(d.id)+'">'+
      btn(cinema.art(image,'',!index)+cinema.credit(image)+
        '<strong>'+esc(name(d))+icon('next')+'</strong><span>'+esc(name(v))+'</span>'+
        (price?'<span class="film-price">'+esc(price)+'</span>':''),open(d),'film-link')+
      saveButton(d)+'</article>'
  }
  function tile({v,d,image}) {
    const spec=sgGuide.portion(d).spec
    const price=d.price==null?'':'S'+money(d.price,'SGD',true)
    const meta=[price,spec || '',cinema.restaurant(v)].filter(Boolean)
    return btn('<span class="cover-art"><img alt="" loading="lazy" decoding="async" src="'+esc(image.src)+'"></span>'+
      '<b>'+esc(name(d))+'</b><small>'+esc(meta.join(' · '))+'</small>'+
      enjoyRates.hint(d.price,d.currency,{unit:priceUnit(d)}),open(d),'food-tile')
  }
  function collection(p) {
    if(p.topic)return salon.collection(p)
    const group=collections.find(g=>g.id===p.set)
    if (!group) return tonight.collection(p)
    const label=t(...group.title)
    const entries=group.picks.map(x=>resolve(x,group.ceiling)).filter(Boolean)
    return title(label)+ (entries.length ?
      '<div class="collection-grid">'+entries.map(({v,d,image})=>
        '<article>'+btn('<span class="collection-pic">'+cinema.art(image,'',false)+cinema.credit(image)+'</span>'+
          '<b>'+esc(name(d))+'</b><span>'+esc([cinema.restaurant(v),cinema.branch(v)].filter(Boolean).join(' · '))+'</span>'+
          '<strong>'+esc(displayPrice(d))+'</strong>'+enjoyRates.hint(d.price,d.currency,{unit:priceUnit(d)}),open(d),'collection-card')+
          saveButton(d)+'</article>').join('')+'</div>' : empty(t('这组暂时没有合适的菜','No matching dishes here')))
  }
  pages.H06=collection
  function draw() {
    const photos=new Set()
    const pick=(list,ceiling)=>list.map(x=>resolve(x,ceiling)).filter(row=>{
      if (!row || photos.has(row.image.src)) return false
      photos.add(row.image.src)
      return true
    }).sort((a,b)=>agentTools.memory.preference(b.d)-agentTools.memory.preference(a.d))
    const featured=pick(feature)
    const gallery=featured.length ? '<div class="discovery-cover">'+
      cinema.shelf('discover',t('招牌菜','Signature dishes'),featured.map(featureTile).join(''))+
      (featured.length<2 ? '' : '<div class="tonight-dots">'+featured.map(({d},i)=>
        '<button aria-label="'+esc(name(d))+'" aria-pressed="'+(i===0)+'" onclick="dishShelves.show('+i+')"><i></i></button>').join('')+'</div>')+
      '</div>' : ''
    const shelves=collections.map(({title,id,picks,ceiling})=>{
      const entries=pick(picks,ceiling)
      return entries.length?'<section class="food-rail dish-rail"><h2>'+
        btn(t(...title)+icon('next'),jump('H06',{set:id}),'rail-head')+'</h2>'+
        cinema.shelf(id,t(...title),entries.map(tile).join(''))+'</section>':''
    }).join('')
    return gallery+shelves || (
        '<section class="first-meal">'+icon('food')+'<h2>'+t('暂时没有匹配的菜','No matching dishes')+'</h2>'+
        btn(t('浏览餐厅','Browse places'),"go('H04')",'primary')+'</section>')
  }
  function show(index) {
    const el=document.querySelector('[data-strip=discover]')
    el?.scrollTo({left:index*el.clientWidth,behavior:motion.reduce.matches?'instant':'smooth'})
  }
  function mark(el) {
    if(!el.clientWidth)return
    const position=Math.max(0,Math.min(el.children.length-1,el.scrollLeft/el.clientWidth))
    const index=Math.round(position)
    for (const [i,item] of [...el.children].entries()) {
      const shift=Math.max(-1,Math.min(1,position-i))
      if(item._shift!==shift){
        item.style.setProperty('--drift',shift*22+'%')
        item._shift=shift
      }
      item.inert=i!==index
      el.nextElementSibling?.children[i]?.setAttribute('aria-pressed',String(i===index))
    }
  }
  return {draw,show,mark}
})()
