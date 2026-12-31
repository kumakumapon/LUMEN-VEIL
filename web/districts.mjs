// Coordinates describe the foot of each prop in the 1254 x 627 panorama.
export const districts=[
 ['硝子の広場',[
  ['ユイ','merchant',244,253,'家の鍵を、弟への手紙に入れたの。郵便局から受け取ってきてくれない？'],
  ['水時計','globe',964,258,'潮が引くと、文字盤に数字の「３」が浮いた。配達局の金庫は潮から読む。'],
  ['パンの木箱','cargo',395,484,'包み紙には明日の日付。リッツが一口かじると、ようやく湯気が消えた。'],
  ['古い記憶灯','lamp',757,387,'ノエル「うちの玄関にも同じ傷があった。背の高さを毎年ここに刻んでた」'],
  ['花売りの車','flowers',166,459,'水の中でも香る白い花。茎に小さな切手が巻かれている。'],
  ['セナ','sena',577,247,'渦の印がある鍵なら、郵便局の仕分け台を探して。あの人、ずっとここで待っているの。'],
  ['沈んだ郵便局へ','gate',1104,398,'']
 ]],
 ['沈んだ郵便局',[
  ['仕分け台','desk',320,284,'渦の印の封筒。中には鍵と「先に帰っていて」の一言が入っていた。'],
  ['星見のエル','scholar',915,256,'昔は手紙が来るたび、窓辺の海月が光った。今も毎晩、同じ時刻に一匹だけ光る。'],
  ['配達金庫','chest',1001,474,'潮、次に灯。二桁の数字を合わせる。'],
  ['消印の歯車','gears',718,419,'リッツ「この歯車、逆向きだ。だから何年経っても昨日の消印しか押せなかったんだね」'],
  ['青い灯','lamp',500,462,'灯の芯から伸びる影が「７」の形をつくっている。'],
  ['差出箱','cargo',593,271,'届かなかった手紙が一通。切手を貼れば、まだ間に合うかもしれない。'],
  ['広場へ','gate',175,395,'']
 ]],
 ['鐘楼の中庭',[
  ['航路士','navigator',972,250,'月の庭で羽根を一枚なくしたんだ。あれがないと風を読めない。'],
  ['双子の鐘','gears',284,270,'風もないのに鐘が「５」回鳴った。空の金庫は鐘から読む。'],
  ['薔薇の花車','flowers',444,478,'鐘が鳴るたびに花びらが一枚、空へほどけていく。最後の一枚を拾った。'],
  ['旅人の荷','cargo',898,475,'ノエル「僕の名前がある。空っぽなのに、ずっと誰かが運んでくれたんだ」'],
  ['航海儀','globe',675,377,'島々をつないだ線の先は港だった。どこへ行っても帰れるように描かれた地図だ。'],
  ['リッツ','ritz',548,238,'あの羽根は真鍮製だよ。庭の風車の歯車に引っかかってるんじゃないかな。'],
  ['月の庭へ','gate',150,398,'']
 ]],
 ['月の庭',[
  ['風車','gears',924,304,'真鍮の羽根を取り出すと、風車が動き出した。遠くで船の汽笛が鳴る。'],
  ['星見のエル','scholar',396,278,'風が吹くと古い星が落ちる。あれを拾って鐘の中に入れたら、どんな音がするだろう。'],
  ['夜空の金庫','chest',285,461,'鐘、次に月。二桁の数字を合わせる。'],
  ['月映しの鏡','globe',663,251,'鏡を覗くと月が「２」つ。片方は海の底から見上げた、あの日の月だ。'],
  ['無名の墓標','flowers',820,474,'石には何も刻まれていない。白い薔薇が一輪あれば、ここへ戻れる目印になる。'],
  ['セナ','sena',511,397,'私はずっと誰かが迎えに来るのを待ってた。でも今は、迎えに行く方がいい。'],
  ['中庭へ','gate',1082,396,'']
 ]]
];
export const freshDistrict=()=>({room:0,x:624,y:504,seen:[],tasks:[]});
export function parseDistrict(d,chapter=0){
  const list=(xs,n)=>Array.isArray(xs)&&xs.length<=n&&new Set(xs).size===xs.length&&xs.every(v=>Number.isInteger(v)&&v>=0&&v<n);
  if(!d||![0,1].includes(d.room)||!Number.isInteger(d.x)||d.x<144||d.x>1116||!Number.isInteger(d.y)||d.y<222||d.y>532||!list(d.seen,14)||d.seen.some(k=>k%7===6)||!list(d.tasks,3))throw Error('散策記録が不正です');
  for(const t of d.tasks)if(![[0,7],[9],chapter?[2,11]:[4,12]][t].every(k=>d.seen.includes(k)))throw Error('依頼の記録が不正です');
  return {room:d.room,x:d.x,y:d.y,seen:d.seen,tasks:d.tasks};
}
export function inspect(d,chapter,index){
  const id=d.room*7+index;
  const [name,,, ,line]=districts[chapter*2+d.room][1][index];
  if(index===6)return {gate:true};
  if(!d.seen.includes(id))d.seen.push(id);
  const done=(task,message)=>{
    if(d.tasks.includes(task))return {name,line:message};
    d.tasks.push(task);return {name,line:message+'　✦ 次の戦闘から仲間の最大耐久 ＋3。',gift:true};
  };
  if(id===0&&d.seen.includes(7))return done(0,chapter?'風向計が回った。航路士「さあ、どこへだって送ってやれる」':'ユイは鍵を回した。奥の部屋で「おかえり」と声がした。');
  if(id===9){
    if(d.tasks.includes(1))return {name,line:'蓋の裏に刻まれた二人の名前。ミラとノエル。'};
    return {name,line,lock:true};
  }
  if(id===(chapter?11:12)&&d.seen.includes(chapter?2:4))
    return done(2,chapter?'花を手向けると、石に小さな星が灯った。':'切手を貼り、箱へ落とした。窓辺の海月が一斉に光った。');
  return {name,line};
}
export function hint(d,c){
  if(!d.tasks.includes(0))return d.seen.includes(7)?(c?'羽根を航路士に届ける':'鍵をユイに届ける'):(c?'月の庭で風車を調べる':'郵便局の仕分け台を調べる');
  if(!d.tasks.includes(2))return c?'白い薔薇を墓標へ':'花車の切手を差出箱へ';
  if(!d.tasks.includes(1))return c?'鐘と月の数で金庫を開ける':'水時計と青い灯で金庫を開ける';
  return '街の依頼をすべて解決した';
}
export function clearPath(sites,x,y){
  return x>=144&&x<=1116&&y>=222&&y<=532&&!sites.some(([,art,a,b])=>art!=='gate'&&((x-a)/39)**2+((y-b)/19)**2<1);
}
// Closest point on a segment in the obstacle’s normalized coordinates.
function walkable(sites,p,x,y){
  const u=(x-p.x)/39,v=(y-p.y)/19;
  return sites.every(([,art,a,b])=>{
    if(art==='gate')return true;
    const dx=(a-p.x)/39,dy=(b-p.y)/19;
    const t=Math.min(1,Math.max(0,(dx*u+dy*v)/(u*u+v*v)||0));
    return (dx-u*t)**2+(dy-v*t)**2>=1;
  });
}
// Breadth-first on a 12px mesh. Choose the closest reachable point even
// when a marker sits inside a collision ellipse.
export function pathTo(sites,pos,to){
  const queue=[{...pos,parent:null}], visited=new Set();
  let best=queue[0],dist=Infinity;
  for(const p of queue){
    const distance=Math.hypot(to.x-p.x,to.y-p.y);
    if(distance<dist){dist=distance;best=p;}
    if(dist<9)break;
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const x=p.x+u*12,y=p.y+v*12,id=x+2048*y;
      if(!visited.has(id)&&clearPath(sites,x,y)&&walkable(sites,p,x,y)){
        queue.push({x,y,parent:p});visited.add(id);
      }
    }
  }
  const path=[];
  for(let p=best;p.parent;p=p.parent)path.push({x:p.x,y:p.y});
  const route=[];
  let p=pos;
  while(path.length){
    const index=path.findIndex(q=>walkable(sites,p,q.x,q.y));
    if(index<0)return [];
    p=path[index];route.push(p);path.length=index;
  }
  return route;
}

