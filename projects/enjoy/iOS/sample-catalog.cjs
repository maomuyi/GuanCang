// Controlled input for tests that depend on the old eight venues (including
// seasonal pricing, unavailable dishes and an empty menu). These fixtures are
// not the default catalogue. spotlight-check exercises the unmodified app.
module.exports = async function sampleCatalog(page, entry) {
  await page.evaluate(route => {
    sgGuide.venues.splice(0, sgGuide.venues.length, ...sgGuide.legacy)
    for (const id of ['bay','song','coconut','jumbo','stall','branch']) localPicks.add(id)
    if (route) go(route)
  }, entry)
}
