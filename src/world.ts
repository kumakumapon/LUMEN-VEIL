import {perform,stopAction,warmPoses} from '../web/choreography.mjs';
import {walkingSheet,crew,frames,turn,views,pivotSpeed,cellW,cellH} from '../web/stride.mjs';
import {stick} from './gamepad';
import { assetUrl } from '../web/asset-url.mjs';
import Phaser from 'phaser';
import { activeHero, nextGoal } from '../web/model.mjs';
import { battleArtLayout, fitArtwork } from './battle-art';
import type { Area, GameEvent, GameView, Command } from './types';
import { OBSTACLES, routeTo, walkable } from './navigation';
import { drawFieldFigure, FIELD_ACTORS, FACINGS, facingFromDelta, fieldTextureKey } from './field-characters';
import { tintFieldActor } from './field-lighting';
import type { FieldActor, Facing } from './field-characters';

type Point = { x: number; y: number };
const SITES: Record<Area, Record<string, Point>> = {
  harbor: { sena: { x: .65, y: .62 }, sign: { x: .42, y: .49 }, letter: { x: .31, y: .61 }, 'to-corridor': { x: .90, y: .68 }, 'to-market': { x:.108,y:.50 }, 'to-observatory': { x:.84,y:.42 } },
  corridor: { ritz: { x: .75, y: .55 }, lamp: { x: .45, y: .46 }, badge: { x: .29, y: .66 }, key: { x: .56, y: .69 }, 'to-vault': { x: .90, y: .48 }, 'to-harbor': { x: .14, y: .60 } },
  vault: { boss: { x: .41, y: .47 }, 'to-dock': { x: .84, y: .61 }, 'to-corridor': { x: .13, y: .61 } },
  dock: { chart:{x:.36,y:.49}, escape: { x: .80, y: .53 }, 'to-vault': { x: .17, y: .57 } },
  market: { merchant: { x: .69, y: .50 }, navigator: { x: .28, y: .48 }, 'market-cache': { x: .84, y: .73 }, 'to-harbor': { x: .09, y: .56 } },
  observatory: { scholar: { x: .67, y: .48 }, 'observatory-cache': { x: .34, y: .72 }, 'to-harbor': { x: .14, y: .64 } },
};
const ASSET_NAMES: Record<Area, string> = { harbor: 'scene-harbor', corridor: 'scene-corridor', vault: 'vault', dock: 'scene-dock', market: 'scene-market', observatory: 'scene-observatory' };
const LABELS: Record<string, string> = {
  chart:'ミラの航路', sena: 'セナ', sign: '記憶灯', letter: '手紙', 'to-corridor': '整備区画',
  ritz: 'リッツ', lamp: '修復', badge: '名札', key: '鍵', 'to-vault': '保管庫',
  boss: '忘鐘', 'to-dock': '船着き場', 'to-harbor': '港', escape: '飛空艇',
  'to-market': '市場', 'to-observatory': '観測塔', merchant: '商人ユイ', navigator: '航路士', scholar: '星見のエル', 'market-cache': '装備箱', 'observatory-cache': '星図の箱',
};

/** Canvas/animation belongs here. Quest and save state stay in the original v1 model. */
export class WorldScene extends Phaser.Scene {
  private state: GameView | null = null;
  private sceneKey = '';
  private bg: Phaser.GameObjects.Image | null = null;
  private avatars: Phaser.GameObjects.Sprite[] = [];
  private turns=new WeakMap<Phaser.GameObjects.Sprite,object>();
  private facingBySprite = new WeakMap<Phaser.GameObjects.Sprite,Facing>();
  private loadedAtlases = new Set<FieldActor>();
  private paintedAtlases = new Set<FieldActor>();
  private atlasKeys = new Map<FieldActor,string>();
  private spriteFrame(id:FieldActor,dir:Facing,frame:number):{key:string;frame?:string}{
    if(crew.includes(id)&&this.textures.exists('stride-'+id)){
      return {key:'stride-'+id,frame:dir+'-'+(frame===0?frames:frame-1)};
    }
    return this.loadedAtlases.has(id)
      ?{key:this.atlasKeys.get(id)!,frame:dir+'-'+frame}
      :{key:fieldTextureKey(id,dir,frame)};
  }
  private fieldScale(id:FieldActor,small:boolean):number{
    // Atlases use 256×384 frames; the fallback canvas is 160×224.
    if(this.textures.exists('stride-'+id))return small?.40:.56;
    return this.loadedAtlases.has(id)?(small?.215:.29):(small?.34:.44);
  }
  private avatarShadows: Phaser.GameObjects.Ellipse[] = [];
  private npcActors: {sprite:Phaser.GameObjects.Sprite;tween:Phaser.Tweens.Tween;id:FieldActor;lastX:number;distance:number}[] = [];
  private foe: Phaser.GameObjects.Container | null = null;
  private battleActors: { heroId: string; sprite: Phaser.GameObjects.Sprite; ring: Phaser.GameObjects.Ellipse }[] = [];
  private labels:{name:Phaser.GameObjects.Text;y:number;opacity:number}[]=[];
  private markerObjects: Phaser.GameObjects.GameObject[] = [];
  private sceneObjects: Phaser.GameObjects.GameObject[] = [];
  private keys: Phaser.Input.Keyboard.Key[] = [];
  // Phaser ignores keydown if it has already been cancelled on document.
  private preventScroll=(event:KeyboardEvent)=>{
    if(this.state?.phase==='explore' && !document.querySelector('dialog[open]') && event.key.startsWith('Arrow'))event.preventDefault();
  };
  private isWalking = false;
  private reducesMotion = false;
  private strides=new WeakMap<Phaser.GameObjects.Sprite,number>();
  private waypoints:Point[]=[];
  private speed=0;
  private lastBump = -Infinity;
  private trail:Point[]=[];
  private playCue(name:string):void{
    window.dispatchEvent(new CustomEvent('lv:sfx',{detail:{name}}));
  }
  private pointerCallback: (pointer: Phaser.Input.Pointer) => void;
  private renderCallback: (event: Event) => void;
  private walkCallback: (event: Event) => void;
  private transient=new Set<Phaser.GameObjects.GameObject>();
  private combatCallback: (event: Event) => void;
  private settingsCallback: (event: Event) => void;
  private cancelCallback: () => void;
  private interactCallback: () => void;
  private proximityId: string | null = null;
  private selectedSite:string|null=null;

  private lastFieldPosition: { area: Area; x: number; y: number } | null = null;
  private drawnArea: Area | null = null;
  private drawnSize = { width: 960, height: 420 };
  private resetCallback: () => void;

