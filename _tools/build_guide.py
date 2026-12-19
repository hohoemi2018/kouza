"""使い方ガイド（tsukaikata/index.html）を、画面の写真入りで作る。
写真の大きさ（width/height）は img/ の実物から入れる。"""
from pathlib import Path
from PIL import Image

ROOT = Path('/home/claude/kouza/tsukaikata')
IMG = ROOT / 'img'


def img(name, alt, kind='part', note=''):
    w, h = Image.open(IMG / f'{name}.webp').size
    cls = 'shot phone' if kind == 'phone' else 'shot'
    cap = f'<figcaption>{note}</figcaption>' if note else ''
    return f'<figure class="{cls}"><img src="img/{name}.webp" width="{w}" height="{h}" alt="{alt}" loading="lazy" decoding="async">{cap}</figure>'


def mk(n):
    return f'<span class="mk">{n}</span>'


def step(n, title, body='', pic=''):
    return f'''<div class="vs"><div class="vh"><span class="no">{n}</span><p class="vt">{title}</p></div>{f'<p class="vb">{body}</p>' if body else ''}{pic}</div>'''


ARROW = '<div class="down" aria-hidden="true">▼</div>'


def section(id_, k, icon, title, sub, body):
    return f'''
<section class="item {k}" id="{id_}">
<h2><button class="open" type="button" aria-expanded="false" aria-controls="p-{id_}"><span class="ic" aria-hidden="true">{icon}</span><span class="tx">{title}<small>{sub}</small></span><span class="ar" aria-hidden="true">▼</span></button></h2>
<div class="panel" id="p-{id_}" hidden>
{body}
</div>
</section>'''


moushikomi = (
    step(1, f'日にちを えらぶ {mk(1)}<br>→「つぎへ」{mk(2)}', '', img('m1_erabu', '日にちのボタンと「つぎへ」に印をつけた画面', 'phone')) + ARROW
    + step(2, f'お名前・ふりがな {mk(1)}<br>LINEの登録 {mk(2)} をえらぶ', 'LINEのお名前・<b>メールアドレス</b>も入れます（どちらも必須）', img('m2_ireru', 'お名前・ふりがなとLINEの登録に印をつけた画面')) + ARROW
    + step(3, f'質問に答えて {mk(3)}<br>→「確認へ」{mk(4)}', '', img('m3_shitsumon', '質問の答えと「確認へ」に印をつけた画面', 'phone')) + ARROW
    + step(4, f'内容を見て「申込む」{mk(5)}', 'まちがいは「なおす」で直せます', img('m4_kakunin', '「申込む」に印をつけた画面', 'phone')) + ARROW
    + step(5, '受付番号を 📸 スクショ', 'この画面が出たら、お申込みは完了です', img('m5_uketsuke', '受付番号の出た完了画面'))
    + '<p class="tip"><b>👉 つぎは LINE に「言葉」を送ります</b><button class="jump" type="button" data-to="line">LINEに送るへ</button></p>'
)

line = (
    step(1, '緑のボタンを おす', '完了画面の いちばん上にあります', img('l1_botan', '「声かけ」と送る の緑のボタンに印をつけた画面')) + ARROW
    + step(2, f'言葉が入っている {mk(1)}<br>→ 送信 {mk(2)}', '送る言葉は講座ごとにちがいます（例：声かけ）', img('l2_line', 'LINEの入力欄に「声かけ」が入り、送信ボタンに印をつけたイメージ', 'phone', 'LINEの画面のイメージです'))
    + '<div class="band"><span>LINE「未登録」を えらんだ方</span></div>'
    + step('A', f'緑のボタンが2つ。<br>{mk(1)} 登録 → {mk(2)} 送る の順', '', img('l3_mitouroku', '登録と送るの2つのボタンに印をつけた画面')) + ARROW
    + step('B', f'{mk(1)} を押したら「追加」', '', img('l4_tsuika', 'LINEの友だち追加の画面で「追加」に印をつけたイメージ', 'phone', 'LINEの画面のイメージです')) + ARROW
    + step('C', f'申込みの画面に もどって {mk(2)}', 'もどれないときは ↓')
    + '<div class="help"><p class="ht">😥 申込みの画面に もどれない</p><p>申込みのリンクを もう一度 開くと、いちばん上にこれが出ます。押すと、緑のボタンの画面に もどれます。</p>' + img('k1_mine', '「お申込み内容を見る」ボタンに印をつけた画面') + '</div>'
    + '<div class="help"><p class="ht">📱 ボタンでLINEが開かない</p><p>LINEで IDを検索して、言葉を送ってください。</p><ul class="ids"><li><span>発達支援ほほえみ<small>登録済み・未登録の方</small></span><b>@hohoemi</b></li><li><span>☆ほほえみ☆<small>登録済みの方</small></span><b>@268vjkec</b></li></ul></div>'
)

