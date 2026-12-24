// Edits stay within the open sheet until Done. Photos are never inferred
// from a restaurant menu or copied to a review.
const keepsakes=(()=>{
  function rate(item,index,editing,again,mood){
    const entry=current(), p=entry.p
    const meal=()=>editing ? p.draft : s.meals.find(x=>x.id===p.meal)
    const title=name(item) || t('新菜品','New dish')
    const draft={again:item.again,like:item.like,note:item.note,photo:item.photo}
    const label=t('私人感受','Private note')
    const group=(key,caption,rows)=>'<div role="group" aria-label="'+caption+'" class="memory-segment">'+
      rows.map(([val,text])=>'<button type="button" data-field="'+key+'" value="'+esc(val)+'" aria-pressed="'+
        (draft[key]===val)+'">'+esc(text)+'</button>').join('')+'</div>'
    const amount=editing?'<div class="memory-amount"><label>'+t('吃了','My portions')+
      '<input type="number" inputmode="decimal" min="0" step="any" value="'+esc(item.qty)+'" aria-label="'+t('实际份数','Portions')+'">'+
      t('份','')+'</label><div>'+[.5,1,1.5,2].map(x=>'<button type="button" data-portion="'+x+'">'+x+'</button>').join('')+'</div></div>':''
    const body='<div class="task-body"><div class="memory-photo"></div>'+
      '<div class="memory-controls">'+amount+group('again',t('下次','Next time'),again)+group('like',t('感受','Rating'),mood)+
      '<label class="memory-copy"><textarea rows="3" aria-label="'+label+'" placeholder="'+label+'">'+esc(item.note || '')+'</textarea></label>'+
      '<div class="memory-files"></div><p class="memory-error" role="alert" hidden></p></div></div>'+
      '<footer><span>'+icon('lock')+t('仅自己可见','Private')+'</span><button type="button" class="primary">'+t('完成','Done')+'</button></footer>'
    journey.sheet(title,body,'memory-editor',panel=>{
      const $=q=>panel.querySelector(q)
      const hero=$('.memory-photo'), fileBox=$('.memory-files'),qty=$('.memory-amount input')
      const done=$('footer .primary'),error=$('.memory-error')
      let previous,loading=false
      const active=()=>entry===current() && picker.open && panel.isConnected && meal()?.items[index]===item
      function problem(message){
        error.hidden=!message
        error.textContent=message
        if(message)error.scrollIntoView({block:'nearest'})
      }
      function drawPhoto(){
        const src=draft.photo || itemImage(item)
        hero.hidden=!src
        hero.innerHTML=src ? pic(src,'')+(draft.photo?'':'<small>'+esc(itemPhotoLabel(item))+'</small>') : ''
        const label=draft.photo?t('换一张','Replace photo'):t('添加照片','Add photo')
        const change=icon('camera')+label
        fileBox.innerHTML=(rehearsal?'<button type="button" data-gallery>'+change+'</button>':
          '<label class="memory-upload">'+change+'<input type="file" aria-label="'+label+'" accept="image/*"></label>')+
          (draft.photo?'<button type="button" data-remove>'+t('移除照片','Remove photo')+'</button>':
            previous?'<button type="button" data-undo>'+t('撤销移除','Undo removal')+'</button>':'')
        const upload=$('input[type=file]')
        if(upload)upload.onchange=async()=>{
          const file=upload.files?.[0]
          if(!file || !active())return
          loading=true
          done.disabled=upload.disabled=true
          problem('')
          try{
            const photo=await localPhoto(file,900)
            if(!active())return
            draft.photo=photo
            drawPhoto()
          } catch {
            upload.value=''
            if(active())problem(t('无法读取这张照片','Unable to open this photo'))
          } finally {
            loading=false
            done.disabled=upload.disabled=false
          }
        }
      }
      function drawAmount(){
        if(!qty)return
        for(const button of panel.querySelectorAll('[data-portion]'))
          button.setAttribute('aria-pressed',String(+qty.value===+button.dataset.portion))
      }
      if(qty){qty.onfocus=()=>qty.select();qty.oninput=drawAmount}
      function apply(){
        if(qty && (+qty.value<=0||!Number.isFinite(+qty.value)||qty.validity.badInput)){
          problem(t('请输入大于 0 的份量','Enter a portion greater than 0'))
          return qty.focus()
        }
        draft.note=$('textarea').value.trim()
        if(qty)draft.qty=+qty.value
        const before={...item}
        const priorAwards=!editing && awards.unlocked()
        Object.assign(item,draft)
        if(!save()){
          for(const k of Object.keys(draft))if(!Object.hasOwn(before,k))delete item[k]
          Object.assign(item,before)
          window.keepFormDraft?.()
          return problem(t('暂时无法保存，请重试。','Could not save. Try again.'))
        }
        picker.close()
        render()
        if(priorAwards)awards.celebrate(priorAwards)
      }
      panel.onclick=e=>{
        const button=e.target.closest('button')
        if(!button||loading||!active())return
        const {field,portion}=button.dataset
        if(button===done)return apply()
        if(field){
          draft[field]=button.value===draft[field]?'':button.value
          for(const sibling of button.parentNode.children)sibling.setAttribute('aria-pressed',String(sibling.value===draft[field]))
          return
        }
        if(portion){
          figures.write(qty,portion)
          drawAmount()
          return
        }
        if(button.hasAttribute('data-gallery')){
          if(!rehearsal)return
          const open=$('.memory-samples')
          if(open){open.remove();button.setAttribute('aria-expanded','false');return}
          const options=document.createElement('div')
          options.className='memory-samples'
          for(const d of rehearsal.photoSamples()){
            const choice=document.createElement('button')
            choice.setAttribute('aria-label',name(d))
            choice.innerHTML=pic(d.img)
            choice.onclick=()=>{
              draft.photo=d.img
              drawPhoto()
              $('.task-body').scrollTop=0
            }
            options.append(choice)
          }
          fileBox.append(options)
          button.setAttribute('aria-expanded','true')
          options.scrollIntoView({block:'nearest'})
          return
        }
        if(button.hasAttribute('data-remove')){
          previous=draft.photo
          draft.photo=''
          drawPhoto()
        }else if(button.hasAttribute('data-undo')){
          draft.photo=previous
          previous=''
          drawPhoto()
        }
      }
      drawPhoto()
      drawAmount()
    })
  }
  return {rate}
})()
