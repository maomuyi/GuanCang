// Share keys with the WebView, not the image-generation prompt. A prompt or
// model change must never cause another paid request for the same dish.
import {createHash, randomUUID} from 'node:crypto'
import {existsSync, readFileSync, renameSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import dishArt from '../V2/dish-art.js'

function readJPEG(file) {
  if (!existsSync(file)) return
  const data = readFileSync(file)
  if (!jpeg(data)) throw Error('InvalidCachedImage')
  return data
}
const jpeg = data => Buffer.isBuffer(data) && data.length>4 && data.readUInt16BE()===0xffd8 &&
  data.readUInt16BE(data.length-2)===0xffd9

export function dishCache(folder) {
  const pending = new Map()
  return async function get(dish, legacyFile, produce) {
    const id = dishArt.identity(dish)
    if (!id) throw Error('EmptyDish')
    // Only resolve paths in the bundled asset registry. Never read a
    // filename, path or URL from a menu supplied by a caller.
    const bundled = dishArt.catalogueImage(id)
    if (bundled) {
      const path = bundled.src.startsWith('../') ? '../'+bundled.src : '../V2/'+bundled.src
      const url = new URL(path,import.meta.url)
      const bytes = readJPEG(url)
      if (!bytes) throw Error('MissingBundledImage')
      return {bytes,cached:true}
    }
    const hash = createHash('sha256').update(id).digest('hex')
    const file = join(folder,hash+'.jpg')
    if (pending.has(id)) return pending.get(id)
    const job = (async () => {
      const hit=readJPEG(file)
      if (hit) return {bytes:hit,cached:true}
      const prior = legacyFile && readJPEG(legacyFile)
      const result = prior ? {bytes:prior,cached:true} : await produce()
      const data = result.bytes
      if (!jpeg(data)) throw Error('InvalidImage')
      const temporary = file+'.'+randomUUID()+'.tmp'
      writeFileSync(temporary,data,{flag:'wx',mode:0o600})
      renameSync(temporary,file)
      return result
    })()
    pending.set(id,job)
    try { return await job } finally { pending.delete(id) }
  }
}
