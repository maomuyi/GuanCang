function menuSample(group,number=0,subtitle='Local favourites'){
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
  ctx.fillText('S I N G A P O R E     ·     K I T C H E N',320,92)
  ctx.font = 'italic 86px Georgia'
  ctx.fillText('Menu',320,192)
  ctx.font = '23px Georgia'
  ctx.fillText(subtitle,320,242,520)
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
  ctx.fillText('SGD     /     '+(number+1),320,768)
  // Match the actual baselines painted above. Practice photos do not
  // go through Vision and never provide coordinates for a user photo.
  const lineBands=group.map((_,i)=>[(330+i*83-26)/840,(330+i*83+7)/840])
  return {photo:canvas.toDataURL('image/jpeg',.84),lines:lines.join('\n'),lineBands}
}

// The Debug host simulates camera and microphone input. Location prefers the iOS bridge.
const rehearsal = window.enjoyRehearsal === true ? (() => {
  // Shared by the six-city HTML preview and Debug --enjoy-demo. These are
  // fictional places with city-level locations and illustrated dishes only.
  function addAtlasVisits(day) {
    const item=(file,name,en)=>({name,en,qty:1,img:'images/menuitem-'+file+'.jpg',photoKind:'ai'})
    const visit=(offset,time,city,place,...items)=>({
      id:uid(),date:day(offset),time,city,country:city==='东京'?'日本':'中国',
      store:'',place,items,party:[],companions:'',photo:'',note:''
    })
    s.meals.push(
      visit(-1,'12:30','广州','榕荫茶楼',
        item('2379','虾饺','Har gow'),item('2298','叉烧肠粉','Char siu rice rolls')),
      visit(-1,'08:25','广州','西关云吞铺',
        item('2023','鲜虾云吞面','Shrimp wonton noodles')),
      visit(-51,'18:30','深圳','海风小灶',
        item('3666','潮汕蚝烙','Teochew oyster omelette'),item('2018','鲜虾腐皮卷','Crispy shrimp rolls')),
      visit(-52,'09:10','广州','榕荫茶楼',
        item('2289','流沙包','Salted egg custard buns'),item('2837','蛋挞','Egg tart')),
      visit(-59,'18:45','成都','锦里小厨',
        item('2088','麻婆豆腐','Mapo tofu'),item('2275','红油抄手','Wontons in chilli oil')),
      visit(-63,'11:35','杭州','湖畔蒸点',
        item('0587','蟹粉小笼包','Crab and pork soup dumplings')),
      visit(-70,'19:20','东京','夕凪寿司',
        item('1078','甜虾握寿司','Sweet shrimp nigiri'),item('1080','扇贝握寿司','Scallop nigiri'))
    )
    s.meals.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))
  }

  // Bootstrap once, after menus and the local journal are available. Existing
  // libraries are left intact, including deliberate deletes on later launches.
  // The recommendation, saved plan, review and menu refer to one branch.
  // Upgrade only old demo references. Never rewrite a purchased item's price.
  const riverStore='sg-jumbo-jr-058282', riverDish=riverStore+'-9a260fe3'
  function alignRiverPlan() {
    const replace=ids=>[...new Set(ids.map(id=>id==='jumbo'?riverStore:id))]
    if(s.favStores.includes('jumbo'))s.favStores=replace(s.favStores)
    for(const entry of s.lists)if(entry.stores?.includes('jumbo'))entry.stores=replace(entry.stores)
    for(const a of s.plans)if(a.store==='jumbo'&&a.wish==='jumbo-crab'&&!a.table){
      a.store=riverStore
      a.wish=riverDish
      for(const m of s.messages)if(m.p?.plan===a.id)m.p.store=riverStore
    }
  }
  function populate() {
    if (storageBlocked) return
    if (s.libraryInitialized) return alignRiverPlan()
    s.libraryInitialized = true
    if ([s.meals,s.plans,s.people,s.lists,s.favStores,s.favDishes,s.messages].some(rows=>rows.length)) return

    if(s.community?.follows?.length===0&&!s.community.posts.length&&!s.community.likes.length&&
       !Object.keys(s.community.comments).length)s.community.follows.push('lin','june')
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
        companions:person?.name || '', photo:samplePhoto(dish(ids[0])), note,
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
    if (window.enjoyAtlas === true) addAtlasVisits(day)
    s.favStores.push(riverStore,'song','coconut')
    s.favDishes.push('stall-beef','din-dumpling','branch-laksa')
    const list = {id:uid(),name:t('新加坡周末觅食','Singapore weekends'),stores:[riverStore,'coconut'],
      dishes:['din-dumpling','branch-laksa'],members:[],log:[],notes:{},owner:true,shared:false}
    s.lists.push(list)
    const plan = (offset,time,wish,person) => ({
      id:uid(), date:day(offset)+'T'+time, store:dish(wish).store, wish,
      party:[person.id], people:'', count:2, table:'', remind:false,
    })
    const dinner = plan(9,'18:30',riverDish,yu)
    s.plans.push(dinner,plan(13,'12:00','din-dumpling',lin))
    s.messages.push(
      {id:uid(),kind:'plan',name:'查看下一次晚餐安排',en:'View your dinner plans',
        route:'L03',p:{plan:dinner.id,store:dinner.store},createdAt:Date.now()-3600000,read:false},
      {id:uid(),kind:'saved',name:'周末清单里有两家想去的店',en:'Two places for the weekend',
        route:'L02',p:{list:list.id},createdAt:Date.now()-86400000,read:true}
    )
  }

  // Fictional accounts and activity exist only in the isolated rehearsal library.
  // These simulated phone snapshots do not replace menu or journal images.
  const profiles={
    tong:['桐桐下班了','Tong'],an:['南洋阿南','Ah Nan'],kai:['Kai / 走走吃吃','Kai'],
    lin:['林小满','Mandy Lin'],wei:['阿伟不加葱','Wei'],june:['June 在东边','June'],mo:['一颗麻薯','Mochi']
  }
  const albums={
    orchard:'basket noodles ginger kitchen lunch bite rice cucumber empty walk',
    toast:'toast eggs',katong:'laksa satay',river:'crab buns','gallery-lunch':'dry chicken',
    puff:'puff',beach:'nasi','sushi-stop':'sushi tempura',bridge:'soup','bedok-duck':'duck',
    'katong-satay':'skewers','pepper-rice':'pepper',rendang:'rendang','lor-mee':'lor'
  }
  const socialPhoto=slug=>'images/social-'+slug+'.jpg'
  // These staged snapshots belong to the demo library only. Never promote
  // a catalogue illustration to a guest's private photo.
  function samplePhoto(d) {
    const slug={nasi:'nasi',satay:'satay',laksa:'laksa',rendang:'rendang',dumpling:'basket',
      ribs:'soup',beef:'noodles',crab:'crab'}[d.id.split('-').at(-1)]
    return slug ? socialPhoto(slug) : ''
  }
  const photoSamples=()=>sampleDishes.filter(d=>d.store==='bay' && samplePhoto(d))
    .map(d=>({...d,img:samplePhoto(d)}))
  const feedEpoch=Date.now()
  function reviews(){
    const post=(id,who,minutes,likes,dishes,again,text,replies=[])=>({
      id,who,created:feedEpoch-minutes*60000,likes,dish:dishes[0],again,text,replies,
      photos:albums[id].split(' ').map(socialPhoto),companions:[null,...dishes.slice(1)]
    })
    return [
      post('orchard','tong',16,28,['din-dumpling','din-beef'],'yes',
        t('说好一人三个。我去拿了两碟姜丝，回来笼里只剩两个了。\n第二笼我先夹的。饭后散步，路过一排粉色组屋。','Three each, we agreed. I came back with the ginger and there were two left. I got first pick of the next basket. Spotted those pink flats on the walk afterwards.'),
        [['mo',t('第二张的面是牛肉面吗？','Beef noodles in the second photo?')],
         ['tong',t('对，红烧的。我俩分了一碗，刚好。','Yes, the braised one. We split a bowl.')],
         ['june',t('拿姜丝的人应该多分一个才对 😂','The ginger runner deserves an extra one 😂')]]),
      post('toast','lin',49,12,['sg-yakun-079027-a2720fd4','sg-yakun-079027-9e1a1dbf'],'yes',
        t('在丹戎巴葛换车，绕进来吃了份早餐。黄油还没化的时候咬下去，边上咔嚓一声。','Stopped for breakfast on my way through Tanjong Pagar. My favourite bite is the crunchy end while the butter’s still cold.'),
        [['an',t('我会留最后一条蘸半熟蛋。','I save the last strip for the eggs.')]]),
      post('katong','an',112,41,['bay-laksa','bay-satay'],'yes',
        t('第一口觉得不辣，吃到一半去买了杯冰水。豆卜里全是汤，咬的时候小心白衣服。','Mild on the first sip. Halfway through I went for ice water. Watch the tofu puffs if you’re wearing white.'),
        [['tong',t('旁边那盘沙爹怎么样？','How was the satay?')],['an',t('边上烤得有点焦，我喜欢。冷了会干。','A little char on the edges, just how I like it. Gets dry when cold.')]]),
      post('river','kai',284,86,[riverDish],'yes',
        t('四个人来吃蟹，最后争的是盘底那点酱。馒头加了一轮，白饭也没剩。','Four of us came for the crab and fought over the last spoonful of sauce. We ordered more buns and finished the rice too.'),
        [['wei',t('炸馒头还是蒸的？','Fried buns or steamed?')],['kai',t('炸的，掰开拿里面那层去蘸。','Fried. Tear them open and dip the soft side.')],
         ['lin',t('我投白饭一票。','Rice gets my vote.')],['mo',t('看到这条的时候我正在啃面包……','Reading this over a slice of plain bread…')]]),
      post('gallery-lunch','june',693,33,['sg-vo-nk-178957-236fc1e0','sg-vo-nk-178957-55faf0ac'],'yes',
        t('看完展没走出美术馆，就在楼里吃了。第一次吃干拌叻沙，开始还在等汤，后来发现酱已经裹在每根米粉上了。','Stayed in the gallery for lunch. First time trying dry laksa. I kept waiting for broth until I noticed the sauce on every strand.'),
        [['kai',t('你会选汤的还是干的？','Soup or dry next time?')],['june',t('一个人选汤的。干的适合分，能多试两道。','Soup on my own. Dry if we’re sharing a few dishes.')]]),
      post('puff','wei',1313,6,['sg-ock-238895-28ecfef6'],'',
        t('带回家才吃，皮软了点。下次就在门口解决。','By the time I got home the crust had softened. Eating it outside the shop next time.')),
      post('beach','tong',1746,57,['coconut-nasi'],'yes',
        t('参巴酱单吃我嫌甜，跟椰浆饭拌到一起就刚好。鸡腿最脆的那块皮我留到最后。','The sambal was a little sweet on its own, just right mixed into the rice. Saved the crispiest bit of chicken skin for last.'),
        [['lin',t('拌饭派握手！','Another rice mixer!')],['tong',t('连小鱼干也一起拌进去。','Anchovies and all.')]]),
      post('sushi-stop','mo',2360,19,['sg-genki-059413-9f9a17e1','sg-genki-059413-33c1af77'],'',
        t('电影开场前只剩二十分钟，两碟寿司垫了垫。虾天妇罗端上来太烫，差点没赶上片头。','Twenty minutes before the movie. Two plates of sushi, then the tempura was too hot to eat. Nearly missed the opening.'),
        [['june',t('我上次就把片头错过了。','I actually missed it last time.')]]),
      post('bridge','an',3165,24,['song-ribs'],'yes',
        t('这碗胡椒味够冲。油条蘸一下就捞，泡久了我吃不惯。','Proper pepper kick. One quick dip for the dough fritters, I can’t do soggy ones.')),
      post('bedok-duck','june',4400,38,['sg-dian-467360-56aa5b94'],'yes',
        t('爸说药材味太重，结果打包的时候特地问人家能不能多给点汁。','Dad said the herbs were too strong, then asked for extra gravy to take home.'),
        [['wei',t('拌饭用的吧哈哈','For the rice, surely?')],['june',t('猜对了，第二天还煎了个蛋。','Exactly. With a fried egg the next day.')]]),
      post('katong-satay','kai',6120,11,['branch-satay'],'',
        t('躲雨点了四串，雨停了还在用黄瓜刮碟底的花生酱。','Four skewers while we waited out the rain. Still scraping up peanut sauce with cucumber when it stopped.')),
      post('pepper-rice','wei',7520,4,['sg-pepper-538766-21edd762'],'no',
        t('酱没刹住手，最后几口有点咸。还是更喜欢隔壁的汤面。','Went overboard with the sauce and the last few bites were salty. I prefer the noodle soup next door.')),
      post('rendang','tong',9420,31,['coconut-rendang'],'yes',
        t('上回就惦记隔壁桌的仁当，这次终于点了。肉一拨就散，辣味来得挺慢。','Had my eye on the rendang at the next table last time. Finally tried it. Fork tender with a slow burn.'),
        [['kai',t('这道真得再叫碗饭。','This one needs an extra bowl of rice.')]]),
      post('lor-mee','lin',12930,15,['sg-putien-s-648886-d72da2dd'],'yes',
        t('难得跑一趟裕廊，和以前同事分了一碗卤面。聊了半天，汤都快被面吸光了。','A rare trip to Jurong. Shared lor mee with an old colleague and talked until the noodles had soaked up most of the broth.'))
    ]
  }

  const timers = new Map()
  const host=window.enjoyPreviewBar?null:window.webkit?.messageHandlers?.enjoyMedia
  let speakingSample,context,reading,priceCue=0,slowRead=false
  // Unlock only from an explicit gesture. There is no capture stream in an
  // exported review. Decoding and playback use the same lines as the app.
  function unlock(){
    if(!window.enjoyLineAudio||!window.AudioContext)return
    try{
      context||=new AudioContext()
      if(context.state==='suspended')return context.resume().catch(()=>{})
    }catch{}
  }
  window.addEventListener('pagehide',()=>{
    for(const id of timers.keys())endSample(id)
    context?.close().catch(()=>{})
    context=null
  })
  function endSample(id){
    if(reading===id){
      reading=null
      host?.postMessage({action:'speech',token:id,mode:'stop'}).catch(()=>{})
    }
    const active=timers.get(id)
    if(!active)return
    timers.delete(id)
    active.forEach(clearTimeout)
    active.cancel?.()
    if(speakingSample===id){
      speakingSample=null
      window.speechSynthesis?.cancel()
    }
  }
  async function clips(id,lines,jobs,done,slow){
    // The review builder can provide pitch-preserving takes. Slowing a
    // buffer's playbackRate alone also lowers its pitch.
    const slowBank=slow&&lines.map(line=>window.enjoyLineAudio('@slow-'+line.say))
    const prepared=slowBank&&slowBank.every(Boolean)
    const speed=slow&&!prepared?.88:1
    const bank=prepared?slowBank:lines.map(line=>window.enjoyLineAudio(line.say))
    if(bank.some(x=>!x)||context?.state!=='running')return false
    const buffers=await Promise.all(bank.map(bytes=>context.decodeAudioData(bytes)))
    if(!timers.has(id))return true
    const nodes=[]
    const gain=context.createGain()
    gain.connect(context.destination)
    let cursor=context.currentTime+.025
    const meter=setInterval(()=>{
      const now=context.currentTime
      const n=nodes.findLast(cue=>now>=cue.begin)
      if(!n||!timers.has(id))return
      const t=Math.max(0,Math.min(1,(now-n.begin)*speed/n.audio.duration))
      const samples=n.audio.getChannelData(0)
      const end=Math.round(t*samples.length)
      let sum=0
      for(let k=Math.max(0,end-600);k<end;k++)sum+=samples[k]*samples[k]
      const offset=Math.min(n.line.length-1,Math.floor(n.line.length*t))
      window.enjoySpeakingProgress?.(id,n.line.at+offset,1,Math.min(1,Math.sqrt(sum/600)*5))
    },60)
    jobs.cancel=()=>{
      clearInterval(meter)
      const now=context.currentTime
      gain.gain.setTargetAtTime(0,now,.005)
      for(const n of nodes){
        n.source.onended=null
        n.source.stop(now+.025)
      }
    }
    for(const [index,audio] of buffers.entries()){
      const source=context.createBufferSource()
      source.buffer=audio
      source.playbackRate.value=speed
      source.connect(gain)
      const line=lines[index]
      nodes.push({line,audio,source,begin:cursor})
      if(index===buffers.length-1)source.onended=done
      source.start(cursor)
      cursor+=audio.duration/speed+line.pause/1000+(slow?.085:0)
    }
    return true
  }
  async function playSample(message){
    const {token:id,text,lang,mode,lines}=message
    const slow=message.pace==='slow'
    slowRead=slow
    if(host){
      // --enjoy-demo uses scripted input, but the native output path. The
      // read command cannot obtain mic permission or enter duplex mode.
      reading=id
      return host.postMessage({...message,mode:'read'})
    }
    const synth=window.speechSynthesis
    const speaker=mode==='read'&&synth?.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(lang==='zh'?'zh':'en'))
    const jobs=[]
    timers.set(id,jobs)
    const done=()=>{
      if(!timers.has(id))return
      speakingSample=null
      endSample(id)
      window.enjoySpeech(id,'spoken')
    }
    const show=()=>{
      if(!timers.has(id))return
      window.enjoySpeech(id,'silent')
      const duration=Math.min(9200,Math.max(2800,text.length*(lang==='zh'?107:52)))
      const steps=Math.ceil(duration/130)
      for(let i=0;i<steps;i++)jobs.push(setTimeout(()=>{
        const at=Math.floor(i*text.length/steps)
        window.enjoySpeakingProgress?.(id,at,1)
      },i*duration/steps))
      jobs.push(setTimeout(done,duration))
    }
    window.enjoySpeech(id,'speakingOnly')
    if(lang==='zh'&&lines?.length&&window.enjoyLineAudio){
      try{if(await clips(id,lines,jobs,done,slow))return}catch{}
    }
    if(!timers.has(id))return
    if(!speaker)return show()
    try{
      const parts=lines?.length?lines:[{say:text,at:0,length:text.length}]
      const play=index=>{
        if(!timers.has(id))return
        const line=parts[index]
        const utterance=new SpeechSynthesisUtterance(line.say)
        utterance.voice=speaker
        utterance.lang=speaker.lang
        utterance.rate=(line.tone==='quote'?.9:line.tone==='ack'?1:.955)*(slow?.88:1)
        utterance.pitch=line.tone==='ack'?1:.98
        utterance.onboundary=e=>window.enjoySpeakingProgress?.(id,line.at+Math.floor(e.charIndex*line.length/line.say.length),1)
        utterance.onend=()=>{
          if(!timers.has(id))return
          if(index===parts.length-1)return done()
          jobs.push(setTimeout(()=>play(index+1),line.pause+(slow?85:0)))
        }
        utterance.onerror=show
        speakingSample=id
        synth.speak(utterance)
      }
      play(0)
    }catch{show()}
  }
  // These synthetic guest clips exist only in the exported review. Real
  // dictation and typed questions never play a guest recording.
  function tryPrice(tap){
    if(!window.enjoyPreviewBar)return false
    priceCue=slowRead?5:4
    try{return tap()}finally{priceCue=0}
  }
  async function simulateDinner(id,c,ready){
    const round=priceCue||(!c.follow?1:c.count===8?3:2)
    const phrases=round===4?['刚才的金额','刚才的金额，慢一点说']:
      round===5?['恢复正常语速','恢复正常语速。金额再说一遍']:
      c.append?t(['再加','再加一位'],['Add','Add another guest']):
      round===3?t(['还是六位','还是六位，时间不动','还是六位，时间不动，只说安排就好'],
        ['Actually six','Actually six, same time','Actually six, same time, skip the prices']):
      round===2?t(['改成八位','改成八位，推迟半小时'],['Make it eight','Make it eight, half an hour later']):
        t(['明晚六位','明晚六位，想去 Odette','明晚六位，想去 Odette，一位吃素',
          '明晚六位，想去 Odette，一位吃素，预算三千新币'],
          ['Dinner tomorrow for six','Dinner tomorrow for six at Odette',
          'Dinner tomorrow for six at Odette, one vegetarian',
          'Dinner tomorrow for six at Odette, one vegetarian, budget SGD 3000'])
    const jobs=[]
    timers.set(id,jobs)
    let transcript=''
    jobs.finish=()=>{
      if(!timers.has(id))return
      endSample(id)
      window.enjoySpeech(id,'final',transcript)
    }
    window.enjoySpeech(id,'listening')
    if(context&&s.lang==='zh'&&!c.append&&window.enjoyLineAudio){
      try{
        const bytes=window.enjoyLineAudio('@guest-'+round)
        const audio=await context.decodeAudioData(bytes)
        // On first use WebKit can decode the sample before the audio device
        // wakes up. Wait briefly for the same gesture, then allow silent mode.
        if(ready&&context.state==='suspended')
          await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,350))])
        if(!timers.has(id))return
        if(context.state==='running'){
          const source=context.createBufferSource()
          source.buffer=audio
          source.connect(context.destination)
          const times=[[],[.12,.4,.65,.90],[.46,.85],[.28,.6,.9],[.43,.88],[.39,.89]][round]
          const samples=audio.getChannelData(0)
          const started=context.currentTime+.045
          let index=0
          const tick=setInterval(()=>{
            if(!timers.has(id))return
            const time=context.currentTime-started
            const end=Math.min(samples.length,Math.max(0,Math.floor(time*audio.sampleRate)))
            let sum=0
            for(let k=Math.max(0,end-1400);k<end;k++)sum+=samples[k]*samples[k]
            window.enjoyVoiceLevel(id,Math.min(.96,Math.sqrt(sum/1400)*5))
            while(index<phrases.length&&time>=times[index]*audio.duration){
              transcript=phrases[index++]
              window.enjoySpeech(id,'partial',transcript)
            }
          },60)
          jobs.cancel=()=>{
            clearInterval(tick)
            source.onended=null
            source.stop()
          }
          source.onended=()=>{transcript=phrases.at(-1);jobs.finish()}
          source.start(started)
          return
        }
      }catch{}
    }
    const interval=motion.reduce.matches?520:960
    phrases.forEach((line,index)=>{
      const from=index*interval+240
      for(let k=0;k<7;k++)jobs.push(setTimeout(()=>{
        window.enjoyVoiceLevel(id,[.34,.74,.51,.86,.39,.69,.29][(index+k)%7])
      },from+k*interval*.095))
      jobs.push(setTimeout(()=>{
        transcript=line
        window.enjoySpeech(id,'partial',line)
      },from+interval*.33))
    })
    jobs.push(setTimeout(jobs.finish,phrases.length*interval+580))
  }
  async function postMessage(message) {
    if (message.action === 'discoveryLocation') return {lat:1.286, lng:103.855}
    if (message.action !== 'speech') throw Error('Unsupported rehearsal action')
    const id = message.token
    const ready=['read','start','wake'].includes(message.mode)?unlock():null
    if (message.mode==='stop')return endSample(id)
    if (message.mode==='finish')return timers.get(id)?.finish?.()
    if (message.mode==='converse'||message.mode==='read')return playSample(message)
    const c = message.context
    if(c?.intent==='host')return simulateDinner(id,c,ready)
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
    const rows = (sgGuide.menu(id) || []).filter(d => !d.kind && d.price != null)
    const items = rows.length ? rows : ['laksa','nasi','satay','rendang','tea','soup','rice','greens'].map(k => dish('bay-'+k))
    const key = rows.length ? id : 'generic'
    if (cache.has(key)) return cache.get(key)
    const sheets = []
    for (let start=0;start<items.length;start+=5) {
      const group = items.slice(start,start+5)
      sheets.push(menuSample(group,sheets.length,rows.length ? store(id).en : 'Local favourites'))
    }
    cache.set(key,sheets)
    return sheets
  }
  function camera(q) {
    const sheets = pages(q)
    const index = 0
    if (q.album) return '<div class="rehearsal-album">'+sheets.map((page,i) =>
      '<button onclick="rehearsal.capture('+i+')">'+pic(page.photo,'')+t('第 '+(i+1)+' 页','Page '+(i+1))+'</button>').join('')+'</div>'
    return '<div class="rehearsal-lens"><div class="framed-menu">'+pic(sheets[index].photo,'')+
      '<i></i><i></i><i></i><i></i></div></div>'
  }
  function pickPhoto(onSelect) {
    const page = current()
    const photos = photoSamples()
    if(page.id==='F02')Object.values(albums).join(' ').split(' ').forEach((slug,i)=>{
      const label=t('照片 ','Photo ')+(i+1)
      const img=socialPhoto(slug)
      if (!photos.some(d=>d.img===img)) photos.push({img,name:label,en:label})
    })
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
    const quick=index==null && !q.multi && !q.shots.length
    q.shots.push({...page, rows:[]})
    q.selected = q.shots.length-1
    q.album = false
    if(quick)return mn.review()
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
      (q.album ? '<span></span>' : n ? btn(t('识别菜单','Read menu'),'mn.review()','primary read-menu') : cam.modeButton(q))+'</div>'
  }

  // Local schematic, using the same place IDs and actions as the native map.
  function map(list, select, pinText) {
    const home = select === 'selectPin'
    const selected = home ? s.selected : select === 'journal.selectVisit' ? journal.selectedVisit() : ''
    const coords = {bay:[63,79],jumbo:[18,59],song:[35,44],coconut:[51,24],
      din:[15,23],stall:[22,83],branch:[85,32],empty:[74,12]}
    // The demo is a schematic. Project geocoded catalogue entries into its
    // visible area instead of stacking all new branches on one centre point.
    const mapped=list.filter(v=>v.guide && Number.isFinite(v.lat) && Number.isFinite(v.lng))
    const placed=[]
    if (mapped.length) {
      const projection=values=>{
        const min=Math.min(...values), max=Math.max(...values)
        return n=>max===min ? 50 : 13+74*(n-min)/(max-min)
      }
      const x=projection(mapped.map(v=>v.lng)), y=projection(mapped.map(v=>v.lat))
      for (const v of mapped) coords[v.id]=[x(v.lng),100-y(v.lat)]
    }
    const pins = !mapped.length ? list : [...list].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected)).filter(v=>{
      if (!coords[v.id]) return false
      const [x,y]=coords[v.id]
      // Prioritise the active pin. The complete list remains below the map.
      if (placed.some(([px,py])=>Math.abs(px-x)*innerWidth/100<88 && Math.abs(py-y)*innerHeight/100<159)) return false
      placed.push([x,y])
      return true
    })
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
      '<span>Singapore</span>'+pins.map(v => {
        const [x,y] = coords[v.id] || [50,50]
        const photo = select === 'journal.selectVisit' && v.img
        const face = photo ? '<img alt="" src="'+esc(v.img)+'"><b>'+esc(name(v))+'</b>' +
          (pinText(v).startsWith('★ ') && pinText(v) !== '★ 1' ? '<i>'+esc(pinText(v).slice(2))+'</i>' : '') : esc(pinText(v))
        return '<button data-rehearsal-pin="'+esc(v.id)+'" aria-pressed="'+(selected === v.id)+
          '" aria-label="'+esc(name(v)+' '+pinText(v))+'" style="left:'+x+'%;top:'+y+'%" onclick="'+
          esc(select+'('+arg(v.id)+')')+'">'+face+'</button>'
      }).join('')+'</div></div>'
  }
  return {populate, profiles, reviews, postMessage, camera, capture, controls, map, pickPhoto,photoSamples,tryPrice,slowRead:()=>slowRead}
})() : null
