import {parseDistrict} from './districts.mjs';
// Only choices and commands are persisted. Health, initiative and victories
// are replayed from this immutable departure snapshot on import.
export const episodes=[
  ['硝子の天蓋','門衛オルカ',0,72,'1230','リッツ','灯台の階段、海まで続いてたんだ。門番が槍を引いたら、次は突きだよ。','割れた潜水帽を直す','門衛の紋を写す'],
  ['干上がった市場','緋鱗の渡し守',1,91,'20313','セナ','露店の日付は十二年前。なのに、パンはまだ温かい。町ごと一日の中に閉じ込められたのね。','パンを子供に分ける','窯の火を持っていく'],
  ['明日の郵便局','夜番の黒羽',2,111,'31203','ノエル','配達簿の最後の行に、僕の字で「ミラへ」。僕は何を届けに来たんだ？','配達簿を港へ送る','未配達の封を切る'],
  ['水底の振り子','深海王ルベウス',1,137,'01332','セナ','鐘を止めたら街の時間が動き出す。でも、十二年分の波が一度に来る。水門を開けて！','残った家を守る','屋根から鐘を外す'],
  ['雲を抜ける橋','時計喰い',2,110,'23103','リッツ','屋根が浮いてる！　あの晩、ミラが家を一軒ずつ飛空艇に改造したんだ。','家を船に繋ぐ','風に乗って先導する'],
  ['約束の回廊','逆さ時計の衛士',0,125,'30123','ノエル','思い出した。あの子の代わりに鐘番になるって、ここで僕が言った。返事を聞く前に、朝になった。','二人の背丈を刻む','約束の文字を削る'],
  ['朝焼けの階段','時告げの翼',2,152,'20133','セナ','鐘は人の名前を一つずつ燃やして朝を作る。最後に残った名前が、ミラ。','みんなの名を読む','鐘の鎖を断つ'],
  ['名前のない夜明け','鐘の化身アウラ',3,184,'132303','ノエル','ミラ、手を離して。今日からは、誰かが一人で朝を作らなくていい。','仲間と鐘を受け止める','三人で鐘を打ち返す']
].map(([place,enemy,art,hp,pattern,speaker,text,care,rush])=>({place,enemy,art,hp,pattern,speaker,text,care,rush}));

