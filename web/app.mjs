import {inheritance} from './dawn-model.mjs';
import {installArchive} from './archive.mjs';
import {installTide} from './tide.mjs';
import {unlock} from './awards.mjs';
import {installFlight} from './flight.mjs';
import { assetUrl } from './asset-url.mjs';
import { chartPanel } from './sky-chart.mjs';
import { AREAS, HOTSPOTS, PARTY, nextGoal, objective, newGame, interact, activeHero, battleAction, retryBattle, startTrial } from './model.mjs';
import {MEMORIES,OPENING,STORY_DIALOGUES} from './story.mjs';
import { loadGame } from './save.mjs';
import { EQUIPMENT, NPC_DIALOGUES, equipItem, findTreasure, freshProgress, grantVictory, levelForXp, statsFor, visit } from './expansion.mjs';
import { loadProgress, importAdventure, exportAdventure } from './expansion-save.mjs';
import { QUESTS, SHOP, freshLiving, acceptQuest, claimQuest, questStatus, buyItem, tacticalIntent } from './living.mjs';
import { loadLiving } from './living-save.mjs';
import { setDialoguePortrait } from './dialogue-art.mjs';
import { dialogueMood, dialogueCue } from './experience.mjs';
const $ = id => document.getElementById(id);
let state = null;
let nearbyTarget = null;