pc = (
    '<div class="scan" aria-hidden="true"><span>📱</span><span class="arw">→</span><span>💻</span></div>'
    + '<p class="lead2">パソコンでは、ボタンのかわりに<b>QRコード</b>が出ます。<br>スマホのカメラで読み取ると、スマホのLINEが開きます。</p>'
    + step(1, f'{mk(1)} → {mk(2)} の順に<br>スマホで読み取る', '「未登録」でない方は QRコードは1つです', img('p1_pc', 'パソコンの完了画面のQRコード2つに印をつけた画面', 'part', '見本のため、QRコードはぼかしています')) + ARROW
    + step(2, 'スマホのLINEで 送信', '言葉が入った画面になります')
)

shiharai = (
    step('', f'{mk(1)} PayPal　または　{mk(2)} お振込み', 'どちらか1つで お支払いください', img('s1_shiharai', 'PayPalのボタンと振込先に印をつけた画面'))
    + '<div class="two"><div><p class="tt">💳 PayPal</p><p>ボタンを押して、PayPalのページで お支払い。<br><small>PayPalのアカウントが必要です</small></p></div><div><p class="tt">🏦 お振込み</p><p>完了画面に出ている口座へ お振込み。</p></div></div>'
    + '<p class="tip"><b>💡 割引</b>「LINE登録者割引」などは、完了画面に出ている金額で。<br>「LINEは使わない」を選んだ方は、通常の参加費です。</p>'
    + '<p class="tip"><b>💻 Zoomのご案内</b>お支払いを確認したあと、<b>開始の24時間前ごろ</b>に、お申込みのときのメールアドレスへ お送りします。<br>届かないときは、迷惑メールのフォルダも ご確認ください。</p>'
)

kakunin = (
    '<div class="band"><span>同じスマホ・パソコンで</span></div>'
    + step(1, '申込みのリンクを開いて<br>「お申込み内容を見る」', '', img('k1_mine', '「お申込み内容を見る」ボタンに印をつけた画面')) + ARROW
    + step(2, '「この申込みの案内を見る」', '緑のボタンや お支払いの画面が もう一度出ます', img('k2_ichiran', '「この申込みの案内を見る」ボタンに印をつけた画面'))
    + '<p class="tip"><b>🧹 一覧から消したいとき</b>「この記録を一覧から消す」を2回押します。お申込みは取り消されません。</p>'
    + '<div class="band"><span>ほかのスマホ・パソコンで</span></div>'
    + step(1, f'受付番号・ふりがな {mk(1)}<br>→「さがす」{mk(2)}', 'ふりがなは ひらがなでも カタカナでもOK', img('k3_sagasu', '受付番号とふりがなの欄と「さがす」に印をつけた画面'))
    + '<p class="tip"><b>💡 出てこないとき</b>ブラウザのデータを消したときや、別のアプリ（LINEの中・Safariなど）で開いたときは出ません。「受付番号でさがす」を使ってください。</p>'
)

komattara = '''<ul class="qa">
<li><span class="q">🔢</span><div><b>受付番号が わからない</b><p>同じスマホ・パソコンなら「お申込み内容の確認」で見られます。見つからないときは お問い合わせください。</p></div></li>
<li><span class="q">⏰</span><div><b>日程を変えたい・取り消したい</b><p>LINE・お電話・メールで ご連絡ください。</p></div></li>
<li><span class="q">🔁</span><div><b>まちがえて申込んだ・2回申込んだ</b><p>LINE・お電話・メールで お知らせください。</p></div></li>
</ul>
<p class="tip"><b>✉️ ご連絡のときは</b>お名前・講座の名前・受付番号（わかれば）を お知らせください。</p>'''

