// Optional ENJOY relay. Always loopback. A separate HTTPS reverse proxy must preserve Host
// and Origin, disable request logging/caching and allow a 12-second long poll.
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const port = Number(process.env.PORT ?? '8414')
if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Invalid PORT')
const publicOrigin = (process.env.ENJOY_TABLE_ORIGIN || '').toLowerCase().replace(/\/$/, '')
if (publicOrigin && (publicOrigin.length > 261 ||
    !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(publicOrigin)))
  throw Error('ENJOY_TABLE_ORIGIN must be a single HTTPS origin with no port or path')

const rooms = new Map()
const id = n => randomBytes(n).toString('hex')
const object = v => v && typeof v === 'object' && !Array.isArray(v)
const validKey = key => typeof key === 'string' && /^[a-f0-9]{32}$/.test(key)
const headers = {
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
}

function send(res, status, body, type = 'application/json') {
  if (res.destroyed || res.writableEnded) return
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body ?? {error:status === 410 ? 'closed' : 'unavailable'}))
  res.writeHead(status, {...headers, 'Content-Type':type, 'Content-Length':bytes.length})
  res.end(bytes)
}

async function asset(path, res) {
  let file
  if (path === '/') file = '../V2/join.html'
  else {
    const name = /^\/images\/([a-z0-9-]{1,64}\.jpg)$/.exec(path)?.[1]
    if (!name) return send(res, 404)
    file = /^(sg-|[0-7]\.jpg$)/.test(name) ? '../../' + name : '../V2/images/' + name
  }
  try {
    let data = await readFile(new URL(file, import.meta.url))
    if (path === '/') {
      const source = await readFile(new URL('../V2/figures.js', import.meta.url), 'utf8').catch(() => '')
      if (source) data = Buffer.from(data.toString().replace('<!-- ENJOY:figures -->',
        () => '<script>' + source.replace(/<\/script/gi, '<\\/script') + '</script>'))
    }
    send(res, 200, data, path === '/' ? 'text/html; charset=utf-8' : 'image/jpeg')
  } catch { send(res, 404) }
}

function endPoll(room, status, requests = []) {
  const poll = room.poll
  if (!poll) return
  room.poll = null
  clearTimeout(poll.timer)
  send(poll.res, status, status === 200 ? {requests} : undefined)
}

function deliver(room) {
  if (!room.poll) return
  const requests = []
  for (const [id, job] of room.jobs) {
    if (job.sent) continue
    requests.push({id, request:job.request})
    job.sent = true
    if (requests.length === 8) break
  }
  if (requests.length) endPoll(room, 200, requests)
}

function finishJob(room, id, status, data) {
  const job = room.jobs.get(id)
  if (!job) return
  room.jobs.delete(id)
  clearTimeout(job.timer)
  send(job.res, status, data)
}

function closeRoom(key, room) {
  rooms.delete(key)
  endPoll(room, 410)
  for (const id of room.jobs.keys()) finishJob(room, id, 410)
}

function lookup(key) {
  const room = rooms.get(key)
  if (!room) return
  const now = performance.now()
  if (now >= room.end || now - room.seen >= 120_000) return closeRoom(key, room)
  return room
}
setInterval(() => { for (const key of rooms.keys()) lookup(key) }, 1000).unref()

function host(request, res) {
  const {op, key, owner, replies = []} = request
  const room = lookup(key)
  if (op === 'open') {
    if (room) return send(res, 409)
    if (rooms.size >= 48) return send(res, 429)
    const now = performance.now()
    const secret = id(32)
    rooms.set(key, {owner:secret, seen:now, end:now + 7_200_000, jobs:new Map(), poll:null})
    return send(res, 200, {owner:secret})
  }
  if (!room) return send(res, 410)
  if (typeof owner !== 'string' || !/^[a-f0-9]{64}$/.test(owner) ||
      !timingSafeEqual(Buffer.from(owner), Buffer.from(room.owner))) return send(res, 403)
  if (op === 'close') {
    closeRoom(key, room)
    return send(res, 200, {ok:true})
  }
  if (!['poll','reply'].includes(op) || !Array.isArray(replies) || replies.length > 8 ||
      replies.some(reply => !object(reply) || !validKey(reply.id) || !object(reply.data))) return send(res, 400)
  room.seen = performance.now()
  for (const {id, data} of replies) {
    if (room.jobs.get(id)?.sent) finishJob(room, id, 200, data)
  }
  if (op === 'reply') return send(res, 200, {ok:true})
  // A reconnect supersedes a stale poll without replaying already dispatched changes.
  endPoll(room, 200)
  const poll = {res, timer:setTimeout(() => endPoll(room, 200), 12_000)}
  room.poll = poll
  res.once('close', () => {
    if (room.poll === poll) endPoll(room, 200)
  })
  deliver(room)
}

function guest(request, res) {
  const room = lookup(request.key)
  if (!room) return send(res, 410)
  if (room.jobs.size >= 24) return send(res, 429)
  const jobId = id(16)
  const timer = setTimeout(() => finishJob(room, jobId, 503), 7000)
  room.jobs.set(jobId, {res, timer, request, sent:false})
  res.once('close', () => finishJob(room, jobId, 503))
  deliver(room)
}

let active = 0
let reading = 0
const server = createServer({maxHeaderSize:12_288, headersTimeout:6000, requestTimeout:10_000}, async (req, res) => {
  if (active >= 192) return send(res, 429)
  active++
  res.once('close', () => active--)
  const {host:authority, origin, 'sec-fetch-site':site} = req.headers
  const localPort = server.address()?.port
  const expected = publicOrigin || 'http://' + authority
  if (publicOrigin ? authority !== publicOrigin.slice(8) :
      authority !== '127.0.0.1:' + localPort && authority !== 'localhost:' + localPort)
    return send(res, 403)
  if (origin !== undefined && origin !== expected) return send(res, 403)
  if (req.method === 'GET') {
    if (site && site !== 'same-origin' &&
        !(req.url === '/' && (site === 'none' || req.headers['sec-fetch-mode'] === 'navigate')))
      return send(res, 403)
    return asset(req.url, res)
  }
  const native = req.url === '/host'
  if (req.method !== 'POST' || (!native && req.url !== '/table')) return send(res, 404)
  if (native ? origin !== undefined || site !== undefined : origin !== expected || (site && site !== 'same-origin'))
    return send(res, 403)
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return send(res, 415)
  // Eight guest envelopes must fit the app's 512 kB response limit.
  const limit = native ? 2_000_000 : 60_000
  const size = Number(req.headers['content-length'])
  if (!Number.isInteger(size) || size <= 0) return send(res, 411)
  if (size > limit) return send(res, 413)
  if (reading + size > 16_000_000) return send(res, 429)
  reading += size
  try {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    if (res.destroyed) return
    const data = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks)))
    if (!object(data) || !validKey(data.key) || typeof data.op !== 'string') return send(res, 400)
    if (Buffer.byteLength(JSON.stringify(data)) > limit) return send(res, 413)
    if (native) host(data, res)
    else guest(data, res)
  } catch { send(res, 400) }
  finally { reading -= size }
})
server.maxConnections = 256
server.keepAliveTimeout = 3000
server.setTimeout(20_000)
server.listen(port, '127.0.0.1', () => {
  console.log('ENJOY table relay listening on 127.0.0.1:' + server.address().port)
})
