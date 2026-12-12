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
    const illustration = ['rice', 'tea', 'greens', 'soup'].includes(key)
    return {
      id: store + '-' + key,
      store,
      name,
      en,
      img: illustration ? 'images/' + key + '.jpg' : image(img),
      imageKind: illustration ? 'ai' : 'reference',
      price: price ?? base,
      category,
      categoryEn,
      ingredients,
      ingredientsEn,
      kcal,
      protein,
      carbs,
      fat,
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
  window.menuItem = (d) => ({
    dish: d.id,
    name: d.name,
    en: d.en,
    price: d.price,
    qty: 1,
    spec: '',
    img: menuPhoto(d)?.src || '',
    source: menuPhoto(d)?.label || '',
    locked: true,
    kcal: d.kcal,
    protein: d.protein,
    carbs: d.carbs,
    fat: d.fat,
  })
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
  function publicPhotos(d) {
    if (!d) return []
    const kinds = ['merchant', 'authorized', 'reference', 'ai']
    const labels = [
      tr('商家图片', 'Merchant'),
      tr('授权实拍', 'Guest photo'),
      '',
      tr('AI 生成', 'AI-generated'),
    ]
    const candidates = [
      ...(d.photos || []),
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
  // Use category illustrations where there is no dish photo.
  const categoryArt = {
    market:'M6 16Q17 2 30 16Q17 30 6 16ZM28 16l7-6v12l-7-6ZM17 10q5 6 0 12M12 15h.1',
    set:'M5 8h30v19H5zM20 8v19M20 17h15M9 16h7q0 5-3.5 5T9 16ZM10 13h5M24 13h7M24 22h7',
    buffet:'M4 23h32M7 20a13 11 0 0 1 26 0ZM18 6h4M20 6v3M10 27h20',
  }
  const art = (d) => {
    const image = menuPhoto(d)
    return (
      '<span class="m-pic">' +
      (image
        ? '<img alt="' + text(d) + '" src="' + E(image.src) + '">'
        : '<span class="m-nophoto">' + (categoryArt[d.kind]
          ? '<svg aria-hidden="true" viewBox="0 0 40 34"><path d="'+categoryArt[d.kind]+'"/></svg>' + E(cat(d))
          : tr('暂无图','No photo')) + '</span>') +
      '</span>'
    )
  }
  function gallery(d, visits) {
    const images = [
      ...publicPhotos(d),
      ...visits
        .filter(({ item }) => item.photo)
        .map(({ item, meal }) => ({
          src: item.photo,
          label: tr('我的照片 · 仅自己', 'My photo · Private') + ' · ' + meal.date,
        })),
    ]
    if (!images.length) return ''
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
    return (
      '<div class="m-strip m-gallery">' +
      images
        .map(
          (x, i) =>
            '<figure class="m-hero"><img alt="' +
            text(d) +
            (x.label ? ' · ' + E(x.label) : '') +
            '" src="' +
            E(x.src) +
            '">' +
            (x.label ? '<em>' + E(x.label) + '</em>' : '') +
            (images.length > 1 ? '<span>' + (i + 1) + ' / ' + images.length + '</span>' : '') +
            '</figure>',
        )
        .join('') +
      '</div>' +
      (attrs.length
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
        : '')
    )
  }
  const menu = (v) => dishes().filter((d) => d.store === v.id)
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
    if (last?.again === 'yes')
      return {label:tr('想再点','Order again'), reason:tr('你标记过「想再点」','You’d order this again')}
    if (last?.like === 'yes')
      return {label:tr('上次喜欢','Liked'), reason:tr('你之前喜欢这道菜','You liked this dish')}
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
      tr('加入自建清单', 'Add to custom list'),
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
  const share = (kind, id) => ib('share', tr('分享', 'Share'), jump('P01', { kind, id }), 'icon-action')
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
  const m = (window.mn = { set })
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
    if (p().chooseTable) return m.switchTable(d.store)
    if ((p().targetTable || menuTableId(d.store)) && !active(store(d.store)))
      return m.switchTable(d.store)
    if (!p().targetTable) return addItem(d.store, item, done)
    const a = targetFor(store(d.store))
    if (!a)
      return toast(
        tr('原桌已不可用，请回菜单重新选择。', 'That table is unavailable. Choose again from the menu.'),
      )
    const same = a.items.find(
      (i) =>
        i.dish === item.dish && i.spec === item.spec && i.price === item.price && (i.note || '') === (item.note || ''),
    )
    if (same && !a.shared && a.status !== 'dining') {
      if (window.beforeAdd(a, item) === false) return
      same.qty += Number(item.qty) || 1
      s.active = a.id
      done?.()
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
    save()
    done?.()
    render()
    toast(tr('已加入原桌', 'Added to the existing table'))
  }
  m.openTable = (id, screen) => {
    if (p().chooseTable) return m.switchTable(id)
    const open = target => {
      if (screen === 'T02' && !s.offline) return openMealAssistant(id, target)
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
    if (d.kind) go('D04', { store: d.store, dish: id, targetTable: p().targetTable, chooseTable: p().chooseTable })
    else addSelection(d, menuItem(d))
  }
  const add = (d) =>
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
        text(d) +
        '"',
    )
  const dishLink = (d, html, css = 'm-title') =>
    G(html, 'D03', { store: d.store, dish: d.id, targetTable: p().targetTable, chooseTable: p().chooseTable }, css)
  function menuPrice(d, dated = false) {
    const v = store(d.store),
      a = targetFor(v) || active(v),
      to = s.currency || 'SGD'
    if (d.price == null || to === v.currency) return price(d)
    const manual = a?.rateCurrency === to && a.rateManual
    const fx = manual ? { rate: a.rate, date: a.rateDate } : window.reviewRate?.(v.currency, to)
    if (!fx?.rate) return price(d)
    return (
      price(d) +
      '<small class="m-fx">≈ ' +
      money(d.price * fx.rate, to) + priceUnit(d) +
      (dated
        ? ' · ' +
          (manual ? tr('手填汇率', 'Manual rate') : tr('参考汇率', 'Reference rate')) +
          ' ' +
          E(fx.date)
        : '') +
      '</small>'
    )
  }
  const warningFor = (d) =>
    dishConflict(active(store(d.store)), d)
      ? '<p class="m-warning">' +
        tr('可能涉及忌口，请核对', 'Possible dietary conflict. Check with staff.') +
        '</p>'
      : ''
  function dietaryNotice(v, picks = []) {
    const a = menuPreferences(active(v))
    if (!hasLimits(a)) return ''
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
    const html = menuPrice(d)
    if (!spoken || html.includes('<small')) return '<strong>' + html + '</strong>'
    return '<strong role="text" aria-label="' + E(spoken + unit) + '">' + html + '</strong>'
  }
  function dishTags(d, a) {
    if (d.soldOut || hasLimits(a) || dishConflict(a, d)) return ''
    const signal = dishSignal(d)
    const signature = d.signature && !signal?.skip && journal.affinity(d) >= 0
    if (!signal && !signature) return ''
    const cls = signal?.reason ? 'taste-tag' : signal?.skip ? 'skip-tag' : 'visit-tag'
    return '<span class="dish-tags">' +
      (signal ? '<span class="'+cls+'" aria-label="'+E(signal.reason || signal.label)+'">'+E(signal.label)+'</span>' : '') +
      (signature ? '<span class="signature-tag">' + tr('本店招牌', 'Signature') + '</span>' : '') +
      '</span>'
  }
  function dishRow(d, a) {
    const tags = dishTags(d, a)
    const subtitle = raw(d) === text(d) ? '' : '<small>' + raw(d) + '</small>'
    return '<article class="m-dish" data-motion-key="dish-' + E(d.id) + '" data-search="' +
      E([d.name, d.en, d.category, d.categoryEn, d.ingredients, d.ingredientsEn].join(' ').toLowerCase()) +
      '">' +
      dishLink(d, art(d), 'm-dish-photo') +
      '<div class="m-dish-copy">' +
      dishLink(d, '<b>' + text(d) + '</b>' + subtitle + tags) +
      warningFor(d) + '</div>' +
      row(priceLine(d), scanQuantity(d)) +
      '</article>'
  }
  const coverage = (v) =>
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
    if (window.beforeAdd(a, matches[0]) === false) return
    const remaining = --matches[0].qty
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
    save()
    if (!m.refreshSelection(id)) render()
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
  function scanSummary(v, items) {
    const a = v.scan,
      ok = a.shots.filter(usable).length
    const limited = hasLimits(active(v))
    const flagged = (d) => dishConflict(active(v), d)
    const known = items.filter((d) => d.price != null),
      missing = items.length - known.length
    const seen = new Set(),
      duplicates = items.filter((d) => {
        const key = [d.en, d.spec].join('|').toLowerCase()
        if (seen.has(key)) return true
        seen.add(key)
        return false
      })
    const candidates = limited ? [] : items.filter(d => d.img && d.price != null && journal.affinity(d) >= 0)
    const previous = candidates.find((d) => journal.affinity(d) > 0)
    const taste = candidates.find((d) =>
      String(s.profile.taste || '')
        .toLowerCase()
        .split(/[、，, ]/)
        .some(
          (k) =>
            k.length > 1 &&
            [d.name, d.en, d.ingredients, d.ingredientsEn].join(' ').toLowerCase().includes(k),
        ),
    )
    const highlight = previous || taste
    const reason = previous
      ? tr('你之前喜欢过', 'A past favourite')
      : taste
        ? tr('符合你的口味', 'Matches your taste')
        : ''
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
    const summaryTitle = named ? text(v) : items.length + tr(' 道菜', ' dishes')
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
    return (
      '<section class="scan-summary"><h1>' +
      label +
      '</h1><small>' +
      (pending ? '<span class="scan-pending" role="status">' +
        tr('还有 ' + pending.size + ' 页正在识别，可以先选菜', 'Reading ' + pending.size + ' more · Choose now') +
        '</span>' : [...details, range].join(' · ')) +
      '</small>' +
      (highlight
        ? dishLink(
            highlight,
            '<span class="scan-pick-copy">' +
              (reason ? '<small>' + reason + '</small>' : '') +
              '<strong>' +
              text(highlight) +
              ' · ' +
              E(money(highlight.price, v.currency)) +
              '</strong><small>' +
              desc(highlight) +
              '</small></span>' +
              art(highlight),
            'scan-pick',
          )
        : '') +
      '<div class="scan-actions">' +
      G(tr('看原文', 'Original'), 'D02', { store: v.id }) +
      resume(tr('核对菜单', 'Review menu'), 'edit') +
      resume(tr('继续拍', 'Add pages'), 'add', a.shots.length - 1) +
      '</div></section>' +
      issuePages +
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
    const sections = categories
      .map((c) => {
        const entries = rows.filter((d) => cat(d) === c)
        if (!entries.length) return ''
        return (
          '<section class="m-sheet-section">' +
          (v.scan && categories.length === 1 ? '' : '<h3>' + E(c) + '</h3>') +
          entries
            .map((d) => {
              const warning = dishConflict(active(v), d)
              const subtitle = raw(d) !== text(d) ? raw(d) : ''
              const description = desc(d)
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
                dishTags(d, targetFor(v) || active(v)) +
                (d.spec ? note(E(d.spec)) : '') +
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
          )
        : '') +
      (sections || note(tr('此分类没有符合条件的菜品。', 'No matching dishes in this category.'))) +
      dock
    )
  }
  function reviewIssues(a) {
    const actions = [],
      seen = new Set()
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
        if (seen.has(k)) issue(title + tr('可能重复', 'Possible duplicate'), j, 'en')
        seen.add(k)
        if (!d.name.trim() && !d.en.trim())
          issue(title + tr('核对菜名', 'Check name'), j, !d.en.trim() ? 'en' : 'name')
        if (!d.category.trim()) issue(title + tr('补充分类', 'Add category'), j, 'category')
        if (d.price == null || d.price === '' || !Number.isFinite(+d.price) || +d.price < 0)
          issue(title + tr('核对价格', 'Check price'), j, 'price')
      })
    })
    return (
      '<b>' +
      tr(a.shots.length + ' 页 · ' + count + ' 道菜', a.shots.length + ' pages · ' + count + ' dishes') +
      '</b>' +
      (actions.length ? note(tr('未知价格可留空', 'Leave unknown prices blank')) + actions.join('') : '')
    )
  }
  m.inspect = (i, j, key) => {
    p().page = i
    render(0)
    const el =
      j == null
        ? document.querySelector('.m-paper-wrap')
        : document.getElementById('scan-' + j + '-' + key)
    const extra = el?.closest('details.review-extra')
    if (extra) extra.open = true
    el?.scrollIntoView({ block: 'center' })
    if (j != null) el?.focus({ preventScroll: true })
  }
  m.switchTable = (id) => {
    const select = (a, linked = false) => {
      for (let i = historyV2.length - 1; i >= 0; i--) {
        const page = historyV2[i]
        if (!['D01', 'D02', 'D03', 'D04'].includes(page.id) || page.p.store !== id) break
        delete page.p.chooseTable
        page.p.targetTable = linked ? a.id : ''
        page.p.forTable = linked ? '' : a.id
      }
      s.active = a.id
      render()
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
  function tableReceipt(v,a,compact=false) {
    const items = a?.items || []
    const qty = items.reduce((n,i)=>n+i.qty,0)
    const open = 'mn.openTable('+JSON.stringify(v.id)+',"T01")'
    if (!qty) return B('<b>'+(a ? tr('查看这一桌','View table') + icon('next') : tr('还没选菜','No dishes yet'))+'</b>',open,'table-receipt',a?'':'disabled')
    const summary = diningSummary(a)
    const parts = []
    if (summary.missing) parts.push(summary.missing + tr(' 道待询价',' unpriced'))
    if (a.budget>0) {
      const delta = Math.round((a.budget-summary.total)*100)/100
      if (delta<0) parts.push('<span class="over-budget">'+tr('超预算 ','Over by ')+money(-delta,v.currency,true)+'</span>')
      else if(!summary.uncertain) parts.push(tr('预算余 ','Left ')+money(delta,v.currency,true))
    }
    const count = items.length + tr(' 道',items.length===1?' dish':' dishes') +
      (qty===items.length?'':' · '+qty+tr(' 份',' servings'))
    return B('<b>'+tr('查看这一桌','View table')+icon('next')+'</b>'+
      (!compact?'<span class="receipt-count">'+count+'</span>':'')+
      '<small>'+(summary.state==='unknown'?'':summary.label+' ')+'<strong>'+summary.value+'</strong>'+
      (parts.length?' · '+parts.join(' · '):'')+'</small>',open,'table-receipt')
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
    const dock =
      '<div class="m-dock">' +
      tableReceipt(v,tableNow) +
      (!targetFor(v) && activeTables().filter((a) => a.store === v.id).length > 1
        ? B(tr('换桌', 'Switch'), 'mn.switchTable(' + JSON.stringify(v.id) + ')', 'm-link')
        : '') +
      B(tr('AI 帮我点', 'Plan with AI'), "mn.openTable('" + v.id + "','T02')", 'm-main') +
      '</div>'

    return dock
  }
  // Frequent additions must not reparse hundreds of other dishes.
  m.refreshSelection = (id) => {
    const d = dish(id),
      v = d && store(d.store),
      dock = document.querySelector('.m-dock')
    if (current().id !== 'D01' || !v || p().store !== v.id || !dock) return false
    const a = targetFor(v) || active(v)
    if ((v.scan && document.querySelector('.scan-change')) || hasLimits(a) || activeTables().filter((x) => x.store === v.id).length > 1) return false
    for (const plus of document.querySelectorAll('[data-add="' + CSS.escape(id) + '"]')) {
      const group = plus.closest('.scan-qty')
      if (group) {
        const tmp = document.createElement('template')
        tmp.innerHTML = scanQuantity(d)
        const focused = group.contains(document.activeElement)
        motion.sync(group, tmp.content.firstChild.innerHTML, { track: false })
        if (focused && !group.contains(document.activeElement))
          group.querySelector('[data-add]')?.focus({ preventScroll: true })
      }

      motion.pulse(plus.querySelector('span') || plus)
    }
    const tmp = document.createElement('template')
    tmp.innerHTML = menuDock(v, a)
    motion.sync(dock, tmp.content.firstChild.innerHTML, { track: false })
    return true
  }
  function browse(v) {
    const all = menu(v),
      period = p().period || (all.some((d) => d.period) ? plannedPeriod(active(v)) : '') || 'all'
    const filtered = all.filter((d) => period === 'all' || !d.period || d.period === period)
    const cats = [...new Set(filtered.map(cat))]
    const tableNow = targetFor(v) || active(v)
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
      dietaryNotice(v, checkWithStaff) +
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
      (v.coverage === 'old'
        ? note(tr('上次收录较早，点菜前请向店员核价。', 'Older menu. Check current prices with staff.'))
        : '') +
      (v.private ? scanDifferences(v, all) : '') +
      (scanTargets(v).length
        ? targetNote(v) +
          B(tr('选择已有的一桌', 'Use an existing table'), 'mn.selectTarget()', 'm-outline m-full')
        : '') +
      '<div class="m-menu-links">' +
      (v.coverage === 'complete' ? '' : '<b>' + coverage(v) + '</b>') +
      (all.length
        ? G(tr('双语图文', 'Picture guide'), 'D01', {
            store: v.id,
            illustrated: true,
            period,
            targetTable: p().targetTable,
          })
        : '') +
      (v.coverage !== 'none' || v.original?.length
        ? G(tr('查看原始菜单', 'Original menu'), 'D02', { store: v.id })
        : '') +
      G(
        icon('camera') + ' ' + tr('拍菜单', 'Scan menu'),
        'X03',
        { store: v.publicId || v.id, originalTable: p().targetTable || menuTableId(v.id) || active(v)?.id },
        all.length ? 'm-link' : 'm-main m-full',
      ) +
      '</div>' +
      (!all.length
        ? ''
        : '<input type="search" ' + (p().searchOpen ? '' : 'hidden ') + 'aria-label="' +
          tr('店内搜菜', 'Search menu') +
          '" placeholder="' +
          tr('在这家店搜菜', 'Search this menu') +
          '" value="' +
          E(p().q) +
          '" oninput="mn.filter(this.value)"><p id="m-empty" hidden>' +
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
          '</div></div><div>' +
          cats
            .map(
              (c, i) =>
                '<section id="m-g' +
                i +
                '" class="m-group"><h3>' +
                E(c) +
                '</h3>' +
                filtered
                  .filter((d) => cat(d) === c)
                  .map(d => dishRow(d, tableNow))
                  .join('') +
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
      return render(params.beforeSearchY || 0)
    }
    params.beforeSearchY = scrollY
    params.searchOpen = true
    render()
    const field = document.querySelector('.m-view input[type="search"]')
    if (!field) return
    field.focus({ preventScroll: true })
    field.scrollIntoView({ block: 'start' })
  }
  m.filter = (q) => {
    p().q = q
    let visible = 0
    document.querySelectorAll('.m-group').forEach((group, i) => {
      let count = 0
      group.querySelectorAll('[data-search]').forEach((el) => {
        const match = el.dataset.search.includes(q.trim().toLowerCase())
        el.style.display = match ? '' : 'none'
        if (match) count++
      })
      group.hidden = !count
      document.querySelector('[data-group="' + i + '"]').style.display = count ? '' : 'none'
      visible += count
    })
    const empty = document.querySelector('#m-empty')
    if (empty) empty.hidden = visible > 0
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
    const top = (nav?.getBoundingClientRect().bottom || 60) + 12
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
      if (!e.target.closest?.('.m-side') && (event==='touchmove' || Math.abs(e.deltaY)>Math.abs(e.deltaX)))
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
    if (params.illustrated) return wrap(tr('双语图文菜单', 'Bilingual menu'), browse(v))
    const tab = params.tab === 'reviews' ? 'history' : params.tab || 'menu',
      peers = stores().filter((x) => x.brand && x.brand === v.brand && x.id !== v.id)
    const meals = findMeal(v)
    const history = meals.map(meal => {
      const dishes = meal.items.filter(item => !item.skip).map(name)
      const review = [feedback(meal, false), meal.note].filter(Boolean).join(' · ')
      return G('<small>' + E(meal.date) + '</small><strong>' +
        E(dishes.join(' · ') || tr('到店记录', 'Visit')) + '</strong>' +
        (review ? '<small>' + E(review) + '</small>' : '') + icon('next'),
        'S03', { meal: meal.id }, 'visit-link')
    }).join('') || note(tr('还没有在这里记过一顿饭。', 'No meals recorded here yet.'))
    const origin = historyV2.at(-2)
    const fromPlan = origin?.id === 'L03' && origin.p.draft?.store === v.id
    const upcoming = tab==='details' && nextSavedPlan(v.id)
    const details = tab !== 'details' ? '' :
      '<section class="place-details"><div class="place-info">' +
        (v.address ? '<div>' + icon('map') + '<span>' + E(v.address) + '</span></div>' : '') +
        (v.private ? note(tr('仅自己可见', 'Private') + ' · ' + E(v.scannedAt || '')) :
          '<div>' + icon('clock') + '<span>' + E(v.hours) + '</span></div>' +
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
        peers.map(x=>G(icon('map')+'<span>'+tr('切换分店 · ','Switch branch · ')+text(x)+
          '<small>'+E(x.address)+'</small></span>'+icon('next'),'D01',{store:x.id},'place-action')).join('') +
      '</div>' +
      (!v.private && menu(v).length
        ? note(tr('菜单更新于 ', 'Menu updated ') +
            (v.coverage === 'old' ? '2025-06-01' : '2026-12-01') + ' · ' + E(v.currency))
        : '') + '</section>'
    if (tab === 'menu')
      requestAnimationFrame(() => {
        if (current().id === 'D01' && p() === params) m.filter(params.q || '')
      })
    return wrap(
      v.private ? tr('本次菜单', 'Personal menu') : tr('门店', 'Restaurant'),
      '<section class="venue-heading">' +
        '<div><h2>' + text(v) + '</h2>' +
        note(v.private ? E(v.address || '') : '★ ' + v.rating + ' · ' + averagePrice(v) +
          ' · ' + (v.open ? tr('营业中', 'Open') : tr('休息中', 'Closed'))) +
        (tab === 'details' && raw(v) !== text(v) ? note(raw(v)) : '') +
        '</div>' + (menuPhoto(v) ? art(v) : '') + '</section>' +
        tabs(
          'tab',
          [
            ['menu', tr('点什么', 'Menu')],
            ['details', tr('详情', 'Details')],
            ['history', tr('我的记录', 'My visits')],
          ],
          tab,
        ) +
        (
          {
            menu: () => browse(v),
            details: () => details,
            history: () => history,
          }[tab] || (() => '')
        )(),
      (tab === 'menu' && menu(v).length
        ? (params.searchOpen
            ? ib('close', tr('收起搜菜', 'Close menu search'), 'mn.findDish()')
            : ib('search', tr('店内搜菜', 'Search menu'), 'mn.findDish()'))
        : '') + (v.private ? '' : fav('store', v.id) + share('store', v.id)),
    )
  }
  function paper(title, items, translated = false, zoom = false, focus = null) {
    return (
      '<div class="m-paper-wrap"><div class="m-paper" style="' +
      (zoom ? 'width:160%;font-size:1.45rem' : '') +
      '"><h2>' +
      E(title) +
      '</h2>' +
      items
        .map(
          (d, j) =>
            '<p' +
            (focus === j ? ' class="m-original-focus"' : '') +
            '><span>' +
            E(translated ? d.name : d.en) +
            '</span><b>' +
            price(d) +
            '</b></p>',
        )
        .join('') +
      '</div></div>'
    )
  }
  pages.D02 = (q) => {
    const v = store(q.store)
    if (!v) return missing()
    const all = menu(v),
      pages =
        v.original ||
        Array.from({ length: Math.ceil(all.length / 5) }, (_, i) => all.slice(i * 5, i * 5 + 5)),
      i = Math.min(q.index || 0, pages.length - 1)
    const has = v.original || v.coverage === 'complete'
    return wrap(
      tr('原始菜单', 'Original menu'),
      '<h2>' +
        text(v) +
        '</h2>' +
        (has && i >= 0
          ?
            '<div class="original-tools"><div class="seg">' +
            B(
              tr('看原文', 'Original'),
              'mn.set("cn",false)',
              !q.cn ? 'on' : '',
              'aria-pressed="' + !q.cn + '"',
            ) +
            B(
              v.scan ? tr('识别文字', 'Recognized text') : tr('看译文', 'Translation'),
              'mn.set("cn",true)',
              q.cn ? 'on' : '',
              'aria-pressed="' + !!q.cn + '"',
            ) +
            '</div>' +
            ib(
              q.zoom ? 'shrink' : 'expand',
              q.zoom ? tr('缩小', 'Zoom out') : tr('放大', 'Zoom in'),
              'mn.set("zoom",' + !q.zoom + ')',
              'icon-action',
            ) +
            '</div>' +
            (v.scan?.shots[i]?.photo && !q.cn
              ? '<div class="scan-original' + (q.zoom ? ' large' : '') + '"><img alt="' +
                tr('菜单原图','Original menu') + '" src="' + E(v.scan.shots[i].photo) + '"></div>'
              : paper(
                  name(v),
                  v.scan ? v.scan.shots[i].rows.map((d) => ({ ...d, currency: v.currency })) : pages[i],
                  q.cn,
                  q.zoom,
                  i === q.originPage ? q.line : null,
                )) +
            row(
              i ? link(tr('上一页', 'Previous'), 'set("index",' + (i - 1) + ')') : '<span></span>',
              i +
                1 +
                ' / ' +
                pages.length +
                ' ' +
                (i + 1 < pages.length ? link(tr('下一页', 'Next'), 'set("index",' + (i + 1) + ')') : ''),
            )
          : note(tr('暂无可展示的原始菜单。', 'No original menu available.'))) +
        G(
          tr('拍摄最新菜单', 'Scan the latest menu'),
          'X03',
          { store: v.publicId || v.id, originalTable: p().targetTable || menuTableId(v.id) || active(v)?.id },
          'm-main m-full',
        ),
    )
  }
  m.returnToMenu = () => {
    const {store, targetTable, chooseTable} = p()
    const prior = historyV2.at(-2)
    if (prior?.id==='D01' && prior.p.store===store && !prior.p.illustrated &&
        (!prior.p.tab || prior.p.tab==='menu')) return back()
    go('D01',{store,targetTable,chooseTable,forTable:menuTableId(store)})
  }
  pages.D03 = (q) => {
    const d = dish(q.dish),
      v = store(d?.store)
    if (!v || !d) return missing()

    q.store = v.id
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
    const risk = dishConflict(active(v), d)
    return wrap(
      tr('菜品详情', 'Dish details'),
      targetNote(v) +
        gallery(d, visits) +
        sourceLink(d) +
        '<div class="dish-heading"><h2>' + text(d) + '</h2><strong>' + menuPrice(d, true) + '</strong></div>' +
        note((raw(d) !== text(d) ? raw(d) + ' · ' : '') + text(v)) +
        dishTags(d, targetFor(v) || active(v)) +
        (risk ? '<b class="m-warning">' + tr('可能与你的忌口冲突', 'Check dietary restrictions') + '</b>'
          : '') +
        (desc(d) ? '<p class="dish-description">' + desc(d) + '</p>' : '') +
        (v.private ? '' : '<div class="dish-actions">' + listButton('dish', d.id) +
          (sampleDishes.some(x => x.name === d.name && x.store !== d.store)
            ? B(tr('同菜比一比','Compare across places'), 'compareByDish(' + JSON.stringify(d.id) + ')', 'm-link') : '') +
          '</div>') +
        '<div class="dish-check">' +
        note(
          tr(
            '配料、份量和交叉接触情况请向店员确认。',
            'Confirm ingredients, portions and cross-contact with staff.',
          ),
        ) +
        G(icon('comment')+tr('帮我问店员', 'Ask the staff'), 'X05', { table: currentTable?.id, dish:d.id }) +
        '</div>' +
        (d.kcal ? '<details class="dish-nutrition"><summary>' + tr('营养参考', 'Nutrition') + '</summary>' + note(
              (d.kind === 'weight' ? tr('每 100 克', 'Per 100 g') : tr('每份', 'Per serving')) +
                tr(' · 估算 ', ' · Estimate ') +
                d.kcal +
                ' kcal',
            ) +
            '<div class="dish-macros">'+[[tr('蛋白质','Protein'),d.protein],[tr('碳水','Carbs'),d.carbs],
              [tr('脂肪','Fat'),d.fat]].map(([label,value])=>
              '<div><small>'+label+'</small><b>'+(value==null?'—':E(value)+' g')+'</b></div>').join('')+
            '</div></details>' : '') +
        community.dishContext(d) +
        (history ? '<h3>' + tr('我吃过的', 'My visits') + '</h3>' + history : '') +
        '<div class="m-dock dish-dock">' +
        B(tr('看菜单', 'Menu'), 'mn.returnToMenu()', 'dish-menu') +
        (currentTable?.items.length ? tableReceipt(v,currentTable,true) : '') +
        (selected ? scanQuantity(d) : B(
          d.kind ? tr('选择规格', 'Choose options') : tr('加入这一桌', 'Add to table'),
          'mn.quick(' + JSON.stringify(d.id) + ')',
          'm-main',
        )) +
        '</div>',
      fav('dish', d.id) + (v.private ? '' : share('dish', d.id)),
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
    ' oninput="current().p.' +
    key +
    '=this.value;mn.updatePrice()" onchange="mn.updatePrice()"></label>'
  const qty = (label, key, n, min = 0) =>
    row(
      '<b>' + label + '</b>',
      '<div class="m-row">' +
        B(
          '−',
          action(key, Math.max(min, n - 1)),
          'm-outline',
          'aria-label="' + E(tr('减少', 'Decrease') + label) + '"' + (n<=min?' disabled':''),
        ) +
        '<strong>' +
        n +
        '</strong>' +
        B(
          '+',
          action(key, Math.min(99, n + 1)),
          'm-outline',
          'aria-label="' + E(tr('增加', 'Increase') + label) + '"' + (n>=99?' disabled':''),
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
          ' onchange="' +
          E(action(optional ? key + i : key, optional ? !yes : i)) +
          '">' +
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
      form += field(tr('预计重量（克）', 'Estimated grams'), 'grams', g, 'number', 'min="1" step="1"')
      if (!Number.isInteger(+g) || +g <= 0 || +g > 100000)
        error = tr(
          '重量请填 1 到 100,000 之间的整数，单位为克。',
          'Enter a whole number from 1 to 100,000 grams.',
        )
      factor = (+g || 0) / 100
      cost = Math.round(cost * factor * 100) / 100
      spec.push('≈ ' + g + ' g')
    }
    if (d.kind === 'market') {
      form +=
        field(
          tr('本次单价，可留空', 'Price for this visit, optional'),
          'market',
          q.market,
          'number',
          'min="0" step="0.01"',
        ) + note(tr('留空则不计入已知小计。', 'Leave blank to exclude from the known subtotal.'))
      optionsChosen.market = q.market ?? ''
      cost = q.market ? Number(q.market) : null
      if (cost != null && (!Number.isFinite(cost) || cost < 0 || Math.round(cost * 100) / 100 !== cost))
        error = tr(
          '单价不能为负，最多两位小数。不知道价格可以留空。',
          'Use a nonnegative price with up to two decimals, or leave it blank.',
        )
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
    if (d.spec) spec.push(d.spec)
    if (d.kind !== 'buffet')
      form += '<div class="m-block">' + qty(tr('数量', 'Quantity'), 'qty', q.qty ?? 1, 1) + '</div>'
    form += field(tr('备注', 'Requests'), 'note', q.note, 'text',
      'placeholder="' + tr('选填，如酱汁单放', 'Optional, e.g. sauce on the side') + '"')

    const item = {
      ...menuItem(d),
      price: cost,
      qty: q.qty ?? 1,
      spec: spec.join(' · '),
      optionsChosen, bilingual,
      ...(q.note?.trim() ? {note:q.note.trim()} : {}),
      estimated: d.kind === 'weight',
    }
    for (const k of ['kcal', 'protein', 'carbs', 'fat'])
      if (item[k] != null) item[k] = Math.round(item[k] * factor)
    return { form, item, error }
  }
  m.updatePrice = () => {
    if (current().id !== 'D04') return
    const q = p(),
      { item, error } = configuration(dish(q.dish), q)
    document.getElementById('m-submit').disabled = !!error
    document.getElementById('m-cost').textContent = error
      ? '—'
      : money(item.price == null ? null : item.price * item.qty, store(dish(q.dish).store)?.currency)
    document.getElementById('m-error').textContent = error
  }
  pages.D04 = (q) => {
    const d = dish(q.dish)
    if (!d) return missing()
    if (q.replace != null && d.kind !== 'buffet') q.qty ??= table(q.table)?.items[q.replace]?.qty || 1
    const { form, item, error } = configuration(d, q)
    return wrap(
      tr('规格与数量', 'Options'),
      targetNote(store(d.store)) +
        '<div class="option-dish">' + (menuPhoto(d) || categoryArt[d.kind] ? art(d) : '') +
        '<div><h2>' + text(d) + '</h2>' + menuPrice(d, true) + '</div></div>' +
        '<div class="option-fields">' + form + '</div>' +
        '<p id="m-error" class="m-warning" role="status">' +
        error +
        '</p>' +
        '<div class="m-dock"><strong id="m-cost">' +
        (error
          ? '—'
          : money(
              item.price == null ? null : item.price * item.qty,
              store(dish(q.dish).store)?.currency,
            )) +
        '</strong>' +
        B(
          q.editLine ? tr('保存修改','Save changes') : q.replace != null ? tr('确认替换', 'Replace') : tr('加入这一桌', 'Add to table'),
          'mn.apply()',
          'm-main',
          'id="m-submit" aria-describedby="m-error" ' + (error ? 'disabled' : ''),
        ) +
        '</div>',
    )
  }
  m.apply = () => {
    const q = p(),
      d = dish(q.dish),
      { item, error } = configuration(d, q)
    if (error) return toast(error)
    if (q.replace != null) {
      const a = table(q.table)
      if (!a || a.left || a.status === 'ended' || a.store !== d.store || !a.items[q.replace])
        return toast(tr('清单已变化', 'Table changed'))
      const prior = a.items[q.replace]
      if (q.editLine && q.editLine !== prior) return toast(tr('清单已变化，请重新选择','Table changed. Please choose again.'))
      if (window.beforeAdd?.(a,item) === false) return
      if (q.editLine) {
        Object.assign(prior,item,{locked:prior.locked,note:item.note || ''})
      } else a.items.splice(q.replace, 1, item)
      a.editing = a.swapping = null
      back()
      toast(q.editLine ? tr('已更新规格','Options updated') : tr('已替换', 'Replaced'))
      return
    }
    addSelection(d, item, back)
  }
  // Raw OCR lines remain editable. An absent price is never treated as zero.
  function readLines(lines) {
    return lines.split(/\r?\n/).map(raw => raw.trim()).filter(Boolean).flatMap(line => {
      const hit = line.match(/^(.*?)(?:\s+|[.·]{2,}|(?=[¥￥$]))(?:S\$|SGD|[$¥￥])?\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:元|新币)?$/i)
      // An unqualified integer can be a menu number or serving size.
      const priced = hit && /[$¥￥]|SGD|[.,]\d{1,2}\s*$|元$|[.·]{2,}/i.test(line.slice(hit[1].length))
      const title = (priced ? hit[1] : line).replace(/[.·\s]+$/, '')
      if (!/[\p{L}]/u.test(title)) return []
      return [{ name:title, en:title, price: priced ? Number(hit[2].replace(',', '.')) : null,
        spec:'', category:tr('菜品','Dishes'), img:'' }]
    }).map((row,sourceLine) => ({...row, sourceLine}))
  }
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
  const usable = (shot) => !shot.failed && !shot.info && shot.rows.length > 0
  const copyScan = (q) =>
    structuredClone({
      target: q.target,
      originalTable: q.originalTable,
      place: q.place || '',
      address: q.address || '',
      currency: q.currency,
      shots: q.shots,
      saved: q.saved,
    })
  // Ignore late Vision replies when a scan is cancelled or the user leaves.
  let run = 0
  const pendingPages = new Map()
  async function readPhoto(photo) {
    let timer
    try {
      return await Promise.race([
        window.webkit.messageHandlers.enjoyMedia.postMessage({action:'read',photo}),
        new Promise((_,reject) => { timer = setTimeout(() => reject(Error('Read timeout')),30000) }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  m.cancelScan = () => {
    run++
    p().processing = false
    p().problem = false
    render(0)
  }
  m.review = async () => {
    const q = p()
    if (q.processing || q.busy || !q.shots.length) return
    const token = ++run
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
          const lines = shot.lines || await readPhoto(shot.photo)
          if (!canRead()) return
          shot.rows = readLines(lines)
          if (shot.lines) {
            for (const row of shot.rows) {
              const known = sampleDishes.find(d => d.en === row.en)
              if (known) Object.assign(row, {name:known.name, category:known.category})
            }
          }
          shot.original = structuredClone(shot.rows)
          shot.failed = !shot.rows.length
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
    readPages()
    await scanFlow.present(q, () => !remaining.size || q.shots.some(usable), active)
    if (!active()) return
    q.processing = false
    if (!q.shots.some(usable)) { q.problem = true; return render(0) }
    // Persist unfinished pages as retryable so interruption cannot strand a menu.
    if (remaining.size) {
      for (const i of remaining) q.shots[i].failed = true
      published = q.saved || 'scan-' + uid()
      q.saved = published
      pendingPages.set(published, remaining)
    }
    m.useScan(true)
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
        (retry ? B(tr('重试识别', 'Retry scan'), 'mn.retryScan()', 'm-main m-full') : '') +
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
    const options = [
      ['skip', tr('不绑定门店', 'Skip venue')],
      ['private', tr('新建私人临时门店', 'New private venue')],
      ...stores().map((v) => [v.id, name(v)]),
    ]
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
    return captureScreen(q, options, history)
  }
  m.edit = (i, j, key, value) => {
    const entry = p().draft.shots[i].rows[j]
    if (key === 'en' && entry.name === entry.en) entry.name = ''
    entry[key] = value
    const summary = document.querySelector('#scan-' + j + '-name')?.closest('details')?.querySelector('summary')
    if (summary) summary.textContent = tr('编辑详情 · ','Details · ') + ([entry.name === entry.en ? '' : entry.name,entry.category,entry.spec]
      .filter(Boolean).join(' · ') || tr('译名、分类与规格','Translation, category and size'))
    save()
    document.querySelector('#m-review-issues').innerHTML = reviewIssues(p().draft)
  }
  m.scanOp = async (i, j, op) => {
    const shot = p().draft.shots[i]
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
        shot.rows = readLines(lines)
        shot.original = structuredClone(shot.rows)
        shot.failed = !shot.rows.length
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
    (type === 'number' ? 'step=".01" min="0"' : '') +
    ' value="' +
    E(value) +
    '" oninput="mn.edit(' +
    i +
    ',' +
    j +
    ",'" +
    key +
    '\',this.value)"></label>'
  m.discardReview = () => {
    const q = p()
    if (q.formKey && JSON.stringify(q.draft) !== q.initial &&
        !confirm(tr('放弃未保存的核对内容？原菜单会保留。', 'Discard your corrections? The original menu will stay.'))) return
    journal.forgetDraft(q)
    back()
  }
  pages.X04 = (q) => {
    if (q.draft?.saved) journal.beginDraft(q, 'scan-review:' + q.draft.saved)
    const a = q.draft
    if (!a) return missing()
    const i = Math.min(q.page || 0, a.shots.length - 1),
      shot = a.shots[i]
    if (!shot) return missing()
    return wrap(
      tr('核对菜单', 'Review menu'),
      (q.resumed ? note(tr('已恢复上次核对的内容，确认后才会更新菜单。', 'Draft restored. Confirm to update the menu.')) : '') +
      '<section id="m-review-issues">' +
        reviewIssues(a) +
        '</section>' +
        '<label class="review-currency">' +
        tr('币种', 'Currency') +
        '<select onchange="current().p.draft.currency=this.value;render()">' +
        opts(
          ['SGD', 'CNY', 'USD', 'JPY', 'THB', 'EUR'].map((c) => [c, c]),
          a.currency,
        ) +
        '</select></label>' +
        note(
          tr(
            '请核对币种与数字。切换币种不会自动换算。',
            'Check amounts. Changing the currency does not convert prices.',
          ),
        ) +
        (a.shots.length > 1 ? tabs(
          'page',
          a.shots.map((_, j) => [j, tr('第 ', 'Page ') + (j + 1) + tr(' 页', '')]),
          i,
        ) : '') +
        (shot.photo
          ? '<img class="capture-preview" alt="' + tr('菜单原图', 'Original menu') +
            '" src="' + E(shot.photo) + '">'
          : '') +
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
                    '<div class="m-block">' +
                    row(
                      '<b>' + (j + 1) + ' · ' + E(d.name || d.en) + '</b>',
                      link(tr('移除', 'Remove'), 'scanOp(' + i + ',' + j + ',"remove")'),
                    ) +
                    scanField(i, j, 'en', tr('原名', 'Original name'), d.en) +
                    scanField(
                      i,
                      j,
                      'price',
                      tr('单价（未知可留空）', 'Price (blank if unknown)'),
                      d.price,
                      'number',
                    ) +
                    '<details class="review-extra"' + (!d.category.trim() ? ' open' : '') + '><summary>' +
                    tr('编辑详情 · ','Details · ') + E([d.name === d.en ? '' : d.name, d.category, d.spec].filter(Boolean).join(' · ') ||
                      tr('译名、分类与规格','Translation, category and size')) + '</summary>' +
                    scanField(i, j, 'name', tr('中文名（可选）', 'Chinese name (optional)'), d.name === d.en ? '' : d.name) +
                    scanField(i, j, 'category', tr('分类', 'Category'), d.category) +
                    scanField(i, j, 'spec', tr('规格', 'Serving size'), d.spec) +
                    '</details>' +
                    '</div>',
                )
                .join('') +
              row(
                link(tr('补一项', 'Add a dish'), 'scanOp(' + i + ',0,"add")'),
                '',
              )) +
        '<div class="m-dock">' +
        B(tr('取消', 'Cancel'), 'mn.discardReview()', 'm-link') +
        B(tr('使用已核对菜单', 'Use reviewed menu'), 'mn.useScan()', 'm-main') +
        '</div>',
    )
  }
  m.useScan = (automatic = false, background = null) => {
    const a = background || (automatic ? p() : p().draft)
    const previous = store(a.saved)
    if (
      previous &&
      a.currency !== previous.currency &&
      (s.tables.some((x) => x.store === a.saved) || s.meals.some((x) => x.store === a.saved))
    )
      return toast(
        tr(
          '已有点菜或用餐记录，请保留原币种或另拍一份菜单',
          'Keep the original currency for existing tables or start a separate scan',
        ),
      )
    const kept = a.shots.filter(usable)
    const rows = a.shots.flatMap((shot, sourcePage) =>
      !usable(shot)
        ? []
        : shot.rows.map((d) => {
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
      id = a.saved || 'scan-' + uid(),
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
    v.scan = copyScan({ ...a, saved: id })
    const updated = []
    for (const d of rows) {
      const price = d.price === '' || d.price == null ? null : +d.price
      const spec = d.spec || ''
      const key = Object.keys(food).find(k => {
        const [cn,en] = food[k]
        const original = d.en.trim().toLowerCase()
        return (original === en.toLowerCase() || original === cn) &&
          (!d.name.trim() || d.name === d.en || d.name.trim() === cn)
      })
      const match = key && fixture('scan',key)
      const originalDish = a.shots[d.sourcePage].photo ? null : match
      const displayName = d.name && d.name !== d.en ? d.name.trim() : match?.name || d.name.trim() || d.en.trim()
      const matches = publicId
        ? menu(store(publicId)).filter(
            (x) => x.name === displayName && x.en === d.en.trim() && !x.kind && !spec,
          )
        : []
      updated.push({
        sourcePage: d.sourcePage,
        sourceLine: d.sourceLine,
        publicDish: matches.length === 1 ? matches[0].id : undefined,
        ...originalDish,
        id: id + '-' + d.localId,
        store: id,
        category: d.category,
        categoryEn: originalDish?.category === d.category ? originalDish.categoryEn : d.category,
        name: displayName,
        en: d.en.trim() || d.name.trim(),
        img: match?.img || '',
        imageKind: match?.imageKind,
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
    const changed = s.tables.some(
      (a) =>
        a.status !== 'ended' &&
        a.items.some(
          (i) =>
            i.dish?.startsWith(id + '-') &&
            (!dish(i.dish) || dish(i.dish).price !== i.price || dish(i.dish).name !== i.name),
        ),
    )
    if (!automatic) journal.forgetDraft(p())
    if (a.captureId) s.captureDrafts = (s.captureDrafts || []).filter((d) => d.id !== a.captureId)
    if (historyV2.at(-2)?.id === 'D01' && historyV2.at(-2).p.store === id) {
      historyV2.pop()
      Object.assign(p(), { category: '', unpriced: false })
    } else {
      const params = { store: id }
      if (!previous && publicId && a.originalTable) {
        const candidates = scanTargets(v)
        const original = a.originalTable
        if (candidates.some(x => x.id === original)) params.targetTable = original
        else params.chooseTable = true
      }
      historyV2.splice(-1, 1, { id: 'D01', p: params })
    }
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
