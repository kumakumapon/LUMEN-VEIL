"""Play both endings, restore a prior state and reimport the final archive."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
out=Path(os.getenv("SCREENSHOT_DIR","screenshots"))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'))
    a=browser.new_page(has_touch=True,viewport=dict(width=390,height=844))
    errors=[]
    a.on('pageerror',lambda e:errors.append(str(e)))
    a.set_default_timeout(8000)
    a.goto(os.getenv('SITE_URL','http://127.0.0.1:4173/LUMEN-VEIL/'))
    def ready():a.wait_for_function("document.documentElement.dataset.lumenReady")
    def button(name):return a.get_by_role('button',name=name,exact=True)
    def confirm():
        with a.expect_navigation():button('実行する').click()
        ready()
    ready()
    a.tap('#title-tide')
    a.tap('.sea-grid button:nth-child(2)')
    expect(a.locator('.sea-life')).to_contain_text('1手')
    a.keyboard.press('Escape')
    a.click('#archive')
    button('記録').first.click()
    expect(a.locator('.archive')).to_contain_text('保存しました')
    a.click('#btn-close')
    a.tap('#title-tide')
    a.keyboard.press('z')
    for w,h in [(320,568),(844,390),(390,844),(1280,800)]:
        a.set_viewport_size(dict(width=w,height=h))
        assert a.locator('#tide').evaluate('e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight+1'),w
        a.screenshot(path=out/f'tide-{w}.png')
    for key in 'ddddssa':a.keyboard.press(key)
    a.tap('.p0')
    expect(a.locator('.sea-grid + aside [role=status]')).to_contain_text('修理')
    for _ in range(8):a.keyboard.press('z')
    for i,path in enumerate(['111122333122','000001122110','33011000000233033','330011411000011','1411141000033333040111111']):
        if i:a.locator('#tide article button').nth(1).click()
        if i==4:a.screenshot(path=out/'tide-final.png')
        for d in path:a.keyboard.press(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','Space'][int(d)])
        expect(a.locator('#tide article')).to_be_visible()
    a.keyboard.press('Escape')
    a.click('#title-tide')
    button('塔の窓を照らす').click()
    expect(a.locator('#tide')).to_contain_text('5 / 5')
    a.keyboard.press('Escape')
    a.click('#archive')
    with a.expect_download() as event:button('一括書き出し').click()
    data=json.loads(event.value.path().read_text())
    assert data['tide']['ending']==0
    button('復元').first.click()
    confirm()
    a.click('#title-tide')
    expect(a.locator('.sea-life')).to_contain_text('1手')
    a.keyboard.press('Escape')
    a.click('#archive')
    expect(a.locator('.archive')).to_contain_text('復元前')
    def upload():
        with a.expect_file_chooser() as event:button('一括読み込み').click()
        event.value.set_files(dict(name='test.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    data['tide']['ending']=42
    upload()
    expect(a.locator('.archive')).to_contain_text('不正')
    data['tide']['ending']=None
    upload()
    confirm()
    a.click('#title-tide')
    button('海底の鐘を照らす').click()
    expect(a.locator('#tide h2')).to_have_text('朝を運ぶ船')
    assert not errors,errors
    print('PASS five islands, game saves, invalid import, recovery, both endings')
    browser.close()
