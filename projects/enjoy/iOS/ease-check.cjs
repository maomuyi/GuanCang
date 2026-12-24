const media = require('./media-fixture.cjs')
const { webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await b.newPage({ locale: 'zh-CN', viewport: { width: 320, height: 740 }, hasTouch: true }),
      errors = []
    p.setDefaultTimeout(4000)
    p.on('pageerror', (e) => errors.push(e.message))
    const run = (f) => p.evaluate(f),
      button = (name) => p.getByRole('button', { name, exact: true }).first(),
      tap = (name) => button(name).tap()
    await media.bridge(p)
    await p.goto(pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
    await tap('拍菜单')
    await media.upload(p, 2)
    await tap('返回')
    await p.reload()
    await tap('拍菜单')
    await tap('继续拍摄 · 未命名菜单 · 2 页')
    await p.locator('.capture-thumb').first().tap()
    await tap('删除此页')
    await tap('已移除一页 · 撤销')
    await tap('识别菜单')
    await p.locator('.scan-summary').waitFor()
    assert.equal(await run(() => s.captureDrafts.length), 0)
    await run(() => go('D01', { store: 'bay' }))
    const plus = p.locator('.m-dish [data-add]').first()
    await plus.evaluate(el=>el.scrollIntoView({block:'center'}))
    await p.waitForTimeout(300)
    const before=await plus.boundingBox()
    await plus.tap()
    await p.waitForTimeout(300)
    const after=await plus.boundingBox()
    assert(Math.abs(after.x-before.x)<1&&Math.abs(after.y-before.y)<1,'first add moved the next tap')
    await p.locator('.m-dish .m-less').first().tap()
    assert.equal(await run(() => table().items.length), 0)
    await tap('加入或选择规格 辣椒螃蟹')
    const options = p.locator('#options[open]')
    const grams = options.getByLabel(/预计重量/)
    const submit = options.getByRole('button', { name: '加入这一桌', exact: true })
    await grams.fill('-2')
    assert(await submit.isDisabled())
    assert.equal(await options.locator('#m-cost').innerText(), '—')
    await grams.fill('500')
    assert(await submit.isEnabled())
    await tap('关闭规格')
    assert.equal(await run(() => table().items.length), 0)
    await tap('加入或选择规格 今日鲜鱼')
    await submit.tap()
    assert.match(await p.locator('#app .m-dock').innerText(), /待询价/)
    await plus.tap()
    await run(() => {
      table().budget = 1
      go('T01', { table: s.active })
    })
    assert.match(await p.innerText('body'), /已知费用超出预算/)
    await run(() => go('M03'))
    await p.getByLabel('口味、菜系和食材').fill('少辣')
    await tap('返回')
    await p.reload()
    await run(() => go('M03'))
    assert.equal(await p.getByLabel('口味、菜系和食材').inputValue(), '少辣')
    assert.notEqual(await run(() => s.profile.taste), '少辣')
    await tap('保存档案')
    assert.equal(await run(() => s.profile.taste), '少辣')
    await run(() => {
      window.realWrite = Storage.prototype.setItem
      Storage.prototype.setItem = () => {
        throw Error('full')
      }
      // Deliberately change data. Navigation alone no longer writes the library.
      s.favStores.push('write-retry-check')
      root('H01')
      go('D01', { store: 'bay' })
    })
    assert(await p.locator('#storage-warning').isVisible())
    await run(() => (Storage.prototype.setItem = window.realWrite))
    await tap('重试保存')
    assert(await p.locator('#storage-warning').isHidden())
    assert(
      await run(() => {
        const a = newTable('bay'),
          other = newTable('bay')
        other.items.push({ dish: 'bay-nasi', name: 'Rice', price: 12, qty: 2 })
        go('D01', { store: 'bay', forTable: a.id })
        a.status = 'ended'
        render()
        mn.scanLess('bay-nasi')
        const safe = other.items[0].qty === 2 && picker.open
        picker.close()
        return safe
      }),
    )
    await run(() => go('S02'))
    await p.getByText('手记和照片', {exact:true}).tap()
    const first = p.locator('.jfield textarea').first()
    await first.fill('未完成的用餐笔记')
    await tap('返回')
    await p.reload()
    await run(() => go('S02'))
    assert.equal(await p.locator('.jfield textarea').first().inputValue(), '未完成的用餐笔记')
    assert.deepEqual(errors, [])
    console.log(
      'PASS capture recovery, undo, normal menu reversal, invalid amount, unknown price, budget, private drafts, storage retry',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
