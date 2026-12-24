// Creates a fresh database and synthetic identities. No deployed services.
import {spawn,execFileSync} from 'node:child_process'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createRequire} from 'node:module'
const groups=createRequire(import.meta.url)('../V2/sg-catalog.js')
const g=groups[0],dish='sg-'+g.code+'-'+g.outlets[0][0]+'-'+g.items[0][0]
const dir=await mkdtemp(join(tmpdir(),'enjoy-community-'))
const file=join(dir,'test.sqlite')
function admin(...args){
 const stdout=execFileSync(process.execPath,['--no-warnings',fileURLToPath(new URL('./community-admin.mjs',import.meta.url)),...args],
   {encoding:'utf8',env:{...process.env,ENJOY_COMMUNITY_DB:file}})
 return stdout.trim()?stdout.trim().split('\n').map(line=>JSON.parse(line)):[]
}
let server,root
async function start(port=0){
 server=spawn(process.execPath,[fileURLToPath(new URL('./community-server.mjs',import.meta.url))],
  {env:{...process.env,PORT:String(port),ENJOY_COMMUNITY_DB:file,ENJOY_COMMUNITY_ORIGIN:''},stdio:['ignore','pipe','inherit']})
 root=await new Promise((resolve,reject)=>{
   server.once('exit',()=>reject(Error('Server exited before startup')))
   server.stdout.once('data',data=>resolve(data.toString().trim().split(' ').at(-1)))
 })
}
async function close(){
 if(server?.exitCode==null&&server?.pid){const ended=once(server,'exit');server.kill('SIGTERM');await ended}
}
function visitor(){
 let cookie=''
 return async(op,body={},expected=200)=>{
  const result=await fetch(root+'api/community',{method:'POST',headers:{'Content-Type':'application/json','X-Enjoy-Client':'1',Origin:new URL(root).origin,Cookie:cookie},body:JSON.stringify({op,...body})})
  const updated=result.headers.get('set-cookie')
  if(updated){
   assert.match(updated,/HttpOnly/)
   cookie=updated.split(';')[0]
  }
  const data=await result.json()
  assert.equal(result.status,expected,op+': '+data.error)
  return data
 }
}
try{
 await start()
 const a=visitor(),b=visitor(),guest=visitor()
 const A={name:'榕树边',password:randomUUID()},B={name:'午后食客',password:randomUUID()}
 const u=(await a('register',A)).me,v=(await b('register',B)).me
 assert.notEqual(u.id,v.id)
 await guest('register',A,409)
 assert.equal((await guest('feed')).me,null)
 assert.equal((await b('feed')).posts.length,0)
 const photo=await readFile(new URL('../V2/images/menu-lobster.jpg',import.meta.url))
 const draft={dish,text:'汤底浓，适合分享。',again:'yes',photos:['data:image/jpeg;base64,'+photo.toString('base64')],draft:randomUUID()}
 await a('publish',{...draft,companions:'private'},400)
 await a('publish',{...draft,dish:'unlisted'},400)
 const post=(await a('publish',draft)).post
 assert.equal(post.author.id,u.id)
 assert.equal(post.photos.length,1)
 assert.equal((await a('publish',draft)).post.id,post.id)
 assert.equal((await b('feed')).posts.length,1)
 assert.match((await b('photo',{image:post.photos[0]})).image,/^data:image\/jpeg;base64,/)
 const ref={post:post.id}
 await guest('like',{...ref,on:true},401)
 await b('withdraw',ref,403)
 await b('follow',{user:u.id,on:true})
 assert.equal((await b('feed',{filter:'following'})).posts[0].id,post.id)
 assert.deepEqual((await b('session')).followingPeople,[u])
 assert.equal((await b('feed',{filter:'dish',dish})).posts[0].id,post.id)
 assert.deepEqual((await b('feed',{filter:'author',author:u.id})).subject,u)
 await b('feed',{filter:'dish',dish:'private-menu'},400)
 await Promise.all([b('like',{...ref,on:true}),b('like',{...ref,on:true})])
 const reply={...ref,text:'周日去试一试',draft:randomUUID()}
 await b('reply',reply);await b('reply',reply)
 const fresh=(await a('detail',ref))
 assert.equal(fresh.post.likes,1)
 assert.equal(fresh.post.replies.length,1)
 assert.equal(fresh.unread,3)
 assert.equal(fresh.post.replies[0].who,v.id)
 const replyID=fresh.post.replies[0].id
 await a('report',{...ref,reply:replyID,reason:'重复内容'})
 assert.equal(admin('reports')[0].target,replyID)
 admin('hide',replyID)
 assert.equal((await a('detail',ref)).post.replies.length,0)
 assert.equal((await a('session')).unread,2)
 assert.deepEqual(admin('reports'),[])
 assert.equal(admin('hidden')[0].target,replyID)
 admin('restore',replyID)
 assert.equal((await a('detail',ref)).post.replies.length,1)
 await b('like',{...ref,on:true,expected:u.id},401)
 await guest('publish',draft,401)
 await a('seen',{last:fresh.events[0].id})
 assert.equal((await a('session')).unread,0)
 await a('removeReply',{...ref,reply:fresh.post.replies[0].id},403)
 const port=new URL(root).port
 await close();await start(port)
 assert.equal((await b('session')).me.id,v.id)
 assert.equal((await a('detail',ref)).post.replies[0].text,reply.text)
 await b('removeReply',{...ref,reply:fresh.post.replies[0].id})
 assert.equal((await a('detail',ref)).post.replies.length,0)
 await b('like',{...ref,on:false})
 await b('report',{...ref,reason:'内容不准确'})
 assert.equal(admin('reports')[0].target,post.id)
 admin('hide',post.id)
 assert.deepEqual((await guest('feed')).posts,[])
 await b('photo',{image:post.photos[0]},404)
 await b('detail',ref,404)
 admin('restore',post.id)
 assert.equal((await b('feed')).posts.length,1)
 await b('report',{...ref,reason:'广告'})
 admin('dismiss',post.id)
 assert.deepEqual(admin('reports'),[])
 assert.equal((await guest('feed')).posts.length,1)
 await b('block',{user:u.id,on:true})
 assert.equal((await b('feed')).posts.length,0)
 await b('feed',{filter:'author',author:u.id},404)
 assert.equal((await b('feed',{filter:'dish',dish})).posts.length,0)
 await b('detail',ref,404)
 await b('block',{user:u.id,on:false})
 await a('logout')
 assert.equal((await a('session')).me,null)
 await a('login',A)
 await a('withdraw',ref)
 await b('detail',ref,404)
 await b('photo',{image:post.photos[0]},404)
 const message={text:'想看到菜单价格',version:'Test',delivery:randomUUID()}
 const receipt=await b('feedback',message)
 assert.deepEqual(await b('feedback',message),receipt)
 const queue=admin('queue')
 assert.equal(queue.length,1)
 assert.equal(queue[0].text,'想看到菜单价格')
 admin('close',queue[0].target)
 assert.deepEqual(admin('feedback'),[])
 await b('deleteAccount',{password:B.password})
 await b('login',B,401)
 await close()
 const db=new DatabaseSync(file,{readOnly:true})
 assert.equal(db.prepare('SELECT text FROM feedback').get().text,'想看到菜单价格')
 assert.equal(db.prepare('SELECT count(*) n FROM people').get().n,1)
 db.close()
 console.log('PASS two real accounts, JPEG, persistence across restart, reader and author boundaries, idempotent interactions, inbox, blocking, feedback, moderation and restore, deletion')
}finally{await close();await rm(dir,{recursive:true,force:true})}

