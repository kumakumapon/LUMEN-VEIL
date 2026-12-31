import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTide,voyage,step,startTide,launch} from '../web/tide-model.mjs';
import {decodeArchive} from '../web/archive.mjs';
import {freshLog} from '../web/routes.mjs';

test('both loadouts reach all beacons with every bottle',()=>{
  const plans=[['111122333122','00000011222110','3300110000000233033','33001111110000011','11111100000333333001111111'],
    ['111122333122','000001122110','33011000000233033','330011411000011','1411141000033333040111111']];
  for(const g of [0,1]){
    const legs=plans[g].map((path,i)=>({path,g:i?g:0}));
    for(const [i,l] of legs.entries()){
      const s=voyage(i,l);
      assert.ok(s.arrived&&s.found&&s.hp);
      assert.equal(s.enemies.length,0);
      assert.equal(step(s,4),null);
    }
    assert.equal(parseTide({legs,ending:g}).stage,4);
  }
});
test('cannot wrap, cross a reef, enter a locked beacon or skip a stage',()=>{
  assert.equal(step(launch(0,0),3),null);
  assert.equal(step(voyage(0,{g:0,path:'1'}),2),null);
  assert.equal(step(voyage(0,{g:0,path:'1111222'}),2),null);
  assert.throws(()=>parseTide({legs:[...startTide().legs,...startTide().legs],ending:null}));
  assert.throws(()=>parseTide({...startTide(),ending:1}));
});
test('multi-chapter archive rejects an invalid path in any chapter',()=>{
  const d={format:'lv-archive-1',time:123,flight:freshLog(),expressLog:null,adventure:null,tide:startTide()};
  assert.deepEqual(decodeArchive(JSON.stringify(d)),d);
  d.flight.path='x';assert.throws(()=>decodeArchive(JSON.stringify(d)));
  d.flight.path='';d.tide.legs[0].path='3';assert.throws(()=>decodeArchive(JSON.stringify(d)));
});
