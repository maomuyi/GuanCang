// Run from iOS with the same Playwright WebKit as the journey checks.
const {webkit} = require('playwright')
const fs = require('node:fs')
const source = fs.readFileSync('Brand/ENJOY.svg','utf8')
const folder = 'Assets.xcassets/AppIcon.appiconset/'
;(async()=>{
  const browser = await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    for(const [file,base,ink,size] of [
      [folder+'icon.png','url(#peel)','url(#cream)',1024],
      [folder+'dark.png','url(#night)','url(#ember)',1024],
      [folder+'tinted.png','#000','#fff',1024],
      ['V2/logo.png','url(#peel)','url(#cream)',384],
      ['V2/mark.png','none','url(#ember)',384]
    ]) {
      const page = await browser.newPage({viewport:{width:size,height:size}})
      const svg = source.replace('url(#peel)',base).replace('url(#cream)',ink)
        .replace('filter="url(#lift)"',base==='url(#peel)'?'filter="url(#lift)"':'')
      await page.setContent('<style>body{margin:0}svg{display:block;width:100%;height:auto}</style>'+svg)
      await page.screenshot({path:file,omitBackground:base==='none'})
      if (size === 1024) {
        require('node:child_process').execFileSync('ffmpeg',['-v','error','-y','-i',file,'-pix_fmt','rgb24',file+'.rgb.png'])
        fs.renameSync(file+'.rgb.png',file)
      }
      await page.close()
    }
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
