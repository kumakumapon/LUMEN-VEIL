// Each entry is a small self-contained voyage. Wind changes after each move.
// S ship, E island, * rescue, + fuel, # rock, ~ thunder, @ paired currents.
export const acts=['海図にない村','十三時の鐘','夜明けの郵便局'];
export const crew=[
  ['リッツ','補助タンク','出発時の燃料を 3 増やす'],
  ['セナ','避雷の綴り','雷雲の追加消費を無効にする'],
  ['ノエル','逆風帆','向かい風でも消費は 1'],
];
export const winds=['北','東','南','西'];
export const arrows=['↑','→','↓','←'];
export const routes=[
  ['白い帆の子','1111',[
    '.......','..*....','S...1.E','.......','.......'],
    'ノエル','最初の配達先が、地図から消えた。だけど、雲の下で誰かが白い布を振ってる。','帆縫いのハル','母さんの帆を切ったんだ。ここにいるって、伝えたくて。','灯台には、島の数より一つ多い郵便受けがあった。最後の一つには、子どもの字で「きのう」と書いてある。'],
  ['西風の切手','3112',[
    '...#..E','.*.#...','.#.1.#.','...#.+.','S..#...'],
    'セナ','白い帆を見たのは、私だけじゃなかった。切手の裏にも描いてある。消印は、明日の日付です。','版画師のスイ','うちで刷った最後の切手だよ。百枚目にだけ、小さな鳥を彫ったの。','明日の日付を追ってコンパスを回すと、針は北を通り越し、真下を指した。'],
  ['真下の空','2101',[
    'S..#..*','##...#.','..1#.+.','.#...##','...#..E'],
    'リッツ','浮力弁を閉じるよ。真下の空へ潜るなんて、整備学校で一番最初に禁止されたやつだ。','気球乗りのダン','雲の下には、落とした物が全部、浮いてるんだ。あの日、手を離した風船まで。','雲の底で、宛名のない封筒が舟のように浮いていた。どの一通にも同じ小さな歯車が入っている。'],
  ['双子の岬','0231',[
    '1..#..E','.#...#.','+..#..2','##.#.##','S..*...'],
    'セナ','二つの岬の灯を順に点けると、手紙を運んでいた頃の空路が蘇るそうです。','灯油売りのナギ','二番灯を点けてたのは私の姉。名前が消えた日も、灯だけは遅れなかった。','遠い二つの灯が重なった。足元の雲がほどけ、巨大な時計塔が姿を現す。針は十三を指していた。'],
  ['雷を食べる塔','1120',[
    '..*..#.','.#~#.~.','S.~1.~E','.#~#.~.','...+...'],
    'リッツ','雷は一手ごとに強くなったり弱くなったりする。光ってる時に飛び込むなら、セナに頼もう。','電信士のルウ','塔が鳴るたび、一人ずつ呼び出される。最後に聞いた名前は、ノエルだったよ。','塔の電信機が鳴る。「ノエル。十二年前のお忘れ物をお預かりしています」'],
  ['忘れ物係','3032',[
    'S.~..#2','.#.#.~.','.#*#.#.','1.~.+#.','..#~..E'],
    'ノエル','十二年前の俺が預けたのは、この鞄だ。じゃあ、今、俺が肩に掛けてるのは何だ？','鞄職人のトマ','取っ手の裏を見てごらん。縫い目が一つずつ、日付になってるだろう。','古い鞄の底に、歯の抜けたオルゴールがあった。封筒の歯車が、ひとつ、またひとつと収まる。'],
  ['裏返る風','2310',[
    'S..#.@.','.#~#.#.','1#.#~#E','.#.#.2.','@..#*+.'],
    'セナ','あの渦の向こうに、もう一つの渦が見えます。入ると対の渦まで一息で渡れそう。','機関士のイオ','十三時は、時計の中にしかない時間。塔の向こうは、まだ昨日のままだ。','渦を抜けた瞬間、三人の影が四つに増えた。小さな影が、ノエルの鞄を引っ張る。'],
  ['影の差出人','3210',[
    '1#..~.E','.#~##.#','.@.*#2.','~##.#~.','S.+.#.@'],
    'ノエル','俺はあいつを知ってる。名前を聞きそびれたまま、毎日、一緒に帰ってた。','影絵師のロカ','影が四つ？　いいや、五つだ。君だって誰かの影かもしれないよ。','小さな影が鞄を開き、オルゴールのぜんまいを巻く。音の代わりに、少女の声がした。「手紙、まだ持ってる？」'],
  ['少女の配達簿','1003',[
    '..2#.*.','.#~#.#.','S#...#E','.#.#~#.','1..#+.3'],
    'セナ','少女の声で読み上げた宛先が、私の帳面に浮かんでくる。これ、忘鐘が消した人たちの住所です。','郵便屋のキリ','帳面の余白には何も書かないで。そこは、まだ帰っていない人の席だから。','帳面の最後の行だけ、ノエルの字だった。「明日のぼくへ。あの子の名前を、絶対に聞くこと」'],
  ['星を渡す橋','3312',[
    'S.~#2.@','.#.#.#.','1#*~.#3','.#.#.#.','@.+#..E'],
    'リッツ','オルゴール、あと一枚だけ歯車が足りない。あたしの時計から外すよ。時間なら、また合わせればいい。','時計師のベル','動かない時計も、家族が帰るたびに巻いてきた。今朝やっと、一秒進んだよ。','曲が終わると、雲の中に木の扉が立っていた。取っ手には、欠けた琺瑯の札。「夜明けの郵便局」'],
  ['最後の集荷','2103',[
    '2..#..3','~#@#~#.','.#.+.#.','.#~#@#~','S.1#*.E'],
    'ノエル','扉の内側に、背くらべの傷がある。毎年、少し高い方が俺だった。最後の年だけ、追い越された。','届け人のアサ','あの子から、あなたに伝言。背を伸ばそうと、つま先で立ったの、見てたって。','少女が窓口の向こうで笑った。「十二年もかけて、一通だけ？」　ノエルは空になった鞄を逆さに振った。'],
  ['明日のぼくへ','0321',[
    'S#2.~.E','.#.#~#.','1~*#..3','.#.#.#.','@.+#@..'],
    'ノエル','十二年前の俺へ。名前を聞くのが遅くなった。でも、今度こそ、返事を持って帰る。','窓口係のユネ','ユネ。それが、わたしの名前。……ね、今度は、きみの名前も聞かせて。','夜明けの郵便局には、まだ一枚、白い切手が残っていた。'],
].map(([title,wind,rows,speaker,intro,person,voice,arrival],id)=>({
  id,title,act:Math.floor(id/4),wind,rows,cells:rows.join(''),speaker,intro,person,voice,arrival,
  count:rows.join('').match(/[123]/g).length,
  fuel:[13,22,25,32,20,34,25,30,42,25,45,31][id]
}));

