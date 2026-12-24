// Each course belongs to a specific published set, never to the orderable
// catalogue. The Les Amis PDF's text stream interleaves both menus.
// Follow the printed page order instead. See SG-SOURCES.md.
const courses=(()=>{
  const items={
    rosemary:['迷迭香烟熏蛋','Rosemary-smoked egg'],
    'mushroom-tea':['萨巴雍蘑菇茶','Mushroom tea with sabayon'],
    beetroot:['甜菜根变奏','Heirloom beetroot'],
    lobster:['诺曼底蓝龙虾','Normandy blue lobster'],
    'caviar-scallops':['鱼子酱配手潜扇贝','Diver scallops with caviar'],
    venison:['黑松露鹿肉','Venison and black truffle'],
    clementine:['蜜橘与伯爵茶冻','Clementine and Earl Grey jelly'],
    'caviar-potato':['鱼子酱配马铃薯','Caviar on Roseval potatoes'],
    meurette:['黑松露红酒水波蛋','Poached egg with red wine and truffle'],
    'truffle-tart':['黑松露洋葱挞','Truffle and onion tart'],
    scallop:['汝拉黄酒汁扇贝','Diver scallops with Jura wine sauce'],
    chestnut:['栗子浓汤配猪五花','Chestnut soup with pork belly'],
    duck:['沙朗鸭配鹅肝','Challans duck and foie gras'],
    cheese:['焗蒙多尔奶酪','Baked Mont d’Or'],
    souffle:['黑巧克力舒芙蕾','Dark chocolate soufflé'],
    corn:['甜玉米高汤与味噌泡沫','Sweetcorn broth and miso foam'],
    'duck-bun':['鸭肉松面包与苹果榅桲冻','Duck floss bun and quince jelly'],
    tartare:['和牛塔塔配黑扁豆油条','Wagyu tartare with lentil churro'],
    turnip:['芜菁与鹌鹑皮蛋','Turnip and preserved quail egg'],
    amberjack:['缟鲹配鱼子酱','Striped jack with caviar'],
    'snow-crab':['雪蟹与甜豌豆','Snow crab and peas'],
    ragout:['手工蛋面配猪肉酱','Egg noodles with pork ragout'],
    laksa:['海螯虾亚参叻沙','Langoustine in assam laksa'],
    'chicken-rice':['砂锅鸡饭','Claypot rice with French chicken'],
    lychee:['荔枝与日本草莓','Lychee and strawberry'],
    artichoke:['菊芋与黑松露','Sunchoke and black truffle'],
    toast:['咖椰吐司','Kaya toast'],
    chai:['香料拉茶','Spiced milk tea']
  }
  const common=['tartare','turnip','amberjack','snow-crab','ragout']
  const finish=['chicken-rice','lychee','artichoke','toast','chai']
  const sets={
    dfe398aa:{venue:'amis',short:['蓝龙虾 · 黑松露鹿肉','Lobster · Venison with truffle'],
      dishes:['lobster','caviar-scallops','venison','clementine']},
    d6c3283c:{venue:'amis',short:['鱼子酱 · 沙朗鸭 · 舒芙蕾','Caviar · Duck · Soufflé'],
      dishes:['caviar-potato','meurette','truffle-tart','scallop','chestnut','duck','cheese','souffle']},
    '1d550ae6':{venue:'esplanade',featured:'snow-crab',short:['雪蟹 · 砂锅鸡饭','Snow crab · Chicken rice'],
      dishes:['corn',...common,...finish],source:457},
    '0422b318':{venue:'esplanade',featured:'laksa',short:['缟鲹 · 海螯虾叻沙','Striped jack · Langoustine laksa'],
      dishes:['corn','duck-bun',...common,'laksa',...finish],source:458}
  }
  function get(d){
    const set=sets[d?.token]
    if(set&&guides.get(d.store)?.key===set.venue)return set
  }
  const photo=key=>'images/menu-'+key+'.jpg'
  const signature=d=>guides.isVeg(d)?'beetroot':d.en==='Indulgence'?'mushroom-tea':'rosemary'
  function highlight(d){
    const set=get(d)
    // Odette publishes prices and some course counts, not fixed dish lists.
    const key=set?.featured||set?.dishes[0]||signature(d)
    const [name,en]=items[key]
    return {src:photo(key),name,en}
  }
  const cover=d=>highlight(d).src
  function count(d){
    const n=d.spec?.match(/(\d+)\s*道/)?.[1]
    return n?t(n+' 道菜',n+' courses'):''
  }
  function caption(d){
    const set=get(d)
    if(set)return guides.text(set.short)
    return [guides.isVeg(d)?t('素食','Vegetarian'):'',count(d)].filter(Boolean).join(' · ')||
      t('主厨品鉴','Chef’s selection')
  }
  const picture=(key,lazy=false)=>'<img '+(lazy?'loading="lazy" ':'')+'alt="" src="'+photo(key)+'">'
  function photosFor(source){
    const list=source.closest('.course-sequence')
    if(!list||!source.matches('.course-photo'))return
    const shots=Array.from(list.querySelectorAll('.course-photo'))
    return {start:shots.indexOf(source),images:shots.map(button=>({
      src:button.querySelector('img').src,title:button.textContent,meta:t('AI 示意图','AI illustration')
    }))}
  }
  function content(d){
    const set=get(d)
    const credit='<small>'+t('AI 示意图','AI illustrations')+'</small>'
    if(!set){
      const key=signature(d)
      return '<section class="course-sample"><header><h3>'+t('餐厅代表菜','Restaurant signature')+'</h3>'+credit+'</header>'+
        '<figure>'+picture(key)+'<figcaption><b>'+esc(guides.text(items[key]))+'</b><span>'+
        t('这份套餐未公布逐道菜名，代表菜仅供参考。','Individual courses aren’t listed. This dish may not be included.')+
        '</span></figcaption></figure></section>'
    }
    const sample=!!set.source
    return '<section class="course-sequence"><header><h3>'+
      (sample?t('样例菜品','Sample dishes'):t('套餐菜品','Included dishes'))+'</h3>'+credit+'</header>'+
      '<ol>'+set.dishes.map((key,i)=>'<li>'+btn(picture(key,i>=6)+'<span>'+esc(guides.text(items[key]))+'</span>',
        'mn.previewImage(this,true)','course-photo')+'</li>').join('')+'</ol>'+
      (sample?'<aside>'+t('可另加辣椒蟹，每位加 S$32。菜品随季节调整。','Chilli crab is an optional S$32 supplement per guest. Dishes vary by season.')+'</aside>':'')+'</section>'
  }
  // Include known dishes in the existing local preference checks. A sample
  // and a restaurant signature never prove the absence of an ingredient.
  const ingredients=d=>get(d)?.dishes.flatMap(key=>items[key]).join(' ')||''
  return {get,caption,highlight,count,content,cover,ingredients,photosFor}
})()
