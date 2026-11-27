import { createAlbumPackage, readAlbumPackage } from './portable-album.js';

export function mountTabletTransfer(api){
 const launch=document.createElement('button');launch.type='button';launch.id='tablet-transfer-open';launch.textContent='导入 / 备份';launch.setAttribute('aria-haspopup','dialog');document.querySelector('.utility').append(launch);
 const panel=document.createElement('dialog');panel.id='tablet-transfer';panel.setAttribute('aria-labelledby','tablet-transfer-title');
 panel.innerHTML=`<form method="dialog" class="transfer-close"><button aria-label="关闭相册传输">×</button></form><p class="transfer-eyebrow">OUR DAYS, IN YOUR POCKET</p><h2 id="tablet-transfer-title">把这一年，带在身边。</h2><p class="transfer-copy">照片、名字和信件只在设备之间转移，不发送到线上服务器。</p><section><h3>导入到这台设备</h3><label class="transfer-file-label">选择 .ourrings 相册包<input id="tablet-package-input" type="file" accept=".ourrings,application/octet-stream"></label><label class="transfer-check"><input id="transfer-restore-settings" type="checkbox">同时带入名字、日期和信件（替换本机对应内容）</label><p class="transfer-hint">保留本机已有照片，重复照片会跳过，不会自动上传或跨设备同步。</p></section><section><h3>给现在的回忆留个备份</h3><button id="tablet-package-export" type="button">导出我的相册包</button><p class="transfer-hint">包含当前照片、故事、月份选择和周年设置。保存到「文件」，请妥善保管，这个文件本身没有加密。</p></section><p id="tablet-package-status" role="status" aria-live="polite"></p><p class="transfer-caution">请先在主屏幕小相册内准备离线并导入。Safari 标签页与主屏幕小相册的存储可能不同；系统清理网站数据后，需要重新导入备份。</p>`;
 document.body.append(panel);
 const $=selector=>panel.querySelector(selector),input=$('#tablet-package-input'),status=$('#tablet-package-status');let busy=false;
 function toggle(value){busy=value;input.disabled=value;$('#tablet-package-export').disabled=value;$('#transfer-restore-settings').disabled=value;}
 launch.onclick=()=>{const s=api.getSettings();$('#transfer-restore-settings').checked=!api.getPhotos().length&&!['first','second','start','letter','signature'].some(key=>s[key]);status.textContent='';panel.showModal();};
 input.onchange=async()=>{
  const file=input.files[0];if(!file||busy)return;toggle(true);status.textContent='正在检查相册包，照片不会上传…';
  try{const archive=await readAlbumPackage(file);status.textContent=`相册包检查完成，正在保存 ${archive.photos.length} 张照片…`;const result=await api.importArchive(archive,$('#transfer-restore-settings').checked);status.textContent=`已导入 ${result.added} 张，跳过 ${result.skipped} 张重复照片。已保存在这台设备，可合上窗口浏览。`;}
  catch(error){status.textContent=`导入未完成：${error.message}。请保留相册包后重试。`;}
  finally{toggle(false);input.value='';}
 };
 $('#tablet-package-export').onclick=async()=>{
  if(busy)return;if(!api.isReady()){status.textContent='照片仍在载入，请稍候再导出。';return;}toggle(true);status.textContent='正在本机整理照片、故事与信件，不会上传…';
  try{const blob=await createAlbumPackage(api.getPhotos(),api.getSettings()),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='我们的年轮-相册备份.ourrings';link.hidden=true;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);status.textContent=`相册包已生成（${(blob.size/1048576).toFixed(1)} MB）。请确认已保存到「文件」或下载目录。`;}
  catch(error){status.textContent=`导出失败：${error.message}`;}
  finally{toggle(false);}
 };
 panel.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
}
