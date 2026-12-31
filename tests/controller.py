"""Exercise the browser Gamepad API boundary with a virtual standard pad."""
import os
from playwright.sync_api import sync_playwright, expect

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"))
    page = browser.new_page(viewport=dict(width=1280,height=800))
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("""window.pad={mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});""")
    page.goto(os.getenv("SITE_URL","http://127.0.0.1:4173/LUMEN-VEIL/"))
    page.wait_for_function("document.documentElement.dataset.lumenReady")
    def press(i):
        page.evaluate("""async i=>{
          for (let value of [true,false]){
            pad.buttons[i].pressed=value;
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
          }
        }""",i)
    def focused():return page.evaluate("document.activeElement.id")
    for i in range(4):
        if focused()=="title-flight":break
        press(13)
    assert focused()=="title-flight",focused()
    press(0)
    flight=page.locator("#flight")
    expect(flight).to_have_attribute("data-mode","select")
    press(0)
    press(15)
    press(0)
    expect(flight).to_have_attribute("data-mode","board")
    press(0)
    expect(page.locator(".suggest")).to_have_count(1)
    press(14)
    expect(page.locator("#radio")).to_contain_text("進めない")
    press(15)
    expect(page.locator("#tank")).to_contain_text("12")
    press(2)
    expect(page.locator("#tank")).to_contain_text("13")
    press(3)
    expect(flight).to_have_attribute("data-mode","rules")
    press(1)
    press(9)
    press(1)
    expect(flight).to_be_hidden()
    press(13)
    assert focused()=="title-tide"
    press(0)
    press(15)
    press(0)
    expect(page.locator(".sea-life")).to_contain_text("2手")
    press(2)
    expect(page.locator(".sea-life")).to_contain_text("1手")
    press(1)
    press(12)
    assert focused()=="title-flight"
    press(12)
    press(0)
    expect(page.locator("#overlay")).to_be_visible()
    if focused()!='setting-volume':press(13)
    assert focused()=='setting-volume'
    volume=page.locator('#setting-volume')
    before=float(volume.input_value())
    press(15)
    assert float(volume.input_value())>before
    press(14)
    press(1)
    press(12)
    press(0)
    canvas=page.locator('canvas[data-player-x]')
    expect(canvas).to_be_visible(timeout=20000)
    expect(page.locator('.conversation')).to_be_visible()
    press(0)
    expect(page.locator('.cinematic-dialogue-progress')).to_contain_text('02')
    press(1)
    x=float(canvas.get_attribute("data-player-x"))
    page.evaluate("pad.axes[0]=.86")
    page.wait_for_function("x=>+document.querySelector('canvas').dataset.playerX>x+.02",arg=x)
    page.evaluate("pad.axes[0]=0")
    press(2)
    expect(page.locator("#modal-title")).to_have_text("周辺を探す")
    press(1)
    press(9)
    expect(page.locator("#overlay")).to_be_visible()
    press(1)
    # Shorten the approach, then use the turn commands and controller input.
    for hotspot in ['sena','sign','to-corridor','ritz']:
        page.evaluate("id=>dispatchEvent(new CustomEvent('lv:hotspot',{detail:{id}}))",hotspot)
        if hotspot=='sena':press(1)
        if hotspot=='sign':
            expect(page.locator('[data-memory-answer="0"]')).to_be_visible()
            press(0)
            expect(page.locator('.conversation')).to_be_visible()
            press(0)
            page.wait_for_function("document.documentElement.dataset.lastHotspot==='sign'")
    expect(page.locator('#battle-panel')).to_be_visible()
    page.evaluate("window.moves=[];document.querySelector('#commands').addEventListener('click',e=>moves.push(e.target.closest('button').dataset.command))")
    for button in [1,0,2]:
        page.wait_for_selector('#battle-panel [data-command=attack]:enabled')
        press(button)
    assert page.evaluate('moves')==['guard','attack','arts']
    for _ in range(14):
        if not page.locator('#battle-panel').is_visible():break
        page.wait_for_selector('#battle-panel [data-command=attack]:enabled')
        press(3 if page.locator('[data-command=echo]').is_enabled() else 2)
    expect(page.locator('#battle-panel')).to_be_hidden()
    print('Battle commands',page.evaluate('moves'))
    assert not errors,errors
    print("Virtual controller navigation, range, stick, collision, hint, undo and menus passed")
