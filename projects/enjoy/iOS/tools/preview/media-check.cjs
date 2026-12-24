// Exercise the actual offline resolver, including dishes outside the tour.
const {readFileSync}=require('node:fs')
const {gunzipSync}=require('node:zlib')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {webkit,chromium}=require('playwright')
const file=process.argv[2]

function readIndex(){
  const html=readFileSync(file)
  const prefix='<script id="docs" type="application/'
  const start=html.indexOf(prefix)
  assert(start>=0,'Missing preview manifest')
  const end=html.indexOf('</script>',start)
  const payload=html.subarray(start+prefix.length,end).toString()
  const boundary=payload.indexOf('">')
  const format=payload.slice(0,boundary),text=payload.slice(boundary+2)
  const [,paths,art,voices]=JSON.parse(format==='gzip'?gunzipSync(Buffer.from(text,'base64')):text)
  const images=new Map()
  for(const [path,key] of Object.entries(paths)){
    assert(Object.hasOwn(art,key),path)
    if(!images.has(key))images.set(key,[])
    images.get(key).push(path)
  }
  assert.equal(images.size,Object.keys(art).length)
  assert(images.size && Object.keys(voices).length)
  return {images:[...images.values()],lines:Object.keys(voices)}
}

;(async()=>{
  const index=readIndex()
  const chrome=process.argv.includes('--chrome')
  const browser=chrome?await chromium.launch({channel:'chrome'}):await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try{
    const page=await browser.newPage({offline:true,locale:'zh-SG'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    await page.goto(pathToFileURL(file).href)
    await page.locator('#hardware.ready').waitFor()
    const issues=await page.evaluate(async({images,lines})=>{
      async function batches(list,check){
        for(let i=0;i<list.length;i+=8)await Promise.all(list.slice(i,i+8).map(check))
      }
      await batches(images,async paths=>{
        const image=new Image()
        image.src=studio.art(paths[0])
        if(!paths.every(path=>studio.art(path)===image.src))throw Error('Image aliases diverged '+paths[0])
        await image.decode().catch(()=>{throw Error('Broken image '+paths[0])})
        if(!image.naturalWidth)throw Error('Empty image '+paths[0])
      })
      const audio=new OfflineAudioContext(1,1,24000)
      await batches([...lines,lines[0]],async line=>{
        const clip=await audio.decodeAudioData(studio.voiceBytes(line)).catch(()=>{throw Error('Broken clip '+line)})
        if(!clip.duration)throw Error('Empty clip '+line)
      })
      return studio.issues()
    },index)
    assert.deepEqual(issues,{warnings:[],misses:[]})
    assert.deepEqual(errors,[])
    console.log('PASS',chrome?'Chrome':'WebKit',index.images.length,'images and aliases,',index.lines.length,'audio clips and replay')
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
