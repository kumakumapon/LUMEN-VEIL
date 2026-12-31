import test from 'node:test';
import assert from 'node:assert/strict';
import {dials,episodes,inheritance,parseDawn,replayBattle,startBattle,strike} from '../web/dawn-model.mjs';
import {parseTide} from '../web/tide-model.mjs';
import {decodeArchive} from '../web/archive.mjs';

const locks=['00122','00111'];
const carry={...inheritance(),bottles:0,ending:0};
const run=['0203','2023','0101023','2020203','02030','02023','01030203','21230203'];
const victory={legs:run.map(path=>({pick:0,path})),hard:false,answer:0,locks};
test('an unequipped party can win every fight without bottles or gifts, including rematches',()=>{
  for(const [hard,pick,paths] of [[false,0,run],[false,1,['0103','0203','010123','201230','02030','01030','201030','21202030']],
    [true,0,['02030','20230','10120302','020302103','21010302','020230','21230203','212302030']],
    [true,1,['0203','02030','1201030','02030203','0101230','120203','20103020','212321230']]]){
    assert.equal(paths.length,episodes.length);
    for(const [i,path] of paths.entries()){
      const s=replayBattle(i,{path,pick},{...carry,hard});
      assert.ok(!s.foe&&s.hp>0);
      assert.equal(strike(s,1),null);
    }
  }
});
test('counter, armor stun and inherited equipment change real combat outcomes',()=>{
  const legacy=inheritance({flags:{chart:true}},{equipment:{ritz:{weapon:'mechanic'}}},{memory:{choice:'letter'}});
  const a=startBattle(0,0,carry),b=startBattle(0,0,{...carry,...legacy});
  assert.equal(b.charge,2);
  assert.equal(strike(b,0).dealt,strike(a,0).dealt+1);
  assert.equal(strike(a,3),null);
  assert.equal(strike(strike(a,0),0),null);
  assert.ok(strike(strike(b,0),3).stun);
  assert.ok(strike(a,1).taken<strike(a,0).taken);
});
test('puzzles and command replays cannot be skipped in an imported archive',()=>{
  assert.deepEqual(parseDawn(victory,carry),victory);
  locks.forEach((path,i)=>assert.deepEqual(dials(i,path),[0,0,0]));
  assert.throws(()=>parseDawn({...victory,locks:['','']},carry));
  assert.throws(()=>parseDawn({...victory,legs:[{path:'00',pick:0}],answer:null,locks:['','']},carry));
  const old={legs:['111122333122','000001122110','33011000000233033','330011411000011','1411141000033333040111111'].map((path,i)=>({path,g:+!!i})),ending:0};
  const tide={...parseTide(old),legacy:inheritance(),dawn:victory};
  const file={format:'lv-archive-1',time:333,adventure:null,flight:null,expressLog:null,tide};
  assert.deepEqual(decodeArchive(JSON.stringify(file)),file);
  assert.throws(()=>parseTide({...tide,ending:null}));
  assert.throws(()=>parseTide({...tide,legacy:{...inheritance(),blades:9}}));
});

test('crew repairs cost a turn, survive replay and cannot be repeated',async()=>{
  const {voyage,step}=await import('../web/tide-model.mjs');
  const damaged=voyage(0,{g:0,path:'1111223'});
  assert.ok(damaged.hp<8);
  const repair=step(damaged,5);
  assert.equal(repair.hp,8);
  assert.equal(repair.turn,damaged.turn+1);
  assert.deepEqual(repair,voyage(0,{g:0,path:'11112235'}));
  assert.equal(step({...repair,hp:3},5),null);
});
