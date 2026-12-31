import {unlock} from './awards.mjs';
import {express,course,acts,arrows,crew,fly,inspect,land,replay,routes,restore,freshLog} from './routes.mjs';
import {assetUrl} from './asset-url.mjs';
import {setDialoguePortrait} from './dialogue-art.mjs';

const key='lv-airmail-1';
const choices=[
  ['塔から通信が入った。まだ港にいる人たちへ、何を伝えよう。','避難するよう伝える','帰り道を灯してほしいと頼む'],
  ['小さな影が、局へ届かなかった手紙の束を指さした。','一通ずつ声に出して読む','封を切らずに届ける'],
  ['最後の切手を貼るのは、どちらの手紙？','十二年前の自分へ','明日のユネへ']
];
const lines=[
  ['港の人たちは避難船の上で、雲の下から届く便りを待っていた。','帰り道には灯が点っていた。一軒ずつ、窓の数だけ。'],
  ['読み上げた名前を、子どもたちが歌にした。街角で今も聞こえる。','郵便受けの蓋が鳴る。封を開くのは、待っていた人自身だ。'],
  ['「あの子の名前はユネ。今日、聞いておいで」十二年前の少年が、階段を二段飛ばしに駆け上がった。','「ユネ。明日、また一緒に帰ろう」差出人の欄に、初めて自分の名前を書いた。']
];
const el=id=>document.getElementById(id);
const button=(id,label,cls='')=>`<button type="button" class="${cls}" data-flight="${id}">${label}</button>`;
const art=name=>assetUrl('flight/'+name+'.webp');
const cue=name=>window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name}}));
const music=act=>window.dispatchEvent(new CustomEvent('lv:sky-music',{detail:act}));
const titles=['day','storm','night'];
const count=log=>log.levels.filter(l=>l.saved).length;
const mapName=n=>String(n+1).padStart(2,'0');
export function installFlight(getState,settings){
  const root=el('flight');
  root.style.setProperty('--cloud',`url("${art('cloud')}")`);
  let log=freshLog(),mode='closed',warning='',lastFocus,previousMusic=-1;
  try{const raw=localStorage.getItem(key);if(raw)log=restore(raw);}
  catch{warning='航海の記録を読み込めませんでした。'}
  let daily=null;
  const current=()=>daily?.route??routes[log.id];
  const record=()=>daily??log;
  const flightState=()=>replay(current().id,record().pilot,record().path,current());
  function dailyFlight(){
    const now=new Date();
    const day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    daily={...express(day),day,path:'',best:null};
    try{
      const data=JSON.parse(localStorage.getItem(key+'-daily'));
      if(data?.day===day){
        if(Number.isInteger(data.best)&&data.best>=daily.par&&data.best<=60)daily.best=data.best;
        if(typeof data.path==='string'&&/^[0123]{0,60}$/.test(data.path)){
          daily.path=data.path;
          if(!flightState()||flightState().arrived)daily.path='';
        }
      }
    }catch{warning='速達便の記録を読み込めませんでした。';}
    setSky(daily.route.act);
    screen('daily',`<div class="sky-log"><small>EXPRESS　/　${day}</small><h2>日替わり速達便</h2>
      <p>本日の操舵手は${crew[daily.pilot][0]}。遭難者を救助してから島に届けよう。最短 ${daily.par} 手なら金の消印。</p>
      <p>ヒントはお休みです。一手戻しは何度でも使えます。</p>
      <p>本日の記録　${daily.best?daily.best+' 手':'未配達'}</p>
      <div class="flight-buttons">${button('board',daily.path?'速達便を再開':'挑戦する','gilt')}${button('select','航路一覧')}</div></div>`,'board');
  }
  const save=()=>{
    try{
      if(daily){
        const {day,best,path}=daily;
        localStorage.setItem(key+'-daily',JSON.stringify({day,best,path}));
      }else localStorage.setItem(key,JSON.stringify(log));
      warning='';}
    catch{warning='航海を保存できません。この画面では続行できます。';}
  };
  function setSky(act){
    if(root.dataset.sky!==titles[act])root.style.setProperty('--panorama',`url("${art(titles[act])}")`);
    root.dataset.sky=titles[act];
    if(act!==previousMusic){music(act);previousMusic=act;}
  }
  function open(){
    lastFocus=document.activeElement;
    if(getState()?.flags.chart)log.chart=true;
    root.hidden=false;
    document.body.classList.add('flying');
    for(const e of document.querySelectorAll('body > main,body > header,body > footer'))e.inert=true;
    select();
  }
  function close(){
    save();root.hidden=true;root.replaceChildren();mode='closed';
    document.body.classList.remove('flying');
    for(const e of document.querySelectorAll('body > main,body > header,body > footer'))e.inert=false;
    music(-1);previousMusic=-1;
    lastFocus?.focus({preventScroll:true});
  }
  function screen(next,html,focus){
    mode=next;root.dataset.mode=mode;
    root.innerHTML='<div class="sky-drift" aria-hidden="true"></div>'+html;
    root.scrollTop=0;
    const first=root.querySelector('[data-flight="'+focus+'"]')??root.querySelector('button:enabled');
    first?.focus({preventScroll:true});
    if(next==='confirm')first?.scrollIntoView({block:'nearest'});
  }
  function select(){
    daily=null;
    setSky(routes[log.id].act);
    const start=log.path?'航海を再開':log.complete&&log.id===11?'結末を読む':'出航する';
    screen('select',`<div class="sky-log">
      <small>AIRMAIL　 /　 FLIGHT LOG</small>
      <h2>帰らずの航路</h2>
      <p>忘鐘の止まった朝。運び屋ノエルの鞄に、十二年前の自分から手紙が届く。</p>
      <p class="record-line">救助　${count(log)} / 12　　${log.chart?'ミラの航路を継承　　':''}${warning||'一手ごとに自動保存'}</p>
      <div class="flight-buttons">${button('resume',start,'gilt')}${button('log','乗船名簿')}${log.complete&&start!=='結末を読む'?button('read','結末を読む'):''}${button('daily','日替わり速達便')}${button('close','戻る')}</div>
      <div class="trip-list">${acts.map((name,i)=>`<section><h3>第${i+1}幕　${name}</h3>${routes.slice(i*4,i*4+4).map(r=>{
        const rec=log.levels[r.id];
        return `<button data-flight="route-${r.id}" ${r.id>log.levels.length?'disabled':''}><span>${mapName(r.id)}</span>${r.title}<b>${rec?(rec.saved?'✦ ':'✓ ')+rec.best+'手':r.id===log.levels.length?'▶':'—'}</b></button>`;
      }).join('')}</section>`).join('')}</div>

    </div>`,'resume');
  }
  function roster(){
    screen('log',`<div class="sky-log"><small>PASSENGERS</small><h2>乗船名簿</h2><div class="names">${routes.map(r=>
      log.levels[r.id]?.saved?`<p><b>${r.person}</b>　${r.voice}</p>`:`<p>${mapName(r.id)}　${r.title}　・　未救助</p>`).join('')}</div>${button('select','航路一覧')}</div>`,'select');
  }
  function prepare(){
    const r=routes[log.id];setSky(r.act);
    screen('prepare',`<div class="sky-log briefing">
      <small>${acts[r.act]}　 /　 ${mapName(r.id)}</small><h2>${r.title}</h2>
      <div class="sky-speaker"><img id="flight-face" alt=""><p><b>${r.speaker}</b>${r.intro}</p></div>
      <p class="forecast">風　${[...r.wind].map(d=>arrows[d]).join('　')}　　雷雲 ${[...r.cells].filter(c=>c==='~').length}　　渦 ${r.cells.includes('@')?'あり':'なし'}</p>
      <p class="pilot-note">操舵手を選択　 ·　 基本燃料 ${r.fuel}　 ·　 灯火 ${r.count}</p>
      <div class="pilots">${crew.map(([name,part,desc],i)=>button('pilot-'+i,`<b>${name}</b>${part}<small>${desc}</small>`)).join('')}</div>
      <div class="flight-buttons">${button('select','航路一覧')}${button('rules','飛び方')}</div></div>`,'pilot-'+log.pilot);
    setDialoguePortrait(el('flight-face'),r.speaker,r.act===1?'tense':'hope',import.meta.env.BASE_URL);
  }
  function rules(){
    const back=mode;
    screen('rules',`<div class="sky-log"><small>FLIGHT MANUAL</small><h2>風を読む</h2>
      <p>上下左右に一歩ずつ進み、数字の灯を①から順に点けて島へ。隣のマスに表示される小さな数字は次の消費燃料です。</p>
      <p>風は一手ごとに変わります。追い風で 1、横風で 2、向かい風で 3 消費します。</p>
      <p>✦　遭難者を救助すると、乗船名簿にその人の言葉が残ります。<br>＋　補給所で一度だけ燃料を 6 回復。<br>雷雲　光る手番は消費が 4 増加。<br>◎　対になる渦へ即座に移動。</p>
      <p>矢印・WASD・隣のマスをタップで移動。F でヒント、Z で一手戻し、R で区間をやり直し。ゲームパッドでは十字キーで移動、X で一手戻し、A でヒント、Y で飛び方、LB で再出発、Start で航路一覧。</p>
      ${button(back==='board'?'board':'prepare','戻る','gilt')}</div>`,'board');
  }
  let state;
  function board(){
    const r=current();setSky(r.act);
    state=flightState();
    if(state.arrived){arrive();return;}
    screen('board',`<div class="sky-top">${button('select','☰　航路一覧')}<div><small>${daily?daily.day:mapName(r.id)+'　 /　 '+acts[r.act]}</small><h2>${r.title}</h2></div>${button('rules','飛び方')}</div>
      <div class="sky-play">
        <div class="sky-grid">${[...r.cells].map((c,i)=>`<button tabindex="-1" data-flight="cell-${i}" class="hex"></button>`).join('')}
        <img class="player-ship" id="player-ship" src="${art('ship')}" alt="飛空艇"></div>
        <aside class="instruments"><div><small>操舵　${crew[record().pilot][0]}</small><strong id="tank"></strong><progress id="gas"></progress></div><div><small>風向き　現在 → 予報</small><strong id="wind"></strong></div>
        <div id="mission"></div>
        <p id="radio" aria-live="polite"></p>
        <div class="flight-buttons">${button('undo','↶ 一手戻す')}${button('reset','再出発')}</div>
        <div class="flight-buttons">${daily?'<small id="par"></small>':button('hint','航路のヒント')+button('prepare','操舵手を変更','change-pilot')}</div></aside>
      </div>`,'none');
    root.focus({preventScroll:true});
    update('');
  }
  function update(note){
    const r=current(),s=state;
    const ship=el('player-ship');
    ship.style.transform=[...record().path].reverse().find(d=>d==='1'||d==='3')==='3'?'scaleX(-1)':'';
    ship.style.left=((s.pos%7+.5)*100/7)+'%';ship.style.top=((Math.floor(s.pos/7)+.5)*20)+'%';
    const next=arrows.map((_,dir)=>inspect(s,dir)).filter(Boolean);
    root.querySelectorAll('.hex').forEach((tile,i)=>{
      const c=r.cells[i],move=next.find(m=>m.at===i);
      const letter=c==='*'&&!s.saved,gas=c==='+'&&!s.refuel,lit=Number(c)<=s.lights;
      const storm=c==='~'&&s.turn%2===0&&record().pilot!==1;
      const mark=c==='E'?'島':letter?'救助':gas?'補給':c==='@'?'渦':c==='~'?'雷雲':Number(c)?'灯火 '+c:'';
      const reachable=move&&!move.locked&&move.cost<=s.fuel;
      tile.className='hex'+(c==='#'?' rock':reachable?' neighbor':move?' barred':'')+(storm?' live':'')+(i===s.pos?' here':'');
      tile.setAttribute('aria-disabled',String(!reachable));
      tile.setAttribute('aria-label',mark+(move?' 消費'+move.cost:''));
      const symbol=Number(c)?`<b class="lamp ${lit?'lit':Number(c)===s.lights+1?'target':''}">${lit?'✓':c}</b>`:
        c==='E'?`<img src="${art('island')}" alt=""><em>目的地</em>`:c==='~'?`<img class="bolt" src="${art('squall')}" alt="">`:
        letter?'<b class="sos">✦</b>':gas?'<b class="fuel">＋</b>':c==='@'?'<b class="eddy">◎</b>':c==='#'?'':'<i></i>';
      const token=[c,letter,gas,lit,s.lights,move?.cost,move?.locked].join('/');
      if(tile.dataset.token!==token){
        tile.innerHTML=symbol+(move?`<span class="cost">${move.locked?'封':move.cost}</span>`:'');
        tile.dataset.token=token;
      }
    });
    el('gas').max=r.fuel+(s.pilot===0?3:0);el('gas').value=s.fuel;
    el('tank').textContent='燃料　'+s.fuel;
    el('wind').innerHTML=[0,1,2,3].map(i=>`<span>${arrows[r.wind[(s.turn+i)%4]]}</span>`).join('');
    el('mission').textContent=`灯火　${s.lights} / ${r.count}　　✦ ${s.saved?'救助済':'未救助'}`;
    if(daily)el('par').textContent=s.turn+' 手　 /　 金の消印 '+daily.par+' 手';
    const stuck=!s.arrived&&!next.some(m=>!m.locked&&m.cost<=s.fuel);
    el('radio').textContent=warning||(stuck?'これ以上進めません。一手戻すか再出発を。':note||
      (s.lights===r.count?'灯が揃った。島へ向かおう。':r.id===0?'小さな数字は消費燃料。丸い①を灯して島へ。✦ に寄れば救助できる。':r.id===4?'雷雲が光る手は燃料を余分に4消費。':r.id===6?'◎ の渦で対岸へ渡れる。':`隣のマスへ進み、灯火 ${s.lights+1} を点けよう。✦ は救助信号。`));
    if(s.arrived)el('radio').textContent='着岸します。';
    else if(daily&&!s.saved&&s.lights===r.count&&!stuck&&!note)el('radio').textContent='まだ救助していません。✦ を経由して島へ。';
    root.querySelector('[data-flight=undo]').disabled=!record().path;
  }
  function move(dir){
    const m=inspect(state,dir),s=fly(state,dir);
    if(!s){cue('bump');update(!m?'そこには進めない。':m.locked?'先に数字の順に灯を点けよう。':'燃料が足りない。');return;}
    const r=current();
    const note=s.saved!==state.saved?r.person+'「'+r.voice+'」':s.refuel!==state.refuel?'補給完了。燃料を6回復。':
      m.strike?'落雷！　追加消費 4':Number(m.cell)>s.lights?'灯は番号順に点けよう。':'';
    cue(m.strike?'impact':m.cell==='@'?'current':s.saved!==state.saved?'rescue':s.lights!==state.lights||s.refuel!==state.refuel?'pickup':'sail');

    record().path+=dir;state=s;
    if(s.arrived&&!daily&&s.id%4!==3)land(log,s);
    if(s.arrived&&daily&&s.saved)daily.best=Math.min(daily.best??Infinity,s.turn);
    if(m.cell==='@'&&!settings().reduceMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const ship=el('player-ship');
      ship.style.transition='none';
      ship.animate([{opacity:0,scale:'.35'},{opacity:1,scale:'1'}],{duration:325});
    }
    save();update(note);
    if(m.cell==='@'){
      const ship=el('player-ship');
      void ship.offsetWidth;ship.style.transition='';
    }
    if(s.arrived){
      mode='landing';
      setTimeout(()=>{if(mode==='landing')arrive();},settings().reduceMotion?0:380);
    }
  }
  function arrive(){
    if(daily){
      if(state.saved&&state.turn===daily.par)unlock('LV_EXPRESS');
      cue(state.saved?'victory':'fail');
      daily.path='';save();
      const title=!state.saved?'救助信号が残っている':state.turn===daily.par?'金の消印':'速達便、到着';
      screen('arrival',`<div class="sky-log"><small>EXPRESS　/　${daily.day}</small><h2>${title}</h2>
        <p>${state.saved?'✦　救助成功':'次は ✦ を経由して島へ'}　·　${state.turn} 手　·　目標 ${daily.par} 手</p>
        <div class="flight-buttons">${button('board','もう一度')}${button('select','航路一覧','gilt')}</div></div>`,'select');
      return;
    }
    const r=routes[log.id],rec=log.levels[log.id];
    cue('victory');
    const end=r.id%4===3;
    const [prompt,a,b]=choices[r.act];
    screen('arrival',`<div class="sky-log"><small>LANDFALL　 /　 ${mapName(r.id)}　 ·　 ${state.turn} 手　 ·　 自己記録 ${Math.min(rec?.best??Infinity,state.turn)} 手</small>
      <h2>${r.title}</h2><p>${r.arrival}</p>
      <p class="rescue">${state.saved?'✦　'+r.person+'「'+r.voice+'」':'信号が遠ざかる。航路一覧から再び救助に挑めます。'}</p>
      ${end?`<p>${prompt}</p>`:''}
      <div class="flight-buttons">${end?button('choice-0',a,'gilt')+button('choice-1',b):button('next','次の空へ','gilt')}${end?'':button('select','航路一覧')}</div></div>`,end?'choice-0':'next');
  }
  function finale(){
    setSky(2);log.complete=true;save();
    const all=count(log)===12;
    if(all)unlock('LV_RESCUE');
    const marks=all?`<div class="postmarks" aria-label="十二人の消印">${routes.map((r,i)=>
      `<span style="--delay:${i*.115}s;--turn:${(i*17)%25-12}deg">✦<br>${mapName(i)}</span>`).join('')}</div>
      <div class="last-letter"><b>ノエルへ</b>
      <p>あの日、きみが名前を聞くのを忘れたから、わたしには手紙を書く用事ができました。十二年分も。</p>
      <p>明日は階段の下で待っています。背くらべのとき、今度はきみが靴を脱いでね。</p>
      <address>夜明けの郵便局　ユネ</address></div>`:'';

    screen('finale',`<div class="sky-log"><small>FIN　 /　 救助 ${count(log)} 人</small><h2>${all?'十二人の消印':log.choices[2]?'また、明日':'名前を聞いた朝'}</h2>
    ${lines.map((opts,i)=>`<p>${opts[log.choices[i]||0]}</p>`).join('')}
    ${log.chart?'<p>雲の下では、ミラの灯台がいつものように三度、またたいた。</p>':''}
    <p>${all?'ユネの机に、十二人の筆跡で同じ言葉が届いた。「おかえり、局長」。十三時の鐘はもう鳴らない。':'机の上には、まだ配達を待つ手紙がある。明日もまた、あの飛空艇で。'}</p>
    ${marks}<div class="flight-buttons">${button('select','航路一覧')}${button('log','乗船名簿')}${button('close','旅を終える','gilt')}</div></div>`,'close');
  }
  function action(cmd){
    if(mode==='landing')return;
    const [kind,id]=cmd.split('-');
    if(kind==='cell'){const dir=arrows.findIndex((_,d)=>inspect(state,d)?.at===Number(id));move(dir);return;}
    cue('select');
    if(kind==='read'){finale();return;}
    if(kind==='daily'){dailyFlight();return;}
    if(kind==='hint'){
      if(daily){update('速達便ではヒントを使えません。');return;}
      const rescue=!state.saved&&!log.levels[state.id]?.saved&&course(state,true);
      const path=rescue||course(state);
      update(path?(rescue?'救助して':'')+'到着まで最短 '+path.length+' 手。まずは '+arrows[path[0]]+' へ。':'ここからは島に届きません。一手戻して風を読み直そう。');
      if(path)root.querySelector('[data-flight=cell-'+inspect(state,+path[0]).at+']').classList.add('suggest');
      return;
    }
    if(kind==='route'){
      if(log.path && (!replay(log.id,log.pilot,log.path).arrived||log.id%4===3) && log.id!==Number(id)){
        screen('confirm',`<div class="sky-log"><p>現在の区間の途中経過を消して別の航路へ移りますか？　救助と到着の記録は残ります。</p>${button('switch-'+id,'移る')}${button('select','戻る')}</div>`,'select');return;
      }
      if(log.id===Number(id)&&log.path&&(!flightState().arrived||log.id%4===3)){board();return;}
    }
    if(kind==='switch'||kind==='route'){log.id=Number(id);log.path='';save();prepare();}
    if(kind==='select')select();
    if(kind==='resume'){if(log.path)board();else if(log.complete&&log.id===11)finale();else prepare();}
    if(kind==='prepare')prepare();
    if(kind==='pilot'&&log.path){
      screen('confirm',`<div class="sky-log"><p>この航路を最初からやり直しますか？</p>${button('restart-'+id,'やり直す')}${button('board','航海に戻る')}</div>`,'board');return;
    }
    if(kind==='pilot'||kind==='restart'){log.pilot=Number(id);log.path='';save();board();}
    if(kind==='rules')rules();
    if(kind==='board')board();
    if(kind==='log')roster();
    if(kind==='close')close();
    if(kind==='undo'||kind==='reset'){
      record().path=kind==='reset'?'':record().path.slice(0,-1);
      state=flightState();save();update('');
    }
    if(kind==='choice'||kind==='next'){
      if(kind==='choice'){land(log,state);log.choices[routes[log.id].act]=Number(id);}
      log.path='';
      if(log.id===11)finale();
      else{log.id++;save();prepare();}
    }
  }
  el('title-flight').onclick=open;
  el('continue-flight').onclick=open;
  root.onclick=e=>{const b=e.target.closest('button');if(b?.dataset.flight)action(b.dataset.flight);};
  document.addEventListener('keydown',e=>{
    if(root.hidden||e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    const k=e.key.toLowerCase();
    if(k==='escape'){e.preventDefault();if(!e.repeat)action(mode==='select'?'close':mode==='rules'?root.querySelector('button').dataset.flight:'select');return;}
    const dir=['arrowup','arrowright','arrowdown','arrowleft'].indexOf(k);
    if(mode==='board'){
      const d=dir>=0?dir:['w','d','s','a'].indexOf(k);
      if(d>=0){e.preventDefault();if(!e.repeat)move(d);}
      if(!e.repeat&&['r','z','h','f'].includes(k))action(({r:'reset',z:'undo',h:'rules',f:'hint'})[k]);
    }else if(dir>=0){
      e.preventDefault();
      const items=[...root.querySelectorAll('button:enabled')];
      const index=items.indexOf(document.activeElement);
      items[(index+items.length+([1,2].includes(dir)?1:-1))%items.length]?.focus();
    }
  },true);
}
