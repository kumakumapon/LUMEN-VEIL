// Deterministic command policies. No gear, side quests or restored memory buffs.
import {newGame,interact,battleAction,activeHero} from '../web/model.mjs';
function run(difficulty,strategy,seed){
  let s=newGame(difficulty);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const id of ['sena','sign','to-corridor','ritz','lamp','key','to-vault','boss']){
    s=interact(s,id);
    let turn=0;
    while(s.phase==='battle'){
      if(++turn>100)throw Error('battle stalled');
      const b=s.battle;
      const arts=s.party[activeHero(s)].mp>=8;
      let action='attack';
      if(strategy==='mixed'){
        if(arts&&random()<.5)action='arts';
        else if(random()<.2)action='guard';
      }
      if(strategy==='timed'){
        if(s.resonance>=100&&b.lastAction)action='echo';
        else if(b.intent?.boost&&!b.guard.length&&!b.stagger)action='guard';
        else if(arts)action='arts';
      }
      s=battleAction(s,action);
    }
    if(s.phase==='defeat')return false;
  }
  return s.flags.boss;
}
for(const mode of ['easy','normal','hard']){
  for(const strategy of ['attack','mixed','timed']){
    const n=strategy==='mixed'?500:1;
    let wins=0;
    for(let i=0;i<n;i++)wins+=Number(run(mode,strategy,i));
    console.log(mode,strategy,wins+'/'+n);
    if(strategy==='timed'&&!wins)process.exitCode=1;
  }
}