// The same person remembers the last decision when the party comes back.
const echoes=[
  ['セナ「水門の子が潜水帽を貸してくれたの。ほら、内側に小さな魚が描いてある」','セナ「その紋、門衛のものね。逆さにすると、水面から顔を出す魚に見えるわ」'],
  ['セナ「さっきの子がパンを半分持ってきてくれた。私たちもお腹が空いてると思ったのね」','セナ「窯から移した火、まだ消えないの。少しだけパンの匂いがする」'],
  ['セナ「港から返事よ。配達簿の名前を一軒ずつ呼んで、避難船に乗せているって」','セナ「開けた封筒に砂が残ってる。うちの浜と同じ、黒くて細かい砂」'],
  null,
  ['リッツ「船につないだ家から、今朝は洗濯物が揺れてた。すっかり空の暮らしだね」','リッツ「先頭の船が風に乗ると、後ろの屋根が波みたいに続くんだ。見せたかったな」'],
  ['リッツ「二本の傷のうち低い方、僕より高かったよ。来年また測りに来よう」','リッツ「回廊の削り屑を拾ってきたよ。新しい約束を書く紙をすこう」'],
  ['リッツ「みんなの名前を呼んだら、うちのじいちゃんまで返事したよ。あんな遠くから」','リッツ「切った鎖で梯子を作ったんだ。ミラが自分で降りられるようにね」']
];
export function companionLine(legs){
  const last=legs.at(-1);
  return last?echoes[legs.length-1]?.[last.pick]:undefined;
}
