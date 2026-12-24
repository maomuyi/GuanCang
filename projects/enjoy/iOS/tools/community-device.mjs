// Only the opt-in Mac loopback launcher provides this endpoint. The public
// deployment never accepts private menu photos or their text for processing.
import {spawn} from 'node:child_process'
import {ClientError} from './community-store.mjs'

let running=0,prices
function execute(binary,operation,input){
  return new Promise((resolve,reject)=>{
    const task=spawn(binary,[operation],{timeout:operation==='read'?42000:13000,stdio:['pipe','pipe','ignore']})
    const chunks=[]
    let size=0
    const error=()=>reject(new ClientError('unavailable',503))
    task.stdin.on('error',()=>{})
    task.once('error',error)
    task.stdout.on('data',c=>{
      size+=c.length
      if(size>2_000_000)task.kill()
      else chunks.push(c)
    })
    task.once('close',status=>{
      if(status!==0||size>2_000_000)return error()
      try{resolve(JSON.parse(Buffer.concat(chunks)))}catch{error()}
    })
    task.stdin.end(input)
  })
}

// Matches the fixed currency feed in the app. No client data in the request.
async function quotes(){
  const url='https://api.frankfurter.dev/v2/rates?base=SGD&quotes=CNY,USD,EUR,JPY,THB,MYR,HKD,GBP,KRW'
  const response=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error',credentials:'omit'})
  if(response.status!==200)throw new ClientError('unavailable',503)
  let json=''
  for await(const chunk of response.body){
    json+=Buffer.from(chunk).toString('utf8')
    if(json.length>8192)throw new ClientError('unavailable',503)
  }
  const rows=JSON.parse(json)
  if(!Array.isArray(rows)||rows.length!==9)throw new ClientError('unavailable',503)
  return rows
}
export async function deviceRequest(binary,data){
  const {action,...fields}=data
  if(action==='exchangeRates'&&!Object.keys(fields).length){
    if(!prices||prices.expires<=Date.now())prices={value:quotes(),expires:Date.now()+60000}
    return prices.value
  }
  if(running>=2)throw new ClientError('limit',429)
  running++
  try{
    if(action==='read'&&Object.keys(fields).length===1&&typeof fields.photo==='string'&&
       /^data:image\/jpeg;base64,[\da-z+/]+=*$/i.test(fields.photo)){
      const input=Buffer.from(fields.photo.slice(23),'base64')
      if(input.length<30||input.readUInt16BE()!==0xffd8)throw new ClientError('photo')
      return await execute(binary,action,input)
    }
    if(action==='translateMenu'&&Object.keys(fields).length===3&&Array.isArray(fields.lines)&&
       fields.lines.length<=40&&fields.lines.every(line=>typeof line==='string'&&line.length<=400)&&
       typeof fields.source==='string'&&typeof fields.target==='string')
      return await execute(binary,action,JSON.stringify(fields))
    throw new ClientError('invalid')
  }finally{running--}
}
