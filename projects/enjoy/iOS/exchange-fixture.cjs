// Synthetic Frankfurter v2 quotes for isolated WebKit pages. Run via page.addInitScript.
module.exports = function seedExchangeRates() {
  const fetchedAt = Date.now()
  const date = new Date(fetchedAt).toISOString().slice(0, 10)
  const rates = {
    CNY: 5.2, USD: 0.74, EUR: 0.69, JPY: 110.14, THB: 25.25,
    MYR: 3.34, HKD: 5.74, GBP: 0.59, KRW: 1040.18,
  }
  const quotes = Object.entries(rates).map(([quote, rate]) => ({ date, base: 'SGD', quote, rate }))
  localStorage.setItem('enjoy.fx.v1', JSON.stringify({ fetchedAt, quotes }))
}
