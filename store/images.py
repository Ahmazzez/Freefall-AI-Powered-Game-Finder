"""Makes the Chrome Web Store images from the real popup, with the demo's invented games.
Needs Python Playwright and Chrome, and the demo server: npm run demo, then python3 store/images.py"""
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
ROOT = HERE.parent
SITE = 'http://localhost:4000'

# Simple original pictures for the invented games.
def art(sky, shapes):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 96" width="416" height="384"><rect width="104" height="96" fill="{sky}"/>{shapes}</svg>'
ART = [
    art('#12355b', '<circle cx="78" cy="22" r="10" fill="#ffe08a"/><path d="M0 62Q26 56 52 62T104 62V96H0Z" fill="#1f6f8b"/><path d="M28 56H64L58 68H34Z" fill="#f2803a"/><path d="M45 56V30L62 52Z" fill="#fff4dc"/><path d="M0 78Q26 72 52 78T104 78V96H0Z" fill="#17546d"/>'),
    art('#f6b55c', '<path d="M0 66L30 34L56 62L78 40L104 66V96H0Z" fill="#b5542c"/><path d="M0 74H104V80H0Z" fill="#4b2a1c"/><path d="M22 52H70V72H22Z" fill="#7b2d26"/><path d="M58 40H74V72H58Z" fill="#5b1f1c"/><rect x="28" y="38" width="8" height="14" fill="#4b2a1c"/><circle cx="32" cy="74" r="7" fill="#2a1712"/><circle cx="50" cy="74" r="7" fill="#2a1712"/><circle cx="68" cy="74" r="7" fill="#2a1712"/>'),
    art('#cfe8d5', '<path d="M22 20L40 60H4Z M22 38L44 78H0Z" fill="#3b7d5a"/><path d="M58 10L80 56H36Z M58 34L86 80H30Z" fill="#23573f"/><path d="M88 28L104 62H72Z M88 46L110 82H66Z" fill="#3b7d5a"/><rect y="78" width="104" height="18" fill="#7fb38f"/>'),
    art('#8b7bd8', '<rect y="72" width="104" height="24" fill="#4b3d94"/><ellipse cx="52" cy="60" rx="22" ry="19" fill="#d9d4ee"/><path d="M34 48Q52 24 70 48L66 58H38Z" fill="#6f7a92"/><rect x="42" y="50" width="20" height="5" fill="#241a4d"/><path d="M52 34Q60 18 70 26Q60 28 56 36Z" fill="#ff6a4d"/>'),
]
PICTURES = [ART[0], ART[1], ART[3]]
def pretend():
    js = (ROOT / 'demo/pretend.js').read_text()
    # The first two games are new, the rest have been seen. One is left out so the game with a catch fits in view.
    js = js.replace('const saved = {};', "const saved = { seenGames: ['copperrails'] };", 1)
    js, n = re.subn(r"\n    \['Quiet Forest'.*", '', js)
    assert n == 1
    js, n = re.subn(r"thumbnail: ''", "thumbnail: `https://www.gamerpower.com/art/${id}`", js)
    assert n == 1
    return js

FONTS = ''.join(f'@font-face{{font-family:"{n}";src:url("{SITE}/extension/fonts/{n.lower()}.woff2");font-weight:100 900}}' for n in ('Unbounded', 'Onest'))
CANOPY = '<path fill="#ff6a1a" d="M0 0H440V84Q403 66 367 84Q330 66 293 84Q257 66 220 84Q183 66 147 84Q110 66 73 84Q37 66 0 84Z"/>'

def words(bg, ink, title, text, extra=''):
    return f'''<!doctype html><style>{FONTS}*{{margin:0;box-sizing:border-box}}
body{{width:1280px;height:800px;overflow:hidden;background:{bg};color:{ink};font:500 29px/1.4 Onest;position:relative}}
.w{{position:absolute;left:72px;top:0;width:520px;height:800px;display:flex;flex-direction:column;justify-content:center;gap:26px}}
h1{{font:800 53px/1.1 Unbounded;letter-spacing:-.04em;text-wrap:balance}}
iframe{{position:absolute;right:72px;top:56px;width:440px;height:560px;border:0;border-radius:14px 14px 0 0;transform:scale(1.33);transform-origin:top right;background:#ece4f8}}</style>
<div class="w"><h1>{title}</h1><p>{text}</p></div>{extra}'''
POPUP = f'<iframe src="{SITE}/demo/popup.html"></iframe>'
ICON = (HERE / 'icon.svg').read_text().replace('viewBox="0 0 128 128"', 'viewBox="15 15 98 98"')
BADGE = f'''<style>.w{{width:1136px;height:auto;top:84px;text-align:left}}.w h1{{font-size:62px;max-width:19em}}
.bar{{position:absolute;left:72px;right:-40px;top:440px;height:240px;background:#fff;border-radius:120px 0 0 120px;display:flex;align-items:center;gap:52px;padding:0 60px 0 56px}}
.url{{flex:1;height:128px;border-radius:64px;background:#ece4f8}}.i{{position:relative;width:148px;height:148px}}.i svg{{width:148px;display:block}}
.n{{position:absolute;right:-20px;bottom:-14px;background:#d1003f;color:#fff;font:700 54px/76px Onest;min-width:76px;text-align:center;border-radius:18px}}
.d{{width:12px;display:grid;gap:14px;margin-right:60px}}.d i{{width:14px;height:14px;border-radius:50%;background:#2b1240}}</style>
<div class="bar"><div class="url"></div><div class="i">{ICON}<span class="n">2</span></div><div class="d"><i></i><i></i><i></i></div></div>'''