export function launch(id, pilot=0, route=routes[id]) {
  return {id,pilot,...(route===routes[id]?{}:{route}),pos:route.cells.indexOf('S'),fuel:route.fuel+(pilot===0?3:0),turn:0,lights:0,saved:false,refuel:false,arrived:false};
}
export function inspect(s,dir){
  const r=s.route??routes[s.id];
  const at=s.pos+[-7,1,7,-1][dir];
  if(s.arrived||!Number.isInteger(at)||at<0||at>=35||Math.abs(at%7-s.pos%7)>1||r.cells[at]==='#')return null;
  const cell=r.cells[at];
  const wind=Number(r.wind[s.turn%4]);
  const strike=cell==='~' && s.turn%2===0 && s.pilot!==1;
  const cost=(wind===dir?1:(dir+2)%4===wind?s.pilot===2?1:3:2)+(strike?4:0);
  const locked=cell==='E'&&s.lights!==r.count;
  const dest=cell==='@'?r.cells.indexOf('@',at+1)<0?r.cells.indexOf('@'):r.cells.lastIndexOf('@'):at;
  return {at,dir,cell,wind,cost,locked,dest,strike};
}
export function fly(s,dir){
  const m=inspect(s,dir);
  if(!m||m.locked||m.cost>s.fuel)return null;
  return {...s,pos:m.dest,turn:s.turn+1,fuel:s.fuel-m.cost+(m.cell==='+'&&!s.refuel?6:0),
    lights:s.lights+(m.cell===String(s.lights+1)?1:0),refuel:s.refuel||m.cell==='+',
    saved:s.saved||m.cell==='*',arrived:m.cell==='E'};
}
export function replay(id,pilot,path,route){
  let s=launch(id,pilot,route);
  for(const d of path){
    s=fly(s,Number(d));
    if(!s)return null;
  }
  return s;
}

