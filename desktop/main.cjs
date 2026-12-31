const {app,BrowserWindow,ipcMain,session,Menu}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {createBridge}=require('./steam.cjs');
const smoke=process.argv.includes('--self-test');
const {steamAppId}=require('./package.json');
const home=path.join(__dirname,'Lumen-Veil.html');
if(smoke)app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'lv-test-')));
const bridge=createBridge(!smoke&&steamAppId?()=>require('steamworks.js').init(steamAppId):null);
if(bridge.user)app.setPath('userData',path.join(app.getPath('userData'),bridge.user));
if(!app.requestSingleInstanceLock())app.quit();
else {
  let win;
  app.on('second-instance',()=>{win?.restore();win?.focus();});
  app.on('window-all-closed',()=>app.quit());
  app.whenReady().then(async()=>{
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_wc,_permission,done)=>done(false));
    const full=path.join(app.getPath('userData'),'fullscreen');
    win=new BrowserWindow({
      width:1280,height:800,minWidth:900,minHeight:650,backgroundColor:'#071727',
      show:!smoke,fullscreen:!smoke&&fs.existsSync(full),
      webPreferences:{backgroundThrottling:!smoke,sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.cjs')}
    });
    const wc=win.webContents;
    wc.setWindowOpenHandler(()=>({action:'deny'}));
    wc.on('will-navigate',(e,url)=>{if(url!==pathToFileURL(home).href)e.preventDefault();});
    wc.on('before-input-event',(e,input)=>{
      if(input.type==='keyDown'&&!input.isAutoRepeat&&(input.key==='F11'||(input.alt&&input.key==='Enter'))){
        e.preventDefault();win.setFullScreen(!win.isFullScreen());
      }
    });
    win.on('enter-full-screen',()=>fs.writeFileSync(full,'1'));
    win.on('leave-full-screen',()=>fs.rmSync(full,{force:true}));
    ipcMain.handle('platform',(e,operation,arg)=>{
      if(e.sender!==wc||e.senderFrame!==wc.mainFrame)return false;
      return bridge.request(operation,arg);
    });
    await win.loadFile(home);
    if(smoke){
      const result=await wc.executeJavaScript(`(async()=>{
        const wait=async fn=>{for(let n=0;n<300;n++){if(fn())return;await new Promise(r=>setTimeout(r,50))}throw Error('timeout '+fn)};
        await wait(()=>document.documentElement.dataset.lumenReady);
        if(typeof require!=='undefined'||!window.lumenPlatform)throw Error('isolation');
        document.querySelector('#title-flight').click();
        document.querySelector('[data-flight=resume]').click();
        document.querySelector('[data-flight=pilot-0]').click();
        await wait(()=>document.querySelector('#player-ship')?.naturalWidth>0);
        document.querySelector('[data-flight=select]').click();
        document.querySelector('[data-flight=close]').click();
        document.querySelector('#title-tide').click();
        document.querySelector('.sea-grid button:nth-child(2)').click();
        if(!document.querySelector('.sea-life').textContent.includes('1手'))throw Error('tide input');
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
        // A v0.3 clear in the disposable profile exercises embedded sequel artwork.
        localStorage.setItem('lv-tide',JSON.stringify({ending:0,legs:['111122333122','000001122110','33011000000233033','330011411000011','1411141000033333040111111'].map((path,i)=>({path,g:+!!i}))}));
        document.querySelector('#title-tide').click();
        document.querySelector('#tide article button').click();
        document.querySelector('.to-story').click();
        document.querySelector('.answers button').click();
        await wait(()=>document.querySelector('.adversary')?.naturalWidth>0);
        document.querySelector('.moves button').click();
        if(!document.querySelector('.forecast').textContent.includes('2手目'))throw Error('sequel input');
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
        document.querySelector('#btn-start').click();
        document.querySelector('#btn-close').click();
        await wait(()=>document.querySelector('canvas')?.dataset.spriteSource==='painted-atlas');
        return 'PASS desktop launch, isolated renderer, flight, tide, dawn and harbor';
      })()`);
      console.log(result);app.exit(0);
    }
  }).catch(e=>{console.error(e);app.exit(1);});
}
