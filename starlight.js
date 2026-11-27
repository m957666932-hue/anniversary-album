const clamp=value=>Math.max(0,Math.min(1,value));
const smooth=value=>{const t=clamp(value);return t*t*t*(t*(t*6-15)+10);};
const mix=(a,b,t)=>a+(b-a)*t;
const svgNS='http://www.w3.org/2000/svg';

// Screen-space presentation only. The real CSS-3D Atlas stays rendered beneath it.
export function mountStarlight(dialog,api){
  const layer=document.createElement('div');layer.className='starlight';layer.setAttribute('aria-hidden','true');
  layer.innerHTML='<svg class="starlight-ribbon"><path class="ribbon-halo"/><path class="ribbon-line"/><path class="ribbon-thread"/><ellipse class="ribbon-year"/></svg><div class="starlight-one"><svg><path class="anniversary-one-fill"/></svg><p>1 · 一周年<span>OUR FIRST YEAR, THE FIRST OF MANY</span></p></div><div class="starlight-spark"><i></i></div><div class="starlight-dust"></div><div class="starlight-photos"></div><p class="starlight-caption">第一年，只是我们的开始。<span>EVERY LITTLE MOMENT, WITH YOU</span></p>';
  dialog.append(layer);
  const $=selector=>layer.querySelector(selector),paths=[...layer.querySelectorAll('.starlight-ribbon path')];
  let frame=0,resolvePlay=null,items=[],dust=[],active=false,ringReveal=null;
  function cancel(){
    active=false;cancelAnimationFrame(frame);if(resolvePlay){resolvePlay(false);resolvePlay=null;}
    ringReveal?.cancel();ringReveal=null;
    layer.classList.remove('is-playing');$('.starlight-photos').replaceChildren();$('.starlight-dust').replaceChildren();items=[];dust=[];
    for(const name of ['--cinema-fade','--cinema-scale','--cinema-y','--veil','--sky','--chrome'])dialog.style.removeProperty(name);
    document.documentElement.style.removeProperty('--opening-ui');delete dialog.dataset.journey;delete dialog.dataset.journeyPhase;delete dialog.dataset.cinema;api.coverPhotos([]);
  }
  async function play(shots,{reduced=false}={}){
    cancel();if(reduced)return true;
    active=true;dialog.dataset.cinema='true';layer.classList.add('is-playing');
    const width=innerWidth,height=innerHeight,mobile=width<700;
    const flame=dialog.querySelector('.cake-flame').getBoundingClientRect();
    const start={x:flame.x+flame.width/2,y:flame.y+flame.height*.7};
    const cx=width*.5,cy=height*.51,rx=width*(mobile?.41:.32),ry=height*(mobile?.19:.23);
    const source=document.createElementNS(svgNS,'path');
    source.setAttribute('d',`M${start.x},${start.y} C${width*.7},${height*.12} ${width*.08},${height*.22} ${width*.23},${height*.39} S${width*.91},${height*.38} ${width*.77},${height*.56} S${width*.12},${height*.59} ${width*.29},${height*.74} S${width*.84},${height*.71} ${width*.77},${height*.51}`);
    const length=source.getTotalLength(),points=Array.from({length:81},(_,i)=>{const p=source.getPointAtLength(length*i/80);return{x:p.x,y:p.y};});
    const ring=points.map((_,i)=>({x:cx+Math.cos(-Math.PI/2+i/80*Math.PI*2)*rx,y:cy+Math.sin(-Math.PI/2+i/80*Math.PI*2)*ry}));
    const oneScale=Math.min(height*.36,330)/326,oneY=height*.46;
    const corners=[[-82,-107],[-8,-160],[45,-160],[45,133],[112,133],[112,166],[-82,166],[-82,133],[-20,133],[-20,-96],[-62,-65],[-82,-107]];
    const oneD=corners.map(([x,y],i)=>`${i?'L':'M'}${cx+x*oneScale},${oneY+y*oneScale}`).join(' ')+' Z';
    const glyph=document.createElementNS(svgNS,'path');glyph.setAttribute('d',oneD);const glyphLength=glyph.getTotalLength();
    const numeral=points.map((_,i)=>{const p=glyph.getPointAtLength(glyphLength*i/80);return{x:p.x,y:p.y};});
    $('.starlight-one svg').setAttribute('viewBox',`0 0 ${width} ${height}`);$('.anniversary-one-fill').setAttribute('d',oneD);
    $('.starlight-one p').style.top=`${oneY+oneScale*166+25}px`;
    $('.starlight-ribbon').setAttribute('viewBox',`0 0 ${width} ${height}`);
    const ellipse=$('.ribbon-year');for(const [name,value] of Object.entries({cx,cy,rx,ry}))ellipse.setAttribute(name,String(value));
    shots.slice(0,10).forEach((shot,index)=>{
      const target=api.getPhotoRect(shot.id);if(!target)return;
      const image=document.createElement('img');image.src=shot.src;image.alt='';image.dataset.photoId=shot.id;image.decoding='async';
      const base=mobile?82:120,aspect=Math.max(.35,Math.min(3,shot.aspect)),h=Math.min(mobile?118:160,base/aspect);
      image.style.width=`${base}px`;image.style.height=`${h}px`;$('.starlight-photos').append(image);
      const anchor=points[Math.round(15+index/Math.max(1,shots.length-1)*49)];
      const spot=glyph.getPointAtLength(glyphLength*(index+.5)/Math.max(1,Math.min(10,shots.length)));
      items.push({image,id:shot.id,index,base,h,target,anchor,spot});
    });
    // Small, bounded highlights travel with the ribbon, not a full-screen particle storm.
    for(let i=0;i<16;i++){const element=document.createElement('i');$('.starlight-dust').append(element);dust.push({element,u:(i+.5)/16,offset:(i%3-1)*12});}
    api.coverPhotos(items.map(item=>item.id));
    const began=performance.now(),duration=8200;
    return new Promise(resolve=>{
      resolvePlay=resolve;
      function draw(now){
        if(!active)return;
        const t=clamp((now-began)/duration),gather=smooth((t-.23)/.2),unfurl=smooth((t-.58)/.19),reveal=smooth((t-.58)/.1);
        dialog.dataset.journey=t.toFixed(4);
        dialog.dataset.journeyPhase=t<.38?'river':t<.58?'one':'rings';
        dialog.style.setProperty('--cinema-fade',String(1-smooth((t-.08)/.25)));
        dialog.style.setProperty('--cinema-scale',String(mix(1,.54,smooth(t/.61))));
        dialog.style.setProperty('--cinema-y',`${mix(0,-height*.035,smooth(t/.65))}px`);
        dialog.style.setProperty('--veil',String(1-reveal));dialog.style.setProperty('--sky',String(1-smooth((t-.32)/.5)));
        document.documentElement.style.setProperty('--opening-ui',String(smooth((t-.89)/.11)));
        if(t>=.58&&!ringReveal){ringReveal=api.beginRingReveal();api.coverPhotos([]);}
        ringReveal?.frame(clamp((t-.58)/.4));
        const view=ringReveal?api.getRevealView():{x:0,y:0,scale:1};
        const current=points.map((p,i)=>({x:mix(mix(p.x,numeral[i].x,gather),cx+(ring[i].x-cx)*view.scale+view.x,unfurl),y:mix(mix(p.y,numeral[i].y,gather),cy+(ring[i].y-cy)*view.scale+view.y,unfurl)}));
        // The remaining gold ring belongs to the moving scene, not the screen.
        for(const [name,value] of Object.entries({cx:cx+view.x,cy:cy+view.y,rx:rx*view.scale,ry:ry*view.scale}))ellipse.setAttribute(name,String(value));
        // Round the sampled curve instead of drawing visibly faceted line segments.
        let d=`M${current[0].x},${current[0].y}`;
        for(let i=1;i<current.length-1;i++){const p=current[i],next=current[i+1];d+=` Q${p.x.toFixed(2)},${p.y.toFixed(2)} ${((p.x+next.x)/2).toFixed(2)},${((p.y+next.y)/2).toFixed(2)}`;}
        d+=` T${current.at(-1).x.toFixed(2)},${current.at(-1).y.toFixed(2)}`;
        for(const path of paths)path.setAttribute('d',d);
        const drawn=smooth(t/.4),pathLength=paths[1].getTotalLength();
        for(const path of paths){path.style.strokeDasharray=String(pathLength);path.style.strokeDashoffset=String(pathLength*(1-drawn));path.style.opacity=String((1-smooth((t-.65)/.16))*(path.classList.contains('ribbon-halo')?.24:1));}
        const head=paths[1].getPointAtLength(pathLength*drawn),spark=$('.starlight-spark');spark.style.transform=`translate3d(${head.x}px,${head.y}px,0)`;spark.style.opacity=String(smooth(t/.06)*(1-smooth((t-.78)/.2)));
        ellipse.style.opacity=String(smooth((t-.62)/.12)*(1-smooth((t-.88)/.12))*.35);
        $('.starlight-one').style.opacity=String(smooth((t-.37)/.06)*(1-smooth((t-.56)/.12)));
        for(const item of dust){const p=current[Math.round(item.u*80)],fade=smooth((drawn-item.u+.06)/.13)*(1-smooth((t-.72)/.24));item.element.style.transform=`translate3d(${p.x}px,${p.y+item.offset}px,0)`;item.element.style.opacity=String(fade*.7);}
        for(const item of items){
          const {image,index,base,h,target,anchor}=item,birth=.15+index*.032;
          const p=clamp((t-birth)/(1-birth)),show=smooth(p/.16);
          // Each photograph follows one continuous depth journey, never rotating the scene.
          const a={x:anchor.x,y:anchor.y,w:base*.3,h:h*.3};
          const b={x:anchor.x+(index%2?24:-24),y:anchor.y-16,w:base*1.15,h:h*1.15};
          const near=index<2;
          const c={x:near?(index?width*1.45:-width*.45):mix(anchor.x,target.x+target.width/2,.36),y:near?height*(index?.64:.38):mix(anchor.y,target.y+target.height/2,.36),w:base*(near?(mobile?3.9:5):.8),h:h*(near?(mobile?3.9:5):.8)};
          const end={x:target.x+target.width/2,y:target.y+target.height/2,w:target.width,h:target.height};
          // Cubic Bezier gives a continuous, non-stop glide through foreground to ring.
          const q=smooth(p),v=1-q;
          const pose=Object.fromEntries(['x','y','w','h'].map(key=>[key,v*v*v*a[key]+3*v*v*q*b[key]+3*v*q*q*c[key]+q*q*q*end[key]]));
          // Blend to exact endpoints before crossfade; avoid a visible landing snap.
          const spot=item.spot;
          const tile=mobile?32:44,onePose={x:spot.x,y:spot.y,w:tile,h:tile*h/base};
          for(const k of ['x','y','w','h'])pose[k]=mix(pose[k],onePose[k],gather);
          const dock=smooth((t-.59)/.11);for(const k of ['x','y','w','h'])pose[k]=mix(pose[k],end[k],dock);
          image.style.transform=`translate3d(${pose.x-pose.w/2}px,${pose.y-pose.h/2}px,0) scale(${pose.w/base},${pose.h/h})`;
          image.style.opacity=String(Math.max(show,gather)*(near?.96:.9)*(1-smooth((t-.59)/.11)));
        }
        $('.starlight-caption').style.opacity=String(smooth((t-.68)/.1)*(1-smooth((t-.91)/.09)));
        if(t<1)frame=requestAnimationFrame(draw);
        else{active=false;resolvePlay=null;resolve(true);}
      }
      frame=requestAnimationFrame(draw);
    });
  }
  return{play,cancel};
}