sections = ''.join([
    section('moushikomi', 'k0', '📝', 'お申込みのしかた', '5つの画面で 完了', moushikomi),
    section('line', 'k1', '💬', 'LINEに「言葉」を送る', 'ご連絡を お届けするために', line),
    section('pc', 'k4', '💻', 'パソコンで お申込みしたとき', 'QRコードを スマホで読み取る', pc),
    section('shiharai', 'k3', '💳', '参加費の お支払い', 'PayPal または お振込み', shiharai),
    section('kakunin', 'k2', '🔍', 'お申込み内容の 確認', 'あとから もう一度 見る', kakunin),
    section('komattara', 'k0', '☎️', 'こんなときは', '番号がわからない・日程を変えたい', komattara),
])

FLOW = '''<nav class="flow" aria-label="お申込みの流れ">
<a href="#moushikomi" data-to="moushikomi"><span class="fi">👆</span><b>えらぶ</b></a><i aria-hidden="true">›</i>
<a href="#moushikomi" data-to="moushikomi"><span class="fi">✏️</span><b>入れる</b></a><i aria-hidden="true">›</i>
<a href="#moushikomi" data-to="moushikomi"><span class="fi">✅</span><b>申込む</b></a><i aria-hidden="true">›</i>
<a href="#line" data-to="line"><span class="fi">💬</span><b>LINE</b></a><i aria-hidden="true">›</i>
<a href="#shiharai" data-to="shiharai"><span class="fi">💳</span><b>お支払い</b></a>
</nav>'''

head = (ROOT / 'index.html').read_text(encoding='utf8')
css_start = head.index('<style>'); css_end = head.index('</style>') + len('</style>')

