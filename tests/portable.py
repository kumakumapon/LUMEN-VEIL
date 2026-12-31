"""Open the portable artifact as the sole response and exercise the actual input path."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('SCREENSHOT_DIR',root / 'screenshots'))
out.mkdir(exist_ok=True,parents=True)
url = 'http://127.0.0.1:4175/'
errors = []

def only_file(route):
    if route.request.url == url:
        route.fulfill(path=root / 'portable/Lumen-Veil.html', content_type='text/html; charset=utf-8')
    else:
        errors.append(route.request.url[:128])
        route.abort()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':800})
    page.route('**/*',only_file)
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.goto(url)
    page.wait_for_function('document.documentElement.dataset.lumenReady')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    expect(page.locator('#modal-title')).to_have_text('設定')
    page.keyboard.press('Escape')
    page.keyboard.press('ArrowUp')
    page.keyboard.press('Enter')
    canvas=page.locator('canvas[data-player-x]')
    expect(canvas).to_have_attribute('data-sprite-source','painted-atlas',timeout=15000)
    expect(page.locator('.conversation')).to_be_visible()
    page.keyboard.press('Escape')
    page.screenshot(path=out/'portable-harbor.png')
    page.evaluate("""() => {
        window.cues=[];
        window.addEventListener('lv:sfx',e=>window.cues.push(e.detail.name));
    }""")
    for key,direction in [('w','up'),('a','left'),('s','down'),('d','right')]:
        page.keyboard.down(key)
        expect(canvas).to_have_attribute('data-hero-facing',direction)
        page.keyboard.up(key)
    box=canvas.bounding_box()
    def tap(x,y):
        page.mouse.click(box['x']+box['width']*x,box['y']+box['height']*y)
    tap(.315,.67)
    page.wait_for_function("""() => {
        const pos=document.querySelector('canvas').dataset;
        return Math.abs(Number(pos.playerX)-.315)<.01 && Math.abs(Number(pos.playerY)-.67)<.01;
    }""",timeout=8000)
    page.keyboard.down('d')
    page.wait_for_function("window.cues.includes('bump')",timeout=5000)
    page.keyboard.up('d')
    assert .35 < float(canvas.get_attribute('data-player-x')) < .39
    # At the wall the letter is already in reach. Wait for Phaser to process
    # the new pointer event before relying on proximity from the next walk.
    tap(.31,.61)
    expect(canvas).to_have_attribute('data-selected-site','letter')
    expect(page.locator('#btn-interact')).to_have_attribute('data-target-id','letter')
    assert page.evaluate('!document.documentElement.dataset.lastHotspot')
    page.keyboard.press('e')
    page.wait_for_function("document.documentElement.dataset.lastHotspot==='letter'")
    page.keyboard.press('e')
    page.wait_for_function("document.documentElement.dataset.hotspotSeq==='2'",timeout=5000)
    tap(.65,.62)
    expect(canvas).to_have_attribute('data-selected-site','sena')
    expect(page.locator('#btn-interact')).to_have_attribute('data-target-id','sena',timeout=15000)
    page.keyboard.press('e')
    expect(page.locator('.conversation')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#journey-goal')).to_have_text('消えた案内板を記憶灯で調べる',timeout=15000)
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(400)
    page.screenshot(path=out/'portable-mobile.png',full_page=True)
    assert not errors, errors
    browser.close()
    print('PASS: single-response artifact, title keys, movement, collision, markers and E')