let progress = freshProgress();
let living = freshLiving();
let saved = false;
let saveQueue = Promise.resolve();
let settings = { volume: .28, reduceMotion: false, fontScale: 1, difficulty: 'normal' };
try {
  const raw = JSON.parse(localStorage.getItem('lumen-veil-settings') || '{}');
  if (typeof raw.volume === 'number' && raw.volume >= 0 && raw.volume <= 1) settings.volume = raw.volume;
  if (typeof raw.reduceMotion === 'boolean') settings.reduceMotion = raw.reduceMotion;
  if (typeof raw.fontScale === 'number' && raw.fontScale >= 1 && raw.fontScale <= 1.2) settings.fontScale = raw.fontScale;
  if (['easy', 'normal', 'hard'].includes(raw.difficulty)) settings.difficulty = raw.difficulty;
} catch { /* Settings may be unavailable in restricted browsing contexts. */ }
function beep(high = false) {
  window.dispatchEvent(new CustomEvent('lv:sfx', { detail: { name: high ? 'confirm' : 'select' } }));
}
function announce() {
  // The quest state and settings are observed by Phaser, ATB and Web Audio.
  // Presentation state is deliberately excluded from old IndexedDB snapshots.
  window.dispatchEvent(new CustomEvent('lv:render', { detail: { state, settings } }));
}
let noticeTimer;
function notice(message, isError = false) {
  const out = $('notice');
  clearTimeout(noticeTimer);
  out.classList.remove('quiet');
  if(!isError)noticeTimer=setTimeout(()=>out.classList.add('quiet'),2600);
  out.textContent = message; out.style.color = isError ? '#ffb7a8' : '';
}
function persistSettings() {
  try { localStorage.setItem('lumen-veil-settings', JSON.stringify(settings)); } catch { /* optional */ }
  document.documentElement.style.setProperty('--text-scale', String(settings.fontScale));
  document.body.classList.toggle('reduce-motion', settings.reduceMotion);
  if (state && !state.battle?.origin) state.difficulty = settings.difficulty;
  window.dispatchEvent(new CustomEvent('lv:settings', { detail: settings }));
}
async function checkpoint() {
  if (!state) return;
  const current = structuredClone(state);
  try {
    const data=exportAdventure(current,progress,living);
    saveQueue=saveQueue.catch(()=>{}).then(()=>importAdventure(data));
    await saveQueue; saved = true; notice('記憶を保存しました。');
  }
  catch (e) { notice(`保存できません：${e?.message || '不明なエラー'}`, true); }
  renderButtons();
}
function availableHotspots(){
  if(!state)return [];
  return HOTSPOTS[state.area].filter(h=>!(h.id==='sena'&&state.flags.sena)&&!(h.id==='ritz'&&state.flags.ritz));
}
function renderButtons() {
  $('btn-save').disabled = !state;
  $('btn-journal').disabled = !state;
  $('btn-gear').disabled = !state||!!state.battle?.origin;
  $('btn-quests').disabled = !state||!!state.battle?.origin;
  $('btn-shop').disabled = !state || state.area !== 'market' || state.phase !== 'explore';
  $('gold-count').textContent = state ? `${living.gold} G` : ''; 
  $('btn-load').disabled = !saved;
  $('btn-title-continue').disabled = !saved;
}
function switchScreen(view) {
  if(document.documentElement.dataset.screen!==view)window.scrollTo(0,0);
  document.documentElement.dataset.screen=view;
  text('hud-area',view==='ending'?'序章　終':state?AREAS[state.area].label:'');
  $('game-screen').classList.toggle('explore-mode', view === 'explore');
  $('title-screen').hidden = view !== 'title';
  $('game-screen').hidden = !['explore', 'battle', 'defeat'].includes(view);
  $('ending-screen').hidden = view !== 'ending';
}
function text(id, value) { $(id).textContent = value; }
function updateGuide() {
  const goal=nextGoal(state);
  const panel=$('journey-guide');
  panel.hidden=!goal;
  if(!goal)return;
  const marker=HOTSPOTS[goal.area]?.find(h=>h.id===goal.id);
  $('journey-goal').textContent=objective(state);
  $('journey-instruction').textContent=marker?`次は「${marker.label}」へ。光る印をタップ、または歩いて近づいてEキーで調べよう。`:'画面の光る印を調べて、物語を進めよう。';
  $('btn-guide-route').disabled=!marker;
}
function showControls() {
  const content=document.createElement('div');content.className='control-guide';
  for(const [heading,description] of [
    ['ゲームパッド','左スティック・十字キーで移動。A で決定、B で手帳・閉じる、X で周辺、Y で案内、Start でメニュー。戦闘は A 攻撃、X 術技、Y 残響、B 防御。'],
    ['1 · 歩く','PC：WASD・矢印キー。スマートフォン：行きたい場所をタップ。'],
    ['2 · 話す・調べる','NPCや光る印に近づき、Eキーか「話す・調べる」を押す。目印をタップしても移動できる。'],
    ['3 · 目的地がわからない','「目的地へ歩く」を押すと、次に進む場所まで自動で歩く。'],
    ['4 · 冒険の記録','上部メニューから保存・装備・依頼を確認。戦闘では敵の予告を見てコマンドを選ぶ。']
  ]){const h=document.createElement('h3');h.textContent=heading;const p=document.createElement('p');p.textContent=description;content.append(h,p);}
  modal('操作ガイド',content);
}
$('btn-guide-help').addEventListener('click',showControls);
$('btn-guide-route').addEventListener('click',()=>{
  const goal=state&&nextGoal(state);
  if(!goal)return;
  $('field-feedback').hidden=true;
  window.dispatchEvent(new CustomEvent('lv:walk',{detail:goal}));
});
window.addEventListener('lv:navigation-feedback',event=>{
  const feedback=$('field-feedback');
  feedback.textContent=event.detail?.message||'進めない場所です。';
  feedback.hidden=false;
});
function renderLine(){
  const portrait=$('line-portrait');
  const label=$('line-speaker');
  const line=state.battle?.log || state.narrative;
  const speaker=state.phase==='explore' && line.match(/^(ノエル|セナ|リッツ|商人ユイ|航路士|星見のエル)「/u)?.[1];
  portrait.hidden=!speaker;
  label.hidden=state.phase!=='explore';
  if(speaker){
    setDialoguePortrait(portrait,speaker,dialogueMood(speaker,line),import.meta.env.BASE_URL);
    label.textContent=speaker;
  }else if(!label.hidden){
    label.textContent='✦　'+AREAS[state.area].label;
  }
  text('narrative', speaker?line.slice(speaker.length):line);
}
function render() {
  if (!state) {

    delete document.documentElement.dataset.fieldArea;
    switchScreen('title'); renderButtons(); announce(); return;
  }
  switchScreen(state.phase);
  renderButtons();
  if (state.phase === 'ending') {
    unlock('LV_DEPART');
    $('ending-screen').classList.toggle('beacon',!!state.flags.chart);
    text('ending-title',state.flags.chart?'おかえり、ミラ。':'名前は、まだここに。');
    text('ending-copy', living.memory.choice==='harbor'?'ミラの名前は港の灯に残った。あの光がある限り、帰る場所を忘れない。':living.memory.choice==='letter'?'ミラへの手紙を胸に、ノエルは次の空へ。今度こそ、この名前を届ける。':state.records.length === 2
      ? '消えた手紙と航海士ミラの名を記録した。小さな光を携え、飛空艇は雲海の向こうへ。'
      : '消えた名前を取り戻す手掛かりを求め、飛空艇は雲海の向こうへ。');
    if(state.flags.chart)$('ending-copy').textContent+=' 三度またたく灯台の東の窓へ、飛空艇の灯で三度、返事をした。';
    announce(); return;
  }
  const area = AREAS[state.area];
  $('landscape').className = `landscape area-${state.area}`;
  document.documentElement.dataset.fieldArea=state.area;
  text('area-kicker', area.kicker.toUpperCase());
  text('area-title', area.label);
  text('area-description', area.description);
  text('scene-location', `${String(Object.keys(AREAS).indexOf(state.area) + 1).padStart(2, '0')} / ${state.area.toUpperCase()}`);
  text('area-index', String(Object.keys(AREAS).indexOf(state.area) + 1).padStart(2, '0'));
  text('objective', objective(state));
  updateGuide();

  renderLine();
  $('battle-panel').hidden = state.phase !== 'battle';
  $('defeat-panel').hidden = state.phase !== 'defeat';
  $('hotspots').hidden = state.phase !== 'explore';
  text('section-title', state.phase === 'explore' ? 'EXPLORE — 探索' : state.phase === 'battle' ? 'COMMAND — 戦闘' : 'DEFEAT — 敗北');
  const hotspots = $('hotspots'); hotspots.replaceChildren();
  if (state.phase === 'explore') for (const h of availableHotspots()) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'hotspot';
    button.dataset.hotspot = h.id;
    const symbol = document.createElement('span'); symbol.className = 'hotspot-symbol'; symbol.textContent = h.icon;
    const content = document.createElement('span');
    const title = document.createElement('strong'); title.textContent = h.label;
    const detail = document.createElement('small'); detail.textContent = h.caption;
    content.append(title, detail); button.append(symbol, content); hotspots.append(button);
    // DOM shortcuts act immediately. Cancel any previous Phaser walk callback so
    // a stale marker cannot send the player back to a prior area.
    button.addEventListener('click', () => selectHotspot(h.id));
  }
  const party = $('party'); party.replaceChildren();
  for (const [i, hero] of state.party.entries()) {
    if ((i===1&&!state.flags.sena)||(i === 2 && !state.flags.ritz)) continue;
    const row = document.createElement('div'); row.className = 'party-member';
    const portrait = document.createElement('span'); portrait.className = 'party-symbol portrait';
    const image = document.createElement('img'); image.src = assetUrl(`portrait-${hero.id}.webp`);
    image.alt = ''; image.loading = 'lazy'; portrait.append(image);
    if (state.phase === 'battle' && i === activeHero(state)) row.classList.add('is-active');
    const info = document.createElement('div');
    const heading = document.createElement('div'); heading.className = 'party-top';
    const name = document.createElement('span'); name.textContent = hero.name;
    const role = document.createElement('small'); role.textContent = `${hero.role} · Lv.${levelForXp(progress.xp[hero.id])}`;
    heading.append(name, role); info.append(heading);
    for (const key of ['hp', 'mp']) {
      const label = document.createElement('div'); label.className = `party-stats ${key}`;
      const l = document.createElement('span'); l.textContent = key.toUpperCase();
      const meter = document.createElement('progress'); meter.max = key === 'hp' ? hero.maxHp : hero.maxMp; meter.value = hero[key];
      meter.setAttribute('aria-label', `${hero.name} ${key.toUpperCase()}`);
      const count = document.createElement('b'); count.textContent = `${hero[key]}/${meter.max}`;
      label.append(l, meter, count); info.append(label);
    }
    row.append(portrait, info); party.append(row);
  }
  $('resonance').value = state.resonance;
  text('resonance-number', `${state.resonance}%`);
  if (state.battle) {
    const b = state.battle;
    text('foe-name', b.origin ? b.name+'　'+(b.count+1)+' / 12 手' : b.name);
    text('hp-number',b.hp+' / '+b.maxHp);
    text('break-number',b.break+' / '+b.maxBreak);
    $('foe-hp').max = b.maxHp; $('foe-hp').value = b.hp;
    $('foe-break').max = b.maxBreak; $('foe-break').value = b.break;
    const turns=2-b.count%2;
    const tactics=b.intent??tacticalIntent({...state,battle:{...b,count:b.count+turns}});
    text('foe-intent', b.stagger ? 'BREAK! 敵の次の行動を妨害できる。' : tactics?.boost ? `${turns}手後　共鳴鐘撃 → 全員　${b.guard.length?'防御中':'防御で軽減・残響で阻止'}` : tactics ? `予測・${turns}手後　${tactics.name} → ${state.party[b.cover??tactics.target].name}${tactics.piercing?'（防御貫通）':''}` : '敵の行動を観察する');
    const heroId = activeHero(state);
    const next=heroId===null?null:[1,2,3].map(offset=>(heroId+offset)%3).find(i=>state.party[i].hp>0&&(i!==2||state.flags.ritz));
    text('active-hero', heroId === null ? '操作できる仲間がいない。' : `${state.party[heroId].name} → ${b.count%2===0?state.party[next??heroId].name+' → 敵':'敵'} · 共鳴 ${state.resonance}%`);
    document.querySelector('[data-command=arts] strong').textContent=heroId===null?'術技':state.party[heroId].art;
    document.querySelector('[data-command=guard] strong').textContent=heroId===0?'かばう':'防御';
    const labels=['崩し 12',['崩し20','全員強化','崩し55'][heroId??0]+' · MP8',state.resonance<100?'共鳴 '+state.resonance+'%':!b.lastAction?'先に攻撃・術技':b.kind==='boss'?'追加 · BREAK':'直前の技を再演','軽減 · MP +10'];
    document.querySelectorAll('#commands small').forEach((el,i)=>el.textContent=labels[i]);
    const echo = document.querySelector('[data-command="echo"]');
    echo.disabled = state.resonance < 100 || !b.lastAction;
    const arts = document.querySelector('[data-command="arts"]'); arts.disabled = heroId === null || state.party[heroId].mp < 8;
  }
  announce();
}
function showNearbyMenu() {
  if(!state||state.phase!=='explore')return;
  const panel=document.createElement('div');panel.className='nearby-menu';
  const note=document.createElement('p');note.textContent='フィールドの光の印をタップするか、近づいてEキーで調べられます。周辺一覧からも選べます。';
  panel.append(note);
  const support=document.createElement('label');support.textContent='移動を省略して調べる（操作支援）';
  const direct=document.createElement('input');direct.type='checkbox';support.prepend(direct);panel.append(support);
  for(const h of availableHotspots()){
    const button=document.createElement('button');button.type='button';button.className='nearby-item';button.dataset.hotspot=h.id;
    button.textContent=`${h.icon} ${h.label} — ${h.caption}`;
    button.addEventListener('click',()=>{
      // Wait for the previous dialog's close event before opening a cinematic
      // conversation. Otherwise its delayed close event tears down the new one.
      const overlay=$('overlay');
      overlay.addEventListener('close',()=>direct.checked?selectHotspot(h.id):window.dispatchEvent(new CustomEvent('lv:walk',{detail:{id:h.id,area:state.area}})),{once:true});
      overlay.close();
    });
    panel.append(button);
  }
  modal('周辺を探す',panel);
}
$('btn-nearby').addEventListener('click',showNearbyMenu);
$('btn-interact').addEventListener('click',()=>{
  if(nearbyTarget&&state?.phase==='explore')window.dispatchEvent(new Event('lv:interact-nearest'));
});
window.addEventListener('lv:proximity',event=>{
  nearbyTarget=event.detail?.id||null;
  $('btn-interact').dataset.targetId=nearbyTarget||'';
  $('field-target-name').textContent=event.detail?.name||'光の印に近づこう';
  $('btn-interact').disabled=!nearbyTarget;
  $('btn-interact').textContent=nearbyTarget?.startsWith('to-')?'進む':nearbyTarget==='escape'?'旅立つ':'話す・調べる';
});
function selectHotspot(id) {
  if (!state || state.phase !== 'explore' || $('overlay').open) return;
  // Cancel any in-flight movement before changing the scene or quest state.
  window.dispatchEvent(new Event('lv:cancel-walk'));
  if(id==='sign'&&state.flags.sena&&!living.memory.restored.includes('street')){openMemory('street',()=>selectHotspot(id));return;}
  if(id==='boss'&&!state.flags.boss&&!living.memory.restored.includes('mira')){openMemories();return;}
  if(id==='escape'&&state.flags.boss&&!living.memory.choice){chooseMemory();return;}
  const old = state;
  state = interact(state, id, living.memory);

  // Observable acknowledgement for async menu-close -> hotspot dispatch.
  const root=document.documentElement;
  root.dataset.lastHotspot=id;
  root.dataset.hotspotSeq=String(Number(root.dataset.hotspotSeq||0)+1);
  $('field-feedback').hidden=true;
  nearbyTarget=null;$('btn-interact').disabled=true;
  $('field-target-name').textContent='光の印に近づこう';
  if (state.area !== old.area) progress = visit(progress, state.area);
  if (id === 'market-cache' || id === 'observatory-cache') progress = findTreasure(progress, id);
  const cue=state.area!==old.area?`area-${state.area}`:state.records.length>old.records.length?'pickup':'select';
  window.dispatchEvent(new CustomEvent('lv:sfx', { detail: { name: cue } }));
  render();
  const dialogue = STORY_DIALOGUES[id] || NPC_DIALOGUES[old.area]?.[id];
  if (dialogue) showConversation(dialogue);
  if(id==='boss'&&old.flags.boss&&old.area==='vault'){
    const box=document.createElement('div');
    const rules=document.createElement('p');
    rules.textContent='十二手で残影を倒そう。HP・MP全快、共鳴ゼロで挑戦。装備とレベルを引き継ぎ、終了時に元の状態へ戻ります。九手以内で最高評価 S。';
    const start=document.createElement('button');
    start.className='primary-btn';
    start.textContent='残影に挑む';
    start.onclick=()=>{$('overlay').close();state=startTrial(state);render();};
    box.append(rules,start);
    modal('忘鐘・残影　／　再戦',box);
  }
  if(id==='chart' && state.area==='dock' && !state.flags.chart && state.records.length===2){
    modal('ミラの航路',chartPanel(()=>{
      $('overlay').close();
      unlock('LV_LIGHTHOUSE');
      state={...state,flags:{...state.flags,chart:true},narrative:'リッツ「行こうよ、灯台へ。うちの船なら、雲の下まで降りられる」'};
      render();
      void checkpoint();
    },name=>window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name}}))));
  }
  if (state.phase !== 'battle') void checkpoint();
}
window.addEventListener('lv:hotspot', event => selectHotspot(event.detail.id));
function afterDialog(action){
 const overlay=$('overlay');
 if(overlay.open){overlay.addEventListener('close',action,{once:true});overlay.close();}else action();
}
function openMemory(id,done=()=>{}){
 const memory=MEMORIES[id];const panel=document.createElement('div');panel.className='memory-puzzle';
 const title=document.createElement('h3');title.textContent=memory.title;panel.append(title);
 for(const clue of memory.clues){const p=document.createElement('p');p.textContent=clue;panel.append(p);}
 const response=document.createElement('p');response.setAttribute('role','status');panel.append(response);
 memory.answers.forEach((answer,index)=>{const button=document.createElement('button');button.textContent=answer;button.dataset.memoryAnswer=String(index);
 button.onclick=()=>{if(index!==memory.correct){response.textContent='セナ「もう一度、二つの痕跡に共通するものを探しましょう」';return;}
 if(!living.memory.restored.includes(id))living.memory.restored.push(id);
 state={...state,narrative:memory.result};render();void checkpoint();
 afterDialog(()=>{showConversation([{speaker:'セナ',line:memory.result}]);if(done)$('overlay').addEventListener('close',done,{once:true});});};panel.append(button);});
 modal('記憶をつなぐ',panel);
}
function openMemories(){
 const panel=document.createElement('div');panel.className='memory-puzzle';
 for(const [id,memory] of Object.entries(MEMORIES)){
 const button=document.createElement('button');const restored=living.memory.restored.includes(id);
 const available=id==='street'?state.flags.sena:id==='maker'?progress.visited.includes('market')&&progress.visited.includes('observatory'):state.records.includes('letter')&&state.records.includes('badge');
 button.textContent=(restored?'✓ ':available?'つなぐ：':'手がかり不足：')+memory.title;
 button.disabled=restored||!available;button.dataset.memory=id;
 button.onclick=()=>afterDialog(()=>openMemory(id));panel.append(button);
 if(!available){const p=document.createElement('p');p.textContent=id==='mira'?'港の手紙と、整備区画の名札を調べよう。':id==='maker'?'市場のユイと観測塔のエルを訪ねよう。':'港の記録士セナと話そう。';panel.append(p);}}
 modal('記憶の手帳',panel);
}
function chooseMemory(){
 const panel=document.createElement('div');panel.className='memory-puzzle';
 const intro=document.createElement('p');intro.textContent='復元した記憶はまだ不安定だ。港の灯に定着させるか、手紙に宿して運ぶか。どちらを選んでも旅は続く。';panel.append(intro);
 for(const [choice,label,detail] of [['harbor','港に名前を残す','港の人々がミラを覚え続ける。'],['letter','手紙に名前を宿す','ノエルがミラの名を次の空へ届ける。']]){
 const button=document.createElement('button');button.textContent=label+' — '+detail;button.dataset.memoryChoice=choice;
 button.onclick=()=>{living.memory.choice=choice;afterDialog(()=>selectHotspot('escape'));};panel.append(button);}
 modal('この名前を、どこへ届ける？',panel);
}
const memoryButton=document.createElement('button');memoryButton.id='btn-memories';memoryButton.textContent='記憶の手帳';memoryButton.onclick=openMemories;document.querySelector('.field-actions').append(memoryButton);
function start() {

  state = newGame(settings.difficulty);
  progress = visit(freshProgress(), 'harbor');
  living = freshLiving();
  beep(true); render(); window.dispatchEvent(new Event('lv:reset-field')); void checkpoint();showConversation(OPENING);
}
async function resume() {
  try {
    await saveQueue.catch(()=>{});
    const result = await loadGame();
    if (!result) { notice('再開できる記録がありません。', true); return; }
    const loadedProgress = await loadProgress();
    const loadedLiving=await loadLiving();
    state = result; progress = loadedProgress; living=loadedLiving; settings.difficulty = state.difficulty;
    persistSettings(); beep(true); render(); window.dispatchEvent(new Event('lv:reset-field')); notice('保存された記憶を読み込みました。');
  } catch (e) { notice(`読み込めません：${e?.message || '不明なエラー'}`, true); }
}
$('title-settings').addEventListener('click',()=>$('btn-settings').click());
function begin(){
  if(!saved){start();return;}
  const box=document.createElement('div');
  box.className='modal-actions';
  const reset=document.createElement('button');
  reset.textContent='今の記録を上書きして始める';
  reset.onclick=()=>{$('overlay').close();start();};
  box.append(reset);
  modal('最初から冒険しますか？',box);
}
$('btn-start').addEventListener('click', begin);
$('btn-new').addEventListener('click', begin);
$('btn-return').addEventListener('click',()=>{
  if(state?.phase!=='ending')return;
  state={...state,phase:'explore',area:'dock',flags:{...state.flags,escaped:false},
    narrative:state.flags.chart?'灯台のある島への航路を記録した。':'出航まで、まだ少し時間がある。手紙と名札を集めて、星図を調べよう。'};
  render();
  window.dispatchEvent(new Event('lv:reset-field'));
  void checkpoint();
});
$('btn-retry').addEventListener('click', () => { state = retryBattle(state); beep(true); render(); });
$('btn-load').addEventListener('click', () => { void resume(); });
$('btn-title-continue').addEventListener('click', () => { void resume(); });
$('btn-save').addEventListener('click', () => { void checkpoint(); });
$('commands').addEventListener('click', event => {
  const command = event.target.closest('button[data-command]');
  if (!command || command.disabled || !state || state.phase !== 'battle') return;
  if (window.__lvAtbReady && !window.__lvAtbReady()) return;
  const before = state;
  state = battleAction(state, command.dataset.command, progress);
  const finished=state.phase==='explore';
  const trial=!!before.battle.origin;
  const won=finished&&(!trial||!!state.trialRank);
  if(won&&!trial&&before.battle.kind!=='boss')unlock('LV_WARDEN');
  if(won&&!trial)progress=grantVictory(progress,before.battle.kind);

  window.dispatchEvent(new CustomEvent('lv:combat', { detail: {
    command: command.dataset.command,
    damage:before.battle.hp-(state.battle?.hp??0),
    hits:before.party.map((hero,i)=>Math.max(0,hero.hp-state.party[i].hp)),
    broke: !!state.battle?.log.includes('BREAK'),
    won,
  } }));
  window.dispatchEvent(new CustomEvent('lv:sfx', { detail: { name: finished ? (won?'victory':'fail') : command.dataset.command } }));
  render();
  if (state.phase === 'explore') void checkpoint();
});
function showConversation(lines) {
  if(!Array.isArray(lines)||lines.length===0)return;
  const container=document.createElement('div');container.className='conversation cinematic-conversation';
  const portraitFrame=document.createElement('div');portraitFrame.className='cinematic-portrait-frame';
  const portrait=document.createElement('img');portrait.className='dialogue-portrait';portrait.alt='';portrait.decoding='async';
  const portraitGlow=document.createElement('div');portraitGlow.className='cinematic-portrait-glow';portraitGlow.setAttribute('aria-hidden','true');
  portraitFrame.append(portraitGlow,portrait);
  const story=document.createElement('div');story.className='cinematic-dialogue-copy';
  const eyebrow=document.createElement('span');eyebrow.className='cinematic-dialogue-eyebrow';eyebrow.textContent='LUMEN VEIL · CONVERSATION';
  const speaker=document.createElement('h3');
  const line=document.createElement('p');line.className='cinematic-dialogue-line';line.setAttribute('aria-live','polite');
  const controls=document.createElement('div');controls.className='cinematic-dialogue-controls';
  const progress=document.createElement('span');progress.className='cinematic-dialogue-progress';progress.setAttribute('aria-label','会話の進行状況');
  const hint=document.createElement('span');hint.className='cinematic-dialogue-hint';hint.textContent='Enter / Space で進む · Esc で閉じる';
  const next=document.createElement('button');next.type='button';next.className='primary-btn cinematic-next';
  controls.append(progress,hint,next);
  const history=document.createElement('details');const summary=document.createElement('summary');summary.textContent='会話履歴';history.append(summary);
  story.append(eyebrow,speaker,line,controls,history);
  container.append(portraitFrame,story);
  let index=0;
  const overlay=$('overlay');
  const controller=new AbortController();
  const cleanup=()=>{
    controller.abort();
    overlay.classList.remove('dialogue-cinematic');
    document.body.classList.remove('dialogue-focus');
    window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name:'dialogue-close'}}));
  };
  overlay.addEventListener('close',cleanup,{once:true,signal:controller.signal});
  const update=()=>{
    const current=lines[index];
    const entry=document.createElement('p');entry.textContent=current.speaker+'：'+current.line;history.append(entry);
    speaker.textContent=current.speaker;
    line.textContent=current.line;
    const mood=dialogueMood(current.speaker,current.line);
    container.dataset.mood=mood;
    portraitFrame.dataset.mood=mood;
    window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name:index===0?'dialogue-open':dialogueCue(mood)}}));
    setDialoguePortrait(portrait,current.speaker,mood,import.meta.env.BASE_URL);
    portraitFrame.dataset.speaker=current.speaker;
    progress.textContent=`${String(index+1).padStart(2,'0')} / ${String(lines.length).padStart(2,'0')}`;
    next.textContent=index===lines.length-1?'会話を終える':'次へ  ›';
    container.classList.remove('cinematic-line-enter');
    // Restart entrance on each line without delaying screen-reader text.
    if(!settings.reduceMotion){void container.offsetWidth;container.classList.add('cinematic-line-enter');}
  };
  const advance=()=>{
    if(index+1>=lines.length){overlay.close();return;}
    index++;update();
  };
  next.addEventListener('click',advance,{signal:controller.signal});
  overlay.addEventListener('keydown',event=>{
    if(event.repeat||!overlay.open)return;
    if(event.key==='Enter'||event.key===' '){
      // Keep the explicit close button keyboard-accessible.
      if(event.target instanceof Element && event.target.closest('#btn-close'))return;
      if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
      event.preventDefault();event.stopPropagation();advance();
    }
  },{capture:true,signal:controller.signal});
  update();
  overlay.classList.add('dialogue-cinematic');
  document.body.classList.add('dialogue-focus');
  modal('会話',container);
  next.focus({preventScroll:true});
}
function openGear() {
  if (!state) return;
  const container = document.createElement('div'); container.className = 'gear-menu';
  const intro = document.createElement('p'); intro.textContent = '戦闘で経験値を獲得し、装備を変えると能力が上がります。'; container.append(intro);
  for (const hero of state.party) {
    if (hero.id === 'ritz' && !state.flags.ritz) continue;
    const row = document.createElement('section'); row.className = 'gear-row';
    const stats = statsFor(progress, hero.id);
    const title = document.createElement('h3'); title.textContent = `${hero.name} · Lv.${stats.level} / EXP ${progress.xp[hero.id]} / 攻撃+${stats.power} 防御+${stats.guard}`; row.append(title);
    for (const slot of ['weapon', 'armor']) {
      const label = document.createElement('label'); label.textContent = slot === 'weapon' ? '武器' : '防具';
      const select = document.createElement('select'); select.dataset.gearHero = hero.id; select.dataset.gearSlot = slot;
      for (const id of progress.found) {
        const item = EQUIPMENT[id];
        if (item.slot !== slot || !item.owners.includes(hero.id)) continue;
        const option = document.createElement('option'); option.value = id; option.textContent = `${item.name} (攻+${item.power} 防+${item.guard})`;
        option.selected = progress.equipment[hero.id][slot] === id; select.append(option);
      }
      select.addEventListener('change', () => {
        try { progress = equipItem(progress, hero.id, select.value); render(); void checkpoint(); openGear(); }
        catch (error) { notice(error.message, true); }
      });
      label.append(select); row.append(label);
    }
    container.append(row);
  }
  modal('装備・育成', container);
}
const gearButton = document.createElement('button');
gearButton.id = 'btn-gear'; gearButton.type = 'button'; gearButton.textContent = '装備・育成'; gearButton.disabled = true;
$('btn-journal').insertAdjacentElement('afterend', gearButton);
gearButton.addEventListener('click', openGear);
const questButton=document.createElement('button');questButton.id='btn-quests';questButton.type='button';questButton.textContent='依頼';questButton.disabled=true;
gearButton.insertAdjacentElement('afterend',questButton);
const shopButton=document.createElement('button');shopButton.id='btn-shop';shopButton.type='button';shopButton.textContent='ショップ';shopButton.disabled=true;
questButton.insertAdjacentElement('afterend',shopButton);
const gold=document.createElement('span');gold.id='gold-count';gold.className='gold-count';shopButton.insertAdjacentElement('afterend',gold);
function openQuests(){
  if(!state)return;
  const panel=document.createElement('div');panel.className='quest-menu';
  const intro=document.createElement('p');intro.textContent='依頼を受け、探索や戦闘で条件を満たしたら報酬を受け取れます。';panel.append(intro);
  for(const [id,quest] of Object.entries(QUESTS)){
    const status=questStatus(living,id,state,progress);
    const row=document.createElement('section');row.className='quest-row';row.dataset.quest=id;
    const title=document.createElement('h3');title.textContent=quest.title;
    const description=document.createElement('p');description.textContent=quest.description;
    const reward=document.createElement('small');reward.textContent=`報酬：${quest.gold} G / 経験値 ${quest.xp}`;
    const button=document.createElement('button');button.type='button';button.dataset.questAction=id;
    button.textContent=status==='available'?'依頼を受ける':status==='ready'?'報酬を受け取る':status==='claimed'?'達成済み':'進行中';
    button.disabled=status==='active'||status==='claimed';
    button.addEventListener('click',()=>{
      try{
        if(status==='available')living=acceptQuest(living,id);
        else if(status==='ready')({living,progress}=claimQuest(living,id,state,progress));
        render();void checkpoint();openQuests();
      }catch(error){notice(error.message,true);}
    });
    row.append(title,description,reward,button);panel.append(row);
  }
  modal('依頼の記録',panel);
}
function openShop(){
  if(!state||state.area!=='market'||state.phase!=='explore')return;
  const panel=document.createElement('div');panel.className='shop-menu';
  const intro=document.createElement('p');intro.textContent=`商人ユイ「旅の支度をしましょう！」 所持金：${living.gold} G`;panel.append(intro);
  for(const [id,item] of Object.entries(SHOP)){
    const row=document.createElement('section');row.className='shop-row';row.dataset.shopItem=id;
    const label=document.createElement('div');label.textContent=`${item.name} — ${item.price} G`;
    const caption=document.createElement('small');caption.textContent=item.description;
    const button=document.createElement('button');button.type='button';button.dataset.buyItem=id;
    const owned=progress.found.includes(id);
    button.textContent=owned?'購入済み':'購入する';button.disabled=owned||living.gold<item.price;
    button.addEventListener('click',()=>{
      try{({living,progress}=buyItem(living,progress,id));render();void checkpoint();openShop();}
      catch(error){notice(error.message,true);}
    });
    row.append(label,caption,button);panel.append(row);
  }
  modal('白帆の市場 — 装備店',panel);
}
questButton.addEventListener('click',openQuests);
shopButton.addEventListener('click',openShop);

