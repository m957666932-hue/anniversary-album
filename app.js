import { images as originalDemo } from './gallery.js';
import { heartLayout } from './heart-layout.js';
import { mountAnniversary, buildChapters } from './anniversary.js';
import { mountHeartbeat } from './heartbeat.js';
import { mountOpening } from './opening.js';
import { createRingReveal } from './ring-reveal.js';
import { capturedDate } from './photo-dates.js';
import { installFolderAlbum, folderPhotoWarning } from './folder-album.js';
import { mountTabletTransfer } from './tablet-transfer.js';

const $ = selector => document.querySelector(selector);
const space = $('#space'), world = $('#world'), input = $('#search');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const demo = originalDemo.filter((_, index) => index % 2 === 0);
const demoStories = ['有些日子没有大事发生，却因为一起度过而闪闪发光。', '想把这一刻收藏起来，等很久以后再一起看。', '走过的路，看过的风景，还有身边的你。', '后来才发现，最喜欢的风景是和你在一起。'];
demo.forEach((record, index) => record.story = demoStories[index % demoStories.length]);
const urls = new Map();
let photos = [], cards = [], rings = [], years = [], planes = new Map();
let activeYear = null, selected = null, mode = 'ring', amount = 0, targetAmount = 0;
let overviewOrigin = null;
let archiveReady = false;
let settings = { first: '', second: '', start: '', showDemo: true };
let busy = false, seed = 8142, flight = null, lastFrame = '', lastTime = performance.now();
let width = innerWidth, height = innerHeight, focal = height * 1.27;
const home = { x: 0, y: 0, z: 2400, yaw: 0, pitch: 0 };
const camera = { ...home }, desired = { ...home };
const pointers = new Map();
let pointerStart = null, pinch = null, dragMoved = false, results = [], resultIndex = 0, noticeTimer;

const clamp = value => Math.min(1, Math.max(0, value));
const lerp = (a, b, t) => a + (b - a) * t;
const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const norm = value => String(value || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const allPhotos = () => [...(settings.showDemo ? demo : []), ...photos];
function id() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
}
function notify(message, persistent = false) {
  clearTimeout(noticeTimer); $('#status').textContent = message;
  if (!persistent) noticeTimer = setTimeout(() => $('#status').textContent = '', 6500);
}

// Separate database and origin from Image Atlas: the original archive is untouched.
let databasePromise;
function database() {
  if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open('our-rings-couple-archive', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('photos', { keyPath: 'id' });
      request.result.createObjectStore('settings');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { databasePromise = null; reject(request.error); };
    request.onblocked = () => notify('请关闭此网站的其他旧标签页，再重新打开。', true);
  });
  return databasePromise;
}
async function read(store, key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = key === undefined ? db.transaction(store).objectStore(store).getAll() : db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}
async function write(store, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    action(transaction.objectStore(store));
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('本地存储操作未完成'));
  });
}
function imageSource(record, full = false) {
  if (!record.isLocal) return record.full || record.src;
  const key = `${record.id}:${full ? 'full' : 'thumb'}`;
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(full ? record.blob : record.thumbnail || record.blob));
  return urls.get(key);
}
function revokeUnused() {
  const ids = new Set(photos.map(record => record.id));
  for (const [key, url] of urls) if (!ids.has(key.split(':')[0])) { URL.revokeObjectURL(url); urls.delete(key); }
}
function releaseFullImage(card) {
  if (!card?.record.isLocal) return;
  card.image.src = imageSource(card.record);
  const key = `${card.record.id}:full`, url = urls.get(key);
  if(url) { URL.revokeObjectURL(url); urls.delete(key); }
}
function setBusy(value) {
  busy = value;
  for (const element of document.querySelectorAll('#import-input,#delete-photo,#clear-local-photos,#detail-edit button,#demo-toggle')) element.disabled = value;
}

