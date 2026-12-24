// A short-lived consultation. The on-device / consented language model may
// classify the question. Only the local branch, menu and plan supply facts.
const advisor=(()=>{
  const {text,get,period,isVeg}=guides
  const countWords={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12}
  const normal=q=>scanMoney.spoken(q.normalize('NFKC')).toLowerCase()
    // After number conversion, “12:15四位” is “12:154位”. Keep minute
    // digits out of both the party size and the vegetarian count.
    .replace(/(\d{1,2}:[0-5]\d)(?=\d)/g,'$1 ')
    .replace(/(?:奥|欧)[黛戴代]特/g,'odette').replace(/(?:莱|雷|勒)[兹扎萨]米/g,'les amis')
    .replace(/\badd another (guest|person)\b/g,'add 1 $1')
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,w=>countWords[w])
  const skip=/^(?:请)?(?:帮我)?(?:翻译|问店员|translate\b)|拍菜单|扫菜单|记一顿|写手记|查看记录|上次吃|我的档案|口味测试|一起点菜|扫码|scan menu|log a meal|my visits|taste quiz|group order/i
  const wants=/包[厢间房]|私人宴|米其林|米芝莲|宴请|应酬|商务|贵宾|客户|重要客人|纪念日|庆祝|品鉴|西餐厅|高端|法餐|粤菜|private dining|private room|client dinner|tasting menu|michelin|fine dining|anniversary/i
  const topics=[
    ['minimum',/低消|最低消费|起订人数|起订价|minimum (?:spend|charge|party)/],
    ['enquiry',/发给餐厅|写.{0,9}(?:邮件|短信|消息|订位|信息|询位)|帮我.{0,3}(?:订位|订桌|预定|订一桌|预订)|询位|怎么问|draft|write .*(?:enquiry|email|message)|book (?:it|a table)/],
    ['children',/儿童|小孩|小朋友|孩子|几岁|带娃|蛋糕|children|kids?|cake/],
    ['cancel', /取消政策|取消要|取消怎么|取消会|退改|改期|退款|提前多久|违约|cancellation|refund|reschedule/],
    ['wine', /开瓶|酒水|带.{0,5}酒|自带|红酒|配酒|酒单|corkage|wine|bring (?:a )?bottle|byo\b/],
    ['dress',/着装|穿什么|怎么穿|穿.{0,6}(?:裤|裙|鞋|西服|西装|衬衫|夹克|领带)|正装|领带|球鞋|拖鞋|\bdress|wear|attire|tie\b/],
    ['diet', /过敏|忌口|不耐受|无麸质|海鲜能|有素|提供素|素食吗|吃素吗|allerg|intoleran|dietar|vegan menu|vegetarian menu/],
    ['place',/在哪里|位置在哪|地点在哪|在哪儿|怎么走|地址|怎么去|address|direction|where is|location/],
    ['book',/订金|定金|预付|怎么订|预[订约]|有没有位|余位|还有位|能订|有位置|订位|deposit|reserv|available|availability|book/],
    ['bill',/预算|一共|合计|总共|每位|多少钱|人均|贵不贵|太贵|贵了点|能省|便宜多少|谁便宜|价格|费用|餐费|价钱|算一下|几钱|price|cost|budget|how much|cheaper|afford|total/],
    ['menus',/菜单|怎么点|吃什么|有啥菜|什么菜|哪些菜|主厨|招牌|几道|套餐|menu|chef|courses?/],
    ['room',/包间|包厢|包房|私密|安静|谈事|几个人|private|capacity|quiet/],
    ['compare',/对比|比较|比一比|哪家更|有何区别|有什么区别|相比|compare|versus|difference/]
  ]
  function named(q){
    const position=g=>Math.min(...[g.name,g.chef,g.key==='pavilion'?'夏苑':''].filter(Boolean)
      .map(word=>q.indexOf(word.toLowerCase())).filter(at=>at>=0))
    return guides.list().filter(g=>Number.isFinite(position(g))).sort((a,b)=>position(a)-position(b))
  }
  function topic(q,hint){
    if(/对比|比较|比一比|哪两家|哪家更|哪家好|compare|versus|\bvs\b/.test(q))return 'compare'
    const field=topics.find(([,test])=>test.test(q))?.[0]
    if(field)return field
    // Discard arbitrary prose, links or unsupported labels from the interpreter.
    return topics.some(([key])=>key===hint?.topic)?hint.topic:''
  }
  function handles(q,last){
    if(s.city!=='sg'||!q?.trim()||skip.test(q)||/https?:\/\//i.test(q))return false
    if(last)return true
    const value=normal(q)
    // Short, unqualified “tomorrow, six guests” is a visit too. Do not
    // consume an order for another named restaurant, a scan or a past meal.
    if(/今[天晚]|明[天晚]|后天|tomorrow|tonight/.test(value)&&
        /(\d+\s*(?:位|个?人|guests?|people|pax)|for \d+)/.test(value)&&
        !value.replace(/(?:今[天晚]|明[天晚]|后天|晚上|午餐|晚餐|再加|减少|改成|改为|一共|不对|个?人|位|tomorrow|tonight|dinner|lunch|for|make it|add|guests?|people|pax|[\d\s,，。.!])/g,''))return true
    return !!(wants.test(value)||named(value).length||concierge.parse(q)||
      /宴客|谈合作|家宴|招待|求婚|高档|高級|想吃顿好的|招呼客人|庆生|私房菜|正式场合|帮我选一家|挑个有格调的|第一次来新加坡|business (meal|dinner|lunch)/.test(value))
  }
  const stamp=i=>i.stamp||(i.day?i.day+'T'+(i.clock||(i.service==='lunch'?'12:00':'19:00')):'')
  function clean(a){
    const i={...a}
    i.count=Number.isInteger(+i.count)&&+i.count>0?Math.min(1000,+i.count):2
    i.children=Math.max(0,Math.trunc(+i.children||0))
    i.vegCount=Math.max(0,i.allVegetarian?seating.adults(i):Math.trunc(+i.vegCount||0))
    i.veg=i.vegCount>0
    if(i.stamp){
      i.day=i.stamp.slice(0,10)
      i.clock=i.stamp.slice(11,16)
    }
    i.service=reservation.service(i.clock)||i.service||'dinner'
    i.stamp=stamp(i)
    return i
  }
  function fromPlan(a){
    const h=a.reception||{}
    return clean({count:a.count,children:a.children,stamp:a.date,room:h.room,quiet:h.quiet,vegCount:h.vegetarian,
      allVegetarian:h.allVegetarian,dateIssue:h.dateIssue,
      restriction:h.restriction,vegan:h.vegan,business:h.purpose==='business',occasion:h.purpose==='occasion',menu:h.menu,
      suggested:h.suggested===a.date,amount:h.budget,amountCurrency:h.currency,per:h.per})
  }
  const serviceMenus=(g,i)=>i.service==='unlisted'?[]:guides.menus(g).filter(d=>!period(d)||period(d)===i.service)
  function meal(g,i,override){
    const list=serviceMenus(g,i)
    const primary=list.find(d=>d.id===(override||i.menu)&&(!isVeg(d)||i.vegCount===seating.adults(i)))||
      list.find(d=>isVeg(d)===(i.vegCount===seating.adults(i)))||list[0]
    if(!primary)return null
    const a={store:g.id,date:i.stamp,count:i.count,children:i.children,reception:{venue:g.id,menu:primary.id,vegetarian:i.vegCount}}
    const quote=hosting.quote(a)
    if(!quote?.rows)return null
    return {...quote,menu:primary.id}
  }
  const fmt=value=>value==null?t('待询价','Enquire'):'S'+money(value,'SGD',true)
  function limit(i){
    if(!i.amount)return 0
    const budget=enjoyRates.budgetValue(i)
    return budget==null?null:Math.round(budget*(i.per?i.count:1)*100)/100
  }
  function budget(i,price){
    if(!i.amount)return ''
    const value=limit(i)
    if(value==null)return enjoyRates.budgetWarning(i)
    if(price==null)return t('需先向餐厅询价，再核对预算。','Request a quote to check the budget.')
    const delta=+(value-price).toFixed(2)
    if(delta<0)return t('仅菜单已超出 '+fmt(-delta)+'。','Menu alone is '+fmt(-delta)+' over budget.')
    if(i.children)return t('成人菜单已计入，儿童费用和税费待确认。','Adult menus only. Confirm child rates and fees.')
    if(delta===0)return t('菜单已用完预算，另有税费。','The menu uses the entire budget before fees.')
    return t('比预算低 '+fmt(delta)+'，未含税费和酒水。',fmt(delta)+' under budget before service, tax and drinks.')
  }
  function conflict(g,i){
    return guides.restriction(g,[s.profile.avoid,i.restriction,i.veg?'素食':'',i.vegan?'纯素':'',i.mild?'不辣':''].filter(Boolean).join(' '))||
      (i.room&&g.max&&i.count>g.max?guides.roomNote(g,i.count):'')
  }
  function alert(g,i,mixedExplained=false){
    const parts=[]
    if(i.children)parts.push(t('请确认儿童入席年龄和收费','Check child seating and pricing'))
    if(i.room&&!g.rooms)parts.push(t('包间未核实','Private room unverified'))
    if(i.room&&g.key==='pavilion'&&i.count<8)parts.push(t('起订人数待确认','Minimum party unknown'))
    if(i.vegan)parts.push(t('纯素需另询，素食菜单不代表纯素','Verify vegan options separately from vegetarian menus'))
    else if(i.veg&&g.key!=='gallery')parts.push(t('素餐待确认','Verify vegetarian options'))
    else if(i.veg&&i.vegCount<seating.adults(i)&&!mixedExplained)parts.push(t('同桌混选待确认','Check mixed menus'))
    if(i.restriction||s.profile.avoid)parts.push(t('请核对忌口和交叉接触','Check restrictions and cross-contact'))
    return parts.join(' · ')
  }
  function fact(g,i,kind){
    const rules=g.rules.map(text)
    if(kind==='place')return store(g.id).address
    if(kind==='minimum')return t('未收录这家餐厅的最低消费。请按 '+i.count+' 位向餐厅核实起订人数和最低消费。',
      'Minimum spend not listed. Ask the venue for the minimum party and charge for '+i.count+' guests.')
    if(kind==='children')return g.key==='gallery'?rules[2]:g.key==='amis'?rules[3]:
      t('请先询问餐厅的年龄限制和儿童安排。','Check age limits and seating for children with the venue.')
    if(kind==='wine')return ['gallery','amis'].includes(g.key)?rules.at(-1):
      t('自带酒水与开瓶费需向餐厅确认。','Check corkage and bottle limits first.')
    if(kind==='dress')return text(g.dress)||t('未收录着装要求，订位时请询问。','Ask the venue about its dress code.')
    if(kind==='book'||kind==='cancel'){
      if(g.key==='gallery')return rules[0]
      if(g.key==='amis')return kind==='cancel'?rules[1]:i.count>=6?rules[0]:rules[1]
      return t('订金和退改条件需向餐厅确认。','Ask the venue for deposit and cancellation terms.')
    }
    if(kind==='diet')return conflict(g,i)||(
      g.key==='gallery'?t('午晚餐都有素食菜单，乳制品过敏或不耐受无法安排。','Vegetarian lunch and dinner menus are listed. Dairy allergies or intolerance cannot be accommodated.'):
      g.key==='amis'?rules[2]:g.key==='esplanade'?rules[1]:
      t('没有足够的配料资料。请向餐厅核对菜品和交叉接触风险。','Check ingredients and cross-contact with the restaurant.'))
    if(kind==='room')return g.key==='dempsey'?t('有独立的 14 席长桌，厨房按客人需要拟菜单。','A private table seats 14 with a menu for the group.'):
      g.key==='pavilion'?t('六间包房，花园套房有独立入口，最多 30 位。','Six rooms. The Garden Suite has its own entrance and seats up to 30.'):
      g.key==='amis'?t('可询问 Chef’s Table 或 Magnum Room。6 位起请直接联系预订团队。','Ask about the Chef’s Table or Magnum Room. Contact reservations for six or more.'):
      t('未查到独立包间资料，请先联系餐厅。','A private room is not verified. Check with the venue.')
    if(kind==='menus')return text(g.lead)
    return text(g.tag)
  }
  function why(g,i){
    if(i.room&&g.rooms)return fact(g,i,'room')
    if(g.key==='gallery'&&i.veg&&i.vegCount===seating.adults(i))return t('午餐和晚餐都有单独的素食菜单。','Separate vegetarian menus are available at lunch and dinner.')
    if(g.key==='gallery'&&i.veg)return t('午晚餐都有单独的素食菜单，先确认能否同桌混选。','Vegetarian lunch and dinner menus. Ask if the table can mix menus.')
    if(g.key==='amis')return i.count>=6?text(g.rules[0]):
      t('两套冬季菜单，全桌同选。先和同行人选定一套。','Two winter menus. Choose one for the table.')
    if(g.key==='esplanade')return text(g.rules[0])
    if(g.key==='pavilion')return text(g.lead)
    if(g.key==='candle')return text(g.lead)
    if(g.key==='dempsey')return fact(g,i,'room')
    return t('可以先看展，再留在美术馆用餐。','Pair a gallery visit with a meal in the same building.')
  }
  function rank(i){
    const max=limit(i)
    const match=concierge.select({...i,venue:''},{restriction:i.restriction||'',mild:i.mild})
      .filter(g=>!conflict(g,i))
    const score=g=>{
      let value=(i.veg&&g.key==='gallery'?10:0)+(i.room&&g.key==='dempsey'?4:0)+
        (i.count>=8&&g.key==='pavilion'?5:0)+(i.occasion&&g.key==='gallery'?3:0)
      const q=meal(g,i)
      if(i.room&&g.key==='pavilion'&&i.count<8)value-=2
      if(i.business&&g.rooms)value+=4
      if(i.cheap||max>0)value+=!q?0:max&&q.amount>max?-30:20-q.amount/200
      if(i.local&&['esplanade','candle'].includes(g.key))value+=16
      if(s.favStores.includes(g.id))value+=1
      if(journal.placeAffinity(store(g.id))<0)value-=20
      return value
    }
    return match.map((g,index)=>({g,index,score:score(g)})).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.g.id)
  }
  const intentWords=/换一家|下一家|换家|换个地方|换个餐厅|更合适的|还有别的|另一家|别家|再推荐|other (?:places?|options?)|another (?:one|restaurant)|next one/
  // Dictation alternates between digits, Chinese number words and relative
  // times. Normalize only clock expressions. “七点六位” is not 19:06.
  const digits=word=>scanMoney.spoken(word.replaceAll('〇','零'))
  function spokenTime(q){
    return q.replace(/(?:往后|向后)(?:推迟?|挪|移|延)(?:个)?/g,'推迟')
      .replace(/(?:往前|向前)(?:推|挪|移)(?:个)?/g,'提前')
      .replace(/(晚|早|提前|提早|推迟|延后|后延|往后|往前)(?:一点儿?[，,。 ]*)?\s*([零〇一二两三四五六七八九十\d]{0,3})(个半小时|半个?小时|个?小时|一刻钟|分钟|分)/g,
        (raw,direction,n,unit)=>{
          if(!n&&!/半|一刻/.test(unit))return raw
          const value=+digits(n)
          const minutes=unit==='一刻钟'?15:unit.includes('半')?value*60+30:unit.includes('小时')?value*60:value
          return (/早|前/.test(direction)?'提前':'推迟')+minutes+'分钟'
        })
      .replace(/([\d一二两三四五六七八九十]点)([一三])刻/g,(_,hour,n)=>hour+(n==='一'?'15':'45'))
      .replace(/([\d一二两三四五六七八九十]点)([零〇一二两三四五六七八九十]{1,3})(?![零〇一二两三四五六七八九十百千万位个名人桌份元块])/g,
        (_,hour,m)=>hour+digits(m))
      .replace(/[一二]?十[一二三四五六七八九]?(?=点)/g,digits)
  }
  function update(prior,q){
    // Dictation is cumulative. A correction or an addition in the same
    // sentence applies to the party we just heard, not to the default two.
    const input=spokenTime(q)
      .replace(/([位人]|点(?:半|\d{1,2}分?)?|[：:]\d\d)(?=改[为成到回]|换到|再加|增加|减少|推迟|提前)/g,'$1，')
      .replace(/(不是[^，,。]{1,12}?(?:位|人|点(?:半|\d{1,2}分?)?|[：:]\d\d))[，, ]*(?:而?是|改成|改到)/g,'$1，改成')
      .replace(/[，,。 ]+(?:不|不是|啊不|哦不|no)[，,。 ]+(?=\S)/gi,'，不对，')
    const clauses=input.split(/(?:不对[，,。 ]*|说错了[，,。 ]*|更正一下[，,。 ]*|[，,。；;]\s*(?=改[为成到回]|换到|再加|增加|减少|推迟|提前|还是|其实是|actually\b|make it\b|add \d|another \d))/i)
      .map(x=>x.trim()).filter(Boolean)
    return (clauses.length?clauses:[q]).reduce(updatePart,prior)
  }
  function updatePart(prior,q){
    const i={...prior}
    const raw=q.normalize('NFKC'),n=normal(q)
    const criteria=parseRequest(raw)
    const parsed=concierge.parse(n,criteria)||{}
    const {guests:vg,all:allVeg,cancelled:noVeg}=concierge.vegetarianRequest(n)
    // A member of the party is not a revision of the entire cover count.
    // “再加一个孩子” adds a seat; “其中一个孩子” only classifies an existing seat.
    const delta=n.match(/(再加|多来|加|少|减|减少|增加|add|remove|another)\s*(\d+)\s*(?:个?人|位|guests?|people|persons?|(?:个|名)?\s*(?:小朋友|儿童|小孩|孩子|小宝宝|children|child|kids?))/)
    const group=n.replace(vg?.[0]||'','').replace(delta?.[0]||'','')
      .replace(/\d+\s*(?:位|个?人|个|名)?\s*(?:小朋友|儿童|老人|长辈|小孩|孩子|小宝宝|children|child|kids?|seniors?)/g,'')
      .replace(/\d+\s*(?:位|个?人|guests?)\s*(?:客人|同行人|同事)?[^\d,。]{0,8}(?:过敏|不吃|不能吃|不耐受|allerg)/g,'')
    const qty=(prior.confirmCount&&group.trim().match(/^(\d+)$/)?.[1])||
      group.match(/(?:make it|change (?:it )?to|switch to|now|actually|we(?:'re| are))\s+(\d+)(?=$|[.,?! ](?!\s*(?:pm|am|minutes?|hours?|dollars?)))/)?.[1]||
      group.match(/(\d+)\s*(?:位(?!置)|个?人(?!均)|pax|guests?|people|diners?|persons?)/)?.[1]||
      group.match(/(?:table for|party of|for|改成|换成|变成|改为|一共|总共|共|人数)\s*(\d+)\s*(?:$|,|。)/)?.[1]||
      group.match(/(?:table for|party of|dinner for|for)\s+(\d+)\b(?!\s*(?:am|pm|:))/)?.[1]||
      group.match(/(?:只剩|改成|只有|剩下|一共|总共)\s*(\d+)\s*个(?:$|,|。)/)?.[1]
    if(qty&&+qty<=1000&&+qty>0){i.count=+qty;i.explicitCount=true}
    if(delta){
      i.count=Math.max(1,Math.min(1000,(i.count||2)+(/少|减|remove/.test(delta[1])?-1:1)*+delta[2]))
      i.explicitCount=true
    }
    const extra=n.match(/(\d+)\s+(more|fewer|less)\s+(?:guests?|person|people|diners?)/)
    if(extra)i.count=Math.max(1,Math.min(1000,(prior.count||2)+(extra[2]==='more'?1:-1)*+extra[1]))
    if(/两个人|我们俩|我俩|双人|两人世界/.test(raw)&&!vg&&!delta)i.count=2
    if(criteria.children!=null){
      i.count=criteria.count
      i.children=criteria.children
      i.explicitCount=true
    }else{
      const kids=n.match(/(\d+)\s*(?:位|个|名)?\s*(?:小朋友|儿童|小孩|孩子|小宝宝|children|child|kids?)/)
      const cancelKids=/不带(?:小孩|孩子|儿童|小朋友)|(?:孩子|儿童|小孩|小朋友)(?:不来|不去|不参加)|取消儿童|without (?:the )?(?:kids|children)/.test(n)
      const adultsOnly=/(?:都|全)(?:是)?(?:大人|成人)|adults only/.test(n)
      if(cancelKids||adultsOnly||/没有小孩|无儿童|no kids/.test(n)){
        if(!qty&&!adultsOnly){
          if(cancelKids&&prior.children)i.count=seating.adults(prior)
          else if(!prior.count||prior.children)i.confirmCount=true
        }
        i.children=0
      }
      else if(kids){
        const amount=Number(kids[1])
        if(delta&&kids.index>=delta.index&&kids.index<delta.index+delta[0].length){
          i.children=Math.max(0,(prior.children||0)+(/少|减|remove/.test(delta[1])?-amount:amount))
        }else i.children=amount
      }
    }
    const dietQuestion=/(有|能|提供|可以).{0,5}(素食|素餐|吃素)|vegetarian (?:menu|option)/.test(n)
    if(qty||criteria.children!=null||delta)delete i.confirmCount
    if(noVeg){i.vegCount=0;i.vegan=false;i.allVegetarian=false}
    else if(vg){
      i.allVegetarian=false
      const portion=+vg[1]
      i.vegCount=delta&&prior.count&&vg.index>=delta.index&&vg.index<delta.index+delta[0].length?Math.max(0,(prior.vegCount||0)+(/少|减|remove/.test(delta[1])?-portion:portion)):portion
      if(!i.count&&portion>1){i.count=portion;i.explicitCount=true}
    }
    else if(allVeg)i.allVegetarian=true
    else if(!dietQuestion&&/素食|素餐|吃素|vegetarian/.test(n))i.vegCount=i.vegCount||1
    if(i.allVegetarian)i.vegCount=i.count?seating.adults(i):2
    if(/纯素|全素|vegan/.test(n))i.vegan=!/不需要纯素|不用纯素|no vegan/.test(n)
    if(isVeg(dish(i.menu))&&i.vegCount<seating.adults(i)&&(i.vegCount!==prior.vegCount||i.count!==prior.count||i.children!==prior.children))delete i.menu
    if(criteria.restriction&&!/^(?:素食|纯素|vegetarian|vegan|不要包间|不用包间)$/i.test(criteria.restriction)&&
        /过敏|不吃(?!素)|忌口|不能吃|不耐受|清真|无麸质|allegy|allerg|intoleran|halal|gluten|avoid/.test(n))
      i.restriction=[...new Set([i.restriction,criteria.restriction].filter(Boolean))].join(' · ')
    if(/不要辣|不辣|no spice/.test(n))i.mild=true
    if(/包间|包房|包厢|private (?:dining|room|table)/.test(n))
      i.room=!/去掉|不用|不要|不需要|取消|无需|不必|不强求|没必要|no private|without a private/.test(n.replace(/不要辣/g,''))
    if(/安静|私密|谈事|轻声|quiet|discreet/.test(n))i.quiet=!/不必安静|取消安静|无需安静|不需要安静|no need for quiet/.test(n)
    if(parsed.business||/应酬|谈生意|谈合作|招呼客人/.test(n))Object.assign(i,{business:true,occasion:false})
    if(parsed.occasion||/生日|求婚/.test(n))Object.assign(i,{occasion:true,business:false})
    const french=/法餐|法式|法国菜|french/.test(n),cantonese=/粤菜|广东菜|中餐|中式|cantonese|chinese food/.test(n)
    if(french||cantonese||/换个菜系|菜系不限|不限菜系|any cuisine/.test(n)){
      Object.assign(i,{french,cantonese,local:false})
      if(french||cantonese)delete i.menu
    }
    if(/新加坡菜|本地菜|南洋|local food/.test(n))Object.assign(i,{local:true,cantonese:false,french:false})
    if(parsed.tasting)i.tasting=true
    if(/米其林|星级|michelin|[一二三123]星/.test(n))i.rating=parsed.rating||Number(n.match(/([123])星/)?.[1])||0
    if(/不看星|不限星|星级不限|不一定要米其林|any rating/.test(n))i.rating=0
    if(/不看预算|不限预算|预算不限|取消预算|no budget|unlimited/.test(n))i.amount=0
    else if(criteria.amount>0)Object.assign(i,{amount:criteria.amount,amountCurrency:criteria.amountCurrency||'SGD',per:!!criteria.per})
    if(/便宜|低一点|实惠|别太贵|经济|cheaper|affordable/.test(n))i.cheap=true
    if(/贵一点|不用省|不考虑价|price is not/.test(n))i.cheap=false
    const {day,uncertain,raw:dateText}=journalInput.calendar(raw,localPlanDay(),true)
    if(uncertain||day&&day<localPlanDay()){
      i.dateIssue=dateText
      return clean(i)
    }
    if(day)delete i.dateIssue
    const service=/午[餐饭市]|中午|lunch/.test(n)?'lunch':/晚[餐饭上宴]|[今明]晚|dinner|tonight|evening/.test(n)?'dinner':''
    // “贵一点” and “提前一点” are not 01:00. A bare “改到七点”
    // inherits the previous dinner service, unless a.m. is explicit.
    const clockText=raw.replace(/(?:贵|高|晚|早|提前|慢|少|多|便宜|安静|轻松|实惠|低|近|大|远|快|好|清淡|偏|老派|正式|有|换|小|短|长|讲究|口味重)一?点(?:儿)?/g,'')
      .replace(/dinner|evening|tonight|night/i,'晚上')
    const hour=journalInput.clockOf(clockText,undefined,service||prior.service)
    const shiftBy=journalInput.relativeMinutes(raw)
    if(day||hour||service){
      const change=service&&service!==i.service
      if(day){
        i.day=day
        if(i.inferredDay)i.suggested=false
        delete i.inferredDay
      }
      if(hour||change||!i.clock){
        i.clock=hour||((service||i.service)==='lunch'?'12:00':'19:00')
        i.suggested=!hour
        if(!hour)delete i.inferredDay
      }
      if(hour&&!i.day){
        const now=new Date(Date.now()+8*3600000).toISOString().slice(0,16)
        const proposed=localPlanDay()+'T'+hour
        i.day=(proposed>now?proposed:journalInput.moveTime(proposed,1440)).slice(0,10)
        i.suggested=true
        i.inferredDay=true
      }
      i.stamp=''
      if(change)delete i.menu
    }
    if(shiftBy&&Math.abs(shiftBy)<=10080){
      i.stamp=journalInput.moveTime(stamp(i)||reservation.suggested(i.service),shiftBy)
      i.suggested=!prior.stamp&&!day
      if(plannedPeriod({date:i.stamp})!==prior.service)delete i.menu
    }
    return clean(i)
  }


  function draft(q){
    if(!q||q.length>400||s.city!=='sg'||skip.test(q))return
    const i=update({},q)
    const g=named(normal(q))[0]
    const day=i.stamp&&i.stamp.slice(0,10)
    const cues=[
      day&&(day===localPlanDay()||day===journalInput.moveTime(localPlanDay()+'T12:00',1440).slice(0,10)?
        planDay(i.stamp):reservation.dateLabel(day)),
      i.clock&&!i.suggested?i.clock:/午餐|午市|中午|lunch/i.test(q)?t('午餐','Lunch'):
        /晚餐|晚上|[今明]晚|dinner|evening/i.test(q)?t('晚餐','Dinner'):'',
      i.explicitCount&&partyText(i.count),
      i.vegCount?t(i.vegCount+' 位'+(i.vegan?'纯素':'素食'),i.vegCount+(i.vegan?' vegan':' vegetarian')):'',
      i.room?t('包间','Private room'):i.quiet?t('安静','Quiet'):'',
      i.amount&&(i.amountCurrency==='SGD'?fmt(i.amount):money(i.amount,i.amountCurrency,true))+(i.per?t(' / 位',' each'):'')
    ].filter(Boolean)
    return {g,cues}
  }
  function change(i,patch){
    const next={...i,...patch}
    if(Object.hasOwn(patch,'count'))delete next.confirmCount
    if(Object.hasOwn(patch,'vegCount')&&!Object.hasOwn(patch,'allVegetarian'))next.allVegetarian=false
    if(next.allVegetarian)next.vegCount=seating.adults(next)
    if(isVeg(dish(next.menu))&&next.vegCount<seating.adults(next)&&(next.count!==i.count||next.vegCount!==i.vegCount||next.children!==i.children))delete next.menu
    if(patch.confirmDay&&patch.stamp&&reservation.valid(patch.stamp))
      next.dateIssue=patch.stamp.slice(0,10)<localPlanDay()?patch.stamp.slice(0,10):''
    delete next.confirmDay
    if(patch.stamp&&patch.stamp!==i.stamp){
      next.suggested=false
      delete next.inferredDay
      if(reservation.service(patch.stamp.slice(11,16))!==i.service&&!patch.menu)delete next.menu
      if(patch.suggested)next.suggested=true
    }
    if(Object.hasOwn(patch,'service')&&patch.service!==i.service&&!patch.stamp){
      next.stamp=''
      next.clock=patch.service==='lunch'?'12:00':'19:00'
      next.suggested=true
      delete next.inferredDay
      delete next.menu
    }
    return clean(next)
  }
  function reason(g,i,kind,quote){
    if(kind==='bill'){
      if(i.children&&quote)return t('成人菜单小计 '+fmt(quote.amount)+'++，儿童费用另询。','Adult menus '+fmt(quote.amount)+'++. Please confirm child rates.')
      if(!quote)return t(g.name+' 需要单独询价，已收录的菜品不足以估算整桌费用。',
        'Ask '+g.name+' for a quote. The listed dishes do not establish a table price.')
      return t(i.count+' 位，菜单小计 '+fmt(quote.amount)+'++。',i.count+' guests, '+fmt(quote.amount)+'++ for the menu.')+
        (budget(i,quote.amount)||t('未含服务费、消费税和酒水。',' Service, GST and drinks are extra.'))
    }
    if(kind==='enquiry')return t('我把人数、时间和菜单整理成了一段询位信息。您可以先读一遍，再决定是否联系餐厅。','Review the enquiry with the party size, time and proposed menus before contacting the restaurant.')
    if(kind==='book')return t('实际余位需餐厅确认。','Check availability directly. ')+fact(g,i,kind)
    if(kind==='compare')return t('先看最影响这次安排的差别。','Here is how these tables differ.')
    return kind?fact(g,i,kind):why(g,i)
  }
  function build(intent,{focus='',kind='',ids,compare=[],unrecognised=false,missingIndex=0}={}){
    const i=clean(intent)
    const matches=ids||rank(i)
    const first=focus||matches[0]
    const g=get(first)
    const badCount=i.vegCount>seating.adults(i)
    const invalid=i.dateIssue?t('“'+i.dateIssue+'”还不能确定日期，请选具体的一天。','Choose a valid date for “'+i.dateIssue+'”.'):
      i.confirmCount?t('这次一共几位？','How many guests in total?'):
      i.children>=i.count?t('请核对总人数，至少应有一位成人。','Check the party size. Include at least one adult.'):
      badCount&&i.children?t('请核对成人素食人数，儿童菜单需另询餐厅。','Check the number of vegetarian adults. Ask about child menus separately.'):
      badCount?t('素食人数超过总人数，请核对。','Check the party size and vegetarian count.'):
      g?conflict(g,i):''
    const quote=g&&!invalid?meal(g,i):null
    const choices=focus&&!matches.includes(focus)?[focus,...matches]:matches
    const comparison=kind==='compare'&&choices.length>1&&!invalid?
      [...new Set([...compare,first,...choices])].filter(id=>choices.includes(id)).slice(0,2):[]
    let answer=invalid?invalid:g&&i.service==='unlisted'?reservation.supply():g?reason(g,i,kind,quote):
      t('这组精选里没有同时符合要求的餐厅。','No featured venue meets all these requirements.')
    if(invalid)answer=invalid
    else if(missingIndex)answer=t('这次只有 '+matches.length+' 家，请从当前名单选择。','Only '+matches.length+' matches. Pick a listed venue.')
    else if(unrecognised)answer=t('这点我还无法核实。可以把它列入询位问题。','I cannot verify that from the available information. Check with the restaurant.')
    if(!invalid&&kind==='compare'&&comparison.length<2&&g)answer=t('当前只有一家可选，可以先放宽条件。','Only one match. Try changing the criteria.')
    return {intent:i,focus:first||'',ids:choices,kind,compare:comparison,answer,invalid,quote,unrecognised}
  }
  const menuRequest=/换(?:个|一|另一个|另一份|一份)?(?:套餐|菜单|一套)|贵的那套|便宜的那套|更贵的|贵一点的菜单|贵一点那套|另一套|第[一二三123]套|(?:两套|两份|不同)(?:套餐|菜单)|(?:cheaper|pricier|other|second|different|more expensive) menu/
  function menuOptions(g,i){
    const choice=serviceMenus(g,i)
    if(i.vegCount===seating.adults(i)&&choice.some(isVeg))return choice.filter(isVeg)
    return choice.filter(d=>!isVeg(d))
  }
  function menuQuestion(g,i,n,last){
    if(!g)return
    const list=menuOptions(g,i)
    const named=list.find(d=>n.includes(guides.label(d).toLowerCase()))
    if(!named&&!menuRequest.test(n))return
    const current=list.find(d=>d.id===i.menu)||list.find(d=>d.id===last?.quote?.menu)||list[0]
    const more=list.find(d=>d!==current)
    const order=list.slice().sort((a,b)=>a.price-b.price)
    const wanted=named||(/贵|pricier|more expensive/.test(n)?order.at(-1):/便宜|cheaper/.test(n)?order[0]:
      /第[一1]套/.test(n)?list[0]:/第[二2]套|second menu/.test(n)?list[1]:more)
    if(!wanted){
      const veg=serviceMenus(g,i).find(isVeg)
      if(current&&veg&&veg!==current)return t('这餐只有一份常规菜单，另一份是素食菜单。请根据客人的饮食要求选择。',
        'One standard menu is listed for this service. The other is vegetarian.')
      return t('这个时段未收录另一套合适的菜单。','No other matching menu is listed for this service.')
    }
    const before=meal(g,i,current.id),after=meal(g,i,wanted.id)
    if(!after||!before)return
    const delta=after.amount-before.amount
    const compare=/哪套|差多少|比较|对比|区别|difference|compare/.test(n)
    if(!compare)i.menu=wanted.id
    if(!delta)return t('当前选的是 '+guides.label(wanted)+'。','Currently on '+guides.label(wanted)+'.')
    return t((compare?'如果换成 ':'已换成 ')+guides.label(wanted)+'，整桌菜单'+(delta>0?'多 ':'少 ')+fmt(Math.abs(delta))+'。',
      (compare?'Switching to ':'Selected ')+guides.label(wanted)+' · '+fmt(Math.abs(delta))+(delta>0?' more':' less')+' for the table.')
  }
  function turn(q,last,hint){
    const n=normal(q)
    const reset=/重新开始|重新找|另开一餐|重新安排|new search|start over/.test(n)
    const prior=reset?null:last
    const i=update(prior?.intent||{},q)
    let kind=topic(n,hint)
    // A change to the guest list is not an enquiry about child policies.
    const removedKids=prior?.intent.children&&!i.children&&!i.confirmCount
    if(kind==='children'&&(removedKids||i.confirmCount))kind=''
    if(kind==='room'&&!i.room&&/包[厢房间]|private/.test(n)&&/去掉|不需要|取消|不用|不要|不强求|no private|without/.test(n))kind=''
    const targets=named(n)
    const word=!/第[一二三123]套/.test(n)&&n.match(/第\s*([一二两三四五六123456])\s*(?:家|个|间|项|款)?/)?.[1]
    const ordinal=word?Number(word)||'零一二三四五六'.indexOf(word.replace('两','二')):
      /前者|首家|\bfirst\b/.test(n)?1:/后者|\bsecond\b/.test(n)?2:/\bthird\b/.test(n)?3:0
    const browse=!menuRequest.test(n)&&intentWords.test(n)
    const request=/换成.*(?:法餐|中餐|粤菜|西餐|本地菜|新加坡菜)|换个菜系|不限菜系|推荐别|其他餐厅|其他选择|别的餐厅|别的法餐|别的粤菜|找家|有哪|不要包|不需要包|去掉包间|重新筛选|show all|any cuisine/.test(n)
    const changed=prior&&JSON.stringify(i)!==JSON.stringify(prior.intent)
    const kept=prior?.ids||[]
    const rows=rank(i)
    let focus=targets[0]?.id||''
    const missingIndex=ordinal&&!kept[ordinal-1]&&!rows[ordinal-1]?ordinal:0
    if(!focus&&ordinal)focus=kept[ordinal-1]||rows[ordinal-1]||''
    if(!focus&&browse){
      const at=rows.indexOf(prior?.focus)
      focus=rows[(at+1)%Math.max(1,rows.length)]||''
    }
    if(!focus&&prior&&!request&&!browse&&(!changed||prior.locked||rows.includes(prior.focus)))focus=prior.focus
    if(!focus&&i.menu&&!request&&!browse)focus=dish(i.menu)?.store||''
    if(i.menu&&focus&&dish(i.menu)?.store!==focus)delete i.menu
    const menuAnswer=targets.length<2&&menuQuestion(get(focus||rows[0]),i,n,prior)
    if(menuAnswer)kind='menus'
    else if(targets.length>=2||prior?.compare?.length&&/哪家便宜|哪个更便宜|谁便宜|差多少|更贵|cheaper|difference|more expensive/.test(n))kind='compare'
    const compare=targets.length>1?targets.map(g=>g.id):kind==='compare'&&prior?.compare?.length?prior.compare:[]
    const all=compare.length?[...new Set([...compare,...rows])]:
      !changed&&prior&&!request&&!browse?kept:focus?[...new Set([focus,...rows])]:rows
    const confirmed=prior&&!changed&&/(?:改回|改成|照旧|还是|不对|说错了|不是|不变|不动|没变|keep|still|actually|same time)/i.test(n)&&
      /\d+\s*(?:位|个?人|点|:|people|guests?)|时间|人数|same time/.test(n)
    const unknown=!!prior&&!confirmed&&!kind&&!changed&&!ordinal&&!targets.length&&!request&&!browse&&!reset
    const data=build(i,{focus,kind,compare,ids:all,missingIndex,unrecognised:unknown})
    if(missingIndex)data.missingIndex=missingIndex
    if(confirmed&&!kind&&!data.invalid&&!targets.length){data.reconfirmed=true;data.answer=t('好，其他安排照旧。','We’ll keep the other details as they were.')}
    if(menuAnswer&&!data.invalid)data.answer=menuAnswer
    if(removedKids&&!kind&&!data.invalid&&i.service!=='unlisted'){
      data.answer=t('已取消儿童席位，按 '+i.count+' 位成人估算。',
        'Child seats removed. Estimating for '+i.count+(i.count===1?' adult.':' adults.'))
    }
    if(data.compare.length)data.ids=[...new Set([...data.compare,...data.ids])]
    if(prior&&i.service!==prior.intent.service&&(!kind||kind==='bill'))explainChange(data,prior)
    data.locked=!!(targets.length||ordinal||prior?.locked&&prior.focus===focus&&!request)
    return data
  }
  function explainChange(data,last){
    if(data.intent.children!==last.intent.children||data.focus!==last.focus||!data.quote||!last.quote||data.intent.count!==last.intent.count||
        data.intent.vegCount!==last.intent.vegCount)return
    const diff=data.quote.amount-last.quote.amount
    if(!diff)return
    const to=data.intent.service==='lunch'?t('午餐','Lunch'):t('晚餐','Dinner')
    const from=last.intent.service==='lunch'?t('午餐','lunch'):t('晚餐','dinner')
    data.answer=t('同样 '+data.intent.count+' 位，'+to+'的菜单小计比'+from+(diff>0?'高 ':'低 ')+fmt(Math.abs(diff))+'。',
      to+' for '+data.intent.count+' costs '+fmt(Math.abs(diff))+(diff>0?' more':' less')+' than '+from+' before fees.')
    data.delta=diff
  }
  function revise(last,patch={},focus='',kind=''){
    const next=change(last.intent,patch)
    const data=build(next,{focus:focus||(last.locked?last.focus:''),kind:kind||(!Object.keys(patch).length?last.kind:''),
      ids:!Object.keys(patch).length?last.ids:undefined,compare:last.compare})
    data.locked=!!focus||last.locked&&data.focus===last.focus
    if(data.compare.length)data.ids=[...new Set([...data.compare,...data.ids])]
    if(Object.keys(patch).length&&data.focus)data.ids=[...new Set([data.focus,...data.ids])]
    if(next.service!==last.intent.service)explainChange(data,last)
    return data
  }
  // Price the same service that the guest will see after tapping, including
  // a menu and a time they explicitly chose in an earlier turn.
  function switchService(data,entries){
    const {intent:i,focus,quote}=data
    if(!quote||!focus||data.invalid||data.compare.length)return
    const service=i.service==='lunch'?'dinner':'lunch'
    const earlier=entries.map(x=>x.advice).reverse().find(a=>a.focus===focus&&
      a.intent.service===service&&a.intent.day===i.day&&a.intent.vegCount===i.vegCount)?.intent
    const patch=earlier?{service,stamp:earlier.stamp,clock:earlier.clock,menu:earlier.menu,
      suggested:earlier.suggested}:{service}
    const next=revise(data,patch,focus)
    if(!next.quote||next.quote.amount===quote.amount)return
    const now=new Date(Date.now()+8*3600000).toISOString().slice(0,16)
    if(next.intent.stamp&&next.intent.stamp<=now)return
    return next
  }
  function seed(g,i={},kind='',menu){
    const result=build({...i,...(menu?{menu:menu.id,service:period(menu)||i.service}:{})},{focus:g.id,kind})
    result.ids=[...new Set([g.id,...result.ids])]
    result.locked=true
    return result
  }
  return {handles,draft,turn,revise,switchService,seed,fromPlan,meal,fmt,menuOptions,limit,budget,fact,why,alert,conflict,serviceMenus,clean,change,build}
})()
