import { folderAlbum } from './assets/bundled-album/manifest.js';

export function folderPhotoWarning(record){return record.sourceWarning||folderAlbum?.entries.find(entry=>entry.id===record.id)?.sourceWarning||'';}

// First-run installation into the same IndexedDB as ordinary imported photos.
// The receipt is kept after deletion, so refresh never resurrects removed photos.
export async function installFolderAlbum({database,read,photos,onProgress}) {
  if(!folderAlbum?.entries?.length)return {installed:false,added:0};
  const key=`folder-album:${folderAlbum.id}`,receipt=await read('settings',key);
  if(receipt?.complete&&folderAlbum.entries.every(entry=>receipt.handled?.includes(entry.id)))return {installed:false,added:0};
  const handled=new Set(receipt?.handled||[]),keys=new Set(photos.map(photo=>photo.sourceKey));
  let added=0,processed=handled.size;
  const db=await database();
  async function commit(entry,record){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['photos','settings'],'readwrite'),settingsStore=tx.objectStore('settings'),photoStore=tx.objectStore('photos');let installed=null;
      const current=settingsStore.get(key);
      current.onsuccess=()=>{
        const previous=current.result||{handled:[]},done=new Set(previous.handled||[]);
        if(done.has(entry.id))return;
        const mark=()=>{done.add(entry.id);settingsStore.put({handled:[...done],complete:folderAlbum.entries.every(item=>done.has(item.id))},key);};
        if(!record){mark();return;}
        const existing=photoStore.get(entry.id);
        existing.onsuccess=()=>{if(existing.result)installed=existing.result;else{photoStore.add(record);installed=record;}mark();};
      };
      tx.oncomplete=()=>resolve(installed);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('照片保存被中断'));
    });
  }
  for(const entry of folderAlbum.entries){
    if(handled.has(entry.id))continue;
    onProgress?.(++processed,folderAlbum.entries.length);
    const duplicate=keys.has(entry.sourceKey)||photos.some(photo=>photo.id===entry.id);
    let record=null;
    if(!duplicate){
      const sources=[entry.src,entry.thumb].map(path=>new URL(path,import.meta.url));
      if(sources.some(url=>url.origin!==location.origin))throw new Error('照片必须来自本机网站');
      const responses=await Promise.all(sources.map(url=>fetch(url,{credentials:'same-origin'})));
      if(responses.some(response=>!response.ok))throw new Error(`无法读取 ${entry.sourceFile}`);
      const [blob,thumbnail]=await Promise.all(responses.map(response=>response.blob()));
      record={...entry,isLocal:true,blob,thumbnail,albumPack:folderAlbum.id,story:'',tags:''};
      delete record.src;delete record.thumb;
    }
    const installed=await commit(entry,record);
    if(installed&&!photos.some(photo=>photo.id===installed.id)){photos.push(installed);keys.add(installed.sourceKey);added++;}
    handled.add(entry.id);
  }
  return {installed:true,added};
}
