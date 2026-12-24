// Approximate energy for a menu choice, not the restaurant's nutrition label.
// Values and assumptions are documented in CALORIES.md. All inputs stay local.
const dishEnergy = (() => {
  const sizes = { 'jr.':.65, s:.8, small:.8, m:1, r:1, reg:1, regular:1, medium:1,
    xm:1.12, l:1.25, large:1.25, xl:1.5, mega:1.85, 's 小份':.8, 'l 大份':1.25,
    '例 / regular':1, '中份 / medium':1.45, '大份 / large':1.8,
    'single portion':1, 'double portion':2, '半份 / half':.5, '1 份 / full':1 }
  const units = {
    order:['份','serving'], bowl:['碗','bowl'], cup:['杯','cup'], glass:['杯','glass'],
    scoop:['球','scoop'], pc:['个','piece'], stick:['串','skewer'], sushi:['贯','piece'],
    plate:['盘','plate'], guest:['位','guest'], hundred:['100\u00a0克','100\u00a0g'], slice:['片','slice'],
    pie:['整张','whole pizza']
  }
  // Rounded examples for comparable dishes, not values inferred from menu prices or pictures.
  const local = {
    'chicken-rice':610,'soy-sauce-rice':590,'katong-laksa':590,'seafood-laksa':620,
    'dry-laksa':650,'nasi-lemak-chicken':850,'char-kway-teow':740,'hokkien-mee':500,
    'pork-chop-rice':880,'beef-noodles':560,'prawn-mee':480,'bak-chor-mee':540,
    'fishball-noodles':440,'wonton-noodles':420,'name:lor mee':390,
    'name:braised duck rice':540,'name:teochew fish porridge':210,
    'name:hakka thunder tea rice':440,'name:beef pepper rice':740,
    'gyudon':660,'unadon':730,'pad-thai':680,'yangzhou-rice':730,
    'fish-chips':900,'burrito':650,'cheeseburger':440,'shackburger':540,
    'pork-rib-soup':360,'name:founder bak kut teh':360,'chicken-soup':170,
    'mushroom-soup':210,'kaya-toast':300,'mango-sago':300,'chendol':380
  }
  const tasting = {
    '881af5c8':950,'855e1f78':1350,'034b0d03':1100,'77f79639':1600,'09d45c77':1300,
    dfe398aa:1350,d6c3283c:1800,'1d550ae6':1250,'0422b318':1550
  }
  const cache=new WeakMap()
  function approximate(value,unit='order',include=true,spread=.25) {
    const round=x=>Math.round(x/(value<120?5:10))*(value<120?5:10)
    return {value:round(value),range:[round(value*(1-spread)),round(value*(1+spread))],unit,include,rough:true}
  }
  // Separate recipes that share an ingredient, e.g. black tea and milk tea.
  function drink(n,en,spec) {
    const vol=(spec+' '+en).match(/(\d+(?:\.\d+)?)\s*(ml|l)\b/i)
    const wine=/葡萄酒|红酒|香槟|酒庄|普罗塞克|起泡酒|sauvignon|chardonnay|pinot|riesling|moscato|merlot|shiraz/i.test(n+' '+en)
    const ml=vol ? Number(vol[1])*(vol[2].toLowerCase()==='l'?1000:1) : wine ? 150 : 300
    let perCup
    if (/矿泉水|瓶装水|食用水|饮用水|纯净水|^冰水 |^水 |^气泡水 |^苏打水 |零度|无糖可乐|coke zero|zero sugar|still water|sparkling water/i.test(n+' '+en)) perCup=0
    else if (wine) perCup=250
    else if (/啤酒|beer|lager/i.test(n+' '+en)) perCup=130
    else if (/鸡尾酒|金汤力|马天尼|玛格丽特|威士忌|杜松子酒|新加坡司令|莫吉托|尼格罗尼|桑格利亚|血腥玛丽/.test(n)) perCup=190
    else if (/乌$|南洋黑/.test(n)) perCup=55
    else if (/普洱|铁观音|香片|热茉莉|菊普茶|桂花乌龙|中国茶|无糖.*茶|茶包|^茶$/.test(n)) perCup=5
    else if (/无糖.*咖啡|咖啡.*无糖/.test(n)) perCup=/白咖啡|奶/.test(n)?70:5
    else if (/星冰乐|奶昔|冰淇淋|雪顶|奶盖|珍珠奶茶/.test(n)) perCup=340
    else if (/冰沙|奶沫|甜奶油|奶油咖啡|冰摇|巧克力|美禄|阿华田|摩卡|焦糖|香草拿铁|榛果/.test(n)) perCup=220
    else if (/拿铁|卡布奇诺|鲜奶|牛奶|奶茶|鸳鸯|奶咖|白咖啡|馥芮白|白色短萃/.test(n)) perCup=155
    else if (/美式|浓缩|冷萃|无糖.*茶|纯茶|^热茶$|^茶$|^焙茶$|^伯爵茶$|^英式早餐茶$|^洋甘菊茶$|^黑咖啡$/.test(n)) perCup=5
    else if (/豆浆|豆奶|酸奶/.test(n)) perCup=130
    else if (/椰子水|红茶|乌龙茶|绿茶|茉莉茶/.test(n)) perCup=60
    else if (/咖啡|拉茶/.test(n)) perCup=100
    else if (/果汁|橙汁|芒果|西瓜|苹果汁|雪碧|可乐|芬达|汽水|汤力水/.test(n)) perCup=130
    else perCup=100
    const lighter=/少甜|低脂|减糖/.test(n) ? .78 : 1
    const factor=sizes[spec] || 1
    return {...approximate(perCup*lighter*ml/300*factor,wine?'glass':'cup',!/多人|无限续杯|分享壶/.test(n),.35),
      ml:Math.round(ml*factor)}
  }
  function estimate(d,brand) {
    const n=d.name||'', en=d.en||'', c=d.category, spec=(d.spec||'').trim().toLowerCase()
    const dish=n+' '+en, full=spec+' '+dish
    const base=(k,u='order',include=true)=>approximate(k*(sizes[spec]||1),u,include)
    const per=(k,u)=>approximate(k,u,false)
    const fried=/炸|脆皮|天妇罗|酥|油煎|fried|crispy/i.test(dish)
    const rich=/芝士|奶油|蛋黄酱|咸蛋|黄油|牛油|奶酪|cheese|mayo|cream/i.test(dish)
    if (tasting[d.token] && ['odette','lesamis','lab'].includes(brand))
      return approximate(tasting[d.token],'guest',true,.35)
    if (/自助|buffet|饮料吧|家庭餐|家庭拼盘|双享拼盘|随心搭|任选组合|\d+\s*\/\s*\d+\s*\/\s*\d+\s*g\b/i.test(full) ||
        c==='锅底' || /鸳鸯锅|四季锅/.test(n)) return
    if (/鸳鸯软包/.test(n))return base(270)
    if (/蒸手剁肉饼/.test(n))return base(430)
    if (c==='饮品' && !/软包|肉饼|山水豆腐|蛋糕/.test(n) ||
        /瓶装水|雪碧|罐装饮料|汤力水|酸柑水|柠檬蜜糖水/.test(n))
      return drink(n,en,spec)
    if (c==='冰淇淋'||/口味参考/.test(spec))
      return approximate(/水果|雪葩|sorbet/i.test(dish)?120:/巧克力|榴梿|坚果|开心果/.test(n)?240:190,/杯|甜筒/.test(n)?'order':'scoop',!/口味参考/.test(spec))
    // A buffet, the whole table, or the gross weight of a crab is not a serving.
    const people=spec.match(/(\d+)\s*pax\b/)?.[1]
    if (+people>1 || /最多\s*\d+\s*人|欢聚套餐|飨宴套餐/.test(n)) return
    if (c==='火锅食材') {
      if (/拼盘|盛合|综合|套装/.test(n))return
      return per(/菠菜|白菜|生菜|蔬菜|冬瓜|香菇|金针|菇|青菜|海带/.test(n)?30:
        /牛肉|和牛|肥牛|猪肉|五花|牛舌|羊肉|梅头/.test(n)?270:
        fried?300:/鱼片|鲜虾|带子|鱿鱼|贝|生蚝|鲍鱼/.test(n)?100:160,'hundred')
    }
    if (/^(?:全鸡|整只鸡|半只鸡|半只油鸡)$/.test(n) || /^(whole|half)\s*\//.test(spec) || spec==='half 半只') {
      const half=spec.startsWith('half')||n.includes('半只')
      return approximate((/鸭/.test(n)?1950:fried?1650:1340)*(half ? .5 : 1),'order',true,.3)
    }
    if ((d.kind==='market' && !/水果|芒果|布丁/.test(n)) ||
        (/蟹|螃蟹|龙虾|鱼头|整鱼|石斑|多宝鱼|龙虎斑|东星斑/.test(n) &&
        !/鱿鱼头|蟹枣|赛螃蟹|可乐饼|叻沙|米粉|薯条|豆腐|肉饼|蟹肉|蟹粉|虾球|蟹棒|蟹柳|饭|面|粥|沙拉|汤|寿司|馒头|丸|卷|饺|包|意粉|海鲜拼/.test(n) && !spec))
      return per(fried||rich?230:/胡椒|辣椒|咖喱|焗/.test(n)?180:130,'hundred')
    const grams=full.match(/(\d+)\s*(?:g\b|克(?!力))/i)
    if (grams) {
      if (/黄鱼|黄花鱼/.test(n))return approximate(+grams[1]*.6*1.65,'order',true,.35)
      return approximate(+grams[1]*(/菲力|西冷|sirloin|tenderloin/i.test(dish)?2.3:2.8)+
        (/配大虾/.test(n)?100:0),'order',true,.3)
    }
    if (c==='寿司'||c==='军舰'||/握寿司|军舰/.test(n)) {
      const plate=/plate/.test(spec),pieces=plate?2:1
      const each=fried||rich?85:/鳗鱼|牛|鱼腩/.test(n)?75:/三文鱼|玉子|鲑鱼/.test(n)?65:50
      return approximate(each*pieces,plate?'plate':'sushi',!!spec,.3)
    }
    if(c==='刺身')return /拼盘/.test(n)?base(290):per(/三文鱼|鱼腩/.test(n)?45:30,'slice')
    if(c==='卷物')return base(rich||fried?410:290)
    if(c==='披萨'||/披萨/.test(n)){
      const inches=Number(spec.match(/(\d+)[″"]/)?.[1]||10)
      return approximate((rich||/肉|腊肠/.test(n)?1050:850)*(inches/10)**2,'pie',true,.3)
    }
    const count=Number(spec.match(/(\d+)\s*(?:pcs?|pieces?|sticks?|skewers?)\b(?!\s*each)/)?.[1] ||
      n.match(/[（(](\d+)\s*(?:个|串|只|片|块|条|粒)[)）]/)?.[1] ||
      (/per pc|每块|每个/.test(spec)?1:0))
    const snack=(k,u='pc')=>count ? approximate(count*k,'order') : per(k,u)
    if (c==='套餐' || /套餐|定食|配\S*份常规配菜/.test(n)) {
      if (/整鸡配|欢聚|宴席|宴会|组合餐|自选/.test(n)) return
      if (/儿童|开心乐园|kids/.test(full))return base(480)
      if (/麦脆鸡/.test(n)&&count)return base(count*280+360)
      if (/吐司|咖椰/.test(n))return base(550)
      if (/配玉米和|配田园沙拉和/.test(n))return base((/麦香鸡|麦香鱼/.test(n)?370:310)+(/玉米/.test(n)?80:35))
      if (/1 pax/.test(spec)&&/火锅|和牛|海鲜套餐|猪肉鸡肉/.test(n))return
      return approximate(/炸|芝士|汉堡排|双拼|牛排|烧肉|肋排/.test(n)?1000:760,people?'guest':'order',true,.35)
    }
    if (d.artKey==='soft-boiled-eggs' || /^(?:生鸡蛋|卤香鸡蛋|煮蛋|半熟蛋|半生熟蛋|半生熟鸡蛋)(?:两粒)?$/.test(n)){
      if (count || /两粒/.test(n))return approximate(75*(count||2))
      return per(75,'pc')
    }
    if (/沙爹|沙嗲/.test(n) && !/面|米粉|酱|饭|河粉|粿条|米线|炒/.test(n))return snack(/猪|羊/.test(n)?85:65,'stick')
    if(c==='串烧')return snack(/猪|鸡皮|香肠/.test(n)?130:90,'stick')
    if (/小笼包|蒸饺|烧卖|虾饺|锅贴|水饺|煎饺|鸡肉饺|春卷|馒头|小金杯|炸鸡块|鸡翅|鸡柳|麦乐鸡|麦脆鸡|^鸡块$|虾卷/.test(n) &&
        !/汤|面|饭|米粉|拼盘|配|堡|沙拉/.test(n)) {
      if (/八色/.test(n))return base(480)
      const piece=/麦脆鸡/.test(n)?270:/鸡翅/.test(n)?110:/鸡柳/.test(n)?120:/馒头/.test(n)?95:
        /日式炸鸡块/.test(n)?85:/鸡块|麦乐鸡/.test(n)?50:/菜肉蒸饺/.test(n)?45:/虾饺|蒸饺/.test(n)?50:
        /小笼包/.test(n)?(/鸡肉|蔬|丝瓜/.test(n)?50:/蟹粉|松露|巧克力/.test(n)?70:60):/锅贴|煎饺/.test(n)?75:
        /春卷|虾卷/.test(n)?110:65
      return snack(piece)
    }
    if (count) return snack(/炸鸡|鸡腿/.test(n)?210:/乌打/.test(n)?70:/鸡肉饺/.test(n)?55:/蝴蝶虾|青口贝/.test(n)?60:/扇贝/.test(n)?90:fried?110:85)
    if (/^(?:辣味)?(?:手拍|凉拌)?黄瓜$|^小菜$|凉拌木耳/.test(n))return base(110)
    if (/瑞士薯饼/.test(n))return base(/配/.test(n)?750:430)
    if (/^薯饼/.test(n))return base(150)
    if (/味噌汤/.test(n))return base(60,'bowl')
    if (/^酱油豆芽|^时蔬$|清炒时蔬/.test(n))return base(140)
    if (/红油抄手/.test(n))return base(390)
    if (/^白饭$|^米饭$|泰国香米饭|^糙米饭$|^白米饭$/.test(n))return base(240,'bowl')
    if (brand==='mcd'){
      const burger={'汉堡':250,'芝士汉堡':300,'双层芝士汉堡':440,'三层芝士汉堡':570,'巨无霸':550,'麦香鸡':400,'麦香鱼':360}
      if (burger[n])return base(burger[n])
    }
    if (local[d.artKey])return base(local[d.artKey],/叻沙|牛肉面|粥/.test(n)?'bowl':'order')
    if (/牛丼|牛肉饭|鳗鱼饭|照烧三文鱼饭|烤鸡肉饭|咖喱饭/.test(n)) {
      const extra=/双半熟蛋/.test(n)?150:/半熟蛋/.test(n)?75:rich?120:/泡菜/.test(n)?30:0
      return base((/低碳/.test(n)?400:/双份|鳗鱼牛肉/.test(n)?850:/咖喱饭/.test(n)?740:660)+extra,'bowl')
    }
    if (/鸡饭|椰浆饭|香饭|牛肉饭/.test(n))return base(/椰浆|香饭/.test(n)?840:fried?790:610)
    if (c==='意面'||/意面|意粉|通心粉|意大利面|千层面/.test(n))
      return base((rich||/卡邦尼|肉酱|培根/.test(n)?790:610)+(spec.includes('with mushroom soup')?180:0))
    if (/炒饭|炒面|炒粿条|炒米粉|炒河粉|炒粉|炒虾面/.test(n))return base(/炸鸡|猪排|排骨/.test(n)?920:730)
    if (/粥/.test(n))return base(/鱼/.test(n)?240:330,'bowl')
    if (/拉面|乌冬|荞麦面|米粉|河粉|粿条|汤面|干面|云吞面|水饺面|板面汤|拌面|虾面|叻沙|面线/.test(n)||c==='面食') {
      if (/加面/.test(n))return base(230)
      const toppings=/特制/.test(n)?170:/味玉|半熟蛋/.test(n)?75:0
      return base((/豚骨|叉烧|咖喱|奶|炸|肉王/.test(n)?750:/汤面|清汤|鱼片|荞麦/.test(n)?430:580)+toppings,'bowl')
    }
    if (/^薯条|炸薯条|薯条$|薯角/.test(n))return base(rich||spec==='full'?490:340)
    if (/汉堡|鸡腿堡|鱼堡|牛肉堡/.test(n)||c==='汉堡')return base(/双层|培根|双拼/.test(n)?740:fried||rich?550:440)
    if (/三明治|潜艇堡|三文治|卷饼|皮塔饼/.test(n))return base(/蔬菜/.test(n)?290:rich?540:440)
    if (/吐司|多士|蒸面包|面包片/.test(n)||c==='吐司')return base(/法式|西多士/.test(n)?440:300)
    if (/蛋糕|松饼|糕点|可颂|派$|曲奇|甜甜圈|泡芙|贝果|蛋挞|面包$/.test(n)||c==='烘焙')return base(/曲奇|蛋挞/.test(n)?210:/芝士|奶油|巧克力/.test(n)?430:330)
    if (c==='甜品'||/布丁|雪糕|甜汤|奶冻|桃胶|冰淇淋|蛋白杏仁茶|银耳/.test(n))
      return base(/新鲜水果|时令水果|新鲜芒果/.test(n)?130:rich||/榴莲|巧克力|冰淇淋|圣代/.test(n)?370:240)
    if (/沙拉/.test(n)||c==='沙拉')return base(/凯撒|鸡|牛|鳄梨|虾|肉|坚果|鱼/.test(n)?390:220)
    if (c==='牛排'||/牛排|牛扒|西冷|肋眼|肉眼牛|羊排|鸡排/.test(n))
      return base((fried?630:540)+(spec.includes('2 sides')?300:0))
    if (c==='点心')return /包$|糕$|饺$|酥$/.test(n)?per(/包$/.test(n)?160:100,'pc'):base(300)
    if (c==='汤品'||/汤$|羹$|肉骨茶/.test(n))return base((/奶油|浓汤|排骨|肉骨/.test(n)?300:170)+(spec.startsWith('面包碗')?310:0),'bowl')
    if (c==='蔬菜'||c==='蔬食'||/时蔬|空心菜|菠菜|芥蓝|生菜|白菜|青菜|豆芽|苋菜/.test(n))return base(fried||rich?360:210)
    if (/饭$|饭（|丼$|便当/.test(n))return base(fried||rich?800:650)
    if (c==='酱料')return per(100,'order')
    if (c==='海鲜'||/鱼|虾|蛤|贝|蟹/.test(n))return base(fried||rich?590:/清蒸|水煮|白灼/.test(n)?260:410)
    if (/豆腐|豆干|鸡蛋|煎蛋|豆卜/.test(n))return base(fried?390:260)
    const typical={'主食':580,'早餐':490,'前菜':280,'配菜':220,'小食':270,'卤味':290,'主菜':480}
    if (typical[c])return approximate((typical[c]+(fried||rich?110:0))*(sizes[spec]||1),'order',true,.35)
  }
  function get(d) {
    if (!d) return
    if (d.kcalRange || d.kcal!=null) {
      const range=d.kcalRange || [d.kcal,d.kcal]
      return {range,unit:d.kind==='weight'?'hundred':'order',rough:false}
    }
    const v=store(d.store)
    if (!v?.guide) return
    if (!cache.has(d)) cache.set(d,estimate(d,v.brand))
    return cache.get(d)
  }
  function snapshot(d) {
    const e=get(d)
    if (!e?.rough || !e.include) return {}
    return {kcalRange:e.range.slice(),kcalEstimated:true,kcalTypical:e.value,nutritionBasis:d.spec || e.unit}
  }
  function unit(e) {return t(...units[e.unit])}
  function label(e,qty=1) {
    if (!e) return ''
    const value=e.rough ? '≈ '+Math.round(e.value*qty) :
      (e.range[0]===e.range[1]?e.range[0]*qty:e.range.map(x=>x*qty).join('–'))
    const suffix=e.unit==='guest' || (!e.include && e.rough) || e.unit==='hundred' ? '/'+unit(e) : ''
    return value+' kcal'+suffix
  }
  function mark(value) {
    return '<span class="dish-kcal">'+icon('flame')+'<span data-figure-mode="slide">'+esc(value)+'</span></span>'
  }
  function compact(d,qty=1) {
    const e=get(d)
    return e?mark(label(e,e.include?qty:1)):''
  }
  function line(item) {
    if (!item.kcalEstimated || !hasNutritionBasis(item) || !Number.isFinite(item.kcalTypical)) return ''
    return mark('≈ '+Math.round(item.kcalTypical*item.qty)+' kcal')
  }
  function details(d) {
    const e=get(d)
    if (!e?.rough) return ''
    const basis=e.ml ? t('约 '+e.ml+' 毫升',e.ml+' ml') :
      e.unit==='plate' ? t('一盘约 2 贯','a plate of about 2 pieces') :
      e.unit==='hundred' ? t('可食部分 100 克','100 g of edible food') :
      !e.include || e.unit==='guest' ? t('每'+unit(e),'one '+unit(e)) :
      e.unit==='pie' ? t('整张披萨','one whole pizza') :
      d.spec ? t('所选规格','the selected size') : t('常见一份','a typical serving')
    const about=t('按'+basis+'估算。','Based on '+basis+'. ')
    const text=e.include ? t('做法和份量会影响热量。','Recipes and portions vary.') :
      t('数量未定，未计入整桌热量。','Quantity unknown. Excluded from the table total.')
    return '<details class="calorie-info"><summary>'+compact(d)+icon('next')+'</summary><p>'+
      esc(about+(e.range[1]>e.range[0]?t('参考范围 ','Typical range ')+e.range.join('–')+t(' kcal。',' kcal. '):'')+text)+'</p></details>'
  }
  return {get,snapshot,compact,label,details,line,estimate}
})()
