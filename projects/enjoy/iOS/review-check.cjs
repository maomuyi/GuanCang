const media = require('./media-fixture.cjs')
// Run against the built iOS bundle. No hosted services, device permissions or credentials.
const { webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  fs = require('node:fs')
const bundle = process.argv[2],
  out = process.argv[3]
if (!bundle) throw Error('Pass the built ENJOY.app directory')
if (out) fs.mkdirSync(out, { recursive: true })
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN || undefined })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' })
    p.setDefaultTimeout(2500)
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? '周末聚餐' : undefined))
    const click = (label) => p.getByText(label, { exact: true }).first().click()
    const button = (label) => p.getByRole('button', { name: label, exact: true }).first().click()
    const shot = async (label) => {
      if (out) await p.screenshot({ path: path.join(out, label + '.png') })
    }
    const state = () =>
      p.evaluate(() => ({
        id: current().id,
        meals: s.meals.length,
        tables: s.tables.length,
        qty: table()?.items.length,
      }))
    await media.bridge(p)
    await p.goto(pathToFileURL(path.join(bundle, 'V2/index.html')).href)
    assert.equal(await p.locator('.mapbox,.sheet-track').count(),0)
    assert(await p.locator('.premiere-photo img').first().evaluate(i=>i.naturalWidth>0))
    await shot('01-home')
    await p.locator('.tonight-top button').first().click()
    await shot('02-directory')
    await p.getByRole('searchbox').fill('叻沙')
    await p.getByRole('searchbox').press('Enter')
    assert((await p.locator('.venue').count()) >= 2)
    await button('返回')
    await p.evaluate(() => go('D01', {store:'bay'}))
    await shot('03-menu')
    assert.equal(await p.getByText('加入自建清单').count(), 0)
    await button('查看原始菜单')
    await click('下一页')
    await click('看译文')
    await button('返回')
    await button('加入或选择规格 椰浆鸡饭')
    await click('AI 帮我点')
    await click('手动配置')
    await click('预览一套搭配')
    await shot('04-suggestion')
    await click('用这套搭配')
    assert((await state()).qty >= 1)
    await shot('05-table')
    await click('给店员看')
    await shot('06-staff')
    await button('返回')
    await click('我已点好')
    assert.equal(await p.evaluate(() => table().status), 'dining')
    const dining = () => p.evaluate(() => [table().id, table().status, table().items, s.meals.length])
    const before = await dining()
    await click('结束并记一顿')
    assert.equal((await state()).id, 'S02')
    await button('返回')
    assert.equal((await state()).id, 'T01')
    assert.deepEqual(await dining(), before)
    await click('结束并记一顿')
    assert.equal((await state()).meals, 0)
    await p.getByRole('checkbox', { name: '椰浆鸡饭' }).check()
    await button('结束并保存')
    assert.equal((await state()).id, 'S03')
    assert.equal(await p.evaluate(() => table(s.meals[0].table).status), 'ended')
    assert.equal(await p.evaluate(() => s.meals[0].items.length), 1)
    assert.equal((await state()).meals, 1)
    await p.reload()
    assert.equal((await state()).meals, 1)
    await button('食旅星图')
    await shot('07-journal')
    await button('餐饮顾问')
    assert(await p.locator('#assistant').isVisible())
    assert.equal(await p.locator('#picker').isVisible(), false)
    await p.locator('#assistant').evaluate(el => Promise.all(el.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime)).map(animation => animation.finished)))
    await shot('09-assistant')
    const openPhotos = p.waitForEvent('filechooser')
    await button('拍菜单')
    await (await openPhotos).setFiles(media.menuFiles(1))
    await p.locator('.capture-page img').waitFor()
    await click('识别菜单')
    await p.getByRole('button', { name: '核对菜单', exact: true }).click({ timeout: 5500 })
    await shot('08-scan')
    await p.evaluate(() => (window.scanParams = structuredClone(current().p)))
    await p.locator('select').first().selectOption('USD')
    await click('使用已核对菜单')
    assert.equal((await state()).id, 'D01')
    await p.locator('.m-add').first().click()
    assert.equal((await state()).tables, 2)
    assert.match(await p.locator('.m-dock').innerText(), /USD 12/)
    await button('回首页')
    await button('食旅星图')
    await button('想吃')
    await click('新建美食清单')
    await p.locator('#picker .inline-edit input').fill('周末聚餐')
    await p.locator('#picker .inline-edit .primary').click()
    await click('添加门店')
    await p.locator('#picker .line').first().click()
    assert.equal(await p.evaluate(() => s.lists[0].stores.length), 1)
    await button('回首页')
    await button('食旅星图')
    await click('计划')
    await click('新建用餐计划')
    await p.locator('input[type=datetime-local]').fill('2027-01-01T12:00')
    await click('保存计划')
    assert.equal(await p.evaluate(() => s.plans.length), 1)
    await button('首页')
    await button('搜索餐厅')
    await button('筛选 · 新加坡')
    await click('价格')
    await p.getByRole('button', { name: /查看结果/ }).click()
    await p.getByRole('searchbox').fill('两个人，总预算 60 新币')
    await p.getByRole('searchbox').press('Enter')
    assert((await p.locator('.venue').count()) > 0)
    assert(await p.evaluate(()=>searchMatches(current().p.criteria).hits.every(v=>v.avg>0 && v.avg<=30)))
    await button('回首页')
    await p.evaluate(() => go('D01', {store:'bay'}))
    await button('加入或选择规格 鸡肉沙爹')
    await p.locator('.table-receipt').click()
    await p.locator('#picker .cart-review').click()
    await require('./dining-check.cjs').checkInvite(p, button)
    const beforeIncrease = await p.evaluate(() => table().items[0].qty)
    await button('增加一份')
    assert.equal(await p.evaluate(() => table().items[0].qty), beforeIncrease + 1)
    const fees = await p.evaluate(() =>
      diningEstimate(
        [
          { price: 13, qty: 2 },
          { price: 14, qty: 1 },
        ],
        2,
        { service: 10, tax: 5 },
      ),
    )
    assert.equal(fees.total, 4620)
    let count = 0
    for (const [width, lang] of [
      [320, 'en'],
      [320, 'zh'],
      [390, 'en'],
      [390, 'zh'],
    ]) {
      await p.setViewportSize({ width, height: 780 })
      const issues = await p.evaluate((lang) => {
        s.lang = lang
        const problems = [],
          a = table(),
          params = {
            idea:'river',
            store: 'bay',
            dish: 'bay-rice',
            table: a.id,
            meal: s.meals[0].id,
            list: s.lists[0].id,
            kind: 'store',
            id: 'bay',
          }
        for (const id of Object.keys(pages)) {
          try {
            root(id, id === 'X04' ? structuredClone(window.scanParams) : { ...params })
            if (/示例|演示|模拟|参考图|mock|demo account|sample photo/i.test(app.innerText)) problems.push([id,'preview UI'])
            if (document.body.innerText.includes('此内容已不可用')) problems.push([id, 'missing'])
            if (!app.innerText.trim() || document.documentElement.scrollWidth > innerWidth + 1)
              problems.push([id, document.documentElement.scrollWidth])
          } catch (e) {
            problems.push([id, e.message])
          }
        }
        return problems
      }, lang)
      console.log(width, lang, issues)
      assert.deepEqual(issues, [])
      count += await p.evaluate(() => Object.keys(pages).length)
      await p.evaluate(() => root('D01', { store: 'bay' }))
      await p.locator('[data-motion-key="dish-bay-rice"] .m-title').click()
      await button(lang === 'zh' ? '选择规格' : 'Choose options')
      const options = p.locator('#options[open]')
      assert.equal((await state()).id, 'D03')
      assert(await options.locator('.option-fields').isVisible())
      assert.doesNotMatch(await options.innerText(), /示例|演示|模拟|参考图|mock|demo account|sample photo|此内容已不可用/i)
      assert(await options.evaluate(el => document.documentElement.scrollWidth <= innerWidth + 1 &&
        [el, el.querySelector('.option-fields')].every(node => node.scrollWidth <= node.clientWidth + 1)))
      await button(lang === 'zh' ? '关闭规格' : 'Close options')
      assert.equal(await options.count(), 0)
      assert.equal((await state()).id, 'D03')
    }
    const expected =
      'F01 F02 F03 G01 H01 H02 H03 H04 H05 H06 D01 D02 D03 X03 X04 X05 L01 L02 L03 T01 T02 T03 T04 T05 T06 C01 C02 S01 S02 S03 S05 M01 M03 M04 M06 M07 M08 M09 M10 M11 M12 M13 M14 M15 H07'.split(
        ' ',
      )
    assert.deepEqual((await p.evaluate(() => Object.keys(pages))).sort(), expected.sort())
    assert.equal(count, expected.length * 4)
    assert.deepEqual(errors, [])
    console.log('PASS: core journeys, persistence, costs, 44 routes + options and assistant × 4 language/width combinations')

    // Quick finish keeps personal portions separate from the table's order.
    const quick = await p.evaluate(() => {
      const a = newTable('song')
      a.items = [
        { ...menuItem(dish('song-ribs')), qty: 2, note: '蒜另放' },
        { ...menuItem(dish('song-soup')), qty: 2 },
      ]
      root('T01', { table: a.id })
      return { table: a.id, meals: s.meals.length }
    })
    const dialogs = []
    p.on('dialog', d => dialogs.push(d.message()))
    await p.locator('.d-total').click()
    await button('我的摄入')
    await p.fill('#dn-portion0', '0.5')
    await button('更新个人估算')
    await button('返回')
    await button('我已点好')
    assert.equal(await p.evaluate(() => table().status), 'dining')
    await button('结束并记一顿')
    assert.equal((await state()).id, 'S02')
    assert.equal((await state()).meals, quick.meals)
    assert.deepEqual(await p.locator('.meal-pick input').evaluateAll(rows=>rows.map(el=>el.checked)),[true,false])
    await button('结束并保存 1 道菜')
    assert.deepEqual(dialogs, [])
    assert.equal((await state()).id, 'S03')
    assert.equal((await state()).meals, quick.meals + 1)
    const meal = await p.evaluate(() => s.meals.find(m => m.id === current().p.meal))
    assert.equal(meal.table, quick.table)
    assert.equal(await p.evaluate(id => table(id).status, quick.table), 'ended')
    assert.deepEqual(meal.items.map(i => [i.dish, i.qty]), [['song-ribs', 0.5]])
    assert(!meal.items.some(i => i.note))
    assert(meal.paid == null || meal.paid === '')
    assert.equal(meal.items[0].img,'images/dining-pork-rib-soup.jpg')
    assert.deepEqual(await p.locator('.eaten-list .meal-picture small').allInnerTexts(), ['AI 生成'])
    // A pre-upgrade receipt still carries its own photo credit.
    await p.evaluate(()=>{
      const saved=s.meals.find(m=>m.id===current().p.meal)
      Object.assign(saved.items[0],{img:'../sg-ribs.jpg',photoKind:'reference'})
      render()
    })
    assert.deepEqual(await p.locator('.eaten-list .meal-picture small').allInnerTexts(), ['菜式示意'])
    assert.deepEqual(errors, [])
    console.log('PASS: quick finish, personal portions, privacy and menu image labels')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
