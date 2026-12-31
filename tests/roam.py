"""Walk all four districts, recover progress and freeze rewards per battle."""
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
    # Catch an incompletely decoded torso cached in the generated walk sheet.
    a.wait_for_function("""()=>{
        const c=document.querySelector('.promenade canvas');
        const pixels=c.getContext('2d').getImageData(+c.dataset.x-9,+c.dataset.y-78,18,26).data;
        return pixels.filter((n,k)=>k%4===3&&n>200).length>170;
    }""")
    shot('town-arrival')
    def state():return a.evaluate("JSON.parse(localStorage.getItem('lv-tide')).dawn")
    def visit(k,gate=None):
        a.keyboard.press('m')
        opt=a.locator('.town-dialog button').nth(k)
        title=opt.text_content().removeprefix('✓ ')
        opt.click()
        if gate:
            expect(a.locator('.loc strong')).to_have_text(gate,timeout=12000)
        else:
            expect(a.locator('.town-dialog h3')).to_have_text(title,timeout=12000)
    def dismiss():a.keyboard.press('Escape')
    def tour(c):
        for room,gate in enumerate([['沈んだ郵便局','広場へ'],['月の庭','中庭へ']][c]):
            for k in ([0,4,2,3,1,5] if not room else [0,1,5,3,4,2]):
                visit(k)
                if room and k==2:
                    a.get_by_role('button',name=['73','25'][c],exact=True).click()
                    a.get_by_text('もう一度',exact=True).click()
                    a.get_by_role('button',name=['37','52'][c],exact=True).click()
                    expect(a.locator('.town-dialog h3')).to_have_text('金庫を開いた')
                dismiss()
            shot(f'roam-{c}-{room}')
            visit(6,gate if not room else ['硝子の広場','鐘楼の中庭'][c])
        visit(0)
        dismiss()
        expect(a.locator('.logbook')).to_contain_text('12/12')
        assert sorted(state()['towns'][c]['tasks'])==[0,1,2]
    for w,h in [(320,568),(390,844),(844,390),(1280,800)]:
        a.set_viewport_size(dict(width=w,height=h))
        assert a.locator('#tide').evaluate('e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight+1'),w
    a.evaluate("""()=>{
      window.pad={mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    }""")
    def press(button):
        a.evaluate("""async id=>{
          for(const val of [true,false]){
            pad.buttons[id].pressed=val;
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
          }
        }""",button)
    press(2)
    expect(a.locator('.town-dialog h3')).to_have_text('街の地図')
    press(1)
    press(3)
    a.get_by_text('街を歩く',exact=True).click()
    a.keyboard.down('d')
    a.wait_for_function("Number(document.querySelector('.promenade canvas').dataset.x)>670")
    a.keyboard.up('d')
    a.locator('[data-site="5"]').tap()
    expect(a.locator('.town-dialog h3')).to_have_text('セナ')
    dismiss()
    tour(0)
    a.reload()
    open_game()
    expect(a.locator('.logbook')).to_contain_text('3/3')
    for i,path in enumerate(['0203','2023','0101023','2020203']):
        if i==2:
            for digit in '00122':pick(int(digit))
        a.click('.to-story')
        pick()
        for j,digit in enumerate(path):
            if i==0 and j==0:
                a.evaluate('''()=>{
                    window.poseShown=false;
                    new MutationObserver(()=>{
                      if(document.querySelector('.performer img'))window.poseShown=true;
                    }).observe(document.querySelector('.duel'),{subtree:true,childList:true});
                }''')
            a.keyboard.press(str(int(digit)+1))
            if i==0 and j==0:
                a.wait_for_timeout(265)
                shot('roam-strike')
                assert a.evaluate('window.poseShown')
        expect(a.locator('.forecast')).to_contain_text('勝利')
        a.click('.moves button')
    pick()
    tour(1)
    a.click('.to-story')
    pick()
    a.reload()
    open_game()
    expect(a.locator('.forecast')).to_contain_text('1手目')
    assert [l['support'] for l in state()['legs']]==[3,3,3,3,6]
    assert not errors,errors
    b.close()
    print('PASS 24 discoveries, six rewards, two safes, wrong answers, reload and battle snapshots')