  constructor() {
    super({ key: 'World' });
    this.pointerCallback = pointer => this.pointAndWalk(pointer);
    this.cancelCallback = () => {
      this.selectedSite=null;
      delete this.game.canvas.dataset.selectedSite;
      this.waypoints=[];this.speed=0;
      if(this.state?.phase==='explore')this.avatars.forEach(a=>this.tweens.killTweensOf(a));
      this.isWalking=false;
    };
    this.interactCallback = () => this.interactNearby();
    this.resetCallback = () => { this.lastFieldPosition=null;this.drawnArea=null;this.sceneKey='';this.draw(); };
    this.renderCallback = event => this.sync((event as CustomEvent<GameEvent>).detail.state);
    this.walkCallback = event => this.walkTo((event as CustomEvent<{ id: string; area: Area }>).detail);
    this.combatCallback = event => this.combatEffect((event as CustomEvent<Parameters<WorldScene['combatEffect']>[0]>).detail);
    this.settingsCallback = event => {
      const motion=!!(event as CustomEvent<{ reduceMotion: boolean }>).detail.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if(motion!==this.reducesMotion){this.reducesMotion=motion;this.draw();}
    };
  }
  preload(): void {
    this.load.image('diagonal',assetUrl('field/diagonal.webp'));
    this.load.image('rig',assetUrl('field/rig.webp'));
    warmPoses();
    for(const name of ['ship','cloud'])this.load.image('sky-'+name,assetUrl('flight/'+name+'.webp'));
    for (const [area,name] of Object.entries(ASSET_NAMES)) this.load.image(name, assetUrl('field/'+area+'.webp'));
    for(const prop of ['cargo','chest','lamp','warden','desk','globe','flowers','gears'])this.load.image(prop,assetUrl('field/'+prop+'.webp'));
    for (const id of ['noel','sena','ritz','bell']) this.load.image('battle-'+id, assetUrl('battle-'+id+'.webp'));

    // Load only the painted sheet normally; fetch the SVG only on failure.
    for(const id of FIELD_ACTORS){
      this.load.image('atlas-'+id,assetUrl('sprites/'+id+'.webp'));
    }
    this.load.on('loaderror', (file: { key: string }) => {
      console.warn('Artwork fallback:', file.key);
      const actor=FIELD_ACTORS.find(id=>file.key==='atlas-'+id);
      if(actor)this.load.svg('vector-'+actor,assetUrl('sprites/'+actor+'.svg'),{width:1024,height:1536});
    });
  }
  create(): void {
    this.cameras.main.setBackgroundColor('#0b1b30');
    const glow=this.textures.createCanvas('glow',128,128);
    if(glow){
      const ctx=glow.context;
      const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
      gradient.addColorStop(0,'rgba(255,245,200,.92)');
      gradient.addColorStop(.29,'rgba(255,202,107,.5)');
      gradient.addColorStop(1,'rgba(255,166,88,0)');
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,128,128);
      glow.refresh();
    }
    this.registerSpriteAtlases();
    this.generateAnimatedFieldSprites();
    if(this.textures.exists('rig')){
      const atlas=this.textures.get('rig').getSourceImage() as HTMLImageElement;
      crew.forEach((id,index)=>{
        const sheet=walkingSheet(atlas,index,this.textures.exists('diagonal')?this.textures.get('diagonal').getSourceImage():null);
        const texture=this.textures.addCanvas('stride-'+id,sheet);
        for(const [row,dir] of views.entries())for(let i=0;i<=frames;i++)
          texture?.add(dir+'-'+i,0,i*cellW,row*cellH,cellW,cellH);
      });
    }
    for (const k of ['W', 'A', 'S', 'D', 'UP', 'DOWN', 'LEFT', 'RIGHT']) {
      const key = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes[k as keyof typeof Phaser.Input.Keyboard.KeyCodes], false);
      if (key) this.keys.push(key);
    }
    this.input.on('pointerdown', this.pointerCallback);
    window.addEventListener('keydown',this.preventScroll);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>window.removeEventListener('keydown',this.preventScroll));
    this.scale.on('resize', this.relayout, this);
    window.addEventListener('lv:render', this.renderCallback);
    window.addEventListener('lv:cancel-walk', this.cancelCallback);
    window.addEventListener('lv:interact-nearest', this.interactCallback);
    window.addEventListener('lv:reset-field', this.resetCallback);
    window.addEventListener('lv:walk', this.walkCallback);
    window.addEventListener('lv:combat', this.combatCallback);
    window.addEventListener('lv:settings', this.settingsCallback);
    const globals = window as Window & { __lvLatestState?: GameView | null; __lvSettings?: { reduceMotion: boolean } };
    this.reducesMotion = !!globals.__lvSettings?.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const last = globals.__lvLatestState;
    if (last) this.sync(last);
    window.dispatchEvent(new Event('lv:scene-ready'));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('lv:render', this.renderCallback);
      window.removeEventListener('lv:cancel-walk', this.cancelCallback);
      window.removeEventListener('lv:interact-nearest', this.interactCallback);
      window.removeEventListener('lv:reset-field', this.resetCallback);
      window.removeEventListener('lv:walk', this.walkCallback);
      window.removeEventListener('lv:combat', this.combatCallback);
      window.removeEventListener('lv:settings', this.settingsCallback);
      this.scale.off('resize', this.relayout, this);
    });
  }

  private registerSpriteAtlases():void {
    this.loadedAtlases.clear();
    this.paintedAtlases.clear();
    this.atlasKeys.clear();
    for(const id of FIELD_ACTORS){
      const painted=this.textures.exists('atlas-'+id);
      const key=painted?'atlas-'+id:'vector-'+id;
      if(!this.textures.exists(key))continue;
      const texture=this.textures.get(key);
      const source=texture.getSourceImage() as HTMLImageElement;
      if(source.width!==1024||source.height!==1536)continue;
      for(const [row,dir] of FACINGS.entries())for(let col=0;col<4;col++){
        texture.add(dir+'-'+col,0,col*256,row*384,256,384);
      }
      this.loadedAtlases.add(id);
      this.atlasKeys.set(id,key);
      if(painted)this.paintedAtlases.add(id);
    }
    this.game.canvas.dataset.spriteSource=this.paintedAtlases.size===FIELD_ACTORS.length?'painted-atlas':this.loadedAtlases.size?'mixed-atlas-fallback':'canvas-fallback';
    this.game.canvas.dataset.spriteAtlasCount=String(this.loadedAtlases.size);
    this.game.canvas.dataset.paintedAtlasCount=String(this.paintedAtlases.size);
    this.game.canvas.dataset.spriteSources=JSON.stringify(Object.fromEntries(FIELD_ACTORS.map(id=>[id,this.paintedAtlases.has(id)?'webp':this.loadedAtlases.has(id)?'svg':'canvas'])));
  }
  private generateAnimatedFieldSprites():void {
    for(const id of FIELD_ACTORS)for(const facing of FACINGS)for(let frame=0;frame<4;frame++){
      if(this.loadedAtlases.has(id))continue;
      const key=fieldTextureKey(id,facing,frame);
      if(this.textures.exists(key))continue;
      // Render at 2x native resolution for cleaner edges on high-DPI screens.
      const canvas=this.textures.createCanvas(key,160,224);
      if(!canvas)continue;
      canvas.context.setTransform(2,0,0,2,0,0);
      canvas.context.imageSmoothingEnabled=true;
      drawFieldFigure(canvas.context,id,facing,frame);
      canvas.refresh();
    }
    this.game.canvas.dataset.spriteResolution=this.loadedAtlases.size===FIELD_ACTORS.length?'256x384':'160x224';
  }
  private relayout(): void {
    // RESIZE fires when HUD/layout height changes. Rebuild scenery but preserve
    // the player position in normalized map coordinates.
    if (this.state) {
      const target=this.selectedSite;
      this.draw();
      if(target&&this.state.phase==='explore')this.walkTo({id:target,area:this.state.area});
    }
  }
  private wipe(): void {
    stopAction(this.game.canvas.parentElement);
    this.waypoints=[];this.speed=0;
    for (const obj of [...this.sceneObjects, ...this.markerObjects]) obj.destroy();
    this.sceneObjects = []; this.markerObjects = []; this.labels=[]; this.avatars = []; this.avatarShadows=[]; this.npcActors=[]; this.battleActors=[]; this.bg = null; this.foe = null;
    this.transient.forEach(obj=>obj.destroy());this.transient.clear();
    this.trail=[];
    this.tweens.killAll(); this.isWalking = false;
    this.proximityId=null;this.selectedSite=null;
    delete this.game.canvas.dataset.selectedSite;
    window.dispatchEvent(new CustomEvent('lv:proximity',{detail:{id:null,name:null}}));
    delete this.game.canvas.dataset.battleArt; delete this.game.canvas.dataset.enemyArt; delete this.game.canvas.dataset.battleBackground;
  }
  private track<T extends Phaser.GameObjects.GameObject>(obj: T): T { this.sceneObjects.push(obj); return obj; }
  private cover(image: Phaser.GameObjects.Image, w: number, h: number): void {
    const tex = image.texture.getSourceImage() as HTMLImageElement;
    const scale = Math.max(w / (tex.width || w), h / (tex.height || h));
    image.setScale(scale);
    image.setPosition(w / 2, h / 2);
  }
  private draw(): void {
    const state = this.state;
    if(this.avatars[0] && this.drawnArea && !this.battleActors.length){
      this.lastFieldPosition={area:this.drawnArea,x:this.avatars[0].x/this.drawnSize.width,y:this.avatars[0].y/this.drawnSize.height};
    }
    this.wipe();
    if (!state || state.phase === 'ending') return;
    const w = this.scale.width, h = this.scale.height;
    this.drawnSize={width:Math.max(w,1),height:Math.max(h,1)};
    this.drawnArea=state.area;
    if(this.lastFieldPosition?.area!==state.area)this.lastFieldPosition=null;
    const inBattle=state.phase==='battle'||state.phase==='defeat';
    const key=ASSET_NAMES[state.area];
    this.game.canvas.dataset.area=state.area;
    this.game.canvas.dataset.sceneBackground=this.textures.exists(key)?key:'color-fallback';
    if(inBattle)this.game.canvas.dataset.battleBackground=key;
    if (this.textures.exists(key)) {
      const bg = this.track(this.add.image(w / 2, h / 2, key).setDepth(0).setAlpha(1));
      this.cover(bg, w, h);
      bg.setDisplaySize(Math.max(w,h*2.42),h);
      if(inBattle)this.track(this.add.rectangle(w/2,h/2,w,h,0x040f20,.36).setDepth(1));
      this.bg = bg;
    }
    if(!inBattle)this.drawPlaza(w,h,state.area);
    if (state.phase === 'battle' || state.phase === 'defeat') {
      this.drawBattle(w, h);
    } else {
      this.drawExplore(w, h);
    }
  }
  private drawPlaza(w:number,h:number,area:Area):void {
    if(!this.reducesMotion&&['harbor','dock','observatory'].includes(area)){
      const night=area==='observatory';
      const center=area==='harbor'?.51:night?.73:.38;
      // The lower cloud bank drifts more slowly below the distant airship.
      if(this.textures.exists('sky-cloud')){
        const mist=this.track(this.add.image(w*center,h*.28,'sky-cloud').setDepth(.4));
        mist.setDisplaySize(w*.65,h*.22).setAlpha(night?.09:.17).setTint(night?0x719ee2:0xd6efff);
        this.tweens.add({targets:mist,x:w*(center-.12),duration:67000,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
      }
      for(const [key,size,alt,range,duration] of [['sky-cloud',.31,.14,.19,46000],['sky-ship',.052,.106,.09,23000]] as const){
        if(!this.textures.exists(key))continue;
        const item=this.track(this.add.image(w*(center-range),h*alt,key).setDepth(.5));
        item.setScale(w*size/item.width);
        item.setAlpha((night?.52:1)*(key==='sky-cloud'?.32:.69));
        if(!night&&key==='sky-ship')item.setTint(0xc1d6e3);
        if(night)item.setTint(0x779bdf);
        this.tweens.add({targets:item,x:w*(center+range),duration,ease:'Sine.easeInOut',repeat:-1,yoyo:true});
        this.tweens.add({targets:item,y:h*(alt+.018),duration:4400,ease:'Sine.easeInOut',repeat:-1,yoyo:true});
      }
    }
    const light=(x:number,y:number,width:number,height:number,alpha:number)=>{
      const spot=this.track(this.add.image(x,y,'glow').setDisplaySize(width,height)
        .setAlpha(alpha).setDepth(4.1).setBlendMode(Phaser.BlendModes.ADD));
      if(!this.reducesMotion)this.tweens.add({targets:spot,alpha:alpha*.36,duration:1250+Math.round(x)%760,ease:'Sine.easeInOut',yoyo:true,repeat:-1});
    };
    const prop=(key:string,x:number,y:number,width:number,height:number)=>{
      if(!this.textures.exists(key))return;
      this.track(this.add.ellipse(x-width*.06,y-height*.04,width*1.15,height*.22,0x131221,.42).setDepth(1));
      return this.track(this.add.image(x,y,key).setOrigin(.5,1).setDisplaySize(width,height).setDepth(3+y/h));
    };
    const props:Record<Area,string[]>={
      harbor:['cargo','gears'],market:['flowers','cargo'],corridor:['gears','cargo'],
      dock:['cargo'],vault:['desk'],observatory:['globe'],
    };
    for(const [i,o] of OBSTACLES[area].entries()){
      const key=props[area][i];
      const ratio=key==='cargo'?.78:key==='flowers'?.74:.6;
      const width=Math.max(o.w*w,Math.min(60,w*.152));
      prop(key,(o.x+o.w/2)*w,(o.y+o.h)*h,width,Math.min(h*.24,width*ratio))?.setFlipX(i===1||area==='dock');
    }
    for(const [id,p] of Object.entries(SITES[area])){
      if(id.endsWith('-cache'))prop('chest',p.x*w,p.y*h,Math.min(76,w*.12),Math.min(48,w*.077));
      if(id==='lamp'||id==='sign'){
        const height=Math.min(h*.245,w*.135);
        prop('lamp',p.x*w,p.y*h,height*.45,height);
        light(p.x*w+height*.115,p.y*h-height*.72,height*.52,height*.52,.8);
        light(p.x*w+height*.10,p.y*h+height*.16,height*.26,height*.56,.25);
      }
    }
    const paintedWidth=Math.max(w,h*2.42);
    const lights:Record<Area,number[][]>={
      harbor:[[.91,.295],[.825,.51]],corridor:[[.347,.225],[.39,.225],[.435,.225],[.568,.087]],
      market:[[.12,.18],[.22,.21],[.284,.21],[.349,.21]],observatory:[[.43,.235],[.584,.235],[.98,.235]],
      dock:[[.398,.135],[.245,.21],[.115,.19]],vault:[[.258,.225],[.741,.225]],
    };
    for(const [u,v] of lights[area]){
      const x=w/2+paintedWidth*(u-.5);
      if(x<0||x>w)continue;
      light(x,v*h,h*.18,h*.145,.29);
      if(area!=='market')light(x,h*.52,h*.082,h*.29,.16);
    }
    if(this.reducesMotion)return;
    const night=area==='vault'||area==='observatory';
    const warm=area==='corridor';
    for(let i=0;i<32;i++){
      const x=w*((i*37)%101)/100,y=h*(.09+((i*29)%73)/100);
      const mote=this.track(this.add.ellipse(x,y,i%3+1,2,night?0xadf6ff:0xffe6a9,1).setAlpha(0).setDepth(5));
      const duration=2700+i*86;
      this.tweens.add({targets:mote,x:x+(warm?14:74),y:y+(warm?-80:25),duration,delay:i*71,repeat:-1});
      this.tweens.add({targets:mote,alpha:.85,duration:duration/2,delay:i*71,ease:'Sine.easeInOut',yoyo:true,repeat:-1});
    }
  }
  private joinedPartyMember(id:string):boolean {
    return !!(this.state && ((id==='sena'&&this.state.flags.sena)||(id==='ritz'&&this.state.flags.ritz)));
  }
  private drawExplore(w: number, h: number): void {
    const s = this.state;
    if (!s) return;
    const last=this.lastFieldPosition?.area===s.area?this.lastFieldPosition:null;
    const start=last?[last.x,last.y]:[s.area==='harbor'?.19:.245,.77];
    const positions=[start];
    const spread=Math.min(.1,54/w);
    for(const dx of [spread,-spread,spread*2,-spread*2,0]){
      const px=start[0]+dx,py=Math.min(.82,start[1]+(dx?.035:.08));
      if(walkable(s.area,px,py))positions.push([px,py]);
    }
    while(positions.length<3)positions.push(start);
    this.avatars = s.party.flatMap((hero, i) => {
      if ((i===1&&!s.flags.sena)||(i === 2 && !s.flags.ritz)) return [];
      const [px,py] = positions[i];
      const actor=hero.id as FieldActor;
      const texture=this.spriteFrame(actor,'down',0);
      const sprite=this.track(this.add.sprite(px*w,py*h,texture.key,texture.frame).setDepth(3+py).setOrigin(.5,this.paintedAtlases.has(actor)?352/384:1));
      sprite.setScale(this.fieldScale(actor,w<550));
      tintFieldActor(sprite,s.area);
      this.facingBySprite.set(sprite,'down');
      return [sprite];
    });
    this.avatarShadows=this.avatars.map(sprite=>
      this.track(this.add.ellipse(sprite.x,sprite.y,w<550?23:35,w<550?6:9,0x08131f,.44).setDepth(2))
    );
    this.trail=this.avatars.map(({x,y})=>({x,y}));
    this.drawNpcPatrols(w,h,s.area);
    const highlighted=nextGoal(s)?.id;
    for (const [id, coords] of Object.entries(SITES[s.area])) {
      if(this.joinedPartyMember(id))continue;
      const x = Math.min(w-26, Math.max(26, coords.x * w)), y = Math.min(h-35, Math.max(52, coords.y * h));
      const main=id===highlighted;
      const actor=['sena','ritz','merchant','navigator','scholar'].includes(id);
      const done=!!s.flags[id]||s.records.includes(id);
      const gold=main?0xffda88:0xc3f6fb;
      const lift=actor?(w<550?87:111):id==='lamp'||id==='sign'?Math.min(h*.245,w*.135)+16:id.endsWith('-cache')?Math.min(48,w*.077)+16:28;
      const ly=Math.max(18,y-lift);
      const ring=this.add.ellipse(x,y,main?58:37,main?15:10,gold,.18).setStrokeStyle(main?2:1,gold,.92).setDepth(2.5);
      const dot=this.add.rectangle(x,y-5,9,9,gold).setAngle(45).setDepth(2.8);
      dot.setVisible(!actor&&lift===28);
      const label=(id==='boss'&&done)?'再戦・忘鐘':(done?'✓ ':main?'✦ ':id.startsWith('to-')?'› ':'')+(LABELS[id]||id);
      const name=this.add.text(x,ly,label,{fontFamily:'sans-serif',fontSize:w<550?'11px':'14px',
        color:main?'#ffdf9e':'#f0fbff',backgroundColor:'#081628dd',padding:{x:7,y:4}})
        .setOrigin(.5).setDepth(6).setAlpha(done?.7:1);
      name.x=Phaser.Math.Clamp(x,name.width/2+2,w-name.width/2-2);
      this.labels.push({name,y:ly,opacity:name.alpha});
      const hit=this.add.zone(x,y-lift*.45,Math.max(52,name.width),lift+52).setDepth(7).setName(id);
      this.markerObjects.push(ring,dot,name,hit);
      hit.setInteractive({useHandCursor:true});
      hit.on('pointerdown',(_p: Phaser.Input.Pointer,_lx:number,_ly:number,event:Phaser.Types.Input.EventData)=>{
        event.stopPropagation();this.walkTo({id,area:s.area});
      });
      if(!this.reducesMotion&&main)this.tweens.add({targets:ring,scale:1.22,alpha:.47,duration:980,yoyo:true,repeat:-1});
    }
  }
  private updateAvatarShadows():void {
    for(let i=0;i<this.avatars.length;i++){
      const avatar=this.avatars[i],shadow=this.avatarShadows[i];
      if(avatar&&shadow){
        const outdoor=['market','harbor','dock'].includes(this.state?.area??'');
        shadow.setPosition(avatar.x-(outdoor?10:0),avatar.y+1).setRotation(outdoor?-.21:0);
        const lift=Math.max(0,avatar.originY-(this.paintedAtlases.has(['noel','sena','ritz'][i] as FieldActor)?352/384:1));
        shadow.setScale((outdoor?1.42:1)*(1-lift*3),1-lift*4);
        avatar.setDepth(3+avatar.y/this.scale.height);
      }
    }
  }
  private drawNpcPatrols(w:number,h:number,area:Area):void {
    const actors:Record<Area,FieldActor[]>={
      harbor:['sena'],corridor:['ritz'],vault:[],dock:[],
      market:['merchant','navigator'],observatory:['scholar']
    };
    const present=actors[area].filter(id=>!this.joinedPartyMember(id));
    for(const [i,id] of present.entries()){
      const pos=SITES[area][id];if(!pos)continue;
      const texture=this.spriteFrame(id,'down',0);
      const sprite=this.track(this.add.sprite(pos.x*w,pos.y*h,texture.key,texture.frame).setOrigin(.5,this.paintedAtlases.has(id)?352/384:1).setDepth(3+pos.y));
      sprite.setScale(this.textures.exists('stride-'+id)?this.fieldScale(id,w<550):this.loadedAtlases.has(id)?(w<550?.25:.33):(w<550?.325:.395));
      sprite.setInteractive({useHandCursor:true});
      sprite.on('pointerdown',(_pointer:Phaser.Input.Pointer,_x:number,_y:number,event:Phaser.Types.Input.EventData)=>{
        event.stopPropagation();this.walkTo({id,area});
      });
      tintFieldActor(sprite,area);
      this.facingBySprite.set(sprite,'down');
      const targetX=Phaser.Math.Clamp(pos.x*w+(i%2?12:-12),25,w-25);
      const shadow=this.track(this.add.ellipse(sprite.x,sprite.y+3,28,7,0x07121c,.5).setDepth(2));
      const tween=this.tweens.add({targets:[sprite,shadow],x:targetX,duration:950+i*150,ease:'Sine.easeInOut',hold:2300,repeatDelay:3000,yoyo:true,repeat:-1,paused:this.reducesMotion});
      this.npcActors.push({sprite,tween,id,lastX:sprite.x,distance:0});
    }
    this.game.canvas.dataset.npcSkins=present.join(',');
  }
  private drawBattle(w: number, h: number): void {
    const s=this.state;
    if(!s?.battle) return;
    const boss=s.battle.kind==='boss';
    const layout=battleArtLayout(w,h);
    const cx=layout.enemy.x, cy=h*.49;
    this.track(this.add.ellipse(cx,layout.enemy.y,Math.min(w*.25,boss?150:100),15,0x07111b,.5).setDepth(4));
    const enemyKey=boss?'battle-bell':'warden';
    if(this.textures.exists(enemyKey)) {
      const image=this.add.image(0,0,enemyKey).setOrigin(.5,1);
      const source=image.texture.getSourceImage() as HTMLImageElement;
      const size=fitArtwork(source.width,source.height,layout.enemy.maxWidth,layout.enemy.maxHeight);
      image.setDisplaySize(size.width,size.height);
      this.foe=this.track(this.add.container(cx,layout.enemy.y,[image]).setDepth(6));
      if(!this.reducesMotion)this.tweens.add({targets:this.foe,y:layout.enemy.y-8,duration:1700,ease:'Sine.easeInOut',yoyo:true,repeat:-1});
    } else {
      const ring=this.track(this.add.circle(cx,cy,boss?61:45,0x0d2034,.45).setStrokeStyle(boss?11:7,0xd6bc8e,.85).setDepth(6));
      const iris=this.track(this.add.circle(cx,cy,boss?24:18,0xbde5d9,.98).setStrokeStyle(5,0x765e4b).setDepth(7));
      if(!this.reducesMotion)this.tweens.add({targets:iris,alpha:.52,duration:950,yoyo:true,repeat:-1});
      void ring;
    }
    const halo=this.track(this.add.circle(cx,cy,Math.min(w*.16,boss?79:58),0x9de8e1,.03).setStrokeStyle(2,0x9de8e1,.75).setDepth(5));
    if(!this.reducesMotion)this.tweens.add({targets:halo,scale:1.14,alpha:.35,duration:1600,yoyo:true,repeat:-1});
    this.avatars=s.party.flatMap((hero,i)=>{
      if(i===2&&!s.flags.ritz)return[];
      const slot=layout.heroes[i];
      const illustrated=this.textures.exists('battle-'+hero.id);
      const actor=hero.id as FieldActor;
      const texture=illustrated?{key:'battle-'+hero.id,frame:undefined}:this.spriteFrame(actor,'down',0);
      const sprite=this.track(this.add.sprite(slot.x,slot.y,texture.key,texture.frame)
        .setOrigin(.5,!illustrated&&this.paintedAtlases.has(actor)?352/384:1).setDepth(8));
      if(illustrated){
        const source=sprite.texture.getSourceImage() as HTMLImageElement;
        const size=fitArtwork(source.width,source.height,slot.maxWidth,slot.maxHeight);
        sprite.setDisplaySize(size.width,size.height);
      }else {
        const size=fitArtwork(sprite.width,sprite.height,slot.maxWidth,slot.maxHeight);
        sprite.setDisplaySize(size.width,size.height);
      }
      this.track(this.add.ellipse(slot.x,slot.y-5,Math.min(84,w*.14),14,0x07111b,.66).setDepth(4));
      const ring=this.track(this.add.ellipse(slot.x,slot.y-4,Math.min(105,w*.15),16,0x80ead7,.34).setStrokeStyle(2.5,0xffe798,1).setDepth(5));
      this.battleActors.push({heroId:hero.id,sprite,ring});
      return[sprite];
    });
    this.game.canvas.dataset.battleArt=this.battleActors.every(a=>a.sprite.texture.key.startsWith('battle-'))?'illustrated':'fallback';
    this.game.canvas.dataset.enemyArt=this.textures.exists(enemyKey)?'illustrated':'procedural';
    this.syncBattleActors();
  }
  private syncBattleActors():void {
    const state=this.state;
    if(!state?.battle)return;
    const current=activeHero(state);
    for(const actor of this.battleActors){
      const index=state.party.findIndex(h=>h.id===actor.heroId);
      const alive=state.party[index]?.hp>0;
      actor.sprite.setAlpha(alive?1:.35);
      if(alive)actor.sprite.clearTint();else actor.sprite.setTint(0x718091);
      actor.ring.setVisible(alive && index===current);
    }
  }
  sync(state: GameView | null): void {
    const previous=this.state;
    this.state=state;
    const key=state && state.phase!=='ending' ? `${state.area}:${state.phase}`:'';
    if(key!==this.sceneKey){this.sceneKey=key;this.draw();return;}
    if(state?.phase==='battle' || state?.phase==='defeat')this.syncBattleActors();
    if(state?.phase==='explore' && previous?.area===state.area && state!==previous)this.draw();
  }
  private walkTo({id,area}:{id:string;area:Area}):void {
    if (!this.state || this.state.phase!=='explore' || this.state.area!==area) return;
    this.selectedSite=id;
    const target=SITES[area][id];
    if (!target || !this.avatars[0]) return;
    const w=this.scale.width,h=this.scale.height;
    const lead=this.avatars[0];
    // Landmark markers may sit inside blocked tiles. Find a nearby reachable
    // approach point rather than sending the hero into an invisible wall.
    const offsets=[[0,.065],[-.045,.065],[.045,.065],[0,-.055],[-.06,0],[.06,0],[0,.11]] as const;
    const approaches=offsets.map(([dx,dy])=>({
      x:Phaser.Math.Clamp(target.x+dx,.03,.97),
      y:Phaser.Math.Clamp(target.y+dy,.35,.81)
    })).filter(p=>walkable(area,p.x,p.y))
      .map(p=>({...p,path:routeTo(area,{x:lead.x/w,y:lead.y/h},p)}))
      .filter(p=>p.path.length>0||Math.hypot(p.x-lead.x/w,p.y-lead.y/h)<.018)
      .sort((a,b)=>a.path.length-b.path.length);
    const best=approaches[0];
    if(!best){
      window.dispatchEvent(new CustomEvent('lv:navigation-feedback',{detail:{message:'近づける道がありません。別の方向から試してください。'}}));
      return;
    }
    this.animateWalk(best.x*w,best.y*h);
    this.game.canvas.dataset.selectedSite=id;
  }
  private pointAndWalk(pointer: Phaser.Input.Pointer):void {
    if (!this.state || this.state.phase!=='explore') return;
    this.selectedSite=null;
    delete this.game.canvas.dataset.selectedSite;
    const w=this.scale.width,h=this.scale.height, x=pointer.x,y=pointer.y;
    // Immediately after a redraw Phaser may not have registered the new
    // interactive zones yet. Respect the visible target on that frame too.
    for(let i=this.markerObjects.length-1;i>=0;i--){
      const marker=this.markerObjects[i];
      if(marker instanceof Phaser.GameObjects.Zone&&marker.getBounds().contains(x,y)){
        this.walkTo({id:marker.name,area:this.state.area});
        return;
      }
    }
    if(y>h*.84) return; // leave the bottom dialogue/scene copy unobstructed
    // Ground taps ALWAYS move. Interaction requires confirmation at the destination.
    this.animateWalk(Phaser.Math.Clamp(x,20,w-20),Phaser.Math.Clamp(y,h*.39,h*.82));
  }
  private setFieldFrame(sprite:Phaser.GameObjects.Sprite,id:string,distance:number,moving:boolean,dx=0,dy=0):void {
    const last=this.facingBySprite.get(sprite)??'down';
    const facing=facingFromDelta(dx,dy,last);
    this.facingBySprite.set(sprite,facing);
    const member=this.avatars.indexOf(sprite);
    // One cycle is two steps. Followers can stop or reverse independently.
    const before=this.strides.get(sprite)??0;
    const stride=member<0?distance:before+(moving?Math.hypot(dx,dy):0);
    this.strides.set(sprite,stride);
    const rig=this.textures.exists('stride-'+id);
    const interval=rig?58*sprite.scaleX:member<0?6:(this.scale.width<550?28:39);
    const phase=stride/interval;
    if(member===0&&Math.floor(phase)>Math.floor(before/interval))
      this.playCue(['corridor','dock'].includes(this.state!.area)?'metalStep':'step');
    // Side atlas 1 and 3 both lead with the same boot. Frame 2
    // leads with the other. Use 0 as the passing pose twice per gait.
    const contact=Math.floor(phase*2)%4;
    const side=(facing==='left'||facing==='right')&&this.paintedAtlases.has(id as FieldActor);
    const frame=moving&&!this.reducesMotion?(rig?1+Math.floor(phase*frames/2)%frames:side?[0,1,0,2][contact]:contact):0;
    let direction=facing;
    if(rig){
      const state=this.turns.get(sprite)??{};
      this.turns.set(sprite,state);
      direction=views[turn(state,dx,dy,this.time.now,this.reducesMotion)] as Facing;
    }
    const texture=this.spriteFrame(id as FieldActor,direction,frame);
    if((sprite.texture.key!==texture.key||sprite.frame.name!==String(texture.frame))&&this.textures.exists(texture.key))
      sprite.setTexture(texture.key,texture.frame);
    const lift=!rig&&moving&&!this.reducesMotion?.022*Math.cos(phase*Math.PI)**2:0;
    sprite.setOrigin(.5,(rig||this.paintedAtlases.has(id as FieldActor)?352/384:1)+lift);
    if(id==='noel'){
      this.game.canvas.dataset.heroFacing=direction;
      this.game.canvas.dataset.gait=String(frame);
    }
  }
  // Follow the actual route, including turns around cargo, at a fixed distance.
  private advanceParty(oldX:number,oldY:number):void{
    const lead=this.avatars[0],dx=lead.x-oldX,dy=lead.y-oldY;
    const travel=Math.hypot(dx,dy);
    if(travel<.01)return;
    const spacing=this.scale.width<550?30:47;
    this.setFieldFrame(lead,'noel',0,true,dx,dy);
    if(!this.trail.length||Math.hypot(lead.x-this.trail[0].x,lead.y-this.trail[0].y)>2)
      this.trail.unshift({x:lead.x,y:lead.y});
    let distance=0,index=1;
    for(let j=1;j<this.trail.length;j++){
      const a=this.trail[j-1],b=this.trail[j],length=Math.hypot(a.x-b.x,a.y-b.y);
      while(index<this.avatars.length&&distance+length>=index*spacing){
        const sprite=this.avatars[index],t=(index*spacing-distance)/Math.max(.01,length);
        const x=Phaser.Math.Linear(a.x,b.x,t),y=Phaser.Math.Linear(a.y,b.y,t);
        this.setFieldFrame(sprite,index===1?'sena':'ritz',0,Math.hypot(x-sprite.x,y-sprite.y)>.01,x-sprite.x,y-sprite.y);
        sprite.setPosition(x,y);
        index++;
      }
      distance+=length;
      if(index>=this.avatars.length){this.trail.length=j+1;break;}
    }
    this.updateAvatarShadows();
  }
  private animateWalk(x:number,y:number):void {
    const lead=this.avatars[0];
    if(!lead||!this.state)return;
    const w=this.scale.width,h=this.scale.height;
    const area=this.state.area;
    const route=routeTo(area,{x:lead.x/w,y:lead.y/h},{x:x/w,y:y/h});
    if(!route.length && Math.hypot(x-lead.x,y-lead.y)<Math.max(12,w*.012)){
      this.updateProximity();
      return;
    }
    if(!route.length){
      window.dispatchEvent(new CustomEvent('lv:navigation-feedback',{detail:{message:'そこには進めません。別の場所をタップしてください。'}}));
      return;
    }
    this.waypoints=route.map(p=>({x:p.x*w,y:p.y*h}));
    this.isWalking=true;
    this.updateProximity();
  }
  private followRoute(lead:Phaser.GameObjects.Sprite,delta:number):void{
    const x=lead.x,y=lead.y;
    const dt=Math.min(delta,50);
    const end=this.waypoints.at(-1)!;
    const remaining=Math.hypot(lead.x-end.x,lead.y-end.y);
    this.speed=Math.min(this.speed+.004*dt,.32,Math.max(.10,Math.sqrt(remaining*.005)));
    let budget=this.reducesMotion?Infinity:dt*this.speed;
    while(this.waypoints.length&&budget>0){
      const p=this.waypoints[0],dx=p.x-lead.x,dy=p.y-lead.y,len=Math.hypot(dx,dy);
      if(len<=budget){
        lead.setPosition(p.x,p.y);
        this.waypoints.shift();
        budget-=len;
      }else{
        lead.setPosition(lead.x+dx*budget/len,lead.y+dy*budget/len);
        break;
      }
    }
    this.advanceParty(x,y);
    if(!this.waypoints.length){
      this.isWalking=false;this.speed=0;
      this.updateProximity();
    }
  }
  private combatEffect({command,broke,won,damage,hits}:{command:Command;broke:boolean;won:boolean;damage:number;hits:number[]}):void {
    if(this.state?.phase!=='battle')return;
    const w=this.scale.width,h=this.scale.height;
    const from=this.battleActors.find(a=>a.heroId===this.state?.party[activeHero(this.state)??-1]?.id)?.sprite;
    if(!from)return;
    const objects=this.battleActors.flatMap(({heroId,sprite})=>{
      if((command!=='echo'&&sprite!==from)||!this.state?.party.find(h=>h.id===heroId)?.hp)return [];
      return [{id:crew.indexOf(heroId),x:sprite.x,y:sprite.y,h:sprite.displayHeight,
        hide:()=>{sprite.setVisible(false);return ()=>{if(sprite.active)sprite.setVisible(true);};}}];
    });
    const impact=()=>{
    const color=command==='arts'?0x92c8ff:command==='echo'?0xa7f6ef:0xffd4a4;
    const fade=(obj:Phaser.GameObjects.GameObject,props:object,duration:number,delay=0)=>{
      this.transient.add(obj);
      this.tweens.add({targets:obj,...props,duration,delay,onComplete:()=>{obj.destroy();this.transient.delete(obj);}});
    };
    const amount=(x:number,y:number,value:string,enemy:boolean)=>{
      const label=this.add.text(x,y,value,{fontFamily:'Georgia,serif',fontStyle:'bold',fontSize:w<600?'21px':'32px',color:enemy?'#ffad9c':'#fff1bd',stroke:'#0a1526',strokeThickness:5}).setOrigin(.5).setDepth(30);
      if(enemy){
        label.setVisible(false);
        this.time.delayedCall(175,()=>{if(label.active)label.setVisible(true);});
      }
      fade(label,{alpha:0,y:y-(this.reducesMotion?0:40)},420,enemy?290:110);
    };
    const x=w*.30,y=h*.45;
    if(damage)amount(x,y,(broke?'BREAK  ':'')+damage,false);
    else amount(from.x,from.y-h*.34,'防御',false);
    if(hits.some(Boolean))this.time.delayedCall(175,()=>this.playCue('impact'));
    hits.forEach((hit,i)=>{
      const target=this.battleActors[i]?.sprite;
      if(hit&&target)amount(target.x,target.y-h*.28,'−'+hit,true);
    });
    if(broke)this.playCue('break');
    if(this.reducesMotion)return;
    const streak=(ax:number,ay:number,bx:number,by:number,tint:number,delay:number)=>{
      const ray=this.add.rectangle(ax,ay,Math.hypot(bx-ax,by-ay),4,tint)
        .setOrigin(0,.5).setRotation(Math.atan2(by-ay,bx-ax)).setDepth(19).setScale(0,1);
      this.tweens.add({targets:ray,scaleX:1,duration:105,delay,ease:'Cubic.easeOut'});
      fade(ray,{alpha:0,scaleY:.1},175,delay+105);
    };
    hits.forEach((hit,i)=>{
      const target=this.battleActors[i]?.sprite;
      if(!hit||!target)return;
      streak(x,y,target.x,target.y-target.displayHeight*.53,0xff8465,85);
      const pulse=this.add.circle(target.x,target.y-target.displayHeight*.53,20,0xff8250,.28)
        .setStrokeStyle(3,0xffcd8d).setDepth(20).setScale(0);
      fade(pulse,{scale:2.4,alpha:0},250,175);
    });
    if(damage){
      const r=Math.min(w*.115,h*.205);
      if(command==='echo'){
        for(let i=0;i<3;i++){
          const ring=this.add.circle(x,y,r,0,0).setStrokeStyle(3,0x9dffee).setScale(.08).setDepth(18);
          fade(ring,{scale:1+i*.28,alpha:0},430,i*65);
        }
      }else if(command==='arts'){
        const glyph=this.add.star(x,y,6,r*.48,r,0x769df9,.23).setStrokeStyle(2,0xeffaff)
          .setScale(.25).setDepth(18);
        fade(glyph,{scale:1.35,angle:100,alpha:0},535);
        streak(from.x,from.y-from.displayHeight*.6,x,y,color,0);
      }else streak(x+r,y-r,x-r,y+r,0xffefad,30);
      if(broke){
        for(let i=0;i<8;i++){
          const angle=i*Math.PI/4;
          const shard=this.add.triangle(x,y,0,0,14,4,6,32,0xf7dd91).setDepth(21);
          fade(shard,{x:x+r*1.4*Math.cos(angle),y:y+r*Math.sin(angle),angle:i*85,alpha:0},500);
        }
      }
      this.playCue('impact');
      if(this.foe)this.tweens.add({targets:this.foe,x:x-10,duration:72,yoyo:true});
      for(let i=0;i<11;i++){
        const angle=i*2.4,r=42+i*5;
        const spark=this.add.rectangle(x,y,3,19,color).setRotation(angle+Math.PI/2).setDepth(20);
        fade(spark,{x:x+Math.cos(angle)*r,y:y+Math.sin(angle)*r,alpha:0,scale:.1},290);
      }
    }else{
      const ward=this.add.circle(from.x,from.y-h*.18,32,0xf0d59d,.12).setStrokeStyle(2,0xf0d59d,.8).setDepth(20);
      fade(ward,{scale:1.7,alpha:0},350);
    }
    if(broke||won)this.cameras.main.shake(105,.002);
    };
    if(this.reducesMotion){impact();return;}
    perform(this.game.canvas.parentElement,objects,command,[],impact);
  }
  private nearestInteractable(): {id:string;name:string} | null {
    if(!this.state||this.state.phase!=='explore'||!this.avatars[0]||this.isWalking)return null;
    const lead=this.avatars[0],w=this.scale.width,h=this.scale.height;
    const selected=this.selectedSite&&SITES[this.state.area][this.selectedSite];
    if(selected&&Math.hypot(selected.x-lead.x/w,selected.y-lead.y/h)<.14)return {id:this.selectedSite!,name:LABELS[this.selectedSite!]};
    const nearest=Object.entries(SITES[this.state.area])
      .filter(([id])=>!this.joinedPartyMember(id))
      .map(([id,p])=>({id,name:LABELS[id]||id,d:Math.hypot((p.x*w-lead.x)/w,(p.y*h-lead.y)/h)}))
      .sort((a,b)=>a.d-b.d)[0];
    return nearest&&nearest.d<.115?{id:nearest.id,name:nearest.name}:null;
  }
  private interactNearby():void {
    if(document.querySelector('dialog[open]')||this.isWalking)return;
    const nearest=this.nearestInteractable();
    if(nearest)window.dispatchEvent(new CustomEvent('lv:hotspot',{detail:{id:nearest.id}}));
  }
  private updateProximity():void {
    const nearest=this.nearestInteractable();
    const id=nearest?.id||null;
    if(id!==this.proximityId){
      this.proximityId=id;
      window.dispatchEvent(new CustomEvent('lv:proximity',{detail:{id,name:nearest?.name||null}}));
    }
  }
  update(time:number,delta:number):void {
    if(!this.state || this.state.phase!=='explore' || this.avatars.length===0) return;
    this.updateProximity();
    for(const {name,y,opacity} of this.labels){
      const obscures=this.avatars.some(a=>Math.abs(a.x-name.x)<name.width/2+14 && y<a.y+8 && y>a.y-a.displayHeight*.84);
      name.setAlpha(obscures?.18:opacity);
    }
    const lead=this.avatars[0];
    this.game.canvas.dataset.playerX=(lead.x/this.scale.width).toFixed(4);
    this.game.canvas.dataset.playerY=(lead.y/this.scale.height).toFixed(4);
    this.updateAvatarShadows();
    // Manual input always takes priority over an automatic click-to-walk route.
    if(stick.x||stick.y||this.keys.some(key=>key.isDown)){
      this.selectedSite=null;
      delete this.game.canvas.dataset.selectedSite;
      if(this.isWalking)this.cancelCallback();
    }
    if(this.isWalking&&(document.hidden||document.querySelector('dialog[open]')))this.cancelCallback();
    const pauseNpc=document.hidden||!!document.querySelector('dialog[open]')||this.reducesMotion;
    for(const npc of this.npcActors){
      if(pauseNpc)npc.tween.pause();else npc.tween.resume();
      const dx=npc.sprite.x-npc.lastX;
      npc.distance+=Math.abs(dx);
      this.setFieldFrame(npc.sprite,npc.id,npc.distance,!pauseNpc&&Math.abs(dx)>.005,dx,0);
      npc.lastX=npc.sprite.x;
    }
    if(document.hidden||document.querySelector('dialog[open]')){this.speed=0;return;}
    if(this.isWalking){this.followRoute(lead,delta);return;}
    const typing=document.activeElement;
    if(typing && (typing.tagName==='INPUT'||typing.tagName==='SELECT'||typing.tagName==='TEXTAREA'||(typing.tagName==='BUTTON' && !!typing.closest('#hotspots'))))return;
    let vx=stick.x,vy=stick.y;
    const pressed=(k:string)=>this.keys.some(key=>key.isDown&&key.keyCode===Phaser.Input.Keyboard.KeyCodes[k as keyof typeof Phaser.Input.Keyboard.KeyCodes]);
    if(pressed('LEFT')||pressed('A'))vx--;
    if(pressed('RIGHT')||pressed('D'))vx++;
    if(pressed('UP')||pressed('W'))vy--;
    if(pressed('DOWN')||pressed('S'))vy++;
    if(vx||vy){
      const oldX=lead.x,oldY=lead.y;
      const m=Math.max(1,Math.hypot(vx,vy));this.speed=Math.min(.23,this.speed+.004*delta);const speed=this.speed*Math.min(delta,42)*(this.reducesMotion?1:pivotSpeed(this.turns.get(lead),vx,vy));
      const nx=Phaser.Math.Clamp(lead.x+vx/m*speed,18,this.scale.width-18);
      const ny=Phaser.Math.Clamp(lead.y+vy/m*speed,this.scale.height*.35,this.scale.height*.82);
      if(walkable(this.state.area,nx/this.scale.width,ny/this.scale.height)){lead.x=nx;lead.y=ny;}
      else if(walkable(this.state.area,nx/this.scale.width,lead.y/this.scale.height))lead.x=nx;
      else if(walkable(this.state.area,lead.x/this.scale.width,ny/this.scale.height))lead.y=ny;
      if(Math.hypot(lead.x-oldX,lead.y-oldY)<.01){
        this.setFieldFrame(lead,'noel',0,false,vx,vy);
        if(time-this.lastBump>500)this.playCue('bump');
        this.lastBump=time;
      }else this.advanceParty(oldX,oldY);
    }else {this.speed=0;this.avatars.forEach((s,i)=>this.setFieldFrame(s,['noel','sena','ritz'][i],0,false));}
  }
}

