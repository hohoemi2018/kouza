"""使い方ガイド用の画面写真を、本物の申込みページ（kouza）から撮る。
押すところをオレンジの枠と番号で囲み、WebP で tsukaikata/img/ に保存する。
講座・日時・振込先は見本（本物のデータは使わない）。"""
import io, json, re, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path('/home/claude/kouza')
OUT = ROOT / 'tsukaikata' / 'img'
OUT.mkdir(parents=True, exist_ok=True)
FONT = Path('/home/claude/pctest/node_modules/@fontsource/zen-maru-gothic')
QRLIB = Path('/home/claude/pctest/node_modules/qrcode-generator/qrcode.js').read_text()
LOGO = Path('/home/claude/qr/logo_check.png')

COURSE = '「まだ遊びたい！」と泣いた時、その子に合う声のかけ方 講座'
DISC = {"name": "LINE登録者割引", "fee": "1,100円", "until": "", "cond": "LINEに登録されている方、今からLINE登録をされた方もOK！", "lineOnly": True}
LINE = {"name": "発達支援ほほえみ", "url": "https://lin.ee/yRm2skz", "id": "@hohoemi", "other": {"name": "☆ほほえみ☆", "id": "@268vjkec"}}
QUESTIONS = [
    {"column": "お立場", "text": "あなたのお立場を教えてください", "type": "いくつでも", "required": True, "options": ["保護者", "保育士・幼稚園の先生", "放課後等デイサービス・児童発達支援のスタッフ", "学校の先生", "施設長・経営者", "その他"], "follow": {"その他": "くわしく教えてください"}, "order": 1},
    {"column": "お子さんの年代", "text": "関わっているお子さんの年代", "type": "いくつでも", "required": False, "options": ["未就学", "小学生", "中学生以上"], "follow": {}, "order": 2},
    {"column": "気になっていること", "text": "いま気になっていること", "type": "いくつでも", "required": False, "options": ["切り替え・かんしゃく", "ことば", "落ち着き・集中", "友だち関係", "学習", "その他"], "follow": {"その他": "くわしく教えてください"}, "order": 3},
    {"column": "何で知ったか", "text": "この講座を何で知りましたか？\nいちばんのきっかけを1つ選んでください。", "type": "1つ", "required": True, "options": ["LINEのお知らせ", "Instagramを見て", "Facebookを見て", "ホームページを見て", "知り合いから聞いて", "YouTubeを見て", "講座・セミナー・研修で聞いて", "チラシ・QRコードを見て", "以前に講座や個別相談を受けたことがある", "その他"], "follow": {"知り合いから聞いて": "ご紹介者のお名前（よろしければ）", "その他": "何で知ったか教えてください"}, "order": 4},
    {"column": "聞いてみたいこと", "text": "講座で聞いてみたいことがあれば、お書きください", "type": "文章", "required": False, "options": [], "follow": {}, "order": 5}]
LIST = {"ok": True, "data": {
    "doneMessage": "Zoomのご案内は、LINEでお送りします。\n当日お会いできるのを楽しみにしています。\n\n発達支援ほほえみ　安部知世",
    "line": LINE, "lineOptions": ["発達支援ほほえみ", "☆ほほえみ☆", "未登録", "LINEは使わない"], "questions": QUESTIONS,
    "courses": [{"id": "C1", "name": COURSE, "lead": "Zoomで90分の講座です。", "fee": "3,300円", "info": "", "word": "声かけ", "disc": DISC,
                 "sessions": [{"id": "S1", "date": "2027-01-23", "time": "10:00〜11:30", "format": "Zoom", "place": "", "state": "open", "note": ""},
                              {"id": "S2", "date": "2027-01-27", "time": "20:30〜22:00", "format": "Zoom", "place": "", "state": "few", "note": ""}]}]}}
FEE = "LINE登録者割引 1,100円（条件：LINEに登録されている方、今からLINE登録をされた方もOK！）"
DONE = {"ok": True, "receipt": "270110-001", "course": COURSE, "session": "2027/1/23（土） 10:00〜11:30【Zoom】", "fee": FEE,
        "payUrl": "https://paypal.me/hohoemi/1100JPY", "next": False, "bank": "ここに振込先（銀行名・口座番号など）が出ます", "word": "声かけ"}


def font_css(route):
    css = ''
    for w in (500, 700, 900):
        t = (FONT / f'{w}.css').read_text()
        css += re.sub(r"url\(\./files/", "url(https://fonts.local/files/", t)
    route.fulfill(body=css, content_type='text/css')


def font_file(route):
    name = route.request.url.split('/files/', 1)[1]
    route.fulfill(body=(FONT / 'files' / name).read_bytes(), content_type='font/woff2' if name.endswith('woff2') else 'font/woff')


