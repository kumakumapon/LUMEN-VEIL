import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

test('score respects mute and hidden tabs without scheduling more oscillators',()=>{
  const result=execFileSync(process.execPath,['--experimental-strip-types','--input-type=module','-e',`
    import assert from 'node:assert/strict';
    const document=globalThis.document=new EventTarget(); document.hidden=false;
    const window=globalThis.window=new EventTarget(); window.setInterval=()=>1;
    let context,notes=0;
    const parameter={setValueAtTime(){},setTargetAtTime(){},exponentialRampToValueAtTime(){}};
    class Audio {
      state='suspended'; currentTime=0; destination={};
      constructor(){context=this;}
      createGain(){return {gain:parameter,connect(){return this;}};}
      createOscillator(){notes++;return {frequency:parameter,connect(){return this;},start(){},stop(){}};}
      async resume(){this.state='running';} async suspend(){this.state='suspended';}
    }
    window.AudioContext=Audio;
    const {OriginalScore}=await import('./src/sound.ts');
    const score=new OriginalScore(); score.setSettings({volume:0});
    document.dispatchEvent(new Event('pointerdown')); await Promise.resolve();
    assert.equal(context,undefined);
    score.setSettings({volume:.3}); document.dispatchEvent(new Event('pointerdown'));
    await Promise.resolve(); await Promise.resolve();
    score.effect('area-market'); assert.ok(notes>0);
    const previous=notes;
    score.setSettings({volume:0}); score.effect('attack');
    assert.equal(context.state,'suspended'); assert.equal(notes,previous);
    score.setSettings({volume:.3}); await Promise.resolve();
    document.hidden=true; document.dispatchEvent(new Event('visibilitychange'));
    score.effect('attack'); assert.equal(context.state,'suspended'); assert.equal(notes,previous);
    console.log('audio lifecycle OK');
  `],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
  assert.match(result,/audio lifecycle OK/);
});

test('each area has a distinct arrangement and returning from flight restores the prior scene',()=>{
  execFileSync(process.execPath,['--experimental-strip-types','--input-type=module','-e',`
    import assert from 'node:assert/strict';
    globalThis.document=new EventTarget();
    globalThis.window=new EventTarget();
    const {OriginalScore}=await import('./src/sound.ts');
    const score=new OriginalScore();
    const played=[];
    score.context={state:'running',currentTime:0};
    score.play=(freq,time,len,level,type,attack=.012)=>{
      assert.ok(freq>20&&freq<5000&&time>=0&&attack<len&&level<=.3);
      played.push([Math.round(freq),time.toFixed(3),type]);
    };
    const renders=new Set();
    function render(){
      played.length=0;
      const start=score.context.currentTime;
      while(score.step<256){
        score.schedule();score.context.currentTime+=.12;
      }
      assert.ok(played.length>260);
      renders.add(JSON.stringify(played.map(([pitch,time,type])=>[pitch,Math.round((time-start)*100),type])));
    }
    for(const area of ['title','harbor','market','observatory','corridor','vault','battle','ending','dock']){
      score.setGame(area==='title'?null:{area,phase:area});
      render();
    }
    for(let i=0;i<3;i++){score.setFlight(i);render();}
    assert.equal(renders.size,12);
    score.setFlight(-1);assert.equal(score.mood,'dock');
  `],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
});
