import test from 'node:test';
import assert from 'node:assert/strict';
import {foot,frames} from '../web/stride.mjs';
import {districts,freshDistrict,parseDistrict,inspect,pathTo,clearPath} from '../web/districts.mjs';

test('stance cancels horizontal travel and cycles without a jump at wrap',()=>{
  for(let i=0;i<frames;i++){
    const t=i/frames,a=foot(t),b=foot((i+1)/frames);
    assert.deepEqual(a,foot(t%1));
    assert.ok(Math.abs(b.forward-a.forward)<.32);
    if(i<frames/2){
      assert.equal(a.lift,0);
      assert.ok(Math.abs((b.forward-a.forward)*29+116/frames)<1e-6);
    }else assert.equal(foot(t+.5).lift,0);
  }
  assert.deepEqual(foot(0),foot(1));
});
test('all landmarks can be reached from every other landmark without clipping scenery',()=>{
  for(const [,sites] of districts){
    for(const [,,x,y] of sites)for(const [label,,a,b] of sites){
      let p={x,y:y+44};
      const route=pathTo(sites,p,{x:a,y:b+44});
      for(const q of route){
        const n=Math.ceil(Math.hypot(q.x-p.x,q.y-p.y));
        for(let i=1;i<=n;i++)
          assert.ok(clearPath(sites,p.x+(q.x-p.x)*i/n,p.y+(q.y-p.y)*i/n),label);
        p=q;
      }
      assert.ok(Math.hypot(p.x-a,p.y-b)<93,label);
    }
  }
});
test('quest prerequisites, collection counts and repeat visits survive an import',()=>{
  for(const c of [0,1]){
    const d=freshDistrict();
    for(const tasks of [[0],[1],[2],[2,2]])assert.throws(()=>parseDistrict({...d,tasks},c));
    assert.throws(()=>parseDistrict({...d,seen:[6]},c));
    assert.throws(()=>parseDistrict({...d,seen:[4,12],tasks:[2]},1));
    for(const room of [0,1,0,1]){
      d.room=room;
      for(let k=0;k<7;k++)inspect(d,c,k);
    }
    assert.equal(d.seen.length,12);
    assert.deepEqual(d.tasks,[2,0]);
    assert.deepEqual(parseDistrict(d,c),d);
  }
});

import {turn,views,pivotSpeed} from '../web/stride.mjs';
import {districtId,destination} from '../web/districts.mjs';
import {poseTrack,contact} from '../web/choreography.mjs';

test('reversal uses intermediate poses, dampens movement, and ignores stick noise',()=>{
  const state={at:0};
  assert.ok(pivotSpeed(state,-1,0)<.4);
  assert.deepEqual([0,10,31,62,93].map(t=>views[turn(state,-1,0,t)]),
    ['downRight','downRight','down','downLeft','left']);
  assert.equal(views[turn(state,0,0,151)],'left');
  assert.equal(views[turn(state,1,0,160,true)],'right');
  assert.equal(views[turn(state,1,.47,210)],'right');
  assert.equal(views[turn(state,1,1,251)],'downRight');
});
test('all attack tracks cover impact and include a recovery',()=>{
  for(let id=0;id<3;id++){
    const track=poseTrack(id,false);
    assert.equal(new Set(track.map(item=>item[1])).size,6);
    assert.equal(track.filter(([t])=>t<=contact).at(-1)[1],id===1?13:id*3+2);
    const [start,cel]=track.at(-1);
    assert.ok(start>contact+100&&start<660);
    assert.equal(cel,11+3*id);
  }
});
test('old towns gain a connected loop and reject inconsistent light or delivery progress',()=>{
  for(let c=0;c<2;c++){
    const old={room:0,seen:[],tasks:[],x:624,y:504};
    const d=parseDistrict(old,c);
    assert.equal(d.delivery,null);
    for(const room of [0,1,2,3])for(const k of [6,7]){
      const next=destination(room,k);
      assert.equal(destination(next,k),room);
      assert.equal(districts[districtId(c,room)][1][k][1],'gate');
    }
    assert.throws(()=>parseDistrict({...d,lights:1},c));
    assert.throws(()=>parseDistrict({...d,delivery:1},c));
    d.room=3;
    for(const k of (c?[3,1,2]:[2,3,1]))inspect(d,c,k);
    assert.equal(parseDistrict(d,c).lights,3);
    d.room=2;
    assert.equal(inspect(d,c,0).choice,true);
    for(const delivery of [0,1])assert.equal(parseDistrict({...d,delivery},c).delivery,delivery);
  }
});
