import test from 'node:test';
import assert from 'node:assert/strict';
import {routes,course,launch,fly,replay,restore,freshLog,land} from '../web/routes.mjs';
test('All pilots can land and every passenger is reachable',()=>{
  const log=freshLog();
  for(const r of routes){
    log.id=r.id;
    assert.equal(r.cells.length,35);
    for(const pilot of [0,1,2]){
      const start=launch(r.id,pilot);
      const direct=course(start);
      assert.ok(direct,r.title+' '+pilot);
      const path=course(start,true)??direct;
      log.path=path;log.pilot=pilot;
      const s=replay(r.id,pilot,path);
      assert.ok(s.arrived);
      assert.equal(fly(s,0),null);
      land(log,s);
      assert.deepEqual(restore(JSON.stringify(log)),log);
    }
    assert.ok(log.levels[r.id].saved);
  }
});
test('Reject invalid paths, pilots, phantom landings and wraparound',()=>{
  for(const patch of [{path:'3'},{id:1},{pilot:3},{path:'x'},{levels:[{best:-1,saved:false}]}])
    assert.throws(()=>restore(JSON.stringify({...freshLog(),...patch})));
  assert.equal(fly(launch(0),3),null);
  assert.equal(course({...launch(0),fuel:0}),null);
});

import {express} from '../web/routes.mjs';
test('Daily rescue has a reproducible, accurate gold target',()=>{
  const layouts=new Set();
  for(let i=0;i<42;i++){
    const day=new Date(Date.UTC(2026,11,i+1)).toISOString().slice(0,10);
    const {route,pilot,par}=express(day);
    if(!i)assert.deepEqual(express(day),{route,pilot,par});
    layouts.add(route.cells);
    const path=course(launch(12,pilot,route),true);
    assert.equal(path.length,par);
    assert.equal(replay(12,pilot,path,route).saved,true);
  }
  assert.equal(layouts.size,42);
});
