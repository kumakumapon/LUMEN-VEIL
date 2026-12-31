// Run after Vite. Reuse its processed style sheet, inline all local resources,
// and bundle the deferred app and Phaser imports without cross-file modules.
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { extname, sep } from 'node:path';

const read = path => readFileSync(path, 'utf8');
const files = {};
const types = {'.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.woff2':'font/woff2'};
for(const path of readdirSync('dist/assets',{recursive:true})){
  const mime=types[extname(path)];
  if(mime)files[path.split(sep).join('/')] ='data:'+mime+';base64,'+readFileSync('dist/assets/'+path).toString('base64');
}
const result = await build({
  entryPoints:['src/main.ts'], format:'esm', bundle:true, write:false, minify:true,
  target:'es2022', define:{'import.meta.env.BASE_URL':"'./'"},
  plugins:[{name:'reuse-css',setup(builder){
    builder.onLoad({filter:/\.css$/},()=>({loader:'js',contents:''}));
  }}],
});
const js=result.outputFiles[0].text.replaceAll('</script','<\\/script');
const sheet=readdirSync('dist/assets').find(p=>p.endsWith('.css'));
const css=read('dist/assets/'+sheet).replace(/\/LUMEN-VEIL\/assets\/([\w./-]+)/g,(_,key)=>{
  if(!files[key])throw Error(key);
  return files[key];
});
const dynamicArt=Object.fromEntries(Object.entries(files).filter(([name])=>
  /^(flight\/|field\/|expressions\/|boss-|sprites\/|portrait-|battle-(noel|sena|ritz|bell))/.test(name)
));
const licenses=['LICENSE','node_modules/phaser/LICENSE.md','node_modules/@fontsource/cinzel/LICENSE']
  .map(read).join('\n').replaceAll('--','—');
const html=read('index.html')
  .replace('%BASE_URL%assets/mark.svg',files['mark.svg'])
  .replaceAll('href="./"','href=""')
  .replace('</head>',()=>`<style>${css}</style>\n<!--\n${licenses}\n-->\n</head>`)
  .replace('<script type="module" src="/src/main.ts"></script>',()=>
    `<script type="module">globalThis.__lvFiles=${JSON.stringify(dynamicArt)};\n${js}</script>`);
mkdirSync('portable',{recursive:true});
writeFileSync('portable/Lumen-Veil.html',html);
