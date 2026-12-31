import {journey,chapterName} from './dawn.mjs';
import {setDialoguePortrait} from './dialogue-art.mjs';
import {adjacent,danger,gear,parseTide,seas,startTide,step,voyage} from './tide-model.mjs';
import {unlock} from './awards.mjs';

const cue=name=>window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name}}));
const music=detail=>window.dispatchEvent(new CustomEvent('lv:sky-music',{detail}));
const names=['帆船','岩ガニ','海竜','暗礁','音の瓶','灯台'];
const marks=['','','','','♪','♜'];
const letters=['「おはよう。今日は北風」','「洗濯物、屋根まで飛んだ」','「靴がまた小さくなった」','「明日、海を見せてね」','「ノエル。明日って、いつ？」'];
export function installTide(inherit){
  const root=document.createElement('section');
  root.id='tide';root.hidden=true;document.body.append(root);
  let log,s,source,warning='';
  const leg=()=>log.legs.at(-1);
  const count=()=>log.legs.filter((l,i)=>voyage(i,l).found).length;
  function title(data){
    const link=document.getElementById('title-tide');
    const story=data?.dawn;
    const next=story?chapterName(Math.max(0,story.legs.length-1)):null;
    link.innerHTML=next?next.split('　')[1]+'<small>'+next.split('　')[0]+(story.answer===null?'　·　再開':'　·　完')+'</small>':'潮騒の灯台<small>第一章 〜 第三章</small>';
  }
  try{title(parseTide(JSON.parse(localStorage.getItem('lv-tide'))));}catch{title(null);}
  function save(){
    try{localStorage.setItem('lv-tide',JSON.stringify(log));warning='';}
    catch{warning='保存できません。空き容量をご確認ください。';}
    const output=root.querySelector('output');if(output)output.textContent=warning;
  }
  function close(){
    title(log);delete root.dataset.chapter;root.hidden=true;root.replaceChildren();document.body.classList.remove('flying');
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
    const output=root.querySelector('output');if(output)output.textContent=warning;
    row.firstChild.focus();
  }
  function onward(){
    log.dawn??={legs:[],answer:null,hard:false,locks:['','']};
    save();
    journey({root,log,save,close,button,count,music,first:finish,warning:()=>warning});
  }
  function finish(){
    delete root.dataset.chapter;music(2);
    const line=log.ending?'ノエルは瓶の栓を抜いた。海の底から朝の鐘が鳴る。一艘、また一艘と、小舟が雲の切れ目から現れた。':
      'ノエルは船の灯を東へ向けた。暗い窓の向こう、小さな手が三度、光を遮った。今度は、こちらから迎えに行こう。';
    panel(log.ending?'朝を運ぶ船':'東の窓辺',line+'\n\n音の瓶　'+count()+' / 5　'+(count()===5?'五つの声が重なる。ミラと背くらべをした朝の、まだ幼い自分の声だった。「明日って、今日だよ」':'まだ、海に声が残っている。'),
      [[log.dawn?'続きへ':'第二章　海の底の明日へ',onward],['最初から遊ぶ',()=>panel('航海をやり直す？','第一章以降の記録を上書きします。必要なら保管庫に保存してください。',[['戻る',finish],['出航する',()=>{log={...startTide(),legacy:inherit()};save();resume();}]])]]);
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
      <div class="sea-life"></div><div class="sea-crew"><img alt=""><span></span></div><p>隣のマスへ移動。敵を選んで攻撃し、全滅させて ♜ へ。♪ は音の瓶。</p>
      <p class="sea-rule">赤い斜線は行動後に被弾。岩ガニは隣接、海竜は縦横一列。倒せば攻撃は止まる。</p>
      <div role="status"></div><div class="sea-keys"></div><output></output>
    </aside></div>`;
    const output=root.querySelector('output');if(output)output.textContent=warning;
    const grid=root.querySelector('.sea-grid'),keys=root.querySelector('.sea-keys');
    for(let i=0;i<25;i++){
      const b=button(grid,'',()=>act(i===s.pos?5:[-5,1,5,-1].indexOf(i-s.pos)));
      b.tabIndex=-1;
    }
    button(keys,'待機　Space',()=>act(4));
    button(keys,'一手戻す　Z',undo);
    button(keys,'再出航　R',reset);
    button(keys,'戻る　Esc',close);
    const who=['リッツ','セナ','ノエル','セナ','ノエル'][s.stage];
    setDialoguePortrait(root.querySelector('.sea-crew img'),who,s.stage>=2?'tense':'hope',import.meta.env.BASE_URL);
    const home=log.legacy.promise;
    root.querySelector('.sea-crew span').textContent=who+'　／　'+(home==='letter'?'ミラへの手紙':home==='harbor'?'港に残した灯':'雲海の仲間')+(log.legacy.chart?'　✦ 星図':'');
    paint(s.stage===0&&home?(home==='letter'?'ノエル「手紙に書いた名前が光ってる。この下にミラがいる！」':'セナ「港の灯が海に映ってる。あの光を目印にして帰れるね」'):seas[s.stage].line);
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
      const repair=kind===0&&!lost&&!s.repaired&&s.hp<(s.g?3:8);
      if(repair)b.disabled=false;
      b.textContent=marks[kind]||'';
      if(repair){
        const badge=document.createElement('b');badge.textContent='+2';b.append(badge);
      }
      if(e){const n=document.createElement('b');n.textContent=e.hp;b.append(n);}
      b.setAttribute('aria-label',repair?'リッツとセナの緊急修理　耐久を2回復':label);
    });
    root.querySelector('.sea-life').textContent=gear[s.g]+'　耐久 '+s.hp+'/'+(s.g?3:8)+'　♪ '+count()+'/5　'+s.turn+'手';
    root.querySelector('[role=status]').textContent=lost?(s.hp?'日没。':'座礁！')+' 一手戻すか、再出航しよう。':note;
    const buttons=root.querySelector('.sea-keys').children;
    buttons[0].disabled=lost;buttons[1].disabled=!s.turn;
  }
  function act(d){
    const next=step(s,d);
    if(!next){cue('fail');return;}
    if(d===5){
      s=next;leg().path+=d;save();cue('rescue');paint('セナが守り、リッツが船を修理した。次の港まで修理は一度だけ。');return;
    }
    const hit=d!==4&&next.pos===s.pos,found=next.found&&!s.found;
    s=next;leg().path+=d;save();
    cue(s.arrived?'victory':s.damage||hit?'impact':found?'pickup':'sail');
    if(s.arrived)return resume();
    if(s.damage&&!s.repaired&&s.hp){
      paint('被弾 −'+s.damage+'　船をタップか Q・Y で緊急修理。1回限り、反撃を防ぎ耐久＋2。');
      return;
    }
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
      panel('記録を読めません','出航すると第一章の記録が上書きされます。',[['戻る',close],['出航する',()=>{log={...startTide(),legacy:inherit()};resume();}]]);
      return;
    }
    log.legacy??=inherit();
    if(log.dawn)return onward();
    resume();
  }
  for(const id of ['title-tide','continue-tide'])document.getElementById(id).onclick=open;
  document.addEventListener('keydown',e=>{
    if(root.hidden||e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    const k=e.key.toLowerCase();
    const town=root.querySelector('.district');
    if(town){
      if(k==='tab')return;
      if(k==='enter'&&e.target?.tagName==='BUTTON'&&!town.querySelector('.town-dialog'))return;
      e.preventDefault();town.handleKey(k,e.repeat);return;
    }
    if(k==='escape'){e.preventDefault();close();return;}
    if(!root.querySelector('.sea-grid')){
      if(/^[1234]$/.test(k)&&root.querySelector('.moves')){
        e.preventDefault();
        if(!e.repeat&&root.querySelectorAll('.moves button').length===4)root.querySelectorAll('.moves button')[+k-1].click();
        return;
      }
      if(['arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
        e.preventDefault();
        const options=[...root.querySelectorAll('button:enabled')];
        options[(options.indexOf(document.activeElement)+(['arrowup','arrowleft'].includes(k)?-1:1)+options.length)%options.length].focus();
      }
      return;
    }
    if(k==='q'){e.preventDefault();if(!e.repeat)act(5);return;}
    const d=['arrowup','arrowright','arrowdown','arrowleft',' '].indexOf(k);
    const move=d<0?['w','d','s','a'].indexOf(k):d;
    if(move<0&&!['r','z'].includes(k))return;
    e.preventDefault();
    if(!e.repeat){if(move>=0)act(move);else if(k==='z')undo();else reset();}
  },true);
}