def serve(route):
    path = route.request.url.split('/kouza/', 1)[1].split('?')[0].split('#')[0] or 'index.html'
    if path.endswith('/'): path += 'index.html'
    f = ROOT / path
    if not f.is_file(): return route.fulfill(status=404, body='')
    route.fulfill(body=f.read_bytes(), content_type='text/html' if path.endswith('.html') else 'application/javascript')


def api(route):
    b = json.loads(route.request.post_data or '{}')
    a = b.get('action')
    body = LIST if a == 'list' else DONE if a == 'apply' else {**DONE, "lineReg": "☆ほほえみ☆", "canceled": False}
    route.fulfill(body=json.dumps(body), content_type='application/json')


def setup(ctx):
    ctx.route('https://fonts.googleapis.com/**', font_css)
    ctx.route('https://fonts.local/**', font_file)
    ctx.route('https://hohoemi2018.github.io/kouza/**', serve)
    ctx.route('https://script.google.com/**', api)
    ctx.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(body=QRLIB, content_type='application/javascript'))


MARK_JS = """([x, y, w, h, n, round, fixed]) => {
  const d = document.createElement('div'); d.className = '__mk';
  Object.assign(d.style, { position: fixed ? 'fixed' : 'absolute', left: (x - 7) + 'px', top: (y - 7 + (fixed ? 0 : scrollY)) + 'px', width: (w + 14) + 'px', height: (h + 14) + 'px',
    border: '5px solid #FF6A2B', borderRadius: round ? '999px' : '18px', boxShadow: '0 0 0 3px rgba(255,255,255,.9), 0 6px 18px rgba(255,106,43,.35)', zIndex: 99999, pointerEvents: 'none' });
  if (n) { const b = document.createElement('div'); b.textContent = n;
    Object.assign(b.style, { position: 'absolute', left: '-20px', top: '-20px', width: '40px', height: '40px', borderRadius: '50%', background: '#FF6A2B', color: '#fff',
      font: '900 24px/40px "Zen Maru Gothic", sans-serif', textAlign: 'center', boxShadow: '0 0 0 3px #fff' }); d.appendChild(b); }
  document.body.appendChild(d);
}"""


def mark(page, loc, n=None, round_=False, fixed=False):
    if isinstance(loc, str): loc = page.locator(loc).first
    if not fixed: loc.scroll_into_view_if_needed()
    b = loc.bounding_box()
    page.evaluate(MARK_JS, [b['x'], b['y'], b['width'], b['height'], n, round_, fixed])
    return b


def mark_union(page, locs, n=None):
    bs = [l.bounding_box() for l in locs]
    x0, y0 = min(b['x'] for b in bs), min(b['y'] for b in bs)
    x1, y1 = max(b['x'] + b['width'] for b in bs), max(b['y'] + b['height'] for b in bs)
    page.evaluate(MARK_JS, [x0, y0, x1 - x0, y1 - y0, n, False, False])


def clear(page):
    page.evaluate("document.querySelectorAll('.__mk').forEach(e => e.remove())")