SHOTS = [
    ('1-free-games', words('#2b1240', '#fff', 'Free PC games, with the catch in plain sight', 'From Steam, Epic Games, GOG, itch.io and more.', POPUP), None),
    ('2-icon-number', words('#ff6a1a', '#2b1240', 'See how many new free games are waiting', 'The number clears when you open Freefall.', BADGE), None),
    ('3-sales', words('#6a35a3', '#fff', 'Set how big a discount you want', 'Drag the two handles, such as 80% to 90% off.', POPUP), 'sales'),
    ('4-settings', words('#ffd9bf', '#2b1240', 'Only the stores you use', 'Turn alerts, sales and add-ons on or off.', POPUP), 'settings'),
]
PROMO = f'''<style>*{{margin:0}}body{{width:440px;height:280px;overflow:hidden;background:#6a35a3}}</style>
<svg viewBox="0 0 440 280" width="440" height="280"><g transform="translate(220 0) scale(2.35) translate(-64 -7)">
<path d="M14 62L64 108L114 62M34 62L64 108L94 62M52 62L64 108L76 62" fill="none" stroke="#fff" stroke-width="1.6"/>
<path fill="#ff6a1a" d="M14 62C14 34 36 17 64 17S114 34 114 62Q104 54 94 62Q85 54 76 62Q64 54 52 62Q43 54 34 62Q24 54 14 62Z"/>
<path fill="#fff" d="M64 17Q36 28 34 62Q43 54 52 62Q52 34 64 17ZM64 17Q92 28 94 62Q85 54 76 62Q76 34 64 17Z"/>
<g transform="translate(64 108)"><path fill="#2b1240" d="M-15 -8H15Q21 -8 23 4Q24 12 18 12Q14 12 10 6H-10Q-14 12 -18 12Q-24 12 -23 4Q-21 -8 -15 -8Z"/><path stroke="#fff" stroke-width="2.6" d="M-13 -1H-5M-9 -5V3"/><circle cx="8" cy="1.5" r="2" fill="#ff6a1a"/><circle cx="13" cy="-3" r="2" fill="#ff6a1a"/></g></g></svg>'''

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 800})
    page.route('**/demo/pretend.js', lambda r: r.fulfill(body=pretend(), content_type='text/javascript'))
    page.route('https://www.gamerpower.com/art/*', lambda r: r.fulfill(body=PICTURES[int(r.request.url.rsplit('/', 1)[1]) % 3], content_type='image/svg+xml'))
    html = {}
    page.route(f'{SITE}/shot', lambda r: r.fulfill(body=html['now'], content_type='text/html; charset=utf-8'))
    def save(name):
        page.evaluate('document.fonts.ready')
        page.screenshot(path=HERE / 'images' / f'{name}.png')
    for name, html['now'], part in SHOTS:
        page.goto(f'{SITE}/shot')
        if 'iframe src' in html['now']:
            popup = page.frame_locator('iframe')
            popup.locator('.deal').first.wait_for()
            page.wait_for_timeout(500)
            if part == 'settings': popup.locator('#settings-button').click()
            if part == 'sales':
                for label, value in (('Smallest discount', '80'), ('Biggest discount', '90')):
                    popup.get_by_label(label).evaluate('(e, v) => { e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }', value)
                page.wait_for_timeout(1800)
                popup.locator('section').last.evaluate('(e) => { document.activeElement?.blur(); scrollTo(0, e.offsetTop - 14); }')
            page.evaluate('document.activeElement?.blur()')
            page.wait_for_timeout(300)
        save(name)
    page.set_viewport_size({'width': 440, 'height': 280})
    html['now'] = PROMO
    page.goto(f'{SITE}/shot')
    save('promo-small')
    browser.close()
