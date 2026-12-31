import {assetUrl} from './asset-url.mjs';
const poses=[];
export function warmPoses(){
  if(poses.length)return;
  for(let i=0;i<9;i++){
    const image=new Image();image.src=assetUrl('field/pose-'+i+'.webp');poses.push(image);
  }
}
const animations=new WeakMap();
export function stopAction(stage){animations.get(stage)?.();}
export function perform(stage,actors,command,targets,impact){
  stopAction(stage);
  if(document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches){
    impact();return;
  }
  warmPoses();
  const field=stage.getBoundingClientRect(),layer=document.createElement('div');
  layer.className='action-layer';stage.append(layer);
  const restore=[],timers=[];
  function later(time,fn){timers.push(setTimeout(()=>{if(layer.isConnected)fn();else clear();},time));}
  function clear(){
    timers.forEach(clearTimeout);layer.remove();
    for(const fn of restore)fn();
    animations.delete(stage);
  }
  animations.set(stage,clear);
  const echo=command==='echo',defend=command==='guard';
  for(const actor of actors){
    const {id,x,y,h,hide}=actor;
    const size=Math.min(field.height*.82,h*1.18,field.width*.43);
    const mage=id===1||defend;
    const landing=echo?(id===2?.505:.355):(id===2?.40:.412);
    const travel=mage?field.width*.054:Math.max(0,x-field.width*landing);
    const figure=document.createElement('div');figure.className='performer';
    Object.assign(figure.style,{left:x+'px',top:y+'px',height:size+'px',width:size*512/450+'px'});
    layer.append(figure);
    const frames=poses.slice(id*3,id*3+3);
    if(!frames.every(f=>f.complete&&f.naturalWidth))continue;
    restore.push(hide());
    const show=k=>figure.replaceChildren(frames[k].cloneNode());
    show(0);
    const high=mage?0:size*(id===2?.29:.16);
    const advance=[0,-travel*.08,-travel*.55,-travel,-travel,-travel*.52,0];
    const lift=echo&&id===0?field.height*.13:0;
    const rise=[0,0,-high-lift,-lift,-lift,-high*.36,0];
    const offsets=[0,.12,.32,.45,.66,.84,1];
    figure.animate(advance.map((dx,j)=>({translate:dx+'px '+rise[j]+'px',offset:offsets[j]})),
      {duration:610,easing:'linear',fill:'forwards'});
    later(94,()=>show(1));later(218,()=>show(2));later(520,()=>show(0));
  }
  const flash=(type,x,y,r,color,start)=>{
    const item=document.createElement('i');item.className='arc '+type;
    Object.assign(item.style,{left:x+'%',top:y+'%',width:Math.min(field.height*.73,field.width*r/100)+'px',color});layer.append(item);
    item.animate([{opacity:0,scale:.25,rotate:'-90deg'},{opacity:1,scale:.87,offset:.36},{opacity:0,scale:1.18,rotate:'15deg'}],
      {duration:360,delay:start,fill:'both'});
  };
  if(defend)flash('ward',72,57,32,'#81fff3',145);
  if(!defend||echo){
    const streak=document.createElement('i');
    streak.className='strike-trail';layer.append(streak);
    streak.animate([{opacity:0,scale:'0 1'},{opacity:1,scale:'1 1',offset:.36},{opacity:0,scale:'1 .15'}],
      {duration:235,delay:185,fill:'both'});
    flash('',27,52,32,'#fff2ac',174);
    if(echo||actors[0]?.id===2)flash('ward',27,55,39,'#a5f8ff',234);
    if(echo||actors[0]?.id===1)flash('rune',27,50,30,'#d2ceff',120);
  }
  later(250,impact);
  for(const pt of targets)flash('',pt,49,15,'#ff9879',368);
  later(760,clear);
  later(610,()=>{for(const fn of restore.splice(0))fn();layer.querySelectorAll('.performer').forEach(n=>n.remove());});
}
