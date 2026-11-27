import { anniversaryInfo } from './anniversary.js';
import { mountStarlight } from './starlight.js';

// A presentation layer only: reuse Atlas's real cards and camera for the handoff.
export function mountOpening(api) {
  const dialog=document.querySelector('#opening'),key='our-rings-opening-seen-v2';
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),$=selector=>dialog.querySelector(selector);
  const friend=side=>`<span class="cake-friend cake-friend-${side}"><svg viewBox="0 0 100 100"><path d="M50 27C25-2-3 16 6 42C14 67 50 89 50 89S86 67 94 42C103 16 75-2 50 27Z"/><g fill="#885451"><ellipse cx="35" cy="44" rx="3" ry="4"/><ellipse cx="65" cy="44" rx="3" ry="4"/><path d="M43 57Q50 64 57 57" fill="none" stroke="#885451" stroke-width="2.4" stroke-linecap="round"/></g><g fill="#f9c8be"><ellipse cx="26" cy="55" rx="6" ry="3.5"/><ellipse cx="74" cy="55" rx="6" ry="3.5"/></g></svg></span>`;
  const berry=(x,y,rotate=0)=>`<g transform="translate(${x} ${y}) rotate(${rotate})"><path d="M-16-3C-20 9-5 30 0 30S20 9 16-3Q0-13-16-3" fill="#d77d83"/><path d="M-16-4L-5-8 0-17 4-8 16-4 6 0 0-4-7 1Z" fill="#8e9d7c"/><g fill="#ffe2c7"><ellipse cx="-8" cy="7" rx="1.3" ry="2"/><ellipse cx="6" cy="8" rx="1.3" ry="2"/><ellipse cy="19" rx="1.3" ry="2"/></g></g>`;
  dialog.innerHTML=`<div class="cake-backdrop" aria-hidden="true"></div><div class="cake-sky" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="--x:${(i*37+7)%100}%;--y:${(i*19+11)%90}%;--delay:${-(i%7)}s;--size:${i%3?9:14}px">${i%3?'♥':'✦'}</i>`).join('')}</div><header class="opening-header"><span>♡ <b>写给我们的一周年</b><small>A LITTLE WISH FOR TWO</small></span><button id="opening-skip" type="button">跳过开场 ↗</button></header><div class="cake-content"><p class="opening-eyebrow">ONE YEAR OF US · MANY MORE TO COME</p><h2 id="opening-title">今天，偏心地为我们庆祝。</h2><p id="opening-copy">闭上眼，偷偷许一个关于我们的愿望。</p><div class="cake-stage"><div class="cake-halo" aria-hidden="true"></div><div class="cake-orbit orbit-one" aria-hidden="true"></div><div class="cake-orbit orbit-two" aria-hidden="true"></div><div class="cake-names"><span id="opening-name-left"></span><i>＆</i><span id="opening-name-right"></span></div><button id="opening-wish" type="button" aria-label="长按许愿，蓄满后松开吹灭蜡烛" aria-describedby="opening-hint"><span class="cake-art" aria-hidden="true">${friend('left')}${friend('right')}<svg class="cake-svg" viewBox="0 0 440 360"><defs><linearGradient id="cake-side" x2="0" y2="1"><stop stop-color="#efd0bc"/><stop offset="1" stop-color="#e2ae9c"/></linearGradient><linearGradient id="cake-number" x2="1" y2="1"><stop stop-color="#f8c5a4"/><stop offset="1" stop-color="#e49f91"/></linearGradient></defs><ellipse cx="220" cy="324" rx="153" ry="17" fill="#bc8b7f" opacity=".12"/><ellipse cx="220" cy="309" rx="164" ry="24" fill="#ecdfce"/><ellipse cx="220" cy="303" rx="158" ry="22" fill="#fff9ed"/><path d="M81 193V278C81 314 359 314 359 278V193Z" fill="url(#cake-side)"/><path d="M82 248C149 278 291 278 358 248V262C290 292 150 292 82 262Z" fill="#fae9d5"/><path d="M81 191V216Q84 238 99 225V218Q117 212 131 228V236Q148 253 163 237V220Q184 211 204 226V237Q220 253 234 234V221Q254 212 270 225V236Q286 251 301 231V219Q319 210 333 224Q354 236 359 216V191Z" fill="#fff5e5"/><ellipse cx="220" cy="190" rx="139" ry="43" fill="#fff6e8"/><ellipse cx="220" cy="185" rx="122" ry="31" fill="none" stroke="#ead9c5" stroke-width="1" stroke-dasharray="2 7"/>${berry(121,181,-23)}${berry(319,181,23)}${berry(168,210,-8)}${berry(273,210,8)}<g class="cake-candle"><path d="M197 102L217 88H238V174H217V111L205 120Z" fill="url(#cake-number)" stroke="#d49685" stroke-width="1.3" stroke-linejoin="round"/><path d="M223 96V163" stroke="#fff0d7" stroke-width="3" stroke-linecap="round" opacity=".75"/><path d="M228 87V77" stroke="#816150" stroke-width="2.5" stroke-linecap="round"/></g><g class="cake-flame"><ellipse class="flame-aura" cx="228" cy="59" rx="29" ry="35" fill="#f8d393" opacity=".18"/><path d="M228 77C206 71 218 51 230 35C225 54 248 66 228 77Z" fill="#edb86a"/><path d="M228 76C217 70 226 59 229 55C227 65 237 72 228 76Z" fill="#fff4c9"/></g><g class="cake-smoke" fill="none" stroke="#c8b4a3" stroke-width="2" stroke-linecap="round"><path d="M228 74C204 55 251 48 229 28"/><path d="M229 44C244 30 225 19 234 9"/></g><path d="M205 285Q220 296 235 285" fill="none" stroke="#bc8c7d" stroke-width="2" stroke-linecap="round"/><ellipse cx="191" cy="279" rx="3" ry="4" fill="#a67d71"/><ellipse cx="249" cy="279" rx="3" ry="4" fill="#a67d71"/></svg></span><span class="cake-touch-ring" aria-hidden="true"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25"/></svg><span>♡</span></span></button><div class="cake-confetti" aria-hidden="true"></div></div><div class="cake-invitation"><p id="opening-hint">长按蛋糕许愿 · 烛光蓄满后，松开吹灭</p><button id="opening-wish-for-me" type="button">也可以轻点，让心愿慢慢亮起来 ↗</button></div><div class="cake-message"><p>第一年，愿望是你。</p><p>下一年，也想和你。</p><span id="opening-date"></span></div><p id="opening-live" class="sr-only" aria-live="polite"></p></div><div class="opening-photo-flight" aria-hidden="true"></div><footer class="opening-footer"><span>01</span><i></i><p>第一年，只是我们的开始。</p><small>NO SOUND NEEDED · JUST A LITTLE LOVE</small></footer>`;
  dialog.setAttribute('aria-labelledby','opening-title');dialog.setAttribute('aria-describedby','opening-copy');
  let frame=0,holdStart=0,held=false,pointer=null,auto=false,progress=0,generation=0,state='idle',lastRelease=0;
  const timers=new Set(),animations=new Set();
  const starlight=mountStarlight(dialog,api);
  const later=(fn,ms)=>{const token=generation,id=setTimeout(()=>{timers.delete(id);if(token===generation&&dialog.open)fn();},ms);timers.add(id);};
  function setState(value){state=value;dialog.dataset.state=value;}
  function announce(text){$('#opening-live').textContent=text;}
  function refresh(){
    const settings=api.getSettings(),info=anniversaryInfo(settings.start);
    $('#opening-name-left').textContent=settings.first||'我';$('#opening-name-right').textContent=settings.second||'你';
    $('#opening-date').textContent=info?`${settings.start.replaceAll('-',' . ')} — ${info.date.replaceAll('-',' . ')}`:'OUR FIRST YEAR, THE FIRST OF MANY';
    $('#opening-wish').disabled=!api.isReady();$('#opening-wish-for-me').disabled=!api.isReady();
    if(state==='idle')$('#opening-hint').textContent=api.isReady()?'长按蛋糕许愿 · 烛光蓄满后，松开吹灭':'正在轻轻翻开我们的回忆…';
  }
  function clean(){
    starlight.cancel();
    generation++;cancelAnimationFrame(frame);timers.forEach(clearTimeout);timers.clear();animations.forEach(animation=>animation.cancel());animations.clear();
    held=false;auto=false;if(pointer!==null&&$('#opening-wish').hasPointerCapture(pointer))$('#opening-wish').releasePointerCapture(pointer);pointer=null;
    $('.opening-photo-flight').replaceChildren();$('.cake-confetti').replaceChildren();
    api.coverPhotos([]);
  }
  function reset(){
    clean();setState('idle');progress=0;dialog.style.setProperty('--wish','0');
    $('#opening-title').textContent='今天，偏心地为我们庆祝。';$('#opening-copy').textContent='闭上眼，偷偷许一个关于我们的愿望。';announce('');refresh();
  }
  function open(){api.beforeOpen();if(dialog.open)dialog.close();reset();dialog.showModal();document.documentElement.classList.add('opening-active');$('#opening-wish').focus({preventScroll:true});}
  function paint(now){
    if(!held||!dialog.open)return;
    progress=Math.min(1,(now-holdStart)/1600);dialog.style.setProperty('--wish',String(progress));
    if(progress===1){setState('wished');$('#opening-hint').textContent='愿望已经收好，松开，吹灭蜡烛 ♡';announce('心愿已收好。松开吹灭蜡烛。');if(auto){release();return;}}
    if(progress<1)frame=requestAnimationFrame(paint);
  }
  function begin(isAuto=false){
    if(state!=='idle'||!api.isReady())return;held=true;auto=isAuto;holdStart=performance.now();setState('holding');$('#opening-hint').textContent='嘘，把关于我们的愿望，藏在心里…';
    if(motion.matches){progress=1;dialog.style.setProperty('--wish','1');setState('wished');if(auto)later(release,250);}
    else frame=requestAnimationFrame(paint);
  }
  function cancelHold(){
    if(!held)return;held=false;auto=false;cancelAnimationFrame(frame);progress=0;setState('idle');dialog.style.setProperty('--wish','0');refresh();
  }
  function release(){
    if(!held)return;lastRelease=performance.now();held=false;cancelAnimationFrame(frame);
    if(progress<.65){setState('idle');progress=0;dialog.style.setProperty('--wish','0');$('#opening-hint').textContent='再多停留一小会儿，让愿望慢慢亮起来。';return;}
    celebrate();
  }
  function confetti(){
    if(motion.matches)return;
    for(let i=0;i<30;i++){
      const piece=document.createElement('i');piece.textContent=i%3?'♥':'✦';piece.style.cssText=`--dx:${Math.cos(i*2.399)*(100+i%6*30)}px;--dy:${-110-i%7*32}px;--turn:${i%2?30:-30}deg;--delay:${i%5*.06}s;--color:${['#d98e98','#e7b787','#c4b9a1'][i%3]}`;$('.cake-confetti').append(piece);
    }
  }
  function flight(animation){animations.add(animation);animation.finished.catch(()=>{}).finally(()=>animations.delete(animation));return animation;}
  async function celebrate(){
    setState('celebrating');$('#opening-title').textContent='一周年快乐，我们。';$('#opening-copy').textContent='愿这一刻，和往后的每一刻，都有你。';announce('蜡烛吹灭了。一周年快乐！');confetti();
    if(!motion.matches)for(const element of [$('#opening-title'),$('#opening-copy')])flight(element.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:650,easing:'ease-out'}));
    const token=generation;
    try{await api.prepareReveal();}catch{ /* Failed camera reset must not trap the visitor. */ }
    if(token!==generation||!dialog.open||state!=='celebrating')return;
    if(motion.matches){later(()=>close(true),600);return;}
    setState('revealing');announce('烛光化作回忆，开启我们的一周年。');
    const complete=await starlight.play(api.getRevealPhotos());
    if(complete&&token===generation&&dialog.open)close(true);
  }
  function close(enter=false){
    clean();try{sessionStorage.setItem(key,'1');}catch{}
    dialog.close();document.documentElement.classList.remove('opening-active');
    if(enter)Promise.resolve(api.onEnter()).catch(()=>document.querySelector('#anniversary-start').focus({preventScroll:true}));
    else document.querySelector('#home').focus({preventScroll:true});
  }
  function skip(){if(dialog.open)close(false);}
  const wish=$('#opening-wish');
  wish.addEventListener('pointerdown',event=>{if(event.button!==0||pointer!==null)return;event.preventDefault();pointer=event.pointerId;wish.setPointerCapture(pointer);begin();});
  wish.addEventListener('pointerup',event=>{if(event.pointerId!==pointer)return;pointer=null;release();if(wish.hasPointerCapture(event.pointerId))wish.releasePointerCapture(event.pointerId);});
  wish.addEventListener('pointercancel',()=>{pointer=null;cancelHold();});wish.addEventListener('lostpointercapture',()=>{pointer=null;cancelHold();});
  wish.addEventListener('keydown',event=>{if(![' ','Enter'].includes(event.key))return;event.preventDefault();if(!event.repeat)begin();});
  wish.addEventListener('keyup',event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();release();}});
  wish.addEventListener('click',event=>{if(event.detail===0&&performance.now()-lastRelease>350)begin(true);});
  wish.addEventListener('contextmenu',event=>event.preventDefault());
  wish.addEventListener('blur',cancelHold);
  $('#opening-wish-for-me').onclick=()=>begin(true);$('#opening-skip').onclick=skip;
  dialog.addEventListener('cancel',event=>{event.preventDefault();skip();});
  dialog.addEventListener('close',()=>{if(!dialog.open){clean();document.documentElement.classList.remove('opening-active');}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelHold();if(state==='celebrating'||state==='revealing')skip();}});
  addEventListener('blur',cancelHold);addEventListener('pagehide',()=>{if(dialog.open)skip();else clean();});
  addEventListener('resize',()=>{if(state==='revealing')close(true);});
  motion.addEventListener('change',()=>{if(held)cancelHold();if(state==='celebrating'||state==='revealing')skip();});
  document.addEventListener('our-rings:data',refresh);
  const replay=document.createElement('button');replay.type='button';replay.id='opening-replay';replay.textContent='重看开场';replay.onclick=open;document.querySelector('.utility').append(replay);
  let seen=false;try{seen=sessionStorage.getItem(key)==='1';}catch{}
  reset();if(seen)dialog.close();else open();
  return {refresh};
}
