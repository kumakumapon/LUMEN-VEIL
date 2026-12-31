import {parseSave,AREAS} from './model.mjs';
import {parseProgress} from './expansion.mjs';
import {parseLiving} from './living.mjs';
import {restore,express,replay} from './routes.mjs';
import {parseTide} from './tide-model.mjs';
import {awards,earned,unlock} from './awards.mjs';

const keys=['lv-airmail-1','lv-airmail-1-daily','lv-tide'];
function daily(d){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d.day)||typeof d.path!=='string'||!/^[0123]{0,60}$/.test(d.path))throw Error('速達便の形式が不正です');
  const {route,pilot,par}=express(d.day);
  if(!replay(12,pilot,d.path,route)||!(d.best===null||Number.isInteger(d.best)&&d.best>=par&&d.best<=60))throw Error('速達便の記録が不正です');
  return {day:d.day,path:d.path,best:d.best};
}
export function decodeArchive(text){
  if(typeof text!=='string'||text.length>200000)throw Error('ファイルが大きすぎます');
  const raw=JSON.parse(text);
  if(raw?.format!=='lv-archive-1'||!Number.isSafeInteger(raw.time)||!Number.isFinite(new Date(raw.time).getTime()))throw Error('一括保存ファイルを選択してください');
  let adventure=null;
  if(raw.adventure!==null){
    const s=raw.adventure;
    adventure={...parseSave(JSON.stringify(s)),expansion:parseProgress(s.expansion),living:parseLiving(s.living)};
  }
  const flight=raw.flight===null?null:restore(JSON.stringify(raw.flight));
  const expressLog=raw.expressLog===null?null:daily(raw.expressLog);
  const tide=raw.tide===null?null:parseTide(raw.tide);
  if(!adventure&&!flight&&!expressLog&&!tide)throw Error('保存する旅がありません');
  return {format:raw.format,time:raw.time,adventure,flight,expressLog,tide};
}
const describe=d=>[new Date(d.time).toLocaleString('ja-JP'),d.adventure&&AREAS[d.adventure.area].label,
 d.flight&&'航路 '+d.flight.levels.length+'/12',d.tide&&(d.tide.dawn?'続編 '+(d.tide.dawn.answer!==null?'完':d.tide.dawn.legs.length+'/8'):'第一章 '+(d.tide.ending!==null?'完':d.tide.stage+1+'/5'))].filter(Boolean).join('　');
export function installArchive({modal,read,write}){
  const platform=globalThis.lumenPlatform;
  const slot=i=>'lv-slot-'+i;
  let busy=false;
  const panel=document.createElement('div');panel.className='archive';
  const message=document.createElement('p');message.role='status';
  function button(parent,label,fn){
    const b=document.createElement('button');b.textContent=label;
    b.onclick=async()=>{
      if(busy)return;
      busy=true;
      try{await fn();}catch(e){message.textContent='処理できませんでした。'+e.message;}
      finally{busy=false;}
    };
    parent.append(b);return b;
  }
  function confirm(label,fn){
    panel.replaceChildren(message);message.textContent=label;
    button(panel,'戻る',()=>open()).focus();
    button(panel,'実行する',fn);
  }
  async function snapshot(){
    const [flight,expressLog,tide]=keys.map(k=>JSON.parse(localStorage.getItem(k)));
    const adventure=await read();
    if(!adventure&&!flight&&!expressLog&&!tide)return null;
    return decodeArchive(JSON.stringify({format:'lv-archive-1',time:Date.now(),adventure,flight,expressLog,tide}));
  }
  async function saveText(){
    const data=await snapshot();
    if(!data)throw Error('旅を始めてから保存してください');
    return JSON.stringify(data);
  }
  function load(raw){
    const data=decodeArchive(raw);
    confirm(describe(data)+' を復元します。含まれる章の進行を置き換え、タイトルに戻ります。',async()=>{
      const previous=await snapshot();
      const old=keys.map(k=>localStorage.getItem(k));
      if(previous)localStorage.setItem(slot(0),JSON.stringify(previous));
      try{
        [data.flight,data.expressLog,data.tide].forEach((v,i)=>{if(v)localStorage.setItem(keys[i],JSON.stringify(v));});
        if(data.adventure)await write(JSON.stringify(data.adventure));
      }catch(err){
        old.forEach((v,i)=>v===null?localStorage.removeItem(keys[i]):localStorage.setItem(keys[i],v));
        throw err;
      }
      location.reload();
    });
  }
  function open(note=''){
    panel.replaceChildren(message);message.textContent=note||'自動保存とは別に、序章・第一章・航海を一緒に記録します。';
    for(const i of [1,2,3,0]){
      const raw=localStorage.getItem(slot(i));
      if(i===0&&!raw)continue;
      const row=document.createElement('section'),title=document.createElement('span');
      let desc='空き',valid=false;
      if(raw)try{desc=describe(decodeArchive(raw));valid=true;}catch{desc='読み込み不可';}
      title.textContent=(i?'0'+i:'復元前')+'　'+desc;row.append(title);panel.append(row);
      if(i){
        const save=async()=>{localStorage.setItem(slot(i),await saveText());open('保存しました。');};
        button(row,'記録',()=>raw?confirm('記録 '+i+' を上書きしますか？',save):save());
      }
      if(valid)button(row,'復元',()=>load(raw));
    }
    button(panel,'一括書き出し',async()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([await saveText()],{type:'application/json'}));
      a.download='lumen-veil-archive.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    });
    button(panel,'一括読み込み',()=>{
      const file=document.createElement('input');file.type='file';file.accept='.json';
      file.onchange=async()=>{
        try{
          const f=file.files[0];if(!f)return;
          if(f.size>200000)throw Error('ファイルが大きすぎます');
          load(await f.text());
        }catch(e){message.textContent=e.message;}
      };file.click();
    });
    if(platform)void platform.connected().then(ok=>{
      if(!ok||!panel.contains(list))return;
      button(panel,'Steamへ保存',()=>confirm('Steam Cloud の記録を上書きしますか？',async()=>{
        if(!await platform.upload(await saveText()))throw Error('Steam Cloud に保存できません');
        open('Steam Cloud に保存しました。');
      }));
      button(panel,'Steamから復元',async()=>{
        const raw=await platform.download();
        if(!raw)throw Error('Steam Cloud に読み込める記録がありません');
        load(raw);
      });
    });
    const list=document.createElement('p'),done=earned();
    list.textContent='実績 '+done.length+' / '+Object.keys(awards).length+'　'+Object.entries(awards).map(([id,title])=>(done.includes(id)?'✦ ':'◇ ')+title).join('　');
    panel.append(list);
    modal('旅の保管庫',panel);
  }
  earned().forEach(unlock);
  document.getElementById('archive').onclick=()=>open();
}
