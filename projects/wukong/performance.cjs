const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.metrics = [];
      for (const type of ["longtask", "layout-shift"])
        new PerformanceObserver((l) =>
          metrics.push(
            ...l.getEntries().map((x) => ({
              t: x.startTime,
              d: x.duration,
              v: x.hadRecentInput ? 0 : x.value || 0,
            })),
          ),
        ).observe({ type, buffered: true });
    });
    async function measure(label, kind) {
      console.log(
        label,
        await p.evaluate(async (kind) => {
          const start = performance.now(),
            times = [];
          let frame = 0;
          await new Promise((resolve) => {
            function tick(t) {
              times.push(t);
              if (kind === "modal" && frame % 24 === 0)
                (d.open
                  ? d.querySelector(".back")
                  : document.querySelector("article a")
                ).click();
              if (++frame < 181) requestAnimationFrame(tick);
              else resolve();
            }
            requestAnimationFrame(tick);
          });
          await new Promise((r) => setTimeout(r, 100));
          const a = times
              .slice(1)
              .map((t, i) => t - times[i])
              .sort((a, b) => a - b),
            events = metrics.filter((x) => x.t >= start);
          return {
            intervals: a.length,
            fps: +(180000 / (times.at(-1) - times[0])).toFixed(1),
            p50: a[90],
            p95: a[170],
            max: a.at(-1),
            over25: a.filter((x) => x > 25).length,
            long: events.filter((x) => x.d >= 50).length,
            cls: events.reduce((n, x) => n + x.v, 0),
          };
        }, kind),
      );
    }
    await p.goto("http://127.0.0.1:8411");
    await p.getByText("进入首页").click();
    await p.waitForTimeout(500);
    await measure("idle", "idle");
    await measure("story open/close", "modal");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
