// Re-encode locally to discard metadata and keep private photos off the network.
async function localPhoto(file, longest = 1800) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const ratio = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/jpeg', .8)
    if (!data.startsWith('data:image/jpeg;base64,')) throw Error('Invalid photo')
    return data
  } finally { URL.revokeObjectURL(url) }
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
  let options = [],
    historyHTML = ''
  function show(content) {
    picker.innerHTML = '<div class="cam-sheet">' + content + '</div>'
    if (!picker.open) picker.showModal()
    picker.scrollTop = 0
  }
  function venueLabel(q) {
    if (q.target === 'private') return q.place || t('私人门店', 'Private place')
    return q.target === 'skip'
      ? t('选择门店（可选）', 'Choose place (optional)')
      : options.find((x) => x[0] === q.target)?.[1] || t('选择门店', 'Choose place')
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
      show(
        sheetTitle(t('选择门店', 'Choose place')) +
          '<p class="muted">' +
          t(
            '可以先拍菜单。不选门店也能看菜、点菜。',
            'You can read a menu and choose dishes without selecting a place.',
          ) +
          '</p>' +
          '<form onsubmit="event.preventDefault();cam.saveVenue(this)"><label class="field">' +
          t('门店', 'Place') +
          '<select name="target" onchange="this.form.querySelector(\'fieldset\').hidden=this.value!==\'private\'">' +
          options
            .map(
              ([id, label]) =>
                '<option value="' +
                esc(id) +
                '" ' +
                (id === q.target ? 'selected' : '') +
                '>' +
                esc(label) +
                '</option>',
            )
            .join('') +
          '</select></label>' +
          '<fieldset ' +
          (q.target === 'private' ? '' : 'hidden') +
          '><label class="field">' +
          t('店名', 'Place name') +
          '<input name="place" value="' +
          esc(q.place || '') +
          '"></label><label class="field">' +
          t('地址（可选）', 'Address (optional)') +
          '<input name="address" value="' +
          esc(q.address || '') +
          '"></label><p role="alert"></p></fieldset><button class="primary">' +
          t('确定', 'Done') +
          '</button></form>',
      )
    },
    saveVenue(form) {
      const data = new FormData(form),
        target = data.get('target'),
        place = data.get('place').trim()
      if (target === 'private' && !place) {
        form.querySelector('[role=alert]').textContent = t(
          '请填写店名，或选择不绑定门店。',
          'Enter a name or skip the venue.',
        )
        form.elements.place.focus()
        return
      }
      if (target !== state().target) state().currency = store(target)?.currency || 'SGD'
      Object.assign(state(), { target, place, address: data.get('address').trim() })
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
    async add(input) {
      const q = state()
      const files = Array.from(input.files || [])
      input.value = ''
      if (!files.length || q.busy) return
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
        if (state() === q) { render(); api.reveal(q.selected || 0) }
      }
    },
  })
  window.captureScreen = (q, choices, history) => {
    options = choices
    historyHTML = history
    const n = q.shots.length
    const i = q.selected || 0
    const shot = q.shots[i]
    const input = camera => `<label class="photo-input ${camera && !n ? 'capture-camera' : ''}">
      ${icon(camera ? 'camera' : 'list')}${camera ? (n ? t('继续拍','Add page') : t('拍照','Take photo')) : t('从相册选择','Choose photos')}
      <input type="file" accept="image/*" ${camera ? 'capture="environment"' : 'multiple'} ${q.busy ? 'disabled' : ''} onchange="cam.add(this)">
    </label>`
    const preview = shot?.photo ? `<img class="capture-preview" alt="${pageName(i)}" src="${esc(shot.photo)}">` :
      shot ? `<div class="capture-lines">${shot.rows.map(d => '<p>' + esc(name(d)) + '</p>').join('')}</div>` :
      `<div class="capture-empty">${icon('camera')}<h2>${t('拍下菜单','Photograph the menu')}</h2><p>${t('拍清菜名和价格，多页菜单可以分开拍。','Keep names and prices in focus. Add one page at a time.')}</p></div>`
    const hasHistory = s.extraStores.length || (!n && !q.captureId && s.captureDrafts?.length)
    return title(t('拍菜单','Scan menu'), hasHistory ? btn(t('记录','History'),'cam.history()','plain') : '') +
      '<section class="capture-page">' +
      (!n && !q.captureId ? draftRows(q, false) : '') +
      (q.lockVenue ? '<h2>' + esc(venueLabel(q)) + '</h2>' :
        line(venueLabel(q), 'cam.venue()', 'map')) +
      (q.removed?.length ? btn(t('已移除一页 · 撤销','Page removed · Undo'),'cam.undoPage()','plain') : '') +
      preview +
      (shot ? `<div class="between"><strong>${pageName(i)} / ${n}</strong>
        ${i ? btn(t('前移','Move earlier'),'cam.move(-1)','plain') : ''}
        ${i < n-1 ? btn(t('后移','Move later'),'cam.move(1)','plain') : ''}
        ${ib('trash',t('删除此页','Delete page'),'cam.move(0)','danger')}</div>` : '') +
      (n > 1 ? '<div class="rail">' + q.shots.map((x,j) =>
        `<button class="capture-thumb" aria-pressed="${i===j}" onclick="cam.select(${j})">${pageName(j)}</button>`).join('') + '</div>' : '') +
      '<div class="capture-actions">' + input(true) + input(false) + '</div>' +
      (q.busy ? '<p role="status">' + t('正在读取照片…','Reading photos…') + '</p>' :
        n ? btn(t('识别菜单','Read menu'),'mn.review()','primary read-menu') : '') +
      '</section>'
  }
})()