CSS = '''<style>
/* 色と文字は「講座のお申込み」とそろえています */
:root{color-scheme:light dark;--bg:light-dark(#F8F2E7,#1D1915);--card:light-dark(#FFFDF8,#28221D);--ink:light-dark(#4A3628,#F2E7DA);--mute:light-dark(#76655A,#C2B2A2);--line:light-dark(#E6D9C4,#41372E);--pri:light-dark(#7A4E37,#E3AE8A);--priInk:light-dark(#FFFFFF,#2A1C12);--soft:light-dark(#F2E8D8,#332B24);--sh:0 1px 2px rgba(90,60,30,.08),0 8px 22px rgba(90,60,30,.08);
--g0:light-dark(#D5EFE6,#1F4A3E);--t0:light-dark(#1E6A54,#BFEBDC);--g1:light-dark(#FBE7AE,#4E4018);--t1:light-dark(#765609,#F6DE9A);--g2:light-dark(#E6DDF7,#3A3058);--t2:light-dark(#55408D,#DACDF7);--g3:light-dark(#F8D9D2,#55302A);--t3:light-dark(#943E30,#F5C9BF);--g4:light-dark(#D9E7F6,#22364E);--t4:light-dark(#2B5FA8,#C3DAF5);
--mk:#FF6A2B;--lg:#06C755}
*{box-sizing:border-box;min-width:0}
html{-webkit-text-size-adjust:100%;scroll-padding-top:12px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.75 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic",sans-serif;font-weight:500;overflow-x:clip;word-break:auto-phrase}
button{font:inherit;color:inherit;cursor:pointer}
[hidden]{display:none!important}
:focus-visible{outline:3px solid var(--t4);outline-offset:2px}
h1,h2,h3,p,ul,figure{margin:0}
h1{font-size:clamp(26px,6.6vw,36px);font-weight:900;line-height:1.3}
header{max-width:760px;margin:0 auto;padding:16px max(4vw,16px) 0;font-weight:700;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
header a{color:var(--mute);font-size:14px}
main{max-width:760px;margin:0 auto;padding:14px max(4vw,16px) 40px}
.lead{color:var(--mute);margin:6px 0 16px}
/* お申込みの流れ */
.flow{display:flex;align-items:stretch;gap:4px;margin:0 0 22px;overflow-x:auto;padding:2px 2px 6px}
.flow a{flex:1 0 58px;display:grid;justify-items:center;gap:2px;padding:10px 4px 8px;border-radius:16px;background:var(--card);box-shadow:var(--sh);text-decoration:none;color:var(--ink)}
.flow .fi{font-size:28px;line-height:1.2}.flow b{font-size:13px;white-space:nowrap}
.flow i{align-self:center;font-style:normal;color:var(--mute);font-weight:900}
/* ボタンで開く */
.all{display:flex;gap:10px;justify-content:flex-end;margin:-10px 0 10px}
.all button{border:0;background:none;color:var(--mute);font-size:14px;font-weight:700;text-decoration:underline;padding:6px 2px}
.item{background:var(--card);border-radius:22px;box-shadow:var(--sh);overflow:clip;margin-bottom:14px}
.item h2{font-size:inherit}
.open{width:100%;display:flex;align-items:center;gap:14px;min-height:84px;padding:14px 16px;border:0;background:var(--card);text-align:left;font-size:19px;font-weight:900;line-height:1.4}
.open .ic{flex:none;display:grid;place-items:center;width:56px;height:56px;border-radius:16px;background:var(--g);font-size:30px}
.open .tx{flex:1;display:grid}.open .tx small{font-size:14px;font-weight:700;color:var(--mute)}
.open .ar{flex:none;width:32px;height:32px;border-radius:50%;background:var(--soft);display:grid;place-items:center;font-size:13px;transition:transform .2s}
.open[aria-expanded=true]{background:var(--g)}.open[aria-expanded=true] .ic{background:var(--card)}
.open[aria-expanded=true] .ar{transform:rotate(180deg);background:var(--card)}
.k0{--g:var(--g0);--t:var(--t0)}.k1{--g:var(--g1);--t:var(--t1)}.k2{--g:var(--g2);--t:var(--t2)}.k3{--g:var(--g3);--t:var(--t3)}.k4{--g:var(--g4);--t:var(--t4)}
.panel{padding:18px 16px 24px;display:grid;gap:14px;border-top:3px solid var(--g)}
/* 写真つきの手順 */
.vs{display:grid;gap:10px;justify-items:center;text-align:center}
.vh{display:flex;align-items:center;gap:12px;justify-content:center}
.no{flex:none;display:grid;place-items:center;min-width:44px;height:44px;padding:0 8px;border-radius:22px;background:var(--t);color:var(--card);font-weight:900;font-size:22px}
.no:empty{display:none}
.vt{font-size:clamp(19px,5vw,22px);font-weight:900;line-height:1.45;text-align:left}
.vb{color:var(--mute);font-size:15px}
.mk{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--mk);color:#fff;font-size:17px;font-weight:900;vertical-align:3px;box-shadow:0 0 0 2px #fff}
.shot{width:100%;max-width:360px;display:grid;gap:6px;justify-items:center}
.shot img{display:block;width:100%;height:auto;border-radius:18px;box-shadow:0 2px 4px rgba(60,40,20,.12),0 10px 26px rgba(60,40,20,.16);background:#fff}
.shot.phone{max-width:300px}
.shot.phone img{border:9px solid #3A2C22;border-radius:34px}
.shot figcaption{font-size:13px;color:var(--mute)}
.down{text-align:center;color:var(--t);font-size:22px;line-height:1;margin:-2px 0}
.band{display:flex;align-items:center;gap:10px;margin:14px 0 2px;font-weight:900;color:var(--t)}
.band::before,.band::after{content:"";flex:1;height:3px;border-radius:2px;background:var(--g)}
.band span{background:var(--g);border-radius:999px;padding:4px 16px;font-size:16px}
.tip{background:var(--soft);border-radius:16px;padding:12px 16px;font-size:15px}
.tip b{display:block;font-size:16px}
.jump{margin-top:8px;display:block;width:100%;min-height:52px;border:0;border-radius:999px;background:var(--pri);color:var(--priInk);font-weight:900;font-size:17px}
.help{background:var(--soft);border-radius:18px;padding:14px 14px 16px;display:grid;gap:10px;justify-items:center;text-align:center;font-size:15px}
.help .ht{font-weight:900;font-size:17px}
.ids{list-style:none;padding:0;display:grid;gap:8px;width:100%}
.ids li{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--card);border-radius:14px;padding:10px 14px;text-align:left}
.ids span{display:grid;font-weight:700;line-height:1.4}.ids small{color:var(--mute);font-size:13px;font-weight:500}
.ids b{font-family:ui-monospace,monospace;font-size:18px;color:#06A148}
.scan{display:flex;justify-content:center;align-items:center;gap:14px;font-size:54px;line-height:1}.scan .arw{font-size:30px;color:var(--t);font-weight:900}
.lead2{text-align:center}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.two>div{background:var(--soft);border-radius:16px;padding:12px 14px;font-size:15px}
.two .tt{font-weight:900;font-size:17px}.two small{color:var(--mute)}
.qa{list-style:none;padding:0;display:grid;gap:10px}
.qa li{display:flex;gap:12px;align-items:flex-start;background:var(--soft);border-radius:16px;padding:12px 14px}
.qa .q{font-size:30px;line-height:1.2}.qa b{font-size:17px}.qa p{font-size:15px}
.go{display:grid;gap:10px;margin:26px 0 8px}
.go a{display:flex;align-items:center;justify-content:center;min-height:58px;padding:10px 20px;border-radius:999px;font-weight:900;font-size:17px;text-decoration:none;text-align:center}
.go .p{background:var(--pri);color:var(--priInk)}.go .s{background:var(--card);color:var(--ink);border:2px solid var(--line)}
footer{max-width:760px;margin:0 auto;padding:0 max(4vw,16px) 60px;color:var(--mute);font-size:14px;line-height:1.9}
footer a{color:inherit}
@media(max-width:380px){.two{grid-template-columns:1fr}.open{font-size:17px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}
</style>'''

