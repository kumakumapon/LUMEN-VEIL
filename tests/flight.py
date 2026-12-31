"""Play the rescue campaign and daily challenge through browser controls."""
import os, subprocess, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out=Path(os.environ.get('SCREENSHOT_DIR','screenshots'))
out.mkdir(parents=True,exist_ok=True)
site=os.environ.get('SITE_URL','http://127.0.0.1:4173/LUMEN-VEIL/')
def solve(js):
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {express,routes,launch,course} from './web/routes.mjs';"+js],text=True))
plans=solve("""console.log(JSON.stringify(routes.map(r=>[0,1,2]
 .map(i=>[i,course(launch(r.id,i),true)]).filter(x=>x[1])
 .sort((a,b)=>a[1].length-b[1].length)[0])))""")
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'))
    page=browser.new_page(viewport={'width':1440,'height':900},has_touch=True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    def ready():
        page.wait_for_function('document.documentElement.dataset.lumenReady')
    def shot(name):
        page.wait_for_timeout(360)
        page.screenshot(path=out/(name+'.png'))
    def click(action):
        page.locator('[data-flight="'+action+'"]').click()
    def sail(path):
        for d in path:page.keyboard.press('wdsa'[int(d)])
    def arrived():
        expect(page.locator('#flight')).to_have_attribute('data-mode','arrival')
    page.goto(site)
    ready()
    shot('title')
    page.click('#title-flight')
    shot('list')
    click('resume')
    shot('brief')
    click('pilot-0')
    page.keyboard.press('f')
    page.locator('.suggest').tap()
    page.keyboard.press('z')
    page.keyboard.press('ArrowRight')
    page.keyboard.press('r')
    page.keyboard.press('ArrowRight')
    page.reload()
    ready()
    page.click('#title-flight')
    click('resume')
    expect(page.locator('#tank')).to_have_text('燃料　15')
    page.keyboard.press('Escape')
    click('daily')
    day=page.locator('.sky-log small').inner_text().split()[-1]
    path=solve('const {route,pilot}=express('+json.dumps(day)+');console.log(JSON.stringify(course(launch(12,pilot,route),true)))')
    click('board')
    shot('express')
    sail(path)
    arrived()
    expect(page.locator('#flight h2')).to_have_text('金の消印')
    click('select')
    click('resume')
    expect(page.locator('#tank')).to_have_text('燃料　15')
    click('reset')
    for i,(pilot,path) in enumerate(plans):
        if i:click('pilot-'+str(pilot))
        if i in (0,5,9):
            shot('air-'+str(i))
            page.set_viewport_size({'width':360,'height':740})
            shot('phone-'+str(i))
            assert page.evaluate('flight.scrollWidth<=flight.clientWidth')
            page.set_viewport_size({'width':1440,'height':900})
        sail(path)
        arrived()
        print('Arrival',i+1,flush=True)
        click('choice-1' if i%4==3 else 'next')
    expect(page.locator('.postmarks span')).to_have_count(12)
    page.wait_for_timeout(2300)
    shot('letters')
    click('log')
    expect(page.locator('.names b')).to_have_count(12)
    click('select')
    click('resume')
    click('close')
    expect(page.locator('#flight')).to_be_hidden()
    assert not errors,errors
    print('PASS rescue, daily gold, reload, undo, reset, log, ending')
