const media = require('./media-fixture.cjs')
// Exercise the PRD's high-risk transitions in the actual packaged WebKit resources.
const { webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await webkit.launch({ executablePath: process.env.WEBKIT_BIN || undefined })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }),
      errors = []
    p.setDefaultTimeout(2200)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? '旅行' : undefined))
    const click = (x) => p.getByText(x, { exact: true }).first().click(),
      button = (x) => p.getByRole('button', { name: x, exact: true }).first().click(),
      body = () => p.locator('main').innerText(),
      route = (id, args = {}) => p.evaluate(([id, args]) => go(id, args), [id, args])
    const out = process.argv[3]
    if (out) fs.mkdirSync(out, { recursive: true })
    const shot = async (x) => {
      if (out) await p.screenshot({ path: path.join(out, x + '.png') })
    }
    await media.bridge(p)
    await p.goto(pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
    await click('营业中')
    assert.equal(await p.locator('.map-unavailable').count(), 1)
    assert(await p.evaluate(() => s.filter.open))
    await click('营业中')
    assert.equal(await p.evaluate(() => s.user), '')
    await p.getByRole('searchbox').fill('附近 3 公里营业中的海鲜餐厅')
    await button('提交搜索')
    assert.match(await body(), /珍宝海鲜/)
    assert.equal(await p.locator('.venue').count(), 1)
    await shot('10-search')
    await button('回首页')
    await click('南岸小馆')
    await button('查看原始菜单')
    assert.doesNotMatch(await body(), /历史菜单|示例/)
    await button('返回')
    assert.equal(await p.evaluate(() => dish('bay-nasi').price), 12)
    await click('详情')
    await button('加入自建清单')
    assert.deepEqual(await p.evaluate(() => s.lists[0].stores), ['bay'])
    assert.equal(await p.evaluate(() => current().id), 'D01')
    await click('点什么')
    await button('加入或选择规格 椰浆鸡饭')
    await click('详情')
    assert.doesNotMatch(await body(), /外部订座|模拟跳转/)
    await p
      .getByText(/切换分店 · /)
      .first()
      .click()
    assert.equal(await p.evaluate(() => current().p.store), 'branch')
    await button('加入或选择规格 鸡肉沙爹')
    assert.deepEqual(await p.evaluate(() => s.tables.map((x) => x.store)), ['branch', 'bay'])
    await route('D01', { store: 'jumbo' })
    assert.match(await body(), /部分收录|部分菜单/)
    await route('X03', { target: 'private', place: '私人试吃' })
    await media.upload(p,2)
    await p.evaluate(() => { window.visionQueue = ['Soup $10\nTea $3\nRice $2', ''] })
    await click('识别菜单')
    await p.getByRole('button', { name: '核对菜单', exact: true }).click({ timeout: 5500 })
    await click('使用已核对菜单')
    assert(
      await p.evaluate(
        () =>
          store(current().p.store).private &&
          dishes().filter((x) => x.store === current().p.store).length === 3 &&
          !sampleStores.some((x) => x.name === '私人试吃'),
      ),
    )
    console.log('PASS discovery, branch isolation, private two-page partial scan')
    const bay = await p.evaluate(() => s.tables.find((a) => a.store === 'bay').id)
    await route('D01', { store: 'bay' })
    const options = p.locator('#options[open]')
    const submit = options.getByRole('button', { name: '加入这一桌', exact: true })
    await button('加入或选择规格 南岸午市套餐')
    assert(await submit.isDisabled())
    assert.equal(await p.evaluate(() => current().id), 'D01')
    await options.locator('input[name=main]').last().check()
    await options.locator('input[name=drink]').first().check()
    await submit.click()
    await button('加入或选择规格 辣椒螃蟹')
    await options.getByLabel(/预计重量/).fill('850')
    await submit.click()
    await button('加入或选择规格 今日鲜鱼')
    await submit.click()
    assert.equal(await options.count(), 0)
    assert.deepEqual(await p.evaluate((id) => table(id).items.map((x) => x.price), bay), [
      12,
      22,
      76.5,
      null,
    ])
    assert(await p.evaluate((id) => diningSummary(table(id)).uncertain, bay))
    assert.deepEqual(
      await p.evaluate(() => [
        diningEstimate([{ price: 40, qty: 1 }], 2, { minimum: 50, topUp: true, included: true, tax: 9 })
          .total,
        diningEstimate([{ price: 40, qty: 1 }], 2, { minimum: 50 }).uncertain,
      ]),
      [5000, true],
    )
    await route('T04', { table: bay })
    await shot('11-cost')
    await p.evaluate(() => {
      s.currency = 'CNY'
      Object.assign(table(), { rateCurrency: 'CNY', rateManual: true, rate: 0 })
      render()
    })
    assert.match(await body(), /汇率不可用/)
    await p.evaluate(() => {
      s.currency = 'SGD'
    })
    await p.evaluate(() => {
      s.people = [{ id: 'guest', name: 'Ada', avoid: '花生' }]
    })
    await route('L03', { store: 'bay' })
    await p.locator('[type=datetime-local]').fill('2027-02-01T12:00')
    await p.getByRole('checkbox', { name: 'Ada' }).check()
    await click('保存并进入这一桌')
    if (await p.locator('#picker').isVisible()) await click('另开一桌')
    const planTable = await p.evaluate(() => s.plans[0].table)
    assert.deepEqual(await p.evaluate((id) => table(id).party, planTable), ['guest'])
    assert(!(await p.evaluate(() => s.plans[0].calendar)))
    await route('T03', { table: planTable })
    assert.match(await body(), /还没有选定菜品/)
    await shot('12-constraint')
    console.log(
      'PASS required options, weight, unknown price, minimum, inclusive tax, companion constraints and local plans',
    )
    await route('T06', { table: bay })
    await click('保存当前搭配')
    await p.evaluate(() => {
      dish('bay-nasi').price = 18
      dish('bay-crab').soldOut = true
      render()
    })
    assert.match(await body(), /已失效，不加入/)
    assert.match(await body(), /重新选规格/)
    await click('创建新的一桌')
    assert.deepEqual(await p.evaluate(() => table().items.map((i) => i.dish)), ['bay-nasi'])
    assert.equal(await p.evaluate(() => table().items[0].price), 18)
    assert.equal(await p.evaluate((id) => table(id).items[0].price, bay), 12)
    await p.evaluate(() => {
      const a = newTable('bay')
      a.items = [{ ...menuItem(dish('bay-nasi')), spec: 'SECRET allergy', note: 'SECRET guest' }]
      a.companions = 'Ada、Bob'
      go('S02', { table: a.id })
    })
    await p.getByRole('checkbox', { name: '椰浆鸡饭' }).check()
    await p.getByLabel('实际份数').fill('0.5')
    await click('确认吃过，保存记录')
    await click('想再点')
    assert.equal(await p.evaluate(() => s.meals[0].items[0].qty), 0.5)
    assert.equal(await p.evaluate(() => journal.affinity(dish('bay-nasi'))), 2)
    await button('分享这一顿')
    assert.doesNotMatch(await p.locator('.jpreview').innerText(), /SECRET|Ada|Bob/)
    await p.evaluate(() => { window.webkit.messageHandlers.enjoyMedia.postMessage = async m => { window.sentShare = m; return false } })
    await button('分享')
    assert.doesNotMatch(await p.evaluate(() => window.sentShare.text), /SECRET|Ada|Bob/)
    assert.equal(await p.evaluate(() => current().id), 'P01')
    await route('M03')
    await p
      .getByText(/点此忽略/)
      .first()
      .click()
    assert.equal(await p.evaluate(() => journal.affinity(dish('bay-nasi'))), 0)
    console.log('PASS versioned reuse, personal portions, preference correction, redaction, share cancellation')
    await route('D03', { store: 'bay', dish: 'bay-rice' })
    assert.doesNotMatch(await body(), /示意图|示例/)
    assert(
      await p
        .locator('.m-gallery img')
        .first()
        .evaluate((i) => i.naturalWidth > 0),
    )
    await shot('13-illustration')
    await route('P01', { kind: 'dish', id: 'bay-rice' })
    const imageStats = await p.evaluate(async () => {
      const images = sampleDishes.map(menuPhoto).filter(Boolean)
      await Promise.all(
        images.map(({ src }) => {
          const i = new Image()
          i.src = src
          return i.decode()
        }),
      )
      return [sampleDishes.length, images.length, images.filter((x) => x.kind === 'ai').length]
    })
    console.log('Menu rows / pictured / AI', imageStats)
    for (const [kind, id] of [
      ['store', 'bay'],
      ['stars', ''],
      ['table', bay],
      ['list', await p.evaluate(() => s.lists[0].id)],
    ]) {
      await route('P01', { kind, id })
      assert.equal(await p.locator('.jpreview').count(), 1)
      assert.equal(await p.locator('.jpreview').count(), 1)
    }
    assert(await p.evaluate(() => !pages.M02 && !pages.M05 && !pages.S04))
    const shared = await p.evaluate(() => {
      const a = newTable('bay')
      a.items = [menuItem(dish('bay-nasi'))]
      go('T01', { table: a.id })
      return a.id
    })
    await click('我已点好')
    assert.equal(await p.evaluate(() => table().status), 'dining')
    await click('继续选菜')
    await button('加入或选择规格 鸡肉沙爹')
    await button('返回')
    await click('给店员看')
    await click('双语 · Both')
    await click('只看新增')
    assert.match(await body(), /Chicken Satay/)
    assert.doesNotMatch(await body(), /Nasi Lemak/)
    await button('回到这一桌')
    assert.equal(await p.evaluate(() => table().id), shared)
    await require('./dining-check.cjs').checkInvite(p, button, {remove:true, stop:true})
    await p.evaluate(() => go('S02', { store: s.extraStores[0].id }))
    await click('确认吃过，保存记录')
    await p.evaluate(() => root('S01'))
    assert.equal(await p.evaluate(() => !!store(s.meals[0].store)?.lat), false)
    await click('时间列表')
    assert.match(await body(), /私人试吃/)
    console.log('PASS unlocated meal retained without a false pin')
    await p.setViewportSize({ width: 375, height: 812 })
    await p.emulateMedia({ colorScheme: 'dark' })
    const wide = await p.evaluate(() => {
      s.lang = 'en'
      s.offline = false
      document.documentElement.style.fontSize = '20px'
      const bad = []
      for (const id of Object.keys(pages)) {
        const args = {
          store: 'bay',
          dish: 'bay-rice',
          kind: 'dish',
          id: 'bay-rice',
          meal: s.meals[0].id,
          list: s.lists[0].id,
          table: s.tables.find((x) => x.store === 'bay' && !x.left)?.id,
        }
        root(id, args)
        if (document.documentElement.scrollWidth > innerWidth + 1)
          bad.push([id, document.documentElement.scrollWidth])
      }
      root('D01', { store: 'bay' })
      return bad
    })
    await shot('14-dark-large')
    assert.deepEqual(wide, [])
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
