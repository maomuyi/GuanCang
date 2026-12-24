// Persistent public reviews. The device's meal library and private drafts never enter this schema.
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { homedir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const catalog=createRequire(import.meta.url)('../V2/sg-catalog.js')
const dishes=new Set()
for(const group of catalog)for(const [slug] of group.outlets)for(const [item] of group.items)
  dishes.add('sg-'+group.code+'-'+slug+'-'+item)
const hash=promisify(scrypt),digest=v=>createHash('sha256').update(v).digest('hex')
const derive=(password,salt)=>hash(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
export const defaultPath=()=>resolve(process.env.ENJOY_COMMUNITY_DB||join(homedir(),'.local','share','enjoy','community.sqlite'))
export class ClientError extends Error{
  constructor(code,status=400){super(code);this.status=status}
}
function check(valid,code='invalid',status){if(!valid)throw new ClientError(code,status)}
const key=(id,prefix)=>{
  check(typeof id==='string'&&id.startsWith(prefix)&&/^[1-9]\d{0,14}$/.test(id.slice(prefix.length)))
  return Number(id.slice(prefix.length))
}
function fields(data,names){
  check(Object.keys(data).every(k=>k==='op'||names.includes(k)))
}
function clean(text,max,min=1){
  check(typeof text==='string')
  const value=text.trim()
  check(value.length>=min&&value.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/u.test(value))
  return value
}
function nonce(value){
  check(typeof value==='string'&&/^[a-z0-9-]{10,70}$/i.test(value))
  return value
}
const publicId=n=>'u'+n
function account(row){return {id:publicId(row.id),name:row.name}}
const ttl=30*86400000

// Only accept bounded JPEGs produced by the composer. Drop EXIF, IPTC and
// comments once more on the server before any bytes are made public.
async function picture(src){
  check(typeof src==='string'&&src.length<=1100000&&/^data:image\/jpeg;base64,[\da-z+/]+=*$/i.test(src),'photo')
  const input=Buffer.from(src.slice(src.indexOf(',')+1),'base64')
  check(input.length>15&&input.readUInt16BE(0)===0xffd8,'photo')
  let valid=false
  for(let i=2;i+10<input.length;){
    if(input[i]!==255)break
    const mark=input[i+1],n=input.readUInt16BE(i+2)
    if(n<2||i+n+2>input.length)break
    if([0xc0,0xc1,0xc2].includes(mark)){
      const w=input.readUInt16BE(i+7),h=input.readUInt16BE(i+5)
      valid=w>0&&h>0&&Math.max(w,h)<=1600
      break
    }
    i+=2+n
  }
  check(valid,'photo')
  return new Promise((ok,fail)=>{
    const child=spawn('jpegtran',['-copy','none','-maxmemory','32m'],{timeout:5000,stdio:['pipe','pipe','ignore']})
    const chunks=[]
    let size=0
    child.on('error',()=>fail(new ClientError('photoUnavailable',503)))
    child.stdin.on('error',()=>{})
    child.stdout.on('data',part=>{size+=part.length;if(size>850000)child.kill();else chunks.push(part)})
    child.on('close',status=>{
      if(status!==0||size<20||size>850000)return fail(new ClientError('photo'))
      ok(Buffer.concat(chunks))
    })
    child.stdin.end(input)
  })
}
export function openStore(file=defaultPath()){
  if(file!==':memory:')mkdirSync(dirname(file),{recursive:true,mode:0o700})
  const db=new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4500;')
  db.exec([
    'CREATE TABLE IF NOT EXISTS people (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, handle TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,hash BLOB NOT NULL,created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0)',
    'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, expires INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, author INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, dish TEXT NOT NULL, text TEXT NOT NULL, again TEXT NOT NULL, created INTEGER NOT NULL, draft TEXT NOT NULL, UNIQUE(author,draft))',
    'CREATE TABLE IF NOT EXISTS photos (id INTEGER PRIMARY KEY AUTOINCREMENT, post INTEGER NOT NULL REFERENCES posts ON DELETE CASCADE, bytes BLOB NOT NULL)',
    'CREATE TABLE IF NOT EXISTS replies (id INTEGER PRIMARY KEY AUTOINCREMENT, post INTEGER NOT NULL REFERENCES posts ON DELETE CASCADE, author INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, text TEXT NOT NULL,created INTEGER NOT NULL, draft TEXT NOT NULL, UNIQUE(author,draft))',
    'CREATE TABLE IF NOT EXISTS likes (person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, post INTEGER NOT NULL REFERENCES posts ON DELETE CASCADE, PRIMARY KEY(person,post))',
    ...['follows','blocks'].map(table=>'CREATE TABLE IF NOT EXISTS '+table+' (person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, other INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, PRIMARY KEY(person,other), CHECK (person<>other))'),
    'CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, actor INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, kind TEXT NOT NULL, post INTEGER REFERENCES posts ON DELETE CASCADE, reply INTEGER REFERENCES replies ON DELETE CASCADE, created INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, post INTEGER NOT NULL REFERENCES posts ON DELETE CASCADE, reason TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(person,post))',
    'CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, version TEXT NOT NULL, created INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS deliveries (nonce TEXT PRIMARY KEY, feedback INTEGER NOT NULL REFERENCES feedback ON DELETE CASCADE)',
    'CREATE TABLE IF NOT EXISTS replyReports (id INTEGER PRIMARY KEY AUTOINCREMENT, person INTEGER NOT NULL REFERENCES people ON DELETE CASCADE, reply INTEGER NOT NULL REFERENCES replies ON DELETE CASCADE, reason TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(person,reply))',
    'CREATE TABLE IF NOT EXISTS hiddenPosts (post INTEGER PRIMARY KEY REFERENCES posts ON DELETE CASCADE, created INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS hiddenReplies (reply INTEGER PRIMARY KEY REFERENCES replies ON DELETE CASCADE, created INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS reviewedFeedback (feedback INTEGER PRIMARY KEY REFERENCES feedback ON DELETE CASCADE, created INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS reviewedReports (report INTEGER PRIMARY KEY REFERENCES reports ON DELETE CASCADE, created INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS reviewedReplyReports (report INTEGER PRIMARY KEY REFERENCES replyReports ON DELETE CASCADE, created INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS posts_author ON posts(author,id)',
    'CREATE INDEX IF NOT EXISTS posts_dish ON posts(dish,id)',
    'CREATE INDEX IF NOT EXISTS replies_post ON replies(post,id)',
    'CREATE INDEX IF NOT EXISTS photos_post ON photos(post,id)',
    'CREATE INDEX IF NOT EXISTS likes_post ON likes(post,person)',
    'CREATE INDEX IF NOT EXISTS events_user ON events(person,id)',
    'CREATE INDEX IF NOT EXISTS blocked_by ON blocks(other,person)'
  ].join(';'))
  const statements=new Map()
  function sql(text){
    if(!statements.has(text))statements.set(text,db.prepare(text))
    return statements.get(text)
  }
  const one=(q,...args)=>sql(q).get(...args)
  const many=(q,...args)=>sql(q).all(...args)
  const run=(q,...args)=>sql(q).run(...args)
  const transaction=fn=>{
    db.exec('BEGIN IMMEDIATE')
    try{const value=fn();db.exec('COMMIT');return value}
    catch(error){db.exec('ROLLBACK');throw error}
  }
  const person=token=>token&&one('SELECT p.id,p.name,p.seen FROM sessions s JOIN people p ON p.id=s.person WHERE token=? AND expires>?',digest(token),Date.now())
  const denied=(viewer,author)=>!!one('SELECT 1 FROM blocks WHERE (person=? AND other=?) OR (person=? AND other=?)',viewer,author,author,viewer)
  function visible(id,viewer){
    const post=one('SELECT * FROM posts WHERE id=? AND id NOT IN (SELECT post FROM hiddenPosts)',id)
    check(post&&!denied(viewer,post.author),'missing',404)
    return post
  }
  function details(post,viewer){
    const row=one('SELECT id,name FROM people WHERE id=?',post.author)
    const likes=one('SELECT count(*) AS n FROM likes WHERE post=? AND person NOT IN (SELECT other FROM blocks WHERE person=?) AND person NOT IN (SELECT person FROM blocks WHERE other=?)',post.id,viewer,viewer).n
    const photos=many('SELECT id FROM photos WHERE post=? ORDER BY id',post.id).map(x=>'i'+x.id)
    const replies=many('SELECT r.id,r.author AS who,p.name,r.text,r.created FROM replies r JOIN people p ON p.id=r.author WHERE r.post=? AND r.id NOT IN (SELECT reply FROM hiddenReplies) AND r.author NOT IN (SELECT other FROM blocks WHERE person=?) AND r.author NOT IN (SELECT person FROM blocks WHERE other=?) ORDER BY r.id',post.id,viewer,viewer)
      .map(x=>({id:'c'+x.id,who:publicId(x.who),name:x.name,text:x.text,created:x.created}))
    return {id:'p'+post.id,author:account(row),created:post.created,dish:post.dish,text:post.text,again:post.again,
      likes,liked:!!one('SELECT 1 FROM likes WHERE post=? AND person=?',post.id,viewer),photos,replies}
  }
  function status(user){
    if(!user)return {me:null,following:[],blocked:[],events:[],unread:0}
    const followingPeople=many('SELECT p.id,p.name FROM follows f JOIN people p ON f.other=p.id WHERE f.person=? ORDER BY p.name',user.id).map(account)
    const following=followingPeople.map(person=>person.id)
    const blocked=many('SELECT p.id,p.name FROM blocks b JOIN people p ON b.other=p.id WHERE b.person=?',user.id).map(account)
    const active=' FROM events e JOIN people p ON e.actor=p.id WHERE e.person=? AND (e.post IS NULL OR e.post NOT IN (SELECT post FROM hiddenPosts)) AND (e.reply IS NULL OR e.reply NOT IN (SELECT reply FROM hiddenReplies))'
    const events=many('SELECT e.id,e.kind,e.post,e.actor,p.name,e.created'+active+' ORDER BY e.id DESC LIMIT 40',user.id)
      .map(x=>({id:x.id,kind:x.kind,post:x.post?'p'+x.post:null,actor:publicId(x.actor),name:x.name,created:x.created,read:x.id<=user.seen}))
    const unread=one('SELECT count(*) AS n'+active+' AND e.id>?',user.id,user.seen).n
    return {me:account(user),following,followingPeople,blocked,events,unread}
  }
  function event(target,actor,kind,post=null,reply=null){
    if(target===actor)return
    run('INSERT INTO events(person,actor,kind,post,reply,created) VALUES(?,?,?,?,?,?)',target,actor,kind,post,reply,Date.now())
  }
  async function execute(msg,token=''){
    check(msg&&typeof msg==='object'&&!Array.isArray(msg))
    const op=msg.op,user=person(token),uid=user?.id||0
    // When another tab signs in, a stale draft must never post as the new account.
    if('expected' in msg){
      check(user&&publicId(uid)===msg.expected,'signIn',401)
      delete msg.expected
    }
    if(op==='register'||op==='login'){
      fields(msg,['name','password'])
      const name=clean(msg.name,40,2).normalize('NFKC')
      check(/^[\p{L}\p{N}_. -]{2,24}$/u.test(name)&&!['我','self','enjoy','admin','管理员'].includes(name.toLowerCase()),'name')
      const handle=name.toLowerCase()
      check(typeof msg.password==='string'&&msg.password.trim().length>=8&&msg.password.length<=128,'password')
      const existing=one('SELECT * FROM people WHERE handle=?',handle)
      const salt=existing?.salt||randomBytes(16).toString('hex')
      const passwordHash=await derive(msg.password,salt)
      const session=randomBytes(32).toString('hex')
      return transaction(()=>{
        let id
        if(op==='register'){
          check(!one('SELECT 1 FROM people WHERE handle=?',handle),'taken',409)
          id=run('INSERT INTO people(name,handle,salt,hash,created) VALUES(?,?,?,?,?)',name,handle,salt,passwordHash,Date.now()).lastInsertRowid
        }else{
          check(existing&&timingSafeEqual(existing.hash,passwordHash)&&one('SELECT 1 FROM people WHERE id=?',existing.id),'credentials',401)
          id=existing.id
        }
        run('DELETE FROM sessions WHERE expires<=? OR token=?',Date.now(),digest(token))
        run('INSERT INTO sessions(token,person,expires) VALUES(?,?,?)',digest(session),id,Date.now()+ttl)
        return {session,body:status(person(session))}
      })
    }
    if(op==='logout'){
      fields(msg,[]);run('DELETE FROM sessions WHERE token=?',digest(token))
      return {session:null,body:status(null)}
    }
    if(op==='feedback'){
      fields(msg,['text','version','delivery'])
      const text=clean(msg.text,2000),version=clean(msg.version||'',60,0),delivery=msg.delivery?nonce(msg.delivery):''
      return transaction(()=>{
        const existing=delivery&&one('SELECT feedback FROM deliveries WHERE nonce=?',delivery)
        if(existing)return {body:{receipt:existing.feedback}}
        const id=run('INSERT INTO feedback(text,version,created) VALUES(?,?,?)',text,version,Date.now()).lastInsertRowid
        if(delivery)run('INSERT INTO deliveries VALUES(?,?)',delivery,id)
        return {body:{receipt:id}}
      })
    }
    if(op==='session')return {body:status(user)}
    if(op==='feed'){
      const mode=msg.filter||'all'
      fields(msg,['before','filter',...(['author','dish'].includes(mode)?[mode]:[])])
      const before=msg.before?key(msg.before,'p'):Number.MAX_SAFE_INTEGER
      check(['all','following','mine','author','dish'].includes(mode))
      let clause='',args=[],subject
      if(mode==='mine'){clause=' AND author=?';args=[uid]}
      if(mode==='following'){clause=' AND author IN (SELECT other FROM follows WHERE person=?)';args=[uid]}
      if(mode==='author'){
        const id=key(msg.author,'u')
        const row=one('SELECT id,name FROM people WHERE id=?',id)
        check(row&&!denied(uid,id),'missing',404)
        subject=account(row)
        clause=' AND author=?'
        args=[id]
      }
      if(mode==='dish'){
        check(dishes.has(msg.dish),'dish')
        clause=' AND dish=?'
        args=[msg.dish]
      }
      const result=many('SELECT * FROM posts WHERE id<? AND id NOT IN (SELECT post FROM hiddenPosts) AND author NOT IN (SELECT other FROM blocks WHERE person=?) AND author NOT IN (SELECT person FROM blocks WHERE other=?)'+clause+' ORDER BY id DESC LIMIT 13',
        before,uid,uid,...args)
      const rows=result.slice(0,12).map(post=>details(post,uid))
      return {body:{...status(user),subject,posts:rows,next:result.length>12?rows.at(-1).id:null}}
    }
    if(op==='detail'){
      fields(msg,['post'])
      return {body:{...status(user),post:details(visible(key(msg.post,'p'),uid),uid)}}
    }
    if(op==='photo'){
      fields(msg,['image'])
      const image=one('SELECT * FROM photos WHERE id=?',key(msg.image,'i'))
      check(image,'missing',404);visible(image.post,uid)
      return {body:{image:'data:image/jpeg;base64,'+Buffer.from(image.bytes).toString('base64')}}
    }
    check(user,'signIn',401)
    if(op==='deleteAccount'){
      fields(msg,['password'])
      check(typeof msg.password==='string'&&msg.password.length<=128)
      const row=one('SELECT salt,hash FROM people WHERE id=?',uid)
      check(timingSafeEqual(await derive(msg.password,row.salt),row.hash)&&person(token)?.id===uid,'credentials',401)
      run('DELETE FROM people WHERE id=?',uid)
      return {session:null,body:status(null)}
    }
    if(op==='publish'){
      fields(msg,['dish','text','again','photos','draft'])
      const text=clean(msg.text,800),draft=nonce(msg.draft)
      check(dishes.has(msg.dish)&&['','yes','no'].includes(msg.again||''),'dish')
      check(Array.isArray(msg.photos)&&msg.photos.length<=12,'photo')
      const photos=[]
      for(const src of msg.photos)photos.push(await picture(src))
      check(person(token)?.id===uid,'signIn',401)
      return transaction(()=>{
        const created=run('INSERT OR IGNORE INTO posts(author,dish,text,again,created,draft) VALUES(?,?,?,?,?,?)',uid,msg.dish,text,msg.again||'',Date.now(),draft)
        const post=one('SELECT * FROM posts WHERE author=? AND draft=?',uid,draft)
        if(!created.changes)visible(post.id,uid)
        if(created.changes)for(const data of photos)run('INSERT INTO photos(post,bytes) VALUES(?,?)',post.id,data)
        return {body:{post:details(post,uid)}}
      })
    }
    return transaction(()=>{
      if(op==='seen'){
        fields(msg,['last'])
        check(Number.isSafeInteger(msg.last)&&!!one('SELECT 1 FROM events WHERE id=? AND person=?',msg.last,uid))
        run('UPDATE people SET seen=max(seen,?) WHERE id=?',msg.last,uid)
        return {body:status(person(token))}
      }
      if(op==='follow'||op==='block'){
        fields(msg,['user','on'])
        const other=key(msg.user,'u')
        check(other!==uid&&typeof msg.on==='boolean'&&one('SELECT 1 FROM people WHERE id=?',other))
        if(op==='follow'){
          check(!denied(uid,other),'missing',404)
          if(msg.on){
            if(run('INSERT OR IGNORE INTO follows VALUES(?,?)',uid,other).changes)event(other,uid,'follow')
          }else{
            run('DELETE FROM follows WHERE person=? AND other=?',uid,other)
            run("DELETE FROM events WHERE kind='follow' AND person=? AND actor=?",other,uid)
          }
        }else if(msg.on){
          run('INSERT OR IGNORE INTO blocks VALUES(?,?)',uid,other)
          run('DELETE FROM follows WHERE (person=? AND other=?) OR (person=? AND other=?)',uid,other,other,uid)
          run('DELETE FROM events WHERE (person=? AND actor=?) OR (person=? AND actor=?)',uid,other,other,uid)
        }else run('DELETE FROM blocks WHERE person=? AND other=?',uid,other)
        return {body:status(user)}
      }
      const postID=key(msg.post,'p')
      // Authors can remove their own work even if moderation has hidden it.
      if(op==='withdraw'){
        fields(msg,['post'])
        check(run('DELETE FROM posts WHERE id=? AND author=?',postID,uid).changes,'owner',403)
        return {body:{removed:msg.post}}
      }
      const post=visible(postID,uid)
      switch(op){
        case 'report': {
          fields(msg,['post','reply','reason'])
          const reason=clean(msg.reason,300)
          if(msg.reply){
            const id=key(msg.reply,'c')
            const row=one('SELECT author FROM replies WHERE id=? AND post=? AND id NOT IN (SELECT reply FROM hiddenReplies)',id,post.id)
            check(row&&row.author!==uid&&!denied(uid,row.author),'missing',404)
            run('INSERT OR REPLACE INTO replyReports(person,reply,reason,created) VALUES(?,?,?,?)',uid,id,reason,Date.now())
          }else{
            check(uid!==post.author)
            run('INSERT OR REPLACE INTO reports(person,post,reason,created) VALUES(?,?,?,?)',uid,post.id,reason,Date.now())
          }
          return {body:{reported:true}}
        }
        case 'like':
          fields(msg,['post','on']);check(typeof msg.on==='boolean')
          if(msg.on){
            if(run('INSERT OR IGNORE INTO likes VALUES(?,?)',uid,post.id).changes)event(post.author,uid,'like',post.id)
          }else{
            run('DELETE FROM likes WHERE person=? AND post=?',uid,post.id)
            run("DELETE FROM events WHERE post=? AND actor=? AND kind='like'",post.id,uid)
          }
          break
        case 'reply': {
          fields(msg,['post','text','draft'])
          const draft=nonce(msg.draft),text=clean(msg.text,500)
          const reply=run('INSERT OR IGNORE INTO replies(post,author,text,created,draft) VALUES(?,?,?,?,?)',post.id,uid,text,Date.now(),draft)
          if(reply.changes)event(post.author,uid,'reply',post.id,reply.lastInsertRowid)
          break
        }
        case 'removeReply':
          fields(msg,['post','reply'])
          check(run('DELETE FROM replies WHERE id=? AND post=? AND author=?',key(msg.reply,'c'),post.id,uid).changes,'owner',403)
          break
        default: throw new ClientError('invalid')
      }
      return {body:{post:details(post,uid)}}
    })
  }
  return {execute,close:()=>db.close()}
}

