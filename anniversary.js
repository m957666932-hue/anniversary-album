const titles = ['从你开始','慢慢靠近','一起走走','把日常分给你','多一点默契','半年的我们','走进你的世界','收藏小小幸福','有你就很好','把四季走过','还想再靠近','第一年，谢谢你'];
const defaultLetter = '这一年，最想感谢的人是你。\n\n因为有你，很多原本平常的日子，都有了值得回头看的理由。照片能留下某个瞬间，而我想记住的，是那个瞬间身边有你。\n\n这是我们的第一圈年轮。未来还有许多风景，想和你慢慢走，也想把那些平凡的小事，一件一件过成我们的故事。\n\n第一年，谢谢你来到我的生活里。下一年，也请多多关照。';
const defaultPromises = ['一起去看一次海','拍下属于我们的四季','继续把平凡的日子，过成我们'];
export function monthDate(start, offset) {
  const [year,month,date] = start.split('-').map(Number);
  const result = new Date(Date.UTC(year,month-1+offset,1));
  const last = new Date(Date.UTC(result.getUTCFullYear(),result.getUTCMonth()+1,0)).getUTCDate();
  result.setUTCDate(Math.min(date,last)); return result.toISOString().slice(0,10);
}
export function anniversaryInfo(start, now=new Date()) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start||''))return null;
  const date=monthDate(start,12),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  const remaining=Math.round((Date.parse(date+'T00:00:00Z')-today)/86400000);
  return {date,remaining,isToday:remaining===0};
}
export function buildChapters(photos,settings) {
  return titles.map((title,index)=>{
    const from=settings.start?monthDate(settings.start,index):null,to=settings.start?monthDate(settings.start,index+1):null;
    const eligible=from?photos.filter(photo=>photo.date>=from&&photo.date<to).sort((a,b)=>a.date.localeCompare(b.date)):[];
    const chosen=photos.find(photo=>photo.id===settings.monthPhotos?.[index]);
    return {index,title,from,to,record:chosen||eligible[0]||null,manual:!!chosen};
  });
}

