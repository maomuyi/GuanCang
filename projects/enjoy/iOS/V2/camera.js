// Re-encode locally to discard metadata and keep private photos off the network.
async function localPhoto(file, longest = 1800) {
  const reducing = typeof file === 'string'
  const url = reducing ? file : URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const ratio = Math.min(reducing ? .75 : 1, longest / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/jpeg', reducing ? .72 : .8)
    if (!data.startsWith('data:image/jpeg;base64,')) throw Error('Invalid photo')
    return data
  } finally { if (!reducing) URL.revokeObjectURL(url) }
}
;(() => {
  const state = () => current().p
  const pageName = (i) => t('第 ' + (i + 1) + ' 页', 'Page ' + (i + 1))
  const sheetTitle = (label) =>
    '<div class="between"><h2>' +
    esc(label) +
    '</h2>' +
    ib('close', t('关闭', 'Close'), 'picker.close()') +
    '</div>'
  let historyHTML = ''
  function show(content) {
    picker.innerHTML = '<div class="cam-sheet">' + content + '</div>'
    if (!picker.open) picker.showModal()
    picker.scrollTop = 0
  }
  function venueLabel(q) {
    if (q.target === 'private') return q.place || t('私人门店', 'Private place')
    return q.target === 'skip'
      ? t('选择门店（可选）', 'Choose place (optional)')
      : venuePicker.label(q.target,t('选择门店','Choose place'))
  }
  function draftRows(q, all) {
    const drafts = (s.captureDrafts || []).filter((d) => !q.store || d.target === q.store)
    return (all ? drafts : drafts.slice(0, 1))
      .map((d) => {
        const label =
          (d.target === 'skip' ? t('未命名菜单', 'Untitled menu') : venueLabel(d)) +
          ' · ' +
          (d.shots.length
            ? d.shots.length + t(' 页', ' pages')
            : t('可恢复移除的页面', 'Removed pages available'))
        return (
          '<div class="cam-resume">' +
          btn(
            t('继续拍摄', 'Resume') + ' · ' + esc(label),
            'cam.restore(' + JSON.stringify(d.id) + ')',
            'cam-restore',
          ) +
          (all ? btn(t('删除', 'Delete'), 'cam.discard(' + JSON.stringify(d.id) + ')') : '') +
          '</div>'
        )
      })
      .join('')
  }
  const api = (window.cam = {
    restore(id) {
      const d = s.captureDrafts.find((x) => x.id === id)
      if (!d) return
      if (picker.open) picker.close()
      Object.assign(state(), structuredClone(d), { captureId: id, processing: false, problem: false })
      render(0)
      api.reveal(state().selected || 0)
    },
    discard(id) {
      if (
        !confirm(
          t(
            '删除这份未完成的拍摄？已识别的菜单会保留。',
            'Delete this unfinished scan? Saved menus will stay.',
          ),
        )
      )
        return
      s.captureDrafts = s.captureDrafts.filter((x) => x.id !== id)
      render()
      api.history()
    },
    undoPage() {
      const q = state(),
        last = q.removed?.pop()
      if (!last) return
      q.selected = Math.min(last.i, q.shots.length)
      q.shots.splice(q.selected, 0, last.shot)
      render()
      api.reveal(q.selected)
    },
    venue() {
      const q = state()
      const manual=t('新建私人临时门店','New private venue')
      venuePicker.open({value:q.target,extras:[['skip',t('不绑定门店','Skip venue')],['private',manual]],
        accept:id=>{
          if (id!=='private') return api.bindVenue(id,q.place || '',q.address || '')
          show(sheetTitle(manual)+
          '<form onsubmit="event.preventDefault();cam.saveVenue(this)"><label class="field">' +
          t('店名', 'Place name') +
          '<input name="place" value="' +
          esc(q.place || '') +
          '"></label><label class="field">' +
          t('地址（可选）', 'Address (optional)') +
          '<input name="address" value="' +
          esc(q.address || '') +
          '"></label><p role="alert"></p><button class="primary">' + t('确定','Done') + '</button></form>')
          picker.querySelector('input[name=place]').focus()
        }})
    },
    saveVenue(form) {
      const data = new FormData(form)
      const place = data.get('place').trim()
      if (!place) {
        form.querySelector('[role=alert]').textContent=t('请填写店名','Enter a place name')
        form.elements.place.focus()
        return
      }
      api.bindVenue('private',place,data.get('address').trim())
    },
    bindVenue(target,place,address) {
      if (target !== state().target) {
        delete state().originalTable
        if (state().currencyMode !== 'manual') state().currency = store(target)?.currency || 'SGD'
      }
      Object.assign(state(), {target,place,address})
      picker.close()
      render()
    },
    history() {
      show(
        sheetTitle(t('拍摄记录', 'Previous scans')) +
          ((!state().shots.length && !state().captureId ? draftRows(state(), true) : '') + historyHTML ||
            empty(t('还没有保存的现场菜单', 'No saved scans yet'))),
      )
    },

    reveal(i) {
      document.querySelectorAll('.capture-thumb')[i]?.scrollIntoView({block:'nearest',inline:'nearest'})
    },
    select(i) {
      state().selected = i
      render()
    },
    move(delta) {
      const q = state()
      mn.move(q.selected || 0, delta)
      api.reveal(q.selected || 0)
    },
    async reducePhotos() {
      const q = state()
      if (q.busy || q.processing) return
      q.busy = true
      try {
        const photos = []
        for (const shot of q.shots) {
          if (!shot.photo) continue
          const data = await localPhoto(shot.photo, 1100)
          if (data.length < shot.photo.length) photos.push([shot, data])
        }
        if (state() !== q) return
        for (const [shot, data] of photos) shot.photo = data
      } catch {
        toast(t('无法缩小照片，原图已保留。', 'Could not resize. Originals kept.'))
      } finally {
        q.busy = false
        if (state() === q) render()
      }
    },
    writeMenu(replace=false){
      const q=state()
      if(q.busy||q.processing)return
      const name=t('输入菜单','Enter menu')
      const first=replace?q.shots.findIndex(shot=>shot.failed):-1
      const label=first>=0?t('补录第 '+(first+1)+' 页','Enter page '+(first+1)):name
      journey.sheet(label,'<form class="task-body manual-menu">'+
        '<label>'+t('每行一道菜，菜名和单价用空格隔开。','One dish per line. Separate each price with a space.')+
        '<textarea name="dishes" rows="6" maxlength="12000" spellcheck="false" required placeholder="'+
        t('烤三文鱼 S$42\n番茄汤 S$12','Grilled salmon S$42\nTomato soup S$12')+'">'+esc(q.manualText||'')+'</textarea></label>'+
        '<small role="alert"></small><button type="submit" class="primary">'+t('核对菜单','Review menu')+'</button></form>',
        'type-menu-sheet',panel=>{
          const form=panel.querySelector('form'),input=form.elements.dishes,alert=form.querySelector('[role=alert]')
          input.oninput=()=>{q.manualText=input.value;alert.textContent=''}
          form.onsubmit=e=>{
            e.preventDefault()
            if(q!==state())return
            const value=input.value.trim()
            if(value.split(/\r?\n/).length>180)return alert.textContent=t('每次最多填写 180 行。','Enter up to 180 lines at a time.')
            if(!mn.enterMenu(value,replace))alert.textContent=t('请至少输入一道菜名。','Enter at least one dish name.')
          }
          input.focus()
        },t('关闭','Close'))
    },
    tryMenu() {
      const q = state()
      if (q.shots.length || q.busy) return
      q.shots.push({ ...menuSample(tastingMenu()), rows: [] })
      q.selected = 0
      render()
      mn.review()
    },
    async settings(){
      const q=state()
      try{await window.webkit.messageHandlers.enjoyMedia.postMessage({action:'appSettings'})}
      catch{toast(t('请在系统设置中找到 ENJOY。','Find ENJOY in Settings.'))}
      if(q===state()){delete q.cameraDenied;render()}
    },
    mode(){
      const q=state()
      if(q.busy || q.shots.length || q.processing)return
      q.multi=!q.multi
      render()
    },
    modeButton(q){
      return '<button type="button" aria-pressed="'+!!q.multi+'" onclick="cam.mode()" class="photo-input capture-mode">'+
        icon('pages')+t('多页','Multi-page')+'</button>'
    },
    async document(){
      const page=current(),q=page.p
      if(q.busy || q.processing || !window.enjoyDocumentCamera || page.id!=='X03')return
      q.busy=true
      delete q.cameraDenied
      render()
      let captured=0
      try{
        const response=await window.webkit.messageHandlers.enjoyMedia.postMessage({action:'captureDocument'})
        if(current()!==page || !response)return
        if(response.denied){
          q.cameraDenied=true
          return
        }
        if(response.fallback){
          q.fileOnly=true
          toast(t('相机暂不可用，可以从相册选择。','Camera unavailable. Choose photos from your library.'))
          return
        }
        const photos=response.pages
        if(!Array.isArray(photos)||!photos.length)return
        const frames=photos.map(photo=>{
          if(typeof photo!=='string'||!photo.startsWith('data:image/jpeg;base64,'))throw Error('Invalid scan')
          return {photo,rows:[]}
        })
        q.shots.push(...frames)
        captured=frames.length
        q.selected=q.shots.length-1
      }catch{
        if(current()===page){
          q.fileOnly=true
          toast(t('未能读取菜单，可重拍或改用相册。','Could not read the menu. Retake it or use your library.'))
        }
      }finally{
        q.busy=false
        if(current()===page){
          if(captured===1 && q.shots.length===1 && !q.multi)await mn.review()
          else {render();if(captured)api.reveal(q.selected)}
        }
      }
    },
    async add(input) {
      const q = state()
      const files = Array.from(input.files || [])
      const quick=input.hasAttribute('capture') && !q.shots.length && files.length===1 && !q.multi
      input.value = ''
      if (!files.length || q.busy) return
      delete q.cameraDenied
      q.busy = true
      render()
      try {
        for (const file of files) {
          const photo = await localPhoto(file)
          if (state() !== q) return
          q.shots.push({ photo, rows: [] })
          q.selected = q.shots.length - 1
        }
      } catch {
        toast(t('有照片无法读取，请换一张。','Could not read a photo. Try another one.'))
      } finally {
        q.busy = false
        if(state()===q && quick && q.shots.length===1)await mn.review()
        else if (state() === q) {
          render()
          api.reveal(q.selected || 0)
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            document.querySelector('.capture-frame')?.animate([{opacity:.45},{opacity:1}], {duration:180})
            document.querySelector('.capture-thumb[aria-pressed=true]')?.animate(
              [{scale:.8,opacity:.3},{scale:1,opacity:1}], {duration:260})
          }
        }
      }
    },
  })
  const tastingMenu = () => ['laksa','nasi','satay','rendang','tea'].map(id => dish('bay-' + id))
  const paper = () => `<div class="capture-paper" aria-hidden="true">
    <i>✳︎</i><b>Menu</b>
    ${tastingMenu().map(d => `<div><span>${esc(d.en)}</span><strong>$${d.price}</strong></div>`).join('')}
  </div>`
  window.captureScreen = (q, history) => {
    historyHTML = history
    const n = q.shots.length
    const i = q.selected || 0
    const shot = q.shots[i]
    const input = camera => camera && window.enjoyDocumentCamera && !q.fileOnly ?
      '<button type="button" class="photo-input capture-camera" aria-label="'+(n?t('继续拍','Add page'):t('拍照','Take photo'))+
      '" onclick="cam.document()"'+(q.busy?' disabled':'')+'><span></span></button>':
      `<label class="photo-input ${camera ? 'capture-camera' : 'capture-album'}">
      ${camera ? '<span></span>' : '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 4-5 5 6"/></svg>' + t('相册','Album')}
      <input aria-label="${camera ? (n ? t('继续拍','Add page') : t('拍照','Take photo')) : t('从相册选择','Choose photos')}"
        type="file" accept="image/*" ${camera ? 'capture="environment"' : 'multiple'} ${q.busy ? 'disabled' : ''} onchange="cam.add(this)">
    </label>`
    const hasHistory = s.extraStores.length || (!n && !q.captureId && s.captureDrafts?.length)
    const venue = q.lockVenue ? '<strong>' + esc(venueLabel(q)) + '</strong>' :
      btn(icon('map') + esc(venueLabel(q)) + ' ⌄', 'cam.venue()', 'plain capture-venue')
    return title(t('拍菜单','Scan menu'), hasHistory ? btn(t('记录','History'),'cam.history()','plain') : '') +
      `<section class="capture-page">
        ${!n && !q.captureId ? draftRows(q, false) : ''}
        <div class="capture-meta">${venue}${n?'<small role="status">'+pageName(i)+' / '+n+'</small>':
          !q.busy?btn(icon('edit')+t('输入菜单','Enter menu'),'cam.writeMenu()','plain type-menu'):''}</div>
        <div class="capture-frame">
          ${rehearsal && (!shot || q.album) ? rehearsal.camera(q) : shot?.photo ? mn.photo(shot.photo,pageName(i),'scan-picture','capture-preview') :
            shot?.manual?'<div class="capture-typed">'+shot.rows.map(row=>'<p><span>'+esc(row.en||row.name)+'</span><strong>'+
              esc(row.price!=null&&row.price!==''?money(+row.price,q.currency||'SGD'):t('待询价','Ask price'))+'</strong></p>').join('')+'</div>':
            `<div class="capture-empty">${paper()}
              ${!shot ? '<strong>' + t('拍清菜名和价格','Keep names and prices in focus') + '</strong><small>' +
                t('多页菜单可以连续拍摄','Add one page at a time') + '</small>' : ''}
            </div>`}
          ${q.album||shot ? '' : '<span class="capture-corners" aria-hidden="true"></span>'}
          ${q.cameraDenied ? '<div class="denied-note">'+icon('camera')+t('未允许使用相机','Camera access is off')+
            btn(t('打开系统设置','Open Settings'),'cam.settings()','plain')+'</div>':''}
        </div>
        ${q.removed?.length ? btn(t('已移除一页 · 撤销','Page removed · Undo'),'cam.undoPage()','plain') : ''}
        ${q.album ? '' : n ? `<div class="capture-strip">
          ${n > 1 ? ib('back',t('前移','Move earlier'),'cam.move(-1)','move-page').replace('<button', i ? '<button' : '<button disabled') : ''}
          <div class="rail">${q.shots.map((x,j) =>
            `<button aria-label="${pageName(j)}" class="capture-thumb" aria-pressed="${i===j}" onclick="cam.select(${j})">
             ${x.photo ? '<span style="background-image:url(' + esc(x.photo) + ')"></span>' : 'M'}<b>${j+1}</b></button>`).join('')}</div>
          ${n > 1 ? ib('next',t('后移','Move later'),'cam.move(1)','move-page').replace('<button', i<n-1 ? '<button' : '<button disabled') : ''}
          ${ib('trash',t('删除此页','Delete page'),'cam.move(0)','danger')}
        </div>` : !rehearsal && !q.store && !q.lockVenue && q.target === 'skip' && !q.busy && !q.captureId
          ? btn(t('试试这份菜单','Try this menu'), 'cam.tryMenu()', 'plain try-menu') : ''}
        ${window.enjoyCloud && !q.busy && !q.album && n && q.shots.every(x=>x.photo) && q.shots.some(x=>!x.rows?.length && !x.info) ?
          btn(t('用千问识别菜单','Read with Qwen'),'mn.review(true)','plain cloud-action') : ''}
        ${rehearsal ? rehearsal.controls(q) : `<div class="capture-actions">${input(false)}${input(true)}
          ${q.busy ? '<small role="status">' + t('读取中…','Loading…') + '</small>' :
            n ? btn(q.shots.every(row=>row.manual)?t('继续核对','Review menu'):t('识别菜单','Read menu'),'mn.review()','primary read-menu') : cam.modeButton(q)}
        </div>`}
      </section>`
  }
})()
