import {cleanLegacy,parseDawn} from './dawn-model.mjs';
export const seas=[
 ['漂流郵便局','リッツ「雲の底に海がある。ほら、浮いてるのは……うちの郵便箱だ！」','S...*','.##..','..C..','.#.#.','....E'],
 ['硝子の浅瀬','セナ「波が引くたび、瓶が鳴る。ひとつずつ違う音。誰か、曲を書いたのかな」','*..#E','.#C..','...#.','C#...','S..#.'],
 ['海鳴りの門','ノエル「海竜の声に、三度ずつ返事をする音が混じってる。ミラの合図だ」','E..#*','.#..V','..#..','.#C#.','....S'],
 ['沈んだ鐘楼','セナ「この下に町があった。瓶に残されたのは、朝を知らせる鐘の音だよ」','..V.E','.#.#.','*C.C.','.#.#.','..S..'],
 ['東の窓','ミラ「塔の灯はもう消える。でも、あなたの船からなら、きっと港まで届く」','*.V.E','.###.','C...V','.#.#.','S...C']
].map(([name,line,...rows])=>({name,line,map:rows.join('')}));
export const gear=['鉄の船腹','双刃の銛'];
export const adjacent=(a,b)=>Math.abs(a%5-b%5)+Math.abs(Math.floor(a/5)-Math.floor(b/5))===1;
export function launch(stage,g){
  const map=seas[stage].map;
  return {stage,g,pos:map.indexOf('S'),hp:g?3:8,turn:0,found:false,arrived:false,
    enemies:[...map].flatMap((type,pos)=>'CV'.includes(type)?[{type,pos,hp:type==='C'?2:3}]:[])};
}
export function danger(s,pos){
  return s.enemies.filter(e=>e.type==='C'?s.turn%2===0&&adjacent(pos,e.pos):
    s.turn%2===1&&(pos%5===e.pos%5||Math.floor(pos/5)===Math.floor(e.pos/5))).length;
}
export function step(s,d){
  if(!s.hp||s.arrived||s.turn>=100)return null;
  // The crew can spend one protected turn per crossing on emergency repairs.
  if(d===5){
    if(s.repaired||s.hp===(s.g?3:8))return null;
    return {...s,turn:s.turn+1,damage:0,hp:Math.min(s.g?3:8,s.hp+2),repaired:true};
  }
  const at=s.pos+[-5,1,5,-1,0][d],tile=seas[s.stage].map[at];
  if(!tile||tile==='#'||(d!==4&&!adjacent(s.pos,at))||(tile==='E'&&s.enemies.length))return null;
  const hit=s.enemies.find(e=>e.pos===at);
  const enemies=s.enemies.map(e=>e===hit?{...e,hp:e.hp-1-s.g}:e).filter(e=>e.hp>0);
  const pos=hit?s.pos:at;
  const damage=danger({...s,enemies},pos);
  return {...s,enemies,pos,turn:s.turn+1,damage,hp:Math.max(0,s.hp-damage),
    found:s.found||tile==='*',arrived:tile==='E'};
}
export function voyage(i,{g,path}){
  if(![0,1].includes(g)||(!i&&g)||typeof path!=='string'||!/^[0-5]{0,100}$/.test(path))throw Error('不正な航海記録');
  let s=launch(i,g);
  for(const d of path){
    s=step(s,+d);
    if(!s)throw Error('航路を再現できません');
  }
  return s;
}
export const startTide=()=>({stage:0,legs:[{g:0,path:''}],ending:null});
export function parseTide({legs,ending,legacy,dawn}){
  if(!Array.isArray(legs)||!legs.length||legs.length>seas.length||![null,0,1].includes(ending)||
     (ending!==null&&legs.length!==seas.length))throw Error('第一章の記録が不正です');
  const stage=legs.length-1;
  const data={stage,ending,legs:legs.map(({g,path},i)=>{
    if(!voyage(i,{g,path}).arrived&&(i<stage||ending!==null))throw Error('未到達の海域です');
    return {g,path};
  })};
  if(legacy!==undefined)data.legacy=cleanLegacy(legacy);
  if(dawn!==undefined){
    if(!data.legacy||ending===null)throw Error('第一章を完了してください');
    const bottles=data.legs.filter((l,i)=>voyage(i,l).found).length;
    data.dawn=parseDawn(dawn,{...data.legacy,ending,bottles});
  }
  return data;
}
