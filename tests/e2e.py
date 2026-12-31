"""Journey redesign: viewport layout, actual approach/confirm, story, saves, battles."""
import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=os.environ.get('SITE_URL','http://127.0.0.1:4173/LUMEN-VEIL/')
OUT=Path(os.environ.get('SCREENSHOT_DIR','screenshots'));OUT.mkdir(parents=True,exist_ok=True)

def conversations(page):
    for _ in range(15):
        if not page.locator('.conversation').is_visible():return
        page.locator('.cinematic-next').click()
    raise AssertionError('Conversation did not finish')

def approach(page,id):
    expect(page.locator('#phaser-stage canvas')).to_be_visible()
    page.wait_for_function("document.querySelector('canvas')?.dataset.area === document.documentElement.dataset.fieldArea")
    page.locator('#btn-nearby').click()
    page.locator(f'.nearby-menu [data-hotspot="{id}"]').click()
    expect(page.locator('#btn-interact')).to_have_attribute('data-target-id',id,timeout=20000)
    expect(page.locator('#btn-interact')).to_be_enabled()
    expect(page.locator('#overlay')).not_to_be_visible()
    page.locator('#btn-interact').click()

def solve(page,index):
    expect(page.locator('[data-memory-answer]')).to_have_count(2)
    page.locator(f'[data-memory-answer="{index}"]').click()
    expect(page.locator('.conversation')).to_be_visible()
    conversations(page)

def layout(page,name):
    for width,height in [(320,640),(390,844),(768,1024),(1280,800),(1440,900)]:
        page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(220)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        assert page.evaluate('document.documentElement.scrollHeight <= innerHeight+1'),f'{name} page scroll at {width}'
        ids=['#commands','#party','#foe-intent'] if name=='battle' else ['#btn-interact','#btn-nearby','#btn-memories']
        for id in ids:
            box=page.locator(id).bounding_box()
            assert box and box['y']>=0 and box['y']+box['height']<=height, (name,width,id,box)
        page.screenshot(path=str(OUT/f'journey-{name}-{width}.png'))
    page.set_viewport_size({'width':390,'height':844})