SCRIPT = '''<script>
{
  const btns = [...document.querySelectorAll('.open')];
  const set = (b, on) => { b.setAttribute('aria-expanded', on); document.getElementById(b.getAttribute('aria-controls')).hidden = !on; };
  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const show = id => { const sec = document.getElementById(id); if (!sec || !sec.classList.contains('item')) return; set(sec.querySelector('.open'), true); try { history.replaceState(null, '', '#' + id); } catch (e) { } sec.scrollIntoView({ behavior: smooth(), block: 'start' }); };
  btns.forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-expanded') !== 'true', sec = b.closest('.item');
    set(b, on);
    try { history.replaceState(null, '', on ? '#' + sec.id : location.pathname + location.search); } catch (e) { }
    if (on) { const top = sec.getBoundingClientRect().top; if (top < 0 || top > innerHeight * 0.4) sec.scrollIntoView({ behavior: smooth(), block: 'start' }); }
  }));
  // 流れの絵・「LINEに送るへ」：その説明を開いてそこへ
  document.querySelectorAll('[data-to]').forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); show(a.dataset.to); }));
  document.getElementById('openAll').onclick = () => btns.forEach(b => set(b, true));
  document.getElementById('closeAll').onclick = () => btns.forEach(b => set(b, false));
  // リンクの最後に #kakunin などを付けると、その説明が開いた状態で表示されます
  const open = () => { const id = location.hash.slice(1); if (id) { const sec = document.getElementById(id); if (sec && sec.classList.contains('item')) { set(sec.querySelector('.open'), true); sec.scrollIntoView(); } } };
  open(); addEventListener('hashchange', open);
}
</script>'''

html = f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>使い方ガイド｜講座のお申込み｜発達支援ほほえみ</title>
<meta name="description" content="講座のお申込みのしかた、LINEへの送り方、お支払い、お申込み内容の確認のしかたを、画面の写真でご案内します。">
<meta property="og:type" content="website">
<meta property="og:title" content="使い方ガイド｜講座のお申込み｜発達支援ほほえみ">
<meta property="og:description" content="知りたいことのボタンを押すと、画面の写真つきの説明が開きます。">
<meta property="og:locale" content="ja_JP">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=swap" rel="stylesheet">
{CSS}
</head>
<body>
<header><span>発達支援ほほえみ</span><a href="#otoiawase">お問い合わせ</a></header>
<main>
<h1>📖 使い方ガイド</h1>
<p class="lead">知りたいことの ボタンを押すと、<b>画面の写真つき</b>で説明が開きます。<br>写真の <span class="mk">1</span> <span class="mk">2</span> のところを 順番に押してください。</p>
{FLOW}
<div class="all"><button type="button" id="openAll">ぜんぶ開く</button><button type="button" id="closeAll">ぜんぶ閉じる</button></div>
{sections}
<div class="go">
<a class="p" href="../">講座のお申込みへ</a>
<a class="s" href="../?kakunin=1">お申込み内容の確認へ</a>
</div>
<p class="lead" style="text-align:center;font-size:13px">写真は見本です。講座・日時・金額は、実際のお申込みの画面でご確認ください。</p>
</main>
<footer id="otoiawase">お問い合わせ　発達支援ほほえみ　安部知世<br>電話 <a href="tel:08052438873">080-5243-8873</a>　メール <a href="mailto:hohoemi2018@gmail.com">hohoemi2018@gmail.com</a><br>LINE @hohoemi　ホームページ <a href="https://www.hohoemi-care.com/">hohoemi-care.com</a></footer>
{SCRIPT}
</body>
</html>
'''
(ROOT / 'index.html').write_text(html, encoding='utf8')
print('ok', len(html))
