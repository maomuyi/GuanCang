// Immersive Maps is shared by the web, Mac preview and iOS 3D SDK.
// Keep only aggregate counters. Month boundaries follow US Pacific time.
const MONTHLY_LIMIT = 5000
const calendar = new Intl.DateTimeFormat('en-US', {
  year:'numeric', month:'2-digit', timeZone:'America/Los_Angeles'
})
function monthOf(now) {
  const parts = calendar.formatToParts(now)
  const part = name => parts.find(p => p.type === name).value
  return part('year') + '-' + part('month')
}
// Cloud Monitoring totals before the first shared release (5 web + 4 iOS).
// Only the initial INSERT for this month carries the historical usage.
function carryFor(month) { return month === '2026-12' ? 9 : 0 }
const reserveSQL = `
  INSERT INTO map_months (month, loads, carried, web, mac, ios)
  SELECT ?1, ?2 + 1, ?2, ?3, ?4, ?5 WHERE ?2 < ?6
  ON CONFLICT(month) DO UPDATE SET
    loads=map_months.loads+1,
    web=map_months.web+excluded.web,
    mac=map_months.mac+excluded.mac,
    ios=map_months.ios+excluded.ios
  WHERE map_months.loads < ?6
  RETURNING loads
`
async function reserve(env, client) {
  // A single primary write prevents concurrent requests for the last spot
  // from all being accepted. An unavailable database must never grant access.
  try {
    const month = monthOf(new Date())
    const row = await env.DB.prepare(reserveSQL).bind(
      month,carryFor(month),Number(client==='web'),Number(client==='mac'),Number(client==='ios'),MONTHLY_LIMIT
    ).first()
    if (row===null) return 429
    return Number.isInteger(row?.loads) && row.loads>0 && row.loads<=MONTHLY_LIMIT ? 204 : 503
  } catch {
    return 503
  }
}
async function admitClient(request, env) {
  const client=request.headers.get('X-Enjoy-Client')
  // This endpoint only issues a single-use go/no-go response, never a key.
  // No browser CORS, request bodies, journal data or caller identifiers.
  if (request.method!=='POST' || (client!=='ios'&&client!=='mac') ||
      request.headers.has('Origin') || request.headers.has('Sec-Fetch-Site') ||
      (request.headers.get('Content-Length')||'0')!=='0' ||
      request.headers.has('Transfer-Encoding')) return deny()
  const status=await reserve(env,client)
  return new Response(null,{status,headers:{'Cache-Control':'private, no-store'}})
}