// Original Image Atlas geometry: 24 photos per ring, 1250px between year planes.
function rebuild() {
  world.replaceChildren(); cards = []; rings = []; seed = 8142;
  const records = allPhotos();
  years = [...new Set(records.map(record => record.year))].sort((a, b) => a - b);
  planes = new Map(years.map((year, index) => [year, -(years.length - 1 - index) * 1250]));
  if (activeYear !== null && !years.includes(activeYear)) activeYear = null;
  for (const year of years) {
    const group = records.filter(record => record.year === year).sort((a, b) => a.date.localeCompare(b.date) || ((a.albumOrder??Infinity)-(b.albumOrder??Infinity)) || a.id.localeCompare(b.id));
    group.forEach((record, index) => makeCard(record, index, group.length));
    const element = document.createElement('div'); element.className = 'year-ring';
    element.style.cssText = `width:1200px;height:680px;transform:translate3d(-600px,-340px,${planes.get(year) - 200}px)`;
    const label = document.createElement('span'); label.className = 'ring-label'; label.textContent = year;
    element.append(label); world.append(element); rings.push({ element, year });
  }
  renderTimeline(); updateYear(); assignHearts(); revokeUnused(); lastFrame = '';
  $('#archive-count').textContent = `${photos.length} 张我们的照片${settings.showDemo ? ` · ${demo.length} 张示例占位图` : ''}`;
  $('#demo-toggle').textContent = settings.showDemo ? '隐藏示例' : '显示示例';
  document.dispatchEvent(new Event('our-rings:data'));
}
function makeCard(record, index, total) {
  const ring = Math.floor(index / 24), count = Math.min(24, total - ring * 24);
  const phase=ring*.29+years.indexOf(record.year)*.71;
  // Keep Atlas's same angular slots, merely start assigning photos at the bottom.
  const bottomSlot=settings.fillFromBottom?Math.round((Math.PI/2-phase)*count/(Math.PI*2)):0;
  const slot=((index%24+bottomSlot)%count+count)%count;
  const angle = slot / count * Math.PI * 2 + phase;
  const radius = 430 + ring * 205, jitter = (random() - .5) * 75;
  const original = { x: Math.cos(angle) * (radius + jitter) * 1.4, y: Math.sin(angle) * (radius + jitter) * .79, z: planes.get(record.year) + (random() - .5) * 540 };
  const card = { record, original, ringIndex:ring, x: original.x, y: original.y, z: original.z, w: 80 + random() * 42, ry: (random() - .5) * 16, rz: (random() - .5) * 6, scale: 1 };
  card.h = card.w / record.aspect;
  const element = document.createElement('button'); element.type = 'button'; element.className = 'image-card'; element.dataset.imageId = record.id;
  element.style.width = `${card.w}px`; element.style.height = `${card.h}px`;
  element.setAttribute('aria-label', `${record.date} · ${record.title}`);
  const image = document.createElement('img'); image.src = imageSource(record); image.alt = record.title; image.draggable = false; image.decoding = 'async'; image.loading = record.isLocal ? 'eager' : 'lazy';
  const caption = document.createElement('span'); caption.className = 'caption'; caption.textContent = record.title;
  element.append(image, caption); element.addEventListener('click', event => { if (event.detail === 0) focusCard(card); });
  card.element = element; card.image = image; world.append(element); cards.push(card); placeCard(card);
}
function visibleCards() { return cards.filter(card => activeYear === null || card.record.year === activeYear); }
function assignHearts() {
  const visible = visibleCards();
  const available = heartLayout(visible.length);
  const extentX = Math.max(1, ...visible.map(card => Math.abs(card.original.x)));
  const extentY = Math.max(1, ...visible.map(card => Math.abs(card.original.y)));
  // Match near neighbors in their original viewing direction to reduce crossing paths.
  const ordered = [...visible].sort((a,b) => Math.hypot(b.original.x / extentX, b.original.y / extentY) - Math.hypot(a.original.x / extentX, a.original.y / extentY));
  for (const card of ordered) {
    let best = 0, distance = Infinity;
    available.forEach((point,index) => {
      const cost = (card.original.x / extentX - point.x / 620) ** 2 + (card.original.y / extentY - point.y / 630) ** 2;
      if (cost < distance) { distance = cost; best = index; }
    });
    card.heart = available.splice(best,1)[0];
    const side = Math.min(88, 56 * Math.sqrt(230 / Math.max(80,visible.length)));
    card.heartScale = Math.min(.95, side / Math.sqrt(card.w * card.h));
  }
  cards.forEach(placeCard);
}
function placeCard(card) {
  const heart = card.heart || card.original;
  card.x = lerp(card.original.x, heart.x, amount); card.y = lerp(card.original.y, heart.y, amount); card.z = lerp(card.original.z, heart.z, amount);
  card.scale = lerp(1, card.heartScale || .57, amount);
  const rotation = selected === card ? 0 : 1;
  card.element.style.transform = `translate3d(${card.x - card.w / 2}px,${card.y - card.h / 2}px,${card.z}px) rotateY(${card.ry * rotation * (1 - amount * .6)}deg) rotateZ(${card.rz * rotation}deg) scale(${card.scale})`;
  card.element.classList.toggle('is-selected', selected === card);
}
function renderTimeline() {
  $('#timeline').replaceChildren();
  for (const year of [null, ...years]) {
    const button = document.createElement('button'); button.type = 'button'; button.dataset.year = year ?? 'all'; button.textContent = year ?? '全部';
    const count = document.createElement('small'); count.textContent = cards.filter(card => year === null || card.record.year === year).length;
    button.append(count); button.addEventListener('click', () => chooseYear(year)); $('#timeline').append(button);
  }
}
function updateYear() {
  for (const button of $('#timeline').children) { const active = button.dataset.year === String(activeYear ?? 'all'); button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); }
  $('#period').textContent = activeYear ?? 'ALL OUR DAYS';
  $('#period-caption').textContent = cards.length ? (activeYear ? `${visibleCards().length} 个共同的片刻` : '日子，一圈一圈。') : '添加第一张我们的照片吧。';
  for (const card of cards) card.element.hidden = activeYear !== null && card.record.year !== activeYear;
  for (const ring of rings) ring.element.hidden = activeYear !== null && ring.year !== activeYear;
  assignHearts(); lastFrame = '';
}
function chooseYear(year) { releaseFocus(); activeYear = year; clearSearch(); updateYear(); const visible = visibleCards(); return visible.length === 1 ? focusCard(visible[0]) : flyTo(browseHome()); }
function heartHome() {
    const availableHeight = Math.max(230, height - (width < 701 ? 400 : 290));
    const availableWidth = Math.max(240, width * .75);
    const z = focal * Math.max(1190 / availableHeight, 1360 / availableWidth) * 1.22;
    return { ...home, y: width < 701 ? 100 : -15, z };
}
function ringHome() {
  if(activeYear === null) return { ...home };
  const visible = visibleCards();
  const extentX = Math.max(0, ...visible.map(card => Math.abs(card.original.x) + card.w / 2));
  const extentY = Math.max(0, ...visible.map(card => Math.abs(card.original.y) + card.h / 2));
  const distance = Math.max(1900, 280 + focal * Math.max(extentX / Math.max(130, width * .41), extentY / Math.max(120, (height - 340) * .43)));
  return { ...home, z: planes.get(activeYear) + distance };
}
function browseHome() { return mode === 'heart' ? overviewCamera(targetAmount) : ringHome(); }
function overviewCamera(progress) {
  const start = overviewOrigin || { ...ringHome(), z: ringHome().z + 600 }, end = heartHome();
  const smooth = progress * progress * (3 - 2 * progress);
  return Object.fromEntries(['x','y','z','yaw','pitch'].map(key => [key,lerp(start[key],end[key],smooth)]));
}
function syncMode(next) {
  mode = next;
  document.body.classList.toggle('heart-view', next === 'heart');
  $('#heart-controls').hidden = next !== 'heart';
  for (const name of ['ring', 'heart']) { $(`#${name}-mode`).classList.toggle('active', next === name); $(`#${name}-mode`).setAttribute('aria-pressed', String(next === name)); }
  $('#instructions').textContent = next === 'heart' ? '继续向下滚动，相聚成心 · 向上滚动，散回年轮 · 点击看故事' : '向下滚动拉远，尽头汇成爱心 · 拖动探索 · 点击看故事';
}
function setMode(next) {
  releaseFocus(); overviewOrigin = next === 'heart' ? { ...ringHome(), z: ringHome().z + 600 } : null;
  syncMode(next); targetAmount = next === 'heart' ? 1 : 0; updateProgress(); return flyTo(browseHome());
}
function setProgress(value) {
  if(selected || flight) releaseFocus();
  targetAmount = clamp(value); updateProgress(); Object.assign(desired, overviewCamera(targetAmount));
}
function scrollTravel(delta) {
  if (!delta) return;
  if (mode === 'heart') {
    setProgress(targetAmount + delta / 1400);
    if (targetAmount === 0 && delta < 0) { const origin = overviewCamera(0); syncMode('ring'); overviewOrigin = null; Object.assign(desired, origin); }
    return;
  }
  if (selected || flight) releaseFocus();
  const nextZ = desired.z + delta * 1.8, threshold = ringHome().z + 600;
  if (delta > 0 && nextZ >= threshold && visibleCards().length) {
    // Begin at the camera's rendered position, not a scroll target it has not reached.
    overviewOrigin = { ...camera }; syncMode('heart');
    targetAmount = clamp((nextZ - threshold) / (1.8 * 1400)); updateProgress();
    Object.assign(desired, overviewCamera(targetAmount));
  } else desired.z = Math.max(Math.min(...planes.values(),0) - 300, Math.min(threshold, nextZ));
}
function updateProgress() { $('#gather').value = Math.round(targetAmount * 100); $('#gather-value').textContent = `${Math.round(targetAmount * 100)}%`; }
function resize() {
  width = innerWidth; height = innerHeight; focal = Math.max(470, height * 1.27); space.style.perspective = `${focal}px`;
  if (selected) { const to = destination(selected); if (flight) flight.to = to; else { Object.assign(camera, to); Object.assign(desired, to); } }
  else if (mode === 'heart') flyTo(browseHome()); lastFrame = '';
}
function destination(card) {
  const targetWidth = Math.min(720, width * .78, height * (width < 701 ? .35 : .48) * card.record.aspect);
  const scaledWidth = card.w * card.scale;
  return { x: card.x, y: card.y + (width < 701 ? 5 : 30) * scaledWidth / targetWidth, z: card.z + focal * scaledWidth / targetWidth, yaw: 0, pitch: 0 };
}
function flyTo(to, card = null, durationHint = null) {
  if (flight) flight.resolve({ cancelled: true });
  if (selected && selected !== card) releaseFullImage(selected);
  selected = card; cards.forEach(placeCard); $('#selection').hidden = true;
  document.body.classList.add('flying'); document.body.classList.toggle('focused', !!card);
  const from = { ...camera }, distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  return new Promise(resolve => flight = { from, to, start: performance.now(), duration: reducedMotion ? 0 : (durationHint ?? Math.min(1800, 950 + distance * .07)), resolve });
}
function focusCard(card) {
  if (!card) return; targetAmount = amount; updateProgress(); closeSuggestions(); input.blur();
  card.image.loading = 'eager'; card.image.src = imageSource(card.record,true); return flyTo(destination(card), card);
}
function releaseFocus() {
  if (flight) { flight.resolve({ cancelled: true }); flight = null; Object.assign(desired, camera); }
  releaseFullImage(selected);
  selected = null; $('#selection').hidden = true; document.body.classList.remove('focused', 'flying'); cards.forEach(placeCard); lastFrame = '';
}
function goBack() { clearSearch(); return flyTo(browseHome()); }
function settle() {
  document.body.classList.remove('flying');
  if (selected) {
    const record = selected.record; $('#selection').hidden = false;
    $('#selection-meta').textContent = `${record.date.replaceAll('-', ' . ')} · ${record.isLocal ? '我们的回忆' : '示例日期'}`;
    $('#selection-title').textContent = record.title; $('#selection-story').textContent = record.story || '这一刻，有什么想留给未来的我们？';
  }
}
function animate(now) {
  const delta = Math.min(40, now - lastTime); lastTime = now;
  const ease = reducedMotion ? 1 : 1 - Math.exp(-delta * .008);
  const before = amount; amount += (targetAmount - amount) * ease;
  if (Math.abs(amount - targetAmount) < .0001) amount = targetAmount;
  if (before !== amount) cards.forEach(placeCard);
  if (flight) {
    const time = flight.duration ? Math.min(1, (now - flight.start) / flight.duration) : 1;
    const smooth = time ** 3 * (time * (time * 6 - 15) + 10);
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch']) camera[key] = lerp(flight.from[key], flight.to[key], smooth);
    if (time >= 1) { const { to, resolve } = flight; flight = null; Object.assign(desired, to); settle(); resolve({ cancelled: false }); }
  } else {
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch']) camera[key] = lerp(camera[key], desired[key], ease);
    // Keep near-plane depth on the same progress as the moving photographs.
    // Independently easing a camera target can overtake the cards during fast input.
    if(mode === 'heart' && !selected) camera.z = overviewCamera(amount).z;
  }
  const beat=heartbeat.frame(now,{mode,amount,focused:!!selected,flying:!!flight,hasPhotos:cards.length>0,cards,width,height,focal,depth:camera.z});
  const worldTransform=`translate3d(${beat.x.toFixed(3)}px,${beat.y.toFixed(3)}px,${focal}px) rotateX(${camera.pitch}deg) rotateY(${camera.yaw}deg) translate3d(${-camera.x}px,${-camera.y}px,${-camera.z}px) scale3d(${beat.scale.toFixed(5)},${beat.scale.toFixed(5)},${beat.scale.toFixed(5)})`;
  if(world.style.transform!==worldTransform)world.style.transform=worldTransform;
  const frame = Object.values(camera).map(value => value.toFixed(2)).join(',') + amount.toFixed(4) + selected?.record.id;
  if (frame !== lastFrame) {
    lastFrame = frame;
    for (const card of cards) {
      if (card.element.hidden) continue;
      let opacity = selected === card ? 1 : clamp((camera.z - card.z - 90) / 260);
      if (selected && selected !== card) opacity *= .14;
      card.element.style.opacity = opacity; card.element.style.pointerEvents = opacity < .2 ? 'none' : 'auto'; card.element.tabIndex = opacity < .2 ? -1 : 0;
    }
    for (const ring of rings) ring.element.style.opacity = (selected ? .12 : 1) * (1 - amount);
  }
  requestAnimationFrame(animate);
  anniversary.onFrame({mode,amount,focused:!!selected,heartbeatReady:beat.ready});
}

