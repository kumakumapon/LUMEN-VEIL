const file='lumen-veil-v1.json';
const achievements=new Set(['LV_WARDEN','LV_LIGHTHOUSE','LV_DEPART','LV_RESCUE','LV_EXPRESS','LV_TIDE']);
function createBridge(init){
  let api,user;
  try{
    if(init){
      const client=init();
      const id=String(client.localplayer.getSteamId().steamId64);
      if(!/^\d{17}$/.test(id))throw Error('Steam account unavailable');
      user=id;api=client;
    }
  }catch{console.warn('Steam unavailable. Using local profile.');}
  function request(op,arg){
    if(!api)return false;
    try{
      if(op==='connected')return true;
      if(op==='unlock'&&achievements.has(arg))
        return api.achievement.isActivated(arg)||api.achievement.activate(arg);
      if(op==='upload'&&typeof arg==='string'&&Buffer.byteLength(arg)<256000&&JSON.parse(arg)?.format==='lv-archive-1')
        return api.cloud.writeFile(file,arg);
      if(op==='download'&&api.cloud.fileExists(file)){
        const data=api.cloud.readFile(file);
        if(typeof data==='string'&&Buffer.byteLength(data)<256000)return data;
      }
    }catch{return false;}
    return false;
  }
  return {user,request};
}
module.exports={createBridge};
