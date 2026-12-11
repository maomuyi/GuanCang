// Only used by standalone WebKit tests. Native Vision is checked separately in the simulator.
const assert = require('node:assert/strict')
exports.bridge = p => p.addInitScript(() => {
  window.webkit ??= {}
  window.webkit.messageHandlers ??= {}
  window.webkit.messageHandlers.enjoyMedia = { async postMessage(m) {
    if (m.action !== 'read' || !m.photo.startsWith('data:image/jpeg;base64,')) throw Error('Invalid image')
    if (window.visionQueue?.length) return window.visionQueue.shift()
    return window.visionText ?? 'Seafood Laksa $12.00\nJasmine Tea $4.00'
  } }
})
exports.menuFiles = count => Array.from({length:count}, (_,i) => ({
    name: 'menu'+i+'.png', mimeType:'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  }))
exports.upload = async (p, count = 1) => {
  const files = exports.menuFiles(count)
  const n = await p.evaluate(() => current().p.shots.length)
  await p.locator('.capture-actions input[multiple]').setInputFiles(files)
  await p.waitForFunction(n => !current().p.busy && current().p.shots.length === n, n+count)
  assert(await p.locator('.capture-page img').evaluate(el => el.naturalWidth > 0))
}