function findPhotos(query) {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  return allPhotos().filter(record => { const text = norm(`${record.title} ${record.sourceFile} ${record.date} ${record.year} ${record.tags} ${record.story}`); return words.every(word => text.includes(word)); }).sort((a, b) => b.date.localeCompare(a.date));
}
function closeSuggestions() { $('#suggestions').hidden = true; input.setAttribute('aria-expanded', 'false'); }
function clearSearch() { input.value = ''; $('#clear').hidden = true; closeSuggestions(); }
function selectResult(record) { if (activeYear !== null && record.year !== activeYear) { activeYear = record.year; updateYear(); } focusCard(cards.find(card => card.record.id === record.id)); }
function renderResults() {
  const container = $('#suggestions'); container.replaceChildren(); results = findPhotos(input.value).slice(0, 7); resultIndex = 0; $('#clear').hidden = !input.value;
  if (!norm(input.value)) return closeSuggestions(); container.hidden = false; input.setAttribute('aria-expanded', 'true');
  if (!results.length) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = '还没有找到，试试文件名、年份或故事里的一句话。'; container.append(empty); }
  results.forEach((record, index) => {
    const button = document.createElement('button'); button.type = 'button'; button.className = `result${index === 0 ? ' active' : ''}`;
    const image = document.createElement('img'); image.src = imageSource(record); image.alt = '';
    const label = document.createElement('span'); label.textContent = record.title;
    const hint = document.createElement('small'); hint.textContent = record.date; label.append(hint); button.append(image, label);
    button.onclick = () => selectResult(record); container.append(button);
  });
}
function adjacent(step) { if (!selected) return; const visible = visibleCards(); focusCard(visible[(visible.indexOf(selected) + step + visible.length) % visible.length]); }