export function mountAnniversary(api) {
  const $=selector=>document.querySelector(selector);
  const launcher=document.createElement('div');launcher.className='anniversary-launch';
  launcher.innerHTML='<p id="anniversary-date-note"></p><div><button id="anniversary-start">一起回望我们的第一年 <span>→</span></button><button id="anniversary-edit">准备回望 ↗</button></div>';
  $('.intro').append(launcher);
  const invitation=document.createElement('button');invitation.type='button';invitation.id='letter-invitation';invitation.hidden=true;
  invitation.innerHTML='<span aria-hidden="true">♡</span><small>有些话，想在今天告诉你</small><strong>打开给你的信 ↗</strong>';document.body.append(invitation);
  const editor=document.createElement('dialog');editor.id='anniversary-editor';editor.className='anniversary-dialog';editor.setAttribute('aria-labelledby','anniversary-editor-title');
  editor.innerHTML=`<form method="dialog" class="detail-close"><button aria-label="关闭周年准备">×</button></form><p class="eyebrow">TWELVE MONTHS, ONE LITTLE UNIVERSE</p><h2 id="anniversary-editor-title">把我们的第一年，慢慢收好。</h2><p class="anniversary-copy">每个月挑一张照片，镜头会依次停在它们面前，最后汇成一颗心。只使用你导入的真实照片。</p><form id="anniversary-form"><div class="anniversary-date-row"><label>在一起的日期<input name="start" type="date" required></label><span id="chapter-count"></span></div><p class="anniversary-hint">按照片日期自动挑选，也可手动指定。没有照片的月份会留白，播放时跳过。</p><div id="chapter-grid"></div><section class="letter-editor"><p class="eyebrow">A LETTER, JUST FOR YOU</p><h3>一封写给 TA 的信</h3><p class="anniversary-hint">下面是一份可修改的初稿，换成只有你们懂的话吧。</p><label>想对 TA 说的话<textarea name="letter" maxlength="8000" rows="8"></textarea></label><label>落款<input name="signature" maxlength="60" placeholder="一直喜欢你的我"></label><h3>留给下一年的三个约定</h3><div class="promise-fields"><label>01<input name="promise0" maxlength="120"></label><label>02<input name="promise1" maxlength="120"></label><label>03<input name="promise2" maxlength="120"></label></div></section><div class="anniversary-save"><span>仅保存在这台设备 · 不会发送给任何人</span><button type="submit" class="primary">保存周年回忆</button></div></form>`;
  document.body.append(editor);
  const letter=document.createElement('dialog');letter.id='anniversary-letter';letter.className='letter-dialog';letter.setAttribute('aria-labelledby','letter-heading');
  letter.innerHTML='<form method="dialog" class="detail-close"><button aria-label="合上这封信">×</button></form><div class="letter-sheet"><p class="eyebrow">ONE YEAR DOWN, A LIFETIME TO GO</p><div class="letter-number" aria-hidden="true">01<span>OUR FIRST YEAR</span></div><h2 id="letter-heading">第一年，谢谢你。</h2><p id="letter-greeting"></p><div id="letter-body"></div><p id="letter-signature"></p><section class="next-year"><p class="eyebrow">TO OUR NEXT CHAPTER</p><h3>下一圈年轮，还想和你……</h3><ol id="letter-promises"></ol></section><div class="letter-footer"><button id="letter-edit-button">写下我自己的话 ↗</button><button id="letter-close-button">合上信，回到我们 ♡</button></div></div>';
  document.body.append(letter);
  const player=document.createElement('aside');player.id='anniversary-player';player.hidden=true;player.setAttribute('aria-label','周年回望控制');
  player.innerHTML='<p class="eyebrow" id="tour-counter"></p><h3 id="tour-title"></h3><p id="tour-caption"></p><div><button id="tour-pause">暂停</button><button id="tour-next">下一张 →</button><button id="tour-stop">结束回望</button></div>';document.body.append(player);
  let tour=null,timer=null,generation=0,ready=false,editingSlots={};
  const previewUrls=new Map();
  const milestoneRow=document.createElement('div');milestoneRow.className='milestone-tags';milestoneRow.setAttribute('role','group');milestoneRow.setAttribute('aria-label','重要时刻标签');
  const tagsInput=$('#detail-form [name=tags]');
  function syncMilestones(){const tags=tagsInput.value.split(/[，,、\s]+/).filter(Boolean);for(const button of milestoneRow.children)button.setAttribute('aria-pressed',String(tags.includes(button.textContent)));}
  for(const tag of ['第一次见面','第一次旅行','第一次一起过生日','一周年']){
    const button=document.createElement('button');button.type='button';button.textContent=tag;button.setAttribute('aria-pressed','false');
    button.onclick=()=>{const tags=tagsInput.value.split(/[，,、\s]+/).filter(Boolean);tagsInput.value=(tags.includes(tag)?tags.filter(value=>value!==tag):[...tags,tag]).join('、');syncMilestones();};milestoneRow.append(button);
  }
  tagsInput.parentElement.after(milestoneRow);tagsInput.addEventListener('input',syncMilestones);$('#detail-button').addEventListener('click',syncMilestones);
  function clearPreviews(){for(const url of previewUrls.values())URL.revokeObjectURL(url);previewUrls.clear();}
  function renderChapters(start,selection) {
    clearPreviews();const photos=api.getPhotos(),chapters=buildChapters(photos,{...api.getSettings(),start,monthPhotos:selection});$('#chapter-grid').replaceChildren();
    for(const chapter of chapters){
      const cell=document.createElement('label');cell.className='chapter-cell';
      const image=document.createElement('div');image.className='chapter-image';
      if(chapter.record){const img=document.createElement('img'),url=URL.createObjectURL(chapter.record.thumbnail||chapter.record.blob);previewUrls.set(chapter.index,url);img.src=url;img.alt=chapter.record.title;image.append(img);}
      else{const empty=document.createElement('span');empty.textContent='留给这个月的我们';image.append(empty);}
      const number=document.createElement('b');number.textContent=String(chapter.index+1).padStart(2,'0');image.append(number);
      const title=document.createElement('strong');title.textContent=chapter.title;
      const date=document.createElement('small');date.textContent=chapter.from?`${chapter.from} 起`:'先设置相恋日期';
      const select=document.createElement('select');select.name=`month${chapter.index}`;select.setAttribute('aria-label',`第 ${chapter.index+1} 个月的照片`);
      const automatic=document.createElement('option');automatic.value='';automatic.textContent=chapter.record&&!chapter.manual?'自动挑选的照片':'按日期自动挑选';select.append(automatic);
      for(const photo of [...photos].sort((a,b)=>a.date.localeCompare(b.date))){const option=document.createElement('option');option.value=photo.id;option.textContent=`${photo.date} · ${photo.title}`;select.append(option);}
      select.value=selection[chapter.index]||'';select.onchange=()=>{editingSlots[chapter.index]=select.value;renderChapters($('#anniversary-form').elements.namedItem('start').value,editingSlots);};
      cell.append(image,title,date,select);$('#chapter-grid').append(cell);
    }
    $('#chapter-count').textContent=`已准备 ${chapters.filter(chapter=>chapter.record).length} / 12 个月`;
  }
  function refresh(){
    const settings=api.getSettings(),info=anniversaryInfo(settings.start);
    $('.intro .eyebrow').textContent='OUR FIRST ANNIVERSARY · 第一圈年轮';
    if(!settings.first&&!settings.second)$('#couple-title').textContent='我们的第一圈年轮';
    $('#anniversary-date-note').textContent=!info?'第一年，谢谢你来到我的生活里。':info.isToday?'一周年快乐。第一年，谢谢你。':info.remaining>0?`距离我们的一周年，还有 ${info.remaining} 天。`:'我们的第一年，值得被好好记住。';
  }
  function stopTour(message=false){clearTimeout(timer);timer=null;generation++;tour=null;player.hidden=true;document.body.classList.remove('anniversary-playing');if(message)api.notify('回望已停在这里，可以继续自由浏览。');}
  function openEditor(){
    stopTour();const settings=api.getSettings(),form=$('#anniversary-form');
    form.elements.namedItem('start').value=settings.start||'';form.elements.namedItem('letter').value=settings.letter??defaultLetter;
    form.elements.namedItem('signature').value=settings.signature||settings.first||'一直喜欢你的我';
    for(let index=0;index<3;index++)form.elements.namedItem(`promise${index}`).value=settings.promises?.[index]??defaultPromises[index];
    editingSlots={...settings.monthPhotos};renderChapters(settings.start,editingSlots);editor.showModal();
  }
  async function finishTour(){stopTour();const token=generation;await api.gather();if(token===generation)api.notify('这一年的回忆，汇成了我们。还有一封信，想给你。');}
  async function showStep(index){
    if(!tour)return;clearTimeout(timer);if(index>=tour.steps.length)return finishTour();
    tour.index=index;const chapter=tour.steps[index],token=++generation;
    $('#tour-counter').textContent=`OUR FIRST YEAR · ${String(chapter.index+1).padStart(2,'0')} / 12`;$('#tour-title').textContent=chapter.title;$('#tour-caption').textContent=`${chapter.record.date} · 第 ${index+1} / ${tour.steps.length} 个回忆`;
    await api.focus(chapter.record);if(token!==generation||!tour)return;if(!tour.paused)timer=setTimeout(()=>showStep(tour.index+1),4500);
  }
  async function startTour(){
    if(!api.getSettings().start){api.notify('先写下在一起的日期，再开始我们的第一年。');openEditor();return;}
    const steps=buildChapters(api.getPhotos(),api.getSettings()).filter(chapter=>chapter.record);
    if(!steps.length){api.notify('先导入照片，在周年准备中为每个月选择一个片刻。');openEditor();return;}
    stopTour();tour={steps,index:0,paused:false};const token=generation;player.hidden=false;document.body.classList.add('anniversary-playing');$('#tour-pause').textContent='暂停';
    $('#tour-counter').textContent='OUR FIRST YEAR';$('#tour-title').textContent='从我们相遇的那天起。';$('#tour-caption').textContent=steps.length===12?'十二个月，十二个想记住的瞬间。':`已准备 ${steps.length} 个月，空白月份会暂时跳过。`;
    $('#tour-pause').focus({preventScroll:true});
    try{await api.prepare();if(token===generation&&tour)showStep(0);}
    catch(error){stopTour();api.notify(`回望暂时无法开始：${error.message}`);}
  }
  function openLetter(){
    stopTour();const settings=api.getSettings(),info=anniversaryInfo(settings.start);
    $('#letter-greeting').textContent=`亲爱的${settings.second||'你'}：`;$('#letter-body').textContent=settings.letter??defaultLetter;$('#letter-signature').textContent=`—— ${settings.signature||settings.first||'一直喜欢你的我'}`;
    $('#letter-promises').replaceChildren();for(const promise of settings.promises||defaultPromises){if(!promise.trim())continue;const item=document.createElement('li');item.textContent=promise;$('#letter-promises').append(item);}
    letter.showModal();document.dispatchEvent(new CustomEvent('our-rings:letter',{detail:{isAnniversary:!!info?.isToday}}));
  }
  $('#anniversary-edit').onclick=openEditor;$('#anniversary-start').onclick=startTour;invitation.onclick=openLetter;
  invitation.addEventListener('wheel',event=>{event.preventDefault();const factor=event.deltaMode===1?16:event.deltaMode===2?innerHeight:1;api.scroll(event.deltaY*factor);},{passive:false});
  const letterLink=document.createElement('button');letterLink.type='button';letterLink.textContent='给 TA 的信';letterLink.id='letter-link';letterLink.onclick=openLetter;$('.utility').append(letterLink);
  $('#letter-edit-button').onclick=()=>{letter.close();openEditor();};$('#letter-close-button').onclick=()=>letter.close();
  $('#anniversary-form').elements.namedItem('start').onchange=event=>renderChapters(event.target.value,editingSlots);
  $('#anniversary-form').onsubmit=async event=>{
    event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type=submit]');button.disabled=true;
    const patch={start:form.elements.namedItem('start').value,monthPhotos:{...editingSlots},letter:form.elements.namedItem('letter').value.trim(),signature:form.elements.namedItem('signature').value.trim(),promises:[0,1,2].map(index=>form.elements.namedItem(`promise${index}`).value.trim())};
    try{await api.saveSettings(patch);editor.close();api.notify('我们的第一年，已经收好。现在可以一起回望了。');}catch(error){alert(`保存失败，修改仍在页面中：${error.message}`);}finally{button.disabled=false;}
  };
  editor.addEventListener('close',clearPreviews);
  $('#tour-stop').onclick=()=>stopTour(true);$('#tour-next').onclick=()=>{if(tour)showStep(tour.index+1);};
  $('#tour-pause').onclick=()=>{if(!tour)return;tour.paused=!tour.paused;$('#tour-pause').textContent=tour.paused?'继续':'暂停';clearTimeout(timer);if(!tour.paused)showStep(tour.index);};
  for(const event of ['pointerdown','wheel'])$('#space').addEventListener(event,()=>{if(tour)stopTour(true);},{capture:true,passive:true});
  for(const target of ['#home','#timeline','#ring-mode','#heart-mode','#back','#previous','#next','#detail-button','#settings-button','#import-input','#demo-toggle','#clear-local-photos','#search'])$(target).addEventListener('click',()=>{if(tour)stopTour();});
  document.addEventListener('keydown',event=>{if(tour&&event.key==='Escape')stopTour();});
  document.addEventListener('our-rings:data',refresh);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&tour&&!tour.paused){tour.paused=true;clearTimeout(timer);$('#tour-pause').textContent='继续';}});
  refresh();
  return {start:startTour,stop:stopTour,onFrame(state){const next=state.mode==='heart'&&state.amount>.995&&!state.focused&&!tour&&state.heartbeatReady;if(next!==ready){ready=next;invitation.hidden=!next;}}};
}
