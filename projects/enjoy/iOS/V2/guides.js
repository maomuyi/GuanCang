// Editorial notes are keyed to a specific outlet. Prices come only from its menu.
// The integers below reference the same bundled, HTTPS-only menuLinks as WebKit.
// See SG-SOURCES.md for the date, coverage and limitations of each entry.
const guides = (() => {
  const jacket = {
    smart:['得体便装','Smart casual'],
    gallery:['得体便装，男士请穿长裤及合适的鞋履。','Smart casual. Trousers and suitable shoes for gentlemen.'],
    scotts:['得体便装，请勿穿短裤或人字拖。','Smart casual. No shorts or flip-flops.']
  }
  const dairy=['餐厅无法为乳制品过敏或不耐受的客人调整菜单。','The kitchen cannot accommodate dairy allergies or intolerance.']
  const corkage=['自带葡萄酒，前两瓶每瓶 S$200++，之后每瓶 S$300++，按 750 ml 计。','Corkage per 750 ml bottle is S$200++ for the first two, then S$300++ each.']
  const venues = [
    {
      key:'gallery', id:'sg-odette-178957', name:'Odette', stars:3, site:293, menu:293,
      area:['国家美术馆','National Gallery'], style:['现代法餐','Modern French'],
      chef:'Julien Royer', dress:jacket.gallery,
      line:['美术馆里的法式晚餐','An evening at the National Gallery'],
      lead:['看完展，留在美术馆吃一顿法餐。午晚餐各有一套素食菜单，同桌选不同菜单需事先问清。','Stay for dinner after the galleries close. Both services have a vegetarian menu. Check whether the table can mix menus.'],
      tag:['午晚餐均有素食菜单','Vegetarian menus at both services'],
      rules:[
        ['订金不可退，可抵餐费。改期或转让至少提前 72 小时联系。','Deposits are non-refundable and credited to the bill. Allow 72 hours for changes or transfers.'],
        dairy, ['接待 10 岁及以上的客人。庆祝蛋糕需提前 72 小时预订。','Ages 10 and up. Celebration cakes require 72 hours’ notice.'],corkage
      ]
    },{
      key:'dempsey', id:'sg-burnt-ends-249671', name:'Burnt Ends', stars:1, site:449, menu:294,
      area:['登布西山','Dempsey Hill'], style:['柴火烧烤','Wood fire'],
      rooms:448, max:14,
      line:['炉火旁的私人长桌','A table by the fire'],
      lead:['想让谈话少受打扰，可以问问独立包间。厨房会为每组客人拟菜单，先谈人数和忌口，再请餐厅报价。','For an evening away from the main room, enquire about the private table. The kitchen shapes the menu around the party. Ask for a quote with your group size and dietary needs.'],
      tag:['独立包间 · 14 席','Private dining · 14 seats'],
      rules:[
        ['主餐厅每日换菜单。包间另拟菜式，单点菜价不能用来估算包间消费。','The restaurant changes its menu daily. Private dining has a separate menu and quote.'],
        ['预订前请确认包间最低消费、订金和可用时长。','Check the minimum spend, deposit and duration for the room.']
      ]
    },{
      key:'amis', id:'sg-lesamis-228208', name:'Les Amis', stars:3, site:446, menu:288,
      area:['乌节路','Orchard'], style:['经典法餐','Classic French'],
      chef:'Sébastien Lepinoy', rooms:447, dress:jacket.scotts,
      line:['冬季品鉴菜单','The winter menus'],
      lead:['经典套餐有蓝龙虾和黑松露鹿肉，法式传统套餐有鱼子酱配马铃薯和沙朗鸭。全桌须选同一套。','Classique pairs blue lobster with a venison main. Tradition Française includes caviar with potato and Challans duck. Choose one menu for the table.'],
      tag:['冬季品鉴 · 全桌同选','Winter menus · One for the table'],
      rules:[
        ['6 位起请直接联系预订团队，确认时预付全桌菜单费用。包间可询问 Chef’s Table 或 Magnum Room。','For six or more contact reservations directly. The menu is prepaid on confirmation. Ask about the Chef’s Table or Magnum Room.'],
        ['5 位以内，提前不足 48 小时取消，每位收 S$250++。6 位起另有退改条款。','For up to five, cancelling within 48 hours costs S$250++ per guest. Larger parties have separate terms.'],
        dairy, ['只接待 10 岁及以上的客人。','Guests must be at least 10 years old.'],corkage
      ]
    },{
      key:'pavilion', id:'sg-local-summer-pavilion-039799', name:'Summer Pavilion', stars:1, site:451, menu:454,
      area:['滨海湾','Marina Bay'], style:['粤菜','Cantonese'],
      rooms:450, max:30, chef:'Cheung Siu Kong', dress:jacket.smart,
      line:['茶席与粤宴','Cantonese cooking and tea'],
      lead:['有客人需要分批抵达，可以问花园套房。独立入口通向会客区，先喝茶，等人齐再入席。','For staggered arrivals, ask about the Garden Suite. It has its own entrance and a lounge for tea before dinner.'],
      tag:['六间包房 · 最大 30 席','Six rooms · Up to 30 seats'],
      rules:[
        ['花园套房可坐 30 人。小桌请单独确认合适的房型、起订人数与最低消费。','The Garden Suite seats up to 30. Confirm the room, minimum party and spend for smaller groups.'],
        ['包间可洽定制菜单，订位时可一并询问配茶。','Ask the team about a private menu and tea selection.']
      ]
    },{
      key:'esplanade', id:'sg-lab-039802', name:'Labyrinth', stars:1, site:36, menu:36,
      area:['滨海艺术中心','Esplanade'], style:['现代新加坡菜','Modern Singaporean'],
      chef:'LG Han',
      line:['重新认识新加坡的海味','A new take on Singapore'],
      lead:['带初访新加坡的客人尝本地海味，记得给主厨菜单留足三小时。若还要赶演出，先向餐厅确认结束时间。','A seafood-led introduction to Singapore. Allow three hours for the chef’s menu and check finishing times if you have theatre tickets.'],
      tag:['主厨品鉴 · 约 3 小时','Chef’s tasting · About 3 hours'],
      rules:[
        ['午餐约 2.5 小时，主厨菜单约 3 小时。菜式随季节调整。','Allow 2½ hours for lunch or three for the chef’s menu. Dishes vary with the season.'],
        ['餐厅不提供素食、纯素、全程无辣或不含海鲜的菜单。其他忌口和过敏限制请查官网并向餐厅确认。','Vegetarian, vegan, entirely spice-free and seafood-free menus are unavailable. Other restrictions apply. Check the menu and contact the team about allergies.']
      ]
    },{
      key:'candle', id:'sg-candle-249676', name:'Candlenut', stars:1, site:452, menu:34,
      area:['登布西山','Dempsey Hill'], style:['娘惹菜','Peranakan'],
      chef:'Malcolm Lee',
      line:['娘惹家宴','A Peranakan table'],
      lead:['和熟悉的朋友围桌分菜，可以从花蟹咖喱和四角豆沙拉点起。想把菜单交给主厨，订位时问问 Ah-ma-kase。','For a shared meal, start with the crab curry and winged bean salad. For the chef’s choice, ask about Ah-ma-kase.'],
      tag:['花蟹咖喱与家传菜','Crab curry & family recipes'],
      rules:[
        ['私宴或公司活动需先确认包间、菜单和报价','For private or corporate events, confirm the room, menu and price in advance.']
      ]
    }
  ]
  const byID=new Map()
  for(const g of venues){
    const v=store(g.id)
    if(!v?.guide)continue
    g.image='images/salon-'+g.key+'.jpg'
    byID.set(g.id,g)
    // Restaurant-level editorial art never becomes a dish, order or visit photo.
    if(!v.img)Object.assign(v,{img:g.image,imageKind:'ai'})
  }
  const get=id=>byID.get(id)
  const list=()=>s.city!=='sg'?[]:Array.from(byID.values()).filter(g=>
    !s.offline || locallyAvailable(g.id))
  const recommended=()=>list().filter(g=>journal.placeAffinity(store(g.id))>=0&&!restriction(g,s.profile.avoid))
  const text=pair=>pair?t(...pair):''
  const stars=g=>g.stars===3?t('米其林三星','Three MICHELIN Stars'):t('米其林一星','One MICHELIN Star')
  const signed=(n,label,compact=false)=>'<a href="'+esc(menuLinks[n])+'" rel="noreferrer" class="salon-source">'+
    esc(label)+icon(compact?'outward':'next')+'</a>'
  const menus=g=>menuFor(g.id).filter(d=>d.category==='套餐' && d.token && /pax/i.test(d.spec) && !d.soldOut)
  const cost=d=>d.price==null?t('询价','Enquire'):'S'+money(d.price,'SGD',true)+'++'
  const isVeg=d=>d?.en==='Nature & Découverte'
  const period=d=>/午餐|午市/.test(d.spec+' '+d.name)?'lunch':/晚餐/.test(d.spec)?'dinner':''
  const descriptor=d=>isVeg(d)? t('素食','Vegetarian') : d.en==='Delight'?t('四道','4 courses'):
    d.en==='Indulgence'?t('六道','6 courses'):d.name==='主厨品鉴菜单'?t('约 3 小时','3 hours'):''
  const label=d=>d.en.startsWith('Le Menu Hiver ')?d.en.slice(14):d.en
  function roomNote(g,n){
    if(!g.rooms)return t('包间需询问','Enquire about a room')
    if(g.max && n>g.max)return t('包间最多 '+g.max+' 位，人数超出','Room limit exceeded · '+g.max+' seats')
    if(g.key==='pavilion' && n && n<8)return t('小桌包间需确认起订人数','Check minimum party for a room')
    return g.key==='amis'?t('可询包间','Private rooms on enquiry'):text(g.tag)
  }
  function restriction(g,value){
    if(!value)return ''
    if(g.key==='esplanade'&&/素食|吃素|纯素|全素|素餐|乳制品|牛奶|奶过敏|乳糖|无麸质|不辣|不吃海鲜|椰子|大豆|蛋过敏|蘑菇|菌菇|葱蒜|vegetarian|vegan|dairy|milk|lactose|gluten|no spice|not spicy|no seafood|coconut|mushroom|soy|egg|celiac|allium/i.test(value))return text(g.rules[1])
    if(['gallery','amis'].includes(g.key)&&/乳制品|牛奶|奶过敏|乳糖|乳蛋白|dairy|milk|lactose/i.test(value))return text(dairy)
    return ''
  }
  function detail(d,table){
    const g=get(d.store)
    const count=Number(table?.count)
    const meal=period(d)==='lunch'?t('午餐','Lunch'):period(d)==='dinner'?t('晚餐','Dinner'):text(g.style)
    const notes=[meal,descriptor(d),g.key==='amis'?t('全桌同选','One menu for the table'):''].filter(Boolean)
    const both=table?.items?.some(i=>seating.kind(i)&&i.dish!==d.id)
    const all=count>0&&d.price!=null?'<div><span>'+esc(t(count+' 位同选',count+' on this menu'))+
      '</span><b>'+cost({price:d.price*count})+'</b></div>':''
    return '<section class="menu-consult"><div><span>'+esc(notes.join(' · '))+'</span>'+
      '<b>'+esc(cost(d))+t(' / 位',' / guest')+'</b></div>'+tastingGuide.details(g,d)+all+
      '<small>'+t('按菜单估算，不含服务费、消费税与酒水。','Menu only. Service, GST and drinks excluded.')+
      (both?t('已有其他菜单，请核对。','Review other menu selections.'):'')+'</small>'+
      btn(icon('comment')+t('问顾问','Ask about this menu'),'consultVenue({count:'+(count||2)+'})','tasting-ask glass-touch')+
      signed(courses.get(d)?.source||g.menu,t('餐厅官网菜单','Official menu'))+'</section>'
  }
  return {get,list,recommended,text,stars,signed,menus,cost,isVeg,period,descriptor,label,roomNote,restriction,detail}
})()