async function imageInfo(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    const factor = Math.min(1,360 / Math.max(image.naturalWidth,image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(image.naturalWidth * factor)); canvas.height = Math.max(1,Math.round(image.naturalHeight * factor));
    const context = canvas.getContext('2d'); context.fillStyle='#faf9f5'; context.fillRect(0,0,canvas.width,canvas.height); context.drawImage(image,0,0,canvas.width,canvas.height);
    const thumbnail = await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('无法生成照片预览')),'image/jpeg',.84));
    return { aspect:image.naturalWidth / image.naturalHeight,thumbnail };
  }
  finally { URL.revokeObjectURL(url); }
}
async function importPhotos(files) {
  if (busy) return; setBusy(true); closeSuggestions(); notify(`正在收藏 ${files.length} 个片刻…`, true);
  const keys = new Set(photos.map(record => record.sourceKey)); let count = 0, skipped = 0, lastRecord = null;
  try {
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) { skipped++; continue; }
      const sourceKey = `${file.name}:${file.size}:${file.lastModified}`;
      if (keys.has(sourceKey)) { skipped++; continue; }
      let aspect,thumbnail; try { ({aspect,thumbnail} = await imageInfo(file)); } catch { skipped++; continue; }
      const taken = await capturedDate(await file.arrayBuffer());
      const modified = new Date(file.lastModified || Date.now());
      const date = taken || `${modified.getFullYear()}-${String(modified.getMonth() + 1).padStart(2, '0')}-${String(modified.getDate()).padStart(2, '0')}`;
      const record = { id: `local-${id()}`, isLocal: true, blob: file, thumbnail, sourceKey, sourceFile: file.name, title: file.name.replace(/\.[^.]+$/, ''), tags: '', story: '', date, year: Number(date.slice(0, 4)), dateSource: taken ? 'captured' : 'file', aspect };
      await write('photos', store => store.put(record)); photos.push(record); keys.add(sourceKey); lastRecord = record; count++;
    }
    if (count) { releaseFocus(); activeYear = lastRecord.year; rebuild(); chooseYear(lastRecord.year); }
    notify(count ? `已收藏 ${count} 张照片${skipped ? `，跳过 ${skipped} 张重复或不支持的文件` : ''}。只保存在此设备。` : '没有新照片：文件已导入，或不支持此图片格式。');
  } catch (error) { if (count) { releaseFocus(); rebuild(); flyTo(browseHome()); } notify(`保存失败：${error.message}。已保存 ${count} 张，请保留原始文件。`, true); }
  finally { setBusy(false); $('#import-input').value = ''; }
}
function openDetails() {
  if (!selected) return; const record = selected.record, form = $('#detail-form');
  $('#detail-image').src = imageSource(record,true); $('#detail-image').alt = record.title;
  $('#detail-filename').textContent = record.sourceFile || record.title;
  $('#detail-info').textContent = `${record.date} · ${record.year} 年 · ${record.dateSource === 'file' ? '文件修改日期，可修正' : record.dateSource === 'filename' ? '文件名中的日期，可修正' : record.dateSource === 'demo' ? '示例日期' : '拍摄日期'}`;
  const warning=folderPhotoWarning(record);if(warning)$('#detail-info').textContent+=` · ${warning}`;
  for (const key of ['title', 'date', 'story', 'tags']) form.elements.namedItem(key).value = record[key] || '';
  $('#detail-edit').hidden = !record.isLocal; $('#demo-note').hidden = record.isLocal; $('#detail').showModal();
}
async function saveDetails(event) {
  event.preventDefault(); if (busy || !selected?.record.isLocal) return;
  const form = event.currentTarget, old = selected.record;
  const record = { ...old, title: form.elements.namedItem('title').value.trim() || old.sourceFile, date: form.elements.namedItem('date').value, story: form.elements.namedItem('story').value.trim(), tags: form.elements.namedItem('tags').value.trim() };
  record.year = Number(record.date.slice(0, 4)); if (record.date !== old.date) record.dateSource = 'corrected';
  setBusy(true);
  try { await write('photos', store => store.put(record)); photos = photos.map(photo => photo.id === record.id ? record : photo); $('#detail').close(); releaseFocus(); activeYear = record.year; rebuild(); focusCard(cards.find(card => card.record.id === record.id)); notify('这段回忆，记住了。'); }
  catch (error) { alert(`保存失败，原照片仍保留：${error.message}`); }
  finally { setBusy(false); }
}
async function removePhotos(clearAll) {
  if (busy) return; const record = selected?.record;
  if (clearAll ? !photos.length : !record?.isLocal) { notify('还没有需要删除的导入照片。'); return; }
  if (!confirm(clearAll ? `清空全部 ${photos.length} 张导入照片和故事？\n电脑或 iPad 的原始照片与示例图片都会保留。` : `删除“${record.sourceFile}”和它的故事？\n设备上的原始照片会保留，可以重新导入。`)) return;
  setBusy(true);
  try {
    await write('photos', store => clearAll ? store.clear() : store.delete(record.id));
    photos = clearAll ? [] : photos.filter(photo => photo.id !== record.id);
    $('#detail').close(); $('#detail-image').removeAttribute('src'); releaseFocus(); clearSearch(); rebuild(); flyTo(browseHome()); notify(clearAll ? '已清空导入照片。原始文件仍在你的设备上。' : '已移除这张照片，原始文件仍保留。');
  } catch (error) { alert(`删除失败，照片仍保留：${error.message}`); }
  finally { setBusy(false); }
}
function updateCouple() {
  $('#couple-title').textContent = settings.first || settings.second ? `${settings.first || '你'} ＆ ${settings.second || 'TA'}` : '把日子，过成我们。';
  $('#settings-button').textContent = settings.first || settings.start ? '我们的名字与纪念日 ↗' : '写下我们的名字 ↗';
  if (settings.start) {
    const [year, month, day] = settings.start.split('-').map(Number), now = new Date();
    const days = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(year, month - 1, day)) / 86400000);
    $('#together-days').textContent = days >= 0 ? `我们一起走过的第 ${days + 1} 天。还有好多好多天。` : `距离我们的纪念日，还有 ${-days} 天。`;
  } else $('#together-days').textContent = '一些普通的日子，因为你而值得收藏。';
  document.dispatchEvent(new Event('our-rings:data'));
}

