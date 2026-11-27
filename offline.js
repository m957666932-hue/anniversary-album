import { PUBLIC_SHELL } from './public-config.js';

const control = document.createElement('button');
control.id = 'offline-status-widget'; control.type = 'button'; control.textContent = '♡ 带着回忆出门';
control.setAttribute('aria-haspopup', 'dialog');
const panel = document.createElement('dialog');
panel.id = 'offline-panel'; panel.setAttribute('aria-labelledby', 'offline-title');
panel.innerHTML = `<form method="dialog" class="offline-close"><button aria-label="关闭离线准备">×</button></form>
  <p class="offline-eyebrow">TAKE OUR DAYS WITH YOU</p><h2 id="offline-title">把回忆，放进口袋。</h2>
  <p id="offline-state" role="status" aria-live="polite">正在检查离线准备情况…</p>
  <ol class="offline-steps"><li><b>先添加到主屏幕</b><span>iPad Safari：分享 → 添加到主屏幕。然后从主屏幕打开这个小相册。</span></li>
  <li><b>连着网络，准备离线</b><span>在主屏幕小相册里点击下方按钮，等到显示“离线程序已就绪”。</span></li>
  <li><b>把照片带到 iPad</b><span>仍在主屏幕小相册里，导入照片或你保存的回忆包。电脑浏览器与 iPad 的照片不会自动同步。</span></li>
  <li><b>开飞行模式，试着重开一次</b><span>看到自己的照片后，再放心关电脑、带着回忆出门。</span></li></ol>
  <button type="button" id="offline-prepare">准备离线</button><p id="offline-storage"></p>
  <p class="offline-caution">只下载网页程序和示例插画，不上传照片。照片保存在此设备，系统仍可能清理网站数据，请保留原图与回忆包备份。删除网页数据也会删除这里的照片。</p>`;
document.body.append(control, panel);
const state = panel.querySelector('#offline-state'), prepare = panel.querySelector('#offline-prepare');
const storage = panel.querySelector('#offline-storage');
const scriptURL = new URL('offline-sw.js', import.meta.url);
const scopeURL = new URL('./', import.meta.url);
let busy = false, installPrompt;

