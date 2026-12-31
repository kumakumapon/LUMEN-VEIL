import test from 'node:test';
import assert from 'node:assert/strict';
import steam from '../desktop/steam.cjs';
import {awards} from '../web/awards.mjs';
test('Steam adapter isolates users, filters achievement IDs and restricts cloud operations',()=>{
 const files=new Map(),completed=new Set();
 const mock={localplayer:{getSteamId:()=>({steamId64:76561199000000000n})},
  achievement:{activate:id=>Boolean(completed.add(id)),isActivated:id=>completed.has(id)},
  cloud:{writeFile:(name,data)=>Boolean(files.set(name,data)),fileExists:k=>files.has(k),readFile:k=>files.get(k)}};
 const {user,request}=steam.createBridge(()=>mock);
 assert.equal(user,'76561199000000000');
 for(const id of Object.keys(awards))assert.ok(request('unlock',id));
 assert.equal(request('unlock','fake'),false);
 assert.equal(request('upload','oops'),false);
 const data=JSON.stringify({format:'lv-archive-1'});
 assert.equal(request('upload',data),true);
 assert.equal(request('download'),data);
 assert.equal(request('delete'),false);
 assert.equal(steam.createBridge(null).request('connected'),false);
});
