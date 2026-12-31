import type { GameView, Settings } from './types';

type Mood = 'sun' | 'squall' | 'stars' | 'harbor' | 'corridor' | 'vault' | 'dock' | 'battle' | 'ending' | 'title' | 'market' | 'observatory';
const MELODIES: Record<Mood, number[]> = {
  sun:      [69,73,76,78,81,76,73,71,69,64,66,73,71,68,64,66],
  squall:   [50,57,60,62,65,60,57,55,53,57,60,64,63,60,57,52],
  stars:    [71,78,83,81,76,73,74,78,76,71,69,73,78,76,74,69],
  title:    [64, 67, 71, 74, 71, 67, 64, 59, 62, 66, 69, 71, 69, 66, 62, 59],
  harbor:   [64, 67, 71, 69, 67, 64, 62, 59, 64, 66, 69, 71, 69, 66, 64, 62],
  corridor: [57, 60, 64, 62, 60, 57, 55, 52, 57, 60, 62, 64, 62, 59, 57, 55],
  vault:    [53, 56, 60, 58, 56, 53, 51, 48, 53, 55, 58, 60, 58, 55, 53, 48],
  dock:     [69, 72, 76, 74, 72, 69, 67, 64, 69, 71, 74, 76, 74, 71, 69, 67],
  market:   [62, 66, 69, 74, 71, 69, 66, 62, 64, 67, 71, 74, 69, 67, 64, 62],
  observatory: [64, 71, 76, 74, 71, 67, 64, 60, 64, 69, 74, 76, 71, 69, 67, 64],
  battle:   [57, 64, 60, 67, 57, 65, 60, 69, 59, 66, 62, 69, 59, 67, 62, 71],
  ending:   [64, 69, 71, 76, 74, 71, 69, 67, 64, 67, 71, 74, 76, 74, 69, 64],
};
const MIDI=(n:number):number=>440*Math.pow(2,(n-69)/12);

// Eighth-note length and eight bars of signed roots (negative for minor).
const charts: Record<Mood,[number,number[]]>={
  sun:[.256,[45,40,-42,38,-47,45,38,40]],
  squall:[.192,[-38,46,-43,45,-38,41,39,45]],
  stars:[.405,[-47,43,38,45,-40,-47,43,42]],
  title:[.36,[-40,43,38,-47,36,43,-45,38]],
  harbor:[.293,[43,38,-40,36,43,-47,36,38]],
  corridor:[.314,[-45,41,-40,43,-45,36,41,40]],
  vault:[.43,[-41,37,44,-39,-41,37,-46,36]],
  market:[.238,[38,43,45,38,-47,43,-40,45]],
  observatory:[.39,[-40,36,43,38,-45,-40,36,38]],
  battle:[.172,[-45,41,43,-40,41,-38,-45,40]],
  dock:[.328,[-45,36,43,41,36,-40,41,43]],
  ending:[.372,[36,43,-45,41,-38,-40,41,36]]
};
const sky:Mood[]=['sun','squall','stars','battle'];
export class OriginalScore {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private started = false;
  private volume = .28;
  private mood: Mood = 'title';
  private step = 0;
  private next = 0;
  private ticker: number | null = null;
  private isHidden = document.hidden;

