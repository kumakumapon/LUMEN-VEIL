// The torso atlas contains front, right and back views. Feet are solved from
// the planted contact point, so stride length is independent of frame rate.
export const crew=['noel','sena','ritz'];
export const views=['down','up','left','right','downRight','downLeft','upRight','upLeft'];
const compass=[3,4,0,5,2,7,1,6];
// Row order of the first four facings is shared with the fallback sheets.
export function turn(state,dx,dy,now,reduced=false){
  const at=state.at??=2;
  if(Math.hypot(dx,dy)>.001){
    const bearing=Math.atan2(dy,dx)*4/Math.PI;
    const drift=(bearing-(state.goal??at)+12)%8-4;
    if(Math.abs(drift)>.61)state.goal=(Math.round(bearing)+8)%8;
  }
  const goal=state.goal??at;
  const gap=(goal-at+8)%8;
  if(reduced)state.at=goal;
  else if(gap&&now>=(state.next??0)){
    const sign=gap===4?(at<4?1:-1):gap<4?1:-1;
    state.at=(at+sign+8)%8;
    state.next=now+29;
  }
  return compass[state.at??at];
}

export const frames=20;
export const cellW=128,cellH=192,ground=176;
export function foot(phase){
  const t=phase-Math.floor(phase);
  if(t<.5)return {forward:1-4*t,lift:0};
  const swing=(t-.5)*2;
  return {forward:-Math.cos(swing*Math.PI),lift:Math.sin(swing*Math.PI)**2};
}
function segment(c,a,b,r,palette){
  c.save();c.translate(...a);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2);
  const h=Math.hypot(b[1]-a[1],b[0]-a[0]);
  const tone=c.createLinearGradient(-r,0,r,0);
  tone.addColorStop(0,palette[0]);tone.addColorStop(.32,palette[1]);tone.addColorStop(1,palette[0]);
  c.strokeStyle='#1c1724';c.lineWidth=1;c.fillStyle=tone;
  c.beginPath();c.moveTo(-r,-2);c.quadraticCurveTo(0,-r*1.6,r,-2);
  c.lineTo(r*.73,h+2);c.quadraticCurveTo(0,h+r,-r*.73,h+2);c.closePath();c.fill();c.stroke();c.restore();
}
function draw(c,atlas,actor,dir,phase,moving,diagonal){
  const diagonalView=dir>=4;
  const side=dir===2||dir===3,back=dir===1||dir>=6;
  const projected=side?1:diagonalView?.68:0;
  const angle=phase*Math.PI*2,up=moving?Math.sin(angle)**2*3:0;
  const x=64+(!side&&moving?Math.sin(angle)*1.8:0),y=114-up;
  const leather=actor===1?['#15172c','#43527a']:['#201824','#705042'];
  const cloth=[['#131824','#434251'],['#704858','#ffe1c7'],['#251b24','#65443c']][actor];
  if(dir===2||dir===5||dir===7){c.translate(128,0);c.scale(-1,1);}
  for(const sign of [-1,1]){
    const {forward,lift}=moving?foot(phase+(sign===1?.5:0)):{forward:sign*.12,lift:0};
    const hip=[x+(side?sign*2:sign*7),y-3];
    const ankle=[64+(forward*29*projected+sign*9*(1-projected)),ground-6-lift*9+(side?0:(back?-1:1)*forward*5)];
    const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1],length=Math.hypot(dx,dy);
    const bend=Math.sqrt(Math.max(0,32.7**2-(length/2)**2));
    const knee=[hip[0]+dx/2+(projected*dy*bend/length+(1-projected)*sign*1.6),hip[1]+dy/2-(projected*dx*bend/length+(1-projected)*lift*6)];
    segment(c,hip,knee,actor===1?6:8.4,cloth);
    segment(c,knee,ankle,6.6,leather);
    c.save();c.translate(...knee);c.rotate(Math.atan2(knee[0]-ankle[0],ankle[1]-knee[1]));
    c.fillStyle='#271e25';c.fillRect(-7,-2,14,6);c.strokeStyle='#c89c56';c.strokeRect(-6.8,-2,13.6,5);
    c.fillStyle='#e2b764';c.fillRect(2,0,2,2);c.restore();
    c.save();c.translate(...ankle);c.rotate(side?lift*(-forward*.67+.17):-sign*.06);
    const toe=side?13:6;
    c.fillStyle=leather[0];c.strokeStyle='#110f1b';
    c.beginPath();c.moveTo(-5,-7);c.lineTo(4,-7);c.quadraticCurveTo(4,-1,toe-2,0);
    c.quadraticCurveTo(toe+1,0,toe,5);c.lineTo(-5,5);c.closePath();c.fill();c.stroke();
    c.fillStyle='#160f16';c.fillRect(-5,5,6,1.6);
    c.fillStyle='#be9157';c.fillRect(-5,4,toe+5,.7);
    c.strokeStyle='#ad895f';c.beginPath();c.moveTo(-4,-5);c.lineTo(4,-3);c.stroke();
    c.fillStyle='#c8a772';c.fillRect(-1,-5,2,2);
    c.fillStyle='#fff7ea44';c.fillRect(2,1,toe-3,1);c.restore();
  }
  const col=side?1:back?2:0,unit=atlas.width/1254;
  const srcY=[2,413,828][actor],base=[358,785,1185][actor];
  const center=col*418+[211,actor===2?237:216,204][col];
  const height=[405,413,415][actor];
  const scale=96/(base-srcY);
  // Retain a rigid upper body and a small counter-rotation against the hips.
  c.translate(x,y);c.rotate(moving?(side?.035:.0)+Math.sin(angle)*.025:0);
  if(diagonalView&&diagonal){
    const cx=(back?[151,151,159]:[176,179,188])[actor];
    const sy=[0,300,599][actor];
    const unit=diagonal.width/600;
    c.drawImage(diagonal,back?300*unit:0,sy*unit,300*unit,300*unit,-cx*.395,-99,118.5,118.5);
    return;
  }
  if(side){
    const length=actor===1?46:39;
    const swing=moving?Math.cos(angle-.58)*7:0;
    c.beginPath();c.moveTo(-9,-47);c.quadraticCurveTo(-24,-17,-length+swing,6+up);
    c.lineTo(-15+swing,15);c.lineTo(5,-14);c.closePath();
    c.fillStyle=['#243657','#6274ac','#164657'][actor];c.fill();c.strokeStyle='#ceb374';c.stroke();
  }
  const body=()=>c.drawImage(atlas,(center-188)*unit,srcY*unit,376*unit,height*unit,-188*scale,-96,376*scale,height*scale);
  if(!moving){body();return;}
  if(!side){
    // Separate the gloves and sleeves below the shoulders. Both hands
    // alternate in depth as weight transfers to the opposite boot.
    const edge=actor===1?23:20;
    c.save();c.beginPath();c.rect(-60,-110,120,66);c.rect(-edge,-44,edge*2,80);c.clip();body();c.restore();
    for(const sign of [-1,1]){
      c.save();c.translate(sign*edge,-45);
      const beat=sign*Math.cos(angle-.18);
      c.rotate(sign*(.045-.10*beat));
      c.translate(-sign*edge,45-3*beat);
      c.beginPath();c.rect(sign<0?-58:edge-1,-49,59-edge,85);c.clip();body();c.restore();
    }
    return;
  }
  // Cut the foreground sleeve at the shoulder. Coordinates in each 300px tile.
  const [sx,sy,hem,outline]=[
    [139,115,256,[[131,102],[151,107],[162,151],[152,160],[157,197],[151,204],[166,281],[144,292],[117,200],[111,184]]],
    [145,111,260,[[139,94],[155,102],[162,140],[173,161],[160,169],[175,224],[161,231],[170,290],[143,296],[140,231],[112,220],[128,163],[119,151]]],
    [155,119,249,[[144,104],[164,106],[174,167],[166,182],[177,280],[151,291],[142,186],[131,176]]]
  ][actor];
  const factor=scale*1254/900;
  const px=u=>(u+300-center*900/1254)*factor;
  const py=v=>(v+actor*300-srcY*900/1254)*factor-96;
  c.save();c.beginPath();c.rect(-80,-110,160,py(hem)+110);c.clip();body();c.restore();
  c.save();c.translate(px(sx),py(sy));
  c.rotate(-.34*Math.cos(angle-.12));c.translate(-px(sx),-py(sy));
  const sleeve=()=>{
    c.beginPath();for(const [u,v] of outline)c.lineTo(px(u),py(v));
    c.closePath();c.clip();body();
  };
  const elbow=py(sy+82);
  c.save();c.beginPath();c.rect(-70,-115,140,elbow+117);c.clip();sleeve();c.restore();
  c.translate(px(sx),elbow);c.rotate(-.14-.12*Math.cos(angle-.60));c.translate(-px(sx),-elbow);
  c.beginPath();c.rect(-70,elbow-2,140,80);c.clip();sleeve();c.restore();
  c.restore();
}
export function walkingSheet(atlas,actor,diagonal){
  const sheet=document.createElement('canvas');
  sheet.width=cellW*(frames+1);sheet.height=cellH*views.length;
  const c=sheet.getContext('2d');
  for(let row=0;row<views.length;row++)for(let i=0;i<=frames;i++){
    c.save();c.translate(i*cellW,row*cellH);
    draw(c,atlas,actor,row,i/frames,i!==frames,diagonal);c.restore();
  }
  return sheet;
}

// Shorten the first step across a reversal while the shoulders catch up.
export function pivotSpeed(state,x,y){
  if(!state||state.at===undefined||(!x&&!y))return 1;
  const angle=state.at*Math.PI/4;
  const dot=(x*Math.cos(angle)+y*Math.sin(angle))/Math.hypot(x,y);
  return dot<-.45?.28:dot<.25?.76:1;
}
