"""Upgrade an actual v0.3 save, play both chapters, reload and repeat in hard mode."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
out=Path(os.getenv('SCREENSHOT_DIR','screenshots'))
out.mkdir(exist_ok=True,parents=True)
old=dict(ending=0,legs=[dict(path=path,g=int(i>0)) for i,path in enumerate(
    ['111122333122','000001122110','33011000000233033','330011411000011','1411141000033333040111111'])])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'))
    a=b.new_page(viewport=dict(width=1280,height=800),has_touch=True)
    errors=[]
    a.on('pageerror',lambda e:errors.append(str(e)))
    a.set_default_timeout(10000)
    a.goto(os.getenv('SITE_URL','http://127.0.0.1:4173/LUMEN-VEIL/'))
    def open_game():
        a.wait_for_function('document.documentElement.dataset.lumenReady')
        a.click('#title-tide')
    def pick(n=0):a.locator('.answers button').nth(n).tap()
    def shot(name):
        a.wait_for_function("Array.from(document.querySelectorAll('#tide img')).every(e=>e.naturalWidth>0)")
        a.screenshot(path=out/(name+'.png'))
    a.evaluate("old=>localStorage.setItem('lv-tide',JSON.stringify(old))",old)
    open_game()
    a.locator('#tide article button').first.click()
    shot('dawn-arrival')
    for hard,plans in enumerate([['0203','2023','0101023','2020203','02030','02023','01030203','21230203'],
        ['02030','20230','10120302','020302103','21010302','020230','02030203','212302030']]):
        for i,path in enumerate(plans):
            if i==4:pick()
            if i in (2,6):
                for digit in ('00122' if i==2 else '00111'):pick(int(digit))
            a.click('.to-story')
            pick()
            if hard and i==0:expect(a.locator('.bars b').first).to_contain_text('110')
            if i==0 and not hard:
                for w,h in [(320,568),(390,844),(844,390),(1280,800)]:
                    a.set_viewport_size(dict(width=w,height=h))
                    assert a.locator('#tide').evaluate('e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight+1'),w
                    shot(f'dawn-{w}')
            if i==7:shot('dawn-aurora')
            for j,d in enumerate(path):
                a.keyboard.press(str(int(d)+1))
                if not hard and i==1 and j==1:
                    a.reload()
                    open_game()
                    expect(a.locator('.forecast')).to_contain_text('3手目')
            expect(a.locator('.forecast')).to_contain_text('勝利')
            a.click('.moves button')
        pick(hard)
        expect(a.locator('#tide h2')).to_have_text('小さな鐘の町' if hard else '朝寝坊の港')
        pick()
        shot('dawn-record')
        pick()
        if not hard:
            pick(1)
            pick(1)
    a.keyboard.press('Escape')
    a.click('#archive')
    a.locator('.archive section button').first.click()
    expect(a.locator('.archive')).to_contain_text('保存しました')
    with a.expect_download() as download:a.get_by_text('一括書き出し',exact=True).click()
    assert json.loads(download.value.path().read_text())['tide']['dawn']['answer']==1
    assert not errors,errors
    b.close()
    print('PASS legacy upgrade, 16 victories, two mechanisms, reload, endings and export')
