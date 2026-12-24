// Operator-only tool. Requires local database access, has no HTTP route and
// never queries sign-in credentials, private meals or photos.
import {existsSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {defaultPath} from './community-store.mjs'
const [action='queue',target]=process.argv.slice(2)
const help='node tools/community-admin.mjs [queue | feedback | reports | hidden | close f1 | dismiss p1 | hide c2 | restore c2]'
const file=defaultPath()
if(['help','--help','-h'].includes(action)){console.log(help);process.exit(0)}
if(!existsSync(file)){console.error('请先启动发现服务。');process.exit(1)}
const reading=['queue','feedback','reports','hidden'].includes(action)
if(!reading&&(!['close','dismiss','hide','restore'].includes(action)||
  !/^[fpc][1-9]\d{0,14}$/.test(target||'')||(action==='close')!==(target[0]==='f'))){
  console.error(help);process.exit(1)
}
process.umask(0o077)
const db=new DatabaseSync(file,{readOnly:reading})
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;')
const list=q=>db.prepare(q).all()
const show=row=>console.log(JSON.stringify({...row,created:new Date(row.created).toISOString()}))
const kinds=[
  ['p','posts','post','reports','reviewedReports','hiddenPosts'],
  ['c','replies','reply','replyReports','reviewedReplyReports','hiddenReplies']
]
try{
  if(reading){
    if(action==='feedback'||action==='queue')
      list("SELECT 'f'||id target,text,version,created FROM feedback WHERE id NOT IN (SELECT feedback FROM reviewedFeedback) ORDER BY id LIMIT 100").forEach(show)
    for(const [prefix,table,key,reports,reviewed,hidden] of kinds){
      const source="SELECT '"+prefix+"'||x.id target,u.name author,x.text,"+
        (prefix==='c'?"'p'||x.post post":"x.dish,(SELECT count(*) FROM photos WHERE post=x.id) photos")
      const join=" JOIN "+table+" x ON x.id=r."+key+" JOIN people u ON u.id=x.author"
      if(action==='reports'||action==='queue')
        list(source+",r.reason,r.created FROM "+reports+" r"+join+" WHERE r.id NOT IN (SELECT report FROM "+reviewed+") ORDER BY r.id LIMIT 100").forEach(show)
      if(action==='hidden')list(source+",r.created FROM "+hidden+" r"+join+" ORDER BY r.created DESC").forEach(show)
    }
  }else{
    const id=Number(target.slice(1)),now=Date.now()
    const run=(q,...args)=>db.prepare(q).run(...args).changes
    db.exec('BEGIN IMMEDIATE')
    try{
      let count
      if(action==='close'){
        count=run('INSERT OR IGNORE INTO reviewedFeedback SELECT id,? FROM feedback WHERE id=?',now,id)
      }else{
        const [,table,key,reports,reviewed,hidden]=kinds.find(k=>k[0]===target[0])
        if(action==='restore')count=run('DELETE FROM '+hidden+' WHERE '+key+'=?',id)
        else{
          if(action==='hide')count=run('INSERT OR IGNORE INTO '+hidden+' SELECT id,? FROM '+table+' WHERE id=?',now,id)
          const handled=run('INSERT OR IGNORE INTO '+reviewed+' SELECT id,? FROM '+reports+' WHERE '+key+'=?',now,id)
          count=(count||0)+handled
        }
      }
      db.exec('COMMIT')
      console.log(JSON.stringify({action,target,changed:count>0}))
      if(!count)process.exitCode=1
    }catch(e){db.exec('ROLLBACK');throw e}
  }
}finally{db.close()}
