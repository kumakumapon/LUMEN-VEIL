import type { GameView } from './types';

export const stick={x:0,y:0};
let held:boolean[]=[];
let repeat=0;
const click=(id:string)=>document.getElementById(id)?.click();
const key=(key:string)=>document.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
function menu(scope:Element,button:number){
  const items=[...scope.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,a[href]')]
    .filter(e=>e.getClientRects().length&&e.id!=='btn-close');
  const i=items.indexOf(document.activeElement as HTMLElement);
  const current=items[i];
  if(button===0){(current??items[0])?.click();return;}
  if(button<12)return;
  const step=button===12||button===14?-1:1;
  if(button>=14){
    if(current instanceof HTMLInputElement&&current.type==='range'){
      current.stepUp(step);current.dispatchEvent(new Event('input'));return;
    }
    if(current instanceof HTMLSelectElement){
      current.selectedIndex=Math.max(0,Math.min(current.length-1,current.selectedIndex+step));
      current.dispatchEvent(new Event('change'));return;
    }
  }
  items[i<0?0:(i+step+items.length)%items.length]?.focus();
}
function command(state:GameView|null,b:number){
  const tide=document.querySelector('#tide:not([hidden])');
  if(tide){
    if(b===1||b===9)key('Escape');
    else if(tide.querySelector('.town-dialog'))menu(tide.querySelector('.town-dialog')!,b);
    else if(tide.querySelector('.district')){
      if(b===0)key('e');if(b===2)key('m');if(b===3)key('f');
    }
    else if(tide.querySelector('.sea-grid')){
      const control=({0:' ',2:'z',3:'q',4:'r',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'} as Record<number,string>)[b];
      if(control)key(control);
    }else menu(tide,b);
    return;
  }
  const flight=document.getElementById('flight')!;
  if(!flight.hidden){
    if(b===1||b===9){key('Escape');return;}
    if(flight.dataset.mode==='board'){
      const control=({0:'f',2:'z',3:'h',4:'r',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'} as Record<number,string>)[b];
      if(control)key(control);
    }else menu(flight,b);
    return;
  }
  const overlay=document.querySelector('dialog[open]');
  if(overlay){
    if(b===1||b===9)click('btn-close');else menu(overlay,b);
    return;
  }
  if(!state){menu(document.querySelector('.title-actions')!,b);return;}
  if(state.phase==='ending'){menu(document.querySelector('.ending-options')!,b);return;}
  if(b===9){click('btn-main-menu');return;}
  if(state.phase==='battle'){if(b<4)key(['1','4','2','3'][b]);return;}
  if(state.phase==='defeat'){if(b===0)click('btn-retry');return;}
  if(b<4)click(['btn-interact','btn-memories','btn-nearby','btn-guide-route'][b]);
}

export function pollPad(now:number,state:GameView|null){
  stick.x=stick.y=0;
  if(document.hidden||!navigator.getGamepads||!document.documentElement.dataset.lumenReady)return;
  let pad;
  try{pad=Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard');}catch{return;}
  if(!pad){if(held.length)document.body.classList.remove('pad');held=[];return;}
  const down=pad.buttons.map(b=>b.pressed);
  const [x,y]=pad.axes;
  const field=!!document.querySelector('.district:not(:has(.town-dialog))')||(state?.phase==='explore'&&!document.querySelector('dialog[open],body.flying'));
  if(field){
    const m=Math.hypot(x,y);
    if(m>.24){
      const rate=Math.min(1,(m-.24)/.76)/m;
      stick.x=x*rate;stick.y=y*rate;
    }
    if(down[12]||down[13]||down[14]||down[15]){
      stick.x=Number(down[15])-Number(down[14]);stick.y=Number(down[13])-Number(down[12]);
    }
  }else if(Math.max(Math.abs(x),Math.abs(y))>.58){
    down[Math.abs(x)>Math.abs(y)?x<0?14:15:y<0?12:13]=true;
  }
  for(const b of [0,1,2,3,4,9,12,13,14,15]){
    if(!down[b]||(field&&b>=12))continue;
    if(held[b]&&(b<12||now<repeat||document.querySelector('body.flying #flight[data-mode=board],.sea-grid')))continue;
    repeat=now+(held[b]?155:410);
    document.body.classList.add('pad');
    command(state,b);break;
  }
  held=down;
}
