// This boundary accepts only coarse categories, never a free-text prompt or a record.
export const welcomeModel='deepseek-v4.1-flash'
const cities={sg:'新加坡',kl:'吉隆坡',tokyo:'东京'}
const periods=['凌晨','早晨','午间','午后','傍晚','夜深']
const habits=['未知','常独食','常两人同席','常多人小聚']
const tasks={
  lunch:'今天午餐，想试试品鉴菜单',room:'今晚，想找间安静的包间',
  dinner:'今晚，想试试品鉴菜单',later:'明晚，想找间安静的包间',
  french:'明天午餐，想吃法餐',taste:'明晚，想试试品鉴菜单',
  saved:'想看看收藏餐厅的招牌菜',plan:'查看今天的用餐计划',table:'回到这一桌继续点菜',ask:'邀请客人说说人数和口味'
}
const system=`你为 ENJOY 写中文餐饮顾问开场。只输出 JSON {"title":"…","caption":"…"}。
title 是朋友会当面问的一句短问题，5至14字。围绕这次能做的事，直接问想吃什么、需要包间吗、要不要看看今天的安排。用自然口语，不用古风、押韵、比喻、口号或欢迎词。不复述下方请求，不猜客人的行程、天气和偏好，不暗示已经订位。
caption 是客人可以点选的白话请求，10至20字，呼应上句。改写给定请求，逐字保留日期词、人数、品鉴菜单、法餐、安静、包间等指定条件，不要另加人数、时间、店名、金额或条件。查看计划、回到餐桌、收藏与非新加坡场景的按钮由系统提供，caption 留空。`
export function welcomeRequest(c){
  if(!c||typeof c.city!=='string'||typeof c.task!=='string'||!Object.hasOwn(cities,c.city)||!Object.hasOwn(tasks,c.task)||
     ![c.period,c.month,c.habit,c.guests].every(Number.isInteger)||!periods[c.period]||
     c.month<1||c.month>12||!habits[c.habit]||c.guests<0||c.guests>8)throw Error('InvalidInput')
  const count=c.guests?'一两三四五六七八'[c.guests-1]+'位':''
  const content=[cities[c.city],c.month+'月',c.weekend?'周末':'工作日',periods[c.period],
    '过往计划倾向：'+habits[c.habit],c.returning?'有用餐记录':'无用餐记录',
    '请求：'+tasks[c.task].replace('，','，'+(count?count+'，':''))].join('。')
  return {model:welcomeModel,enable_thinking:false,max_tokens:100,temperature:.5,
    response_format:{type:'json_object'},messages:[{role:'system',content:system},{role:'user',content}]}
}
export async function generateWelcome(post,context){
  const data=await post('welcome','/compatible-mode/v1/chat/completions',welcomeRequest(context),4500)
  const choice=data.choices?.[0]
  if(choice?.finish_reason!=='stop')throw Error('Incomplete')
  const {title,caption}=JSON.parse(choice.message.content)
  if(typeof title!=='string'||typeof caption!=='string'||/君|汝|何妨|可否|雅集|舌尖/.test(title)||
    (context.city!=='tokyo'&&/[春夏秋冬雪霜]/.test(title)))throw Error('InvalidCard')
  return {title,caption}
}
