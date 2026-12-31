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
