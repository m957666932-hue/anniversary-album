// A small decorative layer, entirely independent of the photo camera and storage.
const layer = document.createElement('div');
layer.className = 'bubble-hearts';
layer.setAttribute('aria-hidden', 'true');
let seed = 92613;
const random = () => { seed = (Math.imul(seed,1664525) + 1013904223) >>> 0; return seed / 4294967296; };
function addHeart() {
  const heart = document.createElement('i');
  heart.style.setProperty('--left', `${3 + random() * 94}%`);
  heart.style.setProperty('--size', `${9 + Math.floor(random() * 10)}px`);
  heart.style.setProperty('--drift', `${(random() - .5) * 95}px`);
  const duration = 22 + random() * 22;
  heart.style.setProperty('--duration', `${duration}s`);
  heart.style.setProperty('--delay', `${-random() * duration}s`);
  heart.style.setProperty('--alpha', `${.22 + random() * .2}`);
  heart.style.setProperty('--rest-y', `${10 + random() * 80}%`);
  layer.append(heart);
  return heart;
}
for(let index=0;index<128;index++)addHeart();
document.body.prepend(layer);
let celebrationTimer;
document.addEventListener('our-rings:letter',event=>{
  if(!event.detail?.isAnniversary||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  clearTimeout(celebrationTimer);
  layer.querySelectorAll('[data-celebration]').forEach(heart=>heart.remove());
  for(let index=0;index<36;index++){const heart=addHeart();heart.dataset.celebration='true';heart.style.setProperty('--alpha','.5');}
  celebrationTimer=setTimeout(()=>layer.querySelectorAll('[data-celebration]').forEach(heart=>heart.remove()),12000);
});