export const traits=[
 '槍の反撃を装甲破壊で止めよう',
 '硬化中は槌が倍の威力',
 '刺突を受けると共鳴を失う',
 '凪に大回復。装甲破壊で阻止',
 '鐘撃中は残響を吸収。セナで守ろう',
 '装甲は6。破壊後は威力が3倍',
 '連続の鐘撃は防御を貫く。装甲を破壊しよう',
 '半分で覚醒。鐘撃が連続する'
];
// A valve turns clockwise. Its linked neighbour moves in the opposite
// direction in the upper tower. All three dials must point north.
export function dials(id,path){
  if(![0,1].includes(id)||typeof path!=='string'||!/^[012]{0,36}$/.test(path))throw Error('針の記録が不正です');
  const a=id?[2,3,3]:[2,1,1];
  for(const key of path){
    if(!a.some(Boolean))throw Error('解錠済みです');
    const k=+key;
    a[k]=(a[k]+1)%4;
    if(k<2)a[k+1]=(a[k+1]+(id?3:1))%4;
  }
  return a;
}
export const tactics=['凪','刺突','硬化','鐘撃'];
export const cast=['ノエル','セナ','リッツ','三人'];
export function inheritance(state,progress,living){
  const kit=progress?.equipment;
  return {promise:living?.memory?.choice??null,chart:!!state?.flags?.chart,
    blades:['noel','sena','ritz'].filter((id,i)=>kit?.[id]&&kit[id].weapon!==['traveler','quill','wrench'][i]).length};
}
export function cleanLegacy({promise,chart,blades}){
  if(![null,'letter','harbor'].includes(promise)||typeof chart!=='boolean'||!Number.isInteger(blades)||blades<0||blades>3)throw Error('引き継ぎ記録が不正です');
  return {promise,chart,blades};
}
export function startBattle(i,pick,carry){
  const max=(carry.hard?33:45)+(carry.support??0)*3+carry.bottles+(pick?0:12)+(carry.promise==='harbor'?4:0);
  return {i,pick,max,hp:max,foe:episodes[i].hp+(carry.hard?38:0),limit:episodes[i].hp+(carry.hard?38:0),armor:i===5?6:4,charge:(carry.chart?1:0)+carry.ending+(carry.promise==='letter'?1:0),
    bonus:carry.blades+(pick?3:0),turn:0,last:-1,stun:false,path:''};
}
export function intent(s){
  const p=s.i===7&&s.foe<=s.limit/2?'33123':episodes[s.i].pattern;
  const type=Number(p[s.turn%p.length]);
  const power=[0,10,6,24][type]+(type?Math.floor(s.i/2):0);
  return {type,power};
}
export function strike(s,id){
  if(!s.hp||!s.foe||s.turn>=60||![0,1,2,3].includes(id)||id===s.last||(id===3&&s.charge<3))return null;
  const {type,power}=intent(s);
  const absorbed=s.i===4&&type===3&&id===3;
  const armor=s.armor-(absorbed?0:[1,0,2,6][id]);
  const broken=armor<=0;
  const base=[16,5,9,29][id]+s.bonus;
  const multiplier=s.stun?(s.i===5?3:2):s.i===1&&type===2&&id===2?2:1;
  const dealt=absorbed?0:type===2&&id===0&&!s.stun?3:base*multiplier;
  let foe=Math.max(0,s.foe-dealt);
  const heal=s.i===3&&type===0&&!broken&&foe>0?Math.min(25,s.limit-foe):0;
  foe+=heal;
  const block=id===1&&!(s.i===6&&type===3);
  const taken=broken||!foe?0:block?Math.floor(power*.15):power;
  const drained=taken>0&&type===1&&s.i===2;
  return {...s,hp:Math.max(0,Math.min(s.max,s.hp+(id===1?4:0))-taken),foe,
    armor:broken?(s.i===5?6:4):armor,stun:broken,turn:s.turn+1,last:id,charge:id===3||drained?0:Math.min(3,s.charge+1),
    absorbed,heal,drained,
    dealt,taken,path:s.path+id};
}
export function replayBattle(i,leg,carry){
  if(![0,1].includes(leg.pick)||typeof leg.path!=='string'||!/^[0-3]{0,60}$/.test(leg.path))throw Error('戦闘記録が不正です');
  let s=startBattle(i,leg.pick,{...carry,support:leg.support??0});
  for(const d of leg.path){
    s=strike(s,+d);
    if(!s)throw Error('戦闘を再現できません');
  }
  return s;
}
export function parseDawn({legs,answer,hard,locks,towns},carry){
  if(!Array.isArray(legs)||legs.length>episodes.length||![null,0,1].includes(answer)||typeof hard!=='boolean')throw Error('鐘楼の記録が不正です');
  if(answer!==null&&legs.length!==episodes.length)throw Error('未到達の終章です');
  if(!Array.isArray(locks)||locks.length!==2)throw Error('水門の記録が不正です');
  locks.forEach((path,i)=>{
    const closed=dials(i,path).some(Boolean);
    if((legs.length>2+4*i&&closed)||(path&&legs.length<2+4*i))throw Error('解錠記録が不正です');
  });
  if(towns!==undefined&&(!Array.isArray(towns)||towns.length!==2))throw Error('散策記録が不正です');
  const maps=towns?.map(parseDistrict);
  const bonuses=maps?.reduce((sum,m)=>sum+m.tasks.length,0)??0;
  return {hard,answer,locks,...(maps?{towns:maps}:{}),legs:legs.map(({pick,path,support},i)=>{
    if(support!==undefined&&(!Number.isInteger(support)||support<0||support>bonuses))throw Error('依頼報酬が不正です');
    const s=replayBattle(i,{pick,path,support},{...carry,hard});
    if((i<legs.length-1||answer!==null||(i===1&&locks[0])||(i===5&&locks[1]))&&s.foe)throw Error('未勝利の戦闘です');
    return support===undefined?{pick,path}:{pick,path,support};
  })};
}
