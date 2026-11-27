const clamp=value=>Math.max(0,Math.min(1,value));

// Animate the existing CSS-3D cards, not another circular gallery. Paused animations
// share the opening's clock; cancellation exposes their untouched inline geometry.
export function createRingReveal(layers,decorations=[]){
  const grouped=new Map(),animations=[],decor=[];
  for(const card of layers){
    const key=`${card.ringIndex}:${card.year}`;
    if(!grouped.has(key))grouped.set(key,{ringIndex:card.ringIndex,year:card.year,cards:[]});
    grouped.get(key).cards.push(card);
  }
  const groups=[...grouped.values()].sort((a,b)=>a.ringIndex-b.ringIndex||a.year-b.year);
  groups.forEach((group,index)=>{
    for(const card of group.cards){
      const animation=card.element.animate([
        {transform:card.fold,opacity:0,offset:0},
        {transform:card.crest,opacity:card.opacity,offset:.78},
        {transform:card.final,opacity:card.opacity,offset:1}
      ],{duration:1000,fill:'both',easing:'cubic-bezier(.22,.7,.3,1)'});
      animation.pause();animation.currentTime=0;
      card.element.dataset.revealLayer=String(index);card.element.dataset.revealProgress='0';
      animations.push({animation,card,group:index});
    }
  });
  for(const item of decorations){
    const index=groups.findIndex(group=>group.year===item.year);if(index<0)continue;
    const animation=item.element.animate([{opacity:0},{opacity:Number(item.element.style.opacity)||1}],{duration:1000,fill:'both',easing:'ease-out'});animation.pause();animation.currentTime=0;decor.push({animation,group:index});
  }
  let ended=false;
  function frame(progress){
    if(ended)return;
    for(const item of [...animations,...decor]){
      const delay=groups.length>1?item.group/(groups.length-1)*.57:0;
      const p=clamp((progress-delay)/.43);item.animation.currentTime=p*1000;
      if(item.card)item.card.element.dataset.revealProgress=p.toFixed(4);
    }
  }
  function cancel(){
    if(ended)return;ended=true;
    for(const {animation,card} of animations){animation.cancel();delete card.element.dataset.revealLayer;delete card.element.dataset.revealProgress;}
    decor.forEach(({animation})=>animation.cancel());
  }
  return{frame,cancel,count:groups.length};
}