function openAdventureMenu(){
  const panel=document.createElement('div');
  panel.className='adventure-menu';
  const description=document.createElement('p');
  description.textContent=state?.phase==='battle'?'戦闘中のセーブは戦闘開始前の探索に戻ります。':'旅の支度と記録';
  panel.append(description);
  if(state?.battle?.origin){
    const retreat=document.createElement('button');
    retreat.className='adventure-menu-item';
    retreat.textContent='再戦を中断して保管庫に戻る';
    retreat.onclick=()=>{state=state.battle.origin;$('overlay').close();render();};
    panel.append(retreat);
  }
  const actions=[
    ['btn-save','セーブする','現在の冒険をこの端末に保存'],
    ['archive','旅の保管庫','手動保存・一括移行・実績'],
    ['btn-load','続きから','保存した冒険を再開'],
    ['btn-journal','冒険の記録','集めた記憶とセーブデータ'],
    ['btn-gear','装備・育成','仲間の装備とレベルを確認'],
    ['btn-quests','依頼を確認','進行中のクエストと報酬'],
    ['btn-shop','ショップ','武器・防具を購入'],
    ['btn-settings','設定','音量・文字サイズ・難易度'],
  ];
  for(const [id,label,detail] of actions){
    const target=$(id);
    if(!target)continue;
    const button=document.createElement('button');
    button.type='button';button.className='adventure-menu-item';
    button.disabled=target.disabled;button.dataset.action=id;
    const title=document.createElement('strong');title.textContent=label;
    const small=document.createElement('small');small.textContent=detail;
    button.append(title,small);
    button.addEventListener('click',()=>{$('overlay').close();target.click();});
    panel.append(button);
  }
  modal('冒険メニュー',panel);
}
$('btn-main-menu').addEventListener('click',openAdventureMenu);
function modal(title, body) {
  window.dispatchEvent(new Event('lv:cancel-walk'));
  text('modal-title', title); $('modal-content').replaceChildren(); $('modal-content').append(body);
  if (!$('overlay').open) $('overlay').showModal();
}
$('btn-close').addEventListener('click', () => $('overlay').close());
$('overlay').addEventListener('click', e => { if (e.target === $('overlay')) $('overlay').close(); });
$('btn-journal').addEventListener('click', () => {
  if (!state) return;
  const container = document.createElement('div');
  const description = document.createElement('p'); description.textContent = `目的：${objective(state)}`; container.append(description);
  const records = [{ id: 'letter', title: '宛名のない手紙', content: '「夜明けを忘れないで」' }, { id: 'badge', title: '航海士ミラの名札', content: '誰かが覚えている限り、名前は消えない。' }];
  const list = document.createElement('div'); list.className = 'modal-list';
  for (const entry of records) { const p = document.createElement('p'); p.textContent = state.records.includes(entry.id) ? `${entry.title} — ${entry.content}` : 'まだ見つけていない記憶'; list.append(p); }
  container.append(list);
  if(state.flags.chart){
    const entry=document.createElement('p');
    entry.textContent='ミラの航路 — 東の窓に、三度の灯火。';
    list.append(entry);
  }
  const actions = document.createElement('div'); actions.className = 'modal-actions';
  const exportButton = document.createElement('button'); exportButton.textContent = 'セーブJSONを書き出す';
  exportButton.addEventListener('click', () => {
    const blob = new Blob([exportAdventure(state, progress, living)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'lumen-veil-adventure-v1.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); notice('セーブデータを書き出しました。');
  });
  const importButton = document.createElement('button'); importButton.textContent = 'セーブJSONを読み込む';
  importButton.addEventListener('click', () => $('import-file').click());
  actions.append(exportButton, importButton); container.append(actions);
  const note = document.createElement('p'); note.textContent = 'セーブはこの端末のブラウザ内に保存されます。端末を変える場合はJSONを移行してください。'; container.append(note);
  modal('冒険の記録', container);
});
$('import-file').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 200_000) { notice('ファイルが大きすぎます。', true); return; }
  try {
    const imported = await importAdventure(await file.text());
    state = imported.state; progress = imported.progress; living=imported.living; saved = true; settings.difficulty = state.difficulty;
    persistSettings(); $('overlay').close(); render(); notice('保存された記憶を取り込みました。');
  } catch (e) { notice(`インポートに失敗：${e?.message || '不正なデータ'}`, true); }
});
$('btn-settings').addEventListener('click', () => {
  const container = document.createElement('div');
  const description = document.createElement('p'); description.textContent = '演出・音量・戦闘難易度を調整できます。設定はこの端末に保持されます。'; container.append(description);
  const controls = [
    { label: 'BGM・効果音の音量', id: 'setting-volume', type: 'range', min: 0, max: 1, step: .05, value: settings.volume },
    { label: '文字サイズ', id: 'setting-font', type: 'range', min: 1, max: 1.2, step: .1, value: settings.fontScale },
    { label: '演出を減らす', id: 'setting-reduce', type: 'checkbox', value: settings.reduceMotion },
  ];
  for (const cfg of controls) {
    const label = document.createElement('label'); label.className = 'setting-row'; label.textContent = cfg.label;
    const input = document.createElement('input'); input.id = cfg.id; input.type = cfg.type;
    if (cfg.type === 'checkbox') input.checked = cfg.value;
    else { input.min = cfg.min; input.max = cfg.max; input.step = cfg.step; input.value = cfg.value; }
    input.addEventListener('input', () => {
      if (cfg.id === 'setting-volume') settings.volume = Number(input.value);
      if (cfg.id === 'setting-font') settings.fontScale = Number(input.value);
      if (cfg.id === 'setting-reduce') settings.reduceMotion = input.checked;
      persistSettings();
    }); label.append(input); container.append(label);
  }
  const difficulty = document.createElement('label'); difficulty.className = 'setting-row'; difficulty.textContent = '難易度';
  const options = document.createElement('select');
  for (const [value, name] of [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']]) {
    const option = document.createElement('option'); option.value = value; option.textContent = name;
    if (value === settings.difficulty) option.selected = true;
    options.append(option);
  }
  options.addEventListener('change', () => { settings.difficulty = options.value; persistSettings(); if (state) void checkpoint(); });
  options.disabled=!!state?.battle?.origin;
  difficulty.append(options); container.append(difficulty);
  modal('設定', container);
});
document.addEventListener('keydown', event => {
  if ($('overlay').open || event.altKey || event.ctrlKey || event.metaKey) return;
  if(!state){
    const options=[...document.querySelectorAll('.title-actions button:enabled')];
    const index=options.indexOf(document.activeElement);
    if(['ArrowUp','ArrowDown'].includes(event.key)){
      event.preventDefault();
      options[index<0?0:(index+options.length+(event.key==='ArrowUp'?-1:1))%options.length].focus();
    }else if(event.key==='Enter'&&index<0&&!event.repeat){event.preventDefault();options[0].click();}
    return;
  }
  if(event.key==='Escape'&&!event.repeat){event.preventDefault();openAdventureMenu();return;}
  if(event.repeat)return;
  // Handle short taps even when both keyboard events arrive in a single frame.
  if(state.phase==='explore'&&event.key.toLowerCase()==='e'&&!event.target?.closest?.('input,select,textarea')){
    event.preventDefault();
    window.dispatchEvent(new Event('lv:interact-nearest'));
    return;
  }
  if (state.phase === 'battle' && /^[1-4]$/.test(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
    const command = $('commands').querySelectorAll('button')[Number(event.key) - 1];
    if (command && !command.disabled) { command.click(); event.preventDefault(); }
    else if(window.__lvAtbReady?.()){
      notice(event.key==='3'?'残響には共鳴100％と直前の攻撃か術技が必要です。':'MPが足りません。防御で回復できます。');
      beep();
    }
  }
  if (state.phase === 'explore' && $('hotspots').contains(document.activeElement) && ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(event.key)) {
    const buttons = [...$('hotspots').querySelectorAll('button')];
    if (!buttons.length) return;
    const current = buttons.indexOf(document.activeElement);
    const direction = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1;
    buttons[(current + buttons.length + direction) % buttons.length].focus(); event.preventDefault();
  }
});
let departure=inheritance();
try {
  const existing = await loadGame();
  if(existing)departure=inheritance(existing,await loadProgress(),await loadLiving());
  saved = !!existing;
  notice(saved ? '保存された記憶があります。「続きから」で再開できます。' : '記憶は、この端末に保存されます。');
} catch (e) { notice(`保存領域を確認できません：${e.message}`, true); }
persistSettings();
render();
installFlight(()=>state,()=>settings);
installTide(()=>state?inheritance(state,progress,living):departure);
installArchive({modal,write:importAdventure,read:async()=>{
  await saveQueue;
  const s=state??await loadGame();
  return s?JSON.parse(exportAdventure(s,state?progress:await loadProgress(),state?living:await loadLiving())):null;
}});

document.documentElement.dataset.lumenReady='true';
