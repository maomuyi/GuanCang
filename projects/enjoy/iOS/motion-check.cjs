const { webkit } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await b.newPage({ locale: 'zh-CN' }),
      errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
    await require('./sample-catalog.cjs')(p, 'H03')
    for (const width of [320, 390, 768, 1280]) {
      for (const colorScheme of ['light', 'dark']) {
        await p.setViewportSize({ width, height: 844 })
        await p.emulateMedia({ colorScheme, reducedMotion: 'no-preference' })
        await p.evaluate(() => {
          root('H01')
          go('D01', { store: 'bay' })
        })
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'overflow ' + width,
        )
        await p.waitForTimeout(300)
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        if (process.argv[3])
          await p.screenshot({ path: path.join(process.argv[3], width + '-' + colorScheme + '.png') })
      }
    }
    assert(
      await p.evaluate(() => {
        const a = document.querySelector('.m-dish .m-add')
        a.focus()
        const y = scrollY
        for (let i = 0; i < 20; i++) a.click()
        return (
          a.isConnected && document.activeElement === a && scrollY === y && table().items[0].qty === 20
        )
      }),
    )
    await p.evaluate(() => {
      const d = document.querySelector('#picker')
      d.showModal()
      d.close()
      d.showModal()
    })
    await p.waitForTimeout(260)
    assert(await p.evaluate(() => picker.open && !picker.inert))
    await p.evaluate(() => picker.close())
    await p.waitForTimeout(55)
    assert(
      await p.evaluate(
        () =>
          !picker.open &&
          picker.inert &&
          Number(getComputedStyle(picker).opacity) > 0 &&
          getComputedStyle(picker).display !== 'none',
      ),
      'sheet exit',
    )
    await p.waitForTimeout(200)
    assert(await p.evaluate(() => getComputedStyle(picker).display === 'none' && !picker.inert))
    await p.evaluate(() => {
      document.querySelector('#picker').close()
      root('H03')
    })
    await p.waitForTimeout(350)
    // Wide screens keep the map and results beside one another.
    assert(await p.evaluate(()=>{
      const map=document.querySelector('.map-base').getBoundingClientRect()
      const rows=document.querySelector('.sheet-track').getBoundingClientRect()
      return map.right<=rows.left+1 && map.height>0 && rows.height>0
    }))
    await p.setViewportSize({width:390,height:844})
    await p.waitForFunction(()=>document.documentElement.dataset.device==='slab')
    await p.evaluate(()=>mapSheet.snap(0))
    await p.waitForFunction(()=>current().sheetStop===0)
    await p.locator('.map-deck').evaluate(el => el.scrollTo({left:el.scrollWidth,behavior:'smooth'}))
    await p.waitForFunction(() => document.querySelector('.map-deck .venue:last-child').dataset.motionKey === 'venue-' + s.selected)
    await p.evaluate(() => go('D01', { store: 'bay' }))
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.waitForTimeout(80)
    assert(
      await p.evaluate(() => {
        document.querySelector('.m-dish .m-add').click()
        return !document.getAnimations().some((a) => a.playState === 'running')
      }),
    )
    assert.deepEqual(errors, [])
    console.log('motion checks passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
