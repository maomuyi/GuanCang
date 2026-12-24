// Presentation of a single voice turn. Everything here is derived from
// recognized words, the previous proposal and the actual speech callbacks.
const consultation=(()=>{
  const {get}=guides
  const moneyText=n=>t(n+' 新币',n+' Singapore dollars')
  const pad=n=>String(n).padStart(2,'0')
  const timing=tick=>pad(Math.floor(tick/60))+':'+pad(tick%60)
  const spoken=text=>String(text||'').replace(/S\$([\d,.]+)(\+\+)?/g,(_,value,fees)=>
    moneyText(value)+(fees?t('，另计税费',' before charges'):'')).replaceAll(' · ',t('，',', '))
  function change(now,before){
    if(!before||now.focus!==before.focus||now.compare.length||before.compare.length||
       !now.focus||now.invalid||now.unrecognised)return null
    const a=before.intent,b=now.intent
    const parts=[]
    if(a.count!==b.count)parts.push([partyText(a.count),partyText(b.count)])
    if(a.day!==b.day&&b.day&&a.day)parts.push([reservation.dateLabel(a.day),reservation.dateLabel(b.day)])
    if(a.clock!==b.clock&&a.clock&&b.clock)parts.push([a.clock,b.clock])
    if(a.children!==b.children)parts.push([t((a.children||0)+' 名儿童',(a.children||0)+' children'),t((b.children||0)+' 名儿童',(b.children||0)+' children')])
    if(a.vegCount!==b.vegCount)parts.push([t(a.vegCount+' 位素食',a.vegCount+' veg'),t(b.vegCount+' 位素食',b.vegCount+' veg')])
    const diff=now.quote&&before.quote?now.quote.amount-before.quote.amount:null
    if(!parts.length&&!diff)return null
    return {parts,diff,previous:before.quote?.amount}
  }
  // Facts live on the proposal. The spoken version chooses what needs to be
  // said now. A time-only change doesn't warrant a second reading of the bill.
  function brief(entry,prior,{prices=true,returning=false,interrupted=false,focus}={}){
    const d=entry.advice,g=get(d.focus),i=d.intent
    const delta=change(d,prior),a=prior?.intent
    const minute=Number(i.clock?.slice(-2))
    const neutral='时间放在'+i.clock+'。'
    const moveTime=minute%15===0?'时间改到'+i.clock+'。':neutral
    const keepTime=minute%30===0?i.clock+'不变。':neutral
    const revised=!!delta?.parts.length
    const quoted=d.quote
    const lines=[]
    const put=(zone,line,tone='guide',pause)=>{
      if(!line)return
      const value=spoken(line)
      if(!prices&&(zone==='cost'||tone==='quote'||/新币|\+\+|\$|dollars?|SGD|(?:过|超出|用完)预算|over budget/i.test(value)))return
      if(!lines.some(x=>x.line===value))lines.push({zone,line:value,tone,pause})
    }
    const note=line=>put('notice',line,'caution')
    const reason=line=>put('reason',line)
    const brief=line=>put('brief',line,'ack')
    const amount=n=>put('cost',i.children?
      t('成人菜单小计'+moneyText(n)+'，儿童费用需要另问。','Adult menus total '+moneyText(n)+'. Check the child rate.'):
      t('这桌的菜单是'+moneyText(n)+'。','The menu comes to '+moneyText(n)+'.'),'quote')
    if(focus==='clock'&&i.clock){
      brief(t(neutral,'The proposed time is '+i.clock+'.'))
    }else if(focus==='party'&&!d.invalid){
      brief(t('按'+i.count+' 人来算。','For '+partyText(i.count)+'.'))
      if(i.vegCount===1&&i.count>1)brief(t('素餐还是一份。','One vegetarian menu.'))
    }else if(focus==='cost'&&quoted&&!d.compare.length&&!d.invalid&&!d.unrecognised){
      if(prices){
        amount(quoted.amount)
        note(t('税费和酒水另算。','Service, tax and drinks are extra.'))
      }else note(t('金额我写在屏幕上了。','The figures are on screen.'))
    }else if(d.compare.length===2){
      for(const id of d.compare){
        const v=get(id)
        put(id,v.name+t('，',', ')+(advisor.conflict(v,i)||advisor.why(v,i)))
      }
    }else if(!g||d.invalid||d.unrecognised||d.missingIndex){
      if(i.vegCount>i.count)put('reason',t('素餐的人数比总人数还多。您看，一共是几位？','How many guests are there in total, including those having the vegetarian menu?'),'question')
      else if(d.unrecognised)reason(t('我还没有这方面的确切消息。询位时，可以顺便问一句。',d.answer))
      else if(!g&&!d.invalid)reason(t('这几家里，暂时没有合适的。您最想保留哪个条件？',d.answer))
      else reason(d.answer)
    }else if(i.service==='unlisted'){
      reason(reservation.supply())
    }else if(d.reconfirmed){
      // Correcting oneself back to the current details is not a new quote.
      if(i.explicitCount)put('brief',t('好，还是'+i.count+' 人。','Still '+partyText(i.count)+'.'),'ack')
      if(i.clock&&/时间|点|[:：]|same time/i.test(entry.q))
        put('brief',t(keepTime,'Still at '+i.clock+'.'),'detail')
      if(!lines.length)brief(t('好，其他安排照旧。','The other details stay the same.'))
    }else{
      const same=d.focus===prior?.focus
      const mixed=quoted?.mixed
      const first=!same||!a||prior.invalid||prior.compare?.length
      const countChanged=revised&&i.count!==a.count
      const timeChanged=revised&&i.clock!==a.clock
      const vegChanged=revised&&i.vegCount!==a.vegCount
      const priceChanged=delta?.diff!=null&&delta.diff!==0
      const details=d.kind&&d.kind!=='bill'
      const party=i.count+' 人'
      const enParty=partyText(i.count)
      if(revised){
        if(countChanged)brief(returning?t('好，还是'+party+'。','Back to '+enParty+'.'):
          t('好，'+party+'。',interrupted?'Of course. '+enParty+'.':enParty+' it is.'))
        if(i.day!==a.day&&i.day){
          const day=planDay(i.stamp)
          brief(day==='明天'?'好，改到明天。':day==='今天'?'好，就今天。':
            t('改到'+reservation.dateLabel(i.day)+'。','Let’s make it '+reservation.dateLabel(i.day)+'.'))
        }
        if(timeChanged&&i.clock){
          brief(i.suggested&&a.service!==i.service?
            (i.service==='lunch'?t('那就改成午餐。','Let’s make that lunch.'):t('那就改成晚餐。','Let’s make that dinner.')):
            t(moveTime,'Let’s move it to '+i.clock+'.'))
        }else if(countChanged&&i.clock&&/时间(?:不[变动]|照[旧常])|同一时间|same time/i.test(entry.q)){
          brief(t(keepTime,'Still at '+i.clock+'.'))
        }
        if(vegChanged){
          if(!i.vegCount)brief(t('这次就不单列素餐了。','No separate vegetarian menu this time.'))
          else if(i.count===i.vegCount)brief(t('这桌都按素食菜单来算。','The vegetarian menu for everyone.'))
          else brief(t(i.vegCount===1?'另外留一份素餐。':'其中'+i.vegCount+'位吃素。',i.vegCount+' vegetarian.'))
        }else if(countChanged&&i.vegCount===1&&i.count>1&&!returning){
          put('brief',t('素餐还是一份。','Still one vegetarian menu.'),'detail')
        }
      }else if(!details&&first){
        if(i.explicitCount){
          const tomorrow=i.stamp&&planDay(i.stamp)==='明天'&&i.service==='dinner'
          put('brief',t(tomorrow?'明晚'+party+'。':'按'+party+'来算。',enParty+'.'),'detail')
        }else if(quoted&&i.count===2)put('brief',t('我先按两位来算。','I’ll assume two guests for now.'),'detail')
        if(i.clock&&!i.suggested&&i.stamp)put('brief',t(neutral,i.clock+'.'),'detail')
      }
      if(details){
        for(const answer of response(g,d,prices))reason(answer)
      }else if(first||!revised&&!priceChanged&&d.kind!=='bill'){
        if(mixed&&g.key==='gallery'){
          put('cover',t('奥黛特有单独的素食菜单。','Odette has a separate vegetarian menu.'))
          reason(i.vegCount===1?t('我建议先问问餐厅，同一桌，能不能只给一位客人上素餐。',
            'I’d check whether just one guest at the table can have it.'):
            t('同一桌能不能选不同的菜单，得先跟餐厅确认。','I’d ask if the table can mix menus.'))
        }else if(d.kind!=='bill'||first){
          if(first)put('cover',introduction(g,i))
          else if(!quoted)reason(d.answer)
        }
      }
      const shouldQuote=!details&&(!revised||priceChanged||d.kind==='bill'||!prior?.quote)
      if(shouldQuote&&quoted){
        if(prices){
          amount(quoted.amount)
          if(priceChanged){
            const more=delta.diff>0,n=moneyText(Math.abs(delta.diff))
            put('cost',t('比刚才'+(more?'多':'少')+'了'+n+'。',n+(more?' more.':' less.')),'quote')
          }
          const cap=advisor.limit(i)
          if(i.children)note(t('请确认儿童入席条件和税费。','Check child seating and fees.'))
          else if(i.amount&&cap==null)note(advisor.budget(i,quoted.amount))
          else if(cap&&cap<quoted.amount){
            note(t('还没算税费和酒水，就已经超出预算了。','That’s over budget, even before service, tax and drinks.'))
            // Suggest another service only if it is still in the future,
            // the same venue offers it and its actual menu fits this party.
            if(d.kind==='bill'&&i.service==='dinner'&&i.day&&i.day>localPlanDay()&&!i.room&&!i.vegan&&
               !i.restriction&&!s.profile.avoid&&(!i.vegCount||g.key==='gallery')){
              const lunch=advisor.meal(g,{...i,clock:'12:00',stamp:i.day+'T12:00',service:'lunch',menu:''})
              if(lunch?.amount>0&&lunch.amount<=cap)
                reason(t('要是方便改到中午，午餐的菜单还在预算内。','If lunch works, the lunch menu is within budget.'))
            }
          }else if(cap===quoted.amount)note(t('菜单正好用完预算，税费和酒水还得另算。','That uses the full budget before service, tax and drinks.'))
          else if(cap&&cap-quoted.amount<quoted.amount*.12)
            note(t('税费和酒水还没算，预算会有点紧。','There’s little room left for service, tax and drinks.'))
          else if(!revised||d.kind==='bill')note(t('税费和酒水另算。','Service, tax and drinks are extra.'))
        }else if(d.kind==='bill'&&!revised&&!first)note(t('金额我写在屏幕上了。','The figures are on screen.'))
      }else if(!quoted&&d.kind==='bill')reason(t('这桌的费用，要请餐厅单独报价。','I’d ask the restaurant for a quote for the table.'))
      if(!details&&i.room&&(!same||!a.room||countChanged)){
        if(!g.rooms)note(t('这家有没有独立包间，我还不能确认。','I haven’t confirmed a private room.'))
        else if(g.key==='pavilion'&&i.count<8)note(t('包间的人数和最低消费，要先跟餐厅确认。','Check the minimum party and spend.'))
      }
      if(i.vegan)note(t('这份是素食菜单。能不能做成纯素，要另外确认。','Ask separately about a fully vegan menu.'))
      else if(i.veg&&g.key!=='gallery'&&(!same||vegChanged))note(t('素餐能不能安排，也要先问过餐厅。','Confirm vegetarian options first.'))
      else if(vegChanged&&mixed)note(t('同一桌能不能选不同的菜单，得先跟餐厅确认。','Check whether the table can mix menus.'))
      if(i.restriction||s.profile.avoid)note(t('忌口和交叉接触的风险，还要请厨房核实。','Confirm ingredients and cross-contact with the kitchen.'))
    }
    if(!lines.length)note(prices?d.answer:t('费用我留在屏幕上。','I’ll keep the figures on screen.'))
    return phrasing.score(lines)
  }
  function introduction(g,i){
    if(s.lang!=='zh')return g.name+'. '+advisor.why(g,i)
    switch(g.key){
      case 'gallery':return i.veg?'奥黛特的午餐和晚餐，都有单独的素食菜单。':'我会选奥黛特。先去美术馆看展，再留下来吃饭，时间比较从容。'
      case 'amis':return i.count>=6?'Les Amis，六位起要直接联系预订团队。确认时，得预付全桌的菜单费用。':'Les Amis 有两套冬季菜单，全桌得选同一套。'
      case 'pavilion':return i.room?'夏苑有六间包房。花园套房有独立入口，最多坐三十位。':'我会选夏苑。客人要是分批到，可以先在花园套房喝茶，人齐了再入席。'
      case 'dempsey':return '我会先问问 Burnt Ends 的独立长桌。能坐十四位，厨房会按客人的需要来拟菜单。'
      case 'candle':return '我会推荐 Candlenut。可以从花蟹咖喱和四角豆沙拉点起。'
      case 'esplanade':return '我会推荐 Labyrinth。午餐大约两个半小时，主厨菜单要留三个小时。'
      default:return g.name+'。'+advisor.why(g,i)
    }
  }
  function response(g,d,prices){
    if(s.lang!=='zh')return [d.answer]
    const known=['gallery','amis'].includes(g.key)
    switch(d.kind){
      case 'wine':{
        if(!known)return ['能不能带酒，开瓶费怎么算，得先问过餐厅。']
        // Read the fee schedule from the active guide, not the audio bank.
        const terms=d.answer.match(/^自带葡萄酒，前两瓶每瓶 S\$(\d+)\+\+，之后每瓶 S\$(\d+)\+\+，按 (\d+) ml 计。$/)
        if(!terms)return [d.answer]
        if(!prices)return ['可以带酒。具体的开瓶费，我放在屏幕上了。']
        return ['可以自带葡萄酒。按'+terms[3]+'毫升一瓶算，前两瓶，每瓶开瓶费'+(terms[1]==='200'?'两百':terms[1])+'新币。',
          '从第三瓶起，每瓶'+terms[2]+'新币。服务费和税另算。']
      }
      case 'dress':return [g.key==='gallery'?'穿得体的便装就好。男士记得穿长裤，鞋子也稍微正式一点。':
        g.key==='amis'?'得体的便装就好。餐厅不接受短裤和人字拖。':guides.text(g.dress)==='得体便装'?'得体的便装就很合适。':d.answer]
      case 'enquiry':return ['询位信息拟好了。您过目之后，再决定要不要发给餐厅。']
      case 'room':if(g.key==='amis')return ['可以问问主厨桌，或者独立包间。六位起，直接联系预订团队。']
        if(['dempsey','pavilion'].includes(g.key))return [introduction(g,{...d.intent,room:true})]
        return ['这家有没有独立包间，我还不能确认。']
      case 'children':return [g.key==='gallery'?'餐厅接待十岁以上的客人，包括十岁。要准备庆祝蛋糕，至少提前七十二小时预订。':d.answer]
      case 'book':case 'cancel':
        if(g.key==='amis')return [d.answer]
        return [...(d.kind==='book'?['有没有位子，还得看餐厅的回复。']:[]),
          g.key==='gallery'?'订金可以抵餐费，但不能退。改期或转让，至少要提前七十二小时联系餐厅。':'订金和退改的条件，得先跟餐厅确认。']
      default:return [d.answer]
    }
  }
  function highlight(dialog,segment){
    const target=segment&&({
      cover:'.advice-picture',brief:'.advice-brief',reason:'.advice-reason',
      cost:'.estimate-total',notice:'.advice-alert,.tasting-caution'
    })[segment]
    const next=segment?(target?dialog.querySelector(target):[...dialog.querySelectorAll('.paired-images button')].find(x=>x.dataset.valueId===segment)):null
    const before=dialog.querySelector('[data-speaking]')
    if(before===next)return
    before?.removeAttribute('data-speaking')
    next?.setAttribute('data-speaking','')
  }
  function signature(d,previous){
    const delta=change(d,previous)
    if(!delta||d.delta||delta.diff==null||!delta.diff)return ''
    const label=delta.diff>0?t('比刚才多 ','Up '):t('比刚才少 ','Down ')
    return '<div class="proposal-diff" role="status"><span data-figure-mode="slide">'+esc(label+advisor.fmt(Math.abs(delta.diff)))+
      '</span><span>'+t('原小计 ','Previous ')+esc(guides.cost({price:delta.previous}))+'</span></div>'
  }
  function offer(stage,next,prior){
    if(!next||motion.reduce.matches||document.hidden)return
    const changed=change(next,prior)
    if(!prior||prior.focus!==next.focus||prior.compare.length!==next.compare.length){
      const image=stage.querySelector('.advice-picture')
      if(image)reservation.play(image,[
        {clipPath:'inset(7% 12% 7% 12% round 52px)',opacity:.46},
        {clipPath:'inset(0% 0% 0% 0% round 23px)',opacity:1}
      ],418)
    }else if(changed){
      const a=prior.intent,b=next.intent
      const fields={time:a.stamp!==b.stamp,party:a.count!==b.count,children:a.children!==b.children,veg:a.vegCount!==b.vegCount}
      for(const node of stage.querySelectorAll('.advice-value')){
        if(!fields[node.dataset.fieldKey])continue
        node.getAnimations().filter(anim=>anim.id==='request-change').forEach(anim=>anim.cancel())
        const anim=reservation.play(node,[
          {backgroundColor:'#eaba6930',translate:'0 4px',opacity:.72},
          {backgroundColor:'#eaba693d',translate:'0 0',opacity:1,offset:.56},
          {backgroundColor:'transparent',translate:'0 0',opacity:1}
        ],320)
        if(anim)anim.id='request-change'
      }
      const sum=stage.querySelector('.estimate-total strong')
      if(sum&&changed.diff&&!sum.querySelector('enjoy-figure'))
        figures.change(sum,guides.cost({price:changed.previous}))
    }
  }
  function make(stage){
    let ticker=0,begin=0,lastText='',lastPhase=''
    const field=sel=>stage.querySelector(sel)
    const voice=field('.plan-voice')
    const ribbon=document.createElement('div')
    ribbon.className='spoken-brief'
    ribbon.setAttribute('aria-hidden','true')
    voice.append(ribbon)
    const label=document.createElement('div')
    label.className='session-label'
    label.innerHTML='<span></span><time aria-hidden="true"></time>'
    voice.prepend(label)
    const elapsed=label.querySelector('time')
    const track=document.createElement('div')
    track.className='voice-turn'
    track.hidden=true
    track.innerHTML='<div><i aria-hidden="true"></i><b></b><time aria-hidden="true"></time></div><span></span>'
    field('.ai-log').after(track)
    const time=()=>{
      const elapsedMs=performance.now()-begin
      const value=timing(Math.floor(elapsedMs/1000))
      if(elapsed.textContent!==value){
        figures.write(elapsed,value,'flip')
        figures.write(track.querySelector('time'),value,'flip')
      }
      ticker=setTimeout(time,Math.ceil(1000-elapsedMs%1000))
    }
    function repaint({phase,hero,text,press,sample}){
      const live=phase==='listening'||phase==='breath'
      const busy=phase==='thinking'
      const handling=live||['starting','transcribing','review','held'].includes(phase)||busy
      const active=handling&&hero
      stage.classList.toggle('attending',active)
      stage.classList.toggle('sample-voice',!!sample)
      if(live&&!ticker){
        begin=performance.now()
        time()
      }else if(!live&&ticker){
        clearTimeout(ticker)
        figures.stop(elapsed)
        figures.stop(track.querySelector('time'))
        ticker=0
      }
      const changed=phase!==lastPhase
      if(changed||label.dataset.sample!==String(!!sample)){
        label.dataset.sample=String(!!sample)
        label.firstElementChild.textContent=sample?t('语音演示','Voice demo'):'ENJOY'
        elapsed.hidden=!live
        const short=track.querySelector('b')
        short.textContent=phase==='held'?t('已暂停','Paused'):busy?t('核对中','Reviewing'):phase==='transcribing'?t('正在转写','Transcribing'):
          phase==='review'?t('请核对','Check wording'):phase==='breath'?t('我还在听','Still listening'):
          phase==='starting'?t('准备中','Getting ready'):t('我在听','Listening')
        track.querySelector('time').hidden=!live
      }
      lastPhase=phase
      if(!hero&&handling){
        track.hidden=false
        const sentence=track.lastElementChild
        if(sentence.textContent!==text){
          sentence.textContent=text
          sentence.scrollTop=sentence.scrollHeight
        }
      }else track.hidden=true
      if(!active){
        lastText=''
        ribbon.replaceChildren()
        return
      }
      const heading=field('.voice-title')
      if(phase==='starting')heading.textContent=sample?t('语音示例','Voice example'):t('准备聆听','Getting ready')
      if(busy)heading.textContent=t('正在核对您的要求','Reviewing your request')
      if(phase==='held')heading.textContent=t('已暂停','Paused')
      if(phase==='review')heading.textContent=t('请核对一下','Does that sound right?')
      if(press?.cancel)heading.textContent=t('松开取消','Release to cancel')
      if(lastText===text)return
      lastText=text
      const {cues=[]}=advisor.draft(text)||{}
      const values=cues.length>1?cues.filter(Boolean).slice(-5):[]
      const html=values.map(advisorView.cue).join('')
      if(ribbon.markup!==html||!ribbon.firstChild){
        motion.sync(ribbon,html,{track:false})
        ribbon.markup=html
      }
    }
    return {repaint,destroy(){clearTimeout(ticker);highlight(stage,'')}}
  }
  return {make,brief,signature,highlight,change,offer}
})()
