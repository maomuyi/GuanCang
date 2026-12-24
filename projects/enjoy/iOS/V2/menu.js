// Local design fixtures. The fictional menu, prices, reviews and nutrition never overwrite public data.
;(() => {
  const image = (key) => (key ? '../sg-' + key + '.jpg' : '')
  const catalog = [
    [
      'bay',
      '南岸小馆',
      'South Bank Kitchen',
      'laksa',
      '新加坡菜',
      'Singaporean',
      '滨海湾 · Marina Bay',
      '8 Bayfront Walk',
      4.8,
      25,
      0.6,
      1,
      'complete',
      1.283,
      103.858,
    ],
    [
      'jumbo',
      '珍宝海鲜 · 河畔店',
      'JUMBO Seafood · Riverside',
      'crab',
      '新加坡菜',
      'Singaporean',
      '克拉码头 · Clarke Quay',
      '30 Merchant Road',
      4.7,
      68,
      1.4,
      1,
      'partial',
      1.289,
      103.844,
    ],
    [
      'song',
      '松发肉骨茶 · 新桥路',
      'Song Fa · New Bridge',
      'ribs',
      '新加坡菜',
      'Singaporean',
      '克拉码头 · Clarke Quay',
      '11 New Bridge Road',
      4.6,
      15,
      1.6,
      1,
      'partial',
      1.288,
      103.848,
    ],
    [
      'coconut',
      '椰子俱乐部 · 美芝路',
      'The Coconut Club · Beach Road',
      'nasi',
      '马来菜',
      'Malay',
      '甘榜格南 · Kampong Gelam',
      '269 Beach Road',
      4.7,
      32,
      2.1,
      1,
      'old',
      1.301,
      103.86,
    ],
    [
      'din',
      '鼎泰丰 · 乌节路',
      'Din Tai Fung · Orchard',
      'dumpling',
      '中餐',
      'Chinese',
      '乌节路 · Orchard',
      '290 Orchard Road',
      4.5,
      28,
      3.5,
      1,
      'partial',
      1.303,
      103.835,
    ],
    [
      'stall',
      '阿成牛肉面',
      'Ah Seng Beef Noodles',
      'beefnoodle',
      '中餐',
      'Chinese',
      '牛车水 · Chinatown',
      'Chinatown Complex #02-118',
      4.6,
      8,
      1.9,
      1,
      'complete',
      1.282,
      103.843,
    ],
    [
      'branch',
      '南岸小馆 · 加东',
      'South Bank Kitchen · Katong',
      'satay',
      '新加坡菜',
      'Singaporean',
      '加东 · Katong',
      '12 East Coast Road',
      4.4,
      23,
      5.7,
      0,
      'old',
      1.304,
      103.904,
    ],
    [
      'empty',
      '香叶小厨',
      'Pandan Kitchen',
      'rendang',
      '马来菜',
      'Malay',
      '芽笼 · Geylang',
      '19 Geylang Road',
      4.2,
      19,
      4,
      0,
      'none',
      1.313,
      103.88,
    ],
  ]
  // Specialties remain searchable without becoming cuisine filters.
  const specialties = {
    jumbo: ['海鲜', 'Seafood'],
    song: ['肉骨茶', 'Bak kut teh'],
    stall: ['面食', 'Noodles'],
  }
  window.sampleStores = catalog.map(
    ([
      id,
      name,
      en,
      img,
      category,
      categoryEn,
      area,
      address,
      rating,
      avg,
      distance,
      open,
      coverage,
      lat,
      lng,
    ]) => ({
      id,
      name,
      en,
      img: image(img),
      specialties: specialties[id] || [],
      category,
      categoryEn,
      area,
      address,
      rating,
      avg,
      distance,
      open: !!open,
      coverage,
      lat,
      lng,
      currency: 'SGD',
      hours: open ? '11:00–21:30' : '17:30–22:00',
      brand: ['bay', 'branch'].includes(id) ? 'south' : id,
    }),
  )
  const food = {
    nasi: [
      '椰浆鸡饭',
      'Nasi Lemak',
      'nasi',
      12,
      '主食',
      'Mains',
      '椰香米饭配炸鸡、鸡蛋、花生和参巴酱',
      'Coconut rice, fried chicken, egg, peanuts and sambal',
      620,
      31,
      64,
      27,
    ],
    satay: [
      '鸡肉沙爹',
      'Chicken Satay',
      'satay',
      10,
      '小食',
      'Sides',
      '炭烤鸡肉串，配花生蘸酱，四串',
      'Four grilled chicken skewers with peanut sauce',
      330,
      27,
      12,
      19,
    ],
    laksa: [
      '海鲜叻沙',
      'Seafood Laksa',
      'laksa',
      14,
      '主食',
      'Mains',
      '椰奶虾汤、米粉、鱼饼和蛤蜊，微辣',
      'Rice noodles in a mildly spicy coconut prawn broth with fish cake and clams',
      510,
      22,
      56,
      22,
    ],
    rendang: [
      '仁当牛肉',
      'Beef Rendang',
      'rendang',
      18,
      '主菜',
      'Plates',
      '牛肉与椰奶、香茅慢炖，香辣浓郁',
      'Beef slowly braised in coconut milk, lemongrass and chilli',
      420,
      34,
      10,
      26,
    ],
    soup: [
      '胡椒清汤',
      'Pepper Soup',
      '',
      6,
      '汤品',
      'Soups',
      '猪骨高汤、蒜与白胡椒',
      'Pork broth, garlic and white pepper',
      110,
      9,
      5,
      6,
    ],
    dumpling: [
      '鲜肉小笼包',
      'Pork Xiao Long Bao',
      'dumpling',
      9,
      '小食',
      'Sides',
      '薄面皮包猪肉汤馅，六只',
      'Six steamed wheat dumplings with pork and broth',
      290,
      16,
      34,
      10,
    ],
    ribs: [
      '招牌肉骨茶',
      'Bak Kut Teh',
      'ribs',
      11,
      '汤品',
      'Soups',
      '猪肋排、蒜头、白胡椒慢煮',
      'Pork ribs simmered with garlic and white pepper',
      320,
      30,
      5,
      20,
    ],
    beef: [
      '牛肉面',
      'Beef Noodles',
      'beefnoodle',
      8,
      '主食',
      'Mains',
      '牛肉、面条、香菜与牛骨汤',
      'Beef, wheat noodles, coriander and broth',
      460,
      26,
      58,
      14,
    ],
    crab: [
      '辣椒螃蟹',
      'Chilli Crab',
      'crab',
      9,
      '海鲜',
      'Seafood',
      '按每 100 克计价，含蟹、鸡蛋和辣椒',
      'Per 100 g. Crab with egg and chilli sauce',
      180,
      16,
      11,
      8,
    ],
    fish: [
      '今日鲜鱼',
      'Catch of the Day',
      '',
      null,
      '海鲜',
      'Seafood',
      '品种、做法和价格请向店员确认',
      'Ask about the fish, preparation and market price',
    ],
    rice: [
      '海南鸡饭',
      'Hainanese Chicken Rice',
      '',
      7,
      '主食',
      'Mains',
      '鸡肉、鸡汤米饭，可选加料',
      'Chicken with fragrant rice and optional extras',
      470,
      24,
      58,
      15,
    ],
    set: [
      '南岸午市套餐',
      'Lunch Set',
      '',
      19,
      '套餐',
      'Sets',
      '选一份主食和一杯饮料',
      'Choose a main and a drink',
    ],
    buffet: [
      '南洋晚市自助',
      'Evening Buffet',
      '',
      39,
      '套餐',
      'Sets',
      '按成人和儿童人数计费',
      'Charged by adult and child count',
    ],
    tea: [
      '冰柠檬茶',
      'Iced Lemon Tea',
      '',
      4,
      '饮品',
      'Drinks',
      '红茶、柠檬、糖浆',
      'Black tea, lemon and syrup',
      80,
      0,
      20,
      0,
    ],
    greens: [
      '时蔬',
      'Seasonal Greens',
      '',
      8,
      '主菜',
      'Plates',
      '按所选做法现炒',
      'Wok-fried greens, prepared to order',
      110,
      3,
      9,
      7,
    ],
  }
  // Presentation and counted servings belong to these menu entries only.
  // Matching a photographed name must never import their portion or calorie values.
  const serving = {
    nasi: ['椰香饭配炸鸡','Coconut rice with fried chicken'],
    satay: ['炭烤肉串','Grilled skewers','4 串','4 skewers'],
    laksa: ['椰奶汤粉，微辣','Mildly spicy noodle soup'],
    rendang: ['香辣慢炖牛肉','Spiced beef stew'],
    soup: ['胡椒猪骨汤','Peppery pork broth'],
    dumpling: ['蒸制汤包','Steamed soup dumplings','6 只','6 pieces'],
    ribs: ['猪肋排清汤','Pork rib soup'],
    beef: ['牛肉汤面','Beef noodle soup','可选大小','Choose size'],
    crab: ['辣椒酱烧蟹','Crab in chilli sauce','称重','By weight'],
    fish: ['做法待确认','Ask about preparation'],
    rice: ['鸡肉配香饭','Chicken with rice'],
    set: ['主食加饮品','Main and drink','各 1 份','1 each'],
    buffet: ['自助餐','Buffet','按人数','Per guest'],
    tea: ['冷饮','Chilled tea'],
    greens: ['现炒，可选做法','Stir-fried to order'],
  }
  const kinds = {
    crab: 'weight',
    fish: 'market',
    rice: 'extras',
    set: 'set',
    buffet: 'buffet',
    greens: 'cook',
    beef: 'size',
  }
  function fixture(store, key, price) {
    const [
      name,
      en,
      img,
      base,
      category,
      categoryEn,
      ingredients,
      ingredientsEn,
      kcal,
      protein,
      carbs,
      fat,
    ] = food[key]
    const art = dishArt.lookup({en})
    return {
      id: store + '-' + key,
      store,
      name,
      en,
      img: art?.src || image(img),
      imageKind: art?.kind || 'reference',
      price: price ?? base,
      category,
      categoryEn,
      ingredients,
      ingredientsEn,
      // Only these samples define a counted serving or a documented weight.
      ...(['satay','dumpling','crab'].includes(key) ? {kcal,protein,carbs,fat} : {}),
      serving:serving[key],
      kind: kinds[key] || '',
      signature: ['nasi', 'laksa', 'satay', 'crab', 'ribs', 'dumpling', 'beef'].includes(key),
      period: key === 'set' ? 'lunch' : key === 'buffet' ? 'dinner' : '',
    }
  }
  window.sampleDishes = [
    ...'nasi satay laksa rendang soup dumpling rice beef greens crab fish set buffet tea'
      .split(' ')
      .map((k) => fixture('bay', k)),
    ...Object.entries({
      jumbo: ['crab', 'fish', 'greens'],
      song: ['ribs', 'soup', 'greens'],
      coconut: ['nasi', 'satay', 'rendang'],
      din: ['dumpling', 'beef', 'greens'],
      stall: ['beef', 'soup', 'tea'],
      branch: ['satay', 'laksa', 'nasi'],
    }).flatMap(([id, keys]) =>
      keys.map((k) => fixture(id, k, id === 'branch' ? food[k][3] + 2 : undefined)),
    ),
  ]
  window.menuItem = (d) => {
    const image=menuPhoto(d)
    const illustration=image?.kind==='ai' && image.src.startsWith('data:') ? dishArt.identity(d) : ''
    return {
      dish: d.id,
      name: d.name,
      en: d.en,
      price: d.price,
      qty: 1,
      spec: d.spec || '',
      ...(illustration ? {illustration,img:''} : {img:image?.src || ''}),
      source: image?.label || '',
      photoKind: image?.kind || '',
      nutritionBasis: d.spec || (d.kind==='weight' ? '' : d.serving?.[2]) || '',
      locked: true,
      kcal: d.kcal,
      ...(d.kcalRange ? {kcalRange:[...d.kcalRange]} : {}),
      ...dishEnergy.snapshot(d),
      protein: d.protein,
      carbs: d.carbs,
      fat: d.fat,
    }
  }
  const E = (x) => esc(String(x ?? '')),
    tr = (a, b) => t(a, b)
  const B = (label, action, css = '', extra = '') =>
    '<button type="button" class="' +
    css +
    '" onclick="' +
    E(action) +
    '" ' +
    extra +
    '>' +
    label +
    '</button>'
  const G = (label, id, p, css = 'm-link') =>
    B(label, 'go(' + JSON.stringify(id) + ',' + JSON.stringify(p) + ')', css)
  const wrap = (heading, body, right = '') =>
    title(heading, right) + '<div class="m-view">' + body + '</div>'
  const row = (a, b) => '<div class="m-row m-between">' + a + b + '</div>',
    note = (x) => '<p class="m-note">' + x + '</p>'
  const link = (label, call) => B(label, 'mn.' + call, 'm-link')
  const opts = (values, v) =>
    values
      .map(
        ([id, label]) =>
          '<option value="' + E(id) + '" ' + (v === id ? 'selected' : '') + '>' + E(label) + '</option>',
      )
      .join('')
  const label = (a, b) => (s.lang === 'en' ? b : a)
  const text = (d) => E(name(d)),
    desc = (d) => E(label(d.ingredients, d.ingredientsEn) || d.ingredients),
    cat = (d) => label(d.category, d.categoryEn) || d.category
  const raw = (d) => E(label(d.en, d.name))
  const price = (d) => E(displayPrice(d))

  // Local reference credits follow singapore/MENUS.md. Private journal images never enter this catalogue.
  const credits = {
    'sg-ribs.jpg': [
      'Chainwit.',
      'Song Fa Bak Kut Teh, New Bridge Rd, Singapore (2023) 06.jpg',
      'CC BY 4.0',
      'https://commons.wikimedia.org/wiki/File:Song_Fa_Bak_Kut_Teh,_New_Bridge_Rd,_Singapore_(2023)_06.jpg',
      'https://creativecommons.org/licenses/by/4.0',
    ],
    'sg-crab.jpg': [
      'Zheng Zhou',
      'Singaporean chili crab (made with mud crab).jpg',
      'CC BY-SA 4.0',
      'https://commons.wikimedia.org/wiki/File:Singaporean_chili_crab_(made_with_mud_crab).jpg',
      'https://creativecommons.org/licenses/by-sa/4.0',
    ],
    'sg-satay.jpg': [
      'MardianaAlias',
      'Local Satay.jpg',
      'CC BY-SA 4.0',
      'https://commons.wikimedia.org/wiki/File:Local_Satay.jpg',
      'https://creativecommons.org/licenses/by-sa/4.0',
    ],
    'sg-beefnoodle.jpg': [
      'Banej',
      'Braised Beef Noodle Soup with Beef Brisket From Din Tai Fung Singapore.jpg',
      'CC BY-SA 3.0',
      'https://commons.wikimedia.org/wiki/File:Braised_Beef_Noodle_Soup_with_Beef_Brisket_From_Din_Tai_Fung_Singapore.jpg',
      'https://creativecommons.org/licenses/by-sa/3.0',
    ],
    'sg-nasi.jpg': [
      'Banej',
      'Nasi Lemak by Banej, Singapore Nov 2017.jpg',
      'CC BY-SA 3.0',
      'https://commons.wikimedia.org/wiki/File:Nasi_Lemak_by_Banej,_Singapore_Nov_2017.jpg',
      'https://creativecommons.org/licenses/by-sa/3.0',
    ],
    'sg-soup.jpg': [
      'ProjectManhattan',
      'Chicken Soup.jpg',
      'CC BY-SA 3.0',
      'https://commons.wikimedia.org/wiki/File:Chicken_Soup.jpg',
      'https://creativecommons.org/licenses/by-sa/3.0',
    ],
    'sg-rendang.jpg': [
      'False Positives',
      'Beef rendang from Lion City Restaurant.jpg',
      'CC BY 2.0',
      'https://commons.wikimedia.org/wiki/File:Beef_rendang_from_Lion_City_Restaurant.jpg',
      'https://creativecommons.org/licenses/by/2.0',
    ],
    'sg-dumpling.jpg': [
      'Banej',
      'Xiao Long Bao by Banej in Singapore.jpg',
      'CC BY-SA 3.0',
      'https://commons.wikimedia.org/wiki/File:Xiao_Long_Bao_by_Banej_in_Singapore.jpg',
      'https://creativecommons.org/licenses/by-sa/3.0',
    ],
    'sg-laksa.jpg': [
      'JaventheAlderick',
      'Bowl of Katong Laksa.jpg',
      'CC BY-SA 4.0',
      'https://commons.wikimedia.org/wiki/File:Bowl_of_Katong_Laksa.jpg',
      'https://creativecommons.org/licenses/by-sa/4.0',
    ],
  }
  for (const [id,,credit] of foodPhotos) credits['ref-'+id+'.jpg']=credit
  function publicPhotos(d) {
    if (!d) return []
    const kinds = ['merchant', 'authorized', 'reference', 'ai']
    const labels = [
      tr('商家图片', 'Merchant'),
      tr('授权实拍', 'Guest photo'),
      tr('菜式示意','Illustration'),
      tr('AI 生成', 'AI-generated'),
    ]
    const shared = !d.img && artLibrary.lookup(d)
    const candidates = [
      ...(d.photos || []),
      ...(shared ? [shared] : []),
      ...(d.img ? [{ src: d.img, kind: d.imageKind || 'reference', authorized: d.authorized }] : []),
      ...(d.moreImages || []).map((src) => ({ src, kind: 'reference' })),
    ]
    const valid = candidates.filter(
      (x) =>
        x?.src &&
        kinds.includes(x.kind) &&
        (!['merchant', 'authorized'].includes(x.kind) || x.authorized === true),
    )
    return valid
      .sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind))
      .filter((x, i, a) => a.findIndex((y) => y.src === x.src) === i)
      .map((x) => ({ ...x, label: labels[kinds.indexOf(x.kind)] }))
  }
  window.menuPhoto = (d) => publicPhotos(d)[0] || null
  // Saved meals carry a reference, so adding the same dish never copies a
  // base64 illustration into each basket, backup and journal entry.
  window.itemImage = i => i?.img || (i?.illustration && artLibrary.lookup(i)?.src) || ''
  window.itemPhotoLabel = i => {
    if (!itemImage(i)) return ''
    if (i.photoKind==='ai') return tr('AI 生成','AI-generated')
    if (i.photoKind==='authorized') return tr('授权实拍','Guest photo')
    if (i.photoKind==='merchant') return tr('商家图片','Merchant')
    return tr('菜式示意','Illustration')
  }
  // Small catalogue photos carry a short AI mark. Keep their full origin
  // in the accessible name and on the photo itself in the detail view.
  window.guideThumbnail = (src,kind,origin,alt='',css='') =>
    '<img loading="lazy" decoding="async" class="'+css+'" alt="'+E([alt,origin].filter(Boolean).join(' · '))+'" src="'+E(src)+'">'+
    (kind==='ai' ? '<span class="thumb-ai" aria-hidden="true">AI</span>' : '')
  window.showMenuOriginal = d => !store(d?.store)?.guide || (s.lang!=='en' && (d.ambiguousName || !!seating.kind(d)))
  // Menu illustrations are never copied to the journal's personal photo fields.
  window.menuThumbnail = item => itemImage(item)
    ? '<figure class="table-thumb">'+pic(itemImage(item))+'<small>'+E(itemPhotoLabel(item))+'</small></figure>' : ''
  const photoButton = (src, title, css='', imgClass='') => src ? B(
    pic(src,imgClass), 'mn.previewImage(this,true)', 'picture-open '+css,
    'aria-haspopup="dialog" aria-label="'+E(tr('查看大图 · ','View photo · ')+title)+'"') : ''
  window.servingNote = d => {
    const [zh,en,sizeZh,sizeEn]=d.serving || []
    const form=zh ? tr(zh,en) : scanFlow.style(d)?.flavour
    const size=d.spec || (sizeZh ? tr(sizeZh,sizeEn) : tr('份量未知','Portion unknown'))
    return [form,size].filter(Boolean).join(' · ')
  }
  // Use category illustrations where there is no dish photo.
  const categoryArt = {
    market:'M6 16Q17 2 30 16Q17 30 6 16ZM28 16l7-6v12l-7-6ZM17 10q5 6 0 12M12 15h.1',
    set:'M5 8h30v19H5zM20 8v19M20 17h15M9 16h7q0 5-3.5 5T9 16ZM10 13h5M24 13h7M24 22h7',
    buffet:'M4 23h32M7 20a13 11 0 0 1 26 0ZM18 6h4M20 6v3M10 27h20',
  }
  const art = (d,compact=false) => {
    const image = menuPhoto(d)
    return (
      '<span class="m-pic">' +
      (image
        ? compact ? guideThumbnail(image.src,image.kind,image.label,name(d)) :
          '<img loading="lazy" decoding="async" alt="' + text(d) + '" src="' + E(image.src) + '">' +
          '<em>'+E(image.label)+'</em>'
        : '<span class="m-nophoto">' + (categoryArt[d.kind]
          ? '<svg aria-hidden="true" viewBox="0 0 40 34"><path d="'+categoryArt[d.kind]+'"/></svg>' + tr('暂无菜图','No dish photo')
          : tr('暂无图','No photo')) + '</span>') +
      '</span>'
    )
  }
  function gallery(d, visits, cover=false) {
    const images = [
      ...publicPhotos(d).map(x=>x.kind==='reference'?{...x,label:tr('菜式参考','Reference image')}:x),
      ...visits
        .filter(({ item }) => item.photo)
        .map(({ item, meal }) => ({
          src: item.photo,
          label: tr('我的照片 · 仅自己', 'My photo · Private') + ' · ' + meal.date,
        })),
    ]
    if (!images.length) return {content:'',credits:''}
    const attrs = images.flatMap((x) => {
      const credit = credits[x.src.split('/').pop()]
      if (!credit) return []
      const [author, title, lic, url, terms] = credit
      return [
        '<p>' +
          E(title) +
          ' · ' +
          E(author) +
          ' · ' +
          E(lic) +
          '</p><small>' +
          E(url) +
          '<br>' +
          E(terms) +
          '</small>',
      ]
    })
    return {
      content:'<div class="m-strip m-gallery"'+(cover?' data-cover':'')+'>' +
      images
        .map(
          (x, i) =>
            '<figure class="m-hero">' + m.photo(x.src,[name(d),x.label].filter(Boolean).join(' · ')) +
            (x.label ? '<em>' + E(x.label) + '</em>' : '') +
            (images.length > 1 ? '<span>' + (i + 1) + ' / ' + images.length + '</span>' : '') +
            '</figure>',
        )
        .join('') +
      '</div>',
      credits:attrs.length
        ? '<details class="m-credit"><summary>' +
          tr('图片来源与许可', 'Image credits and licences') +
          '</summary>' +
          [...new Set(attrs)].join('') +
          note(
            tr(
              '原图来自 Wikimedia Commons，已缩小和压缩，显示时可能裁切。',
              'Wikimedia Commons images resized and compressed. Display may crop edges.',
            ),
          ) +
          '</details>'
        : ''
    }
  }
  const menu = v => menuFor(v.id)
  const active = (v) => {
    // Never fall through to another meal when the intended table closes.
    if (p().chooseTable) return
    if (current().p.targetTable) return targetFor(v)
    const pinned = menuTableId(v.id)
    const matches = activeTables().filter((a) => a.store === v.id)
    return pinned ? matches.find((a) => a.id === pinned) : matches.length === 1 ? matches[0] : undefined
  }

  const venueKey = (v) => v?.publicId || v?.privateParent || v?.id
  const findMeal = (v) =>
    s.meals
      .filter((a) => venueKey(store(a.store)) === venueKey(v))
      .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')))
  function feedback(o, isDish) {
    const mood = { yes: tr('喜欢', 'Liked'), ok: tr('一般', 'Okay'), no: tr('不喜欢', 'Disliked') }[
      o.like
    ]
    const again =
      o.again === 'yes'
        ? isDish
          ? tr('想再点', 'Order again')
          : tr('愿意再来', 'Visit again')
        : o.again === 'no'
          ? isDish
            ? tr('不再点', 'Skip next time')
            : tr('不再来', 'Would not return')
          : ''
    return [mood, again].filter(Boolean).join(' · ')
  }
  // An exact bilingual menu match is only used for private recall within the same branch.
  const dishKey = (d) => d?.publicDish || d?.id
  const visitsFor = (d) =>
    findMeal(store(d.store)).flatMap((meal) =>
      meal.items
        .filter((item) => !item.skip && (item.dish === d.id || dishKey(dish(item.dish)) === dishKey(d)))
        .map((item) => ({ meal, item })),
    )
  // A saved item, a past visit and an explicit preference are different signals.
  function dishSignal(d, includeSaved = true) {
    const key = dishKey(d)
    if (d.soldOut || [key,d.id].some(k=>s.hiddenLikes?.includes('dish:'+k))) return
    const visits = visitsFor(d)
    const last = visits.find(({item})=>item.again || item.like)?.item
    if (last && s.hiddenLikes?.includes('dish:'+last.dish)) return
    if (last?.again === 'no' || last?.like === 'no')
      return {skip:true,label:last.again==='no' ? tr('上次选了不再点','Skip next time') : tr('上次不喜欢','Disliked')}
    const vote=agentTools.memory.preference(d)
    if (vote<0) return {skip:true,label:tr('你标记过不喜欢','Disliked')}
    if (last?.again === 'yes')
      return {label:tr('想再点','Order again'), reason:tr('你标记过「想再点」','You’d order this again')}
    if (last?.like === 'yes')
      return {label:tr('上次喜欢','Liked'), reason:tr('你之前喜欢这道菜','You liked this dish')}
    if (vote>0) return {label:tr('口味测试喜欢','Liked in quiz'), reason:tr('口味测试中喜欢过','Liked in your taste quiz')}
    if (includeSaved && (s.favDishes.includes(d.id) || s.favDishes.includes(key)))
      return {label:tr('已收藏','Saved'),reason:tr('已收藏到「想吃」','Saved to Want to try')}
    const count = new Set(visits.map(x=>x.meal.id)).size
    if (count) return {label:tr('吃过 '+count+' 次','Tried '+count+'×')}
  }
  const pickReason = (d, includeSaved=true) => dishSignal(d,includeSaved)?.reason || ''
  window.menuPickReason = pickReason
  window.dishSignal = dishSignal
  const listButton = (kind, id) =>
    B(
      icon('list')+tr('加入自建清单', 'Add to custom list'),
      'saveToList(' + JSON.stringify(kind) + ',' + JSON.stringify(id) + ')',
      'm-link',
    )
  const fav = (kind, id) =>
    B(
      icon('heart'),
      'favorite(' + JSON.stringify(kind) + ',' + JSON.stringify(id) + ')',
      'icon-action',
      'aria-label="' +
        E(tr('收藏', 'Save')) +
        '" data-favorite="' +
        kind +
        '" aria-pressed="' +
        (kind === 'store' ? s.favStores : s.favDishes).includes(id) +
        '"',
    )
  const missing = () =>
    wrap(
      'ENJOY',
      note(
        tr('此内容已不可用，请返回重新选择。', 'This item is unavailable. Go back to choose another.'),
      ),
    )
  const p = () => current().p
  const set = (k, v) => {
    if (k === 'targetTable') {
      delete p().chooseTable
      delete p().forTable
    }
    if (k === 'period') delete p().categoryTarget
    if (k==='index' || k==='cn')scanLight.resetPage(p())
    p()[k] = v
    render()
  }
  const action = (k, v) => 'mn.set(' + JSON.stringify(k) + ',' + JSON.stringify(v) + ')'
  const tabs = (key, items, selected) =>
    '<div class="m-tabs" role="tablist">' +
    items
      .map(([id, txt]) =>
        B(txt, action(key, id), '', 'role="tab" aria-selected="' + (selected === id) + '"'),
      )
      .join('') +
    '</div>'
  const m = (window.mn = { set, photo:photoButton })
  // Scans stay in the owner's private catalogue. A diner can send a selected line
  // to an existing table only when its branch and currency both match.
  const scanTargets = (v) =>
    v?.publicId && store(v.publicId)?.currency === v.currency
      ? activeTables().filter((a) => a.store === v.publicId)
      : []
  const targetFor = (v) => scanTargets(v).find((a) => a.id === p().targetTable)
  const targetNote = (v) =>
    targetFor(v) ? note(tr('加到原桌 · ', 'Adding to ') + E(tableLabel(targetFor(v)))) : ''
  m.selectTarget = () =>
    choose(tr('现场菜加到哪一桌？', 'Where should scanned dishes go?'), [
      [tr('单独使用现场菜单', 'Keep the scan separate'), () => set('targetTable', '')],
      ...scanTargets(store(p().store)).map((a) => [tableLabel(a), () => set('targetTable', a.id)]),
    ])
  function addSelection(d, item, done) {
    if (p().chooseTable || ((p().targetTable || menuTableId(d.store)) && !active(store(d.store))))
      return m.switchTable(d.store, done && (() => addSelection(d, item, done)))
    // Keep the options image mounted for the launch measurement. Only a
    // successful table edit reaches this hook; an opened sheet never counts.
    const added = saved => {
      if (saved) dishFlight.added(d)
      done?.()
    }
    if (!p().targetTable) return addItem(d.store, item, added)
    const a = targetFor(store(d.store))
    if (!a)
      return toast(
        tr('原桌已不可用，请回菜单重新选择。', 'That table is unavailable. Choose again from the menu.'),
      )
    const same = a.items.find(
      (i) =>
        !i.partyMember && i.dish === item.dish && i.spec === item.spec && i.price === item.price && (i.note || '') === (item.note || ''),
    )
    if (same && !a.shared && a.status !== 'dining') {
      if (window.beforeAdd(a, item) === false) return
      same.qty += Number(item.qty) || 1
      s.active = a.id
      added(save())
      render()
      return
    }
    const duplicate = a.items.some((i) => dishKey(dish(i.dish)) === dishKey(d))
    if (
      (duplicate || a.shared) &&
      !confirm(
        (duplicate
          ? tr('这桌已有同名菜，保留原价并另加一项？', 'Keep the existing line and add a separate one?') +
            ' '
          : '') +
          (a.shared ? tr('成员会看到这道菜和备注。', 'Members can see this dish and its note.') : ''),
      )
    )
      return
    if (window.beforeAdd?.(a, item) === false) return
    a.items.push(item)
    s.active = a.id
    const stored = save()
    added(stored)
    if (!render() || !stored) return
    toast(tr('已加入原桌', 'Added to the existing table'))
  }
  m.openTable = (id, screen) => {
    if (p().chooseTable) return m.switchTable(id)
    if (current().id==='D03' && window.speechSynthesis?.speaking) speechSynthesis.cancel()
    const open = target => {
      if (screen === 'T02' && !s.offline) return openMealAssistant(id, target)
      // When adding to the same table, reuse it and its original return path.
      if (screen==='T01' && target) {
        // A dish, its source and the menu can each sit between a table
        // and the receipt. Pop only that continuous, same-branch visit.
        for (let i=historyV2.length-2;i>=0;i--) {
          const prior=historyV2[i]
          if (prior.id==='T01' && prior.p.table===target.id && !prior.p.resize) {
            if (picker.open) picker.close()
            historyV2.splice(i+2)
            return back()
          }
          if (!['D01','D02','D03'].includes(prior.id) || prior.p.store!==id ||
              (prior.p.forTable && prior.p.forTable!==target.id)) break
        }
      }
      go(screen, {table:(target || newTable(id)).id})
    }
    const linked = targetFor(store(id))
    if (linked) return open(linked)
    const pinned = menuTableId(id)
    if (pinned || p().targetTable) {
      const chosen = active(store(id))
      if (!chosen) return m.switchTable(id)
      return open(chosen)
    }
    const matches = activeTables().filter((a) => a.store === id)
    if (matches.length > 1)
      return choose(tr('选择一桌', 'Choose a table'), [
        ...matches.map((a) => [tableLabel(a), () => open(a)]),
        [tr('另开一桌', 'New table'), () => open()],
      ])
    open(matches[0])
  }
  m.quick = (id) => {
    const d = dish(id)
    if (d.kind) m.openOptions({ store: d.store, dish: id })
    else addSelection(d, menuItem(d))
  }
  const add = (d,label=text(d)) =>
    B(
      d.kind ? tr('选规格','Options') : '<span>+</span>',
      'mn.quick(' + JSON.stringify(d.id) + ')',
      d.kind ? 'm-add option-add' : 'm-add',
      'data-add="' +
        E(d.id) +
        '" data-motion-key="add-' +
        E(d.id) +
        '" aria-label="' +
        E(tr('加入或选择规格 ', 'Add or customise ')) +
        label + '"'+ (d.spec ? ' aria-description="'+E(sgGuide.portion(d).spec || d.spec)+'"' : ''),
    )
  const dishLink = (d, html, css = 'm-title') =>
    G(html, 'D03', { store: d.store, dish: d.id, targetTable: p().targetTable, chooseTable: p().chooseTable }, css)
  function menuPrice(d, dated = false, editing) {
    const v = store(d.store),
      a = editing || targetFor(v) || active(v),
      to = s.currency || 'SGD'
    if (d.price == null) return price(d)
    const fx = enjoyRates.get(d.currency || v.currency, to, a)
    if (!fx) return price(d)
    return (
      price(d) +
      '<small class="m-fx">≈ ' +
      money(d.price * fx.rate, to) + priceUnit(d) +
      (dated ? ' · ' + E(enjoyRates.label(fx)) : fx.cached ? tr(' · 缓存',' · Cached') : '') +
      '</small>'
    )
  }
  // Surface search restrictions before the first tap, without creating a table.
  function menuContext(v) {
    const selected = active(v)
    if (selected || p().chooseTable || p().targetTable || menuTableId(v.id) ||
        activeTables().some(a => a.store === v.id)) return selected
    return tableDraft(v.id)
  }
  const warningFor = (d, a) =>
    dishConflict(a, d)
      ? '<p class="m-warning">' +
        tr('可能涉及忌口，请核对', 'Possible dietary conflict. Check with staff.') +
        '</p>'
      : ''
  function dietaryNotice(v, picks = []) {
    const a = menuPreferences(active(v))
    if (!hasLimits(a || menuContext(v))) return ''
    return (
      '<section class="diet-notice">' +
      '<strong>' +
      (a?.budget ? tr('预算 ', 'Budget ') + money(a.budget, v.currency) + ' · ' : '') +
      tr('逐道向店员确认', 'Check each dish with staff') +
      '</strong>' +
      note(
        tr(
          '按菜单文字提示可能冲突。未标记也请核实配料和做法。',
          'Flags indicate possible conflicts. Unmarked dishes may also contain restricted ingredients.',
        ),
      ) +
      (a && !a.items.length && picks.length
        ? B(
            E(picks.map(name).join(' + ')) +
              '<small>' +
              a.count +
              tr(' 人 · 各 1 份 · ', ' diners · 1 each · ') +
              diningSummary({ ...a, items: picks.map((d) => menuItem(d)) }).label +
              ' ' +
              money(bill({ ...a, items: picks.map((d) => menuItem(d)) }), v.currency) +
              '</small><b>' +
              tr('查看待核实搭配', 'Review this combination') +
              ' ›</b>',
            'reviewShortlist()',
            'review-set',
          )
        : '') +
      row(
        G(tr('帮我问店员', 'Ask staff'), 'X05', { table: a?.id }),
        a ? G(tr('改条件', 'Preferences'), 'T02', { table: a.id }) : '',
      ) +
      '</section>'
    )
  }
  const priceLine = (d) => {
    const currency = d.currency || store(d.store)?.currency || 'SGD'
    const spoken =
      d.price != null && currency === 'SGD'
        ? tr(d.price + ' 新加坡元', d.price + ' Singapore dollars')
        : ''
    const unit =
      d.kind === 'weight'
        ? tr('，每 100 克', ' per 100 grams')
        : d.kind === 'buffet'
          ? tr('，每位成人', ' per adult')
          : ''
    if(seating.kind(d))return '<strong>'+E(guides.cost(d))+tr(' / 位',' / guest')+enjoyRates.hint(d.price,currency)+'</strong>'
    const html = menuPrice(d)
    if (!spoken || html.includes('<small')) return '<strong>' + html + '</strong>'
    return '<strong role="text" aria-label="' + E(spoken + unit) + '">' + html + '</strong>'
  }
  function dishTags(d, a) {
    if (d.soldOut || hasLimits(a) || dishConflict(a, d)) return ''
    if (a?.shared || a?.guestView) return ''
    let signal = dishSignal(d)
    if (!signal && store(d.store)?.scan) {
      const matches = String(s.profile.taste || '').toLowerCase().split(/[、，, ]/).some(k=>
        k.length>1 && [d.name,d.en,d.ingredients,d.ingredientsEn].join(' ').toLowerCase().includes(k))
      if (matches) signal={reason:tr('符合你的口味','Matches your taste'),label:tr('符合你的口味','Matches your taste')}
    }
    const signature = d.signature && !store(d.store)?.guide && !signal?.skip && journal.affinity(d) >= 0
    if (!signal && !signature) return ''
    const cls = signal?.reason ? 'taste-tag' : signal?.skip ? 'skip-tag' : 'visit-tag'
    return '<span class="dish-tags">' +
      (signal ? '<span class="'+cls+'" aria-label="'+E(signal.reason || signal.label)+'">'+E(signal.label)+'</span>' : '') +
      (signature ? '<span class="signature-tag">' + tr('本店招牌', 'Signature') + '</span>' : '') +
      '</span>'
  }
  // Keep portions as separate actionable menu records. Only their shared
  // heading and illustration are grouped, without adding a size dialog.
  function menuSection(rows,context,unpriced) {
    const families=[]
    for (const d of rows) {
      const group=families.at(-1), first=group?.[0]
      if (first && store(d.store)?.guide && !d.kind && !first.kind &&
          d.name===first.name && d.en===first.en && d.artKey===first.artKey &&
          !d.ambiguousName && !first.ambiguousName && d.spec && first.spec &&
          !group.some(x=>sgGuide.portion(x).spec===sgGuide.portion(d).spec)) group.push(d)
      else families.push([d])
    }
    return families.map(group=>{
      const d=group[0]
      if (group.length===1) return dishRow(d,context,unpriced)
      const original=raw(d)===text(d)?'':'<small class="family-original" hidden>'+raw(d)+'</small>'
      return '<div class="portion-group" data-motion-key="portions-'+E(d.id)+'">'+
        '<div class="portion-heading">'+(menuPhoto(d)?art(d,true):'')+
        '<div><b>'+text(d)+'</b>'+original+'</div></div>'+
        group.map(item=>dishRow(item,context,unpriced,true)).join('')+'</div>'
    }).join('')
  }
  function dishRow(d, a, unpriced, portion=false) {
    const guide = store(d.store)?.guide
    const tags = dishTags(d, a)
    const seatingMenu=seating.kind(d)
    const serving = seatingMenu ? (seatingMenu.whole?tr('全桌同选','Whole table'):guides.descriptor(d)) :
      guide ? sgGuide.portion(d).spec : servingNote(d)
    const subtitle = raw(d) === text(d) ? '' : (showMenuOriginal(d) ? '<small>' : '<small hidden class="menu-match">') + raw(d) + '</small>'
    const calories=dishEnergy.compact(d)
    const title=portion ? '<span class="portion-name">'+text(d)+'</span><b>'+E(serving)+'</b>'+calories :
      '<b>'+text(d)+'</b>'+subtitle+
      (serving||calories?'<span class="dish-meta">'+(serving ? '<small class="serving-note">'+E(serving)+'</small>' : '')+calories+'</span>':'')
    return '<article class="m-dish'+(unpriced?' price-on-request':'')+(portion?' portion-option':'')+'" data-motion-key="dish-' + E(d.id) + '" data-search="' +
      E([d.name,d.en,d.category,d.categoryEn,d.spec,d.ingredients,d.ingredientsEn].join(' ').toLowerCase())+
      '" data-art="'+E(d.artKey || '')+'">' +
      (!portion && (menuPhoto(d) || !guide) ? dishLink(d, art(d,!!guide), 'm-dish-photo') : '') +
      '<div class="m-dish-copy">' +
      dishLink(d,title+tags) +
      warningFor(d, a) + '</div>' +
      (unpriced ? scanQuantity(d) : row(priceLine(d), scanQuantity(d))) +
      '</article>'
  }
  // The featured restaurant uses the same dish IDs, dietary checks and
  // quantity controls as a menu reached from an existing table.
  m.featureDishes = (v, dishes) => menuSection(dishes,menuContext(v),false)
  m.featurePick = d => {
    const a=active(store(d.store))
    const chosen=a?.items.some(i=>i.dish===d.id)
    return chosen?ib('check',tr('已选，查看这一桌','Selected, view table'),
      'mn.openTable('+JSON.stringify(d.store)+',"T01")','salon-selected'):add(d,E(guides.label(d)))
  }
  m.featureDock = v => {
    const a=active(v)
    return a || activeTables().some(x=>x.store===v.id) ? menuDock(v,a) : ''
  }
  const coverage = (v) => v.highlights ? tr('代表菜','Highlights') :
    ({
      complete: tr('完整菜单', 'Full menu'),
      partial: tr('部分收录', 'Partial menu'),
      old: tr('可能已更新', 'May be outdated'),
      none: tr('暂无菜单', 'No menu'),
      private: tr('本次菜单', 'Personal menu'),
    })[v.coverage] || ''
  function scanDifferences(v, all) {
    const source = store(v.publicId)
    if (!source) return ''
    const changes = all.flatMap((d) => {
      const old = dish(d.publicDish)
      if (!old || source.currency !== v.currency || old.price === d.price) return []
      return [text(d) + ' · ' + price(old) + ' → ' + price(d)]
    })
    return (
      row(
        G(tr('看门店菜单', 'Venue menu'), 'D01', { store: source.id }),
        G(tr('再次拍摄', 'Scan again'), 'X03', { store: source.id }),
      ) +
      (changes.length
        ? '<details open><summary>' +
          tr('同名菜价格有变化，请核对规格', 'Different prices for matching names. Check options.') +
          '</summary>' +
          changes.map(note).join('') +
          '</details>'
        : '')
    )
  }
  // Keep the original row identity even when users edit the translated name,
  // remove an adjacent dish or reorder pages before confirming the scan.
  function sourceLink(d) {
    if (!Number.isInteger(d.sourcePage)) return ''
    const v = store(d.store)
    if (!v?.original?.[d.sourcePage]) return ''
    const page = d.sourcePage + 1
    return G(
      d.sourceLine == null
        ? tr('手填 · 第 ' + page + ' 页', 'Manual · Page ' + page)
        : tr('核对原文 · 第 ' + page + ' 页', 'Check original · Page ' + page),
      'D02',
      { store: v.id, index: d.sourcePage, originPage: d.sourcePage, line: d.sourceLine },
    )
  }
  m.scanFilter = (k, value) => {
    const y = Math.min(scrollY, document.querySelector('.scan-cats').offsetTop - 80)
    p()[k] = value
    render(Math.max(0, y))
    document.querySelector('.scan-cats .chosen')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  m.scanLess = (id) => {
    const d = dish(id),
      v = store(d.store),
      a = targetFor(v) || active(v)
    if (!a) return m.switchTable(v.id)
    if (
      !p().targetTable &&
      !menuTableId(v.id) &&
      activeTables().filter((x) => x.store === v.id).length > 1
    )
      return m.switchTable(v.id)
    const matches = a.items.filter((i) => i.dish === id)
    if (matches.length !== 1 || a.shared || a.status === 'dining') return go('T01', { table: a.id })
    const whole=seating.kind(d)?.whole
    if(whole&&!confirm(tr('这套菜单全桌同选，移除全桌的这套菜单？','Remove this menu for the whole table?')))return
    if (window.beforeAdd(a, matches[0]) === false) return
    const remaining = whole ? 0 : --matches[0].qty
    if (!remaining) {
      a.items.splice(a.items.indexOf(matches[0]), 1)
      const previous = a.undo[0]
      toast(tr('已移除 ', 'Removed ') + name(d), () => {
        if (a.undo[0] !== previous || a.status === 'ended') return toast(tr('这一桌已变化，请重新核对。','The table has changed. Review it again.'))
        a.items = a.undo.shift()
        render()
      })
    }
    document.getElementById('announcement').textContent =
      name(d) +
      (remaining
        ? tr('，还剩 ' + remaining + ' 份', ', ' + remaining + ' remaining')
        : tr('，已移除', ', removed'))
    const stored=save()
    if (seating.kind(d)||!m.refreshSelection(id)) render()
    if (stored&&!whole) dishFlight.quantity(d,-1)
  }
  function scanQuantity(d) {
    const v = store(d.store),
      a = targetFor(v) || active(v)
    const lines = a?.items.filter((i) => i.dish === d.id) || []
    const qty = lines.reduce((n, i) => n + i.qty, 0)
    const review = lines.length > 1 || a?.shared || a?.status === 'dining'
    return (
      '<span class="scan-qty">' +
      (qty
        ? B(
            review ? tr('调整', 'Edit') : '−',
            'mn.scanLess(' + JSON.stringify(d.id) + ')',
            review ? 'm-link' : 'm-less',
            'aria-label="' + E((review ? tr('调整 ', 'Edit ') : tr('减少 ', 'Reduce ')) + name(d)) + '"',
          ) +
          '<b>' +
          qty +
          '</b>'
        : '') +
      add(d) +
      '</span>'
    )
  }
  function currencySource(a) {
    if (a.currencyMode === 'manual') return tr('手动选择', 'Selected')
    if (a.currencyMode === 'printed') return tr('自动识别', 'Detected')
    if (a.currencyMode === 'venue') return tr('按门店', 'Venue')
    return tr('暂按', 'Assumed')
  }
  function scanRate(a, fx) {
    if (!a.currency) return tr('请选择菜单的币种', 'Choose the menu currency')
    const to = s.currency || 'SGD'
    if (a.currency === to) return tr('与常用货币相同', 'Same as preferred currency')
    if (!fx) return enjoyRates.label(null)
    return '1 ' + a.currency + ' ≈ ' + Number(fx.rate.toPrecision(5)) + ' ' + to
  }
  function scanSummary(v, items) {
    const a = v.scan,
      ok = a.shots.filter(usable).length
    const context = targetFor(v) || menuContext(v)
    const limited = hasLimits(context) || context?.shared || context?.guestView || activeTables().filter(a=>a.store===v.id).length>1
    const flagged = (d) => dishConflict(context, d)
    const known = items.filter((d) => d.price != null),
      missing = items.length - known.length
    const seen = new Set(),
      duplicates = items.filter((d) => {
        const key = [d.en, d.spec].join('|').toLowerCase()
        if (seen.has(key)) return true
        seen.add(key)
        return false
      })
    const picked = targetFor(v) || active(v)
    const changed = picked?.items.filter(
      (i) =>
        i.dish?.startsWith(v.id + '-') &&
        (!dish(i.dish) || dish(i.dish).price !== i.price || dish(i.dish).name !== i.name),
    )
    const old = changed?.[0]
    const fresh = old && dish(old.dish)
    const priceChange = changed?.length === 1 && fresh && old.price !== fresh.price && old.name === fresh.name
      ? name(fresh) + tr(' · 菜单价 ', ' · Menu price ') + money(fresh.price,v.currency) +
        tr('，已选仍按 ', ', selected at ') + money(old.price,v.currency)
      : tr('菜单已修改，已选菜保留原价。','Menu changed. Existing picks kept their prices.')
    const categories = [...new Set(items.map(cat))]
    const named = v.publicId || a.target === 'private'
    const summaryTitle = named ? text(v) : '<span data-figure-mode="count" data-figure-enter>'+items.length+'</span>' + tr(' 道菜', ' dishes')
    const resume = (label, mode, i = 0, cls = 'm-link') =>
      B(label, 'mn.resumeScan(' + [JSON.stringify(v.id), JSON.stringify(mode), i].join(',') + ')', cls)
    const pending = pendingPages.get(v.id)
    const issuePages = a.shots
      .map((x, i) =>
        usable(x)
          ? ''
          : pending?.has(i) ? ''
          : '<div class="scan-alert">' +
            E(
              tr('第 ', 'Page ') +
                (i + 1) +
                ' · ' +
                (x.info
                  ? tr('说明页，未计入菜品', 'Information page, excluded')
                  : tr('未识别到菜品', 'No dishes detected')),
            ) +
            (x.failed
              ? resume(tr('重试此页', 'Retry page'), 'retry', i)
              : resume(tr('补拍', 'Retake'), 'add', i)) +
            '</div>',
      )
      .join('')
    const warnings = items.filter(flagged).length
    const label = summaryTitle
    const details = [
      ...(named ? [items.length + tr(' 道菜', ' dishes')] : []),
      (ok === a.shots.length ? '' : ok + '/') +
        a.shots.length +
        tr(' 页', a.shots.length === 1 ? ' page' : ' pages'),
    ]
    const costs = known.map((d) => d.price)
    const range = costs.length
      ? money(Math.min(...costs), v.currency) +
        (Math.max(...costs) === Math.min(...costs) ? '' : ' – ' + money(Math.max(...costs), v.currency))
      : tr('价格待询问', 'Ask for prices')
    const filter = (key, label) =>
      B(
        E(label),
        'mn.scanFilter(' + JSON.stringify('category') + ',' + JSON.stringify(key) + ')',
        'scan-chip ' + ((p().category || '') === key ? 'chosen' : ''),
        'aria-pressed="' + ((p().category || '') === key) + '"',
      )
    const unchecked = a.shots.findIndex(shot=>usable(shot) && shot.rows.some(needsReview))
    const safeToSuggest = unchecked<0 && !pending && !limited && !warnings && !missing && !duplicates.length &&
      !picked?.items.length && !p().chooseTable && !p().targetTable && !s.offline && ok===a.shots.length
    const idea = safeToSuggest && chatMeal({venue:v,a:picked,request:{}},'')
    const pairing = idea && !idea.short && !idea.excess && !idea.summary.uncertain && idea.count>0 &&
      idea.preview.every(i=>items.some(d=>d.id===i.dish && !d.soldOut && !flagged(d)))
    if (pairing) mealIdeas.set(p(),idea.show)
    else mealIdeas.delete(p())
    const brief = pairing ? idea.preview.map(i=>dishLink(dish(i.dish),
      E(name(i)+(i.qty>1?' × '+i.qty:'')), 'scan-ingredient')).join(' + ') : ''
    const per = pairing && money(moneyShare(idea.summary.total,idea.count,v.currency),v.currency)
    const photos=pairing?idea.preview.map(i=>menuPhoto(dish(i.dish))).filter(Boolean).slice(0,3):[]
    const art=photos.length?'<span class="scan-pair" aria-hidden="true">'+photos.map(x=>pic(x.src,'')).join('')+'</span>':''
    const fx = enjoyRates.get(v.currency, s.currency || 'SGD', picked)
    const currency = '<span>' + E(currencySource(a)) + ' <b>' + E(v.currency) + '</b>' + icon('next') + '</span>' +
      (v.currency !== (s.currency || 'SGD') ? '<small data-figure-mode="odometer">' + E(scanRate(v,fx)) +
        (fx?.cached ? tr(' · 缓存',' · Cached') : fx?.manual ? tr(' · 手填',' · Manual') : '') + '</small>' : '')
    const intro = hasLimits(context) || warnings ? tr('有饮食限制，先和店员核对配料','Check your restrictions with staff first') :
      missing || duplicates.length || ok!==a.shots.length ? tr('先核对菜单，再估算人均','Check the menu before estimating cost') :
      categories.map(c=>c+' '+items.filter(d=>cat(d)===c).length).slice(0,4).join(' · ')
    return (
      '<div class="scan-lead"><section class="scan-summary"><div class="scan-meta"><h1>'+label+'</h1><small>'+
      details.map(metric=>'<span data-figure-mode="count">'+E(metric)+'</span>').join(' · ')+
      ' · <span data-figure-mode="blur">'+E(range)+'</span></small></div>'+
      resume(currency, 'edit', 0, 'scan-currency') +
      (pending ? '<div class="scan-brief scan-pending" role="status"><div data-figure-mode="slide">'+icon('spark')+
        tr('还有 ' + pending.size + ' 页正在识别', 'Reading ' + pending.size + ' more') +
        '</div><b>'+tr('可以先选菜','Start choosing now')+'</b></div>' : '<div class="scan-brief">'+
        '<div>'+(pairing ?
          B(icon('spark')+tr('预览 '+idea.count+' 人搭配','Preview for '+idea.count)+icon('next'),
            'mn.reviewIdea()','scan-plan')+
          '<strong data-figure-mode="slide">'+tr('人均约 ','≈ ')+E(per)+tr('',' each')+'</strong>' :
          tr('菜单速览','At a glance'))+'</div>'+
        '<b>'+art+(brief || E(intro))+'</b></div>') +
      '<div class="scan-actions">' +
      G((a.shots[0]?.photo?pic(a.shots[0].photo,'scan-token'):'')+tr('双语对照', 'Bilingual'), 'D02', { store: v.id,cn:true },'scan-original-link') +
      resume(tr('核对菜单', 'Review menu'), 'edit') +
      resume(tr('继续拍', 'Add pages'), 'add', a.shots.length - 1) +
      '</div></section>' +
      issuePages +
      (unchecked>=0 ? '<div class="scan-alert" role="status">'+
        (a.currencyMixed ? tr('其他币种的价格待核对。','Check prices in other currencies.') :
          tr('有菜名或价格看不清，暂未加入菜单。','Unclear dishes are held for review.'))+
        resume(tr('核对第 '+(unchecked+1)+' 页','Review page '+(unchecked+1)), 'edit',unchecked)+'</div>' : '') +
      (changed?.length
        ? '<div class="scan-alert scan-change">' + E(priceChange) +
          G(tr('查看这一桌', 'View table'), 'T01', { table: picked.id }) +
          '</div>'
        : '') +
      (v.publicId
        ? '<details class="scan-venue-tools"><summary>' +
          tr('对比门店菜单', 'Compare venue menu') +
          '</summary>' +
          scanDifferences(v, items) +
          '</details>'
        : '') +
      (missing || duplicates.length
        ? '<div class="scan-alert">' +
          E(
            [
              missing ? missing + tr(' 道待询价', ' unpriced') : '',
              duplicates.length ? duplicates.length + tr(' 道可能重复', ' possible duplicates') : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ) +
          resume(tr('去核对', 'Review'), 'edit') +
          '</div>'
        : '') +
      (warnings ? note(warnings + tr(' 道可能涉及忌口。', ' possible dietary matches.')) : '') +
      '<p class="m-note scan-allergens">'+tr('配料和过敏风险请向店员确认。','Check ingredients and allergens with staff.')+'</p>' +
      (scanTargets(v).length
        ? B(targetFor(v)
            ? tr('加到原桌 · ', 'Adding to ') + E(tableLabel(targetFor(v))) + ' ⌄'
            : tr('选择已有的一桌', 'Use an existing table'), 'mn.selectTarget()', 'm-link')
        : '') +
      '</div><div class="scan-catalogue">'+
      (categories.length > 1
        ? '<div class="scan-cats">' + filter('', tr('全部', 'All')) +
          categories.map((c) => filter(c, c)).join('') + '</div>'
        : '')
    )
  }
  function scanImage(d) {
    return scanFlow.retryButton(d) || B(scanFlow.thumbnail(d), jump('D03', {store:d.store, dish:d.id, targetTable:p().targetTable,
      chooseTable:p().chooseTable}), 'm-sheet-image', 'aria-label="' + text(d) + '"')
  }
  function sheet(v, items, dock) {
    const images = items.filter(menuPhoto).length
    const missing = items.filter((d) => d.price == null).length
    const categories = [...new Set(items.map(cat))]
    const rows = items.filter(
      (d) => (!p().unpriced || d.price == null) && (!p().category || cat(d) === p().category),
    )
    const context = targetFor(v) || menuContext(v)
    const sections = categories
      .map((c) => {
        const entries = rows.filter((d) => cat(d) === c)
        if (!entries.length) return ''
        return (
          '<section class="m-sheet-section">' +
          (v.scan && categories.length === 1 ? '' : '<h3>' + E(c) + '</h3>') +
          entries
            .map((d) => {
              const warning = dishConflict(context, d)
              const subtitle = raw(d) !== text(d) ? raw(d) : ''
              const description = v.scan ? '' : desc(d)
              const portion = !v.scan ? servingNote(d) : d.spec ||
                (d.serving?.[2] ? tr(d.serving[2],d.serving[3]) : tr('份量未知','Portion unknown'))
              return (
                '<article class="m-sheet-row">' +
                (v.scan ? scanImage(d) : menuPhoto(d) ? dishLink(d, art(d), 'm-sheet-image') : '') +
                '<div>' +
                dishLink(
                  d,
                  '<b>' + text(d) + '</b>' +
                    (subtitle ? '<small>' + subtitle + '</small>' : '') +
                    (description ? '<p>' + description + '</p>' : ''),
                  'm-sheet-name',
                ) +
                dishTags(d, context) +
                '<span class="dish-meta"><small class="serving-note">'+E(portion)+'</small>'+dishEnergy.compact(d)+'</span>' +
                (warning
                  ? '<p class="m-warning">' +
                    tr('可能涉及忌口，请核对', 'Possible dietary conflict. Check with staff.') +
                    '</p>'
                  : '') +
                row(priceLine(d), scanQuantity(d)) +
                (v.scan?.shots.length === 1 ? '' : sourceLink(d)) +
                '</div></article>'
              )
            })
            .join('') +
          '</section>'
        )
      })
      .join('')
    return (
      (v.scan
        ? scanSummary(v, items)
        : '<h2>' +
          text(v) +
          '</h2>' +
          note(
            [
              coverage(v),
              v.currency,
              items.length + tr(' 道菜', ' dishes'),
              images + tr(' 道有图', ' pictured'),
            ]
              .map(E)
              .join(' · '),
          ) +
          note(
            tr(
              '配料可能不全，过敏及交叉接触请向店员确认。',
              'Ingredients may be incomplete. Ask staff about allergens and cross-contact.',
            ),
          )) +
      (missing
        ? B(
            p().unpriced
              ? tr('显示全部菜品', 'Show all dishes')
              : tr('只看待询价 · ', 'Prices to check · ') + missing,
            action('unpriced', !p().unpriced),
            'm-outline',
            'data-figure-mode="slide"',
          )
        : '') +
      (sections || note(tr('此分类没有符合条件的菜品。', 'No matching dishes in this category.'))) +
      (v.scan?'</div>':'')+dock
    )
  }
  function energyIssue(d) {
    const has = value=>value!=null && String(value).trim()!==''
    if (!has(d.kcalMin) && !has(d.kcalMax)) return ''
    if (!d.spec?.trim()) return 'spec'
    if (!has(d.kcalMin) || !Number.isFinite(+d.kcalMin) || +d.kcalMin<0) return 'kcalMin'
    return has(d.kcalMax) && (!Number.isFinite(+d.kcalMax) || +d.kcalMax<+d.kcalMin) ? 'kcalMax' : ''
  }
  function energyFromMenu(d) {
    if (d.kcalMin==null || d.kcalMin==='' || energyIssue(d)) return {}
    const low=+d.kcalMin
    const high=d.kcalMax==null || d.kcalMax==='' ? low : +d.kcalMax
    return low===high ? {kcal:low} : {kcalRange:[low,high]}
  }
  const groupedPrice = row => row.currencyOnly && !row.priceEdited && !row.currencyCheck && needsReview(row)
  m.confirmPrices = () => {
    const a = p().draft
    if (!a?.currency || a.currencyMixed) return
    for (const shot of a.shots.filter(usable))
      for (const row of shot.rows.filter(groupedPrice)) row.verified = true
    render()
  }
  function reviewIssues(a) {
    const actions = [],
      seen = new Set()
    const grouped = a.currencyMixed ? 0 : a.shots.filter(usable)
      .reduce((sum,shot)=>sum+shot.rows.filter(groupedPrice).length,0)
    if (grouped > 1) actions.push(link(
      tr('按 ' + a.currency + ' 确认这 ' + grouped + ' 个价格', 'Confirm ' + grouped + ' prices in ' + a.currency),
      'confirmPrices()'))
    let count = 0
    a.shots.forEach((shot, i) => {
      const prefix = tr('第 ' + (i + 1) + ' 页', 'Page ' + (i + 1))
      const issue = (msg, j = null, key = '') =>
        actions.push(
          B(E(prefix + ' · ' + msg), 'mn.inspect(' + i + ',' + j + ',"' + key + '")', 'm-link'),
        )
      if (shot.info) return
      if (shot.failed) {
        issue(tr('识别失败，重试', 'Failed. Retry'))
        return
      }
      if (!shot.rows.length) issue(tr('空白页，补一项', 'Empty page. Add a dish'))
      shot.rows.forEach((d, j) => {
        count++
        const title = (d.name || d.en || '#' + (j + 1)) + ' · '
        const k = (d.en || d.name).trim().toLowerCase() + '|' + d.spec
        if (energyIssue(d)) issue(title+tr('核对规格与每份热量','Check serving size and calories'),j,energyIssue(d))
        if (needsReview(d) && !(d.currencyOnly && !a.currency) && !(grouped>1 && groupedPrice(d)))
          issue(title + tr('原文或价格待核对','Verify original or price'), j, 'en')
        if (seen.has(k)) issue(title + tr('可能重复', 'Possible duplicate'), j, 'en')
        seen.add(k)
        if (!d.name.trim() && !d.en.trim())
          issue(title + tr('核对菜名', 'Check name'), j, !d.en.trim() ? 'en' : 'name')
        if (!d.category.trim()) issue(title + tr('补充分类', 'Add category'), j, 'category')
        if (!d.uncertain && (d.price == null || d.price === '' || !Number.isFinite(+d.price) || +d.price < 0))
          issue(title + tr('核对价格', 'Check price'), j, 'price')
      })
    })
    return (
      '<b><span data-figure-mode="slide">' + a.shots.length + tr(' 页',a.shots.length===1?' page':' pages') +
      '</span> · <span data-figure-mode="slide">' + count + tr(' 道菜',count===1?' dish':' dishes') + '</span></b>' +
      (actions.length>3 ? actions.slice(0,2).join('')+'<details class="more-issues" '+(p().allIssues?'open':'')+
        ' ontoggle="if(this.isConnected)current().p.allIssues=this.open"><summary data-figure-mode="slide">'+
          tr('其他 '+(actions.length-2)+' 项', (actions.length-2)+' more checks')+'</summary>'+
          actions.slice(2).join('')+'</details>' : actions.join(''))
    )
  }
  m.inspect = (i, j, key) => {
    const same=current().id==='X04' && (p().page||0)===i && document.getElementById('review-item-'+j)
    p().page=i
    if(!same) render(0)
    if(j!=null)scanLens.select(j)
    const el =
      j == null
        ? document.querySelector('.scan-picture,.m-paper-wrap,.m-warning')
        : document.getElementById('scan-' + j + '-' + key)
    const extra = el?.closest('details.review-extra')
    if (extra) extra.open = true
    el?.scrollIntoView({ block: 'center' })
    if (j != null) {
      el?.focus({ preventScroll: true })
      scanLens.keepVisible(el)
    }
  }
  m.switchTable = (id, afterSelect) => {
    const select = (a, linked = false) => {
      for (let i = historyV2.length - 1; i >= 0; i--) {
        const page = historyV2[i]
        if (!['D01', 'D02', 'D03'].includes(page.id) || page.p.store !== id) break
        delete page.p.chooseTable
        page.p.targetTable = linked ? a.id : ''
        page.p.forTable = linked ? '' : a.id
      }
      s.active = a.id
      render()
      if (afterSelect) return afterSelect()
      toast(tr('已选好这一桌，请继续选菜', 'Table selected. Continue choosing dishes.'))
    }
    choose(tr('选择这一餐', 'Choose a table'), [
      ...scanTargets(store(id)).map((a) => [tableLabel(a), () => select(a, true)]),
      ...activeTables()
        .filter((a) => a.store === id)
        .map((a) => [tableLabel(a), () => select(a)]),
      [tr('另开一桌', 'New table'), () => select(newTable(id))],
    ])
  }
  function tableReceipt(v, a, mode = 'menu') {
    const items = a?.items || []
    const qty = items.reduce((n, i) => n + Number(i.qty), 0)
    const expanded = mode === 'sheet'
    const cart = '<span class="cart-icon" aria-hidden="true">' + icon('cart') +
      (qty ? '<span data-value data-figure-mode="slide">' + (qty > 99 ? '99+' : qty) + '</span>' : '') + '</span>'
    if (!qty) {
      // An existing plan or a table with order history still has details to review.
      const resumable = a && (!diningCart.editable(a) || a.date || a.budget || a.request || a.countSet)
      return B(cart + '<span>' + tr('暂未选菜', 'No dishes yet') + (resumable ? icon('next') : '') + '</span>',
        resumable ? 'mn.openTable(' + JSON.stringify(v.id) + ',"T01")' : '',
        'table-receipt cart-summary is-empty', resumable ? '' : 'disabled')
    }
    const summary = diningSummary(a)
    const count = items.length + tr(' 道', items.length === 1 ? ' dish' : ' dishes') +
      (qty === items.length ? '' : ' · ' + qty + tr(' 份', ' servings'))
    const parts = []
    if (summary.missing && summary.state !== 'unknown') parts.push(summary.missing + tr(' 道待询价', ' unpriced'))
    let over = ''
    if (a.budget > 0) {
      const delta = Math.round((a.budget - summary.total) * 100) / 100
      if (delta < 0) over = tr('超预算 ', 'Over by ') + money(-delta, v.currency, true)
      else if (!summary.uncertain) parts.push(tr('预算余 ', 'Left ') + money(delta, v.currency, true))
    }
    const label = summary.state === 'unknown' ? '' : summary.state === 'partial' || summary.menuOnly ? summary.label : tr('预计', 'Est.')
    const to = s.currency || 'SGD'
    const fx = summary.state !== 'unknown' && enjoyRates.get(v.currency, to, a)
    const approx = fx && '≈ ' + money(summary.total * fx.rate, to)
    const details = [approx, !v.guide && mode !== 'detail' && count, ...parts].filter(Boolean)
      .flatMap(part=>part.split(' · ')).map(part=>'<span data-figure-mode="slide">'+E(part)+'</span>')
    if (over) details.push('<span class="over-budget">' + E(over) + '</span>')
    const action = expanded ? tr('收起购物车', 'Collapse cart') : tr('查看购物车', 'View cart')
    const accessible = [action, count, (label ? label+' ' : '') + summary.value, approx, ...parts, over].filter(Boolean).join(' · ')
    const copy = '<span class="cart-copy"><span class="cart-total">' +
      (label ? '<span class="cart-' + (summary.menuOnly?'subtotal':summary.state) + '">' + label + '</span>' : '') +
      '<strong data-value data-figure-mode="slide" data-figure-key="cart-'+mode+'">' + E(summary.value) + '</strong>' + icon('next') +
      '</span>' + (details.length ? '<small>' + details.join(' · ') + '</small>' : '') + '</span>'
    return B(cart + copy, expanded ? 'picker.close()' : 'mn.openCart(' + JSON.stringify(a.id) + ')',
      (expanded ? 'cart-collapse' : 'table-receipt') + ' cart-summary',
      (expanded ? '' : 'aria-haspopup="dialog" ') + 'aria-label="' + E(accessible) + '"')
  }

  function cartLine(a, item, n, editable, allUnknown) {
    const to = s.currency || 'SGD'
    const fx = item.price != null && enjoyRates.get(a.currency || store(a.store)?.currency, to, a)
    const approx = fx ? '<small>≈ ' + E(money(item.price * item.qty * fx.rate, to)) + '</small>' : ''
    const other = tr(item.en, item.name)
    const d = dish(item.dish)
    const {spec,quantity} = sgGuide.portion(d,item.qty,item.spec || '')
    const choice = store(d?.store)?.guide && sgGuide.chosenName(item)
    const original = other !== name(item) && showMenuOriginal(d) ? other : ''
    const note = [item.pickedBy, spec, !choice && item.note, d?.ambiguousName && original].filter(Boolean).join(' · ') || original
    const photo = itemImage(item)
      ? '<span class="m-pic">'+ (store(d?.store)?.guide
        ? guideThumbnail(itemImage(item),item.photoKind,itemPhotoLabel(item))
        : '<img alt="" src="' + E(itemImage(item)) + '"><em>' + E(itemPhotoLabel(item)) + '</em>')+'</span>'
      : '<span class="cart-no-photo">' + icon('food') + '</span>'
    const step = (delta, label, glyph) =>
      '<button type="button" data-step="' + delta + '" aria-label="' +
      E(label + [name(item), item.spec, item.note].filter(Boolean).join(' · ')) + '"' +
      (delta > 0 && dish(item.dish)?.soldOut ? ' disabled' : '') + '>' + icon(glyph) + '</button>'
    const amount = editable
      ? '<span class="cart-quantity">' + step(-1, tr('减少 ', 'Decrease '), 'minus') +
        '<b data-value>' + E(quantity || item.qty) + '</b>' + step(1, tr('增加 ', 'Increase '), 'plus') + '</span>'
      : '<b>' + E(quantity || '× '+item.qty) + '</b>'
    const market = item.price==null && d?.kind==='market'
    const cost = allUnknown && !market ? '' :
      '<span><strong data-value>' + E(market ? displayPrice(d) : diningCart.cost(a, item)) + '</strong>' + approx + '</span>'
    const description = '<strong>' + E(choice || name(item)) + '</strong>' + (note ? '<small>' + E(note) + '</small>' : '')+
      dishEnergy.line(item)
    const canEdit = editable && d && !d.soldOut && d.store===a.store &&
      (item.optionsChosen || !d.kind || d.kind==='market')
    return '<li class="cart-line" data-line="' + n + '">' + photo +
      '<div>' + (canEdit ? '<button class="cart-edit" aria-haspopup="dialog" aria-label="'+
        E((d.kind?tr('修改规格 · ','Edit options · '):tr('修改份数和备注 · ','Edit quantity and note · '))+
          [name(item),item.spec,item.note].filter(Boolean).join(' · '))+
        '"><span>'+description+'</span>'+icon('edit')+'</button>' : description) +
      '<div class="cart-amount">' + cost + amount + '</div></div></li>'
  }

  m.openCart = (tableId) => {
    const v = store(p().store)
    const a = active(v)
    if (!a || a.id !== tableId || !a.items.length) return render()
    clearNotice()
    const sheet = document.createElement('div')
    sheet.className = 'cart-sheet'
    let lines, undoEntry
    const refresh = ids => () => {
      if (m.refreshSelection(ids)) save()
      else render()
    }
    function drawCart() {
      const editable = diningCart.editable(a)
      lines = a.items.slice()
      const header = '<header><h2 tabindex="-1" autofocus>' + tr('已选菜品', 'Your cart') + '</h2>' +
        (undoEntry && a.undo?.[0]===undoEntry ? '<button class="plain cart-undo">' + tr('撤销', 'Undo') + '</button>' : '') +
        (editable ? '<button class="plain cart-clear">' + icon('trash') + tr('清空', 'Clear') + '</button>' : '') +
        ib('close', tr('关闭购物车', 'Close cart'), 'picker.close()') + '</header>'
      const summaryCost=diningSummary(a)
      const allUnknown = summaryCost.state==='unknown'
      const taxInfo=summaryCost.menuOnly?
        '<small class="cart-fees">'+(a.children?tr('成人菜单小计，儿童费用与税费另计','Adult menus only. Child rates and fees extra.'):
          tr('菜单小计，未含服务费和消费税','Menu subtotal before service and GST'))+'</small>':''
      const summary='<div class="cart-place"><b>'+E(name(v))+'</b><span data-figure-mode="slide">'+E(partyText(a.count))+
        ' · '+lines.length+tr(' 道菜',lines.length===1?' dish':' dishes')+'</span></div>'
      motion.sync(sheet, header + '<div class="cart-intro">'+summary+taxInfo+'</div><ul>' + lines.map((i, n) => cartLine(a, i, n, editable, allUnknown)).join('') +
        '</ul><footer aria-live="polite">' + tableReceipt(v, a, 'sheet') +
        '<button class="cart-review">' + tr('核对菜品', 'Review dishes') + '</button></footer>')
    }
    sheet.onclick = event => {
      const button = event.target.closest('button')
      if (!button || !picker.open) return
      if (active(v) !== a || lines.length !== a.items.length || lines.some((i, n) => a.items[n] !== i)) {
        picker.close()
        render()
        return toast(tr('选菜有变化，请重新查看。', 'Your selection changed. Open the cart again.'))
      }
      if (button.matches('.cart-review')) return m.openTable(v.id, 'T01')
      if (button.matches('.cart-edit')) {
        const index = Number(button.closest('li').dataset.line)
        const line = lines[index]
        if (!line || !diningCart.editable(a))return
        const source=dish(line.dish)
        if (!source || source.kind && source.kind!=='market' && !line.optionsChosen) return
        // A prepared line can already have a visit-specific price or a
        // hand-written size. A note edit must not reprice or re-create it.
        const simple=!source.kind || source.kind==='market'
        const keepY=sheet.querySelector('ul').scrollTop
        const initial=JSON.stringify([line.qty,line.spec,line.note,line.price])
        return m.openOptions({...line.optionsChosen,store:a.store,table:a.id,dish:line.dish,keepLine:simple,
          ...(source.kind==='market'?{market:line.price==null?'':String(line.price)}:{}),
          qty:line.qty,note:line.note,replace:index,editLine:line,cart:true,initial}, () => {
          undoEntry = a.undo?.[0]
          refresh([line.dish])()
          drawCart()
          const list=sheet.querySelector('ul')
          list.scrollTop=keepY
          const cell=list.querySelector('[data-line="'+index+'"]')
          if(cell) {
            const box=cell.getBoundingClientRect(), area=list.getBoundingClientRect()
            if(box.bottom>area.bottom)list.scrollTop+=box.bottom-area.bottom
            cell.querySelector('.cart-edit')?.focus({preventScroll:true})
          }
        })
      }
      if (button.matches('.cart-clear')) {
        if (!confirm(tr('清空购物车里的所有菜品？', 'Clear all dishes from your cart?'))) return
        diningCart.clear(a, refresh(lines.map(i => i.dish)))
      } else if (button.matches('.cart-undo')) {
        if (a.undo?.[0]!==undoEntry || !Array.isArray(undoEntry)) return
        diningCart.undo(a, undoEntry, refresh([...new Set([...lines,...undoEntry].map(i=>i.dish))]))
        undoEntry = null
      } else if (button.dataset.step) {
        const item = lines[button.closest('li').dataset.line]
        diningCart.step(a, item, Number(button.dataset.step), refresh([item.dish]))
        undoEntry = a.undo?.[0]
        if (a.items.length < lines.length && a.items.length) clearNotice()
      } else return
      if (!a.items.length) return picker.close()
      drawCart()
    }
    sheet.refreshParty = () => a.items.length ? drawCart() : picker.close()
    drawCart()
    showMenuLayer(sheet, sheet.querySelector('h2').textContent)
  }
  m.refreshParty = (a, changed) => {
    const v = store(p().store)
    if (!v || (targetFor(v) || active(v)) !== a) return
    if (!m.refreshSelection([changed])) render()
    if (picker.open) picker.querySelector('.cart-sheet')?.refreshParty?.()
  }
  function showMenuLayer(sheet, label, dialog = picker) {
    const origin = current(), menuY = scrollY
    dialog.replaceChildren(sheet)
    dialog.setAttribute('aria-label', label)
    journey.onClose(dialog, sheet, () => {
      // Focus restoration after closing can scroll a menu at its bottom edge.
      if (!dialog.open && !sheet.dataset.follow && current() === origin && scrollY !== menuY) scrollTo(0, menuY)
      if (dialog.contains(sheet)) dialog.removeAttribute('aria-label')
      setTimeout(() => sheet.remove(), motion.timing.travel)
    })
    dialog.showModal()
    // WebKit can scroll the document to focus the sheet during its entrance.
    // Restore before go() records the menu's position for the return trip.
    dialog.addEventListener('beforetoggle', () => {
      if(!sheet.dataset.follow && current()===origin)scrollTo(0,menuY)
    },{once:true})
  }
  function menuDock(v, tableNow) {
    const needsChoice =
      !tableNow &&
      (p().chooseTable || p().targetTable || menuTableId(v.id) || activeTables().filter((a) => a.store === v.id).length > 1)
    if (needsChoice)
      return (
        '<div class="m-dock">' +
        B(tr('选择这一餐', 'Choose a table'), 'mn.switchTable(' + JSON.stringify(v.id) + ')', 'm-main') +
        '</div>'
      )
    const direct = v.guide && tableNow?.items.length
    const specific=guides.get(v.id)
    const planCall = specific ? (tableNow?jump('T01',{table:tableNow.id}):salon.planLink(specific,{intent:p().intent})) :
      'mn.openTable('+JSON.stringify(v.id)+',"T02")'
    const dock =
      '<div class="m-dock">' +
      tableReceipt(v,tableNow) +
      (!targetFor(v) && activeTables().filter((a) => a.store === v.id).length > 1
        ? B(tr('换桌', 'Switch'), 'mn.switchTable(' + JSON.stringify(v.id) + ')', 'm-link')
        : '') +
      (direct ?
        (specific?'':ib('spark',tr('AI 帮我点','Plan with AI'),planCall,'menu-assist'))+
        B(tr('这一桌','My table'),'mn.openTable('+JSON.stringify(v.id)+',"T01")','m-main menu-direct') :
        B(specific?icon('calendar')+(tableNow?tr('这一桌','My table'):tr('安排用餐','Plan a visit')):
          (v.scan ? '<span class="scan-orb" aria-hidden="true"></span>' : icon('spark'))+tr('AI 帮我点', 'Plan with AI'),
          planCall, v.scan ? 'm-main scan-assist':'m-main menu-plan')) +
      '</div>'

    return dock
  }
  // Frequent additions must not reparse hundreds of other dishes.
  m.refreshSelection = (id) => {
    if (current().id !== 'D01') return false
    const ids = Array.isArray(id) ? [...new Set(id)] : [id]
    const v = store(p().store), dock = document.querySelector('.m-dock')
    if (!dock || !v || !ids.length || ids.some(key => dish(key)?.store !== v.id)) return false
    if (salon.isFeature(p()) && ids.some(key=>seating.kind(dish(key)))) return false
    const a = targetFor(v) || active(v)
    if ((v.scan && document.querySelector('.scan-change')) || hasLimits(a) || activeTables().filter((x) => x.store === v.id).length > 1) return false
    // Once the diner makes a selection, the scan proposal becomes a receipt.
    // It must not apply an earlier suggestion over their chosen dishes.
    const plan = document.querySelector('.scan-plan')
    if (v.scan && plan) {
      if (!a?.items.length) return false
      const summary = diningSummary(a)
      const header = plan.closest('.scan-brief')
      // Keep every + button still while the receipt replaces the two dish links.
      header.style.minHeight=header.offsetHeight+'px'
      plan.innerHTML = icon('rows')+tr('查看这一桌','View table')+icon('next')
      figures.write(header.querySelector('strong'),summary.label+' '+summary.value)
      header.querySelector('b').classList.add('selected-dishes')
      motion.sync(header.querySelector('b'),a.items.map(i=>E(name(i))+
        (i.qty>1?' × <span data-figure-mode="slide">'+E(i.qty)+'</span>':'')).join(' + '),{track:false})
      mealIdeas.set(p(),()=>go('T01',{table:a.id}))
    }
    const card = document.querySelector('.m-idea')
    if (card) {
      // Keep the tap target still. Never apply the old preview to a changed table.
      if (!a) return false
      const summary = diningSummary(a)
      card.style.minHeight = card.offsetHeight + 'px'
      const [title, dishes, cost] = card.querySelector('span').children
      figures.write(title,partyText(a.count) + tr(' · 查看这一桌',' · View table'))
      dishes.textContent = a.items.map(name).join(' · ') || tr('还没选菜','No dishes yet')
      figures.write(cost,summary.label + ' ' + summary.value)
      mealIdeas.set(p(), () => go('T01',{table:a.id}))
    }
    const selector = ids.map(key => '[data-add="' + CSS.escape(key) + '"]').join(',')
    for (const plus of document.querySelectorAll(selector)) {
      const group = plus.closest('.scan-qty')
      if (group) {
        const tmp = document.createElement('template')
        tmp.innerHTML = scanQuantity(dish(plus.dataset.add))
        const focused = group.contains(document.activeElement)
        motion.sync(group, tmp.content.firstChild.innerHTML, { track: false })
        if (focused && !group.contains(document.activeElement))
          group.querySelector('[data-add]')?.focus({ preventScroll: true })
      }

      if (!Array.isArray(id)) motion.pulse(plus.querySelector('span') || plus)
    }
    const tmp = document.createElement('template')
    tmp.innerHTML = menuDock(v, a)
    motion.sync(dock, tmp.content.firstChild.innerHTML, { track: false })
    if (v.scan) scanFlow.syncDock()
    return true
  }
  // Preview the same priced selections as the assistant. Browsing never opens a table.
  const mealIdeas = new WeakMap()
  m.reviewIdea = () => mealIdeas.get(p())?.()
  function menuIdea(v, tableNow, filtered) {
    mealIdeas.delete(p())
    if (guides.get(v.id)||v.private || p().targetTable || p().chooseTable || tableNow?.guestView || tableNow?.shared) return ''
    const visits = findMeal(v),visit=visits[0]
    const recall = (suggested = '') => {
      if (!visit) return ''
      const previous = visit.items.filter(i => !i.skip).slice(0,2).map(name).join(' · ')
      return G('<span><b>' + tr('上次来','Last visit') + '</b><small>' + E(visit.date) + '</small>' +
        (previous && previous !== suggested ? '<span>' + E(previous) + '</span>' : '') +
        '</span>' + icon('next'), 'S03', {meal:visit.id,sequence:visits.map(m=>m.id)}, 'm-recall')
    }
    if (s.offline || v.coverage === 'old' || menuTableId(v.id) || activeTables().some(a=>a.store===v.id)) return recall()
    const draft = tableDraft(v.id)
    if (hasLimits(draft)) return recall()
    const offer=tonight.menuOffer(v.id,v.guide && draft.count===2 && !draft.budget &&
      !draft.request && !draft.occasion && !p().criteria && !p().period)
    if (offer===null) return recall()
    if (offer) {
      mealIdeas.set(p(),offer.view)
      const plate=offer.plan && plating.day() ? plating.art(offer.plan,false) : ''
      return '<div class="menu-picks">'+
        B('<span><b>'+tr('双人搭配','Meal for two')+'</b><span>'+E(offer.name)+'</span><small>'+
          E(offer.price)+'</small></span>'+plate+icon('next'),'mn.reviewIdea()','m-idea')+recall(offer.name)+'</div>'
    }
    const idea = chatMeal({venue:v,request:{}},'')
    if (!idea || idea.summary.uncertain || idea.preview.length < draft.count ||
        !idea.preview.every(i => filtered.some(d=>d.id===i.dish))) return recall()
    mealIdeas.set(p(),idea.show)
    const cost = idea.summary.label + ' ' + idea.summary.value +
      (draft.budget ? tr(' · 剩余 ',' · Left ') + money(draft.budget-idea.summary.total,v.currency) : '')
    const suggested = idea.preview.map(name).join(' · ')
    const preview = B('<span><b>' + E(partyText(draft.count) + tr(' · 搭配建议',' · Suggested meal')) +
      '</b><span>' + E(suggested) + '</span><small>' + E(cost) +
      '</small></span>' + icon('next'), 'mn.reviewIdea()', 'm-idea')
    return '<div class="menu-picks">' + preview + recall(suggested) + '</div>'
  }
  function browse(v, unpriced=false) {
    const all = menu(v),
      period = p().period || (all.some((d) => d.period) ? plannedPeriod(active(v)) : '') || 'all'
    const filtered = all.filter((d) => period === 'all' || !d.period || d.period === period)
    const cats = [...new Set(filtered.map(cat))]
    const tableNow = targetFor(v) || active(v)
    const context = tableNow || menuContext(v)
    const checkWithStaff = hasLimits(tableNow) ? askFirst(tableNow, filtered) : []
    const saved = s.extraStores
      .filter((x) => x.id !== v.id && (x.publicId === v.id || x.privateParent === v.id))
      .reverse()
    const copies = saved.length
      ? '<details><summary>' +
        tr('我的现场菜单', 'My scanned menus') +
        ' · ' +
        saved.length +
        '</summary>' +
        saved
          .map((x, i) =>
            G(
              text(x) + ' · ' + E(x.scannedAt || '#' + (saved.length - i)),
              'D01',
              { store: x.id },
              'm-outline m-full',
            ),
          )
          .join('') +
        '</details>'
      : ''
    const dock = menuDock(v, tableNow)
    if (p().illustrated || v.scan) return dietaryNotice(v) + sheet(v, filtered, dock)
    return (
      (p().searchOpen ? '' : menuIdea(v, tableNow, filtered)) +
      dietaryNotice(v, checkWithStaff) +
      (p().searchOpen ? '' :
      copies +
      (v.private && v.original
        ? note(
            tr('已收录 ', 'Reviewed ') +
              (v.original.length - (v.skippedPages || 0)) +
              ' / ' +
              v.original.length +
              tr(' 页 · ', ' pages · ') +
              all.length +
              tr(' 道菜', ' dishes') +
              (v.skippedPages ? tr(' · 有页面跳过', ' · Some pages skipped') : ''),
          )
        : '') +
      (tableNow?.date
        ? note(
            tr('本桌计划时间 ', 'Planned for ') +
              E(tableNow.date.replace('T', ' ')) +
              tr(' · 时段与价格请向门店确认', ' · Verify service hours and prices'),
          )
        : '') +
      (!all.length && !v.private ?
        '<section class="missing-menu">'+icon('document')+'<h3>'+tr('这家店还没收录菜单','No menu on file')+
        '</h3>'+note(tr('拍下桌上的菜单，或从相册选图。','Photograph the menu or choose photos from your library.'))+'</section>' : '')+
      (v.coverage === 'old'
        ? note(tr('上次收录较早，点菜前请向店员核价。', 'Older menu. Check current prices with staff.'))
        : '') +
      (v.private ? scanDifferences(v, all) : '') +
      (scanTargets(v).length
        ? targetNote(v) +
          B(tr('选择已有的一桌', 'Use an existing table'), 'mn.selectTarget()', 'm-outline m-full')
        : '') +
      '<div class="m-menu-links">' +
      (v.guide || v.coverage === 'complete' ? '' : '<b>' + coverage(v) + '</b>') +
      (all.length
        ? G(icon('rows')+tr('双语图文', 'Picture guide'), 'D01', {
            store: v.id,
            illustrated: true,
            period,
            targetTable: p().targetTable,
          })
        : '') +
      (v.coverage !== 'none' || v.original?.length
        ? G(icon('document')+(v.guide ? tr('菜单来源','Source') : tr('查看原始菜单', 'Original menu')), 'D02', { store: v.id })
        : '') +
      G(
        icon('camera') + ' ' + tr('拍菜单', 'Scan menu'),
        'X03',
        { store: v.publicId || v.id, originalTable: p().targetTable || menuTableId(v.id) || active(v)?.id },
        all.length ? 'm-link' : 'm-main m-full',
      ) +
      '</div>') +
      (!all.length
        ? ''
        : (p().searchOpen ? '<label class="menu-query">'+icon('search')+'<input type="search" enterkeyhint="search" autocorrect="off" aria-label="' +
          tr('店内搜菜', 'Search menu') +
          '" placeholder="' +
          tr('在这家店搜菜', 'Search this menu') +
          '" value="' +
          E(p().q) +
          '" oninput="mn.filter(this.value,true)" onkeydown="if(event.key===&quot;Enter&quot; &amp;&amp; !event.isComposing)this.blur()"></label>' : '') +
          '<p id="m-empty" role="status" hidden>' +
          tr('未找到匹配菜品，试试原名。', 'No match. Try the original name.') +
          '</p>' +
          '<div class="m-cols"><div class="menu-nav">' +
          (all.some(d => d.period)
            ? '<label class="menu-period"><select aria-label="' + tr('用餐时段','Service time') +
              '" onchange="mn.set(&quot;period&quot;,this.value)">' +
              opts([['all',tr('全部时段','All times')],['lunch',tr('午市','Lunch')],['dinner',tr('晚市','Dinner')]], period) +
              '</select>' + icon('next') + '</label>'
            : '') +
          '<div class="m-side">' +
          cats
            .map((c, i) =>
              B(E(c), 'mn.jump(' + i + ')', '', 'data-group="' + i + '" aria-current="' + !i + '"'),
            )
            .join('') +
          '</div>'+(cats.length>4?ib('rows',tr('跳到分类','Jump to category'),'detailMedia.sections()','section-index'):'')+'</div><div>' +
          cats
            .map(
              (c, i) =>
                '<section id="m-g' +
                i +
                '" class="m-group"><h3>' +
                E(c) +
                '</h3>' +
                menuSection(filtered.filter(d=>cat(d)===c),context,unpriced) +
                '</section>',
            )
            .join('') +
          '</div></div>' +
          dock)
    )
  }
  m.findDish = () => {
    const params = p()
    if (params.searchOpen) {
      params.searchOpen = false
      params.q = ''
      params.categoryTarget=params.preSearchCategory
      return render(params.beforeSearchY || 0)
    }
    params.beforeSearchY = scrollY
    params.searchOpen = true
    params.preSearchCategory=params.categoryTarget
    delete params.categoryTarget
    render(0)
    const field = document.querySelector('.m-view input[type="search"]')
    if (!field) return
    field.focus({ preventScroll: true })
  }
  m.filter = (q,typing=false) => {
    if (typing && scrollY) scrollTo(0,0)
    p().q = q
    const query = q.normalize('NFKC').trim().toLowerCase()
    const terms=query.split(/\s+/).filter(Boolean)
    const art=query && dishArt.identity({en:query})
    let visible = 0
    document.querySelectorAll('.m-group').forEach((group, i) => {
      let count = 0
      group.querySelectorAll('[data-search]').forEach((el) => {
        const match = terms.every(term=>el.dataset.search.includes(term)) || (art && art===el.dataset.art)
        el.style.display = match ? '' : 'none'
        const alias = el.querySelector('.menu-match')
        if (alias && match) alias.hidden = !query || !alias.textContent.toLowerCase().includes(query) ||
          el.querySelector('.m-title b').textContent.toLowerCase().includes(query)
        if (match) count++
      })
      for (const family of group.querySelectorAll('.portion-group')) {
        family.hidden=![...family.querySelectorAll('.m-dish')].some(el=>el.style.display!=='none')
        const original=family.querySelector('.family-original')
        if (original) original.hidden=!query || !terms.every(term=>original.textContent.toLowerCase().includes(term))
      }
      group.hidden = !count
      document.querySelector('[data-group="' + i + '"]').style.display = count ? '' : 'none'
      visible += count
    })
    const empty = document.querySelector('#m-empty')
    if (empty) empty.hidden = visible > 0
    const jumpButton=document.querySelector('.menu-nav .section-index')
    if(jumpButton)jumpButton.hidden=document.querySelectorAll('.m-group:not([hidden])').length<3
    highlight()
  }
  m.jump = (i) => {
    const section = document.getElementById('m-g' + i)
    if (!section || section.hidden) return
    // Short final sections share the same bottom scroll position.
    p().categoryTarget = section.id
    section.scrollIntoView({block:'start',behavior:motion.reduce.matches ? 'instant' : 'smooth'})
    highlight()
  }
  function highlight() {
    if (current().id !== 'D01') return
    const groups = Array.from(document.querySelectorAll('.m-group:not([hidden])'))
    if (!groups.length) return
    const nav = document.querySelector('.menu-nav')
    // At larger text sizes scrollIntoView leaves more room above each group.
    // Include that landing position in the active category, allowing pixel rounding.
    const landing = parseFloat(getComputedStyle(groups[0]).scrollMarginTop) || 0
    const top = Math.max((nav?.getBoundingClientRect().bottom || 60) + 12, landing + 1)
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
    const target = groups.find(el=>el.id===p().categoryTarget)
    const cur = bottom && target && target.getBoundingClientRect().top >= top-16
      ? target : bottom && scrollY>0 ? groups.at(-1)
      : groups.filter(el=>el.getBoundingClientRect().top<=top).pop() || groups[0]
    const rail = nav.querySelector('.m-side')
    for (const button of rail.children) {
      const selected = cur.id === 'm-g' + button.dataset.group
      if (button.getAttribute('aria-current') === String(selected)) continue
      button.setAttribute('aria-current', String(selected))
      if (selected) {
        const left = button.offsetLeft - rail.scrollLeft
        if (left < 0 || left + button.offsetWidth > rail.clientWidth) {
          rail.scrollTo({
            left: button.offsetLeft - (rail.clientWidth - button.offsetWidth) / 2,
            behavior: motion.reduce.matches ? 'instant' : 'smooth',
          })
        }
      }
    }
  }
  function followMenuScroll() {
    if (current().id === 'D01') delete p().categoryTarget
  }
  for (const event of ['touchmove','wheel'])
    document.addEventListener(event,e=>{
      if (!e.target.closest?.('.m-side, dialog') && (event==='touchmove' || Math.abs(e.deltaY)>Math.abs(e.deltaX)))
        followMenuScroll()
    },{passive:true})
  let highlightFrame = 0
  document.addEventListener(
    'scroll',
    () => {
      if (current().id === 'D01' && !highlightFrame)
        highlightFrame = requestAnimationFrame(() => {
          highlightFrame = 0
          highlight()
        })
    },
    { passive: true },
  )
  // Existing local records keep the link they originally carried.
  const officialMenus = {
    song: 'https://songfa.com.sg/pages/menu',
    din: 'https://www.dintaifung.com.sg/menu/',
    coconut: 'https://www.thecoconutclub.sg/s/TCC-BR-FINAL-BEV-FOOD-MENU-TEMPLATE-20260602-FA.pdf',
    jumbo: 'https://jumbogroup.sg/eMenus/JS/JR_ALCMenu.pdf',
  }
  function menuSource(v) {
    if (v.private) return ''
    if (v.guide) {
      const g = v.guide
      const anchor = (index,label) => '<a class="official-menu" rel="noreferrer" href="'+E(menuLinks[index])+'">'+
        icon('document')+E(label)+icon('next')+'</a>'
      const scope = v.highlights ? tr('代表菜','Highlights') :
        g.scope==='branch' ? tr('分店菜单选录','Branch selection') : tr('品牌菜单选录','Brand selection')
      const label = (index,i) => {
        const url = new URL(menuLinks[index])
        const host = url.hostname.replace(/^www\./,'')
        if (host==='guide.michelin.com') return tr('米其林指南 · 店铺资料','MICHELIN Guide listing')
        if (host==='jtc.gov.sg') return tr('JTC · 2025 年档口名录','JTC stall directory · 2025')
        if (host==='capitaland.com') return tr('凯德商场 · 店铺资料','CapitaLand listing')
        if (host==='foodpanda.sg' || host==='order.jacksplace.com.sg')
          return tr('外送菜单 · 仅参考菜名','Delivery menu · names only')
        const type = /\.pdf$/i.test(url.pathname) ? ' · PDF' : ''
        return (i===0 ? tr('查看菜单来源','View menu source') : tr('菜单 ','Menu ')+(i+1)) + type
      }
      const links = g.sources.map((index,i)=>anchor(index,label(index,i)))
      const age = g.brand==='sweet' ? tr('官网提供的是 2023 年版菜单。','The website lists a 2023 menu. ') :
        g.brand==='sushitei' ? tr('官网握寿司与军舰菜单图片较早，请到店核价。','These sushi listings use older menu images. Check prices at the restaurant. ') :
        g.brand==='jacks' ? tr('菜名参考外送菜单，堂食请向门店核对。','Dish names from the delivery menu. Confirm dine-in availability. ') :
        g.brand==='bop' ? tr('品牌口味参考，各店轮换供应。','Flavours rotate by location. ') : ''
      return '<section class="menu-source"><b>'+scope+' · '+menu(v).length+tr(' 项',' items')+' · SGD</b>'+
        note(age+tr('2026-12-16 查阅。供应、标价及税费以店内为准。','Accessed 16 Dec 2026. Check availability, prices and charges at this outlet.'))+
        links[0]+(links.length>1 ? '<details><summary>'+tr('其他菜单来源','More menu sources')+'</summary>'+links.slice(1).join('')+'</details>' : '')+
        g.site.filter(i=>!g.sources.includes(i)).map(i=>anchor(i,tr('分店资料 · ','Locations · ')+
          new URL(menuLinks[i]).hostname.replace(/^www\./,''))).join('')+'</section>'
    }
    const url = officialMenus[v.id]
    const date = v.coverage==='old' ? '2025-06-01' : '2026-12-01'
    return '<section class="menu-source">' +
      (menu(v).length ? '<b>'+tr('收录菜单','Menu on file')+' · '+date+' · '+E(v.currency)+'</b>'+
        note(tr('菜价和营业信息来自本地样本，非商家授权报价。请核对分店、时段和当天供应。',
          'Local sample prices and hours. Check the branch, service time and availability with staff.')) : '') +
      (url ? '<a class="official-menu" rel="noreferrer" href="'+E(url)+'">'+icon('document')+
        (['song','din'].includes(v.id) ? tr('核对品牌官网菜单','Check brand menu') :
         tr('核对分店官网菜单 · PDF','Check branch menu · PDF'))+icon('next')+'</a>' : '') +
      '</section>'
  }
  function visitHistory(v) {
    const history=findMeal(v)
    if(!history.length)return '<section class="new-visit">'+icon('star')+
      '<h3>'+tr('还没有在这里记过一顿饭。','No meals recorded here yet.')+'</h3>'+
      G(icon('plus')+tr('记一顿','Log a meal'),'S02',{store:v.id},'primary')+'</section>'
    return history.map(meal => {
      const items = meal.items.filter(item => !item.skip)
      // Only photos saved with this visit belong here. item.img is a menu illustration.
      const photos = [...new Set([meal.photo, ...items.map(item => item.photo)].filter(Boolean))]
      const pictures = photos.map((src, i) => B(
        '<img alt="" loading="lazy" decoding="async" src="' + E(src) +
          '" onerror="this.closest(\'.visit-photo\')?.remove()">',
        'mn.previewImage(this, true)', 'visit-photo',
        'aria-haspopup="dialog" aria-label="' + E(meal.date + tr(' 用餐照片 ', ' Meal photo ') + (i + 1)) + '"',
      )).join('')
      const review = [feedback(meal, false), meal.note].filter(Boolean).join(' · ')
      const fallback = !pictures && items.find(itemImage)
      const details = G((fallback ? menuThumbnail(fallback) : '') + '<span><small>' +
        E([meal.date,meal.time].filter(Boolean).join(' · ')) + '</small><strong>' +
        E(items.map(name).join(' · ') || tr('到店记录', 'Visit')) + '</strong>' +
        (review ? '<small>' + E(review) + '</small>' : '') + '</span>' + icon('next'),
        'S03', { meal:meal.id, sequence:history.map(m=>m.id) }, 'visit-link')
      return '<article class="visit-entry" data-visit-id="'+E(meal.id)+'">' + details +
        (pictures ? '<div class="visit-photos">' + pictures + '</div>' : '') + '</article>'
    }).join('')
  }
  m.pickBranch=()=>{
    const from=current(),v=store(from.p.store)
    if(from.id!=='D01'||!v?.brand)return
    const venues=stores().filter(x=>x.brand===v.brand && (!s.offline||locallyAvailable(x.id)))
    venuePicker.open({value:v.id,venues,accept:id=>{
      if(id!==v.id && current()===from)go('D01',{store:id})
    }})
  }
  pages.D01 = (params) => {
    const v = store(params.store)
    if (!v) return missing()
    if (v.scan) {
      // Reopening a scan should resume the same visit, including after a reload.
      if (params.targetTable == null && !params.chooseTable && !params.forTable) {
        const linked = scanTargets(v)
        const separate = activeTables().filter(x => x.store === v.id)
        if (linked.length && separate.length + linked.length > 1) params.chooseTable = true
        else params.targetTable = linked[0]?.id || ''
      }
      return wrap(tr('现场菜单', 'Scanned menu'), browse(v))
    }
    if (salon.isFeature(params)) return salon.restaurant(params)
    if (params.illustrated) return wrap(tr('双语图文菜单', 'Bilingual menu'), browse(v))
    const tab = params.tab === 'reviews' ? 'history' : params.tab || 'menu',
      peers = stores().filter((x) => x.brand && x.brand === v.brand && x.id !== v.id)
    const guideMenu = v.guide && tab==='menu'
    const artwork = !v.private && menuPhoto(v)
    const unpriced = guideMenu && menu(v).length>0 && menu(v).every(d=>d.price==null && !d.kind)
    const area = v.area.split(' · ')[s.lang==='en'?1:0]
    const hours = v.open==null ? '' : v.open ? tr('营业时段内','Within hours') : tr('非营业时段','Outside hours')
    const origin = historyV2.at(-2)
    const fromPlan = origin?.id === 'L03' && origin.p.draft?.store === v.id
    const upcoming = tab==='details' && nextSavedPlan(v.id)
    const details = tab !== 'details' ? '' :
      '<section class="place-details"><div class="place-info">' +
        (v.address ? '<div>' + icon('map') + '<span>' + E(v.address) + '</span></div>' : '') +
        (v.private ? note(tr('仅自己可见', 'Private') + ' · ' + E(v.scannedAt || '')) :
          '<div>' + icon('clock') + '<span>' + E(v.hours || tr('营业时间请向分店确认','Confirm hours with this outlet')) + '</span></div>' +
          B(icon('directions')+tr('Google 地图 · 导航','Google Maps · Directions'),
            'venueMapLinks('+JSON.stringify(v.id)+')','place-route')) +
      '</div><div class="place-links">' +
        (fromPlan ? B(icon('calendar')+'<span>'+tr('返回用餐计划','Back to meal plan')+'</span>'+icon('next'),
          'back()', 'place-action') : G(icon('calendar') + '<span>' + (upcoming
            ? tr('查看计划','View plan') + '<small>' + E(upcoming.date.replace('T',' ')) + '</small>'
            : tr('安排用餐','Plan a visit')) + '</span>' + icon('next'), 'L03',
            upcoming ? {plan:upcoming.id} : {store:v.id}, 'place-action')) +
        (v.private ? '' : B(icon('list')+'<span>'+tr('加入自建清单','Add to custom list')+'</span>'+icon('next'),
            'saveToList("store",'+JSON.stringify(v.id)+')','place-action')) +
        (v.guide ? menuSource(v) : '')+
        (peers.length>3 ? B(icon('map')+'<span>'+tr('切换分店','Switch branch')+'</span>'+icon('next'),
          'mn.pickBranch()','place-action branch-switch') : peers.map(x=>G(icon('map')+'<span>'+tr('切换分店 · ','Switch branch · ')+text(x)+
          '<small>'+E(x.address)+'</small></span>'+icon('next'),'D01',{store:x.id},'place-action')).join('')) +
      '</div>' +
      (v.guide ? '' : menuSource(v)) + '</section>'
    if (tab === 'menu')
      requestAnimationFrame(() => {
        if (current().id === 'D01' && p() === params){
          m.filter(params.q || '')
          if(params.focusDish){
            const key=params.focusDish
            delete params.focusDish
            detailMedia.revealDish(key)
          }
        }
      })
    if (params.searchOpen && tab==='menu' && !v.scan) {
      return wrap(text(v),browse(v,unpriced),ib('close',tr('收起搜菜','Close menu search'),'mn.findDish()'))
    }
    return wrap(
      v.private ? tr('本次菜单', 'Personal menu') : tr('门店', 'Restaurant'),
      (artwork ? '<section class="venue-heading poster" data-cover>'+cinema.art(artwork)+cinema.credit(artwork)
        : '<section class="venue-heading">') +
        '<div><h2>' + E(cinema.restaurant(v)) + '</h2>' +
        note(v.private ? E(v.address || '') : guideMenu ?
          E([cinema.branch(v) || area,coverage(v),
            unpriced ? tr('到店询价','Ask for prices') : '',hours].filter(Boolean).join(' · ')) :
          E(cinema.branch(v) || area)+' · '+averagePrice(v) + (hours ? ' · ' + hours : '') +
          enjoyRates.hint(v.avg,v.currency,{unit:v.guide?'':tr('/人',' pp')})) +
        (!v.private && tab==='menu' && (params.criteria?.when || params.criteria?.quiet) ?
          note(E([params.criteria.when && tr(params.criteria.when+' 营业待确认','Check hours for '+params.criteria.when),
            params.criteria.quiet && tr('请确认是否安静','Ask about noise levels')].filter(Boolean).join(' · '))) : '')+
        (tab === 'details' && raw(v) !== text(v) ? note(raw(v)) : '') +
        '</div></section>' +
        tabs(
          'tab',
          [
            ['menu', guides.get(v.id)?tr('菜单','Menu'):tr('点什么', 'Menu')],
            ['details', tr('详情', 'Details')],
            ['history', tr('我的记录', 'My visits')],
          ],
          tab,
        ) +
        (
          {
            menu: () => browse(v, unpriced),
            details: () => details,
            history: () => visitHistory(v),
          }[tab] || (() => '')
        )(),
      (tab === 'menu' && menu(v).length && !v.scan
        ? ib('search', tr('店内搜菜', 'Search menu'), 'mn.findDish()')
        : '') + (v.private ? '' : fav('store', v.id)),
    )
  }
  function paper(title, items, translated, focus, shot) {
    const paired=translated && Array.isArray(shot?.rows)
    const labels=paired?scanLight.comparison(shot):null
    return '<span class="m-paper'+(paired?' bilingual-paper':'')+'" id="original-paper">'+
      (title?'<span class="paper-title">'+E(title)+'</span>':'')+
      items.map((d,j)=>{
        const focused=focus!=null && focus===(shot?d.sourceLine:j)
        const [primary,other]=labels?labels[j]:[(translated?d.name:d.en)||d.en||d.name]
        return '<span class="paper-line'+(focused?' m-original-focus':'')+'"><span>'+
          E(primary)+(other?'<small>'+E(other)+'</small>':'')+'</span><b>'+price(d)+'</b></span>'
      }).join('')+'</span>'
  }

  // Preview the original photo or the current menu page, preserving its translation.
  m.previewImage = (source, visit = false) => {
    const viewer = document.createElement('div')
    viewer.className = 'menu-viewer'
    viewer.innerHTML = ib('close', tr('关闭预览', 'Close preview'), 'picker.close()') +
      '<div class="menu-viewport"><button class="menu-zoom" type="button"></button></div>'
    const viewport = viewer.querySelector('.menu-viewport')
    const zoom = viewer.querySelector('.menu-zoom')
    function replaceContent(next) {
      const content=figures.copy(next)
      if (content.tagName==='IMG') {
        content.removeAttribute('class')
        content.removeAttribute('loading')
        content.removeAttribute('onerror')
      }
      if(content.id){
        content.id='preview-paper'
        zoom.setAttribute('aria-describedby',content.id)
      }
      zoom.replaceChildren(content)
    }
    replaceContent(source.firstElementChild)
    let scale = 1
    function magnify(next, x, y) {
      const bounds = zoom.getBoundingClientRect()
      const factor = next / scale
      scale = next
      zoom.style.transform = 'scale(' + scale + ')'
      zoom.classList.toggle('magnified', scale > 1)
      zoom.setAttribute('aria-label', scale > 1 ? tr('还原大小', 'Reset zoom') :
        visit ? tr('放大照片', 'Zoom in') : tr('放大菜单', 'Zoom in'))
      if (scale === 1) viewport.scrollTo(0, 0)
      else viewport.scrollBy((x - bounds.left) * (factor - 1), (y - bounds.top) * (factor - 1))
    }
    magnify(1)
    zoom.onclick = event => {
      const r = viewport.getBoundingClientRect()
      magnify(scale > 1 ? 1 : 2, event.detail ? event.clientX : r.left + r.width / 2,
        event.detail ? event.clientY : r.top + r.height / 2)
    }
    // One finger scrolls the enlarged page natively. Only intercept a two-finger pinch here.
    let pinch
    const distance = (a, b) => Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY)
    viewport.ontouchstart = event => {
      if (event.touches.length === 2) pinch = distance(...event.touches) / scale
    }
    viewport.addEventListener('touchmove', event => {
      if (!pinch || event.touches.length !== 2) return
      event.preventDefault()
      const [a, b] = event.touches
      magnify(Math.max(1, Math.min(4, distance(a, b) / pinch)),
        (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    }, { passive: false })
    viewport.ontouchcancel = viewport.ontouchend = () => { pinch = null }
    viewport.onclick = event => { if (event.target === viewport) picker.close() }
    detailMedia.viewer(source,viewer,{
      magnified:()=>scale!==1,
      change:el=>{
        magnify(1)
        zoom.removeAttribute('aria-describedby')
        replaceContent(el)
        viewport.scrollTo(0,0)
        motion.reveal(zoom,0)
      }
    })
    showMenuLayer(viewer, visit ? source.getAttribute('aria-label') || tr('照片预览','Photo preview') : tr('菜单预览', 'Menu preview'))
    scanLens.zoom(source,viewer)
  }

  pages.D02 = q => {
    const v = store(q.store)
    if (!v) return missing()
    const all = menu(v)
    const pages = v.original ||
      Array.from({ length: Math.ceil(all.length / 5) }, (_, i) => all.slice(i * 5, i * 5 + 5))
    const i = Math.min(q.index || 0, pages.length - 1)
    const shot = v.scan?.shots?.[i]
    const rows = shot?.rows?.map(d => ({ ...d, currency: v.currency })) || pages[i]
    const scan = G(icon('camera') + tr('拍摄最新菜单', 'Scan the latest menu'), 'X03',
      { store: v.publicId || v.id, originalTable: p().targetTable || menuTableId(v.id) || active(v)?.id },
      'original-scan')
    const heading = '<div class="original-heading"><h2>' +
      (v.scan?.target==='skip'?tr('现场菜单','Scanned menu'):text(v))+'</h2>'+scan+'</div>'+menuSource(v)
    const title = v.guide ? tr('菜单来源','Menu sources') :
      shot && q.cn && rows?.length ? tr('双语对照','Bilingual menu') : tr('原始菜单', 'Original menu')
    if (i < 0) return wrap(title, heading + note(tr('暂无可展示的原始菜单。', 'No original menu available.')))

    const photo = shot?.photo && (!q.cn || !rows?.length)
    const page = photo
      ? '<img alt="' + tr('菜单原图', 'Original menu') + '" src="' + E(shot.photo) + '">'
      : rows?.length ? paper(shot?'':name(v), rows, q.cn, i === q.originPage ? q.line : null, shot) : ''
    const preview = page
      ? B(page, 'mn.previewImage(this)', 'original-page ' + (photo ? 'scan-original' : 'm-paper-wrap'),
          'aria-haspopup="dialog" aria-label="' + tr('查看菜单大图', 'Preview menu page') + '"' +
          (photo ? '' : ' aria-describedby="original-paper"'))
      : note(tr('这一页没有可展示的内容。', 'No content on this page.'))
    const pagination = pages.length > 1
      ? '<div class="original-pages">' +
        (i ? link(tr('上一页', 'Previous'), 'set("index",' + (i - 1) + ')') : '<span></span>') +
        '<label class="page-selector"><span aria-live="polite" data-figure-mode="slide" data-figure-key="menu-page">' + (i + 1) + ' / ' + pages.length + '</span>'+icon('next')+
        '<select aria-label="'+tr('跳到菜单页','Go to page')+'" onchange="mn.set(\'index\',Number(this.value))">'+
        pages.map((_,index)=>'<option value="'+index+'"'+(i===index?' selected':'')+'>'+tr('第 '+(index+1)+' 页','Page '+(index+1))+'</option>').join('')+'</select></label>' +
        (i + 1 < pages.length ? link(tr('下一页', 'Next'), 'set("index",' + (i + 1) + ')') : '') +
        '</div>' : ''
    const toggle = q.cn ? (shot?.photo?tr('查看原图','View photo'):tr('看原文', 'Original')) :
      v.scan ? tr('双语对照', 'Bilingual') : tr('看译文', 'Translation')
    // Keep paging and translation together, even when a long name wraps on
    // the next page. An empty scan must still allow moving to another page.
    const dock = rows?.length || pagination
      ? '<div class="m-dock original-dock">' + pagination +
        (rows?.length ? B(toggle, action('cn', !q.cn), 'm-main') +
          (photo?scanLight.annotateAction(shot,q):'') : '')+'</div>' : ''
    const sheet=photo?'<div class="paper-photo">'+preview+(q.annotation?'<div class="caption-links"></div>':'')+'</div>':preview
    return wrap(title, heading + sheet +
      (q.annotation ? '<div class="caption-note">'+tr('译名仅供参考，价格以原图为准。','Check translations and prices against the original.')+'</div>' : '') + dock +
      (photo && q.annotation ? '<div class="caption-rail" hidden></div>' : ''))
  }
  m.returnToMenu = () => {
    const {store, targetTable, chooseTable, dish:focusDish} = p()
    const prior = historyV2.at(-2)
    const previous=historyV2.at(-3)
    if(p().fromPhoto && prior?.id==='D02' && prior.p.store===store &&
       previous?.id==='D01' && previous.p.store===store && !previous.p.illustrated &&
       (!previous.p.tab || previous.p.tab==='menu'))return returnTo(historyV2.length-3)
    if (prior?.id==='D01' && prior.p.store===store && !prior.p.illustrated && !salon.isFeature(prior.p) &&
        (!prior.p.tab || prior.p.tab==='menu')) return back()
    go('D01',{store,targetTable,chooseTable,focusDish,forTable:menuTableId(store)})
  }
  m.generatePhoto = async (device=false) => {
    const page = current(), q = page.p, d = dish(q.dish)
    if (!(device?window.enjoyLocalArtwork:window.enjoyCloud) || !d || q.generating || menuPhoto(d)) return
    q.generating=true
    render()
    try {
      const result = device ? await artLibrary.obtain(d,async()=>{
        if(current()!==page || dish(d.id)!==d)return
        const src=await window.webkit.messageHandlers.enjoyMedia.postMessage({action:'illustrateDish',dish:(d.en||d.name).slice(0,180)})
        return {src}
      }) : await agentTools.vision.image(d, () => current()===page && dish(d.id)===d &&
        confirm(tr('将菜名和分类发给阿里云百炼生成示意图，可能产生费用。继续吗？','Send dish name and category to Alibaba Cloud? Usage charges may apply.')))
      if (result?.temporary && current()===page) toast(tr('本机空间不足，图片暂存于本次会话。','Image available this session only. Check storage.'))
    } catch {
      if (current()===page) toast(device ? tr('这台设备暂时无法生成菜图。','On-device artwork is unavailable.') :
        tr('配图失败，请检查本地服务后重试。','Could not generate the image. Check the local service.'))
    } finally {
      q.generating=false
      if (current()===page){
        render()
        if(menuPhoto(d))scanLight.arrive(document.querySelector('.dish-lead .m-hero'))
      }
    }
  }
  m.readName = () => {
    const d=dish(p().dish)
    const original=(d?.en || d?.name || '').trim()
    if (!original) return
    const lang=/[ぁ-ヿ]/.test(original)?'ja':/[가-힣]/.test(original)?'ko':/[一-鿿]/.test(original)?'zh':'en'
    try {
      const speech=new SpeechSynthesisUtterance(original)
      speech.lang=lang
      speech.onerror=e=>{if(!['canceled','interrupted'].includes(e.error) && current().id==='D03') toast(tr('暂时无法朗读','Playback unavailable'))}
      speechSynthesis.cancel()
      speechSynthesis.speak(speech)
    } catch { toast(tr('暂时无法朗读','Playback unavailable')) }
  }
  function sequence(q,d) {
    if (!d || !store(d.store)?.guide) return []
    const menu=menuFor(d.store)
    const candidates=menu.filter(x=>!x.soldOut && x.artKey!==d.artKey && x.img)
    // Prefer the next items of the same meal, then other distinct pictures
    // from this branch. Do not carry a selection to another restaurant.
    const meal=historyV2.at(-2)?.id==='H07' ? tonight.resolve(tonight.plans.find(x=>x.id===historyV2.at(-2).p.idea)) : null
    const sorted=meal?.venue===d.store ? meal.rows.map(x=>x.d).concat(candidates) : candidates
    const images=new Set([d.img])
    const entries=sorted.filter(x=>{
      if (x.store!==d.store || !x.img || images.has(x.img) || x.soldOut) return false
      images.add(x.img)
      return true
    })
    return entries
  }
  const visibleReel=q=>(q.reel || []).map(dish).filter(x=>x?.store===q.store && !x.soldOut)
  m.dishIndex=()=>{
    const entry=current(),q=entry.p
    if(entry.id!=='D03'||q.generating)return
    const items=visibleReel(q)
    if(items.length<2)return
    const content=items.map((item,i)=>{
      const selected=item.id===q.dish
      return '<button type="button" data-place="'+i+'"'+(selected?' aria-current="true"':'')+'>'+
        '<span class="index-photo">'+art(item,true)+'</span><span class="grow"><b>'+text(item)+'</b>'+
        '<small>'+price(item)+'</small></span>'+icon(selected?'check':'next')+'</button>'
    }).join('')
    const panel=journey.sheet(tr('同店菜品','More from this menu'),'<div class="task-body">'+content+'</div>','dish-index',sheet=>{
      sheet.addEventListener('click',event=>{
        const choice=event.target.closest('[data-place]')
        if(!choice || current()!==entry)return
        const item=items[Number(choice.dataset.place)]
        picker.close()
        if(item && item.id!==q.dish)m.nextDish(item.id)
      })
    })
    const active=panel?.querySelector('[aria-current=true]')
    if(active)active.parentElement.scrollTop=Math.max(0,active.offsetTop-active.parentElement.clientHeight/2)
  }
  function dishSequence(q,d) {
    if (!store(d.store)?.guide) return ''
    if (!q.reel || !q.reel.includes(d.id)) q.reel=[d.id,...sequence(q,d).map(x=>x.id)]
    const items=visibleReel(q)
    if (items.length<2) return ''
    const currentIndex=items.findIndex(x=>x.id===d.id)
    if (currentIndex<0) return ''
    const next=items.slice(currentIndex+1).concat(items.slice(0,currentIndex)).slice(0,8)
    const heading=tr('同店菜品','More from this menu')
    return '<section class="more-dishes"><div class="between"><h3>'+heading+'</h3>'+
      '<div class="episode-controls">'+ib('back',tr('上一道','Previous dish'),'mn.turn(-1)')+
      '<button type="button" class="dish-position" data-figure-mode="slide" data-figure-key="dish-position" aria-haspopup="dialog" onclick="mn.dishIndex()" aria-label="'+
        tr('浏览同店菜品','Browse dishes here')+' · '+(currentIndex+1)+' / '+items.length+'">'+(currentIndex+1)+' / '+items.length+icon('rows')+'</button>'+
      ib('next',tr('下一道','Next dish'),'mn.turn(1)')+'</div></div>'+
      cinema.shelf('other-dishes',heading,next.map(item=>B(
        '<span class="compact-art">'+art(item,true)+'</span><b>'+text(item)+'</b>'+
        '<small>'+price(item)+'</small>','mn.nextDish('+arg(item.id)+')','related-plate')).join(''))+
      '</section>'
  }
  m.nextDish=id=>{
    const q=p(), d=dish(id)
    if (current().id!=='D03' || !d || d.soldOut || d.store!==q.store || !q.reel?.includes(id) || q.generating) return
    if (window.speechSynthesis?.speaking) speechSynthesis.cancel()
    clearNotice()
    q.dish=id
    if (q.shelves) delete q.shelves['other-dishes']
    render(0)
    const gallery=document.querySelector('.m-gallery')
    if (gallery) gallery.scrollLeft=0
    document.querySelector('.m-credit')?.removeAttribute('open')
    document.querySelector('#announcement').textContent=name(d)+' · '+displayPrice(d)
    const h=document.querySelector('.dish-heading h2')
    if (h) {h.tabIndex=-1;h.focus({preventScroll:true})}
    motion.reveal(gallery || h)
  }
  m.turn=delta=>{
    const q=p(), ids=visibleReel(q).map(x=>x.id)
    if (!ids?.length) return
    m.nextDish(ids[(ids.indexOf(q.dish)+delta+ids.length)%ids.length])
  }
  pages.D03 = (q) => {
    const d = dish(q.dish),
      v = store(d?.store)
    if (!v || !d) return missing()

    q.store = v.id
    if(q.consultation&&seating.kind(d)&&!q.forTable&&!q.targetTable)return tastingGuide.booklet(q,d)
    const currentTable = active(v)
    const selected = currentTable?.items.some(i=>i.dish===d.id)
    const visits = visitsFor(d)
    const history = visits
      .map(({ meal, item }) =>
        G(
          E(
            [
              meal.date,
              item.qty + ' × ' + money(item.price, store(meal.store)?.currency),
              item.spec,
              feedback(item, true),
              item.note,
            ]
              .filter(Boolean)
              .join(' · '),
          ),
          'S03',
          { meal: meal.id },
          'm-outline m-full',
        ),
      )
      .join('')
    const risk = dishConflict(menuContext(v), d)
    const preview = targetNote(v)
    const tasting=seating.kind(d)
    const poster = !preview && !!menuPhoto(d)
    const walkthrough=dishSequence(q,d)
    const media=gallery(d,visits,poster)
    const sizes=detailMedia.sizes(d,v)
    const story=v.scan && scanFlow.style(d)
    const serving=story ? d.spec || (d.serving?.[2] && tr(d.serving[2],d.serving[3])) : servingNote(d)
    const subtitle=raw(d)!==text(d)?raw(d):''
    return wrap(
      tasting?tr('套餐详情','Menu details'):tr('菜品详情', 'Dish details'),
      preview +
        (tasting&&!poster?'<section class="menu-still" data-cover><img alt="" src="'+tasting.g.image+'">'+
          '<span>'+E(tasting.g.name)+'</span></section>':'')+
        '<section class="dish-lead'+(poster?' pictured':'')+'" data-motion-key="lead-'+E(d.id)+'">'+
        media.content +
        (tasting?'':!menuPhoto(d) && q.generating ? '<div class="image-working" role="status"><i></i>'+
          icon('spark')+tr('正在生成示意图…','Creating your illustration…')+'</div>' :
          !menuPhoto(d) && window.enjoyLocalArtwork ? B(icon('spark')+tr('在本机生成菜图','Create image on device'),
            'mn.generatePhoto(true)','plain local-art') :
          window.enjoyCloud && !s.offline && !menuPhoto(d) ?
            B(tr('生成 AI 菜图','Generate dish image'),'mn.generatePhoto()','plain cloud-action') : '') +
        '<div class="dish-heading'+(poster?' over-art':'')+'"><h2>' + (tasting?E(guides.label(d)):text(d)) + '</h2>' + (tasting?'':'<strong>' + menuPrice(d, true) + '</strong>')+'</div>' +
        (q.fromPhoto?'':sourceLink(d)) +
        (v.scan ? '<div class="scan-pronounce">'+(raw(d)!==text(d)?raw(d):'')+
          B('<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>'+tr('听原文','Listen'),'mn.readName()','m-link')+'</div>' :
          '<div class="dish-byline"><div>'+(tasting&&s.lang==='zh'?'<span>'+text(d)+'</span>':!tasting&&subtitle?'<span>'+subtitle+'</span>':'')+
            (tasting&&!poster?'':'<small>'+text(v)+'</small>')+'</div>'+
            (subtitle && v.guide && d.en?ib('speaker',tr('听原文','Listen'),'mn.readName()','say-dish'):'')+'</div>')+
        (tasting?guides.detail(d,menuContext(v)):sizes || (v.guide ? (sgGuide.portion(d).spec ? '<p class="dish-serving">'+E(sgGuide.portion(d).spec)+'</p>' : '') :
          serving?'<p class="dish-serving">'+E(serving)+'</p>':'')) +
        dishEnergy.details(d) +
        (!v.guide && !menuPhoto(d) && !q.generating && !window.enjoyLocalArtwork ? note(tr('暂无菜图','No dish photo')) : '') +
        (d.cloud ? note(tr('AI 译名，请核对原文','AI translation. Check original')) : '') +
        (d.verified ? note(v.scan?.shots?.[d.sourcePage]?.manual?tr('已手动核对','Checked manually'):tr('已对照原图核对','Checked against your photo')) : '') +
        dishTags(d, targetFor(v) || menuContext(v)) +
        (risk ? '<b class="m-warning">' + tr('可能与你的忌口冲突', 'Check dietary restrictions') + '</b>'
          : '') +
        (story ? '<div class="scan-story"><b>'+E(story.flavour)+'</b><p>'+E(story.story)+'</p>' +
          (desc(d)?'<p class="typical-ingredients">'+tr('配料参考 · ','Typical ingredients · ')+desc(d)+'</p>':'')+'</div>' :
          desc(d) ? '<p class="dish-description">' + (v.scan ? tr('配料参考 · ','Typical ingredients · ') : '') + desc(d) + '</p>' : '') +
        '</section>'+
        (v.private ? '' : '<div class="dish-actions">' + listButton('dish', d.id) +
          (relatedDishes(d,true).length
            ? B(icon('compare')+tr('同菜比一比','Compare across places'), 'compareByDish(' + JSON.stringify(d.id) + ')', 'm-link') : '') +
          '</div>') +
        (v.scan && !s.offline ? B(icon('spark')+tr('问 AI 这道菜','Ask AI about this dish'),
          'mn.openTable('+JSON.stringify(v.id)+',"T02")','m-link ask-scan') : '') +
        '<div class="dish-check">' +
        note(v.guide && !d.spec && !d.serving
          ? tr('份量未标。配料和交叉接触风险请问店员。',
              'Portion not listed. Ask staff about size, ingredients and cross-contact.')
          : tr('配料、份量和交叉接触情况请向店员确认。',
              'Confirm ingredients, portions and cross-contact with staff.')) +
        G(icon('comment')+tr('帮我问店员', 'Ask the staff'), 'X05', { table: currentTable?.id, dish:d.id }) +
        '</div>' +
        (d.kcal!=null || d.kcalRange ? '<details class="dish-nutrition"><summary>' + tr('营养参考', 'Nutrition') + ' · '+E(dishEnergy.label(dishEnergy.get(d)))+'</summary>' + note(
              (d.kind === 'weight' ? tr('每 100 克', 'Per 100 g') : tr('每份', 'Per serving')) +
                (v.private || v.scan ? tr(' · 手动核对',' · User-entered') : tr(' · 本地样本',' · Sample data')),
            ) +
            (d.kcalRange || v.private ? '' : '<div class="dish-macros">'+[[tr('蛋白质','Protein'),d.protein],[tr('碳水','Carbs'),d.carbs],
              [tr('脂肪','Fat'),d.fat]].map(([label,value])=>
              '<div><small>'+label+'</small><b>'+(value==null?'—':E(value)+' g')+'</b></div>').join('')+
            '</div>')+'</details>' : '') +
        walkthrough + community.dishContext(d) + media.credits +
        (history ? '<h3>' + tr('我吃过的', 'My visits') + '</h3>' + history : '') +
        '<div class="m-dock dish-dock">' +
        B(tr('看菜单', 'Menu'), 'mn.returnToMenu()', 'dish-menu') +
        (currentTable?.items.length ? tableReceipt(v,currentTable,'detail') : '') +
        (selected ? scanQuantity(d) : B(
          d.kind ? tr('选择规格', 'Choose options') : tr('加入这一桌', 'Add to table'),
          'mn.quick(' + JSON.stringify(d.id) + ')',
          'm-main',
        )) +
        '</div>',
      fav('dish', d.id),
    )
  }
  const field = (label, key, value, type = 'text', extra = '') =>
    '<label>' +
    label +
    '<input type="' +
    type +
    '" value="' +
    E(value) +
    '" ' +
    extra +
    ' name="' + key + '"></label>'
  const qty = (label, key, n, min = 0) =>
    row(
      '<b>' + label + '</b>',
      '<div class="m-row">' +
        B(
          '−',
          '',
          'm-outline',
          'data-qty="' + key + '" value="' + (n - 1) + '" aria-label="' + E(tr('减少', 'Decrease') + label) + '"' + (n<=min?' disabled':''),
        ) +
        '<strong>' +
        n +
        '</strong>' +
        B(
          '+',
          '',
          'm-outline',
          'data-qty="' + key + '" value="' + (n + 1) + '" aria-label="' + E(tr('增加', 'Increase') + label) + '"' + (n>=99?' disabled':''),
        ) +
        '</div>',
    )
  function configuration(d, q) {
    const currency = store(d.store)?.currency
    let form = '',
      spec = [],
      cost = d.price,
      error = '',
      factor = 1
    const optionsChosen = {}, bilingual = []
    function group(key, heading, options, optional = false) {
      form += '<fieldset class="option-group"><legend>' + heading +
        '<small>' + (optional ? tr('可多选', 'Optional') : tr('必选', 'Required')) +
        '</small></legend><div>'
      if (!optional && q[key] == null) error ||= tr('请选择', 'Choose ') + heading
      options.forEach(([zh, en, fee], i) => {
        const yes = optional ? !!q[key + i] : q[key] === i
        form +=
          '<label class="m-choice"><input type="' +
          (optional ? 'checkbox' : 'radio') +
          '" name="' +
          key +
          '" ' +
          (yes ? 'checked' : '') +
          ' value="' + i + '">' +
          '<span>' + tr(zh, en) +
          (fee ? ' +' + money(fee, currency) : '') + '</span>' +
          '</label>'
        if (yes) {
          optionsChosen[optional ? key+i : key] = optional ? true : i
          bilingual.push([zh,en])
          spec.push(en + ' / ' + zh)
          if (cost != null) cost += fee
        }
      })
      form += '</div></fieldset>'
    }
    if (d.kind === 'size')
      group('size', tr('份量', 'Size'), [
        ['小份', 'Small', 0],
        ['中份', 'Medium', 2],
        ['大份', 'Large', 4],
      ])
    if (d.kind === 'extras')
      group(
        'extra',
        tr('加料', 'Extras'),
        [
          ['加蛋', 'Egg', 1],
          ['加鸡肉', 'Extra chicken', 3],
          ['加饭', 'Extra rice', 1],
        ],
        true,
      )
    if (d.kind === 'cook')
      group('cook', tr('做法', 'Preparation'), [
        ['清炒', 'Plain', 0],
        ['蒜蓉', 'Garlic', 0],
        ['虾酱', 'Shrimp paste', 2],
      ])
    if (d.kind === 'set') {
      group('main', tr('主食', 'Main'), [
        ['椰浆鸡饭', 'Nasi Lemak', 0],
        ['牛肉面', 'Beef noodles', 0],
        ['海鲜叻沙', 'Seafood laksa', 3],
      ])
      group('drink', tr('饮品', 'Drink'), [
        ['茶', 'Tea', 0],
        ['咖啡', 'Coffee', 1],
      ])
    }
    if (d.kind === 'weight') {
      const g = q.grams ?? 500
      optionsChosen.grams = g
      form += field(tr('预计重量（克）', 'Estimated grams'), 'grams', g, 'number', 'inputmode="numeric" min="1" step="1"')
      if (!Number.isInteger(+g) || +g <= 0 || +g > 100000)
        error = tr(
          '重量请填 1 到 100,000 之间的整数，单位为克。',
          'Enter a whole number from 1 to 100,000 grams.',
        )
      factor = (+g || 0) / 100
      cost = Math.round(cost * factor * 100) / 100
      spec.push('≈ ' + g + ' g')
    }
    if (d.kind === 'market' || (q.forSet && d.price == null)) {
      form +=
        field(
          tr('本次单价，可留空', 'Price for this visit, optional'),
          'market',
          q.market,
          'number',
          'min="0" '+moneyInput(currency),
        ) + note(tr('留空则不计入已知小计。', 'Leave blank to exclude from the known subtotal.'))
      optionsChosen.market = q.market ?? ''
      cost = q.market ? Number(q.market) : null
      if (!validPrice(cost,currency)) error=priceHint(currency)
    }
    if (d.kind === 'buffet') {
      const a = q.adults ?? 1,
        c = q.children ?? 0
      form +=
        qty(tr('成人', 'Adults') + ' ' + money(d.price, currency), 'adults', a) +
        qty(tr('儿童', 'Children') + ' ' + money(19, currency), 'children', c)
      if (!a && !c) error = tr('至少选择一位用餐人', 'Select at least one diner')
      Object.assign(optionsChosen,{adults:a,children:c})
      bilingual.push(['成人 ' + a, a + (a===1?' adult':' adults')],['儿童 ' + c, c + (c===1?' child':' children')])
      cost = a * d.price + c * 19
      spec.push(a + ' adults / 成人 · ' + c + ' children / 儿童')
    }
    if (d.spec) {
      spec.push(d.spec)
      if (d.kind === 'custom') form += '<div class="m-block">' + E(d.spec) + '</div>'
    }
    if (d.kind !== 'buffet')
      form += '<div class="m-block">' + qty(tr('数量', 'Quantity'), 'qty', q.qty ?? 1, 1) + '</div>'
    form += field(tr('备注', 'Requests'), 'note', q.note, 'text',
      'placeholder="' + tr('选填，如酱汁单放', 'Optional, e.g. sauce on the side') + '"')

    // Preserve the paid/quoted unit price and all provenance of simple
    // cart rows. Only a market line accepts an explicit new quote here.
    if(q.keepLine && q.editLine){
      const line=q.editLine
      const item={...line,qty:q.qty ?? line.qty,note:q.note?.trim() || ''}
      if(d.kind==='market'){
        item.price=cost
        item.optionsChosen={...line.optionsChosen,market:q.market ?? ''}
      }
      return {form,item,error}
    }
    const item = {
      ...menuItem(d),
      price: cost,
      qty: q.qty ?? 1,
      spec: spec.join(' · '),
      optionsChosen, bilingual,
      ...(q.note?.trim() ? {note:q.note.trim()} : {}),
      estimated: d.kind === 'weight',
    }
    // A size option has no weight multiplier. An unmeasured extra changes the serving too.
    if (d.kind==='weight' && !error) item.nutritionBasis = optionsChosen.grams+' g'
    if (d.kind==='size' || (d.kind==='extras' && spec.length) || d.kind==='cook') item.noServing=true
    for (const k of ['kcal', 'protein', 'carbs', 'fat'])
      if (item[k] != null) item[k] = Math.round(item[k] * factor)
    if (item.kcalRange && factor!==1) item.kcalRange=item.kcalRange.map(k=>Math.round(k*factor))
    return { form, item, error }
  }
  m.partyItem = (d, choices) => {
    const { item, error } = configuration(d,choices)
    return error ? null : item
  }
  // Keep the draft inside the dialog. Neither cancelling nor typing changes
  // the menu route, a saved line, or the destination table.
  m.openOptions = (params, done) => {
    const q = { ...params }
    const d = dish(q.dish)
    if (!d || d.soldOut || d.store !== q.store) return toast(tr('暂不可选', 'Unavailable'))
    if (optionsDialog.open) return
    if (q.replace != null && d.kind !== 'buffet') q.qty ??= table(q.table)?.items[q.replace]?.qty || 1
    clearNotice()
    const sheet = document.createElement('div')
    sheet.className = 'm-view option-sheet'
    const picture=menuPhoto(d)
    if(picture)sheet.dataset.photo='true'
    const notes=[
      [tr('少辣','Mild'),tr('少辣','Mild, please.')],
      [tr('酱料另放','Sauce aside'),tr('请分开放酱料。','Please serve the sauce on the side.')],
      [tr('不加香菜','No coriander'),tr('请不要放香菜。','No coriander, please.')]
    ]
    const suggests=!['饮料','饮品','咖啡','甜品','甜点','酒水'].includes(d.category) && !['buffet'].includes(d.kind)
    const shortcuts=suggests?'<div class="quick-requests">'+notes.map(([caption],i)=>
      '<button type="button" data-request="'+i+'">'+E(caption)+'</button>').join('')+'</div>':''
    const label = q.forSet ? tr('确认规格','Confirm options') : q.editLine ? tr('保存修改', 'Save changes') :
      q.replace != null ? tr('确认替换', 'Replace') : tr('加入这一桌', 'Add to table')
    const replacing = q.replaceLine ? '<div class="replace-preview">' +
      note(tr('将替换 ', 'Replacing ') + E(name(q.replaceLine)) + ' × ' + q.replaceLine.qty +
        tr('，请重新核对规格和备注。', '. Check options and notes again.')) +
      (hasLimits(table(q.table)) ? warningFor(d, table(q.table)) ||
        note(tr('配料待核实，请询问店员。', 'Ask staff to verify ingredients.')) : '') + '</div>' : ''
    sheet.innerHTML =
      '<header class="option-dish">' + (picture ? art(d) : '') +
        '<div class="grow"><h2 tabindex="-1" autofocus>' + text(d) + '</h2>' +
        '<div class="option-price"></div></div>' +
        ib('close', tr('关闭规格', 'Close options'), 'optionsDialog.close()') + '</header>' +
      '<div class="option-body">' + (!q.forSet && q.replace == null ? targetNote(store(d.store)) : '') + replacing +
        '<div class="option-fields"></div>'+shortcuts+'</div>' +
      '<footer class="option-total"><p id="m-error" class="m-warning" role="status"></p>' +
        '<div class="option-amount" aria-live="polite"><strong id="m-cost"></strong><small class="m-fx"></small><small class="option-change"></small></div>' +
        '<button type="button" class="m-main" id="m-submit" aria-describedby="m-error">' + label + '</button></footer>'
    const fields = sheet.querySelector('.option-fields')
    const submit = sheet.querySelector('#m-submit')
    const errorMessage = sheet.querySelector('#m-error')
    const cost = sheet.querySelector('#m-cost')
    const hints=sheet.querySelector('.quick-requests')
    function updateNotes(){
      if(!hints)return
      const value=q.note?.trim() || ''
      const match=notes.findIndex(([,text])=>text===value)
      hints.hidden=!!value && match<0
      for(const b of hints.children)b.setAttribute('aria-pressed',String(+b.dataset.request===match))
    }
    if(hints)hints.onclick=event=>{
      const button=event.target.closest('[data-request]')
      if(!button || hints.hidden)return
      const input=fields.querySelector('[name="note"]')
      const val=notes[button.dataset.request][1]
      input.value=input.value.trim()===val?'':val
      input.dispatchEvent(new Event('input',{bubbles:true}))
    }
    function update(redraw = false, rates = false) {
      const { form, item, error } = configuration(d, q)
      if (redraw) motion.sync(fields, form, { track: false })
      updateNotes()
      for(const input of fields.querySelectorAll('input[type=number]')){
        input.setAttribute('aria-invalid',!!error && ['grams','market'].includes(input.name)?'true':'false')
        if(input.getAttribute('aria-invalid')==='true')input.setAttribute('aria-describedby','m-error')
        else input.removeAttribute('aria-describedby')
      }
      submit.disabled = !!error
      if (errorMessage.textContent !== error) errorMessage.textContent = error
      const amount = item.price == null ? null : item.price * item.qty
      const v = store(d.store), to = s.currency || 'SGD'
      const total = error ? '—' : money(amount, v.currency)
      figures.write(cost,total)
      const before=q.editLine||q.replaceLine
      const diff=before?.price!=null && amount!=null && !error ? Math.round((amount-before.price*before.qty)*100)/100 : 0
      const delta=sheet.querySelector('.option-change')
      figures.write(delta,diff ? (diff>0?'+':'−')+money(Math.abs(diff),v.currency) : '')
      const fx = !error && amount != null && enjoyRates.get(v.currency, to, q.forSet ? null : (q.table && table(q.table)) || active(v))
      figures.write(cost.nextElementSibling,fx ? '≈ ' + money(amount * fx.rate, to) : '',rates?'odometer':'slide')
    }
    sheet.refreshRates = (redraw = false) => {
      const intro=q.keepLine && q.editLine && d.kind!=='market' ? {...d,price:q.editLine.price,spec:q.editLine.spec} : d
      motion.sync(sheet.querySelector('.option-price'),menuPrice(intro,true,q.forSet ? {} : q.table && table(q.table)),{track:false})
      update(redraw,true)
    }
    fields.oninput = event => {
      const input = event.target
      if (input.type === 'checkbox') q[input.name + input.value] = input.checked
      else q[input.name] = input.type === 'radio' ? Number(input.value) : input.value
      update()
    }
    fields.onclick = event => {
      const step = event.target.closest('button[data-qty]')
      if (!step) return
      q[step.dataset.qty] = Number(step.value)
      update(true)
    }
    submit.onclick = () => {
      const { item, error } = configuration(d, q)
      if (error || !optionsDialog.open || !optionsDialog.contains(sheet)) return
      const close = () => optionsDialog.close()
      const currentDish = dish(d.id)
      if (!currentDish || currentDish.soldOut || currentDish.store !== q.store) {
        close()
        return toast(tr('暂不可选', 'Unavailable'))
      }
      if (q.forSet) {
        close()
        return done(item)
      }
      if (q.replace == null) return addSelection(d, item, close)
      const a = table(q.table)
      const prior = a?.items[q.replace]
      if (!a || a.left || a.status === 'ended' || a.store !== d.store || !prior ||
          (q.cart && (!picker.open || active(store(d.store)) !== a || !diningCart.editable(a))) ||
          (q.verify && !q.verify()) || (q.replaceLine || q.editLine) !== prior ||
          (q.initial && q.initial!==JSON.stringify([prior.qty,prior.spec,prior.note,prior.price]))) {
        close()
        q.finishSwap?.()
        return toast(tr('清单已变化，请重新选择', 'Table changed. Please choose again.'))
      }
      if(seating.kind(item)){
        const issue=seating.issue({...a,items:a.items.map((i,n)=>n===q.replace?item:i)})
        if(issue)return toast(issue)
      }
      if (window.beforeAdd(a, item) === false) return
      if (q.editLine) Object.assign(prior, item, {locked:prior.locked, note:item.note || '', noServing:item.noServing})
      else a.items.splice(q.replace, 1, item)
      a.editing = a.swapping = null
      close()
      if (q.cart) return done()
      q.finishSwap?.()
      render()
      const snapshot=a.undo?.[0]
      toast(q.editLine ? tr('已更新规格', 'Options updated') : tr('已替换', 'Replaced'),
        snapshot && diningCart.editable(a) ? ()=>diningCart.undo(a,snapshot,render) : undefined)
    }
    sheet.refreshRates(true)
    showMenuLayer(sheet, name(d) + tr(' · 规格与数量', ' · Options'), optionsDialog)
  }

  // The iOS keyboard reduces the visual viewport without resizing the page.
  function fitOptions() {
    const viewport = window.visualViewport
    if (!viewport || !optionsDialog.open) return
    const bottom = Math.max(0, innerHeight - viewport.height - viewport.offsetTop)
    optionsDialog.style.bottom = bottom + 'px'
    optionsDialog.style.setProperty('--option-height', Math.floor(viewport.height) + 'px')
    optionsDialog.classList.toggle('typing', innerHeight - viewport.height > 100)
    const field = document.activeElement
    const body = field?.closest('#options .option-body')
    if (body) {
      const bounds = body.getBoundingClientRect(), input = field.getBoundingClientRect()
      if (input.bottom > bounds.bottom) body.scrollTop += input.bottom - bounds.bottom + 6
      else if (input.top < bounds.top) body.scrollTop -= bounds.top - input.top + 6
    }
  }
  optionsDialog.addEventListener('toggle', () => {
    const viewport = window.visualViewport
    if (optionsDialog.open) {
      fitOptions()
      viewport?.addEventListener('resize', fitOptions)
      viewport?.addEventListener('scroll', fitOptions)
    } else {
      viewport?.removeEventListener('resize', fitOptions)
      viewport?.removeEventListener('scroll', fitOptions)
    }
  })
  m.move = (i, delta) => {
    const q = p(),
      shots = q.shots
    if (!shots[i]) return
    if (delta === 0) {
      ;(q.removed ??= []).push({ i, shot: shots[i] })
      shots.splice(i, 1)
      q.selected = Math.max(0, Math.min(i, shots.length - 1))
    } else if (shots[i + delta]) {
      ;[shots[i], shots[i + delta]] = [shots[i + delta], shots[i]]
      q.selected = i + delta
    }
    render()
  }
  const needsReview = row => row.uncertain && !row.verified
  const usable = (shot) => !shot.failed && !shot.info && shot.rows.length > 0
  const copyScan = (q) =>
    structuredClone({
      target: q.target,
      originalTable: q.originalTable,
      place: q.place || '',
      address: q.address || '',
      currency: q.currency,
      currencyMode: q.currencyMode,
      currencyMixed: q.currencyMixed,
      shots: q.shots,
      saved: q.saved,
    })
  // Typed menus use the same price and currency checks, without OCR or sample data.
  m.enterMenu=(text,replace=false)=>{
    const q=p()
    if(current().id!=='X03'||q.processing||q.busy||!text.trim())return false
    const shot={manual:true,rows:[]}
    scanMoney.read(shot,text)
    if(!shot.rows.length)return false
    shot.original=structuredClone(shot.rows)
    const a=copyScan(q)
    let page=0
    if(replace&&a.shots.some(row=>row.failed)){
      page=a.shots.findIndex(row=>row.failed)
      if(a.shots[page].photo)shot.photo=a.shots[page].photo
      a.shots[page]=shot
    }else{
      a.shots.push(shot)
      page=a.shots.length-1
    }
    scanMoney.resolve(a,shot)
    q.captureId??=uid()
    q.problem=false
    Object.assign(q,copyScan(a),{selected:page})
    s.captureDrafts=[{...copyScan(a),id:q.captureId,store:q.store,selected:page,lockVenue:q.lockVenue},
      ...(s.captureDrafts||[]).filter(row=>row.id!==q.captureId)]
    picker.close()
    go('X04',{draft:{...a,captureId:q.captureId},page,fromCapture:true,inviteAfterScan:q.inviteAfterScan})
    scanLens.guideIssue()
    return true
  }
  // Ignore late Vision replies when a scan is cancelled or the user leaves.
  let run = 0
  const pendingPages = new Map()
  async function readPhoto(photo) {
    let timer
    try {
      return await Promise.race([
        deviceRequest({action:'read',photo}),
        new Promise((_,reject) => { timer = setTimeout(() => reject(Error('Read timeout')),macMenu?45500:30000) }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  m.cancelScan = () => {
    scanLight.cancel()
    run++
    p().processing = false
    p().problem = false
    render(0)
  }
  m.review = async (cloud=false) => {
    const q = p()
    if (q.processing || q.busy || !q.shots.length) return
    if(!cloud&&q.shots.some(shot=>shot.manual)&&q.shots.every(shot=>usable(shot)||shot.info||shot.failed)){
      go('X04',{draft:{...copyScan(q),captureId:q.captureId},page:q.selected||0,fromCapture:true,inviteAfterScan:q.inviteAfterScan})
      scanLens.guideIssue()
      return
    }
    if (cloud && (!window.enjoyCloud || !confirm(tr('将待识别的菜单照片发给阿里云百炼，可能产生费用。继续吗？','Send pending menu photos to Alibaba Cloud? Usage charges may apply.')))) return
    const token = ++run
    const from=scanLight.source()
    q.processing = true
    q.problem = false
    const remaining = new Set(q.shots.flatMap((x,i) => usable(x) || x.info ? [] : [i]))
    q.step = remaining.values().next().value ?? 0
    render(0)
    const active = () => token === run && p() === q && q.processing
    let published
    const canRead = () => published ? pendingPages.get(published) === remaining : active()
    async function readPages() {
      for (const i of remaining) {
        if (!canRead()) return
        q.step = i
        const shot = q.shots[i]
        try {
          if (cloud) {
            const rows = await agentTools.vision.read(shot.photo)
            if (!canRead()) return
            shot.rows = rows
          } else {
            const lines = shot.lines || await readPhoto(shot.photo)
            if (!canRead()) return
            scanMoney.read(shot, lines)
          }
          if (!cloud && shot.lines) {
            for (const row of shot.rows) {
              const origin=store(q.target)?.publicId || q.target
              const known = (sgGuide.menu(origin) || sampleDishes).find(d => d.en === row.en)
              if (known) Object.assign(row, {name:known.name, category:known.category})
            }
          }
          shot.failed = !shot.rows.length
          shot.original = structuredClone(shot.rows)
          scanMoney.resolve(q, shot)
          for (const row of shot.rows) if (!validPrice(row.price,q.currency)) {
            row.uncertain=true
            row.verified=false
          }
        } catch {
          if (!canRead()) return
          shot.failed = true
        }
        remaining.delete(i)
        if (published) {
          if (!remaining.size) pendingPages.delete(published)
          m.useScan(true, q)
        }
      }
    }
    const reading = readPages()
    const uncheckedPage = () => q.shots.findIndex(shot => usable(shot) &&
      (!q.currency || shot.rows.some(d=>needsReview(d)||energyIssue(d)||!validPrice(d.price,q.currency))))
    await scanFlow.present(q, () => !remaining.size || (!cloud && q.shots.some(usable) && uncheckedPage()<0), active,from)
    if (!active()) return
    if (uncheckedPage()>=0) await reading
    if (!active()) return
    if (!q.saved) scanMoney.resolve(q)
    q.processing = false
    if (!q.shots.some(usable)) { scanLight.cancel(); q.problem=true; return render(0) }
    const uncertain = uncheckedPage()
    if (uncertain>=0) {
      go('X04',{draft:{...copyScan(q),captureId:q.captureId},page:uncertain,
        fromCapture:true,inviteAfterScan:q.inviteAfterScan})
      scanLight.reveal(q)
      scanLens.guideIssue()
      return
    }
    // Persist unfinished pages as retryable so interruption cannot strand a menu.
    if (remaining.size) {
      for (const i of remaining) q.shots[i].failed = true
      published = q.saved || 'scan-' + uid()
      q.saved = published
      pendingPages.set(published, remaining)
    }
    m.useScan(true)
    if(current().id==='D01')scanLight.reveal(q)
    else scanLight.cancel()
  }
  m.retryScan = m.review
  m.resumeScan = (id, mode, index = 0) => {
    const v = store(id)
    if (!v?.scan) return
    if (pendingPages.has(id)) {
      if (!confirm(tr('还有页面正在识别。停止并保留已读到的菜？','Stop reading the remaining pages and keep the dishes found so far?'))) return
      pendingPages.delete(id)
      render()
    }
    const draft = copyScan(v.scan)
    if (mode === 'edit') return go('X04', { draft, page: index })
    const unfinished = s.formDrafts?.find(d => d.id === 'scan-review:' + id)
    if (unfinished) return choose(tr('这份菜单有未完成的修改', 'Unfinished menu corrections'), [
      [tr('继续核对', 'Continue reviewing'), () => go('X04', { draft, page: index })],
      [tr('放弃修改并继续', 'Discard corrections and continue'), () => {
        if (!confirm(tr('放弃未保存的修改？', 'Discard unsaved corrections?'))) return
        s.formDrafts = s.formDrafts.filter(d => d !== unfinished)
        m.resumeScan(id, mode, index)
      }],
    ])

    go('X03', { ...draft, selected: index, lockVenue: true })
    if (mode === 'retry') m.review()
  }
  function processing(q) {
    return wrap(tr('识别菜单', 'Read menu'),scanFlow.loader(q))
  }
  function failedScan(q) {
    const retry = q.shots.some((x) => x.failed && !x.info)
    return wrap(
      tr('拍摄菜单', 'Scan menu'),
      '<div class="scan-empty"><h2>' +
        tr('这次没有读到可点的菜', 'No dishes found') +
        '</h2>' +
        q.shots
          .map((x, i) =>
            note(
              tr('第 ', 'Page ') +
                (i + 1) +
                ' · ' +
                (x.info
                  ? tr(
                      '这是说明页，请补拍有菜名和价格的页面',
                      'Information page. Capture a page with dishes and prices.',
                    )
                  : tr('未读到菜品，请检查清晰度', 'No dishes detected. Check the focus.')),
            ),
          )
          .join('') +
        (retry ? note(tr('照片已保留。可直接重试，或避开反光，靠近拍清菜名和价格。',
          'Photos kept. Retry or move closer to capture names and prices without glare.')) : '') +
        (retry ? B(tr('重试识别', 'Retry scan'), 'mn.retryScan()', 'm-main m-full') : '') +
        B(tr('手动输入菜单','Enter menu text'),'cam.writeMenu(true)','m-outline m-full')+
        B(tr('返回补拍', 'Back to camera'), 'mn.cancelScan()', 'm-outline m-full') +
        '</div>',
    )
  }
  pages.X03 = (q) => {
    q.shots ??= []
    q.target ??= q.store || 'skip'
    q.currency ??= store(q.target)?.currency || 'SGD'
    // Save capture content only. Never restore a timer, permission prompt or open sheet.
    if (q.shots.length || q.removed?.length) {
      q.captureId ??= uid()
      s.captureDrafts = [
        {
          ...copyScan(q),
          id: q.captureId,
          store: q.store,
          selected: q.selected,
          lockVenue: q.lockVenue,
          removed: q.removed,
        },
        ...(s.captureDrafts || []).filter((d) => d.id !== q.captureId),
      ]
    }
    if (q.processing) return processing(q)
    if (q.problem) return failedScan(q)
    const history =
      s.extraStores
        .slice()
        .reverse()
        .map((v) =>
          G(
            text(v) +
              ' · ' +
              menu(v).length +
              tr(' 道', ' dishes') +
              '<small class="scan-history-caption">' +
              E(v.scannedAt) +
              ' · ' +
              menu(v).slice(0, 2).map(text).join(' / ') +
              '</small>',
            'D01',
            { store: v.id },
            'm-outline m-full',
          ),
        )
        .join('') || note(tr('还没有拍摄记录', 'No scans yet'))
    return captureScreen(q, history)
  }
  m.edit = (i, j, key, value) => {
    const entry = p().draft.shots[i].rows[j]
    if (key !== 'verified') delete entry.currencyOnly
    if (key === 'en' && entry.name === entry.en) entry.name = ''
    entry[key] = value
    if (key === 'price') {
      entry.priceEdited = true
      m.refreshScanRates()
    }
    if (entry.uncertain && key!=='verified') {
      entry.verified=false
      const check=document.getElementById('scan-'+j+'-verified')
      if (check) check.checked=false
    }
    const summary = document.querySelector('#scan-' + j + '-name')?.closest('details')?.querySelector('summary')
    if (summary) summary.textContent = tr('编辑详情 · ','Details · ') + ([entry.name === entry.en ? '' : entry.name,entry.category,entry.spec]
      .filter(Boolean).join(' · ') || tr('译名、分类与规格','Translation, category and size'))
    save()
    motion.sync(document.querySelector('#m-review-issues'),reviewIssues(p().draft),{track:false})
    const marker=document.getElementById('review-item-'+j)
    if (marker) {
      marker.classList.toggle('reviewed',!!entry.verified)
      marker.querySelector('.m-row b').textContent=(j+1)+' · '+(entry.name || entry.en)
    }
    const nav=document.querySelector('.review-jump')
    if (nav) motion.sync(nav,reviewControls(p().draft.shots[i],i),{track:false})
    if(key==='verified'&&value)scanLens.guideIssue(j)
  }
  m.scanCurrency = currency => {
    const draft=p().draft
    if (draft.currency===currency || !enjoyRates.codes.includes(currency)) return
    scanMoney.resolve(draft, null, currency)
    for (const shot of draft.shots) {
      for (const row of shot.rows) if (row.uncertain) row.verified=false
    }
    render()
  }
  m.scanOp = async (i, j, op) => {
    const shot = p().draft.shots[i]
    if(op==='heading' && shot.headings?.[j]){
      const [row]=shot.headings.splice(j,1)
      const next=shot.rows.findIndex(x=>x.sourceLine>row.sourceLine)
      shot.rows.splice(next<0?shot.rows.length:next,0,row)
      render()
      toast(tr('已恢复为待核对菜品','Restored for review'),()=>{
        const n=shot.rows.indexOf(row)
        if(n<0)return
        shot.rows.splice(n,1)
        shot.headings.splice(j,0,row)
        render()
      })
      return
    }
    if (op === 'remove' && shot.rows[j]) {
      const [removed] = shot.rows.splice(j, 1)
      toast(tr('已移除', 'Removed') + ' · ' + name(removed), () => {
        shot.rows.splice(j, 0, removed)
        render()
      })
    }
    if (op === 'add')
      shot.rows.push({ name: '', en: '', category: tr('其他', 'Other'), price: null, img: '', spec: '' })
    if (op === 'retry') {
      if (!shot.photo) return toast(tr('请重新拍摄这一页', 'Retake this page'))
      const page = p()
      if (page.retrying) return
      page.retrying = true
      toast(tr('正在重新识别…', 'Reading the page again…'))
      try {
        const lines = await readPhoto(shot.photo)
        if (p() !== page) return
        scanMoney.read(shot, lines)
        shot.original = structuredClone(shot.rows)
        shot.failed = !shot.rows.length
        scanMoney.resolve(page.draft, shot)
      } catch { shot.failed = true }
      finally { page.retrying = false }
      if (p() !== page) return
      toast(shot.failed ? tr('没有读到菜品，请重新拍摄。','No dishes found. Retake the photo.') : tr('已重新识别','Page updated'))
    }
    render()
  }
  const scanField = (i, j, key, label, value, type = 'text') =>
    '<label>' +
    label +
    '<input id="scan-' +
    j +
    '-' +
    key +
    '" type="' +
    type +
    '" ' +
    (type === 'number' ? moneyInput(key==='price'?p().draft.currency:null)+' min="0" enterkeyhint="next"' : 'enterkeyhint="next"') +
    (key==='price'?' placeholder="'+tr('待询价','Unknown')+'"':'') +
    ' value="' +
    E(value) +
    '" oninput="mn.edit(' +
    i +
    ',' +
    j +
    ",'" +
    key +
    '\',this.value)"></label>'
  // Reuse the capture draft so the review never stores a second copy of the photos.
  m.saveReview = () => {
    const q = p()
    if (!q.fromCapture || !q.draft?.captureId) return
    const saved = s.captureDrafts?.find(x=>x.id===q.draft.captureId)
    if (saved) Object.assign(saved,copyScan(q.draft))
    const parent = historyV2.at(-2)
    if (parent?.id==='X03' && parent.p.captureId===q.draft.captureId)
      Object.assign(parent.p,copyScan(q.draft))
  }
  m.discardReview = () => {
    const q = p()
    if (q.formKey && JSON.stringify(q.draft) !== q.initial &&
        !confirm(tr('放弃未保存的核对内容？原菜单会保留。', 'Discard your corrections? The original menu will stay.'))) return
    journal.forgetDraft(q)
    back()
  }
  const needsSeparateMenu = a => a.saved && store(a.saved)?.currency !== a.currency &&
    (s.tables.some(x=>x.store === a.saved) || s.meals.some(x=>x.store === a.saved))
  function reviewRateText(a, fx) {
    if (!a.currency && a.shots.some(shot => usable(shot) && shot.rows.some(d => d.unit === 'yen')))
      return tr('¥ 可能是人民币或日元，请核对菜单的币种。', '¥ may mean CNY or JPY. Check the menu currency.')
    if (!a.currency) return tr('请核对菜单的币种', 'Check the menu currency')
    return [scanRate(a, fx), fx && enjoyRates.label(fx)].filter(Boolean).join(' · ')
  }
  function reviewPrice(price, fx) {
    if (!fx || price == null || price === '' || !Number.isFinite(+price) || +price < 0) return ''
    const to = s.currency || 'SGD'
    return '≈ ' + (to === 'SGD' ? 'SGD ' : '') + money(+price * fx.rate, to)
  }
  // Update prices without redrawing inputs while the user is typing.
  m.refreshScanRates = () => {
    const a = p().draft
    if (current().id !== 'X04' || !a) return
    const fx = enjoyRates.get(a.currency, s.currency || 'SGD')
    const quote = document.querySelector('#scan-rate')
    if (quote) figures.write(quote,reviewRateText(a, fx),'odometer')
    for (const output of document.querySelectorAll('.scan-price-fx')) {
      figures.write(output,reviewPrice(document.getElementById(output.htmlFor[0]).value, fx),'odometer')
    }
  }
  function reviewControls(shot,page) {
    const remaining=shot.rows.flatMap((d,n)=>needsReview(d) || energyIssue(d) ? [n] : [])
    const label=tr('跳到菜品','Jump to dish')
    return '<label class="scan-skip">'+icon('rows')+'<span>'+label+'</span>'+icon('next')+
      '<select aria-label="'+label+'" onchange="mn.inspect('+page+',Number(this.value),&quot;en&quot;)">'+
      '<option disabled selected>'+label+'</option>'+
      shot.rows.map((d,k)=>'<option value="'+k+'">'+(remaining.includes(k)?'• ':'')+(k+1)+' · '+E(d.en || d.name)+'</option>').join('')+
      '</select></label>'+
      (remaining.length ? B(remaining.length+tr(' 项待核对',' to review'),'mn.nextCheck()','m-link remaining','data-figure-mode="slide"') : '')+
      (shot.photo ? B(icon('photo')+tr('原图','Photo'),'mn.openOriginal()','m-link quick-original','data-motion-key="review-photo"') : '')
  }
  m.openOriginal=()=>document.querySelector('.m-view > .scan-picture')?.click()
  m.nextCheck=()=>{
    const q=p(),page=q.page || 0,shot=q.draft.shots[page]
    const pending=shot.rows.flatMap((d,n)=>needsReview(d) || energyIssue(d) ? [n] : [])
    if (!pending.length) return
    const top=document.querySelector('.review-jump')?.getBoundingClientRect().bottom || 0
    const row=pending.find(n=>document.getElementById('review-item-'+n)?.getBoundingClientRect().top>top+12) ?? pending[0]
    m.inspect(page,row,energyIssue(shot.rows[row]) || 'en')
  }
  pages.X04 = (q) => {
    if (q.draft?.saved && !q.fromCapture) journal.beginDraft(q, 'scan-review:' + q.draft.saved)
    const a = q.draft
    if (!a) return missing()
    const i = Math.min(q.page || 0, a.shots.length - 1),
      shot = a.shots[i]
    if (!shot) return missing()
    const fx = enjoyRates.get(a.currency, s.currency || 'SGD')
    return wrap(
      tr('核对菜单', 'Review menu'),
      (q.resumed ? note(tr('已恢复上次核对的内容，确认后才会更新菜单。', 'Draft restored. Confirm to update the menu.')) : '') +
      '<section class="scan-rate-card" data-home-currency="'+(a.currency===(s.currency||'SGD'))+'"><label class="review-currency"><span>' +
        tr('菜单币种', 'Menu currency') +
        (a.currency ? '<small>' + E(currencySource(a)) + '</small>' : '') + '</span>' +
        '<select aria-describedby="scan-rate" onchange="mn.scanCurrency(this.value)">' +
        (!a.currency ? '<option value="" disabled selected>' + tr('请选择','Choose') + '</option>' : '') +
        opts(enjoyRates.codes.map(c => [c, c]), a.currency) +
        '</select></label><small id="scan-rate" role="status">' + E(reviewRateText(a, fx)) + '</small>' +
        (a.currencyMixed ? note(tr('发现不同币种，请按所选币种核对单价。','Check each price against the selected currency.')) : '') +
        (needsSeparateMenu(a) ? note(tr('原桌和用餐记录保留原币种，修改后另存一份。','Existing tables and visits keep their currency. Save this menu as a copy.')) : '') +
        '</section><section id="m-review-issues">' + reviewIssues(a) + '</section>' +
        (a.shots.length > 1 ? tabs(
          'page',
          a.shots.map((_, j) => [j, tr('第 ', 'Page ') + (j + 1) + tr(' 页', '')]),
          i,
        ) : '') +
        (shot.photo
          ? m.photo(shot.photo,tr('菜单原图', 'Original menu'),'scan-picture','capture-preview')
          : '') +
        (!shot.info && !shot.failed && shot.rows.length>1 ?
          '<div class="review-jump">'+reviewControls(shot,i)+'</div>' : '') +
        (shot.headings?.length ? '<details class="scan-headings"><summary>'+
          tr('页眉文字 · ','Page headings · ')+shot.headings.length+'</summary>'+
          shot.headings.map((row,n)=>B('<span>'+E(row.originalText||row.en)+'</span><small>'+
            tr('恢复为菜品','Restore as dish')+'</small>','mn.scanOp('+i+','+n+',"heading")','m-link')).join('')+'</details>':'')+
        (shot.info
          ? note(tr('说明页，不参与点菜。', 'Information page, excluded.'))
          : shot.failed
            ? '<p class="m-warning">' +
              tr(
                '本页识别失败，其他页仍保留。可重试或暂时跳过本页。',
                'This page failed. Other pages are intact. Retry or skip this page.',
              ) +
              '</p>' +
              link(tr('重试本页', 'Retry page'), 'scanOp(' + i + ',0,"retry")')
            : shot.rows
                .map(
                  (d, j) =>
                    '<div id="review-item-'+j+'" class="m-block review-item'+(d.verified?' reviewed':'')+'">' +
                    row(
                      '<b>' + (j + 1) + ' · ' + E(d.name || d.en) + '</b>',
                      link(tr('移除', 'Remove'), 'scanOp(' + i + ',' + j + ',"remove")'),
                    ) +
                    (d.uncertain ? '<div class="read-check">'+
                      (d.originalText ? '<small>'+(shot.manual?tr('输入内容 · ','Entered · '):tr('识别原文 · ','Read as · '))+E(d.originalText)+'</small>' : '')+
                      (d.currencyCheck && a.currency ? tr('币种不符，请核对单价。','Currency mismatch. Check the price.') :
                       d.multiple ? tr('有多个价格，请核对规格。','Multiple prices. Check the size.') :
                       d.confidence!=null && d.confidence<0.8 ? tr('识别把握较低，请对照原图。','Low confidence. Check the photo.') :
                       d.currencyOnly ? '' : shot.manual ? tr('请核对菜名，未知价格可留空。','Check the name. Leave the price blank if unknown.') : tr('请对照原图。','Check the photo.')) + '</div>' : '') +
                    scanField(i, j, 'en', tr('原名', 'Original name'), d.en) +
                    '<div class="scan-price-field">' + scanField(
                      i,
                      j,
                      'price',
                      tr('单价','Price') + (a.currency?' · '+E(a.currency):'')+
                        '<span class="visually-hidden">'+tr('（未知可留空）',' (blank if unknown)')+'</span>',
                      d.price,
                      'number',
                    ) +
                    '<output class="scan-price-fx" for="scan-' + j + '-price" id="scan-' + j + '-fx">' +
                      E(reviewPrice(d.price, fx)) + '</output></div>' +
                    (d.uncertain ? '<label class="verified-row"><input type="checkbox" id="scan-'+j+'-verified" '+
                      (d.verified?'checked ':'')+'onchange="mn.edit('+i+','+j+',&quot;verified&quot;,this.checked)">'+
                      tr('已核对这道菜','I checked this dish')+'</label>' : '')+
                    '<details class="review-extra"' + (!d.category.trim() ? ' open' : '') + '><summary>' +
                    tr('编辑详情 · ','Details · ') + E([d.name === d.en ? '' : d.name, d.category, d.spec].filter(Boolean).join(' · ') ||
                      tr('译名、分类与规格','Translation, category and size')) + '</summary>' +
                    scanField(i, j, 'name', tr('中文名（可选）', 'Chinese name (optional)'), d.name === d.en ? '' : d.name) +
                    scanField(i, j, 'category', tr('分类', 'Category'), d.category) +
                    scanField(i, j, 'spec', tr('规格', 'Serving size'), d.spec) +
                    '<fieldset class="menu-energy"><legend>'+tr('菜单标注的每份热量（选填）','Calories per serving on the menu (optional)')+'</legend>'+
                    note(tr('请先填写规格。只有一个数值时，留空上限。','Add a serving size first. For one value, leave the upper limit blank.'))+
                    '<div>'+scanField(i,j,'kcalMin',tr('热量或下限 (kcal)','Energy or min (kcal)'),d.kcalMin,'number')+
                    scanField(i,j,'kcalMax',tr('上限 (kcal)','Max (kcal)'),d.kcalMax,'number')+'</div></fieldset></details>' +
                    '</div>',
                )
                .join('') +
              row(
                link(tr('补一项', 'Add a dish'), 'scanOp(' + i + ',0,"add")'),
                '',
              )) +
        '<div class="m-dock">' +
        B(tr('取消', 'Cancel'), 'mn.discardReview()', 'm-link') +
        B(needsSeparateMenu(a) ? tr('另存为新菜单','Save as new menu') : tr('使用已核对菜单', 'Use reviewed menu'), 'mn.useScan()', 'm-main') +
        '</div>',
    )
  }
  function scanIdentity(d) {
    const key = Object.keys(food).find(k => {
      const [cn,en] = food[k]
      const original = d.en.trim().toLowerCase()
      return (original === en.toLowerCase() || original === cn) &&
        (!d.name.trim() || d.name === d.en || d.name.trim() === cn)
    })
    const match = key && fixture('scan',key)
    // An untouched recognition row holds the original text twice. Editing
    // the original or clearing the optional translation leaves it blank.
    const suggestedName = d.name===d.en ? dishArt.displayName(d) : ''
    const displayName = d.name && d.name !== d.en ? d.name.trim() :
      match?.name || suggestedName || d.name.trim() || d.en.trim()
    return {match,displayName}
  }
  m.scanLabel=(row,language='zh-Hans')=>{
    const reading=scanIdentity(row)
    if(language==='en')return reading.match?.en || dishArt.englishName(row) || row.en
    return reading.displayName
  }
  m.useScan = (automatic = false, background = null) => {
    const a = background || (automatic ? p() : p().draft)
    if (!enjoyRates.codes.includes(a.currency)) {
      document.querySelector('.review-currency select')?.focus()
      return toast(tr('请选择菜单的币种','Choose the menu currency'))
    }
    // A currency correction must never change the meaning of a saved amount.
    const separate = needsSeparateMenu(a)
    if (separate && automatic) return
    const previous = !separate && store(a.saved)
    if (!automatic) {
      const badPrice=row=>!validPrice(row.price,a.currency)
      const badPage=a.shots.findIndex(shot=>usable(shot) && shot.rows.some(badPrice))
      if (badPage>=0) {
        m.inspect(badPage,a.shots[badPage].rows.findIndex(badPrice),'price')
        return toast(priceHint(a.currency))
      }
      const invalid=a.shots.findIndex(shot=>usable(shot) && shot.rows.some(energyIssue))
      if (invalid>=0) {
        const rows=a.shots[invalid].rows
        const which=rows.findIndex(energyIssue)
        m.inspect(invalid,which,energyIssue(rows[which]))
        return toast(tr('请填写规格，并核对每份热量的上下限。','Check serving size and calorie limits.'))
      }
      const page = a.shots.findIndex(shot=>usable(shot) && shot.rows.some(needsReview))
      if (page>=0) {
        m.inspect(page, a.shots[page].rows.findIndex(needsReview), 'verified')
        return toast(tr('请核对标出的菜，或移除不需要的行。','Check flagged dishes or remove those lines.'))
      }
    }
    const kept = a.shots.filter(usable)
    const rows = a.shots.flatMap((shot, sourcePage) =>
      !usable(shot)
        ? []
        // A late page may arrive after the diner has already started selecting.
        // Keep the original for review without exposing any unconfirmed rows.
        : shot.rows.filter(d=>!needsReview(d)&&validPrice(d.price,a.currency)).map((d) => {
            d.localId ??= uid()
            return { ...d, sourcePage }
          }),
    )
    if (!rows.length) return toast(tr('请至少保留一道菜', 'Keep at least one dish'))
    const seen = new Set()
    let duplicate = false
    for (const d of rows) {
      if (
        !(d.name.trim() || d.en.trim()) ||
        !d.category.trim() ||
        (d.price !== '' && d.price != null && (!Number.isFinite(+d.price) || +d.price < 0))
      )
        return toast(tr('请核对各页菜名、分类与单价', 'Check names, categories and prices on each page'))
      const k = (d.en || d.name).trim().toLowerCase() + '|' + d.spec
      if (seen.has(k)) duplicate = true
      seen.add(k)
    }
    if (
      !automatic &&
      duplicate &&
      !confirm(
        tr('发现同名同规格菜品，仍分别保留？', 'Keep duplicate names and sizes as separate dishes?'),
      )
    )
      return
    const source = store(a.target),
      id = (!separate && a.saved) || 'scan-' + uid(),
      publicId = source?.private ? source.publicId : source?.id
    const place = a.target === 'private' ? a.place.trim() : ''
    const v = {
      id,
      private: true,
      publicId,
      privateParent: source?.private ? source.privateParent || source.id : undefined,
      coverage: 'private',
      scannedAt: new Date().toLocaleString(s.lang === 'zh' ? 'zh-CN' : 'en-GB', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      currency: a.currency,
      name: source ? source.name + ' · 现场' : place || '未绑定门店',
      en: source ? source.en + ' · Scan' : place || 'No venue',
      address: source?.address || a.address || '',
      img: '',
      lat: source?.lat,
      lng: source?.lng,
      skippedPages: a.shots.length - kept.length,
      original: a.shots.map((shot) =>
        shot.info ? [] : (shot.original || shot.rows).map(d => ({ ...d, currency: a.currency })),
      ),
    }
    v.scan = copyScan({ ...a, saved:id, originalTable:separate ? undefined : a.originalTable })
    const updated = []
    for (const d of rows) {
      const price = d.price === '' || d.price == null ? null : +d.price
      const spec = d.spec || ''
      const {match,displayName}=scanIdentity(d)
      const originalDish = a.shots[d.sourcePage].lines ? match : null
      const matches = publicId
        ? menu(store(publicId)).filter(
            (x) => x.name === displayName && x.en === d.en.trim() && !x.kind && !spec,
          )
        : []
      const bundled = matches.length===1 && matches[0].img
        ? {src:matches[0].img,kind:matches[0].imageKind} : dishArt.lookup(d)
      const previousDish = d.cloud && dish(id + '-' + d.localId)
      const retained = previousDish?.imageKind==='ai' && previousDish.en===d.en.trim() &&
        previousDish.name===displayName && previousDish.category===d.category ? previousDish : null
      updated.push({
        sourcePage: d.sourcePage,
        cloud: !!d.cloud,
        sourceLine: d.sourceLine,
        confidence: d.confidence,
        verified: !!d.verified,
        publicDish: matches.length === 1 ? matches[0].id : undefined,
        ...originalDish,
        ...energyFromMenu(d),
        id: id + '-' + d.localId,
        store: id,
        category: d.category,
        // An exact name match can guide variety, never the ingredients, weight or price.
        menuRole: match?.category,
        categoryEn: originalDish?.category === d.category ? originalDish.categoryEn : d.category,
        name: displayName,
        en: d.en.trim() || d.name.trim(),
        img: retained?.img || bundled?.src || match?.img || '',
        imageKind: retained?.imageKind || bundled?.kind || match?.imageKind,
        price,
        spec,
        kind: spec ? 'custom' : '',
        signature: false,
        period: '',
      })
    }
    // A reviewed scan keeps its identity. Existing table lines and visits retain their original values.
    if (previous) Object.assign(previous, v)
    else s.extraStores.push(v)
    s.extraDishes = s.extraDishes.filter((d) => d.store !== id).concat(updated)
    if (background) {
      if (['D01','D02'].includes(current().id) && p().store === id) render()
      else save()
      return
    }
    const inviteAfterScan = p().inviteAfterScan
    const changed = s.tables.some(
      (a) =>
        a.status !== 'ended' &&
        a.items.some(
          (i) =>
            i.dish?.startsWith(id + '-') &&
            (!dish(i.dish) || dish(i.dish).price !== i.price || dish(i.dish).name !== i.name),
        ),
    )
    if (!automatic) {
      journal.forgetDraft(p())
      if (p().fromCapture && historyV2.at(-2)?.id==='X03') historyV2.pop()
    }
    if (a.captureId) s.captureDrafts = (s.captureDrafts || []).filter((d) => d.id !== a.captureId)
    if (historyV2.at(-2)?.id === 'D01' && historyV2.at(-2).p.store === id) {
      historyV2.pop()
      if (p().targetTable && !scanTargets(v).some(x=>x.id===p().targetTable)) delete p().targetTable
      Object.assign(p(), { category: '', unpriced: false })
    } else {
      const params = { store: id }
      if (!previous && !separate && publicId && a.originalTable) {
        const candidates = scanTargets(v)
        const original = a.originalTable
        if (candidates.some(x => x.id === original)) params.targetTable = original
        else params.chooseTable = true
      }
      historyV2.splice(-1, 1, { id: 'D01', p: params })
    }
    // Return to the invitation entry. Only an explicit tap can start sharing.
    if (inviteAfterScan) return startAtVenue(v,'C01')
    render(0)
    if (changed)
      toast(
        tr(
          '已选菜保留原价和份数，请在这一桌中核对',
          'Existing picks kept their prices and quantities. Review your table.',
        ),
      )
  }
})()