function setStatus(message, ready = false) {
  state.textContent = message;
  control.dataset.ready = String(ready); control.textContent = ready ? '♡ 离线程序已就绪' : '♡ 带着回忆出门';
  control.dataset.state = ready ? 'ready' : 'pending';
}
function availability() {
  if (!PUBLIC_SHELL) return '这是电脑上的原照片版。为保护隐私，请在独立的 HTTPS 离线版网址安装；不会把这台电脑附带的照片缓存或上传到网上。';
  if (!isSecureContext) return '离线安装需要 HTTPS 安全网址。当前局域网 HTTP 地址只能在电脑开机、同一 Wi-Fi 时使用，不能离线安装。';
  if (!('serviceWorker' in navigator) || !('caches' in window)) return '此浏览器不支持离线安装。请使用更新版 Safari 或 Chrome，并关闭隐私浏览。';
  return '';
}
async function workerStatus(worker) {
  if (!worker || !worker.scriptURL.startsWith(scriptURL.href)) return {ready:false};
  return new Promise(resolve => {
    const channel = new MessageChannel(), timeout = setTimeout(() => {channel.port1.close();resolve({ready:false});}, 12000);
    channel.port1.onmessage = event => {clearTimeout(timeout);channel.port1.close();resolve(event.data || {ready:false});};
    try {worker.postMessage({type:'OUR_RINGS_OFFLINE_STATUS'}, [channel.port2]);}
    catch {clearTimeout(timeout);channel.port1.close();resolve({ready:false});}
  });
}
async function check() {
  const reason = availability(); prepare.disabled = busy || !!reason;
  if (reason) {setStatus(reason);return false;}
  try {
    const status = await workerStatus(navigator.serviceWorker.controller);
    if (status.ready) {
      setStatus('离线程序已就绪。请确认照片已导入当前主屏幕小相册，再开飞行模式重开测试。', true);
      prepare.textContent = '重新检查 / 更新离线程序';
      return true;
    }
    setStatus(navigator.onLine ? '还未准备好。请保持网络连接，点击“准备离线”；你的照片不会上传。' : '离线程序尚未完整准备。请联网后重试，不要删除现有网站数据。');
    prepare.textContent = '准备离线'; return false;
  } catch {setStatus('无法检查离线程序。请确认浏览器未禁用网站存储，联网后重试。');return false;}
}
function waitForController(registration) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => end(new Error('离线安装等待超时，请保持网络后重试。')), 90000);
    const observed = new Set();
    function end(error) {clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange', inspect);registration.removeEventListener('updatefound', inspect);error?reject(error):resolve();}
    function inspect() {
      const worker = registration.installing || registration.waiting || registration.active;
      if (registration.waiting) registration.waiting.postMessage({type:'OUR_RINGS_ACTIVATE'});
      if (navigator.serviceWorker.controller?.scriptURL === scriptURL.href && registration.active?.state === 'activated' && !registration.installing && !registration.waiting) {end();return;}
      if (worker && !observed.has(worker)) {observed.add(worker);worker.addEventListener('statechange', () => {if(worker.state === 'redundant')end(new Error('程序文件未能全部下载，请联网后重试。'));else inspect();});}
    }
    registration.addEventListener('updatefound', inspect); navigator.serviceWorker.addEventListener('controllerchange', inspect); inspect();
  });
}
function repair(worker) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel(), timer = setTimeout(() => {channel.port1.close();reject(new Error('文件下载超时，请联网后重试。'));}, 90000);
    channel.port1.onmessage = event => {clearTimeout(timer);channel.port1.close();event.data?.ready?resolve():reject(new Error(event.data?.error || '程序未能全部下载。'));};
    worker.postMessage({type:'OUR_RINGS_PREPARE'}, [channel.port2]);
  });
}
async function prepareOffline() {
  if (busy || availability()) return;
  busy = true;prepare.disabled = true;setStatus('正在完整下载网页程序，请保持联网，不要关闭页面…');
  try {
    let registration = await navigator.serviceWorker.getRegistration(scopeURL);
    const alreadyInstalled = !!registration;
    if (registration && registration.active?.scriptURL !== scriptURL.href && !registration.installing) throw new Error('此地址由其他离线程序管理，请使用独立的相册网址。');
    if (!registration) registration = await navigator.serviceWorker.register(scriptURL, {scope:scopeURL.pathname, updateViaCache:'none'});
    else if (navigator.onLine) await registration.update();
    await waitForController(registration);
    if ((alreadyInstalled && navigator.onLine) || !(await workerStatus(navigator.serviceWorker.controller)).ready) await repair(navigator.serviceWorker.controller);
    if (!await check()) throw new Error('尚未验证全部离线文件，请联网后重试。');
    try {
      const persisted = await navigator.storage?.persist?.();
      storage.textContent = persisted ? '已请求此设备保留相册数据。原图与回忆包仍请单独备份。' : '此设备未保证永久保留网站数据，请保留原图与回忆包。';
    } catch {storage.textContent = '请保留原图与回忆包，避免系统清理网站数据后丢失回忆。';}
  } catch (error) {setStatus(`还没准备好：${error.message}`);}
  finally {busy = false;prepare.disabled = !!availability();}
}
prepare.addEventListener('click', prepareOffline);
control.addEventListener('click', () => {panel.showModal();check();});
addEventListener('online', () => {if(!busy)check();});
addEventListener('offline', () => {if(!busy)check();});
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => {if(!busy)check();});
addEventListener('beforeinstallprompt', event => {event.preventDefault();installPrompt = event;});
// Desktop Chrome/Edge optional installation, while Safari uses its Share menu.
const install = document.createElement('button');install.type = 'button';install.id = 'offline-install';install.textContent = '添加为独立小相册';install.hidden = true;
prepare.after(install);install.addEventListener('click', async () => {if(installPrompt){await installPrompt.prompt();installPrompt=null;install.hidden=true;}});
addEventListener('beforeinstallprompt', () => {install.hidden = false;});
check();
