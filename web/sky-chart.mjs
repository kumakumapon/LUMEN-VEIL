// A lit star is one bit. Every switch is its own inverse.
export const COMPLETE = 0x1ff;
export function flip(mask, index) {
  if (!Number.isInteger(index) || index < 0 || index > 8) return mask;
  const row = Math.floor(index / 3), col = index % 3;
  for (let i = 0; i < 9; i++) {
    if (Math.abs(row - Math.floor(i / 3)) + Math.abs(col - i % 3) <= 1) mask ^= 1 << i;
  }
  return mask;
}
const chapters = [
  { name:'消印', switches:[0,7], line:'夜明けを忘れないで。まだ暗いうちに、東の窓を三度、灯して。' },
  { name:'帰港信号', switches:[2,3,8], line:'灯りが三度またたいた。雲の下に、地図にない小さな島がある。' },
  { name:'ミラの航路', switches:[0,2,4,7], line:'その島の灯台守へ。約束どおり、今度の休みは帰ります。娘のミラより。' },
];
export const charts = chapters.map(c => ({...c, initial:c.switches.reduce(flip, COMPLETE)}));

export function chartPanel(onComplete, sound) {
  const panel=document.createElement('section');
  panel.className='star-map';
  panel.innerHTML=`<h3></h3><p>星を押すと、上下左右の隣の星も一緒に反転します。<br>九つすべてを灯して、航路をつないでください。</p>
    <div class="stars"></div><p role="status"></p>
    <div class="modal-actions"><button>やり直す</button><button>次の一手</button><button>次へ</button></div>`;
  const grid=panel.querySelector('.stars');
  const status=panel.querySelector('[role=status]');
  const [reset,hint,next]=panel.querySelectorAll('button');
  let level=0, mask=0, moves=0, remaining;
  function update(){
    const clear=mask===COMPLETE;
    panel.querySelector('h3').textContent=`0${level+1} / 03　${charts[level].name}`;
    for(const [i,star] of [...grid.children].entries()){
      const lit=!!(mask & (1<<i));
      star.setAttribute('aria-pressed',String(lit));
      star.textContent=lit?'✦':'✧';
      star.classList.remove('hint');
      star.disabled=clear;
    }
    status.textContent=clear?charts[level].line:`${moves} 手　·　${mask.toString(2).replaceAll('0','').length} / 9 点灯`;
    next.hidden=!clear;
    reset.hidden=hint.hidden=clear;
    next.textContent=level===2?'航路を記録する':'次の星図へ';
    if(clear)next.focus({preventScroll:true});
  }
  function restart(){
    mask=charts[level].initial;
    remaining=new Set(charts[level].switches);
    moves=0;
    update();
  }
  for(let i=0;i<9;i++){
    const star=document.createElement('button');
    star.setAttribute('aria-label',`星 ${i+1}`);
    star.onclick=()=>{
      mask=flip(mask,i);
      if(!remaining.delete(i))remaining.add(i);
      moves++;
      sound(mask===COMPLETE?'pickup':'dialogue-next');
      update();
    };
    grid.append(star);
  }
  reset.onclick=restart;
  hint.onclick=()=>grid.children[remaining.values().next().value].classList.add('hint');
  next.onclick=()=>{
    if(level===2){onComplete();return;}
    level++;
    restart();
    grid.children[0].focus();
  };
  restart();
  return panel;
}
