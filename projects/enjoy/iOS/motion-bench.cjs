const { webkit } = require('playwright'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const b = await webkit.launch({ executablePath: process.env.WEBKIT_BIN })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' })
    p.on('pageerror', (e) => {
      console.error(e)
      process.exitCode = 1
    })
    await p.goto(pathToFileURL(path.join(process.argv[2], 'V2/index.html')).href)
    console.log(
      JSON.stringify(
        await p.evaluate(async () => {
          const frame = () => new Promise(requestAnimationFrame),
            wait = (ms) => new Promise((r) => setTimeout(r, ms))
          const pct = (a, q) =>
            +([...a].sort((a, b) => a - b)[Math.floor(q * (a.length - 1))] || 0).toFixed(2)
          const results = {}
          async function measure(label, fn, n = 100) {
            await wait(350)
            let prev = await frame(),
              spans = [],
              costs = []
            for (let i = 0; i < n; i++) {
              const start = performance.now()
              fn(i)
              costs.push(performance.now() - start)
              const now = await frame()
              spans.push(now - prev)
              prev = now
            }
            results[label] = {
              frames: n,
              p50: pct(spans, 0.5),
              p95: pct(spans, 0.95),
              max: pct(spans, 1),
              over25: spans.filter((x) => x > 25).length,
              work95: pct(costs, 0.95),
            }
          }
          await measure('idle', () => {}, 40)
          const base = dish('bay-nasi')
          for (let i = 0; i < 226; i++)
            sampleDishes.push({
              ...base,
              id: 'long' + i,
              name: '菜单样例 ' + i,
              signature: false,
              category: '分类' + Math.floor(i / 20),
            })
          go('D01', { store: 'bay' })
          await wait(350)
          const max = document.documentElement.scrollHeight - innerHeight
          await measure(
            'scroll240',
            (i) => scrollTo(0, (max * (1 - Math.cos((i * Math.PI) / 60))) / 2),
            121,
          )
          let adds = 0
          await measure(
            'add240',
            (i) => {
              if (i % 5 === 0) {
                document.querySelector('.m-dish .m-add').click()
                adds++
              }
            },
            100,
          )
          if (table()?.items[0]?.qty !== adds) throw Error('lost taps')
          go('T01', { table: s.active })
          await measure(
            'quantity',
            (i) => {
              if (i % 4 === 0) document.querySelector('[aria-label="增加一份"]').click()
            },
            100,
          )
          go('D01', { store: 'bay' })
          await wait(350)
          const mid = document.querySelectorAll('.m-dish .m-add')[120]
          mid.scrollIntoView({ block: 'center' })
          await wait(350)
          const start = scrollY
          await measure(
            'visibleScrollAdd',
            (i) => {
              scrollTo(0, start + 80 * Math.sin(i / 12))
              if (i % 5) return
              const r = mid.getBoundingClientRect()
              if (!mid.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
                throw Error('tap obscured')
              mid.click()
            },
            100,
          )
          if (!table().items.some((a) => a.qty === 20)) throw Error('lost visible taps')
          root('H01')
          s.map = true
          render()
          document.querySelector('.mapbox').setPointerCapture = () => {}
          await measure('pan', (i) => {
            const m = document.querySelector('.mapbox')
            if (!i)
              m.dispatchEvent(
                new PointerEvent('pointerdown', {
                  pointerId: 1,
                  clientX: 100,
                  clientY: 180,
                  bubbles: true,
                }),
              )
            m.dispatchEvent(
              new PointerEvent('pointermove', {
                pointerId: 1,
                clientX: 100 + Math.sin(i / 20) * 60,
                clientY: 180,
                bubbles: true,
              }),
            )
            if (i === 99)
              m.dispatchEvent(
                new PointerEvent('pointerup', { pointerId: 1, clientX: 50, clientY: 180, bubbles: true }),
              )
          })
          await wait(2900)
          results.idleAnimations = document
            .getAnimations()
            .filter((a) => a.playState === 'running').length
          return results
        }),
        null,
        2,
      ),
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
