// Brand/ENJOY.icon is the source used by Xcode. Rebuild the browser, widget
// and flat PNG fallbacks from its one continuous fork-and-spoon outline.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {execFileSync:run} = require('node:child_process')
const {webkit} = require('playwright')
process.chdir(path.resolve(__dirname, '..'))

const project=path.resolve('Brand/ENJOY.icon')
const composer=JSON.parse(fs.readFileSync(path.join(project,'icon.json'),'utf8'))
const tool=path.resolve(run('xcode-select',['-p'],{encoding:'utf8'}).trim(),
  '../Applications/Icon Composer.app/Contents/Executables/ictool')
const shape=fs.readFileSync(path.join(project,'Assets',composer.groups[0].layers[0]['image-name']),'utf8')
const foreground=shape.match(/<path [^>]+\/>/)[0]
const values=composer.fill['automatic-gradient'].split(':')[1].split(',').map(Number)
const red='rgb('+values.slice(0,3).map(c=>Math.round(255*c)).join(',')+')'
const logo=(color,back='',box='0 0 1024 1024')=>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" fill="'+color+'">\n  <title>ENJOY</title>\n  '+back+foreground+'\n</svg>\n'
const box='104 104 816 816'
const rect=fill=>'<rect width="1024" height="1024" fill="'+fill+'"/>\n  '
const folder='Assets.xcassets/AppIcon.appiconset/'
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'enjoy-brand-'))
function renderAppIcon(out,size) {
  const png=path.join(tmp,'icon-'+size+'.png')
  run(tool,[project,'--export-image','--output-file',png,'--platform','iOS',
    '--rendition','Default','--width',String(size),'--height',String(size),'--scale','1'])
  run('ffmpeg',['-v','error','-y','-i',png,'-pix_fmt','rgba',out])
}
;(async()=>{
  const browser=await webkit.launch({executablePath:process.env.WEBKIT_BIN})
  try {
    fs.writeFileSync('Brand/ENJOY.svg',logo(red,'',box))
    for (const [file,svg,size] of [
      ['V2/mark.png',logo('white','',box),384],
      [folder+'icon.png',logo('white',rect(red)),1024],
      [folder+'dark.png',logo('#ff3952',rect('#1a1a1c')),1024],
      [folder+'tinted.png',logo('white',rect('#000')),1024]
    ]) {
      const page=await browser.newPage({viewport:{width:size,height:size}})
      await page.setContent('<style>body{margin:0}svg{display:block;width:100%;height:auto}</style>'+svg)
      const temp=path.join(tmp,path.basename(file))
      await page.screenshot({path:temp,omitBackground:true})
      if(size===1024)run('ffmpeg',['-v','error','-y','-i',temp,'-pix_fmt','rgb24',file])
      else fs.copyFileSync(temp,file)
      await page.close()
    }
    renderAppIcon('V2/logo.png',384)
    renderAppIcon('../logo.png',300)
  } finally {
    await browser.close()
    fs.rmSync(tmp,{recursive:true,force:true})
  }
})().catch(e=>{console.error(e);process.exitCode=1})
