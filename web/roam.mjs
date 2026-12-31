import {assetUrl} from './asset-url.mjs';
import {walkingSheet,crew,frames,turn,views,pivotSpeed} from './stride.mjs';
import {districts,destination,districtId,signalOrder,inspect,hint,clearPath,pathTo} from './districts.mjs';
import {citizens,atmosphere} from './street-life.mjs';
import {stick} from '../src/gamepad.ts';

const cue=name=>window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name}}));
const images=new Map(),sheets=new Map();
function image(file){
  if(!images.has(file)){
    const img=new Image();img.src=assetUrl(file);images.set(file,img);
  }
  return images.get(file);
}
function figure(id){
  const atlas=image('field/rig.webp');
  const diagonal=image('field/diagonal.webp');
  if(!diagonal.complete||!atlas.complete||!atlas.naturalWidth)return null;
  if(!sheets.has(id))sheets.set(id,walkingSheet(atlas,crew.indexOf(id),diagonal.naturalWidth?diagonal:null));
  return sheets.get(id);
}
export function roam({root,chapter,comment,d,save,close,advance,button,place,warning}){
  const reduced=document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.innerHTML=`<div class="district"><div class="loc"><strong></strong><div></div></div>
    <div class="viewport"><div class="promenade"><canvas width="1254" height="627"></canvas></div></div>
    <div class="logbook"><div><small></small><p></p></div><nav></nav><output></output></div></div>`;
  const q=x=>root.querySelector(x);
  const area=q('.district'),view=q('.viewport'),map=q('.promenade'),canvas=q('canvas'),c=canvas.getContext('2d');
  const life=new AbortController(),keys=new Set();
  let heading={},people=[],elapsed=0,passer;
  let sites,labels,route=[],target=-1,nearest=-1,moved=false,prev=0,face=0,total=0,modal=null;
  let scale=1,x=d.x,y=d.y;
  const persist=()=>{d.x=Math.round(x);d.y=Math.round(y);save();};
  const exit=fn=>{persist();life.abort();fn();};
  const back=()=>exit(close),go=()=>exit(advance);
  const openMenu=()=>{
    dialog('街の地図','現在地　'+districts[districtId(chapter,d.room)][0]+'　／　行き先まで自動で歩く',sites.map(([name],k)=>[(k>=6?'→ ':d.seen.includes(d.room*7+k)?"✓ ":"")+name,()=>walk(k)]));
  };
  button(q('.loc div'),'地図　M',openMenu);
  button(q('.loc div'),'戻る',back);
  const talk=button(q('nav'),'調べる',investigate);
  const onward=button(q('nav'),place==='帰港後'?'結末へ　›':'物語へ　›',go);onward.className='to-story';onward.title=place;
  q('output').textContent=warning();
  function describe(){
    q('small').textContent='発見 '+d.seen.length+'/24　✦ 依頼 '+(d.tasks.length+Number(d.delivery!==null))+'/4　　'+place;
    q('p').textContent=hint(d,chapter);
    labels.forEach((label,k)=>{
      const signal=d.room===3&&k>=1&&k<=3;
      const lit=signal&&signalOrder[chapter].indexOf(k)<d.lights;
      label.classList.toggle('read',!signal&&k<6&&d.seen.includes(d.room*7+k));
      label.classList.toggle('lit',lit);
      if(signal)label.textContent=(lit?'● ':'○ ')+sites[k][0];
    });
  }
  function dismiss(){
    for(const child of area.children)child.inert=false;
    if(modal)modal.remove();modal=null;keys.clear();describe();area.focus({preventScroll:true});
  }
  function dialog(title,text,actions=[]){
    keys.clear();route=[];target=-1;
    if(modal)modal.remove();
    modal=document.createElement('div');modal.className='town-dialog';
    modal.innerHTML='<section><h3></h3><p></p><div></div></section>';
    modal.querySelector('h3').textContent=title;modal.querySelector('p').textContent=text;
    const row=modal.querySelector('section div');
    for(const [name,cb] of actions)button(row,name,()=>{dismiss();cb();});
    button(row,'閉じる',dismiss);
    for(const child of area.children)child.inert=true;
    area.append(modal);modal.querySelector('button').focus();
  }
  function investigate(){
    if(nearest>=0)interact(nearest);
    else if(passer)dialog('街の声',passer.line);
  }
  function interact(k){
    if(k<0)return;
    const info=inspect(d,chapter,k);
    if(!d.room&&k===5&&comment)info.line=comment;
    if(info.gate){
      d.room=destination(d.room,k);
      const [,,a,b]=districts[districtId(chapter,d.room)][1][k];
      x=a+(a<620?105:-105);y=b+24;
      cue('current');load();persist();return;
    }
    persist();describe();cue(info.gift&&d.room===3?(chapter?'ferry':'whale'):info.gift?'rescue':'confirm');
    if(info.choice){
      const choices=chapter?['花束を積む','屋根を積む']:['子鯨に届ける','観測士に届ける'];
      dialog(info.name,info.line,choices.map((label,i)=>[label,()=>{
        d.delivery=i;persist();describe();cue('rescue');
        dialog(info.name,inspect(d,chapter,k).line+'\n✦ 街の便りが旅の結末に加わった。');
      }]));
    }else if(info.lock){
      const correct=chapter?'52':'37';
      const answers=(chapter?['25','52','57']:['73','35','37']).map(key=>[key,()=>{
        if(key!==correct){cue('fail');dialog(info.name,'錠が戻った。記録を読み直してみよう。',[['もう一度',()=>interact(k)]]);return;}
        if(!d.tasks.includes(1))d.tasks.push(1);
        persist();describe();cue('rescue');dialog('金庫を開いた',chapter?'星銀の栞。仲間の最大耐久 ＋3。':'硝子の切手。仲間の最大耐久 ＋3。');
      }]);
      dialog(info.name,info.line+'\n'+(d.seen.includes(1)?(chapter?'鐘 5':'潮 3'):'？')+'　'+(d.seen.includes(chapter?10:11)?(chapter?'月 2':'灯 7'):'？'),answers);
    }else dialog(info.name,info.line);
  }
  function walk(k){
    area.focus({preventScroll:true});
    const [,,a,b]=sites[k];target=k;
    route=pathTo(sites,{x,y},{x:a,y:b+44});
    if(!route.length){target=-1;if(Math.hypot(x-a,y-b)<98)interact(k);}
  }
  function load(){
    const id=districtId(chapter,d.room);
    const [name,list]=districts[id];sites=list;heading={};passer=null;people=citizens(sites,id);
    q('.loc strong').textContent=name;
    map.style.backgroundImage='url("'+assetUrl('field/promenade-'+[0,2,1,3,4,5,6,7][id]+'.webp')+'")';
    map.querySelectorAll('button').forEach(n=>n.remove());
    labels=list.map(([title,art,a,b],k)=>{
      const label=button(map,title,()=>walk(k));
      label.style.left=a/12.54+'%';label.style.top=(b-(art==='gate'?26:110))/6.27+'%';
      label.dataset.site=k;label.className=art==='gate'?'portal':'landmark';return label;
    });
    if(!clearPath(sites,x,y)){x=624;y=504;}
    face=0;route=[];target=-1;nearest=-1;describe();layout();
  }
  function layout(){
    const width=view.clientWidth,height=view.clientHeight;
    scale=Math.max(width/1254,Math.min(height/627,1.5));
    if(width<620)scale=Math.max(scale,.84);
    else scale=Math.max(.6,Math.min(scale,height/450));
    map.style.width=1254*scale+'px';map.style.height=627*scale+'px';
  }
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function center(){
    const axis=(w,size,pos)=>w>size?(w-size)/2:clamp(w/2-pos*scale,w-size,0);
    view.scrollLeft=view.scrollTop=0;
    // Keep the interactive strip visible on wide, short windows.
    const cameraY=view.clientHeight>=440*scale?330:y-65;
    map.style.transform='translate('+Math.round(axis(view.clientWidth,1254*scale,x))+'px,'+Math.round(axis(view.clientHeight,627*scale,cameraY))+'px)';
  }
  function drawActor(art,a,b,frame=frames,direction=0,citizen=false){
    c.fillStyle='#08152966';c.beginPath();c.ellipse(a,b,22,6,0,0,7);c.fill();
    if(crew.includes(art)){
      const sh=figure(art);
      if(sh)c.drawImage(sh,frame*128,direction*192,128,192,a-34,b-93.5,68,102);
      else if(image('field/rig.webp').complete){
        const fallback=image('sprites/'+art+'.webp');
        if(fallback.naturalWidth)c.drawImage(fallback,0,(direction<4?direction:0)*384,256,352,a-34,b-93.5,68,93.5);
      }
    }else if(['navigator','merchant','scholar'].includes(art)){
      const im=image('sprites/'+art+'.webp');
      if(im.naturalWidth){
        const row=direction<4?direction:[3,2,3,2][direction-4];
        const w=citizen?84:102;
        c.drawImage(im,(frame%4)*256,row*384,256,352,a-w/2,b-1.32*w,w,1.37*w);
      }
    }else{
      const im=image('field/'+art+'.webp');
      if(im.naturalWidth){
        const ratio=Math.min(94/im.naturalWidth,88/im.naturalHeight);
        const w=im.naturalWidth*ratio,h=im.naturalHeight*ratio;
        c.drawImage(im,a-w/2,b-h,w,h);
      }
    }
  }
  function animate(now){
    if(!area.isConnected||life.signal.aborted){life.abort();return;}
    const seconds=Math.min(.05,(now-(prev||now))/1000);prev=now;
    let dx=0,dy=0;
    if(!modal&&!document.hidden){
      const held=(a,b)=>Number(keys.has(a)||keys.has(b));
      let u=held('d','arrowright')-held('a','arrowleft')+stick.x;
      let v=held('s','arrowdown')-held('w','arrowup')+stick.y;
      if(u||v){route=[];target=-1;}
      if(route.length){u=route[0].x-x;v=route[0].y-y;}
      const len=Math.hypot(u,v);
      if(len){
        const time=seconds*(reduced?1:pivotSpeed(heading,u,v));
        const stride=route.length?Math.min(len,time*278):Math.min(1,len)*time*248;
        dx=u*stride/len;dy=v*stride/len;
        if(!clearPath(sites,x+dx,y+dy)){
          if(clearPath(sites,x+dx,y))dy=0;
          else if(clearPath(sites,x,y+dy))dx=0;
          else dx=dy=0;
          route=[];target=-1;
        }
        x+=dx;y+=dy;

        if(route.length&&len<=stride+.001)route.shift();
      }
      if(!route.length&&target>=0){
        const k=target;target=-1;interact(k);
      }
    }
    const delta=Math.hypot(dx,dy);
    if(delta){
      moved=true;
      if(Math.floor(total/31)!==Math.floor((total+delta)/31))cue(d.room?'step':'metalStep');
      total+=delta;
    }else if(moved){persist();moved=false;}
    face=turn(heading,dx,dy,now,reduced);
    canvas.dataset.direction=views[face];
    const dt=reduced||modal||document.hidden?0:seconds;
    elapsed+=dt;
    for(const p of people)p.update(dt,now,d,chapter);
    passer=people.find(p=>Math.hypot(p.x-x,p.y-y)<74);
    center();
    const nearestDist=sites.map(([,art,a,b])=>Math.hypot(x-a,y-b));
    const min=Math.min(...nearestDist);
    nearest=min<93?nearestDist.indexOf(min):-1;
    labels.forEach((label,i)=>{
      if(i<6&&!(d.room===3&&i>=1&&i<=3))label.classList.toggle('distant',nearestDist[i]>335&&d.seen.includes(d.room*7+i));
    });
    talk.disabled=nearest<0&&!passer;
    const action=nearest<0?(passer?'街の声　E':'調べる　E'):sites[nearest][0];
    if(talk.textContent!==action)talk.textContent=action;
    canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y);
    c.clearRect(0,0,1254,627);
    const actors=sites.filter(s=>s[1]!=='gate').map(([,art,a,b])=>[art,a,b]);
    atmosphere(c,districtId(chapter,d.room),elapsed,d,chapter,sites);
    for(const p of people)actors.push([p.art,p.x,p.y,p.frame,p.face,true]);
    actors.push(['noel',x,y,delta&&!reduced?Math.floor(total/62*frames)%frames:frames,face]);
    actors.sort((a,b)=>a[2]-b[2]).forEach(actor=>{
      c.globalAlpha=actor[5]&&Math.hypot(x-actor[1],y-actor[2])<49?.36:1;
      drawActor(...actor);
    });
    c.globalAlpha=1;
    requestAnimationFrame(animate);
  }
  canvas.onclick=e=>{
    if(modal)return;
    const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left)/scale,b=(e.clientY-r.top)/scale;
    const k=sites.findIndex(([,,sx,sy])=>Math.abs(a-sx)<43&&b>sy-95&&b<sy+16);
    const person=people.find(p=>Math.abs(p.x-a)<30&&b>p.y-83&&b<p.y+5);
    if(k>=0)walk(k);
    else if(person)dialog('街の声',person.line);
    else {target=-1;route=pathTo(sites,{x,y},{x:a,y:b});}
  };
  area.tabIndex=-1;
  area.handleKey=(k,repeat)=>{
    if(modal){
      if(k==='escape')dismiss();
      else if(k.startsWith('arrow')){
        const options=[...modal.querySelectorAll('button')],delta=['arrowleft','arrowup'].includes(k)?-1:1;
        options[(options.indexOf(document.activeElement)+options.length+delta)%options.length].focus();
      }else if(!repeat&&['enter','e',' '].includes(k))document.activeElement.click();
      return;
    }
    if(['a','s','d','w','arrowleft','arrowright','arrowup','arrowdown'].includes(k))keys.add(k);
    if(repeat)return;
    if(k==='escape')back();
    if(k==='e'||k===' '||k==='enter')investigate();
    if(k==='m')openMenu();
    if(k==='f')go();
  };
  const opts={signal:life.signal};
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),opts);
  window.addEventListener('blur',()=>keys.clear(),opts);
  window.addEventListener('resize',layout,opts);
  window.addEventListener('pagehide',persist,opts);
  root.scrollTop=0;load();area.focus({preventScroll:true});requestAnimationFrame(animate);
}
