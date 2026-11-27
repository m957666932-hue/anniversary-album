// Uses the existing render loop; only the photo world moves, never the interface.
export function mountHeartbeat() {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const layer=document.createElement('div');layer.className='heartbeat-ripples';layer.setAttribute('aria-hidden','true');layer.dataset.state='idle';
  const shape='<svg viewBox="0 0 240 220" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M120 48C82-5 3 18 8 79C13 129 120 204 120 204C120 204 227 129 232 79C237 18 158-5 120 48Z"/></svg>';
  for(let index=0;index<2;index++){const ripple=document.createElement('span');ripple.innerHTML=shape;layer.append(ripple);}
  document.body.prepend(layer);
  let active=false,activated=0,beatStart=-Infinity,firstDone=false,forced=false,color='',size=0;
  let waveStarted=false,waveEnd=Infinity,strongBeat=true;
  const animations=new Set();
  const photoAnimations=new Set();
  function cancelPhotos(){for(const animation of photoAnimations)animation.cancel();photoAnimations.clear();}
  function cancel(){for(const animation of animations)animation.cancel();animations.clear();cancelPhotos();layer.hidden=true;layer.style.removeProperty('--heartbeat-glow');document.body.style.removeProperty('--bubble-heart-color');color='';}
  function photoWave(now,cards,strong=true){
    cancelPhotos();
    waveStarted=true;
    const visible=cards.filter(card=>!card.element.hidden&&card.heart);
    const radius=Math.max(1,...visible.map(card=>Math.hypot(card.heart.x,card.heart.y)));
    const travel=900,duration=1200;
    visible.forEach(card=>{
      const distance=Math.hypot(card.heart.x,card.heart.y);
      const base=card.element.style.transform;
      const amplitude=strong?240:95;
      const radial=(strong?18:8)/Math.max(.1,card.scale);
      const nx=card.heart.x/Math.max(1,distance),ny=card.heart.y/Math.max(1,distance);
      const transform=height=>`${base} translate3d(${nx*radial*height}px,${ny*radial*height}px,${amplitude*height}px)`;
      const animation=card.element.animate([
        {transform:transform(0),boxShadow:'0 3px 12px #524d4112'},
        {offset:.18,transform:transform(1),boxShadow:'0 10px 20px #b35c6840'},
        {offset:.38,transform:transform(-.5),boxShadow:'0 1px 8px #524d4115'},
        {offset:.58,transform:transform(.32),boxShadow:'0 6px 14px #b35c6825'},
        {offset:.79,transform:transform(-.12),boxShadow:'0 2px 9px #524d4112'},
        {transform:transform(0),boxShadow:'0 3px 12px #524d4112'}
      ],{duration,delay:distance/radius*travel,easing:'ease-in-out'});
      photoAnimations.add(animation);animation.onfinish=()=>photoAnimations.delete(animation);animation.oncancel=()=>photoAnimations.delete(animation);
    });
    waveEnd=now+travel+duration;
  }
  function ripple(strong){
    for(const animation of animations)animation.cancel();animations.clear();layer.hidden=false;
    [...layer.children].forEach((element,index)=>{
      const animation=element.animate([
        {opacity:0,transform:'translate(-50%,-50%) scale(.96)'},
        {opacity:(index?.32:.48)*(strong?1:.5),offset:.12},
        {opacity:0,transform:`translate(-50%,-50%) scale(${index?1.44:1.3})`}
      ],{duration:1450,delay:index*245,easing:'ease-out'});
      animations.add(animation);animation.onfinish=()=>animations.delete(animation);
    });
  }
  document.addEventListener('our-rings:letter',()=>{if(active&&!motion.matches)forced=true;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){active=false;forced=false;cancel();}});
  motion.addEventListener('change',()=>{cancel();beatStart=-Infinity;if(active)firstDone=true;});
  return {
    frame(now,state){
      const eligible=state.mode==='heart'&&state.amount>=.9999&&!state.focused&&!state.flying&&state.hasPhotos&&!document.hidden;
      if(!eligible){if(active)cancel();active=false;forced=false;firstDone=false;layer.dataset.state='idle';return{scale:1,x:0,y:0,ready:false};}
      if(!active){active=true;activated=now;beatStart=-Infinity;firstDone=false;waveStarted=false;waveEnd=Infinity;}
      if(motion.matches){cancel();firstDone=true;layer.dataset.state='reduced';return{scale:1,x:0,y:0,ready:true};}
      const span=Math.round(Math.min(state.width*.94,1280*state.focal/Math.max(1,state.depth)));
      if(span!==size){size=span;layer.style.setProperty('--heartbeat-size',`${span}px`);}
      if((!waveStarted&&now-activated>=400)||forced){photoWave(now,state.cards,true);beatStart=now;forced=false;strongBeat=true;ripple(true);}
      if(firstDone&&now-beatStart>=3200&&!document.querySelector('dialog[open]')){photoWave(now,state.cards,false);beatStart=now;strongBeat=false;ripple(false);}
      const time=(now-beatStart)/1000;
      const bell=(center,spread)=>Math.exp(-3*((time-center)/spread)**2);
      const pulse=time>=0&&time<1.05?(strongBeat?.012:.004)*bell(.16,.14)+(strongBeat?.007:.002)*bell(.48,.14):0;
      if(waveStarted&&now>=waveEnd)firstDone=true;
      const breathing=firstDone?.0015*Math.sin((now-activated)*Math.PI/2600):0;
      const strength=Math.min(1,pulse/.012);
      layer.style.setProperty('--heartbeat-glow',(strength*.2).toFixed(3));
      const nextColor=strength>.01?`rgb(${Math.round(206+strength*30)},${Math.round(98-strength*9)},${Math.round(107+strength*5)})`:'';
      if(nextColor!==color){color=nextColor;if(color)document.body.style.setProperty('--bubble-heart-color',color);else document.body.style.removeProperty('--bubble-heart-color');}
      layer.dataset.state=waveStarted&&now<waveEnd?'photo-wave':firstDone?'breathing':'settling';
      return {scale:1+pulse+breathing,x:0,y:0,ready:firstDone};
    }
  };
}
