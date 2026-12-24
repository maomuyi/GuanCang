// Local by default. To run behind TLS set ENJOY_COMMUNITY_ORIGIN to the
// exact public origin. Bind stays on loopback in both modes.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname,join} from 'node:path'
import {openStore,ClientError} from './community-store.mjs'
import {deviceRequest} from './community-device.mjs'
const root=fileURLToPath(new URL('../V2/',import.meta.url))
const types={'.css':'text/css','.js':'text/javascript','.json':'application/json','.html':'text/html',
 '.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.m4a':'audio/mp4'}
const port=Number(process.env.PORT??8415)
const configured=process.env.ENJOY_COMMUNITY_ORIGIN||''
const localTools=!configured&&process.platform==='darwin'&&process.env.ENJOY_LOCAL_MENU_TOOL
if(configured&&(!configured.startsWith('https://')||new URL(configured).origin!==configured))throw Error('Expected an HTTPS origin')
process.umask(0o077)
const store=openStore()
const limits=new Map()
let activeUploads=0, activeAuth=0
function allowance(kind,identity,limit){
 const now=Date.now(),bucket=kind+'-'+identity
 const last=limits.get(bucket)
 if(last&&now<last.end){
  if(last.count>=limit)throw new ClientError('limit',429)
  last.count++
 }else limits.set(bucket,{count:1,end:now+60000})
 if(limits.size>3000)for(const [k,v] of limits)if(v.end<=now)limits.delete(k)
}
function json(res,status,body){
 if(!res.writable||res.headersSent)return
 const data=Buffer.from(JSON.stringify(body))
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':data.length})
 res.end(data)
}
async function staticFile(req,res){
 const name=req.url.split('?')[0].slice(1)||'index.html'
 const common=/^(?:[0-7]|sg-[a-z-]+)\.jpg$/.test(name)
 if(!common&&!/^(?:(?:images|speech)\/)?[\w-]+\.(?:js|css|json|webp|jpg|png|svg|m4a)$/.test(name)&&!['index.html','join.html'].includes(name))
  return json(res,404,{error:'missing'})
 const path=join(common?join(root,'..','..'):root,name)
 let data
 try{data=await readFile(path)}catch{return json(res,404,{error:'missing'})}
 if(name==='index.html'){
  data=Buffer.from(data.toString('utf8')
    .replace('<title>ENJOY</title>','<meta name="enjoy-community" content="same-origin">'+
      (localTools?'<meta name="enjoy-local-menu" content="mac">':'')+'<title>ENJOY</title>')
    .replace("connect-src 'none'","connect-src 'self'").replaceAll(' file:',''))
 }
 if(name.startsWith('images/')||name.startsWith('speech/'))res.setHeader('Cache-Control','private, max-age=3600')
 res.writeHead(200,{'Content-Type':types[extname(name)],'Content-Length':data.length})
 res.end(req.method==='HEAD'?undefined:data)
}
const server=createServer({headersTimeout:7000,requestTimeout:20000,maxHeaderSize:12288},async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 const origin=configured||'http://127.0.0.1:'+server.address().port
 const {host,origin:source,'sec-fetch-site':site}=req.headers
 if(host!==new URL(origin).host||source&&source!==origin)return json(res,403,{error:'origin'})
 if(['GET','HEAD'].includes(req.method))return staticFile(req,res).catch(()=>json(res,500,{error:'unavailable'}))
 const device=localTools&&source===origin&&req.url==='/api/device'
 if(req.method!=='POST'||(!device&&req.url!=='/api/community'))return json(res,404,{error:'missing'})
 if(req.headers['x-enjoy-client']!=='1'||(site&&site!=='same-origin')||
    req.headers['content-type']?.split(';')[0]?.trim()!=='application/json')return json(res,403,{error:'origin'})
 const size=Number(req.headers['content-length'])
 if(!Number.isInteger(size)||size<2||size>7_000_000)return json(res,413,{error:'size'})
 const cookie=configured?'__Host-enjoyCommunity':'enjoyCommunity'+server.address().port
 const session=req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(cookie+'='))?.split('=')[1]||''
 let auth=false,upload=false
 try{
  const ip=configured?(req.headers['x-real-ip']||req.socket.remoteAddress):req.socket.remoteAddress
  allowance('all',ip,1200)
  if(size>12000){
    if(activeUploads>=4)throw new ClientError('limit',429)
    activeUploads++;upload=true
  }
  const chunks=[]
  for await(const chunk of req)chunks.push(chunk)
  let msg
  try{msg=JSON.parse(Buffer.concat(chunks).toString())}catch{throw new ClientError('invalid')}
  if(device){
    if(!msg||typeof msg!=='object'||Array.isArray(msg))throw new ClientError('invalid')
    allowance('device',ip,60)
    return json(res,200,await deviceRequest(localTools,msg))
  }
  if(typeof msg?.op!=='string')throw new ClientError('invalid')
  if(['register','login','deleteAccount'].includes(msg.op)){
    allowance('auth',ip,24)
    if(activeAuth>=4)throw new ClientError('limit',429)
    activeAuth++;auth=true
  }
  if(['reply','feedback','publish','report'].includes(msg.op))allowance('write',ip,60)
  const result=await store.execute(msg,session)
  if('session' in result)res.setHeader('Set-Cookie',cookie+'='+(result.session||'')+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+
   (result.session?2592000:0)+(configured?'; Secure':''))
  json(res,200,result.body)
 }catch(error){
  if(error instanceof ClientError)json(res,error.status,{error:error.message})
  else json(res,503,{error:'unavailable'})
 }finally{
  if(upload)activeUploads--
  if(auth)activeAuth--
 }
})
server.maxConnections=128
server.keepAliveTimeout=3500
server.setTimeout(localTools?48000:25000)
server.listen(port,'127.0.0.1',()=>console.log('ENJOY discovery http://127.0.0.1:'+server.address().port+'/'))
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
 server.close(()=>{store.close();process.exit(0)})
 server.closeIdleConnections()
})

