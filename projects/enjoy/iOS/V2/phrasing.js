// The transcript and labels keep their original spelling and currency. Only
// these spoken lines use a pronunciation, with the source range kept for focus.
const phrasing=(()=>{
  const numerals='零一二三四五六七八九'
  function number(n){
    if(n<10)return numerals[n]
    if(n<20)return '十'+(n===10?'':numerals[n%10])
    if(!Number.isSafeInteger(n)||n>99999999)return String(n)
    for(const [scale,name] of [[10000,'万'],[1000,'千'],[100,'百'],[10,'十']]){
      if(n<scale)continue
      const top=Math.floor(n/scale),rest=n%scale
      const head=(top===2&&scale>=1000?'两':number(top))+name
      if(!rest)return head
      return head+(rest<scale/10?'零':'')+(rest>=10&&rest<20?'一':'')+number(rest)
    }
  }
  function clock(h,m){
    const period=h>=18?'晚上':h>12?'下午':h===12?'中午':h<6?'凌晨':'上午'
    return period+(h%12===2?'两':number(h%12||12))+'点'+
      ({0:'',15:'一刻',30:'半'}[m]??(m<10?'零':'')+number(m)+'分')
  }
  function pronounce(raw,lang){
    if(lang!=='zh')return raw.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g,(_,h,m)=>
      (+h%12||12)+(m==='00'?'':':'+m)+(+h<12?' a.m.':' p.m.'))
    return raw.replace(/\bOdette\b/gi,'奥黛特')
      .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g,(_,h,m)=>clock(+h,+m))
      .replace(/(\d+)\s*(?:人(?!均|民币)|位)/g,(_,n)=>(+n===2?'两':number(+n))+'位')
      .replace(/(\d[\d,]*)(?:\.(\d+))?\s*(?=新币|新元|元|美元|瓶|岁|小时|分钟|道|份|席|毫升)/g,
        (_,n,f)=>number(Number(n.replaceAll(',','')))+(f?'点'+[...f].map(x=>numerals[x]).join(''):''))
      .replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g,'$1').trim()
  }
  // Pauses are relative to the end of actual speech. A correction lands
  // promptly. A separate thought or a monetary figure has more space.
  const gap={ack:115,detail:175,guide:215,quote:275,caution:260,question:220}
  function score(items,lang=s.lang){
    let text=''
    const sections=[]
    for(const {zone='',line,tone='guide',say,pause} of items){
      if(!line)continue
      const prefix=text?' ':''
      if(text.length+prefix.length+line.length>260&&text)break
      const fragment=Array.from(line).slice(0,260).join('')
      const spoken=say||pronounce(fragment,lang)
      if(!spoken)continue
      sections.push({zone,at:text.length+prefix.length,length:fragment.length,say:spoken,tone,pause:pause??gap[tone]})
      text+=prefix+fragment
    }
    return {text,sections}
  }
  function plain(text,lang,translated=false){
    const clean=String(text||'').replaceAll(' · ',lang==='zh'?'，':', ')
    if(translated)return score([{line:clean,say:clean.slice(0,260)}],lang)
    const lines=clean.split(/(?<=[。？！])|(?<=[.!?])\s+/).filter(x=>x.trim())
    return score(lines.slice(0,12).map(line=>({line:line.trim(),tone:/[?？]$/.test(line)?'question':'guide'})),lang)
  }
  function correction(text){
    return /(?:改成|改为|改回|改到|换成|换到|说错|不对|不是|还是|算了|推迟|提前|actually\b|instead\b|make it\b|go back\b)/i.test(text)
  }
  // Never treat a quoted line for a waiter as a command to this assistant.
  const quoted=/^(?:请)?(?:帮我)?(?:翻译|问店员|对店员说|translate\b)|(?:翻译成|译成)[中英法日德韩]/i
  const floor=/^(?:(?:哎呀|[嗯哎诶啊])[，, ]*)?(?:请)?(?:先)?(?:稍等(?:一下子?)?|等一?下|等会儿?|等一?等|等$|停一?下|停(?=$|[，,。！! ])|别说了|打住|让我想想|我想想|hold on\b|wait\b|stop speaking\b)[，,。！!、… ]*/i
  function directive(raw){
    let q=raw.trim().replace(/[。！.!？? ]+$/,'')
    if(quoted.test(q))return {q:raw,quoted:true}
    // A leading “等一下” followed by new information gives the guest
    // the floor for a correction, not a request to cancel the conversation.
    const before=q
    q=q.replace(floor,'').trim().replace(floor,'').trim()
    if(!q&&before)return {pause:true,q:''}
    if(quoted.test(q))return {q,quoted:true}
    // Pacing and requests for discretion stay local to this open conversation.
    let prices,pace
    const slower=/^(?:麻烦|能不能|请|能)?(?:您|你)?(?:语速放慢(?:一些|一点)?|(?:说|讲|念)(?:得)?慢(?:一?点|一些)(?:儿)?|慢(?:一?点|一些)(?:儿)?(?:说|念|讲)|(?:刚才那句|刚才那段)慢一?点|slow(?:er| down))(?:吗|吧| please)?[，,。 ]*/i
    const normal=/^(?:请)?(?:恢复(?:正常)?语速|正常语速|照常说|normal speed)[，,。 ]*/i
    if(slower.test(q)){pace='slow';q=q.replace(slower,'')}
    else if(normal.test(q)){pace='normal';q=q.replace(normal,'')}
    // A short clarification must not create a new proposal or consume undo.
    const detail=q.replace(/[，,。 ]/g,'')
    const ask=detail.match(/^(?:刚才(?:的|那[个笔句])?|请|麻烦|你)?(金额|价格|总价|总共|数字|餐费|费用|菜单小计|时间|几点|人数|几位|多少位)(?:是)?(?:多少(?:钱)?|几点半?|几位|没听清|多少来着|再(?:说|报|念)一遍|慢一?点(?:说|报|念)(?:一遍)?|再慢一?点(?:说|报|念)(?:一遍)?|来着|啊|呢)?$/)
    if(ask){
      const focus=/时间|几点/.test(ask[1])?'clock':/人数|几位|多少位/.test(ask[1])?'party':'cost'
      return {q,focus,pace:pace||(/慢/.test(q)?'slow':undefined)}
    }
    const privateWords=/(?:请)?(?:只说安排(?:就好)?|只说时间和人数|(?:价格|金额)留在屏幕上|(?:别|不要|不用)(?:提钱|说钱|念数字|报数字|报数)|(?:预算|费用|价格|金额)(?:就)?(?:不用|不要|别)(?:说|报|念)(?:了|出来)?|(?:先)?(?:不用|不要|别)(?:提|报|说出)(?:预算|价格|金额|费用)|不提(?:预算|金额|价格|费用)|skip (?:the )?(?:prices?|numbers?|costs?))/i
    const restore=/(?:可以报价格了|可以说价格了|恢复报价|把价格也念出来|include prices)/i
    if(privateWords.test(q)){prices=false;q=q.replace(privateWords,'')}
    else if(restore.test(q)){prices=true;q=q.replace(restore,'')}
    q=q.replace(/^[，,。！!?？、 ]+|[，,。！!?？、 ]+$/g,'')
    const more=/^(?:请)?(?:接着说(?:吧)?|继续(?:说|讲|念|刚才的)?|刚才说到哪(?:了|儿了)?|往下说|go on|continue|carry on)$/i.test(q)
    const repeat=/^(?:请)?(?:再说一遍|重说一遍|再念一遍|没听清|重复一下|repeat(?: that)?|say (?:that|it) again)$/i.test(q)
    return {q,prices,pace,more:more||!!pace&&!q,repeat}
  }
  function timing(text,follow){
    const q=text.trim().replace(/[。！.!，,、… ]+$/,'')
    const control=directive(q)
    const holding=control.pause
    const incomplete=/(还有|然后|以及|但是|我想|比如|预算|人均|不要|不对|说错了|改成|改为|改到|改回|还是|不[是，]|时间呢?|推迟|提前|再加|等我想想|\b(?:and|but|also|with|under|actually|make it|instead of))$/i.test(q)
    if(holding||incomplete&&!(follow&&control.focus))return {silence:holding?4600:3800,review:1800,incomplete:true}
    const short=follow&&!quoted.test(q)&&q.length<55&&
      (control.more||control.repeat||control.focus||correction(q)||/(?:[位人]|点半?|半小时|分钟|上一版|接着说|再说一遍|只说安排|能带酒吗|guests?|minutes?|later|earlier)$/i.test(q))
    return short?{silence:960,review:540}:{silence:2100,review:1550}
  }
  return {pronounce,score,plain,directive,timing,correction}
})()