$('#ring-mode').onclick = () => setMode('ring'); $('#heart-mode').onclick = () => setMode('heart');
$('#gather').oninput = event => setProgress(Number(event.target.value) / 100);
$('#home').onclick = () => { activeYear = null; updateYear(); clearSearch(); setMode('ring'); };
$('#back').onclick = goBack; $('#previous').onclick = () => adjacent(-1); $('#next').onclick = () => adjacent(1);
$('#detail-button').onclick = openDetails; $('#detail-form').onsubmit = saveDetails;
$('#delete-photo').onclick = () => removePhotos(false); $('#clear-local-photos').onclick = () => removePhotos(true);
$('#import-input').onchange = event => importPhotos([...event.target.files]);
$('#demo-toggle').onclick = async () => {
  if (busy) return; const next = { ...settings, showDemo: !settings.showDemo };
  try { await write('settings', store => store.put(next, 'couple')); settings = next; releaseFocus(); rebuild(); flyTo(browseHome()); }
  catch (error) { notify(`无法保存设置：${error.message}`); }
};
$('#settings-button').onclick = () => { const form = $('#settings-form'); for (const key of ['first', 'second', 'start']) form.elements.namedItem(key).value = settings[key]; $('#settings').showModal(); };
$('#settings-form').onsubmit = async event => {
  event.preventDefault(); const form = event.currentTarget, next = { ...settings };
  for (const key of ['first', 'second', 'start']) next[key] = form.elements.namedItem(key).value.trim();
  try { await write('settings', store => store.put(next, 'couple')); settings = next; updateCouple(); $('#settings').close(); notify('我们的开始，记住了。'); }
  catch (error) { alert(`保存失败：${error.message}`); }
};
input.oninput = renderResults; input.onfocus = () => { if (input.value) renderResults(); };
input.onkeydown = event => { if (event.isComposing || !['ArrowDown', 'ArrowUp'].includes(event.key) || !results.length) return; event.preventDefault(); resultIndex = (resultIndex + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; [...$('#suggestions').children].forEach((element, index) => element.classList.toggle('active', index === resultIndex)); };
$('#search-form').onsubmit = event => { event.preventDefault(); if (!norm(input.value)) return; const found = findPhotos(input.value); if (found.length) selectResult(results[resultIndex] || found[0]); else renderResults(); };
$('#clear').onclick = () => { clearSearch(); goBack(); };
document.addEventListener('pointerdown', event => { if (!event.target.closest('.search-shell')) closeSuggestions(); });
document.addEventListener('keydown', event => {
  if (event.isComposing || document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape') { input.blur(); goBack(); return; }
  if (event.target.matches('input,textarea,select')) return;
  if (event.key === '/') { event.preventDefault(); input.focus(); return; }
  if (selected && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); adjacent(event.key === 'ArrowLeft' ? -1 : 1); return; }
  const move = { ArrowLeft: [-180, 0], ArrowRight: [180, 0], ArrowUp: [0, -150], ArrowDown: [0, 150] }[event.key];
  if (move && !flight) { event.preventDefault(); releaseFocus(); desired.x += move[0]; desired.y += move[1]; }
});
space.addEventListener('pointerdown', event => {
  if (event.button !== 0) return; pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) }; dragMoved = true; }
  if (pointers.size === 1) dragMoved = false;
  pointerStart = { x: event.clientX, y: event.clientY, cx: desired.x, cy: desired.y };
  space.setPointerCapture(event.pointerId); space.classList.add('dragging');
});
space.addEventListener('pointermove', event => {
  if (!pointers.has(event.pointerId)) return; pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size === 2 && pinch) {
    const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
    scrollTravel((pinch.distance - distance) * 3.4); pinch.distance = distance;
    return;
  }
  const dx = event.clientX - pointerStart.x, dy = event.clientY - pointerStart.y;
  if (Math.hypot(dx, dy) > 5) { if (!dragMoved) releaseFocus(); dragMoved = true; }
  if (dragMoved) { const factor = Math.max(.5, (camera.z - (activeYear ? planes.get(activeYear) : 0)) / focal); desired.x = pointerStart.cx - dx * factor; desired.y = pointerStart.cy - dy * factor; }
});
function endPointer(event) {
  const moved = dragMoved; pointers.delete(event.pointerId);
  if (space.hasPointerCapture(event.pointerId)) space.releasePointerCapture(event.pointerId);
  if (!pointers.size) {
    space.classList.remove('dragging'); pinch = null;
    if (event.type !== 'pointercancel' && !moved && !flight) {
      const element = document.elementFromPoint(event.clientX, event.clientY)?.closest('.image-card'); focusCard(cards.find(card => card.element === element));
    }
    dragMoved = false;
  } else { const point = [...pointers.values()][0]; pointerStart = { ...point, cx: desired.x, cy: desired.y }; }
}
space.addEventListener('pointerup', endPointer); space.addEventListener('pointercancel', endPointer);
space.addEventListener('wheel', event => {
  event.preventDefault();
  const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
  if (event.shiftKey) { releaseFocus(); desired.x += event.deltaY * factor * 1.5; }
  else scrollTravel(event.deltaY * factor);
  desired.x += event.deltaX * factor * 1.4;
}, { passive: false });
addEventListener('resize', resize);
addEventListener('pagehide', () => { urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); });
addEventListener('pageshow', event => { if (event.persisted) { releaseFocus(); rebuild(); flyTo(browseHome()); } });
const heartbeat=mountHeartbeat();
const anniversary = mountAnniversary({
  getPhotos:()=>photos,
  getSettings:()=>settings,
  async saveSettings(patch){const next={...settings,...patch};await write('settings',store=>store.put(next,'couple'));settings=next;updateCouple();},
  async prepare(){
    // Anniversary playback uses the couple's own photos, including the final heart.
    if(settings.showDemo){const next={...settings,showDemo:false};await write('settings',store=>store.put(next,'couple'));settings=next;}
    releaseFocus();activeYear=null;clearSearch();rebuild();return setMode('ring');
  },
  async focus(record){if(activeYear!==null){activeYear=null;updateYear();}return focusCard(cards.find(card=>card.record.id===record.id));},
  async gather(){activeYear=null;clearSearch();updateYear();return setMode('heart');},
  scroll:scrollTravel,
  notify
});
const opening=mountOpening({
  getSettings:()=>settings,
  isReady:()=>archiveReady,
  getPreparedCount:()=>buildChapters(photos,settings).filter(chapter=>chapter.record).length,
  beforeOpen:()=>anniversary.stop(),
  async prepareReveal(){anniversary.stop();releaseFocus();activeYear=null;clearSearch();updateYear();await setMode('ring');},
  getRevealPhotos(){return cards.filter(card=>card.record.isLocal&&!card.element.hidden).map(card=>({card,rect:card.element.getBoundingClientRect()})).filter(({rect})=>rect.width>8&&rect.x+rect.width>0&&rect.x<innerWidth&&rect.y+rect.height>0&&rect.y<innerHeight).slice(-10).map(({card})=>({id:card.record.id,src:imageSource(card.record),aspect:card.record.aspect}));},
  getPhotoRect(id){const card=cards.find(card=>card.record.id===id);if(!card)return null;const rect=card.element.getBoundingClientRect();return {x:rect.x,y:rect.y,width:rect.width,height:rect.height};},
  getRevealView(){return{x:-camera.x*focal/camera.z,y:-camera.y*focal/camera.z,scale:ringHome().z/camera.z};},
  beginRingReveal(){
    releaseFocus();
    const layers=cards.map(card=>{
      const {x,y,z}=card.original,angles=`rotateY(${card.ry}deg) rotateZ(${card.rz}deg)`;
      const transform=(spread,depth,scale)=>`translate3d(${x*spread-card.w/2}px,${y*spread-card.h/2}px,${z+depth}px) ${angles} scale(${scale})`;
      return{element:card.element,year:card.record.year,ringIndex:card.ringIndex,fold:transform(.22,-160,.22),crest:transform(1.028,22,1.025),final:card.element.style.transform,opacity:Number(card.element.style.opacity)||1};
    });
    const reveal=createRingReveal(layers,rings);
    // CSS-world Y grows downward. Start below the rings and farther away, then
    // rise and advance toward the standard view using the existing smooth flight.
    const to=ringHome(),startZ=to.z*1.26;
    const lift=height*(width<701?.19:.22)*startZ/focal;
    Object.assign(camera,{...to,y:to.y+lift,z:startZ});Object.assign(desired,camera);
    flyTo(to,null,3100);const revealFlight=flight;
    return{...reveal,cancel(){reveal.cancel();if(flight===revealFlight)releaseFocus();}};
  },
  coverPhotos(ids,fade=false){const covered=new Set(ids),animations=[];for(const card of cards){const wasCovered=card.element.classList.contains('opening-covered');card.element.classList.toggle('opening-covered',covered.has(card.record.id));if(fade&&wasCovered&&!covered.has(card.record.id))animations.push(card.element.animate([{opacity:0},{opacity:Number(card.element.style.opacity)||1}],{duration:350,easing:'ease-out'}));}return animations;},
  async onEnter(){if(settings.start&&buildChapters(photos,settings).some(chapter=>chapter.record))return anniversary.start();notify('欢迎来到我们的年轮。导入照片后，点击“准备回望”收藏这一年的故事。');$('#anniversary-edit').focus({preventScroll:true});}
});
mountTabletTransfer({getPhotos:()=>photos,getSettings:()=>settings,isReady:()=>archiveReady&&!busy,
  async importArchive(archive,restoreSettings){
    if(!archiveReady||busy)throw new Error('当前照片仍在保存，请稍候');setBusy(true);
    try{
      const ids=new Set(photos.map(photo=>photo.id)),sources=new Map(photos.filter(photo=>photo.sourceKey).map(photo=>[photo.sourceKey,photo.id])),remap=new Map(),added=[];
      for(const record of archive.photos){
        const duplicate=ids.has(record.id)?record.id:record.sourceKey&&sources.get(record.sourceKey);
        if(duplicate){remap.set(record.id,duplicate);continue;}
        if(!record.thumbnail)record.thumbnail=(await imageInfo(record.blob)).thumbnail;
        added.push(record);ids.add(record.id);if(record.sourceKey)sources.set(record.sourceKey,record.id);
      }
      const incoming={...archive.settings};if(incoming.monthPhotos)incoming.monthPhotos=Object.fromEntries(Object.entries(incoming.monthPhotos).map(([month,id])=>[month,remap.get(id)||id]));
      const next={...settings,...(restoreSettings?incoming:{}),...(added.length?{showDemo:false,fillFromBottom:incoming.fillFromBottom??settings.fillFromBottom??true}:{})};
      const db=await database();await new Promise((resolve,reject)=>{const tx=db.transaction(['photos','settings'],'readwrite');for(const photo of added)tx.objectStore('photos').add(photo);tx.objectStore('settings').put(next,'couple');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('本机空间不足或保存被中断'));});
      anniversary.stop();releaseFocus();photos.push(...added);settings=next;activeYear=null;clearSearch();rebuild();updateCouple();flyTo(browseHome());
      return{added:added.length,skipped:archive.photos.length-added.length};
    }finally{setBusy(false);}
  }
});
async function start() {
  rebuild(); resize(); updateCouple(); requestAnimationFrame(animate);
  try {
    const [storedPhotos, storedSettings] = await Promise.all([read('photos'), read('settings', 'couple')]);
    // Migrate old originals one at a time, before mounting their texture-heavy cards.
    for(const record of storedPhotos)if(!record.thumbnail){
      try{const preview=await imageInfo(record.blob);record.thumbnail=preview.thumbnail;await write('photos',store=>store.put(record));}
      catch(error){console.warn('Cannot prepare photo preview',record.id,error);}
    }
    photos = storedPhotos; if (storedSettings) settings = { ...settings, ...storedSettings };
    setBusy(true);
    const album=await installFolderAlbum({database,read,photos,onProgress(index,total){const message=`正在把文件夹照片填入年轮 ${index} / ${total}…`;notify(message,true);const hint=$('#opening-hint');if(hint&&$('#opening').open)hint.textContent=message;}});
    if(album.installed){const latest=await read('settings','couple');settings={...settings,...latest,showDemo:false,fillFromBottom:true};await write('settings',store=>store.put(settings,'couple'));notify(`已从底部依次填入文件夹照片，新增 ${album.added} 张。原图未改动。`);}
    rebuild(); updateCouple();
  }
  catch (error) { releaseFocus();rebuild();updateCouple();notify(`照片加载未全部完成：${error.message}。已保存的照片仍保留，可刷新后继续。`, true); }
  finally {setBusy(false);archiveReady=true;opening.refresh();}
}
start();
