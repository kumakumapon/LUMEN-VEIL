import {adjacent,danger,gear,parseTide,seas,startTide,step,voyage} from './tide-model.mjs';
import {unlock} from './awards.mjs';

const cue=name=>window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name}}));
const music=detail=>window.dispatchEvent(new CustomEvent('lv:sky-music',{detail}));
const names=['帆船','岩ガニ','海竜','暗礁','音の瓶','灯台'];
const marks=['','','','','♪','♜'];
const letters=['「おはよう。今日は北風」','「洗濯物、屋根まで飛んだ」','「靴がまた小さくなった」','「明日、海を見せてね」','「ノエル。明日って、いつ？」'];
export function installTide(){
  const root=document.createElement('section');
  root.id='tide';root.hidden=true;document.body.append(root);
  let log,s,source,warning='';
  const leg=()=>log.legs.at(-1);
  const count=()=>log.legs.filter((l,i)=>voyage(i,l).found).length;
  function save(){
    try{localStorage.setItem('lv-tide',JSON.stringify(log));warning='';}
    catch{warning='保存できません。空き容量をご確認ください。';}
    root.querySelector('output').textContent=warning;
  }
  function close(){
    root.hidden=true;root.replaceChildren();document.body.classList.remove('flying');
    for(const e of document.querySelectorAll('body > main,body > header,body > footer'))e.inert=false;music(-1);source.focus();
  }
  function button(parent,title,fn){
    const b=document.createElement('button');b.textContent=title;b.onclick=fn;parent.append(b);return b;
  }
  function panel(title,line,actions){
    root.innerHTML='<article><small>CHAPTER 01　 /　潮騒の灯台</small><h2></h2><p></p><div></div><output></output></article>';
    root.querySelector('h2').textContent=title;
    root.querySelector('p').textContent=line;
    const row=root.querySelector('div');
    for(const [label,fn] of [...actions,['旅に戻る',close]])button(row,label,fn);
    root.querySelector('output').textContent=warning;
    row.firstChild.focus();
  }
  function finish(){
    const line=log.ending?'ノエルは瓶の栓を抜いた。海の底から朝の鐘が鳴る。一艘、また一艘と、小舟が雲の切れ目から現れた。':
      'ノエルは船の灯を東へ向けた。暗い窓の向こう、小さな手が三度、光を遮った。今度は、こちらから迎えに行こう。';
    panel(log.ending?'朝を運ぶ船':'東の窓辺',line+'\n\n音の瓶　'+count()+' / 5　'+(count()===5?'五つの声が重なる。ミラと背くらべをした朝の、まだ幼い自分の声だった。「明日って、今日だよ」':'まだ、海に声が残っている。'),
      [['最初から遊ぶ',()=>panel('航海をやり直す？','第一章の記録だけを上書きします。',[['戻る',finish],['出航する',()=>{log=startTide();save();resume();}]])]]);
  }
  function resume(){
    const i=log.stage,sea=seas[i];
    music(Math.floor(i/2));s=voyage(i,leg());
    if(log.ending!==null)return finish();
    if(!s.arrived)return board();
    const label=s.found?letters[i]:'音の瓶は波間に沈んだ。';
    const again=['この海域をやり直す',()=>{leg().path='';save();resume();}];
    if(i===4)return panel('灯台の最後の火',label+'\n残された光は一度きり。ミラと交わした約束を、どこへ届けよう。',[
      ...['塔の窓を照らす','海底の鐘を照らす'].map((name,k)=>[name,()=>{log.ending=k;save();unlock('LV_TIDE');finish();}]),again]);
    panel(sea.name+'　到着',label+'\n次の海域は「'+seas[i+1].name+'」。船を修理して、装備をひとつ選ぼう。',[
      ...gear.map((name,g)=>[name+(g?'　耐久3・攻撃2':'　耐久8・攻撃1'),()=>{
        log.legs.push({g,path:''});log.stage++;save();resume();
      }]),again]);
  }
  function board(){
    root.innerHTML=`<div class="sea-play"><div class="sea-grid"></div><aside>
      <small>潮騒の灯台　 /　0${s.stage+1}　—　05</small><h2>${seas[s.stage].name}</h2>
      <div class="sea-life"></div><p>隣のマスへ移動。敵を選んで攻撃し、全滅させて ♜ へ。♪ は音の瓶。</p>
      <p class="sea-rule">赤い斜線は行動後に被弾。岩ガニは隣接、海竜は縦横一列。倒せば攻撃は止まる。</p>
      <div role="status"></div><div class="sea-keys"></div><output></output>
    </aside></div>`;
    root.querySelector('output').textContent=warning;
    const grid=root.querySelector('.sea-grid'),keys=root.querySelector('.sea-keys');
    for(let i=0;i<25;i++){
      const b=button(grid,'',()=>act([-5,1,5,-1,0].indexOf(i-s.pos)));
      b.tabIndex=-1;
    }
    button(keys,'待機　Space',()=>act(4));
    button(keys,'一手戻す　Z',undo);
    button(keys,'再出航　R',reset);
    button(keys,'戻る　Esc',close);
    paint(seas[s.stage].line);
  }
  function paint(note){
    const map=seas[s.stage].map;
    const lost=!s.hp||s.turn>=100;
    [...root.querySelector('.sea-grid').children].forEach((b,i)=>{
      const e=s.enemies.find(x=>x.pos===i);
      const kind=s.pos===i?0:e?e.type==='C'?1:2:map[i]==='#'?3:map[i]==='*'&&!s.found?4:map[i]==='E'?5:-1;
      const red=!lost&&kind!==3&&danger(s,i);
      const label=(names[kind]??'海')+(e?' 耐久'+e.hp:'')+(red?' 危険':'');
      b.className='piece p'+kind+(red?' risk':'')+(kind===5&&!s.enemies.length?' lit':'');
      b.disabled=lost||!adjacent(s.pos,i)||kind===3||(kind===5&&s.enemies.length>0);
      b.textContent=marks[kind]||'';
      if(e){const n=document.createElement('b');n.textContent=e.hp;b.append(n);}
      b.setAttribute('aria-label',label);
    });
    root.querySelector('.sea-life').textContent=gear[s.g]+'　耐久 '+s.hp+'/'+(s.g?3:8)+'　♪ '+count()+'/5　'+s.turn+'手';
    root.querySelector('[role=status]').textContent=lost?(s.hp?'日没。':'座礁！')+' 一手戻すか、再出航しよう。':note;
    const buttons=root.querySelector('.sea-keys').children;
    buttons[0].disabled=lost;buttons[1].disabled=!s.turn;
  }
  function act(d){
    const next=step(s,d);
    if(!next){cue('fail');return;}
    const hit=d!==4&&next.pos===s.pos,found=next.found&&!s.found;
    s=next;leg().path+=d;save();
    cue(s.arrived?'victory':s.damage||hit?'impact':found?'pickup':'sail');
    if(s.arrived)return resume();
    paint((s.damage?'被弾 −'+s.damage+'　':'')+(found?letters[s.stage]:!s.enemies.length?'灯台が点いた。♜ へ向かおう。':
      hit?'銛が命中！ 残り '+s.enemies.length+' 体。':s.enemies.some(e=>e.type===(s.turn%2?'V':'C'))?(s.turn%2?'海竜が息を吸う。':'岩ガニが鋏を上げる。'):'今は攻撃が来ない。動くなら今だ。'));
  }
  function undo(){
    if(!s.turn)return;
    leg().path=leg().path.slice(0,-1);s=voyage(log.stage,leg());save();paint('一手戻した。');
  }
  function reset(){
    panel('この海域をやり直す？','前の海域までの記録は残ります。',[['戻る',resume],['再出航',()=>{leg().path='';save();resume();}]]);
  }
  function open(e){
    source=e.currentTarget;root.hidden=false;document.body.classList.add('flying');
    for(const node of document.querySelectorAll('body > main,body > header,body > footer'))node.inert=true;
    try{
      const raw=localStorage.getItem('lv-tide');log=raw?parseTide(JSON.parse(raw)):startTide();
    }catch{
      panel('記録を読めません','出航すると第一章の記録が上書きされます。',[['戻る',close],['出航する',()=>{log=startTide();resume();}]]);
      return;
    }
    resume();
  }
  for(const id of ['title-tide','continue-tide'])document.getElementById(id).onclick=open;
  document.addEventListener('keydown',e=>{
    if(root.hidden||e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    const k=e.key.toLowerCase();
    if(k==='escape'){e.preventDefault();close();return;}
    if(!root.querySelector('.sea-grid')){
      if(['arrowup','arrowdown'].includes(k)){
        e.preventDefault();
        const options=[...root.querySelectorAll('button')];
        options[(options.indexOf(document.activeElement)+(k==='arrowup'?-1:1)+options.length)%options.length].focus();
      }
      return;
    }
    const d=['arrowup','arrowright','arrowdown','arrowleft',' '].indexOf(k);
    const move=d<0?['w','d','s','a'].indexOf(k):d;
    if(move<0&&!['r','z'].includes(k))return;
    e.preventDefault();
    if(!e.repeat){if(move>=0)act(move);else if(k==='z')undo();else reset();}
  },true);
}
