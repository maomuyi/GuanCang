// The app and the local image service must compute the same persistent key.
;((root) => {
  const node = typeof module !== 'undefined'
  const references = node ? require('./food-photos.js') : root.foodPhotos
  const groups = node ? require('./sg-catalog.js') : singaporeMenus
  const clean = value => String(value || '').replace(/[®™]/g, '').normalize('NFKC').toLowerCase()
    .replace(/[’‘`']/g, '').replace(/[“”"]/g,'').trim()
    .replace(/\s*\(\s*(?:small|medium|large|[sml]|小份?|中份?|大份?)\s*\)$/i, '')
    .replace(/\s*\(?\s*\d+\s*(?:pcs?|pieces?|skewers?|只|个|串|粒)\s*\)?$/i, '')
    .replace(/[-‐‑–—\s_·,，.。]+/gu, ' ').trim()
    .replace(/\bchili\b/g,'chilli')
    .replace(/(?<=\p{Script=Han}) (?=\p{Script=Han})/gu, '')
  // Exact aliases only. A sauce, filling or cooking style can change the photograph.
  const aliases = new Map(), files = new Map()
  function define(id, file, words) {
    if (file) {
      const ref = file.startsWith('../')
      files.set(id, {src:ref ? file : 'images/'+file+'.jpg', kind:ref ? 'reference' : 'ai'})
    }
    for (const term of words.split('|')) {
      const spelling = clean(term)
      if (aliases.has(spelling) && aliases.get(spelling)!==id) throw Error('Conflicting dish alias: '+term)
      aliases.set(spelling,id)
    }
  }
  // These previously unillustrated originals already have stable keys on
  // devices with scanned menus. Preserve those keys when bundling the art.
  for (const [file,original] of [
    ['beef-pepper-rice','Beef Pepper Rice'],
    ['herbal-roast-duck','Herbal Roast Duck'],
    ['chickenjoy','Chickenjoy'],
    ['fujian-seafood-lor-mee','Fujian Seafood Lor Mee'],
    ['braised-wagyu-noodles','Wagyu Beef Noodle in Braised Beef Broth'],
    ['menu-bakwan',"Bakwan Kepiting Soup"],
    ['menu-ngoh-hiang',"Ngoh Hiang"],
    ['menu-pork-satay',"Snake River Farm Kurobuta Pork Neck Satay"],
    ['menu-winged-bean',"Winged Bean Salad"],
    ['menu-chap-chye',"Chap Chye"],
    ['menu-mum-curry',"Chef’s Mum’s Chicken Curry"],
    ['menu-rib-rendang',"Westholme Wagyu Beef Rib Rendang"],
    ['menu-buah-pork',"Aunt Caroline’s Babi Buah Keluak"],
    ['menu-crab-curry',"Candlenut Blue Swimmer Crab Curry"],
    ['menu-assam-fish',"Ikan Assam Pedas"],
    ['menu-four-kings',"Sambal “Four Heavenly Kings”"],
    ['menu-cincalok',"Cincalok Omelette"],
    ['menu-sotong',"Assam Sotong"],
    ['menu-buah-rice',"Candlenut’s Buah Keluak Fried Rice"],
    ['menu-petai',"Udang Sambal Petai"],
    ['menu-grilled-fish',"Ikan Bakar"],
    ['menu-jasmine',"White Thai Hom Mali Rice"],
    ['menu-brown-rice',"Brown Rice"],
    ['menu-sanger',"Burnt Ends Sanger"],
    ['menu-king-crab',"King Crab and Garlic Brown Butter"],
    ['menu-leek',"Leeks with Hazelnut and Brown Butter"],
    ['menu-fish-maw',"Double-Boiled Fish Bone Soup with Fish Maw"],
    ['menu-grouper',"Steamed Dragon Tiger Grouper, Olive Vegetable"],
    ['menu-abalone',"Braised Whole Three-Head South African Abalone, Mushroom, Seasonal Vegetable"],
    ['menu-lobster-noodles',"Poached Fish Noodle, Canadian Lobster Meat"],
  ]) define('name:'+clean(original),file,original)
  define('chilli-crab','chilli-crab','Chilli Crab|Chili Crab|Singapore Chilli Crab|Singapore Chilli Mud Crab|Signature Chilli Crab|Award-Winning Chilli Crab|Popular Singapore Style Chilli Crab|招牌辣椒蟹|辣椒螃蟹|辣椒蟹|新加坡辣椒蟹|新加坡辣椒焖螃蟹')
  define('pepper-crab','','Black Pepper Crab|Signature Black Pepper Crab|黑胡椒蟹|黑椒蟹|黑胡椒螃蟹')
  define('kaya-toast','kaya-toast','Hainan Toasted Bread with Butter + Kaya|Kaya Toast with Butter|Kaya Butter Toast|Kaya Toast|Traditional Kaya Toast|Butter Kaya Toast|Kaya & Butter Toast|咖椰吐司|传统咖椰吐司|咖椰烤吐司|咖椰牛油吐司|牛油咖椰吐司|咖椰多士')
  define('dry-laksa','dry-laksa','Dry Laksa|Dry Laksa Noodles|干拌叻沙|干叻沙|乾叻沙')
  define('xiao-long-bao','xiao-long-bao','Steamed Pork Xiao Long Bao|Pork Xiao Long Bao|Xiao Long Bao|Shanghai Xiao Long Bao|Signature Original Xiao Long Bao|Xiaolongbao|Steamed Pork Dumplings (Xiao Long Bao)|小笼包|上海小笼包|招牌原味小笼包|鲜肉小笼包|小籠包|鮮肉小籠包')
  define('chicken-rice','rice','Chicken Rice|Hainanese Chicken Rice|Hainan Chicken Rice|Hainan Chicken Rice with Steamed Chicken|Mandarin Chicken Rice|文华鸡饭|海南鸡饭|海南雞飯|白斩鸡饭|海南鸡肉饭')
  define('pork-rib-soup','../sg-ribs.jpg','Pork Ribs Soup|Pork Rib Soup|Pork Ribs Soup (Bak Kut Teh)|Bak Kut Teh|Bak Kut Teh Soup|肉骨茶|招牌肉骨茶|排骨肉骨茶|排骨汤')
  define('pepper-soup','soup','Pepper Soup|胡椒清汤')
  define('chicken-satay','../sg-satay.jpg','Chicken Satay|Satay Chicken|Chicken Satay Skewers|鸡肉沙爹|沙爹鸡肉串|鸡肉沙嗲')
  define('seafood-laksa','../sg-laksa.jpg','Singaporean Seafood Laksa|Seafood Laksa|海鲜叻沙|新加坡海鲜叻沙')
  define('katong-laksa','../sg-laksa.jpg','Katong Laksa|328 Katong Laksa|加东叻沙|叻沙|Laksa')
  define('nasi-lemak-chicken','../sg-nasi.jpg','Ayam Goreng Berempah Nasi Lemak|Nasi Lemak with Fried Chicken|Nasi Lemak Ayam Goreng Berempah|Nasi Lemak|椰浆鸡饭|炸鸡椰浆饭|香料炸鸡椰浆饭')
  define('beef-rendang','../sg-rendang.jpg','Beef Rendang|Rendang Beef|仁当牛肉|仁當牛肉')
  define('beef-noodles','../sg-beefnoodle.jpg','Beef Noodles|Beef Noodle Soup|Braised Beef Noodle Soup|Special Braised Beef Noodle Soup with Beef|Braised Beef Noodle Soup with Beef Brisket|红烧牛肉面|牛肉面|红烧牛肉汤面|紅燒牛肉麵')
  define('chicken-soup','../sg-soup.jpg','Chicken Soup|Steamed Chicken Soup|鸡汤|原盅鸡汤|原盅雞湯')
  define('salmon-nigiri','salmon-nigiri','Salmon Nigiri|Salmon Sushi|三文鱼寿司|三文鱼握寿司|鮭魚握壽司')
  define('iced-lemon-tea','tea','Ice Lemon Tea|Iced Lemon Tea|冰柠檬茶|冰檸檬茶|冻柠茶')
  define('greens','greens','Seasonal Greens|时蔬|清炒时蔬')
  define('rice','','Plain Rice|White Rice|Steamed Rice|Steamed White Rice|白饭|白米饭|白米飯|米饭')
  define('fried-mantou','fried-mantou','Fried Man Tou|Fried Mantou|Fried Bun|Deep Fried Mantou|Deep Fried Man Tou|Deep-fried Bun|Deep-fried / Steamed Mini Man Tou|炸馒头|炸小馒头|炸饅頭')
  define('sambal-kangkong','sambal-kangkong','Kang Kong Stir-fried with Sambal|Stir-fried Kang Kong with Sambal|Stir-Fried Kangkung with Belacan|Sambal Kangkong|Sambal Kang Kong|参巴空心菜|叁巴空心菜|参巴炒空心菜|参巴通菜|马来风光')
  define('pork-chop-rice','pork-chop-rice','Fried Rice with Pork Chop & Eggs|Fried Rice with Pork Chop|Pork Chop Fried Rice|Pork Chop Egg Fried Rice|排骨蛋炒饭|排骨炒饭|排骨蛋炒飯|猪排炒饭|猪扒蛋炒饭')
  define('mango-sago','','Chilled Mango Sago Pomelo|Mango Pomelo Sago|Mango Sago Pomelo|杨枝甘露|楊枝甘露')
  define('kueh-pie-tee','','Kuay Pie Tee|Kueh Pie Tee|娘惹小金杯|小金杯')
  define('chendol','','Chendol|Cendol|煎蕊')
  for (const [id,words] of references) {
    define(id,'',words)
    files.set(id,{src:'images/ref-'+id+'.jpg',kind:'reference'})
  }
  define('unadon','','Unagi Bowl|Unagi Rice Bowl')
  define('agedashi-tofu','','Age Tofu')
  define('roast-pork','','Roast Pork|烧肉')
  define('har-cheong-gai','','Prawn Paste Chicken|Crisp-fried Shrimp Paste Chicken|虾酱鸡|脆皮虾酱鸡')
  define('tuna-nigiri','','Maguro Sushi (Tuna)')
  define('eel-nigiri','','Unagi Sushi|鳗鱼寿司|烤鳗鱼握寿司')
  define('cold-soba','','Zaru Soba (Cold)|冷荞麦面')
  define('latte','','Hot Latte|Café Latte|热拿铁')
  define('cappuccino','','Hot Cappuccino|热卡布奇诺')
  define('fish-chips','',"COLLIN'S Fish & Chips|Best Fish & Chips|Battered Fish & Chips|Jack’s Breaded Fish & Chips|New England's Fish & Chips")
  define('mushroom-soup','','Creamy Mushroom|Cream of Wild Mushroom Soup')
  define('mac-cheese','','Mac ‘n’ Cheese')
  define('tiramisu','','Classic Italian Tiramisu')
  define('carbonara','','Classic Carbonara|Spaghettoni Carbonara')
  define('aglio-olio','','Spaghettoni Aglio Olio')
  define('bolognese','',"Jack's Classic Beef Bolognese")
  define('lasagna','','Homemade Beef Lasagna|Country-style Beef Lasagna')
  define('calamari','','Crispy Calamari Rings')
  define('fries','','Sea Salt Fries|海盐薯条')
  define('gyoza','','Pork Gyoza|猪肉煎饺')
  define('curry-puff','','Chicken & Potato Curry Puff')
  define('iced-milk-tea','','Ice Tea|Iced Milk Tea|冰奶茶')
  define('soft-boiled-eggs','','Soft-Boiled Eggs (2pcs)')
  define('bolognese','','Bolognese Spaghettini|Spaghettini Bolognese|博洛尼亚肉酱细意面')
  define('prata','','Roti Canai')
  define('fishball-noodles','','Fish Ball Noodles|Fishball Noodles|Fishball Mee|鱼丸面|魚丸麵')
  define('prawn-mee','','Prawn Noodles|Prawn Mee|虾面|蝦麵')
  define('bak-chor-mee','','Bak Chor Mee|Minced Pork Noodles|肉脞面|肉脞麵')
  define('soy-sauce-rice','','Soya Sauce Chicken Rice|Soy Sauce Chicken Rice|油鸡饭|豉油鸡饭')
  define('mee-rebus','','Mee Rebus Noodles')
  // Short ingredient names require context. The same fish can be served as a
  // rice bowl, sashimi or nigiri, each with a different photograph.
  function originalKey(original, category, translated) {
    if (!original) return ''
    if (/^(?:寿司|握寿司|握壽司|nigiri|sushi)$/i.test(category)) {
      if (['salmon','三文鱼','鮭魚'].includes(original)) return 'salmon-nigiri'
      if (['tuna','maguro','金枪鱼','鮪魚'].includes(original)) return 'tuna-nigiri'
      if (['grilled eel','unagi','烤鳗鱼'].includes(original)) return 'eel-nigiri'
    }
    if (original==='iced tea' && translated==='冰奶茶') return 'iced-milk-tea'
    if (original==='coffee' && translated==='南洋咖啡') return 'kopi'
    if (original==='carrot cake' && category==='点心') return 'turnip-cake'
    if (original==='japanese omelette' && category==='寿司') return 'tamagoyaki'
    if (/^(?:tuna|salmon|chicken|shrimp|pork|beef|squid|prawn|egg|mushroom|cheese|鸡肉|猪肉|牛肉|三文鱼|金枪鱼|虾)$/.test(original))
      return 'item:'+clean(category)+':'+original
    return aliases.get(original) || 'name:'+original
  }
  // Learn unambiguous Chinese equivalents only from the curated public catalogue.
  // Never use an AI translation or a guest's photo as the alias for another dish.
  const bilingual = new Map(), displayNames = new Map(), englishNames = new Map()
  for (const group of groups) for (const [,en,zh,category] of group.items) {
    if (!zh || !/\p{Script=Han}/u.test(zh)) continue
    const title=clean(zh)
    const original=clean(en)
    const id=originalKey(original,category,title)
    if (id.startsWith('item:') || id.endsWith('-nigiri')) continue
    // A local scan may reuse a verified display name only when the same
    // spelling has one meaning. Keep quantities and prices from the scan.
    if (!/\d/.test(zh) && !/[(（]/.test(zh)) {
      const prior=displayNames.get(original)
      displayNames.set(original,prior===undefined || prior===zh ? zh : null)
      const previous=englishNames.get(title)
      englishNames.set(title,previous===undefined || previous===en ? en : null)
    }
    if (aliases.has(title)) continue
    bilingual.set(title,bilingual.has(title) && bilingual.get(title)!==id ? null : id)
  }
  function identity(d) {
    const original = clean(d?.name_original || d?.en || d?.name || d?.name_translated)
    const translated = d?.name_translated || d?.name
    return bilingual.get(original) || originalKey(original,d?.category,translated)
  }
  const classicNames = {
    'chilli-crab':'辣椒蟹','pepper-crab':'黑胡椒蟹','xiao-long-bao':'小笼包',
    'soft-boiled-eggs':'半熟蛋','kaya-toast':'咖椰吐司','pork-chop-rice':'排骨蛋炒饭',
    'nasi-lemak-chicken':'椰浆饭','sambal-kangkong':'参巴空心菜','dry-laksa':'干拌叻沙'
  }
  const displayName=d=>displayNames.get(clean(d.en)) || classicNames[identity(d)]
  const englishName=d=>englishNames.get(clean(d.en))
  // New menu lookups use exact dish identity. Preserve the original file
  // registry and credits for earlier saved orders and their attachments.
  const portraits = new Map()
  for (const key of [
    'katong-laksa','soy-chicken','nasi-lemak-chicken','pork-rib-soup',
    'curry-puff','dosai','croissant','cheeseburger','margherita-pizza',
    'egg-mayo-sandwich','soy-milk','burrito','pad-thai','unadon','fish-chips',
    'dry-laksa','gyudon','soy-sauce-rice','chicken-rice','karaage','shackburger',
    'seafood-laksa','chicken-satay','beef-rendang','beef-noodles','wonton-soup',
    'shrimp-avocado-roll','har-cheong-gai','char-siew','bolognese','lasagna',
    'har-gow','char-kway-teow','hokkien-mee','chicken-soup'
  ]) portraits.set(key,{src:'images/dining-'+key+'.jpg',kind:'ai'})
  for (const [key,file] of [
    ['name:signature boiled chicken','white-chicken'],
    ['name:premium buta don','buta-don'],
    ['name:prime sirloin','sirloin'],
    ['item:串烧:chicken','satay-tori'],
    ['name:1/4 chicken','peri-peri'],
    ['name:white chrysanthemum','chrysanthemum'],
    ['name:sichuan style hot pot','sichuan-pot'],
    ['name:le signature trio shrimp ramen','shrimp-ramen'],
    ['name:samsui ginger chicken','ginger-chicken'],
    ['name:chargrilled steak','steak'],
    ['pepper-crab','crab-pepper']
  ]) portraits.set(key,{src:'images/dining-'+file+'.jpg',kind:'ai'})
  portraits.set('name:founder bak kut teh',portraits.get('pork-rib-soup'))
  // Shared portraits do not merge names, recipes, prices or portion IDs.
  // Each record names the photo, then the exact menu keys it can illustrate.
  for (const [file,...keys] of [
    ['ang-ku-kueh','name:black sesame ang ku kueh'],
    ['ayam-taliwang','name:nasi lemak ayam taliwang'],
    ['bak-chor-mee','bak-chor-mee','name:teochew mushroom minced pork noodles'],
    ['beef-kway-teow','name:beef kway teow'],
    ['beef-rendang','name:wagyu beef cheek rendang'],
    ['birds-nest','name:birds nest soup'],
    ['braised-duck','name:braised duck'],
    ['cai-fan','name:mixed rice'],
    ['carrot-cake','name:fried carrot cake','name:white fried carrot cake'],
    ['cereal-prawn','name:cereal butter prawns'],
    ['char-siew-wonton-soup','name:char siew wanton noodle soup'],
    ['chicken-tikka','name:chicken tikka masala'],
    ['chilli-ban-mian','name:chilli ban mian'],
    ['claypot-bkt','name:claypot bak kut teh'],
    ['claypot-prawn','name:claypot prawn noodle set'],
    ['claypot-rice','name:claypot chicken rice','name:claypot rice'],
    ['coconut-pancake','name:coconut pancake'],
    ['corn-dumplings','name:pork and corn dumpling'],
    ['crab-bee-hoon','name:fried rice vermicelli with crab'],
    ['crab-curry','name:crab curry'],
    ['curry-carrot-cake','name:black curry carrot cake'],
    ['curry-chicken-noodles','name:curry chicken noodles'],
    ['double-boiled','name:double boiled soup'],
    ['dry-prawn-mee','name:dry prawn noodles'],
    ['dry-wanton','name:dry wanton noodles'],
    ['duck-leg-noodles','name:roast duck leg with shrimp wanton noodles'],
    ['duck-rice','name:braised duck rice','name:duck rice'],
    ['egg-prata','name:egg prata'],
    ['egg-rice','name:plain egg rice'],
    ['fish-head-curry','name:fish head curry'],
    ['fishball-noodles','fishball-noodles'],
    ['fishball-soup','name:teochew fishball noodle soup'],
    ['fried-spring-chicken','name:fried spring chicken'],
    ['fruit-juice','name:fresh fruit juice'],
    ['fuzhou-oyster','name:fuzhou oyster cake'],
    ['grilled-squid','name:grilled whole squid'],
    ['grouper-soup','name:grouper soup'],
    ['gyoza-set','name:gyoza set (chicken & pork)'],
    ['hamburg-steak','name:keisuke prime beef hamburg steak set'],
    ['herbal-black-chicken','name:black chicken herbal soup'],
    ['herbal-mutton','name:herbal mutton soup'],
    ['herbal-ribs','name:herbal pork rib soup'],
    ['hokkien-mee','name:fried sotong prawn mee','name:fried prawn mee'],
    ['hor-fun','name:fried hor fun'],
    ['hotpot-meat','name:assorted beef & pork platter'],
    ['hotpot-seafood','name:deluxe beef & seafood buffet','name:beef & seafood premium set'],
    ['ikan-bilis-tofu','name:ikan bilis yong tau fu'],
    ['katong-laksa','name:nyonya laksa','name:prawn laksa'],
    ['kolo-mee','name:sarawak kolo mee'],
    ['korean-chicken','name:korean fried chicken'],
    ['kung-pao','name:kung pao chicken'],
    ['lor-mee','name:lor mee'],
    ['lotus-rib-soup','name:lotus root pork rib soup'],
    ['mala-xiang-guo','name:mala hotpot'],
    ['marita','name:marita pizza'],
    ['min-jiang','name:peanut min jiang kueh'],
    ['miso-cod','name:honey miso broiled black cod'],
    ['mutton-biryani','name:mutton briyani'],
    ['mutton-soup','name:mutton soup'],
    ['nasi-lemak-chicken','name:nasi lemak set'],
    ['organ-soup','name:pigs organ soup'],
    ['oyster-omelette','name:oyster omelette'],
    ['peanut-tangyuan','name:glutinous rice balls in peanut soup'],
    ['prawn-mee','name:big prawn noodles','prawn-mee'],
    ['putien-feast','name:joyous set'],
    ['ribs-prawn-mee','name:pork ribs prawn noodle'],
    ['saba-set','name:toro saba shioyaki set','name:charcoal grilled mackerel set'],
    ['sambal-stingray','name:sambal stingray'],
    ['sliced-fish-soup','name:sliced fish soup','name:mackerel soup'],
    ['som-tam','name:som tam'],
    ['spicy-pork-ramen','name:butakara spicy pork ramen'],
    ['spinach-soup','name:spinach soup'],
    ['steamed-seafood','name:hong kong style steamed seafood'],
    ['teochew-fish-porridge','name:teochew fish porridge','name:fish porridge'],
    ['teochew-kueh','name:handmade teochew kueh'],
    ['thai-wanton','name:thai wanton mee'],
    ['thunder-tea','name:hakka thunder tea rice'],
    ['tonkotsu','name:tonkotsu ramen','name:tonkotsu king ramen'],
    ['trotter-noodle','name:pork trotter noodles'],
    ['tu-tu-kueh','name:coconut tu tu kueh'],
    ['turtle-soup','name:turtle soup'],
    ['white-pepper-crab','name:white pepper crab'],
    ['yong-tau-foo','name:yong tau foo'],
  ]) {
    const image = portraits.get(file) || {src:'images/dining-'+file+'.jpg',kind:'ai'}
    for (const key of keys) portraits.set(key,image)
  }
  const menuArt = node ? require('./menu-art.js') : root.menuArt
  // Adding an illustration for a side dish must not displace a restaurant's hero.
  const coverCandidate = key => portraits.has(key) || files.has(key)
  // An unbound scan such as "Tea" cannot tell us whether the restaurant
  // serves plain tea or milk tea. Keep previously approved scan aliases.
  const branchOnly=new Set()
  for (const group of groups) for (const [token,en,name,category] of group.items) {
    if (!menuArt.variants.has(group.code+'/'+token)) continue
    const key=identity({en,name,category})
    if (!coverCandidate(key)) branchOnly.add(key)
  }
  const picture = key => portraits.get(key) || menuArt.dishes.get(key) || files.get(key)
  const catalogueImage = key => branchOnly.has(key) ? undefined : picture(key)
  const menuImage = (key,group,token) => menuArt.variants.get(group+'/'+token) || picture(key)
  const art = {identity,clean,displayName,englishName,lookup:d=>catalogueImage(identity(d)),
    files,portraits,catalogueImage,menuImage,coverCandidate,branchOnly}
  if (node) module.exports = art
  else root.dishArt = art
})(globalThis)
