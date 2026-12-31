export const awards={
 LV_WARDEN:'灰翼を越えて',LV_LIGHTHOUSE:'三度の灯火',LV_DEPART:'名前を届ける旅',
 LV_RESCUE:'十二人の消印',LV_EXPRESS:'金の速達便',LV_TIDE:'潮の向こうの声'
};
export function earned(){
  try{return Object.keys(awards).filter(id=>localStorage.getItem(id)==='1');}catch{return [];}
}
export function unlock(id){
  if(!Object.hasOwn(awards,id))return;
  try{localStorage.setItem(id,'1');}catch{}
  void globalThis.lumenPlatform?.unlock(id);
}
