// The browser key is referrer- and API-restricted in Google Cloud. It must
// reach the Maps JS SDK, but never belongs in an archive or the journal.
const origin = "https://enjoy-food-atlas.maomuyi.chatgpt.site"
const deny = () => new Response("Not found", {status:404, headers:{"Cache-Control":"no-store"}})
export default {
  async fetch(request,env) {
    const url=new URL(request.url)
    if (url.pathname==="/atlas-admission") {
      if (url.origin!==origin || url.search) return deny()
      return admitClient(request,env)
    }
    if (url.pathname!=="/atlas-render") {
      return env.ASSETS ? env.ASSETS.fetch(request) : deny()
    }
    const dest=request.headers.get("Sec-Fetch-Dest")
    if (request.method!=="GET" || url.origin!==origin || url.search ||
        (dest && dest!=="iframe") || request.headers.get("Referer")!==origin+"/") return deny()
    const nonce=crypto.randomUUID().replaceAll("-","")
    const key=env.ENJOY_MAPS_WEB_KEY
    if (/prefetch|prerender/i.test((request.headers.get("Sec-Purpose")||"")+(request.headers.get("Purpose")||"")))return deny()
    const status=/^[a-zA-Z0-9_-]{20,128}$/.test(key || "") ? await reserve(env,"web") : 503
    const browserKey=status===204?key:""
    const csp=[
      "default-src 'none'", "base-uri 'none'", "frame-ancestors 'self'", "form-action 'none'",
      "script-src 'nonce-"+nonce+"' 'strict-dynamic' 'unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com blob:",
      "style-src 'unsafe-inline' https://fonts.googleapis.com", "font-src https://fonts.gstatic.com",
      "worker-src blob:", "frame-src https://*.google.com",
      "connect-src 'self' https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:",
      "img-src https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com data: blob:"
    ].join("; ")
    const page='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="referrer" content="origin">'+
      '<title>ENJOY · Google Maps 3D</title><style>html,body,gmp-map-3d{margin:0;display:block;height:100%;width:100%;overflow:hidden;background:#07111e}</style></head>'+
      '<body><script nonce="'+nonce+'">('+renderer+')('+JSON.stringify(origin)+','+JSON.stringify(browserKey)+','+status+');document.currentScript.remove()</script></body></html>'
    return new Response(page,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store",
      "Content-Security-Policy":csp,"Permissions-Policy":"camera=(), microphone=(), geolocation=()","X-Content-Type-Options":"nosniff","Referrer-Policy":"origin"}})
  }
}