def fight(page):
    for _ in range(45):
        if page.locator('#battle-panel').is_hidden():return
        button=page.locator('[data-command="echo"]')
        if button.is_enabled():button.click()
        elif page.locator('[data-command="arts"]').is_enabled():page.locator('[data-command="arts"]').click()
        else:page.locator('[data-command="attack"]').click()
    raise AssertionError('Battle did not finish')

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,accept_downloads=True)
    failures=[];page.on('pageerror',lambda error:failures.append(str(error)))
    page.goto(ROOT);page.locator('#btn-start').tap();conversations(page)
    expect(page.locator('#phaser-stage canvas')).to_have_attribute('data-sprite-source','painted-atlas',timeout=20000)
    layout(page,'explore')
    canvas=page.locator('canvas');x=canvas.get_attribute('data-player-x')
    page.keyboard.down('d');page.wait_for_timeout(300);page.keyboard.up('d')
    assert canvas.get_attribute('data-player-x')!=x
    approach(page,'sena');conversations(page)
    # Route assistance stops before interaction.
    page.locator('#btn-guide-route').click();expect(page.locator('#btn-interact')).to_have_attribute('data-target-id','sign',timeout=15000)
    expect(page.locator('#overlay')).not_to_be_visible()
    page.locator('#btn-interact').click()
    page.locator('[data-memory-answer="1"]').click()
    expect(page.get_by_role('status').filter(has_text='もう一度')).to_be_visible()
    solve(page,0)
    expect(page.locator('#journey-goal')).to_contain_text('整備士')
    page.locator('#btn-main-menu').click()
    page.locator('[data-action="btn-quests"]').click()
    expect(page.locator('#modal-title')).to_have_text('依頼の記録')
    page.locator('[data-quest-action="letter"]').click()
    expect(page.locator('[data-quest-action="letter"]')).to_have_text('進行中')
    page.locator('#btn-close').click()
    approach(page,'letter')
    page.locator('#btn-main-menu').click()
    page.locator('[data-action="btn-quests"]').click()
    page.locator('[data-quest-action="letter"]').click()
    expect(page.locator('[data-quest-action="letter"]')).to_have_text('達成済み')
    page.locator('#btn-close').click()
    approach(page,'to-market')
    page.locator('#btn-main-menu').click()
    page.locator('[data-action="btn-shop"]').click()
    expect(page.locator('#modal-title')).to_have_text('白帆の市場 — 装備店')
    page.locator('[data-buy-item="sunsteel"]').click()
    expect(page.locator('[data-buy-item="sunsteel"]')).to_have_text('購入済み')
    page.locator('#btn-close').click()

    approach(page,'merchant');conversations(page)
    approach(page,'market-cache')
    page.locator('#btn-main-menu').click()
    page.locator('[data-action="btn-gear"]').click()
    expect(page.locator('#modal-title')).to_have_text('装備・育成')
    page.locator('[data-gear-hero="noel"][data-gear-slot="weapon"]').select_option('skyblade')
    expect(page.locator('[data-gear-hero="noel"][data-gear-slot="weapon"]')).to_have_value('skyblade')
    page.locator('#btn-close').click()
    approach(page,'to-harbor');approach(page,'to-observatory')
    approach(page,'scholar');conversations(page)
    page.locator('#btn-memories').click();page.locator('[data-memory="maker"]').click();solve(page,1)
    approach(page,'to-harbor');approach(page,'to-corridor');approach(page,'ritz')
    expect(canvas).to_have_attribute('data-battle-art','illustrated')
    layout(page,'battle');fight(page)
    approach(page,'lamp');conversations(page);approach(page,'badge');approach(page,'key');conversations(page)
    page.locator('#btn-memories').click();page.locator('[data-memory="mira"]').click();solve(page,0)
    # New sidecar progress survives a real IndexedDB reload.
    page.locator('#btn-main-menu').click();page.get_by_role('button',name='セーブする 現在の冒険をこの端末に保存').click()
    expect(page.locator('#notice')).to_have_text('記憶を保存しました。')
    page.reload();page.locator('#btn-title-continue').click()
    page.locator('#btn-memories').click();expect(page.locator('[data-memory="mira"]')).to_be_disabled();page.locator('#btn-close').click()
    approach(page,'to-vault');approach(page,'boss');fight(page)
    approach(page,'boss')
    page.get_by_role('button',name='残影に挑む').click()
    for key in ['4','1','2','2','2','3']:
        page.keyboard.press(key)
    # Echo is free. The sixth regular action is still available.
    expect(page.locator('#foe-name')).to_contain_text('6 / 12')
    expect(page.locator('#foe-intent')).to_contain_text('BREAK')
    page.keyboard.press('Escape')
    page.get_by_role('button',name='再戦を中断して保管庫に戻る').click()
    approach(page,'to-dock')
    approach(page,'chart')
    page.locator('.star-map .modal-actions button').nth(1).click()
    expect(page.locator('.stars .hint')).to_have_count(1)
    for solution in [[0,7],[2,3,8],[0,2,4,7]]:
        for i in solution:page.locator('.stars button').nth(i).click()
        page.locator('.star-map .modal-actions button').last.click()
    approach(page,'escape')
    page.locator('[data-memory-choice="harbor"]').click()
    expect(page.locator('#ending-copy')).to_contain_text('港の灯')
    expect(page.locator('#ending-title')).to_have_text('おかえり、ミラ。')
    page.locator('#continue-tide').click()
    expect(page.locator('.sea-crew')).to_contain_text('港に残した灯')
    expect(page.locator('.sea-crew')).to_contain_text('星図')
    page.keyboard.press('Escape')
    page.locator('#continue-flight').click()
    expect(page.locator('.record-line')).to_contain_text('ミラの航路を継承')
    page.locator('[data-flight=close]').click()
    page.locator('#btn-main-menu').click();page.get_by_role('button',name='冒険の記録 集めた記憶とセーブデータ').click()
    with page.expect_download() as download:page.get_by_role('button',name='セーブJSONを書き出す').click()
    assert download.value.suggested_filename.endswith('.json')
    legacy=json.loads(Path(download.value.path()).read_text())
    legacy['flags'].pop('chart',None)
    legacy.pop('living',None);legacy.pop('expansion',None)
    legacy['phase']='explore';legacy['area']='dock';legacy['flags']['escaped']=False
    page.locator('#btn-close').click()
    page.locator('#import-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{invalid'})
    expect(page.locator('#notice')).to_contain_text('インポートに失敗')
    page.locator('#import-file').set_input_files({'name':'legacy.json','mimeType':'application/json','buffer':json.dumps(legacy).encode()})
    expect(page.locator('#area-title')).to_have_text('雲海の船着き場')
    approach(page,'escape');page.locator('[data-memory-choice="letter"]').click()
    expect(page.locator('#ending-copy')).to_contain_text('ミラへの手紙')
    assert not failures,failures
    print('PASS: five viewports, approach/confirm, story and all memory puzzles, extra-action combat, save/resume, ending choice and JSON export')
    # A failed art request must fall back to procedural walking sprites.
    fallback=browser.new_page(viewport={'width':1024,'height':768})
    fallback.route('**/sprites/noel.webp',lambda route:route.abort())
    fallback.goto(ROOT,wait_until='domcontentloaded')
    # Embedded copies do not produce a network request. Simulate their loss too.
    fallback.evaluate("for(const k of Object.keys(window.__lvFiles||{}))if(k==='sprites/noel.webp')delete window.__lvFiles[k]")
    fallback.locator('#btn-start').click()
    expect(fallback.locator('#phaser-stage canvas')).to_have_attribute('data-sprite-source','mixed-atlas-fallback',timeout=15000)
    assert fallback.locator('#phaser-stage canvas').get_attribute('data-painted-atlas-count') == '5'
    assert '"noel":"svg"' in fallback.locator('#phaser-stage canvas').get_attribute('data-sprite-sources')
    fallback.keyboard.press('Escape')
    fallback.keyboard.down('d')
    fallback.wait_for_timeout(260)
    fallback.keyboard.up('d')
    fallback.close()
    procedural=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    procedural.route('**/sprites/**',lambda route:route.abort())
    procedural.goto(ROOT,wait_until='domcontentloaded')
    # Embedded copies do not produce a network request. Simulate their loss too.
    procedural.evaluate("for(const k of Object.keys(window.__lvFiles||{}))if(k.startsWith('sprites/'))delete window.__lvFiles[k]")
    procedural.locator('#btn-start').click()
    expect(procedural.locator('#phaser-stage canvas')).to_have_attribute('data-sprite-source','canvas-fallback',timeout=15000)
    procedural.keyboard.press('Escape')
    procedural.keyboard.down('d')
    procedural.wait_for_timeout(250)
    procedural.keyboard.up('d')
    expect(procedural.locator('#phaser-stage canvas')).to_have_attribute('data-hero-facing','right')
    procedural.screenshot(path=str(OUT/'fallback-canvas-390.png'),full_page=True)
    procedural.close()
    browser.close()
