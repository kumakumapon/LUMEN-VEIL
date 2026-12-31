import {assetUrl} from './asset-url.mjs';
const poses=[];
export function warmPoses(){
  if(poses.length)return;
  for(let i=0;i<18;i++){
    const image=new Image();image.src=assetUrl('field/pose-'+i+'.webp');poses.push(image);
  }
}
// Milliseconds from button press. Hold contact across the damage pulse,
// then unwind the weapon before returning to the idle illustration.
export const contact=250;
export function poseTrack(id,guard){
  const a=id*3,b=9+a;
  if(guard&&id!==1)return [[0,b+2],[85,a],[490,b+2]];
  if(id===1)return [[0,b+2],[50,b],[125,a],[182,a+1],[235,b+1],[365,a+2],[520,a+1],[595,b+2]];
  return [[0,a],[64,b],[122,a+1],[191,b+1],[239,a+2],[417,b+2]];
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
    const track=poseTrack(id,defend);
    if(!track.every(([,k])=>poses[k].complete&&poses[k].naturalWidth))continue;
    restore.push(hide());
    // Keep every cel in the compositor. One shared animation timeline
    // avoids a late texture swap when the renderer misses a frame.
    const duration=660;
    for(const [j,[start,k]] of track.entries()){
      const end=track[j+1]?.[0]??duration;
      const cel=poses[k].cloneNode();cel.alt='';figure.append(cel);
      if(k>=9){
        // Align boots to the baseline of the older cel set.
        cel.style.transformOrigin='50% 87%';
        cel.style.scale=String([1.14,1.07,1.21,1.15,1.13,1.16,1.15,1.12,1.16][k-9]);
        cel.style.translate='0 '+(k<12?5:12)+'%';
      }
      cel.animate([{opacity:0,offset:0},{opacity:0,offset:start/duration},
        {opacity:1,offset:start/duration},{opacity:1,offset:end/duration},
        {opacity:0,offset:end/duration},{opacity:0,offset:1}],{duration,fill:'both'});
    }
    const high=mage?size*.035:size*(id===2?.29:.20);
    const lift=echo&&id===0?field.height*.13:0;
    const keys=[
      [0,0,0,0],[61,-.045,0,3],[130,.28,-high*.85,-3],[173,.57,-high-lift,-6],
      [contact,.998,-lift,0],[306,1,-lift,0],[370,.96,-lift*.95,1],
      [432,.84,-high*.48-lift*.55,5],[495,.47,-high*.92-lift*.24,7],[567,.09,-high*.19,-2],[611,-.016,0,1],[duration,0,0,0]
    ];
    figure.animate(keys.map(([t,u,y,r])=>({translate:-travel*u+'px '+y+'px',rotate:(mage?r*.38:r)+'deg',
      offset:t/duration,easing:t===173?'cubic-bezier(.35,0,.8,1)':'linear'})),{duration,fill:'both'});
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
  if(!defend){
    for(let i=0;i<12;i++){
      const angle=i*2.4,distance=Math.min(field.width*.11,field.height*.32)*(1+i%3*.35);
      const spark=document.createElement('i');spark.className='strike-spark';
      spark.style.rotate=angle+'rad';layer.append(spark);
      spark.animate([{opacity:0,translate:'0 0'},{opacity:1,offset:.13},
        {opacity:0,translate:distance*Math.cos(angle)+'px '+distance*Math.sin(angle)+'px'}],
        {duration:235+i*6,delay:contact,fill:'both',easing:'ease-out'});
    }
  }
  later(contact,impact);
  for(const pt of targets)flash('',pt,49,15,'#ff9879',368);
  later(760,clear);
  later(660,()=>{for(const fn of restore.splice(0))fn();layer.querySelectorAll('.performer').forEach(n=>n.remove());});
}
