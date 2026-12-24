// Badges are a view of the confirmed journal. Nothing to sync or migrate.
const awards=(()=>{
  const tiers=['I','II','III','IV','V','VI']
  const themes=()=>[
    ['night',t('黑金','Midnight'),'#211d19','#0a0909','#fff7e4','#e8c28b'],
    ['paper',t('象牙白','Ivory'),'#fffdf2','#ede0cc','#292116','#805023'],
    ['jade',t('松绿','Jade'),'#104b45','#031b1b','#fff4dc','#f1d493']
  ]
  function read(){
    const groups=awardRules.read()
    const all=groups.flatMap(g=>g.items), earned=all.filter(i=>i.earned)
    const feature=groups.flatMap(g=>g.items.filter(i=>i.earned).slice(-1)).slice(0,3)
    return {groups,all,earned,feature}
  }
  const unlocked=()=>new Set(read().earned.map(item=>item.id))
  function open(id='all'){
    go('S05',{awards:id})
  }
  function revisit(id=current().p.awards){
    const meal=awardRules.milestone(id)
    if(!meal)return render()
    const prior=historyV2.at(-2)
    if(prior?.id==='S03'&&prior.p.meal===meal)return back()
    go('S03',{meal,sequence:[meal]})
  }
  function examine(){
    const id=current().p.awards
    const prior=historyV2.at(-2)
    if(prior?.id==='S05'&&prior.p.awards==='all'){
      prior.y=0
      prior.p.display=id
      delete prior.p.showReverse
      return back()
    }
    go('S05',{awards:'all',display:id})
  }
  const examineKey=()=>ib('search',t('查看立体纪念币','Inspect 3D coin'),'awards.examine()')
  function celebrate(prior){
    const fresh=read().earned.filter(item=>!prior.has(item.id))
    if(!fresh.length)return
    const first=fresh.reduce((a,b)=>b.tier>a.tier?b:a)
    toast(fresh.length===1?t('点亮了「'+first.name+'」','Unlocked '+first.name):
      t('点亮了 '+fresh.length+' 枚新徽章',fresh.length+' new badges'),
      ()=>go('S05',{awards:'all',filter:'earned',display:first.id,fresh:fresh.map(i=>i.id)}),t('查看','View'))
    const firstTime=fresh.filter(x=>!s.seenAwards?.includes(x.id))
    if(firstTime.length){
      s.seenAwards=[...new Set([...(s.seenAwards||[]),...firstTime.map(x=>x.id)])]
      if(save())awardUnlock.show(firstTime)
    }
  }
  function medal(item,cls=''){
    return '<canvas width="248" height="248" class="award-medal '+cls+'" data-emblem="'+item.id+
      '" data-target="'+item.target+'" aria-hidden="true"></canvas>'
  }
  function pile(model){
    const items=model.feature.length?model.feature:model.groups.slice(0,3).map(g=>g.items[0])
    return '<span class="award-pile" data-medals="'+items.length+'">'+items.map(i=>medal(i)).join('')+'</span>'
  }
  function forMeal(meal){
    const ids=new Set()
    return awardRules.read((id,source)=>{if(source===meal)ids.add(id)})
      .flatMap(g=>g.items.filter(i=>ids.has(i.id))).sort((a,b)=>b.tier-a.tier)
  }
  function mealEntry(meal){
    const items=forMeal(meal)
    if(!items.length)return ''
    const caption=items.length===1?t('点亮「'+items[0].name+'」','Earned '+items[0].name):
      t('这餐点亮了 '+items.length+' 枚徽章',items.length+' badges from this meal')
    return btn(pile({feature:items.slice(0,3)})+'<b>'+esc(caption)+'</b>'+icon('next'),
      'awards.visitBadges()','visit-badges')
  }
  function visitBadges(){
    const meal=current().p.meal
    const prior=historyV2.at(-2)
    if(prior?.id==='S05'&&prior.p.awards&&awardRules.milestone(
      prior.p.awards==='all'?prior.p.display:prior.p.awards)===meal)return back()
    const items=forMeal(meal)
    if(!items.length)return render()
    go('S05',{awards:'all',filter:'earned',display:items[0].id,fromMeal:meal})
  }
  function entry(){
    const m=read()
    return btn('<span><b>'+t('美食成就','Dining badges')+'</b>'+
      '<small data-figure-key="award-entry" data-figure-mode="pop">'+
      (m.earned.length?t('已点亮 '+m.earned.length+' / '+m.all.length,m.earned.length+' of '+m.all.length+' unlocked'):
        t('记录第一餐，点亮徽章','Log your first meal'))+'</small></span>'+pile(m)+icon('next'),'awards.open()','award-entry'+(m.earned.length?'':' is-empty'))
  }
  function filter(key){
    current().p.filter=key
    delete current().p.display
    render(0)
  }
  function jumpTo(){
    const p=current().p
    const groups=read().groups
    choose(t('选择系列','Choose a series'),groups.map(g=>[
      g.title+'  ·  '+g.items.filter(i=>i.earned).length+' / '+g.items.length,()=>{
        p.filter='all'
        render()
        const target=document.getElementById('aw-'+g.id)
        if(target){
          target.scrollIntoView({block:'start',behavior:motion.reduce.matches?'instant':'smooth'})
          target.querySelector('button')?.focus({preventScroll:true})
        }
      }
    ]))
  }
  function tile(i,isNew,compact){
    const progress=i.earned?t('已点亮','Unlocked'):i.value+' / '+i.target
    return '<button type="button" class="award-tile" data-award="'+i.id+'" data-earned="'+i.earned+
      '" onclick="awards.open(\''+i.id+'\')" aria-label="'+esc([i.name,i.rule,progress].join(' · '))+'">'+
      '<span class="award-pin">'+medal(i)+(i.earned?(isNew?'<i>'+t('新','New')+'</i>':''):'<i>'+icon('lock')+'</i>')+'</span>'+
      '<b>'+esc(i.name)+'</b><span class="award-tally" data-figure-mode="count" data-figure-key="tier-'+i.id+'">'+
      (i.earned?(compact&&i.date?i.date.replaceAll('-','.'):icon('check')+progress):progress)+'</span></button>'
  }
  function cabinet(p,m){
    const selected=p.filter || 'all'
    const newly=new Set(Array.isArray(p.fresh)?p.fresh:[])
    const tabs=[['all',t('全部','All')],['earned',t('已点亮','Earned')],['next',t('下一枚','Up next')]]
    const controls='<div class="award-controls"><div class="seg" role="group" aria-label="'+t('徽章筛选','Filter badges')+'">'+
      tabs.map(([key,label])=>'<button aria-pressed="'+(key===selected)+'" class="'+(key===selected?'on':'')+
        '" onclick="awards.filter(\''+key+'\')">'+label+'</button>').join('')+'</div>'+
      ib('rows',t('选择系列','Choose a series'),'awards.jumpTo()')+'</div>'
    const section=(id,title,items,value)=>'<section id="aw-'+id+'" class="award-series"><header><h2>'+
      esc(title)+'</h2><span>'+esc(value)+'</span></header><div class="award-grid">'+
      items.map(i=>tile(i,newly.has(i.id),selected==='earned')).join('')+'</div></section>'
    const next=m.groups.map(g=>g.items.find(i=>!i.earned)).filter(Boolean).sort((a,b)=>b.value/b.target-a.value/a.target)
    const highlights=p.fromMeal?new Set(forMeal(p.fromMeal).map(i=>i.id)):newly
    const byDate=m.earned.slice().sort((a,b)=>Number(highlights.has(b.id))-Number(highlights.has(a.id)) || b.date.localeCompare(a.date))
    const earned=p.fromMeal&&highlights.size?byDate.slice(highlights.size):byDate
    const list=selected==='earned'?
      ((p.fromMeal&&highlights.size?section('visit',t('这餐点亮','From this meal'),byDate.slice(0,highlights.size),highlights.size):'')+
        (earned.length?section('earned',t('点亮时间','By date'),earned,earned.length):'')):
      selected==='next'?
      (next.length?section('next',t('最接近的目标','Within reach'),next,''):''):
      m.groups.map(g=>section(g.id,g.title,g.items,g.items.filter(i=>i.earned).length+' / '+g.items.length)).join('')
    const hero=awardStage.view(p,m,next,byDate,medal)
    return title(t('美食成就','Dining badges'),ib('info',t('点亮规则','How it works'),'awards.info()'))+
      '<div class="award-album">'+hero+controls+
      (list || '<p class="award-empty">'+(selected==='next'?t('所有徽章都点亮了','All badges unlocked'):
        t('记下第一顿饭，就能点亮第一枚徽章。','Log a meal to earn your first badge.'))+'</p>')+'</div>'
  }
  function info(){
    const notes=[
      t('轻点翻面，左右拨动旋转。按住再松手，看图案压上币面。用放大镜细看刻纹。','Tap to flip, flick to spin or hold and release to replay the strike. Use the loupe to inspect the engraving.'),
      t('只统计已保存的用餐记录。补记、编辑或删除后，徽章会随记录更新。','Only saved meals count. Adding, editing or deleting an entry updates your badges.'),
      t('同一家分店只算一个点位，去几次就算几餐。','Each branch counts as one place. Each visit counts as a meal.'),
      t('单桌人数含自己，取一餐的最高人数。与人同餐一次，聚餐就加一次。','Party size is the largest table including you. Each meal with others counts once as a shared meal.'),
      t('点亮的徽章可以存成图片。分享图不含姓名、店址、实付和手记。','Save earned badges as images. Cards exclude names, addresses, payments and notes.')
    ]
    journey.sheet(t('点亮规则','How it works'),'<div class="task-body">'+notes.map(n=>'<p>'+n+'</p>').join('')+'</div>','award-info',()=>{})
  }
  function locked(i,g){
    return title(t('徽章详情','Badge details'),examineKey())+
      '<section class="award-locked"><span class="award-pin">'+medal(i)+'<i>'+icon('lock')+'</i></span>'+
      '<span>'+g.title+' · '+tiers[i.tier-1]+'</span><h1>'+i.name+'</h1><p>'+i.rule+'</p>'+
      '<progress value="'+i.value+'" max="'+i.target+'" aria-label="'+esc(i.rule)+'"></progress>'+
      '<b data-figure-key="award-progress" data-figure-mode="count" data-figure-enter>'+i.value+' / '+i.target+'</b>'+
      btn(icon('plus')+t('记一顿','Log a meal'),"go('S02')",'primary')+'</section>'
  }
  function page(p){
    const m=read()
    if(p.awards==='orbit')return badgeOrbit.page(p,m)
    const i=m.all.find(i=>i.id===p.awards), group=i&&m.groups.find(g=>g.id===i.series)
    if(i&&!i.earned)return locked(i,group)
    if(!i && (p.awards!=='collection'||!m.earned.length))return cabinet(p,m)
    const caption=i?[i.name,i.rule].join(' · '):t('已点亮 '+m.earned.length+' 枚美食徽章',m.earned.length+' dining badges earned')
    return title(i?t('徽章详情','Badge details'):t('我的成就卡','My badge card'),i?examineKey():'')+
      '<section class="award-print"><div class="award-print-view"><canvas width="1080" height="1440" role="img" aria-label="'+esc(caption)+'"></canvas></div>'+
      '<div class="award-actions"><div class="award-themes" role="group" aria-label="'+t('卡片底色','Card colour')+'">'+
      themes().map(([key,label,color])=>'<button type="button" aria-pressed="'+((p.theme || 'night')===key)+
        '" aria-label="'+label+'" title="'+label+'" onclick="awards.theme(\''+key+'\')" style="--swatch:'+color+'"><i></i></button>').join('')+'</div>'+
      (i?(i.date?btn('<span>'+t(i.date+' 点亮 · ','Unlocked '+i.date+' · ')+'</span>'+t('回看这餐','View meal')+icon('next'),'awards.revisit()','award-customize award-revisit'):''):
        btn(icon('edit')+t('更换展示徽章','Choose badges'),'awards.customize()','plain award-customize'))+
      '<div class="award-buttons">'+btn(icon('download')+t('保存图片','Save image'),"awards.send('save')",'award-save')+
      btn(icon('share')+t('分享','Share'),"awards.send('share')",'primary award-share')+'</div></div></section>'
  }
  function theme(key){
    if(current().p.theme===key)return
    current().p.theme=key
    render()
  }
  function selection(p,m){
    const picked=Array.isArray(p.picked)?p.picked.map(id=>m.earned.find(i=>i.id===id)).filter(Boolean).slice(0,3):[]
    return picked.length?picked:m.feature
  }
  function customize(){
    const p=current().p,m=read()
    const picked=selection(p,m).map(i=>i.id)
    const body='<div class="task-body"><div class="award-grid">'+m.earned.map(i=>
      '<button type="button" data-pick="'+i.id+'"><span class="award-pin">'+medal(i)+'<i></i></span>'+esc(i.name)+'</button>'
    ).join('')+'</div></div><footer><span role="status"></span><button class="primary">'+t('完成','Done')+'</button></footer>'
    journey.sheet(t('选 1 至 3 枚徽章','Choose 1–3 badges'),body,'award-picker',panel=>{
      const done=panel.querySelector('footer button')
      const update=()=>{
        done.disabled=!picked.length
        for(const b of panel.querySelectorAll('[data-pick]')){
          const n=picked.indexOf(b.dataset.pick)
          b.setAttribute('aria-pressed',n>=0)
          b.querySelector('i').textContent=n<0?'':n+1
        }
        figures.write(panel.querySelector('footer span'),t('已选 '+picked.length+' / 3',picked.length+' / 3 selected'),'pop')
      }
      drawMedals(panel)
      update()
      panel.onclick=event=>{
        const button=event.target.closest('[data-pick]')
        if(!button)return
        const id=button.dataset.pick, n=picked.indexOf(id)
        if(n>=0)picked.splice(n,1)
        else if(picked.length<3)picked.push(id)
        else{
          panel.querySelector('footer span').textContent=t('请先取消一枚','Deselect one first')
          return
        }
        update()
      }
      done.onclick=()=>{
        if(!picked.length || current().p!==p)return
        picker.close()
        p.picked=picked
        render()
      }
    })
  }
  // The preview and export use the same canvas. Recheck its content before
  // sharing in case a journal edit or sync changed the displayed milestones.
  const prints=new WeakMap()
  function cardData(p){
    const m=read()
    const i=m.earned.find(i=>i.id===p.awards)
    if(i)return {id:i.id,title:i.name,rule:i.rule,series:m.groups.find(g=>g.id===i.series).title,feature:[i]}
    if(p.awards==='collection' && m.earned.length){
      const stats=m.groups.slice(0,3).map(g=>g.value)
      return {id:'collection',title:t('我的美食成就','My dining badges'),
        rule:t('已点亮 '+m.earned.length+' 枚徽章',m.earned.length+' badges earned'),feature:selection(p,m),stats}
    }
  }
  let thumbnails,batch
  function stamp(canvas){
    if(!canvas.isConnected||canvas.painted===canvas.dataset.emblem)return
    const [series,level]=canvas.dataset.emblem.split('-')
    const d=canvas.closest('.award-locked')?512:248
    canvas.width=canvas.height=d
    awardArt.draw(canvas.getContext('2d'),{series,tier:+level,target:+canvas.dataset.target},d/2,d/2,d*.49)
    canvas.painted=canvas.dataset.emblem
  }
  function drawMedals(root){
    const shelf=root.id==='app'&&root.querySelector('.badge-stage')
    if(shelf){
      const queue=new Set()
      const paintBatch=()=>{
        batch=0
        const start=performance.now()
        for(const canvas of queue){
          queue.delete(canvas)
          thumbnails.unobserve(canvas)
          stamp(canvas)
          if(performance.now()-start>5)break
        }
        if(queue.size)batch=requestAnimationFrame(paintBatch)
      }
      thumbnails=new IntersectionObserver((entries,observer)=>{
        if(thumbnails!==observer)return
        for(const {target,isIntersecting} of entries){
          if(isIntersecting)queue.add(target)
          else queue.delete(target)
        }
        if(queue.size&&!batch)batch=requestAnimationFrame(paintBatch)
      },{rootMargin:'220px'})
    }
    for(const canvas of root.querySelectorAll('canvas[data-emblem]')){
      if(canvas.painted===canvas.dataset.emblem)continue
      if(shelf)thumbnails.observe(canvas)
      else stamp(canvas)
    }
  }
  function paint(){
    cancelAnimationFrame(batch)
    batch=0
    thumbnails?.disconnect()
    thumbnails=null
    awardUnlock.clear()
    awardStage.sync()
    badgeOrbit.sync()
    awardFoil.sync()
    const id=current().id
    if(id!=='M01' && id!=='S03' && !(id==='S05' && current().p.awards))return
    drawMedals(document.querySelector('#app'))
    const preview=document.querySelector('#app .award-print canvas')
    if(!preview)return
    const p=current().p, data=cardData(p)
    if(!data)return
    drawPrint(preview,data,p.theme)
    prints.set(preview,JSON.stringify(data))
  }
  async function send(kind){
    const preview=document.querySelector('#app .award-print canvas')
    if(!preview)return
    const data=cardData(current().p)
    if(!data || prints.get(preview)!==JSON.stringify(data)){
      render()
      return toast(t('记录已更新，请重新查看','Meals changed. Check the updated card.'))
    }
    const buttons=preview.closest('section').querySelectorAll('button')
    buttons.forEach(button=>button.disabled=true)
    try{
      const jpeg=preview.toDataURL('image/jpeg',.94)
      await awardExport.send(kind,{jpeg,title:'ENJOY · '+data.title,text:'ENJOY · '+data.title+' · '+data.rule,filename:'ENJOY-'+data.id+'.jpg'})
    }catch{
      toast(t('图片生成失败，请重试','Could not create the image. Try again.'))
    }finally{
      buttons.forEach(button=>button.disabled=false)
    }
  }
  function drawPrint(canvas,data,theme){
    const c=canvas.getContext('2d')
    const {ramp,draw}=awardArt
    const [, ,top,bottom,ink,trim]=themes().find(x=>x[0]===theme) || themes()[0]
    c.fillStyle=ramp(c.createLinearGradient(80,0,530,1510),[top,bottom])
    c.fillRect(0,0,1080,1440)
    // Fine paper tooth and a blind double rule. Noise is seeded so an
    // unchanged selection always reproduces the exact same printed card.
    const paper=document.createElement('canvas')
    paper.width=paper.height=307
    const g=paper.getContext('2d'),grain=g.createImageData(307,307)
    let state=873201
    for(let k=0;k<grain.data.length;k+=4){
      state=Math.imul(1664525,state)+1013904223|0
      grain.data[k]=grain.data[k+1]=grain.data[k+2]=state<0?255:0
      grain.data[k+3]=(state>>>20)%14
    }
    g.putImageData(grain,0,0)
    c.fillStyle=c.createPattern(paper,'repeat')
    c.fillRect(0,0,1080,1440)
    c.lineWidth=2;c.strokeStyle=trim+'87';c.strokeRect(39,39,1002,1362)
    c.lineWidth=1;c.strokeStyle=trim+'57';c.strokeRect(50,50,980,1340)
    const text=(str,y,size,color=ink,weight=600,serif=false,x=540,max=900)=>{
      c.fillStyle=color
      c.textAlign='center'
      c.font=weight+' '+size+'px '+(serif?'Georgia, "Songti SC", serif':'-apple-system, "Helvetica Neue", sans-serif')
      c.fillText(str,x,y,max)
    }
    text('E N J O Y',157,50,ink,600,true)
    const middle=data.stats?518:564
    // Engine-turned linework sits underneath the struck metal.
    c.save();c.translate(540,middle)
    const base=data.stats?275:329
    c.lineWidth=1.25
    for(let i=0;i<26;i++){
      c.strokeStyle=trim+(i%5===0?'85':'58')
      c.beginPath()
      for(let n=0;n<=896;n++){
        const a=n*Math.PI/448
        const r=base+i*.8+18*Math.cos(a*42+i*.23)
        c.lineTo(r*Math.cos(a),r*Math.sin(a))
      }
      c.closePath();c.stroke()
    }
    c.restore()
    const stack=data.feature
    const layer=(item,x,y,size)=>{
      c.save();c.shadowColor='#0d0702ab';c.shadowOffsetX=10;c.shadowOffsetY=24;c.shadowBlur=34
      c.fillStyle='#201506';c.beginPath();c.arc(x,y+5,size*.969,0,Math.PI*2);c.fill()
      c.shadowBlur=8;c.shadowOffsetX=1;c.shadowOffsetY=6;c.fill()
      c.restore();draw(c,item,x,y,size)
    }
    if(stack.length===3){
      layer(stack[1],279,middle-44,185);layer(stack[2],801,middle-44,185)
      layer(stack[0],540,middle+34,245)
    }else if(stack.length===2){
      layer(stack[1],720,middle-36,222);layer(stack[0],364,middle+32,240)
    }else layer(stack[0],540,middle,data.stats?281:323)
    if(data.stats){
      text(data.title,924,80)
      text(data.rule,1016,45,trim,500)
      c.fillStyle=trim+'6e';c.fillRect(115,1094,850,2)
      const labels=[t('到访门店','Places'),t('累计用餐','Meals'),t('最多同桌','Largest party')]
      data.stats.forEach((v,n)=>{
        text(n===2&&!v?'–':v+t([' 家',' 餐',' 人'][n],''),1217,68,ink,500,true,258+282*n,250)
        text(labels[n],1291,36,trim,500,false,258+282*n,270)
      })
    }else{
      text(data.series+'   ·   '+tiers[stack[0].tier-1],1015,40,trim,550)
      text(data.title,1140,94,ink,650,true)
      text(data.rule,1236,44,ink,450)
      c.fillStyle=trim+'85';c.fillRect(330,1326,170,2);c.fillRect(580,1326,170,2)
      c.save();c.translate(540,1327);c.rotate(Math.PI/4);c.fillRect(-8,-8,16,16);c.restore()
    }
  }
  return {open,revisit,examine,mealEntry,visitBadges,unlocked,celebrate,entry,page,paint,filter,jumpTo,theme,send,info,customize}
})()
