import {pathTo,signalOrder,clearPath} from './districts.mjs';
import {turn} from './stride.mjs';

const lines=[
  ['今日は水時計の針が逆だよ。','ユイが鍵を探してたよ。'],
  ['配達の時間だ。昨日の分からね。','海月が光ると、手紙が来るよ。'],
  ['風車の羽根、誰か見なかった？','そろそろ雲の橋が開く頃だ。'],
  ['月が二つ。今夜は潮が高いね。','花びらが墓標まで飛んでいくよ。'],
  ['焼きたての匂いが待ち遠しいな。','窯のそばに手帳があったよ。'],
  ['夜勤明けはいつもここで鯨を待つ。','信号の光が沖まで届くといいね。'],
  ['今日は霧が濃い。船がまだ見えない。','灯りの順なら机の規則を読んで。'],
  ['あの席、船が着くまで空けておこう。','今夜のお祭りは、みんなが揃ってから。']
];
const after=[
 ['子鯨、パンをくわえて泳いでる！','夜勤の交代に焼きたてが届いたよ。'],
 ['船から花の香りがするね。','今夜は雨漏りの心配がないね。']
];
export function citizens(sites,id){
  const locals=['navigator','merchant','scholar'].filter(art=>!sites.some(s=>s[1]===art));
  return [0,1].map(i=>{
    const stops=i?[5,1,3,0]:[2,4,0,1];
    const points=stops.map(k=>{
      const [,,x,y]=sites[k];
      const candidates=[82,-82,122,-122].map(dx=>({x:x+dx,y:y+14}));
      if(i)candidates.reverse();
      return candidates.find(p=>clearPath(sites,p.x,p.y)&&sites.every(([,,a,b])=>Math.hypot(p.x-a,p.y-b)>72))
        ??{x,y:y+30};
    });
    const routes=points.map((p,k)=>pathTo(sites,p,points[(k+1)%points.length]));
    const person={...points[0],art:locals[(i+id)%locals.length],face:0,frame:0};
    const state={};
    let index=0,step=0,wait=.7+i*2,distance=0;
    person.update=(dt,now,d,chapter)=>{
      person.line=d.delivery!==null&&i===0?after[chapter][d.delivery]:lines[id][i];
      if(!dt)return;
      if(wait>0){
        wait-=dt;person.frame=0;person.face=turn(state,points[index].x<sites[stops[index]][2]?1:-1,0,now);return;
      }
      const point=routes[index][step];
      if(!point){index=(index+1)%routes.length;step=0;wait=2+(index+i)%3;return;}
      const dx=point.x-person.x,dy=point.y-person.y;
      const len=Math.hypot(dx,dy),stride=Math.min(len,dt*(i?64:53));
      if(len>0){
        person.x+=dx*stride/len;person.y+=dy*stride/len;distance+=stride;
        person.face=turn(state,dx,dy,now);
        person.frame=[0,1,0,2][Math.floor(distance/11)%4];
      }
      if(stride===len)step++;
    };
    return person;
  });
}
export function atmosphere(c,id,t,d,chapter,sites){
  const warm=id===7||id===6||id===2;
  const glow=(x,y,r,rgb)=>{
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'rgba('+rgb+',.58)');light.addColorStop(1,'rgba('+rgb+',0)');
    c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
  };
  if(d.room===3)for(const k of signalOrder[chapter].slice(0,d.lights)){
    const [,,x,y]=sites[k];
    glow(x,y-51,55+5*Math.sin(t*3+k),'255,204,99');
    c.strokeStyle='#ffeb9e';c.beginPath();c.ellipse(x,y,41,11,0,0,Math.PI*2);c.stroke();
  }
  if(id===4||id===7){
    const lamps=id===4?[[91,94],[486,63],[917,31],[1147,46]]:[[102,143],[422,128],[775,114],[1097,149]];
    for(const [x,y] of lamps){
      const pulse=Math.sin(t*1.7+x)*4;
      glow(x,y,44+pulse,'255,174,56');
      for(let i=0;i<11;i++){
        c.fillStyle='rgba(255,204,106,'+(.19-i*.015)+')';
        c.fillRect(x-13+Math.sin(t*2+i)*8,288+i*18,19+Math.sin(i*5+t)*11,2);
      }
    }
  }
  if(id===6||id===4){
    for(let i=0;i<9;i++){
      const age=(i/9+t*.27)%1;
      c.fillStyle='rgba(255,251,232,'+(.14*(1-age))+')';
      c.beginPath();c.arc((id===4?869:111)+Math.sin(age*7)*8+age*15,(id===4?159:135)-age*100,5+age*12,0,7);c.fill();
    }
  }
  for(let i=0;i<32;i++){
    const x=(i*131+t*(warm?25:12))%1254,y=((i*87+(warm?18:-21)*t)%627+627)%627;
    c.beginPath();
    if(warm){c.fillStyle='#ffe0d1bc';c.ellipse(x,y,3,1.4,t+i,0,7);c.fill();}
    else{c.strokeStyle='#cefaff85';c.arc(x+6*Math.sin(i+t),y,1+i%4*.6,0,5.7);c.stroke();}
  }
}