  constructor() {
    document.addEventListener('pointerdown', () => { void this.unlock(); }, { capture: true });
    document.addEventListener('keydown', () => { void this.unlock(); }, { capture: true });
    document.addEventListener('visibilitychange', () => { this.isHidden = document.hidden; void this.updateSuspend(); });
    window.addEventListener('pagehide', () => { void this.context?.suspend(); });
  }
  private async unlock():Promise<void>{
    if(this.volume<=0 || this.isHidden)return;
    if(!this.context){
      const Context=window.AudioContext;
      if(!Context)return;
      this.context=new Context();
      this.master=this.context.createGain();
      this.master.connect(this.context.destination);
      this.master.gain.setValueAtTime(Math.max(0,this.volume*.22),this.context.currentTime);
    }
    try { if(this.context.state==='suspended') await this.context.resume(); } catch { return; }
    if(!this.started){
      this.started=true;this.next=this.context.currentTime+.07;
      this.ticker=window.setInterval(()=>this.schedule(),120);
    }
  }
  private async updateSuspend():Promise<void>{
    if(!this.context)return;
    try{
      if(this.isHidden || this.volume<=0){ if(this.context.state==='running')await this.context.suspend(); }
      else if(this.started && this.context.state==='suspended'){ await this.context.resume(); this.next=this.context.currentTime+.05; }
    }catch{ /* restricted audio policy: silently keep playing the game */ }
  }
  setSettings(settings: Pick<Settings,'volume'>):void{
    this.volume=Number.isFinite(settings.volume)?Math.max(0,Math.min(1,settings.volume)):.28;
    if(this.master&&this.context){this.master.gain.setTargetAtTime(this.volume*.22,this.context.currentTime,.07);}
    void this.updateSuspend();
  }
  private base:Mood='title';
  private flying=false;
  private pressure=false;
  setFlight(act:number):void{
    this.flying=!!sky[act];
    this.change(sky[act]??this.base);
  }
  private change(newMood:Mood):void{
    if(this.mood!==newMood){this.mood=newMood;this.step=0;if(this.context)this.next=this.context.currentTime+.08;}
  }
  setGame(state:GameView|null):void{
    this.pressure=!!state?.battle&&state.battle.hp<=state.battle.maxHp*.4;
    this.base=!state?'title':state.phase==='battle'?'battle':state.phase==='ending'?'ending':state.area;
    if(!this.flying)this.change(this.base);
  }
  private play(freq:number,time:number,duration:number,amount:number,type:OscillatorType='sine',attack=.012):void{
    if(!this.context||!this.master||this.volume<=0)return;
    const osc=this.context.createOscillator(),env=this.context.createGain();
    osc.type=type;osc.frequency.setValueAtTime(freq,time);
    env.gain.setValueAtTime(.0001,time);
    env.gain.exponentialRampToValueAtTime(Math.max(.0001,amount),time+attack);
    env.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(env).connect(this.master);
    osc.start(time);osc.stop(time+duration+.025);
  }
  private schedule():void{
    if(!this.context||this.context.state!=='running'||this.isHidden)return;
    const [pulse,roots]=charts[this.mood];
    const urgent=this.mood==='battle'||this.mood==='squall';
    const bells=['observatory','stars','dock'].includes(this.mood);
    const beat=this.mood==='battle'&&this.pressure?pulse*.88:pulse;
    // Keep only a short lookahead. Paused tabs do not accumulate queued notes.
    if(this.next<this.context.currentTime) this.next=this.context.currentTime+.03;
    let safety=0;
    while(this.next<this.context.currentTime+.26 && safety++<4){
      const bar=Math.floor(this.step/8)%32,tick=this.step%8;
      const root=roots[bar%8],bass=Math.abs(root);
      const chord=[0,root<0?3:4,7,12,14,19];
      const time=this.next;
      if(tick===0){
        this.play(MIDI(bass),time,beat*7,.29,'triangle',.038);
        for(const degree of [1,2,3])this.play(MIDI(bass+12+chord[degree]),time,beat*10,.11,'sine',beat*1.4);
      }
      const pattern=bar%2?[2,1,3,4,2,3,1,2]:[0,2,3,1,4,2,3,5];
      if(urgent||tick%2===1||bar>=16&&bar<24){
        const note=MIDI(bass+12+chord[pattern[tick]]);
        this.play(note,time,beat*2.8,urgent?.13:.10,urgent?'triangle':'sine');
        if(bells)this.play(note*2.003,time,.62,.034);
      }
      if(urgent&&[0,3,4,6].includes(tick)){
        this.play(MIDI(bass+(tick===3?7:0)),time,.25,.28,'triangle');
        this.play(62,time,.17,.3);
      }
      // Leave the last two bars of each phrase open for the harp.
      if(bar%8<6&&[0,3,5,6].includes(tick)){
        const index=(bar*4+[0,3,5,6].indexOf(tick)+Math.floor(bar/8)*3)%16;
        const theme=MELODIES[this.mood][index]+(bar>=16&&bar<24?12:0);
        // Resolve downbeats into the current triad. Allow passing tones on offbeats.
        let pitch=theme;
        if(!tick){
          const distances=chord.slice(0,3).map(d=>((bass+d-theme+126)%12)-6);
          pitch+=distances.reduce((a,b)=>Math.abs(a)<Math.abs(b)?a:b);
        }
        const note=MIDI(pitch);
        this.play(note,time,beat*(tick===0?5:2.6),.18,bells?'sine':'triangle',bells?.009:.048);
        if(bells||this.mood==='sun')this.play(note*2,time,beat*2,.045);
      }
      this.next+=beat;this.step++;
    }
  }
  effect(name:string):void{
    if(!this.context||this.context.state!=='running'||this.volume<=0||this.isHidden)return;
    const now=this.context.currentTime+.005;
    // A distant reply from the cove or the approaching ferry.
    if((name==='whale'||name==='ferry')&&this.master){
      const whale=name==='whale',end=now+(whale?2.1:1.5);
      const volume=this.context.createGain();
      volume.gain.setValueAtTime(.0001,now);
      volume.gain.linearRampToValueAtTime(whale?.13:.095,now+.25);
      volume.gain.exponentialRampToValueAtTime(.0001,end);
      volume.connect(this.master);
      for(const ratio of (whale?[1,2.01]:[1,1.016,1.5])){
        const voice=this.context.createOscillator();
        voice.type=whale?'sine':'triangle';
        voice.frequency.setValueAtTime((whale?162:115)*ratio,now);
        voice.frequency.exponentialRampToValueAtTime((whale?294:130)*ratio,now+(whale?.72:.09));
        voice.frequency.exponentialRampToValueAtTime((whale?118:124)*ratio,end);
        voice.connect(volume);voice.start(now);voice.stop(end);
      }
      return;
    }
    if(name==='metalStep'){this.play(760,now,.077,.024,'triangle');name='step';}
    if(['impact','bump','step','attack'].includes(name)&&this.master){
      const soft=name==='step'||name==='bump';
      const duration=soft?.064:.18;
      const osc=this.context.createOscillator(),gain=this.context.createGain();
      osc.type=soft?'sine':'triangle';
      osc.frequency.setValueAtTime(name==='step'?136:name==='bump'?94:320,now);
      osc.frequency.exponentialRampToValueAtTime(40,now+duration);
      gain.gain.setValueAtTime(soft?.22:.52,now);
      gain.gain.exponentialRampToValueAtTime(.001,now+duration);
      osc.connect(gain).connect(this.master);
      osc.start(now);osc.stop(now+duration);
      if(name!=='attack')return;
    }
    const patterns:Record<string,number[]>={
      rescue:[72,79,83,86],current:[62,69,74,81,86],sail:[54,61],select:[75],confirm:[71,79],attack:[57,67],arts:[64,71,83],echo:[59,66,74,86],guard:[48,60],
      break:[48,64,79],victory:[64,69,76,81],step:[47],pickup:[71,76,83],fail:[51,48],
      'dialogue-open':[67,74], 'dialogue-next':[71], 'dialogue-close':[64,57],
      'dialogue-warm':[69,76], 'dialogue-hope':[71,78,83],
      'dialogue-curious':[65,72], 'dialogue-tense':[54,59],
      'area-harbor':[67,74], 'area-corridor':[57,64],
      'area-vault':[53,60], 'area-dock':[69,76],
      'area-market':[66,74], 'area-observatory':[71,76],
    };
    const notes=patterns[name]||patterns.select;
    const dialogue=name.startsWith('dialogue-')||name.startsWith('area-');
    notes.forEach((pitch,i)=>this.play(
      MIDI(pitch),now+i*(dialogue?.085:.045),
      name==='step'?.045:dialogue?.18:.12,
      name==='step'?.04:dialogue?.095:.17,
      dialogue||name==='guard'?'sine':'triangle'
    ));
  }
}
