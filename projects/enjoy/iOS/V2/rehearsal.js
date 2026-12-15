// The Debug host simulates camera and microphone input. Location prefers the iOS bridge.
const rehearsal = window.enjoyRehearsal === true ? (() => {
  // Bootstrap once, after menus and the local journal are available. Existing
  // libraries are left intact, including deliberate deletes on later launches.
  function populate() {
    if (storageBlocked || s.libraryInitialized) return
    s.libraryInitialized = true
    if ([s.meals,s.plans,s.people,s.lists,s.favStores,s.favDishes,s.messages].some(rows=>rows.length)) return

    const day = offset => new Date(Date.parse(localPlanDay()) + offset*86400000).toISOString().slice(0,10)
    const friend = (name, taste) => ({id:uid(),name,taste,avoid:''})
    const lin = friend(t('小林','Lin'),t('清淡、鲜味','Light, savoury'))
    const yu = friend(t('阿宇','Yu'),t('炭烤、微辣','Charcoal grill, mildly spicy'))
    s.people.push(lin,yu)
    const meal = (offset, time, ids, person, note, again = false) => {
      const items = ids.map(id=>menuItem(dish(id)))
      if (again) items[0].again = 'yes'
      return {
        id:uid(), store:dish(ids[0]).store, country:'Singapore', city:'Singapore',
        date:day(offset), time, items, party:person ? [person.id] : [],
        companions:person?.name || '', photo:items[0].img, note,
        paid:items.reduce((sum,item)=>sum+item.price,0),
      }
    }
    s.meals.push(
      meal(-2,'12:35',['bay-nasi','bay-satay'],lin,t('鸡饭的参巴酱单独放，烤串趁热吃。','Sambal on the side. Eat the skewers hot.'),true),
      meal(-5,'19:10',['song-ribs'],yu,t('雨停了才走，又续了一碗汤。','Had a second bowl of broth while we waited out the rain.')),
      meal(-12,'11:45',['din-dumpling'],lin,t('下次早点来，靠窗的位子很舒服。','Come early for a seat by the window.')),
      meal(-21,'13:15',['branch-laksa'],null,t('汤底很香，辣度刚好。','Fragrant broth with just enough heat.')),
      meal(-34,'18:30',['bay-rendang'],yu,t('这次只点了牛肉，酱汁很下饭。','The beef sauce goes well with rice.')),
      meal(-48,'12:05',['coconut-nasi'],null,t('椰香很足，鸡皮也脆。','Fragrant rice and crisp chicken skin.'))
    )
    s.favStores.push('jumbo','song','coconut')
    s.favDishes.push('stall-beef','din-dumpling','branch-laksa')
    const list = {id:uid(),name:t('新加坡周末觅食','Singapore weekends'),stores:['jumbo','coconut'],
      dishes:['din-dumpling','branch-laksa'],members:[],log:[],notes:{},owner:true,shared:false}
    s.lists.push(list)
    const plan = (offset,time,wish,person) => ({
      id:uid(), date:day(offset)+'T'+time, store:dish(wish).store, wish,
      party:[person.id], people:'', count:2, table:'', remind:false,
    })
    const dinner = plan(9,'18:30','jumbo-crab',yu)
    s.plans.push(dinner,plan(13,'12:00','din-dumpling',lin))
    s.messages.push(
      {id:uid(),kind:'plan',name:'查看下一次晚餐安排',en:'View your dinner plans',
        route:'L03',p:{plan:dinner.id,store:dinner.store},createdAt:Date.now()-3600000,read:false},
      {id:uid(),kind:'saved',name:'周末清单里有两家想去的店',en:'Two places for the weekend',
        route:'L02',p:{list:list.id},createdAt:Date.now()-86400000,read:true}
    )
  }

  const timers = new Map()
  async function postMessage(message) {
    if (message.action === 'discoveryLocation') return {lat:1.286, lng:103.855}
    if (message.action !== 'speech') throw Error('Unsupported rehearsal action')
    const id = message.token
    if (message.mode === 'stop') {
      timers.get(id)?.forEach(clearTimeout)
      timers.delete(id)
      return
    }
    const c = message.context
    const phrases = c?.proposed ? t(['便宜','便宜一点'],['Something','Something cheaper']) :
      c && !c.placed ? t(['南岸','南岸小馆'],['South Bank','South Bank Kitchen']) :
      c?.intent === 'S02' ? t(['换家','换家店'],['Change','Change venue']) :
      c ? t(['两个人','两个人，预算60元'],['Two people','Two people, budget $60']) : t(
      ['两个人', '两个人，预算60元', '两个人，预算60元，在南岸小馆滨海湾店帮我点菜'],
      ['Two people', 'Two people, budget $60', 'Plan a meal for two people at South Bank Kitchen, 8 Bayfront Walk, budget $60'])
    window.enjoySpeech(id,'listening')
    timers.set(id, phrases.map((phrase,i) => setTimeout(() => {
      window.enjoySpeech(id, i === phrases.length-1 ? 'final' : 'partial', phrase)
    }, 550 + i*820)))
  }

  // The shutter and album use the same printed menu and transcript. Real files
  // never enter this path. A captured page is an ordinary restorable scan.
  const cache = new Map()
  function pages(q) {
    const id = store(q.target)?.publicId || q.target
    const rows = sampleDishes.filter(d => d.store === id && !d.kind && d.price != null)
    const items = rows.length ? rows : ['laksa','nasi','satay','rendang','tea','soup','rice','greens'].map(k => dish('bay-'+k))
    const key = rows.length ? id : 'generic'
    if (cache.has(key)) return cache.get(key)
    const sheets = []
    for (let start=0;start<items.length;start+=5) {
      const group = items.slice(start,start+5)
      const lines = group.map(d => d.en+' $'+d.price.toFixed(2))
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 840
      const ctx = canvas.getContext('2d')
      const paper = ctx.createLinearGradient(0,0,640,840)
      paper.addColorStop(0,'#fff8e9')
      paper.addColorStop(1,'#ecddbd')
      ctx.fillStyle = paper
      ctx.fillRect(0,0,640,840)
      ctx.strokeStyle = '#af8056'
      ctx.strokeRect(22,22,596,796)
      ctx.fillStyle = '#914622'
      ctx.textAlign = 'center'
      ctx.font = 'bold 19px Georgia'
      ctx.fillText('S I N G A P O R E     ✳     K I T C H E N',320,92)
      ctx.font = 'italic 86px Georgia'
      ctx.fillText('Menu',320,192)
      ctx.font = '23px Georgia'
      ctx.fillText(rows.length ? store(id).en : 'Local favourites',320,242,520)
      group.forEach((d,i) => {
        const y = 330+i*83
        ctx.fillStyle = '#302218'
        ctx.font = '30px Georgia'
        ctx.textAlign = 'left'
        ctx.fillText(d.en,60,y,392)
        ctx.textAlign = 'right'
        ctx.fillText('$'+d.price.toFixed(2),580,y)
        ctx.fillStyle = '#ad855f70'
        ctx.fillRect(60,y+26,520,1)
      })
      ctx.textAlign = 'center'
      ctx.font = 'italic 21px Georgia'
      ctx.fillText('SGD     /     '+(sheets.length+1),320,768)
      sheets.push({photo:canvas.toDataURL('image/jpeg',.84), lines:lines.join('\n')})
    }
    cache.set(key,sheets)
    return sheets
  }
  function camera(q) {
    const sheets = pages(q)
    const index = 0
    if (q.album) return '<div class="rehearsal-album">'+sheets.map((page,i) =>
      '<button onclick="rehearsal.capture('+i+')">'+pic(page.photo,'')+t('第 '+(i+1)+' 页','Page '+(i+1))+'</button>').join('')+'</div>'
    return '<div class="rehearsal-lens">'+pic(sheets[index].photo,'')+
      '<small>'+t('对准菜单，轻点快门','Frame the menu and tap the shutter')+'</small></div>'
  }
  function pickPhoto(onSelect) {
    const page = current()
    const photos = sampleDishes.filter(d => d.store === 'bay' && d.img && d.imageKind !== 'ai')
    picker.innerHTML = '<div class="between"><h2>'+t('选择照片','Choose a photo')+'</h2>'+
      ib('close',t('关闭','Close'),'picker.close()')+'</div><div class="rehearsal-photos"></div>'
    const grid = picker.querySelector('.rehearsal-photos')
    for (const d of photos) {
      const button = document.createElement('button')
      button.innerHTML = pic(d.img)
      button.setAttribute('aria-label',name(d))
      button.onclick = () => {
        picker.close()
        if (current() === page) onSelect(d.img)
      }
      grid.append(button)
    }
    picker.showModal()
  }
  function capture(index) {
    const q = current().p
    if (current().id !== 'X03' || q.busy || q.processing) return
    const sheets = pages(q)
    const page = index != null ? sheets[index] : sheets.find(p => !q.shots.some(x => x.photo === p.photo)) || sheets[0]
    if (!page) return
    const existing = q.shots.findIndex(shot => shot.photo === page.photo)
    if (existing >= 0) {
      q.album = false
      cam.select(existing)
      cam.reveal(existing)
      return toast(t('这页已拍过，已切到对应页面','Already captured. Showing that page.'))
    }
    q.shots.push({...page, rows:[]})
    q.selected = q.shots.length-1
    q.album = false
    render()
    cam.reveal(q.selected)
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches)
      document.querySelector('.capture-frame')?.animate([{opacity:.12},{opacity:1}],{duration:260})
  }
  function controls(q) {
    const n = q.shots.length
    return '<div class="capture-actions">'+
      btn(q.album ? t('返回','Back') : icon('photo')+t('相册','Album'),'current().p.album=!current().p.album;render()','photo-input capture-album')+
      (q.album ? '<span></span>' :
        '<button class="photo-input capture-camera" aria-label="'+(n?t('继续拍','Add page'):t('拍照','Take photo'))+'" onclick="rehearsal.capture()"><span></span></button>')+
      (n && !q.album ? btn(t('识别菜单','Read menu'),'mn.review()','primary read-menu') : '<span></span>')+'</div>'
  }

  // Local schematic, using the same place IDs and actions as the native map.
  function map(list, select, pinText) {
    const home = select === 'selectPin'
    const selected = home ? s.selected : select === 'journal.selectVisit' ? journal.selectedVisit() : ''
    const coords = {bay:[63,79],jumbo:[18,59],song:[35,44],coconut:[51,24],
      din:[15,23],stall:[22,83],branch:[85,32],empty:[74,12]}
    return '<div class="rehearsal-map">'+
      `<svg aria-hidden="true" viewBox="0 0 390 560" preserveAspectRatio="none">
        <defs><pattern id="blocks" width="52" height="66" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <path fill="none" stroke="#3a3d40" stroke-width="2" d="M0 0H52V66H0Z M0 30H52 M30 0V30 M18 30V66"/>
        </pattern></defs>
        <path fill="url(#blocks)" d="M0 0H390V560H0Z"/>
        <path fill="#263e35" d="M0 100Q44 135 70 104L120 147L89 211L0 176Z M328 197L390 230V311L309 248Z M140 259L195 278L173 305L126 295Z"/>
        <path fill="#1c3b4a" d="M390 324L280 372L302 410L249 439L209 411L185 437L231 476L213 495L162 470L70 552L0 516V560H390Z"/>
        <path fill="none" stroke="#1c3b4a" stroke-width="10" d="M-5 334C80 310 72 385 121 350S174 407 198 380L252 441"/>
        <g fill="none" stroke-linecap="round" stroke="#55585a" stroke-width="4">
          <path d="M-5 164L142 233L212 201L287 244L397 207 M-10 431L96 391L228 251L350 34 M40 0L93 156L111 237L243 356L390 295 M0 270L136 342L182 421L94 485"/>
          <path stroke="#646159" d="M0 111Q118 167 181 135T319 86L398 119 M11 560L133 464L212 358L330 286L394 280"/>
        </g></svg><div class="rehearsal-pins">`+
      '<span>Singapore</span>'+list.map(v => {
        const [x,y] = coords[v.id] || [50,50]
        const photo = select === 'journal.selectVisit' && v.img
        const face = photo ? '<img alt="" src="'+esc(v.img)+'"><b>'+esc(name(v))+'</b>' +
          (pinText(v).startsWith('★ ') && pinText(v) !== '★ 1' ? '<i>'+esc(pinText(v).slice(2))+'</i>' : '') : esc(pinText(v))
        return '<button data-rehearsal-pin="'+esc(v.id)+'" aria-pressed="'+(selected === v.id)+
          '" aria-label="'+esc(name(v)+' '+pinText(v))+'" style="left:'+x+'%;top:'+y+'%" onclick="'+
          esc(select+'('+arg(v.id)+')')+'">'+face+'</button>'
      }).join('')+'</div></div>'
  }
  return {populate, postMessage, camera, capture, controls, map, pickPhoto}
})() : null
