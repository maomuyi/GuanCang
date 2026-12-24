// Each reply is one editable proposal. Only the visible proposal can be
// applied. Previous turns are read-only until the host explicitly resumes one.
const advisorView=(()=>{
  const {get,text,cost,stars}=guides
  const {alert:warning,meal,fmt,conflict}=advisor
  const label=()=>({
    enquiry:t('拟询位信息','Draft enquiry'),children:t('儿童入席','Children'),menus:t('选哪份菜单','Menu choice'),room:t('包间','Private rooms'),diet:t('饮食限制','Dietary needs'),
    dress:t('怎么穿','Dress code'),wine:t('自带酒水','Corkage'),cancel:t('退改条件','Cancellations'),
    bill:t('算餐费','Menu costs'),place:t('地址','Address'),book:t('订位要求','Reservations'),
    compare:t('比较餐厅','Compare venues')
  })
  const action=(cmd,content,css='',id='',aria='')=>'<button type="button" data-cmd="'+cmd+'" class="'+css+
    '" data-value-id="'+esc(id)+'"'+(aria?' aria-label="'+esc(aria)+'"':'')+'>'+content+'</button>'
  const service=i=>i.service==='unlisted'?t('时段待确认','Check time'):i.service==='lunch'?t('午餐','Lunch'):t('晚餐','Dinner')
  function summaryParts(i,full){
    const date=i.stamp?planDay(i.stamp):''
    const day=date===t('今天','Today')||date===t('明天','Tomorrow')?date:
      i.stamp?reservation.dateLabel(i.stamp.slice(0,10)):''
    // The planner proposes a clock time for a service. Only use an exact
    // time as the heading when the guest actually chose one.
    const when=i.service==='dinner'&&day===t('明天','Tomorrow')?t('明晚','Tomorrow evening'):
      i.service==='dinner'&&day===t('今天','Today')?t('今晚','Tonight'):day+t('',' ')+service(i)
    const time=!i.stamp?service(i):i.suggested&&!i.inferredDay?when:
      [day,i.stamp.slice(11,16),i.suggested?t('暂定','proposed'):''].filter(Boolean).join(' ')
    const guest=i.vegCount?t(i.vegCount+' 位'+(i.vegan?'纯素':'素食'),i.vegCount+(i.vegan?' vegan':' vegetarian')):''
    return [i.dateIssue?t('日期待确认','Check date'):time,i.confirmCount?t('人数待确认','Check party size'):partyText(i.count),guest,
      i.children?t('含 '+i.children+' 名儿童',i.children===1?'1 child':i.children+' children'):'',i.vegan&&!guest?t('纯素','Vegan'):'',
      i.room?t('包间','Private room'):i.quiet?t('安静','Quiet'):'',
      full&&i.room&&i.quiet?t('安静','Quiet'):'',full&&i.restriction,
      full&&i.amount?(i.amountCurrency==='SGD'||!i.amountCurrency?fmt(i.amount):money(i.amount,i.amountCurrency,true))+(i.per?t(' / 位',' each'):''):'']
  }
  const summary=(i,full=false)=>summaryParts(i,full).filter(Boolean).join(' · ')
  // Keep all dates, venue names and the accessible/history copy plain. Only
  // the time, party and vegetarian count change in the editable brief.
  function liveSummary(i){
    const [time,party,veg,children,...rest]=summaryParts(i,false)
    const people=(line,key)=>esc(line).replace(/^\d+/,'<span data-motion-key="brief-'+key+'" data-figure-mode="slide">$&</span>')
    const field=(key,txt)=>txt?'<span class="advice-value" data-field-key="'+key+'">'+txt+'</span>':''
    return [field('time',esc(time).replace(/\d{2}:\d{2}/,'<span data-motion-key="brief-time" data-figure-mode="blur">$&</span>')),
      field('party',people(party,'party')),field('veg',people(veg,'veg')),field('children',esc(children)),...rest.filter(Boolean).map(esc)].filter(Boolean).join(' · ')
  }
  // A budget sentence can wrap. Keep the transition confined to the price.
  const amountText=line=>esc(line).replace(/S\$\d+(?:\.\d+)?/,'<span data-figure-mode="slide">$&</span>')
  function cue(text){
    const key=/^\d{2}:\d{2}$/.test(text)?'time':/^\d+ (人|guest)/.test(text)?'party':
      /^\d+ (位|veg)/.test(text)?'veg':/^(S?\$|[A-Z]{3} )\d/.test(text)?'budget':''
    const mode=key==='time'?'blur':'slide'
    return '<span'+(key?' data-motion-key="cue-'+key+'" data-figure-mode="'+mode+'"':'')+'>'+esc(text)+'</span>'
  }
  function changes(before,next){
    const parts=[]
    if(before.stamp!==next.stamp)parts.push(reservation.dateLabel(next.stamp.slice(0,10))+' '+next.stamp.slice(11,16))
    if(before.count!==next.count)parts.push(partyText(next.count))
    if(before.vegCount!==next.vegCount)parts.push(next.vegCount?t(next.vegCount+' 位素食',next.vegCount+' vegetarian'):t('取消素食','No vegetarian requests'))
    if(+before.amount!==+next.amount&&(+before.amount||+next.amount)||!!before.per!==!!next.per)
      parts.push(next.amount?(next.per?t('每位 ','Each '):t('整桌 ','Total '))+
        (next.amountCurrency==='SGD'?fmt(next.amount):money(next.amount,next.amountCurrency,true)):t('不设预算','No budget'))
    return parts.length?t('改为 ','Changed to ')+parts.join(' · '):t('调整用餐偏好','Updated preferences')
  }
  function cover(g,compact=false){
    const subtitle=[stars(g),text(g.area)].join(' · ')
    return action('details','<img src="'+g.image+'" alt="">'+
      '<span><b>'+esc(g.name)+'</b>'+(compact?'':'<em>'+esc(subtitle)+'</em>')+'</span>'+
      (compact?'':icon('next')),'advice-picture',g.id,t('查看 ','View ')+g.name)
  }
  function breakdown(q,{jump=false}={}){
    return q.rows.map(({d,qty})=>{
      const content='<span>'+esc(guides.label(d))+(guides.isVeg(d)?'<em>'+t('素食','Vegetarian')+'</em>':'')+
        '</span><b><span data-figure-mode="blur">'+esc(fmt(d.price))+'</span> × <span data-figure-mode="slide">'+qty+'</span></b>'
      return jump?action('menu',content+icon('next'),'estimate-row',d.id):
        '<div class="estimate-row">'+content+'</div>'
    }).join('')
  }
  function amount(g,i,q,delta='',compact=false){
    if(i.service==='unlisted')return ''
    const note=advisor.budget(i,q?.amount)
    const underBudget=q&&i.amount&&advisor.limit(i)>q.amount
    const disclaimer=i.room?t('常规菜单参考 · 包间另询','Standard menus · Check room price separately'):
      i.vegan||i.veg&&g.key!=='gallery'?t('常规价格参考 · 饮食调整另询','Standard prices · Check dietary arrangements'):
      t('未含服务费、消费税及酒水','Excl. service, GST & drinks')
    const items=q?breakdown(q,{jump:true}):''
    const total=q?'<span>'+(q.children?t('成人小计','Adult subtotal'):t('菜单小计','Menu subtotal'))+'</span><strong data-value data-figure-key="advice-total-'+esc(g.id)+'">'+esc(cost({price:q.amount}))+'</strong>':''
    const lines=compact?'<details class="estimate-fold"><summary class="estimate-total">'+total+icon('next')+'</summary>'+items+'</details>':
      items+'<div class="estimate-total">'+total+'</div>'
    return (q?'<section class="estimate">'+lines+delta+
      (underBudget&&!i.room&&!i.vegan&&(!i.veg||g.key==='gallery')?'':'<small>'+esc(disclaimer)+'</small>')+'</section>':
      '<div class="enquire-cost">'+t('整桌报价及余位需向餐厅确认','Check table price and availability directly')+'</div>')+
      (note?'<div class="advice-alert'+(underBudget?' advice-budget':'')+'">'+amountText(note)+'</div>':'')
  }
  const choose=(g,apply)=>action('plan',apply?t('应用到这餐','Apply to plan'):t('安排用餐','Plan a visit'),
    'advice-primary glass-touch',g.id)
  const more=()=>action('more',icon('more')+t('更多','More'),'advice-more')
  function proposal(data,origin,previous){
    const {intent:i,focus,invalid,kind,quote:q,answer}=data
    const g=get(focus)
    const mixed=g?.key==='gallery'&&q?.mixed&&!i.vegan
    const explained=mixed&&!data.delta&&!data.unrecognised&&(!kind&&!i.room||kind==='bill')
    const issue=g&&warning(g,i,explained)
    const apply=origin===focus
    const compact=previous?.focus===focus&&q&&q.amount===previous.quote?.amount&&q.menu===previous.quote.menu&&
      i.count===previous.intent.count&&i.vegCount===previous.intent.vegCount&&i.service===previous.intent.service&&
      ['dress','wine','book','cancel','children','place','diet','minimum','enquiry'].includes(kind)
    const pricing=kind==='bill'&&q&&!invalid&&!data.unrecognised&&!data.delta&&!data.missingIndex
    const fact=(explained||pricing&&q.mixed)&&!data.reconfirmed&&!data.missingIndex?
      t('同桌选两种套餐，需先向餐厅确认。','Check whether the table can mix both menus.'):
      pricing&&q.children?t('按 '+(i.count-i.children)+' 位成人估算，儿童费用待确认。','Adult menus only. Child pricing pending.'):
      pricing?t('按 '+i.count+' 位同选这份菜单估算。','Assuming '+i.count+' on the same menu.'):answer
    return (g&&!i.dateIssue?cover(g):'')+'<div class="advice-answer">'+
      '<div class="advice-reason'+(invalid?' advice-alert':'')+'">'+esc(fact)+'</div>'+
      (g&&!invalid?amount(g,i,q,consultation.signature(data,previous),compact):'')+
      (issue&&!invalid?'<div class="advice-alert">'+esc(issue)+'</div>':'')+'</div>'+
      '<div class="advice-actions">'+
        (g&&!invalid?(kind==='enquiry'?action('enquiry',t('查看询位草稿','Review enquiry'),'advice-primary glass-touch'):choose(g,apply)):action('edit',t('调整条件','Edit request'),'advice-primary glass-touch'))+
        more()+'</div>'
  }
  function pair(data){
    const i=data.intent,rows=data.compare.map(id=>{
      const g=get(id),problem=conflict(g,i)
      const q=!problem&&meal(g,i)
      return {g,q,problem}
    })
    const row=(title,describe,css='')=>'<div class="paired-line '+css+'">'+
      (title?'<h4>'+title+'</h4>':'')+rows.map(x=>'<div>'+describe(x)+'</div>').join('')+'</div>'
    const priced=rows.every(x=>x.q)
    const diff=priced&&Math.abs(rows[0].q.amount-rows[1].q.amount)
    const why=diff?t(rows[rows[0].q.amount>rows[1].q.amount?1:0].g.name+' 的菜单小计低 '+fmt(diff)+'。','The menu at '+
      rows[rows[0].q.amount>rows[1].q.amount?1:0].g.name+' is '+fmt(diff)+' less.'):
      i.room?t('先核对包间人数和最低消费。','Check the room size and minimum spend.'):
      t('先看人数、菜单和订位限制。','Compare menus, capacity and booking terms.')
    return '<section class="advice-pair">'+row('',({g})=>cover(g,true),'paired-images')+
      row(service(i)+' · <span data-figure-mode="slide">'+partyText(i.count)+'</span>',({q,problem})=>problem?t('条件不符','Not suitable'):q?
        '<b>'+esc(cost({price:q.amount}))+'</b><small>'+esc(q.rows.map(({d})=>guides.label(d)).join(' + '))+'</small>':
        '<b>'+t('需询价','Enquire')+'</b>','paired-price')+
      row(i.room?t('私人包间','Private dining'):t('席间安排','At the table'),({g,problem})=>esc(problem||advisor.why(g,i)))+
      (i.veg||i.vegan||i.restriction?row(t('需核实','Check first'),({g,problem})=>esc(problem||warning(g,i)||text(g.tag))):'')+
      '<div class="paired-summary">'+amountText(why)+(priced||rows.some(x=>x.q)?t('未含税费、酒水及包间费用。',' Excl. service, tax, drinks and room fees.'):'')+'</div>'+
      row('',({g,problem})=>action('focus',(problem?t('查看限制','Restrictions'):t('选这家','Choose'))+icon('next'),
        'advice-secondary glass-touch',g.id,(problem?t('查看限制','Restrictions at '):t('选择 ','Choose '))+g.name),'paired-actions')+'</section>'
  }
  function alternatives(data,folded=false){
    const others=data.ids.filter(id=>id!==data.focus&&!data.compare.includes(id))
    if(!others.length)return ''
    const venues=others.map(id=>{
        const g=get(id),q=meal(g,data.intent)
        return action('focus','<img src="'+g.image+'" alt=""><span><b>'+esc(g.name)+'</b><small>'+
          esc(text(g.area))+'</small></span><em data-figure-key="alternative-'+esc(id)+'" data-figure-mode="slide">'+esc(q?cost({price:q.amount}):fmt(null))+'</em>'+icon('next'),'advice-alternative',id)
      }).join('')
    if(folded)return '<details class="advice-other"><summary>'+t('其他餐厅','Other restaurants')+icon('next')+'</summary>'+venues+'</details>'
    return '<section class="advice-other"><h3>'+t('其他选择','Also consider')+'</h3>'+venues+'</section>'
  }
  // A named restaurant gets a focused answer. Open-ended searches still
  // show the other matches in the conversation, in their original order.
  const focused=data=>data.focus&&data.locked&&!data.invalid&&!data.compare.length
  function options(data,entries,select){
    const {kind,focus,ids,intent:i,quote:q,invalid}=data
    const g=get(focus),other=ids.find(id=>id!==focus)
    const labels=label(),single=g&&!data.compare.length&&!invalid
    const option=(cmd,glyph,title,id='',hint='')=>action(cmd,icon(glyph)+'<span>'+esc(title)+'</span>'+
      (hint?'<small>'+esc(hint)+'</small>':'')+icon('next'),'advice-option',id)
    const rows=[]
    if(single&&kind!=='enquiry')rows.push(option('enquiry','edit',labels.enquiry))
    if(single&&q){
      const next=advisor.switchService(data,entries)
      if(next){
        const target=next.intent.service
        rows.push(option('service','clock',target==='lunch'?t('换成午餐','Switch to lunch'):t('换成晚餐','Switch to dinner'),
          target,cost({price:next.quote.amount})))
      }
      for(const d of advisor.menuOptions(g,i)){
        if(d.id!==q.menu)rows.push(option('changeMenu','list',t('换成 ','Try ')+guides.label(d),d.id))
      }
    }
    if(other&&!data.compare.length)rows.push(invalid?option('focus','replace',t('换一家','Another venue'),other):
      option('compare','compare',t('对比餐厅','Compare venues'),other,get(other).name))
    if(i.room)rows.push(option('loosen','replace',t('不限定包间','Any table'),'room'))
    if(!focus)rows.push(option('loosen','replace',t('菜系不限','Any cuisine'),'cuisine'))
    const keys=i.room?['book','wine','dress','diet','place','cancel']:['dress','wine','book','diet','place','cancel']
    const questions=g?'<h3>'+t('继续问','Ask about')+'</h3><div class="advisor-questions">'+
      keys.filter(k=>k!==kind).map(k=>action('ask',labels[k],'',k)).join('')+'</div>':''
    const body='<div class="task-body">'+rows.join('')+questions+(focused(data)?alternatives(data,true):'')+'</div>'
    journey.sheet(g?.name||t('更多选择','More options'),body,'advisor-options',panel=>{
      panel.onclick=e=>{
        const button=e.target.closest('button[data-cmd]')
        if(!button||!picker.open)return
        picker.close()
        select(button)
      }
    },t('关闭','Close'),assistant)
  }
  function composing(stage,q){
    const area=stage.querySelector('.draft-reading')
    if(!area||area.lastText===q)return
    area.lastText=q
    if(!q){
      area.replaceChildren()
      area.lastHTML=''
    }
    const {g,cues}=advisor.draft(q)||{cues:[]}
    const hero=stage.querySelector('.advisor-art')
    const src=g?.image||''
    if(hero.dataset.image!==src){
      hero.dataset.image=src
      hero.querySelector('img')?.remove()
      if(src){
        const image=document.createElement('img')
        image.alt=''
        image.src=src
        hero.append(image)
        reservation.play(image,[{opacity:.65},{opacity:1}],350)
      }
    }
    if(!q)return
    const name=g?.name||'ENJOY'
    const summary=cues.map(cue).join('')
    const html='<b>'+esc(name)+'</b><div>'+summary+'</div>'
    if(area.lastHTML===html)return
    area.lastHTML=html
    motion.sync(area,html,{track:false})
  }
  function render(entry,previous,origin){
    const data=entry.advice,i=data.intent
    return '<section class="advice-view" data-motion-key="'+esc(data.compare.length?'compare-'+data.compare.join('-'):'proposal-'+data.focus)+'">'+
      '<div class="advice-request">'+
        action('edit','<span>'+liveSummary(i)+'</span>'+icon('edit'),'advice-brief','',t('调整用餐条件','Edit request')+' '+summary(i,true))+
        (previous?action('undo',icon('restore'),'advice-undo','',t('撤回上次调整','Undo last change')):'')+
        action('history',icon('history'),'advice-history','',t('对话记录','Conversation history'))+'</div>'+
      (previous&&previous.focus===data.focus&&!data.invalid&&!previous.invalid&&previous.intent.day&&i.day&&previous.intent.day!==i.day?
        '<div class="date-change" role="status">'+esc(reservation.dateLabel(previous.intent.day))+
        ' → '+esc(reservation.dateLabel(i.day))+'</div>':'')+
      (entry.note?'<div class="advice-alert">'+esc(entry.note)+'</div>':'')+
      (data.compare.length===2?pair(data)+more():proposal(data,origin,previous))+
      (focused(data)||i.confirmCount||i.dateIssue?'':alternatives(data))+'</section>'
  }
  function history(entries,select){
    const turns=entries.map((entry,index)=>action('turn','<span>'+esc(entry.q)+'</span><b>'+
      esc([get(entry.advice.focus)?.name,summary(entry.advice.intent)].filter(Boolean).join(' · '))+'</b>'+
      (entry===entries.at(-1)?icon('check'):icon('restore')),'history-turn',String(index))).reverse()
    const body='<div class="task-body">'+turns.join('')+'</div><footer>'+
      action('reset',t('重新开始','Start over'),'plain')+action('close',t('继续交谈','Continue'),'primary')+'</footer>'
    return journey.sheet(t('这次对话','This conversation'),body,'advisor-history',panel=>{
      panel.onclick=e=>{
        const key=e.target.closest('[data-cmd]')
        if(!key||!picker.open)return
        picker.close()
        if(key.dataset.cmd==='turn')select(+key.dataset.valueId)
        if(key.dataset.cmd==='reset')select(-1)
      }
    },undefined,assistant)
  }
  function editor(data,done,parent=assistant){
    let i=advisor.clean(data.intent)
    if(!i.stamp){
      i=advisor.clean({...i,stamp:reservation.suggested(i.service,i.clock),suggested:true})
    }
    const toggle=(key,title)=>'<button type="button" data-toggle="'+key+'" aria-pressed="'+!!i[key]+'">'+
      (i[key]?icon('check'):'')+title+'</button>'
    const fields=()=>reservation.face({date:i.stamp,count:i.count,children:i.children,dateIssue:i.dateIssue},'advisor',i.suggested,i.vegCount)+
      '<div class="host-needs">'+toggle('room',t('包间','Private room'))+toggle('quiet',t('安静','Quiet'))+
        toggle('business',t('商务','Business'))+toggle('occasion',t('庆祝','Celebrate'))+'</div>'+
      (i.restriction||i.vegan?'<small>'+esc([i.restriction,i.vegan?t('纯素','Vegan'):''].filter(Boolean).join(' · '))+'</small>':'')
    const currency=i.amountCurrency||'SGD'
    const body='<div class="task-body"><div class="advice-fields">'+fields()+'</div>'+
      '<div class="edit-budget"><label>'+t('预算','Budget')+' · '+esc(currency)+
      '<input type="text" class="edit-amount" inputmode="decimal" placeholder="'+t('不限','Any')+'" value="'+esc(i.amount||'')+'"></label>'+
      '<button type="button" class="edit-basis"></button></div><div class="edit-check" role="status"></div></div>'+
      '<footer><div class="edit-summary" aria-live="polite"></div>'+
      action('apply',parent?t('更新建议','Update') :t('应用','Apply'),'primary glass-touch')+'</footer>'
    journey.sheet(t('调整这餐','Edit this visit'),body,'advisor-editor',panel=>{
      const find=k=>panel.querySelector(k)
      const price=find('.edit-summary'), apply=find('[data-cmd=apply]'), budget=find('.edit-amount')
      function check(){
        const value=budget.value.trim()
        const badPrice=!!value&&(!/^\d{1,8}(\.\d{1,2})?$/.test(value)||Number(value)<=0)
        const issue=i.dateIssue?t('请选择正确日期','Choose a valid date'):i.children>=i.count?t('请保留一名成人','Include at least one adult'):i.vegCount>seating.adults(i)?t('请核对成人素食人数','Check vegetarian adults'):
          badPrice?t('请核对预算金额','Check the budget'):''
        apply.disabled=!!issue
        find('.edit-check').textContent=issue
        const basis=find('.edit-basis')
        basis.textContent=i.per?t('每位','Per guest'):t('整桌','Total')
        basis.setAttribute('aria-pressed',String(!!i.per))
        const g=get(data.focus)
        const q=g&&!issue&&!conflict(g,i)&&meal(g,i)
        const line=issue?t('请核对','Review'):!g?t('重新筛选','Match venues'):
          conflict(g,i)?t('条件有冲突','Check request'):q?cost({price:q.amount}):fmt(null)
        motion.sync(price,'<small>'+esc(i.children?t('成人小计','Adults only'):g?g.name:service(i))+'</small><b data-value>'+esc(line)+'</b>',{track:false})
        if(!badPrice)i.amount=Number(value)
      }
      function refresh(patch){
        i=advisor.change(i,patch)
        motion.sync(find('.advice-fields'),fields(),{track:false})
        check()
      }
      panel.addEventListener('reservationpreview',e=>{
        const plan=advisor.change(i,{count:e.detail.count})
        const g=get(data.focus)
        if(!g)return
        const q=meal(g,plan)
        figures.write(price.querySelector('b'),plan.vegCount>plan.count?t('请核对','Review'):
          conflict(g,plan)?t('条件有冲突','Check request'):q?cost({price:q.amount}):fmt(null))
      })
      panel.addEventListener('reservationchange',e=>{
        const {date,count,change}=e.detail
        refresh({stamp:date,count,confirmDay:change==='day'})
      })
      budget.oninput=check
      panel.onclick=e=>{
        const b=e.target.closest('button')
        if(!b||b.disabled||!picker.open)return
        const key=b.dataset.toggle
        if(key){
          const patch={[key]:!i[key]}
          if(key==='business')patch.occasion=false
          if(key==='occasion')patch.business=false
          return refresh(patch)
        }
        if(b.matches('.edit-basis'))return refresh({per:!i.per})
        if(b.hasAttribute('data-child-step'))return refresh({children:Math.max(0,i.children+Number(b.dataset.childStep))})
        if(b.dataset.cmd==='veg-')return refresh({vegCount:i.vegCount-1})
        if(b.dataset.cmd==='veg+')return refresh({vegCount:i.vegCount+1})
        if(b===apply){
          reservation.commit()
          check()
          if(apply.disabled)return
          picker.close()
          done({...i,amountCurrency:currency})
        }
      }
      check()
      return ()=>reservation.interrupt()
    },undefined,parent)
  }
  function turn(q,data,note=''){
    const g=get(data.focus)
    const title=data.compare.length?data.compare.map(id=>get(id).name).join(t(' 和 ',' and ')):g?.name
    const quoted=data.quote&&!data.kind?t((data.intent.children?'成人小计 ':'菜单小计 ')+fmt(data.quote.amount)+'，另计税费和酒水。',
      fmt(data.quote.amount)+' before service, GST and drinks.'):''
    return {q,advice:data,reply:[title,data.answer,quoted,g&&warning(g,data.intent)].filter(Boolean).join(' · '),note}
  }
  function letter(a,parent=null){
    const g=get(a.store)
    if(!g||a.reception?.venue!==g.id)return
    const host=a.reception
    const body='<div class="task-body"><div class="letter-head"><b>'+esc(g.name)+'</b>'+
      action('english','','letter-language glass-touch')+'</div>'+
      '<textarea class="letter-content" aria-label="'+t('询位内容','Reservation message')+'" rows="10"></textarea>'+
      '<small role="status">'+(host.restriction?t('请另行核对饮食限制。','Check dietary restrictions separately. '):'')+
      t('只在此处起草，尚未发送。','Draft only. Nothing has been sent.')+'</small></div>'+
      '<footer>'+action('back',t('完成','Done'),'plain')+action('copy',t('复制文字','Copy text'),'primary glass-touch')+'</footer>'
    journey.sheet(t('向餐厅询位','Reservation enquiry'),body,'advisor-editor letter-sheet',panel=>{
      let english=parent?s.lang==='en':current().p.enquiryEnglish??(s.lang==='en')
      const messages=new Map()
      const field=panel.querySelector('.letter-content')
      const status=panel.querySelector('[role=status]')
      const note=status.textContent
      const change=panel.querySelector('.letter-language')
      const copy=panel.querySelector('[data-cmd=copy]')
      const restore=()=>{
        field.lang=english?'en':'zh'
        field.value=messages.get(english)??hosting.request(a,host,english)
        field.scrollTop=0
        change.textContent=english?'中文':'English'
        copy.disabled=!field.value.trim()
        status.textContent=note
      }
      field.oninput=()=>{copy.disabled=!field.value.trim();status.textContent=note}
      change.onclick=()=>{
        messages.set(english,field.value)
        english=!english
        restore()
        reservation.play(field,[{opacity:.2,translate:'0 5px'},{opacity:1,translate:'0 0'}],230)
      }
      panel.querySelector('[data-cmd=back]').onclick=()=>picker.close()
      copy.onclick=async()=>{
        const value=field.value
        if(!value.trim())return
        try{
          await navigator.clipboard.writeText(value)
          if(field.value!==value||!panel.isConnected||!picker.open)return
          status.textContent=t('已复制。请自行联系餐厅确认。','Copied. Contact the restaurant to confirm.')
          reservation.tick()
        }catch{
          if(!picker.open||!panel.isConnected||field.value!==value)return
          field.focus()
          field.select()
          status.textContent=t('已选中文字，请长按复制。','Text selected. Touch and hold to copy.')
        }
      }
      restore()
    },undefined,parent)
  }
  return {render,composing,history,options,editor,turn,summary,liveSummary,amountText,cue,changes,breakdown,label,letter}
})()