def save(png, name, width=640, crop=None):
    im = Image.open(io.BytesIO(png)).convert('RGB')
    if crop: im = im.crop(crop)
    if im.width > width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    p = OUT / f'{name}.webp'
    im.save(p, 'WEBP', quality=82, method=6)
    print(f'{name}.webp', im.size, p.stat().st_size // 1024, 'KB')


def shot_area(page, top, bottom, name, dpr=2, width=640, left=None, right=None):
    """ページの上下（ページの上からのCSSピクセル）を切り取る。下のバーは隠す"""
    page.evaluate("document.getElementById('bar') && (document.getElementById('bar').style.visibility = 'hidden')")
    png = page.screenshot(full_page=True)
    page.evaluate("document.getElementById('bar') && (document.getElementById('bar').style.visibility = '')")
    vw = page.viewport_size['width']
    l = 0 if left is None else left; r = vw if right is None else right
    save(png, name, width, (int(l * dpr), int(max(0, top) * dpr), int(r * dpr), int(bottom * dpr)))


def sel_done(page, reg):
    page.evaluate("""reg => { sessionStorage.setItem('hohoemi-kouza-done', JSON.stringify({ ...%s, lineReg: reg, lineName: 'はなこ', email: '' })); }""" % json.dumps(DONE), reg)


with sync_playwright() as p:
    b = p.chromium.launch()
    phone = {**p.devices['iPhone 13'], 'device_scale_factor': 2}
    ctx = b.new_context(**phone); setup(ctx)
    page = ctx.new_page()
    U = 'https://hohoemi2018.github.io/kouza/'
    page.goto(U); page.wait_for_selector('text=講座と日時を選んでください'); page.wait_for_timeout(600)

    # ---- お申込みのしかた ----
    page.click('button[data-ses="S1"]'); page.wait_for_timeout(200)
    d1 = page.locator('button[data-ses="S1"]'); d1.scroll_into_view_if_needed(); page.evaluate(f"scrollBy(0, {d1.bounding_box()['y'] - 300})"); page.wait_for_timeout(150)
    clear(page); mark(page, d1, '1'); mark(page, '#next', '2', True, fixed=True)
    save(page.screenshot(), 'm1_erabu')
    clear(page)

    page.click('#next'); page.wait_for_selector('text=あなたについて教えてください')
    ins = page.locator('#form input')
    ins.nth(0).fill('ほほえみ 花子'); ins.nth(1).fill('ほほえみ はなこ')
    page.click('button[data-line="発達支援ほほえみ"]'); page.wait_for_timeout(150)
    page.locator('#form input').nth(2).fill('はなこ')
    page.fill('#p-email', 'hanako@example.com')
    f = page.locator('#form .f')
    mark_union(page, [f.nth(0), f.nth(1)], '1')
    mark(page, page.locator('fieldset').filter(has=page.locator('button[data-line]')), '2')
    top = f.nth(0).bounding_box()['y'] + page.evaluate('scrollY') - 60
    bot = page.locator('#form input').nth(2).bounding_box()['y'] + page.evaluate('scrollY') + 70
    shot_area(page, top, bot, 'm2_ireru')
    clear(page)

    page.click('button[data-q="0"][data-o="0"]'); page.click('button[data-q="3"][data-o="0"]'); page.wait_for_timeout(150)
    o = page.locator('button[data-q="3"][data-o="0"]')
    o.scroll_into_view_if_needed(); page.evaluate(f"scrollBy(0, {o.bounding_box()['y'] - 260})"); page.wait_for_timeout(150)
    mark(page, o, '3'); mark(page, '#next', '4', True, fixed=True)
    save(page.screenshot(), 'm3_shitsumon')
    clear(page)

    page.click('#next'); page.wait_for_selector('text=この内容でお申込みしますか？'); page.wait_for_timeout(200)
    page.evaluate('scrollTo(0, 0)'); page.wait_for_timeout(100); mark(page, '#next', '5', True, fixed=True)
    save(page.screenshot(), 'm4_kakunin')
    clear(page)

    page.click('#next'); page.wait_for_selector('text=お申込みを受け付けました'); page.wait_for_timeout(300)
    mark(page, '.done', None)
    page.evaluate('scrollTo(0, 0)'); page.wait_for_timeout(100)
    d = page.locator('.done').bounding_box()
    shot_area(page, 0, d['y'] + d['height'] + 24, 'm5_uketsuke')
    clear(page)

    # ---- LINE に送る（スマホ）----
    lc = page.locator('.lcard')
    mark(page, '.lcard a.lbtn', None, True)
    lb = lc.bounding_box(); sy = page.evaluate('scrollY')
    shot_area(page, lb['y'] + sy - 14, lb['y'] + sy + lb['height'] + 14, 'l1_botan')
    clear(page)

    # 未登録の人の完了画面
    sel_done(page, '未登録'); page.goto(U); page.wait_for_selector('.lcard'); page.wait_for_timeout(300)
    bt = page.locator('.lcard a.lbtn')
    mark(page, bt.nth(0), '1', True); mark(page, bt.nth(1), '2', True)
    lb = page.locator('.lcard').bounding_box(); sy = page.evaluate('scrollY')
    shot_area(page, lb['y'] + sy - 14, lb['y'] + sy + lb['height'] + 14, 'l3_mitouroku')
    clear(page)

    # お支払い
    pc = page.locator('.pcard')
    mark(page, '.pcard a.pbtn', '1', True); mark(page, '.pcard .bank', '2')
    pb = pc.bounding_box(); sy = page.evaluate('scrollY')
    shot_area(page, pb['y'] + sy - 14, pb['y'] + sy + pb['height'] + 14, 's1_shiharai')
    clear(page)

    # ---- お申込み内容の確認 ----
    page.evaluate("""d => { localStorage.setItem('hohoemi-kouza-history', JSON.stringify([{ ...d, lineReg: '☆ほほえみ☆', lineName: 'はなこ', savedAt: Date.now() }])); sessionStorage.removeItem('hohoemi-kouza-done'); }""", DONE)
    page.goto(U + '?from=line'); page.wait_for_selector('.mine'); page.wait_for_timeout(300)
    mark(page, '.mine button', None, True)
    mb = page.locator('.mine').bounding_box(); sy = page.evaluate('scrollY')
    shot_area(page, 0, mb['y'] + sy + mb['height'] + 20, 'k1_mine')
    clear(page)

    page.click('button[data-mine]'); page.wait_for_selector('text=お申込み内容の確認'); page.wait_for_timeout(200)
    mark(page, 'button[data-hist="0"]', None, True)
    hb = page.locator('button[data-forget]').bounding_box(); sy = page.evaluate('scrollY')
    shot_area(page, 0, hb['y'] + sy + hb['height'] + 30, 'k2_ichiran')
    clear(page)

    page.locator('#c-no').fill('270110-001'); page.locator('#c-kana').fill('ほほえみ はなこ')
    mark_union(page, [page.locator('#chk .f').nth(0), page.locator('#chk .f').nth(1)], '1')
    mark(page, '#chk button', '2', True)
    cb = page.locator('#chk').bounding_box(); sy = page.evaluate('scrollY')
    shot_area(page, cb['y'] + sy - 60, cb['y'] + sy + cb['height'] + 14, 'k3_sagasu')
    clear(page)

    ctx.close()

    # ---- パソコンの完了画面（QRコード）----
    ctx = b.new_context(viewport={'width': 900, 'height': 900}, device_scale_factor=1.5); setup(ctx)
    page = ctx.new_page(); page.goto(U); page.wait_for_selector('text=講座と日時を選んでください')
    sel_done(page, '未登録'); page.goto(U); page.wait_for_selector('.qr img[src^="data:"]'); page.wait_for_timeout(400)
    page.add_style_tag(content='.qr img{filter:blur(7px)}')  # 見本なので、読み取れないようにぼかす
    q = page.locator('.qr')
    mark(page, q.nth(0), '1'); mark(page, q.nth(1), '2')
    lb = page.locator('.lcard').bounding_box(); sy = page.evaluate('scrollY')
    shot_area(page, lb['y'] + sy - 14, lb['y'] + sy + lb['height'] + 14, 'p1_pc', dpr=1.5, width=700, left=lb['x'] - 14, right=lb['x'] + lb['width'] + 14)
    ctx.close()

    # ---- LINE の画面のイメージ（このページで描いた見本）----
    logo = 'data:image/png;base64,' + __import__('base64').b64encode(LOGO.read_bytes()).decode()
    ctx = b.new_context(**phone); setup(ctx); page = ctx.new_page()
    base = """<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width"><link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic" rel=stylesheet>
<style>body{margin:0;font:16px/1.6 "Zen Maru Gothic",sans-serif;background:#8CABD9;color:#222;height:100vh;display:flex;flex-direction:column}
.top{background:#fff;padding:14px 16px;display:flex;align-items:center;gap:12px;font-weight:900;font-size:18px;border-bottom:1px solid #ddd}.top i{font-style:normal;font-size:22px;color:#555}
.chat{flex:1;padding:16px;display:grid;align-content:start;gap:10px}.b{display:flex;gap:8px;align-items:flex-start}.b img{width:38px;height:38px;border-radius:50%;background:#fff}
.b p{margin:0;background:#fff;border-radius:16px;padding:8px 14px;max-width:70%;font-size:15px}
.inp{background:#fff;padding:10px 12px;display:flex;align-items:center;gap:10px;border-top:1px solid #ddd}.inp .t{flex:1;border-radius:999px;background:#F1F1F1;padding:8px 16px;font-size:18px;font-weight:700}
.send{width:44px;height:44px;border-radius:50%;background:#06C755;color:#fff;display:grid;place-items:center;font-size:20px}
.tag{position:fixed;right:10px;top:70px;background:rgba(0,0,0,.55);color:#fff;font-size:12px;border-radius:999px;padding:2px 10px}
.prof{flex:1;background:#fff;display:grid;justify-items:center;align-content:center;gap:14px}.prof img{width:120px;height:120px;border-radius:50%;border:1px solid #ddd}.prof b{font-size:22px}
.add{display:flex;gap:10px}.add span{min-width:120px;text-align:center;border-radius:12px;padding:12px 18px;font-weight:900}.g{background:#06C755;color:#fff}.w{background:#EEE}</style></head><body>"""
    chat = base + f"""<div class=top><i>‹</i>☆ほほえみ☆</div><div class=tag>LINEの画面のイメージ</div><div class=chat><div class=b><img src="{logo}"><p>友だち追加ありがとうございます。</p></div></div>
<div class=inp><span style="font-size:24px;color:#888">＋</span><span class=t id=t>声かけ</span><span class=send id=s>➤</span></div></body></html>"""
    page.set_content(chat); page.wait_for_timeout(500)
    mark(page, '#t', '1', True); mark(page, '#s', '2', True)
    save(page.screenshot(), 'l2_line', 560)
    clear(page)
    add = base + f"""<div class=top><i>×</i></div><div class=tag>LINEの画面のイメージ</div><div class=prof><img src="{logo}"><b>発達支援 ほほえみ</b><div class=add><span class=g id=a>追加</span><span class=w>ブロック</span></div></div></body></html>"""
    page.set_content(add); page.wait_for_timeout(500)
    mark(page, '#a', None)
    save(page.screenshot(), 'l4_tsuika', 560)
    b.close()
