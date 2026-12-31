import test from 'node:test';
import assert from 'node:assert/strict';
import { charts, flip, COMPLETE } from '../web/sky-chart.mjs';
import { newGame, parseSave, snapshot, interact, battleAction } from '../web/model.mjs';
test('Every sky chart is solvable even after arbitrary moves',()=>{
  for(const {initial,switches} of charts){
    assert.notEqual(initial,COMPLETE);
    for(let pattern=0;pattern<=COMPLETE;pattern++){
      let current=initial;
      const remaining=new Set(switches);
      for(let i=0;i<9;i++)if(pattern & (1<<i)){
        current=flip(current,i);
        if(!remaining.delete(i))remaining.add(i);
      }
      assert.equal([...remaining].reduce(flip,current),COMPLETE);
    }
  }
  assert.equal(flip(0,2),0b000100110);
});
test('The optional ending survives v1 export only with both memories',()=>{
  const game=newGame();
  game.flags.chart=true;
  assert.equal(parseSave(snapshot(game)).flags.chart,undefined);
  game.records=['badge','letter'];
  assert.equal(parseSave(snapshot(game)).flags.chart,true);
});
test('Saving on defeat leaves a playable checkpoint',()=>{
  let game=['sena','sign','to-corridor','ritz'].reduce(interact,newGame('hard'));
  for(let i=0;i<100&&game.phase==='battle';i++)game=battleAction(game,'guard');
  assert.equal(game.phase,'defeat');
  const restored=parseSave(snapshot(game));
  assert.ok(restored.party.every(hero=>hero.hp>0));
  assert.equal(interact(restored,'ritz').phase,'battle');
});

import { startTrial } from '../web/model.mjs';
import { freshProgress, equipItem } from '../web/expansion.mjs';
function replay(){
  const game=newGame();
  game.area='vault';
  for(const key of ['sena','ritz','lamp','sign','boss','key'])game.flags[key]=true;
  game.party[1].mp=3;
  game.resonance=41;
  return game;
}
test('Sixth beat can be warded or interrupted by an echo',()=>{
  let game=startTrial(replay());
  for(let i=0;i<5;i++)game=battleAction(game,'attack');
  const exposed=battleAction(game,'attack');
  const shielded=battleAction(game,'guard');
  const echo=battleAction(game,'echo');
  for(let i=0;i<3;i++){
    assert.ok(shielded.party[i].hp>exposed.party[i].hp);
    assert.equal(echo.party[i].hp,game.party[i].hp);
  }
  assert.equal(echo.resonance,0);
});
test('Trial restores original resources on timeout and supports S with obtainable gear',()=>{
  const origin=replay();
  let game=startTrial(origin);
  assert.deepEqual(parseSave(snapshot(game)),origin);
  for(let i=0;i<12;i++)game=battleAction(game,'guard');
  assert.equal(game.phase,'explore');
  assert.equal(game.trialRank,undefined);
  assert.equal(game.resonance,41);
  assert.deepEqual(game.party,origin.party);
  let progress=freshProgress();
  for(const [id,item] of Object.entries({noel:'sunsteel',sena:'scribe',ritz:'mechanic'})){
    progress.xp[id]=210;
    progress.found.push(item);
    progress=equipItem(progress,id,item);
  }
  game=startTrial(origin);
  for(let i=0;i<9;i++)game=battleAction(game,'arts',progress);
  assert.equal(game.trialRank,'S');
  assert.deepEqual(game.party,origin.party);
});