// Save decisions, never trust cached coordinates or fuel from a prior session.
export function freshLog(chart=false){
  return {chart,levels:[],id:0,pilot:0,path:'',choices:[],complete:false};
}
export function restore(raw){
  const data=JSON.parse(raw);
  const validPilot=n=>Number.isInteger(n)&&n>=0&&n<3;
  if(!data||!Array.isArray(data.levels)||data.levels.length>routes.length||
    !Number.isInteger(data.id)||!routes[data.id]||data.id>data.levels.length||
    !validPilot(data.pilot)||typeof data.path!=='string'||!/^[0123]{0,60}$/.test(data.path)||
    !replay(data.id,data.pilot,data.path)||!Array.isArray(data.choices)||data.choices.length>3||
    !data.choices.every(c=>c===0||c===1||c===null))throw Error('航海記録を読み込めません');
  const levels=data.levels.map(l=>{
    if(typeof l.saved!=='boolean'||!Number.isInteger(l.best)||l.best<1||l.best>60)throw Error('不正な航海記録');
    return {saved:l.saved,best:l.best};
  });
  return {levels,chart:data.chart===true,id:data.id,pilot:data.pilot,path:data.path,
    choices:data.choices,complete:data.complete===true&&levels.length===12};
}
export function land(log,s){
  if(!s.arrived||s.id!==log.id)return;
  const last=log.levels[s.id];
  log.levels[s.id]={saved:s.saved||!!last?.saved,best:Math.min(s.turn,last?.best??Infinity)};
}

// Search in turn order. At the same wind phase, an earlier visit with
// at least as much fuel dominates all later paths with the same inventory.
export function course(start,rescue=false){
  const queue=[[start,'']],seen=new Map();
  for(const [s,path] of queue){
    if(s.arrived){
      if(!rescue||s.saved)return path;
      continue;
    }
    const key=[s.pos,s.turn%4,s.lights,s.saved,s.refuel].join('/');
    if((seen.get(key)??-1)>=s.fuel)continue;
    seen.set(key,s.fuel);
    for(let d=0;d<4;d++){
      const step=fly(s,d);
      if(step)queue.push([step,path+d]);
    }
  }
  return null;
}

// A local calendar date is the only input. Shuffle a fixed inventory, then
// solve with the assigned helm before publishing the day's rescue target.
export function express(date){
  let seed=Number(date.replaceAll('-',''));
  function random(n){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return Math.floor(seed/4294967296*n);
  }
  const pilot=random(3),act=random(3);
  for(let attempt=0;attempt<48;attempt++){
    const tiles=[...'S12E*+@@~~~#######'.padEnd(35,'.')];
    for(let i=tiles.length-1;i>0;i--){
      const j=random(i+1);
      [tiles[i],tiles[j]]=[tiles[j],tiles[i]];
    }
    const wind=Array.from({length:4},()=>random(4)).join('');
    const route={id:12,act,wind,cells:tiles.join(''),title:'日替わり速達便',count:2,
      fuel:36,person:'空の郵便屋',voice:'今日の便、まだ間に合う？'};
    const path=course(launch(12,pilot,route),true);
    if(!path||path.length<10)continue;
    const spare=replay(12,pilot,path,route).fuel;
    // Refuelling may happen late, so keep the original tank if it was needed.
    route.fuel-=Math.max(0,spare-2);
    if(!replay(12,pilot,path,route))route.fuel=36;
    return {route,pilot,par:path.length};
  }
  const route={...routes[9],id:12,title:'日替わり速達便',fuel:40};
  return {route,pilot,par:course(launch(12,pilot,route),true).length};
}
