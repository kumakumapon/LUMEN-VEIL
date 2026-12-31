const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('lumenPlatform',{
  connected:()=>ipcRenderer.invoke('platform','connected'),
  unlock:id=>ipcRenderer.invoke('platform','unlock',id),
  upload:text=>ipcRenderer.invoke('platform','upload',text),
  download:()=>ipcRenderer.invoke('platform','download')
});
