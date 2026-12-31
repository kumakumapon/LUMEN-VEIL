import {roam} from './roam.mjs';
import {freshDistrict,companionLine} from './districts.mjs';
import {perform,warmPoses} from './choreography.mjs';
import {episodes,cast,intent,replayBattle,strike,tactics,dials,traits} from './dawn-model.mjs';
import {setDialoguePortrait} from './dialogue-art.mjs';
import {assetUrl} from './asset-url.mjs';

const moves=['斬光','星の護り','破砕槌','残響'];
const hero=['noel','sena','ritz'];
const cue=name=>window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name}}));
export function chapterName(i){return i<4?'第二章　海の底の明日':'第三章　最後の鐘番';}

export function journey({root,log,save,close,button,count,music,first,warning}){
  warmPoses();
  const story=log.dawn;
  story.towns??=[freshDistrict(),freshDistrict()];
  const rewards=()=>story.towns.reduce((n,t)=>n+t.tasks.length,0);
  const carry={...log.legacy,ending:log.ending,bottles:count()};
  const last=()=>story.legs.at(-1);
  const result=()=>replayBattle(story.legs.length-1,last(),{...carry,hard:story.hard});
  const scene=i=>{
    music(i<4?1:2);
    root.dataset.chapter=i<4?'2':'3';
  };
  function page(title,speaker,line,options,mood='calm'){
    root.innerHTML='<article class="dawn-dialog"><small></small><h2></h2><div class="speaker"><img alt=""><strong></strong></div><p></p><div class="answers"></div><output></output></article>';
    const q=x=>root.querySelector(x);
    q('small').textContent=chapterName(root.dataset.chapter==='2'?0:4)+(story.hard?'　◆ 残響戦':'');
    q('h2').textContent=title;
    q('strong').textContent=speaker;
    setDialoguePortrait(q('img'),speaker,mood,import.meta.env.BASE_URL);
    q('p').textContent=line;
    for(const [label,action] of [...options,['旅に戻る',close]])button(q('.answers'),label,action);
    q('output').textContent=warning();
    q('button').focus();root.scrollTop=0;
  }
  function ending(){
    const homes=story.legs.filter(l=>!l.pick).length;
    const arrived=carry.promise==='letter'?'手紙の宛名を見て、ミラは笑った。「差出人も書いてよ。返事が出せないでしょう」':
      carry.promise==='harbor'?'港の灯には、いまもミラの名前が残っていた。そこに今度は本人が、油を足しに来た。':'ミラは背伸びをして、ノエルの頭に手を置いた。「靴、脱いでみて」';
    const choice=story.answer?'鐘を砕いた。音の欠片を小舟に積み、一軒ずつ配って歩く。翌朝は、町じゅうの台所が一斉に鳴った。':
      '鐘の綱を港まで延ばした。明日からは、早く目を覚ました人が引くことにした。最初の朝、誰も起きずに昼になった。';
    const epilogue=rewards()===6?'\n港に、真鍮の羽根をつけた郵便船が着いた。ユイと弟が手を振る。切手を貼ったあの手紙には、たった一行。「家の鍵は開けてあるよ」':'';
    const letters=story.towns.map((d,i)=>d.delivery===null?'':'\n'+[
      ['港の沖で子鯨が跳ねた。ナギのパンを半分、ちゃんと親に残していた。','観測室から朝食の招待状が届いた。「今度は私たちが焼く番です」'],
      ['連絡船の花束が、港の家の窓を一つずつ飾った。','雨の日。新しい屋根に、姉妹の笑い声が響いた。']
    ][i][d.delivery]).join('');
    const extra=carry.bottles===5?'\n五つの瓶に、六つ目が並ぶ。今度は二人の笑い声が入っている。':'';
    const turns=story.legs.reduce((n,l)=>n+l.path.length,0);
    page(story.answer?'小さな鐘の町':'朝寝坊の港','ノエル',choice+'\n'+arrived+extra+epilogue+letters+
      '\n\n完　✦　'+turns+' 手　／　守った記憶 '+homes+'　／　音の瓶 '+carry.bottles,
      [['旅の足跡を読む',record],['残響戦に挑む',()=>restart(true)],['第二章から再び',()=>restart(false)],['第一章の結末へ',first],['街を再訪する',revisit]],'hope');
  }
  function revisit(){
    page('帰港後の散策','リッツ','気になる場所をもう一度歩こう。依頼を終えたら、港への便りも読み返してみて。',[
      ...story.towns.map((d,chapter)=>[(chapter?'鐘楼の街':'硝子の街')+'　発見 '+d.seen.length+'/24',()=>{
        scene(chapter*4);
        const back=()=>{scene(7);ending();};
        roam({root,chapter,d,save,close:back,advance:back,button,place:'帰港後',warning});
      }]),['結末へ',ending]]);
  }
  function record(){
    page('旅の足跡','セナ',story.legs.map((l,i)=>episodes[i].place+'　'+(l.pick?episodes[i].rush:episodes[i].care)+'　'+l.path.length+'手').join('\n'),[['結末へ',ending]]);
  }
  function restart(hard){
    page(hard?'残響戦':'もう一度、海へ','リッツ',(hard?'敵の耐久が38増え、仲間の耐久が12減るよ。\n':'')+'第二章以降の物語をやり直すよ。街の発見と依頼報酬は残るよ。今の結末を残すなら旅の保管庫に記録してね。',
      [['やめる',ending],['新しく始める',()=>{Object.assign(story,{legs:[],answer:null,hard,locks:['','']});save();resume();}]]);
  }
  function explore(i){
    scene(i);
    const chapter=i<4?0:1;
    roam({root,chapter,comment:companionLine(story.legs),d:story.towns[chapter],save,close,advance:()=>prepare(i),button,place:episodes[i].place,warning});
  }
  function prepare(i){
    scene(i);
    const e=episodes[i];
    const intro=i===0?(log.ending?'海底の鐘に導かれ、船は硝子の街に着いた。':'東の窓からミラが投げた鍵で、水門が開いた。')+'\n':'';
    const gift=i===0?'\n音の瓶で耐久 ＋'+carry.bottles+'　装備で威力 ＋'+carry.blades+(carry.chart?'　星図で共鳴 ＋1':'')+(carry.promise==='letter'?'　手紙で共鳴 ＋1':carry.promise==='harbor'?'　港の灯で耐久 ＋4':''):'';
    const previous=i&& !last().pick?'\n'+['','修理した潜水帽で子供が水門をくぐった。','パンをもらった少女が道案内を買って出た。','港から避難船が届いた。','家々の窓に灯が戻った。','船団が背後の橋を支えている。','二本の傷の下に、新しい日付があった。','港から一人ずつ返事が聞こえる。'][i]:'';
    const choose=pick=>{story.legs.push({pick,path:'',support:rewards()});save();battle();};
    page('0'+(i%4+1)+'　'+e.place,e.speaker,intro+e.text+previous+gift+(rewards()?'\n街の助力　耐久 ＋'+(rewards()*3):''),
      [[e.care+'　耐久 ＋12',()=>choose(0)],[e.rush+'　威力 ＋3',()=>choose(1)],['街を歩く',()=>explore(i)],['戦い方',()=>help(()=>prepare(i))]],i%4===3?'tense':'calm');
  }
  function help(back){
    page('三人で繋ぐ一手','セナ','同じ人は連続で動けません。一手ごとに敵が反撃します。\n硬化にはリッツ。鐘撃の前はセナで守るか、敵の装甲を削り切って反撃を止めましょう。BREAK の次の一撃は威力が倍です。\n共鳴が3になると残響で必ず BREAK。60手で時間切れです。戦闘ごとに全回復します。',[['戻る',back]]);
  }
  function puzzle(id){
    const path=story.locks[id];
    const angles=dials(id,path);
    const text=id?'左の針を回すと、その右隣だけが逆に回る。':'針を回すと、その右隣も一緒に回る。';
    const icons=['↑','→','↓','←'];
    const turn=k=>{story.locks[id]+=k;save();cue('select');if(!dials(id,story.locks[id]).some(Boolean)){cue('rescue');victory();}else puzzle(id);};
    const actions=angles.map((a,i)=>[['西','中央','東'][i]+'　'+icons[a],()=>turn(i)]);
    const reset=()=>{story.locks[id]='';save();puzzle(id);};
    const hint=()=>page('リッツの手帳','リッツ','左から順に、上を向くまで回せばいい。右の針を回しても左の針は動かないよ。',[['戻る',()=>puzzle(id)]]);
    page(id?'風見の時計':'第三水門','リッツ',text+' 選んだ針は時計回りに90度。全部を上に向けよう。',[
      ...(path.length<36?actions:[]),['最初に戻す',reset],['手掛かり',hint]]);
    if(path.length<36){
      const row=root.querySelector('.answers');row.classList.add('dials');
      row.children[Number(path.at(-1)??0)].focus();
    }
  }
  function victory(){
    const n=story.legs.length;
    if(n===2||n===6){
      const id=n===2?0:1;
      if(dials(id,story.locks[id]).some(Boolean))return puzzle(id);
    }
    if(n===8){
      const answer=v=>{story.answer=v;save();cue('victory');ending();};
      page('明日をどうする？','セナ','ミラの手から綱がほどけた。鐘の中は空っぽだ。下の町から、朝を待つ声が聞こえる。\nノエル、最後に一つだけ、選んで。',[['みんなで鐘を鳴らす',()=>answer(0)],['鐘を小さく砕く',()=>answer(1)]],'hope');
    }else if(n===4){
      page('第二章　終','リッツ','水門が開き、昨日までの海が空へ降った。雨の向こうに浮かぶのは、十二年前の港。その一番高い屋根に、ミラがいる。',[['第三章　最後の鐘番へ',()=>explore(n)]],'hope');
    }else explore(n);
  }
  function battle(){
    let s=result();
    const e=episodes[s.i];
    scene(s.i);music(3);
    root.innerHTML=`<div class="dawn">
      <header><span>${chapterName(s.i)}　 /　${s.i%4+1}・4</span><div></div></header>
      <div class="duel">
        <img alt="" class="adversary" src="${assetUrl('boss-'+e.art+'.webp')}">
        ${hero.map((h,i)=>`<img alt="" class="ally a${i}" src="${assetUrl('battle-'+h+'.webp')}">`).join('')}
        <strong class="burst"></strong>
      </div>
      <div class="console">
        <div class="bars"><div><b></b><meter></meter></div><div><b></b><meter></meter></div></div>
        <div class="trait"></div><div class="forecast"></div><div class="result" aria-live="polite"></div>
        <div class="moves"></div><output></output>
      </div></div>`;
    const q=x=>root.querySelector(x);
    q('output').textContent=warning();
    const options=q('header div');
    button(options,'戦い方',()=>help(battle));
    button(options,'戻る',close);
    const buttons=moves.map((label,i)=>button(q('.moves'),label,()=>act(i)));
    function paint(note){
      const {type,power}=intent(s);
      q('.trait').textContent=traits[s.i];
      const powerText=buttons.map((_,i)=>{
        const n=strike(s,i);
        if(!n)return i===3?'共鳴 '+s.charge+'/3':'交代待ち';
        if(n.absorbed)return '吸収される';
        return n.dealt+'撃　'+(n.stun?'BREAK':i===1?'回復4':i===2?'装甲−2':'装甲−1');
      });
      buttons.forEach((b,i)=>{
        b.disabled=s.last===i||(i===3&&s.charge<3);
        b.innerHTML=`<small>${i+1}　${cast[i]}</small>${moves[i]}<span>${s.last===i?'交代待ち':powerText[i]}</span>`;
      });
      q('.bars b').textContent=e.enemy+'　'+s.foe+'　盾 '+s.armor+(s.i===5?'/6':'/4');
      q('.bars div:last-child b').textContent='仲間　'+s.hp+' / '+s.max+'　共鳴 '+s.charge+'/3';
      const meters=root.querySelectorAll('meter');
      meters[0].max=e.hp+(story.hard?38:0);meters[0].value=s.foe;
      meters[1].max=s.max;meters[1].value=s.hp;
      q('.forecast').textContent=(s.turn+1)+'手目　予告　'+tactics[type]+'　被害 '+power+(type===2?'　斬光を軽減':type===3?(s.i===6?'　破壊で防げ！':s.i===4?'　残響は無効！':'　守りか破壊で防げ！'):'')+(s.stun?(s.i===5?'　✦ 威力3倍':'　✦ 威力2倍'):'');
      q('.result').textContent=note;
      if(!s.foe||!s.hp||s.turn>=60){
        q('.moves').replaceChildren();q('.forecast').textContent=!s.foe?'勝利　✦　'+e.place:s.hp?'時間切れ':'全滅　予告に合わせて守ろう';
        if(!s.foe)button(q('.moves'),'先へ進む',victory).focus();
        else{
          button(q('.moves'),'再挑戦',()=>{last().path='';save();battle();}).focus();
          button(q('.moves'),'準備に戻る',()=>{story.legs.pop();save();prepare(s.i);});
        }
      }else buttons.find(b=>!b.disabled).focus({preventScroll:true});
    }
    function act(i){
      const next=strike(s,i);if(!next)return;
      s=next;last().path=s.path;save();
      const stage=q('.duel'),bounds=stage.getBoundingClientRect();
      const command=['attack','guard','arts','echo'][i];
      const actors=hero.flatMap((name,id)=>{
        if(i!==3&&id!==i)return [];
        const node=q('.a'+id),box=node.getBoundingClientRect();
        return [{id,x:box.left-bounds.left+box.width/2,y:box.bottom-bounds.top,
          h:Math.min(box.height,box.width*1.65),
          hide:()=>{node.style.visibility='hidden';return ()=>node.style.visibility='';}}];
      });
      const hit=s;
      cue(command);
      perform(stage,actors,command,hit.taken?[68,82]:[],()=>{
        cue(!hit.foe?'victory':!hit.hp?'fail':hit.stun?'break':'impact');
        const label=q('.burst');
        label.textContent=(hit.stun?'BREAK  ':'')+hit.dealt;
        if(document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        label.animate([{opacity:1,translate:'0 12px'},{opacity:1,offset:.65},{opacity:0,translate:'0 -40px'}],650);
        const enemy=q('.adversary');
        const motion=hit.foe?[{filter:'brightness(2)',translate:'-6% 0'},{translate:'0 0'}, {translate:hit.taken?'15% 0':'0 0'},{translate:'0 0'}]:
          [{filter:'brightness(1.7)'},{opacity:0,filter:'brightness(2) blur(8px)',translate:'0 -18%'}];
        enemy.animate(motion,{duration:hit.foe?390:630,fill:hit.foe?'none':'forwards'});
        if(hit.taken)for(const actor of stage.querySelectorAll('.ally')){
          actor.animate([{translate:'0 0'},{translate:'9% 0',filter:'brightness(1.4) sepia(1)'},{translate:'0 0'}],{delay:166,duration:235});
        }
      });
      if(!s.foe)music(2);
      paint(moves[i]+'　'+s.dealt+' ダメージ　'+(s.stun?'BREAK！ 反撃阻止':s.heal?'敵が回復 ＋'+s.heal:s.taken?'被弾 −'+s.taken+(s.drained?'　共鳴消失':''):'無傷'));
    }
    paint(s.turn?'第'+s.turn+'手までの記録を再開。':'敵の装甲を0にして反撃を止めよう。仲間は交代で行動。');
  }
  function resume(){
    scene(Math.max(0,story.legs.length-1));
    if(story.answer!==null)ending();
    else if(!story.legs.length)explore(0);
    else if(!result().foe)victory();
    else battle();
  }
  resume();
}
