"""Build the offline Windows or Linux x64 depot from a pinned Electron release."""
import argparse, hashlib, json, os, shutil, subprocess, zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'desktop'
parser=argparse.ArgumentParser()
parser.add_argument('platform',choices=['linux','win32'])
parser.add_argument('--steam-id',type=int)
args=parser.parse_args()
platform=args.platform
cache=Path(os.environ.get('ELECTRON_CACHE',root/'desktop-out/cache'))
cache.mkdir(exist_ok=True,parents=True)
sha,name=next(line.split() for line in (src/'SHASUMS256.txt').read_text().splitlines() if '-'+platform+'-' in line)
name=name.lstrip('*')
package=cache/name
if not package.exists():
    subprocess.run(['curl','--fail','--location','--retry','3','-o',str(package),'https://github.com/electron/electron/releases/download/'+name.split('-')[1]+'/'+name],check=True)
if hashlib.sha256(package.read_bytes()).hexdigest()!=sha:
    raise ValueError('Electron archive failed verification')
target=root/'desktop-out'/('LumenVeil-'+platform+'-x64'+('-steam' if args.steam_id else ''))
if target.exists(): shutil.rmtree(target)
with zipfile.ZipFile(package) as z:
    z.extractall(target)
    for entry in z.infolist():
        if entry.external_attr>>16 & 0o111:(target/entry.filename).chmod(0o755)
ext='.exe' if platform=='win32' else ''
(target/('electron'+ext)).rename(target/('LumenVeil'+ext))
app=target/'resources/app'
app.mkdir()
(target/'resources/default_app.asar').unlink(missing_ok=True)
for f in src.glob('*.cjs'):shutil.copy(f,app)
shutil.copy(root/'portable/Lumen-Veil.html',app)
shutil.copy(root/'docs/AIRMAIL.md',target)
shutil.copy(root/'LICENSE',target/'LICENSE-game.txt')
manifest=dict(name='lumen-veil',productName='Lumen Veil',version='0.5.0',main='main.cjs')
if args.steam_id:
    if not 1<=args.steam_id<2**32:raise ValueError('Invalid Steam app ID')
    manifest['steamAppId']=args.steam_id
    shutil.copytree(src/'node_modules/steamworks.js',app/'node_modules/steamworks.js')
    native=app/'node_modules/steamworks.js/dist'
    for folder in native.iterdir():
        if folder.name!=('win64' if ext else 'linux64'):shutil.rmtree(folder)
(app/'package.json').write_text(json.dumps(manifest))
print(target)
