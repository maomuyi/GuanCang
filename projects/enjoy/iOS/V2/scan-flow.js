// Local prototype presentation. Original rows and prices always belong to the scan.
const scanFlow = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const drawings = {
    bowl: `<path d="M27 75Q32 122 80 124Q128 122 133 75Z" fill="#f7dec0"/>
      <path d="M40 102Q80 119 120 102Q109 124 80 124Q51 124 40 102" fill="#e98651"/>
      <ellipse cx="80" cy="75" rx="54" ry="18" fill="#fff1dc"/>
      <ellipse cx="80" cy="76" rx="49" ry="14" fill="#b84b25"/>
      <g stroke="#ffd080" stroke-width="3" fill="none"><path d="M38 76q10-14 20 0t20 0t20 0t21 0M46 82q10-14 20 0t20 0t20 0"/></g>
      <ellipse cx="98" cy="70" rx="16" ry="12" fill="#fff5d9" transform="rotate(-18 98 70)"/>
      <circle cx="99" cy="70" r="7" fill="#ffad33"/>
      <path fill="#779b4e" d="M50 70Q25 46 56 52L72 70Q66 34 84 51L72 74Z"/>
      <path stroke="#e5a367" stroke-linecap="round" stroke-width="4" d="M79 72L139 25M83 76L148 39"/>
      <path d="M62 123h36l-3 5H65Z" fill="#f8e2c5"/>`,
    drink: `<path fill="#ffdca6" d="M46 52H112L105 125H53Z"/>
      <path fill="#dc7032" d="M51 66H107L101 121H57Z"/>
      <path stroke="#ffd29e" stroke-width="5" d="M89 100L103 26L122 21" fill="none"/>
      <circle cx="50" cy="55" r="23" fill="#f9b338" stroke="#ffdf8b" stroke-width="4"/>
      <path stroke="#ffe3a1" stroke-width="2" d="M50 34v42M29 55h42M36 41l28 28M36 69l28-28"/>
      <path fill="#fff6dc" opacity=".6" d="M66 69l17 5-5 16-17-5zm19 20 15-4 3 15-15 4z"/>`,
    rice: `<ellipse cx="80" cy="100" rx="66" ry="28" fill="#c88863"/><ellipse cx="80" cy="95" rx="66" ry="28" fill="#fff2d7"/>
      <path d="M24 92Q81 53 134 90Q106 120 24 92" fill="#658647"/>
      <path d="M41 94Q41 49 76 48Q110 48 110 94Q77 108 41 94" fill="#f9e4bd"/>
      <path d="M56 70l6-3m13 2 6 2m-17 11h6m16 6 6-4m-19-26 6-1" stroke="#d2a273" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="110" cy="87" rx="20" ry="14" fill="#fff8d7"/><circle cx="111" cy="86" r="9" fill="#ee9229"/>
      <path d="M32 95q6-22 24-4l14 18q-26 6-38-14" fill="#b5421b"/>`,
    cake: `<ellipse cx="80" cy="115" rx="64" ry="16" fill="#ffe5c8"/>
      <path fill="#eda665" d="M33 70l92-9v48l-92 6Z"/><path fill="#fff3dc" d="M33 80l92-8v11l-92 7Zm0 19 92-7v9l-92 7Z"/>
      <path fill="#ffd2cc" d="M33 70l64-36q22 6 28 27L33 75Z"/>
      <circle cx="93" cy="44" r="13" fill="#cb493c"/><path d="M93 39q1-18 14-23" fill="none" stroke="#9bc176" stroke-width="4"/>`,
    sushi: `<ellipse cx="80" cy="105" rx="68" ry="23" fill="#f2cca2"/>
      ${[0,1].map(n=>`<g transform="translate(${n*50} ${14-n*19}) rotate(-12 47 85)">
        <rect x="20" y="70" width="64" height="30" rx="14" fill="#fff2d5"/>
        <path fill="#f1794a" d="M13 83Q12 57 36 56H72Q87 56 88 76l-54-2Z"/>
        <path d="M31 60l13 11m5-13 14 13m3-13 13 13" stroke="#ffcfad" stroke-width="4" stroke-linecap="round"/></g>`).join('')}`,
    plate: `<ellipse cx="80" cy="92" rx="64" ry="30" fill="#d69f71"/>
      <ellipse cx="80" cy="88" rx="65" ry="30" fill="#ffe8cd"/>
      <ellipse cx="80" cy="88" rx="54" ry="22" fill="#eac49d"/>
      <path d="M38 93Q15 55 55 72Q42 43 71 58L84 85Z" fill="#82a969"/>
      <g transform="rotate(-25 80 80)" stroke-linecap="round">
        ${[0,1,2].map(n=>`<g transform="translate(0 ${n*14})"><path stroke="#835027" stroke-width="4" d="M31 65h99"/><path stroke="#d66930" stroke-width="14" stroke-dasharray="10 9" d="M55 64h69"/><path stroke="#ffb35c" stroke-width="4" stroke-dasharray="8 11" d="M55 61h69"/></g>`).join('')}
      </g>`
  }
  function iconFor(d) {
    const title = d.en + d.name
    if (/drink|tea|coffee|果汁|饮|茶|咖啡/i.test(title)) return 'drink'
    if (/noodle|laksa|soup|面|粉|汤|叻沙/i.test(title)) return 'bowl'
    if (/rice|nasi|饭|米饭/i.test(title)) return 'rice'
    if (/cake|dessert|甜点|甜品|蛋糕/i.test(title)) return 'cake'
    if (/sushi|nigiri|寿司/i.test(title)) return 'sushi'
    return 'plate'
  }
  function drawing(kind) {
    return `<svg class="scan-food" viewBox="0 0 160 150" aria-hidden="true">
      <ellipse fill="#0005" cx="80" cy="133" rx="46" ry="5"/>
      <g class="food-float">${drawings[kind]}</g>
      ${['drink','cake','sushi'].includes(kind) ? '' : [51,70,89].map((x,i)=>`<path class="steam" style="animation-delay:-${i*.55}s" stroke="#ffe0bd" stroke-width="3" stroke-linecap="round" fill="none" d="M${x} 43q-7-7 0-14t0-13"/>`).join('')}
    </svg>`
  }
  const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))
  function loader(q) {
    return `<section class="scan-progress">
      <div class="scan-scene">${drawing('bowl')}</div>
      <h2 role="status">${t('正在读菜单','Reading your menu')}</h2>
      <div class="scan-meter"><progress aria-label="${t('识别进度','Reading progress')}" value="0" max="100"></progress><strong>0%</strong></div>
      <small>${t('第 ','Page ')}${q.step+1} / ${q.shots.length}</small>
      ${btn(t('取消识别','Cancel scan'),'mn.cancelScan()','m-outline')}</section>`
  }
  async function present(q, ready, active) {
    const start = performance.now()
    const duration = reduced.matches ? 0 : q.shots.some(x=>x.lines) ? 1550 : 320
    let lastKind = 'bowl'
    const kinds = Object.keys(drawings)
    while (active()) {
      const page = document.querySelector('.scan-progress')
      if (!page) return
      const elapsed = performance.now()-start
      const done = ready() && elapsed >= duration
      const fraction = elapsed / Math.max(1,duration)
      const pct = done ? 100 : Math.min(94, Math.floor(4 + Math.min(1,fraction)*76 + 14*(1-Math.exp(-elapsed/5000))))
      const count = q.shots.reduce((sum,x)=>sum+x.rows.length,0)
      const kind = kinds[Math.floor(elapsed/3500)%kinds.length]
      if (lastKind !== kind) {
        page.querySelector('.scan-scene').innerHTML = drawing(kind)
        lastKind = kind
      }
      const review = q.shots.some(shot=>shot.rows.some(row=>row.uncertain && !row.verified))
      const status = done ? review ? t('请核对菜单','Check the menu') :
        count ? t('可以开始选菜了','Ready to choose') : t('未读到菜品','No dishes found') :
        !count || fraction < .35 ? t('正在读菜单','Reading your menu') :
        fraction < .7 ? t('正在匹配双语菜名','Matching dish names') : t('正在整理菜品','Organizing dishes')
      const heading = page.querySelector('h2')
      if (heading.textContent !== status) {
        heading.textContent = status
        motion.reveal(heading)
      }
      page.querySelector('progress').value = pct
      page.querySelector('strong').textContent = pct + '%'
      page.querySelector('small').textContent = t('第 ','Page ') + (q.step+1) + ' / ' + q.shots.length +
        (count ? t(' 页 · 已识别 '+count+' 道菜',' · '+count+' dishes found') : t(' 页',''))
      if (done) return wait(reduced.matches ? 0 : 200)
      await wait(70)
    }
  }

  // Reserve each thumbnail before loading so later images never move the add controls.
  const loaded = new Set()
  const failed = new Set()
  function thumbnail(d) {
    const src = d.img
    const id = d.id
    if (!src) return '<span class="scan-art blank-art">'+icon('camera')+'<small>'+t('暂无菜图','No dish photo')+'</small></span>'
    const visible = loaded.has(id+src)
    return `<span class="scan-art" ${src ? 'data-caption="'+esc(menuPhoto(d)?.label || t('菜式示意','Illustration'))+'"' : ''} ${src && !visible ? 'data-photo="'+esc(id)+'"' : ''}>
      ${visible ? '<img src="'+esc(src)+'" alt="">' : drawing(iconFor(d))}
      ${src && !visible ? '<small>'+t('配图中','Preparing')+'</small>' : ''}
    </span>`
  }
  const observer = new IntersectionObserver(entries=>{
    let index = 0
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const node = entry.target
      observer.unobserve(node)
      const id = node.dataset.photo
      const d = dish(id)
      if (!d?.img || node.dataset.started) continue
      node.dataset.started = '1'
      const src = d.img
      const delay = reduced.matches ? 0 : Math.min(650, 100 + 115*index++)
      const image = new Image()
      image.src = src
      image.alt = ''
      const valid = () => node.isConnected && node.dataset.photo === id && dish(id)?.img === src
      Promise.all([image.decode(),wait(delay)]).then(()=>{
        if (!valid()) return
        loaded.add(id+src)
        node.replaceChildren(image)
        node.removeAttribute('data-photo')
      }).catch(()=>{
        if (!valid()) return
        failed.add(id+src)
        node.closest('button').outerHTML = retryButton(d)
      })
    }
  },{rootMargin:'100px'})
  let orb, slot
  function syncDock() {
    if (current().id!=='D03' && window.speechSynthesis?.speaking) speechSynthesis.cancel()
    const next = document.querySelector('.scan-orb')
    if (slot !== next) {
      orb?.destroy()
      slot = next
      orb = slot ? createVoiceLight(slot,slot) : null
    }
    orb?.update('idle',true)
  }
  assistant.addEventListener('close',syncDock)
  function sync() {
    syncDock()
    const rows = document.querySelectorAll('.m-view:has(.scan-summary) .m-sheet-row')
    if (!reduced.matches) Array.from(rows).slice(0,6).forEach((node,i)=>{
      if (node.dataset.shown) return
      node.dataset.shown='1'
      node.animate([{opacity:.35,transform:'translateY(9px)'},{opacity:1,transform:'none'}],
        {duration:300,delay:i*52,easing:'ease-out',fill:'backwards'})
    })
    observer.disconnect()
    for (const node of document.querySelectorAll('[data-photo]')) observer.observe(node)
  }
  function retryButton(d) {
    return failed.has(d.id+d.img)
      ? btn(icon('camera')+t('重试配图','Retry photo'), 'scanFlow.retry('+JSON.stringify(d.id)+')', 'scan-retry')
      : ''
  }
  function retry(id) {
    failed.delete(id+dish(id)?.img)
    render()
  }
  // Only describe recognised dishes. These are style references, not a recipe from the venue.
  const guide = [
    ['Seafood Laksa','海鲜叻沙','椰香微辣','Coconut & chilli','叻沙是东南亚常见的汤粉。椰浆版汤底浓郁，米粉挂汤，辣度因店而异。','Laksa is a Southeast Asian noodle soup. Coconut versions have a rich broth that clings to the noodles. Heat varies.'],
    ['Nasi Lemak','椰浆鸡饭','椰香咸鲜','Fragrant coconut rice','马来风味的椰浆饭常配参巴酱。米饭带椰香，想少一点辣可以先问能否把酱分开放。','This Malay rice dish pairs coconut-scented rice with sambal. Ask for the sauce separately if you prefer less heat.'],
    ['Chicken Satay','鸡肉沙爹','炭烤风味','Grilled skewers','沙爹是东南亚常见的烤串，常搭配花生蘸酱。','Satay is a Southeast Asian grilled skewer often served with peanut sauce.'],
    ['Beef Rendang','仁当牛肉','香料浓郁','Rich spices','仁当源自印尼米南加保饮食传统，常用椰奶和香料慢炖收汁。','Rendang comes from the Minangkabau tradition of Indonesia. Meat is usually slow-cooked with coconut milk and spices.'],
    ['Iced Lemon Tea','冰柠檬茶','清爽酸甜','Bright & tangy','柠檬的酸味能平衡浓郁的椰浆和香料，想少糖可以先问是否预调。','Citrus balances rich coconut dishes. Ask if the drink is premixed before requesting less sugar.']
  ]
  function style(d) {
    if (!d.name && !d.en) return
    const row=guide.find(([en,zh])=>[d.en,d.name].filter(Boolean).every(n=>[en.toLowerCase(),zh].includes(n.trim().toLowerCase())))
    if (row) return {flavour:t(row[2],row[3]),story:t(row[4],row[5])}
  }
  return {drawing, loader, present, thumbnail, sync, syncDock, retry, retryButton, style}
})()
