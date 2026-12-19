/**
 * 発達支援ほほえみ 講座 申込みアプリ（裏側のプログラム）
 *
 * ・申込みを「申込み」シートに1行ずつ追加します
 * ・申込みが入ったら「設定」シートの宛先へメールでお知らせします
 * ・講座と日時、質問は、管理者ページからもシートからも直せます
 * ・申込んだ方へのご連絡はLINEで行うので、申込んだ方へのメールは送りません
 */

var TZ = 'Asia/Tokyo';
var SHEET = { entry: '申込み', session: '日時', course: '講座', question: '質問', setting: '設定' };
var NEXT = '次回';            // 「この日は都合が合わない（次の日程を知りたい）」を選んだときの日時ID
var NEXT_LABEL = '次の日程を知りたい（今回の日時は都合が合わない）';
var CANCEL = 'キャンセル';
var ACTIVE = '受付';
var CHECKS = ['LINE確認', '入金', '出席', '個別相談'];   // スプレッドシートのチェック欄
var FORMATS = ['Zoom', '対面', 'Zoom＋対面'];
var NOT_YET = '未登録';
var NO_LINE = 'LINEは使わない';   // LINEに登録したくない人（ご連絡はメール）
var LINE_ONLY = 'LINEで連絡を受け取る人だけ';   // 割引の対象
var NEXT_WORD = '次回';       // 「次の日程を知りたい」を選んだ人は、講座のキーワードのうしろに「次回」を付けて送ってもらう

var COL = {
  course: ['講座ID', '講座名', 'LINEのキーワード', 'ひとこと', '参加費', '支払いリンク', '割引', '割引の名前', '割引後の参加費', '割引の対象', '割引の締切', '割引の条件', '割引の支払いリンク', '案内文', '受付', '表示順'],
  session: ['日時ID', '講座ID', '日にち', '時間', '開催形式', '会場', '定員', '締切', '補足', 'Zoomのご案内', '受付'],
  question: ['列名', '質問文', '選び方', '必須', '選択肢', 'くわしく聞く', '表示順'],
  setting: ['項目', '内容'],
  entryHead: ['受付番号', '受付日時', '状態', '講座', '日時', '参加費', 'お名前', 'ふりがな', 'LINEのお名前', 'LINEの登録'],
  entryTail: ['メールアドレス', '申込み経路'].concat(CHECKS, ['お知らせメール', '受付メール', 'Zoomメール', '日時ID'])
};

/* 申込み経路：リンクの最後に付ける ?from=〇〇 と、記録される名前 */
var ROUTES = {
  line: 'LINE', instagram: 'Instagram', ig: 'Instagram', facebook: 'Facebook', fb: 'Facebook',
  hp: 'ホームページ', youtube: 'YouTube', yt: 'YouTube', qr: 'チラシ・QRコード', metaad: 'Meta広告',
  meta: 'Facebook・Instagram（広告など）'
};
var REFERRERS = [
  [/(^|\.)instagram\.com$/, 'Instagram（リンク元から判定）'], [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, 'Facebook（リンク元から判定）'],
  [/(^|\.)line\.me$|(^|\.)lin\.ee$/, 'LINE（リンク元から判定）'], [/(^|\.)hohoemi-care\.com$/, 'ホームページ（リンク元から判定）'],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, 'YouTube（リンク元から判定）'], [/(^|\.)google\./, '検索（リンク元から判定）']
];

/* ================= スプレッドシートのメニュー ================= */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('講座申込みアプリ')
    .addItem('① はじめの準備', 'setup')
    .addItem('② 管理者パスワードを決める', 'askPassword')
    .addItem('③ お知らせメールのテスト', 'menuTestMail')
    .addToUi();
}

/** はじめの準備：シートを作り、質問と設定を入れる（何度押しても、入力済みの内容は消えません） */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);
  var seed = seedData_();
  ensureSheet_(ss, SHEET.course, COL.course, []);
  ensureSheet_(ss, SHEET.session, COL.session, []);
  ensureSheet_(ss, SHEET.question, COL.question, seed.questions);
  ensureSheet_(ss, SHEET.setting, COL.setting, seed.settings);
  var qcols = [];
  readQuestions_().forEach(function (q) { qcols = qcols.concat(answerColumns_(q)); });
  ensureSheet_(ss, SHEET.entry, COL.entryHead.concat(qcols, COL.entryTail), []);
  clearCache_();
}

function ensureSheet_(ss, name, header, rows) {
  var sh = ss.getSheetByName(name);
  if (sh && sh.getLastRow() > 0) return sh;
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getMaxColumns() < header.length) sh.insertColumnsAfter(sh.getMaxColumns(), header.length - sh.getMaxColumns());
  sh.getRange(1, 1, sh.getMaxRows(), header.length).setNumberFormat('@').setVerticalAlignment('top');
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#F2E8D8');
  sh.setFrozenRows(1);
  if (rows.length) sh.getRange(2, 1, rows.length, header.length).setValues(rows);
  return sh;
}

function askPassword() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('管理者パスワードを決める', '8文字以上で入力してください。管理者ページを開くときに使います。', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var pw = String(r.getResponseText() || '').trim();
  if (pw.length < 8) { ui.alert('8文字以上で決めてください。もう一度メニューから開いてください。'); return; }
  savePassword_(pw);
  ui.alert('パスワードを保存しました。');
}

function menuTestMail() {
  var to = sendTestMail_();
  SpreadsheetApp.getUi().alert(to + ' にテストメールを送りました。届いているかご確認ください。');
}

/* ================= 画面からの受け口 ================= */

function doGet() {
  return ContentService.createTextOutput('講座の申込みアプリは動いています。').setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  var out;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = route_(req);
  } catch (err) {
    if (err && err.userMessage) {
      out = { ok: false, code: err.code || 'ERROR', message: err.userMessage };
    } else {
      console.error(err && err.stack || err);
      out = { ok: false, code: 'SERVER', message: 'うまく処理できませんでした。少し待って、もう一度お試しください。' };
    }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function route_(req) {
  switch (req.action) {
    case 'list': return { ok: true, data: publicData_() };
    case 'apply': return apply_(req);
    case 'login': return login_(req);
    case 'check': return check_(req);
  }
  requireAdmin_(req.token);
  switch (req.action) {
    case 'admin.data': return { ok: true, data: adminData_() };
    case 'admin.saveCourse': return locked_(function () { return saveCourse_(req.course || {}); });
    case 'admin.deleteCourse': return locked_(function () { return deleteCourse_(req.id); });
    case 'admin.saveSession': return locked_(function () { return saveSession_(req.session || {}); });
    case 'admin.deleteSession': return locked_(function () { return deleteSession_(req.id); });
    case 'admin.saveQuestions': return locked_(function () { return saveQuestions_(req.questions || []); });
    case 'admin.sendMail': return locked_(function () { return sendMailByAdmin_(req.receipt); });
    case 'admin.sendZoom': return locked_(function () { return sendZoomByAdmin_(req.receipt); });
    case 'admin.setStatus': return locked_(function () { return setStatus_(req.receipt, req.status); });
    case 'admin.setCheck': return locked_(function () { return setCheck_(req.receipt, req.column, req.value); });
    case 'admin.saveSettings': return locked_(function () { return saveSettings_(req.settings || {}); });
    case 'admin.testMail': return { ok: true, to: sendTestMail_() };
    case 'admin.changePassword':
      if (!checkPassword_(req.current)) throw userError_('いまのパスワードが違います。');
      if (String(req.next || '').trim().length < 8) throw userError_('新しいパスワードは8文字以上にしてください。');
      savePassword_(String(req.next).trim());
      return { ok: true };
    case 'admin.logout':
      CacheService.getScriptCache().remove('tok_' + String(req.token).slice(0, 100));
      return { ok: true };
  }
  throw userError_('この操作はできません。');
}

/* ================= 受講生のページ ================= */

function publicData_() {
  var hit = CacheService.getScriptCache().get('public');
  if (hit) return JSON.parse(hit);
  return buildPublic_();
}

/** 受講生の画面に出す講座と日時を作って、10分とっておく（5分ごとの tick と、申込み・管理者の保存のあとに作り直す） */
function buildPublic_() {
  var cache = CacheService.getScriptCache();
  var counts = countBySession_(), now = nowKey_(), sessions = readSessions_();
  var data = {
    doneMessage: setting_('完了画面のメッセージ'),
    line: lineInfo_(),
    lineOptions: lineOptions_(),
    questions: readQuestions_(),
    courses: readCourses_().filter(function (c) { return c.open; }).map(function (c) {
      return {
        id: c.id, name: c.name, lead: c.lead, fee: c.fee, info: c.info, word: wordOf_(c),
        disc: discNow_(c) ? { name: c.disc.name, fee: c.disc.fee, until: c.disc.until, cond: discCond_(c), lineOnly: c.disc.lineOnly } : null,
        sessions: sessions.filter(function (s) { return s.courseId === c.id && s.open && s.date && now < deadline_(s); })
          .sort(bySession_)
          .map(function (s) {
            var left = s.capacity ? Math.max(0, s.capacity - (counts[s.id] || 0)) : null;
            return {
              id: s.id, date: s.date, time: s.time, format: s.format, place: s.place, note: s.note,
              state: left === 0 ? 'full' : (left !== null && left <= 3 ? 'few' : 'open')
            };
          })
      };
    })
  };
  var json = JSON.stringify(data);
  if (json.length < 90000) cache.put('public', json, 600);
  return data;
}

function apply_(req) {
  var cache = CacheService.getScriptCache();
  // 迷惑な自動送信よけ：人には見えない欄に入力があれば、記録せずに終える
  if (req.website) return { ok: true, receipt: '-', course: '', session: '' };

  var rid = String(req.requestId || '');
  if (!/^[A-Za-z0-9-]{8,64}$/.test(rid)) throw userError_('画面を開き直して、もう一度お試しください。');

  var person = cleanPerson_(req.person || {});
  var answers = readAnswers_(readQuestions_(), req.answers, req.more);
  var route = routeLabel_(req.from, req.ref);

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw userError_('ただいま混み合っています。少し待って、もう一度お試しください。');
  var result, row, stamp;
  try {
    // 同じ申込みが2回届いても、記録は1回だけ
    var done = cache.get('req_' + rid);
    if (done) return JSON.parse(done);

    var c = find_(readCourses_(), req.courseId);
    if (!c || !c.open) { clearCache_(); throw userError_('この講座の受付は終了しました。はじめの画面から選び直してください。', 'COURSE'); }
    var label, sid;
    if (req.sessionId === NEXT) {
      label = NEXT_LABEL; sid = NEXT;
    } else {
      var s = find_(readSessions_(), req.sessionId);
      if (!s || s.courseId !== c.id || !s.open || !s.date || nowKey_() >= deadline_(s)) {
        clearCache_();
        throw userError_('選んだ日時は、受付が終わりました。別の日時を選んでください。', 'SESSION');
      }
      if (s.capacity && (countBySession_()[s.id] || 0) >= s.capacity) {
        clearCache_();
        throw userError_('選んだ日時は満席になりました。別の日時を選んでください。', 'SESSION');
      }
      label = sessionLabel_(s); sid = s.id;
    }

    var fee = feeFor_(c, person['LINEの登録']);
    var now = new Date();
    var receipt = nextReceipt_(now);
    stamp = Utilities.formatDate(now, TZ, 'yyyy/MM/dd HH:mm');
    row = {
      '受付番号': receipt, '受付日時': stamp, '状態': ACTIVE, '講座': c.name, '日時': label, '参加費': sid === NEXT ? '' : fee.label,
      '申込み経路': route, 'お知らせメール': '', '日時ID': sid
    };
    Object.keys(person).forEach(function (k) { row[k] = person[k]; });
    Object.keys(answers).forEach(function (k) { if (!(k in row)) row[k] = answers[k]; });
    appendRows_(SHEET.entry, [row]);
    SpreadsheetApp.flush();
    result = {
      ok: true, receipt: receipt, course: c.name, session: label, fee: sid === NEXT ? '' : fee.label, payUrl: sid === NEXT ? '' : fee.url, next: sid === NEXT,
      bank: sid !== NEXT && (fee.url || (fee.label && !/無料/.test(fee.label))) ? setting_(SETTING_KEYS.bank) : '',
      word: person['LINEの登録'] === NO_LINE ? '' : wordOf_(c) + (sid === NEXT ? NEXT_WORD : '')
    };
    cache.put('req_' + rid, JSON.stringify(result), 21600);
    cache.remove('public');
  } finally {
    lock.releaseLock();
  }

  // 記録が終わってからメールを送る（メールで問題が起きても、申込みは残ります）
  var mailState;
  try {
    notify_(row, readQuestions_(), result.word);
    mailState = '送信済み';
  } catch (err) {
    console.error(err && err.stack || err);
    mailState = '送れませんでした';
  }
  try { markMail_(result.receipt, mailState); } catch (err2) { console.error(err2); }

  // 「未登録」「LINEは使わない」の人には、受付メールを自動で送る（LINEに登録済みの人には送らない）
  var reg = row['LINEの登録'];
  if ((reg === NOT_YET || reg === NO_LINE) && row['メールアドレス']) {
    var sent = sendApplicantMail_(row, { next: result.next, fee: result.fee, payUrl: result.payUrl, bank: result.bank, word: result.word, lineReg: reg }, 'auto');
    result.mailed = /^送信済み/.test(sent);
  }
  return result;
}

/**
 * 申込んだ人が、受付番号とふりがなで自分の申込みを見る（お申込み内容の確認）
 * 返すのは講座・日時・参加費・LINEで送る言葉・支払いの案内だけ。お名前・メール・LINEのお名前は返さない
 */
function check_(req) {
  var receipt = z2h_(req.receipt).normalize('NFKC').replace(/[‐‑‒–—―ー−]/g, '-').replace(/\s/g, '');
  if (/^\d{9,10}$/.test(receipt)) receipt = receipt.slice(0, 6) + '-' + receipt.slice(6);
  var kana = kanaKey_(req.kana);
  if (!/^\d{6}-\d{3,4}$/.test(receipt) || !kana) throw userError_('受付番号とふりがなを入れてください。', 'CHECK');

  // 当てずっぽうで何度も試されないように、合わなかった回数を数える
  var cache = CacheService.getScriptCache();
  var miss = Number(cache.get('chk_' + receipt) || 0), all = Number(cache.get('chk_all') || 0);
  if (miss >= 5 || all >= 40) throw userError_('何度か見つからなかったため、しばらく探せません。30分ほどたってから、もう一度お試しください。', 'CHECK');

  var row = table_(SHEET.entry).rows.filter(function (r) { return r['受付番号'] === receipt; })[0];
  if (!row || kanaKey_(row['ふりがな']) !== kana) {
    cache.put('chk_' + receipt, String(miss + 1), 1800);
    cache.put('chk_all', String(all + 1), 600);
    throw userError_('お申込みが見つかりませんでした。受付番号とふりがなをご確認ください。', 'CHECK');
  }

  var info = infoFor_(row);
  return {
    ok: true, receipt: receipt, course: row['講座'], session: row['日時'], fee: info.fee, payUrl: info.payUrl, next: info.next,
    bank: info.bank, word: info.word, lineReg: info.lineReg, canceled: row['状態'] === CANCEL
  };
}

/** 申込みシートの1行から、参加費・支払いリンク・振込先・LINEで送る言葉を出す（完了画面と同じ内容） */
function infoFor_(row) {
  var next = row['日時ID'] === NEXT, courses = readCourses_();
  var s = next ? null : find_(readSessions_(), row['日時ID']);
  var c = (s && find_(courses, s.courseId)) || courses.filter(function (x) { return x.name === row['講座']; })[0] || null;
  var label = next ? '' : (row['参加費'] || '');
  var pay = '';
  if (c && !next) pay = (c.disc.name && label.indexOf(c.disc.name) === 0 && c.disc.payUrl) ? c.disc.payUrl : c.payUrl;
  var reg = row['LINEの登録'] || '';
  return {
    next: next, fee: label, payUrl: pay,
    bank: !next && (pay || (label && !/無料/.test(label))) ? setting_(SETTING_KEYS.bank) : '',
    word: reg === NO_LINE ? '' : wordOf_(c || {}) + (next ? NEXT_WORD : ''),
    lineReg: reg
  };
}

function kanaKey_(s) {
  return String(s || '').normalize('NFKC').replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }).replace(/[\s・]/g, '');
}

/** メールアドレスの形（@のあとは半角の英数字とハイフン、最後は2文字以上の英字） */
var EMAIL_RE_ = /^[^@,;<>()\[\]\\"]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

function cleanPerson_(p) {
  var o = {
    'お名前': clip_(p.name, 80), 'ふりがな': clip_(p.kana, 80), 'LINEのお名前': clip_(p.lineName, 80),
    'LINEの登録': clip_(p.lineReg, 80), 'メールアドレス': clip_(String(p.email || '').normalize('NFKC').replace(/\s/g, ''), 200)
  };
  ['お名前', 'ふりがな'].forEach(function (k) {
    if (!o[k]) throw userError_('「' + k + '」を入力してください。', 'PERSON');
  });
  if (lineOptions_().indexOf(o['LINEの登録']) < 0) throw userError_('LINEの登録について、どれか1つを選んでください。', 'PERSON');
  if (o['LINEの登録'] === NO_LINE) o['LINEのお名前'] = '';
  else if (!o['LINEのお名前']) throw userError_('「LINEのお名前」を入力してください。', 'PERSON');
  if (!o['メールアドレス']) throw userError_('「メールアドレス」を入力してください。', 'PERSON');
  var em = o['メールアドレス'];
  if (/[^\x21-\x7e]/.test(em) || /(^|[.@])xn--/i.test(em)) throw userError_('メールアドレスに日本語などの文字が入っています。半角の英数字と記号だけで入力してください。', 'PERSON');
  if (!EMAIL_RE_.test(em)) throw userError_('メールアドレスをご確認ください。', 'PERSON');
  return o;
}

/** 質問の答えを確かめて、{ 列名: 答え } にする */
function readAnswers_(questions, given, more) {
  var answers = {};
  questions.forEach(function (q) {
    var v = (given || {})[q.column];
    var list = (Array.isArray(v) ? v : [v]).map(function (x) { return clip_(x, 1000); }).filter(String);
    if (q.type !== '文章') list = list.filter(function (x, i, a) { return q.options.indexOf(x) >= 0 && a.indexOf(x) === i; });
    if (q.type !== 'いくつでも') list = list.slice(0, 1);
    if (q.required && !list.length) throw userError_('「' + q.column + '」を' + (q.type === '文章' ? '入力' : '選ん') + 'でください。', 'PERSON');
    answers[q.column] = list.join('\n');
    if (!Object.keys(q.follow).length) return;
    var extra = [], m = ((more || {})[q.column]) || {};
    list.forEach(function (o) {
      if (!q.follow[o]) return;
      var t = clip_(m[o], 300);
      // 「その他」を選んだときの「くわしく」は必須
      if (!t && o === 'その他') throw userError_('「' + q.column + '」で「その他」を選んだときは、くわしく入力してください。', 'PERSON');
      if (t) extra.push(q.type === 'いくつでも' ? o + '：' + t : t);
    });
    answers[q.column + '（くわしく）'] = extra.join('\n');
  });
  return answers;
}

function routeLabel_(from, ref) {
  var f = String(from || '').toLowerCase().trim().slice(0, 30);
  if (f) return ROUTES[f] || (/^[a-z0-9_\-]+$/.test(f) ? f : 'そのほかのリンク');
  var host = String(ref || '').toLowerCase().trim().slice(0, 100);
  if (host && /^[a-z0-9.\-]+$/.test(host)) {
    for (var i = 0; i < REFERRERS.length; i++) if (REFERRERS[i][0].test(host)) return REFERRERS[i][1];
    return host + '（リンク元）';
  }
  return '（リンクの指定なし）';
}

/* ================= お知らせメール ================= */

function notify_(row, questions, word) {
  var b = ['講座の申込みが入りました。', '', '受付番号：' + row['受付番号'], '受付日時：' + row['受付日時'], '',
    '■ 講座：' + row['講座'], '■ 日時：' + row['日時']];
  if (row['参加費']) b.push('■ 参加費：' + row['参加費']);
  b.push('',
    '■ お申込みの方',
    '　お名前：' + row['お名前'] + '（' + row['ふりがな'] + '）',
    '　LINEのお名前：' + (row['LINEのお名前'] || '（LINEは使わない）'),
    '　LINEの登録：' + row['LINEの登録'],
    '　メール：' + (row['メールアドレス'] || '（入力なし）'), '', '■ ご回答');
  questions.forEach(function (q) {
    answerColumns_(q).forEach(function (k) { if (row[k]) b.push('　' + k + '：' + String(row[k]).replace(/\n/g, '／')); });
  });
  var waiting = 0; try { waiting = lineWaiting_().length; } catch (e) { }
  b.push('', '■ 申込み経路（どのリンクから来たか）：' + row['申込み経路'], '',
    word ? 'LINEで「' + word + '」が届いたら、スプレッドシートの「LINE確認」にチェックを入れてください。' : 'LINEを使わない方です。ご連絡はメール（' + row['メールアドレス'] + '）でお願いします。このメールに返信すると届きます。',
    (row['LINEの登録'] === NOT_YET || row['LINEの登録'] === NO_LINE) ? 'この方には、受付メール（LINEの送り方・お支払い）を自動でお送りしています。' : '',
    waiting ? '\nいま、LINE確認がまだの方：' + waiting + '人（管理者ページ ' + SITE + 'kanri/ の「申込み」で見られます）' : '',
    SpreadsheetApp.getActiveSpreadsheet().getUrl());
  var head = row['日時ID'] === NEXT ? '【次回の日程希望】' : '【講座申込み】';
  var mail = {
    to: mailTo_(),
    name: '講座申込み',
    subject: oneLine_(head + row['お名前'] + ' 様（' + (row['LINEのお名前'] ? 'LINE：' + row['LINEのお名前'] : 'メールで連絡') + '）／' + row['講座'] + (row['日時ID'] === NEXT ? '' : ' ' + shortDate_(row['日時']))),
    body: b.join('\n')
  };
  if (row['メールアドレス']) mail.replyTo = row['メールアドレス'];
  MailApp.sendEmail(mail);
}

function sendTestMail_() {
  var to = mailTo_();
  MailApp.sendEmail({
    to: to, name: '講座申込み', subject: '【テスト】講座申込みのお知らせメール',
    body: 'お知らせメールのテストです。講座の申込みが入ると、このアドレスに届きます。'
  });
  return to;
}

function mailTo_() {
  var to = setting_('お知らせメールの宛先').replace(/[、，,\s]+/g, ',').replace(/^,|,$/g, '');
  return to || Session.getEffectiveUser().getEmail();
}

function markMail_(receipt, state) {
  var t = table_(SHEET.entry), col = t.head.indexOf('お知らせメール');
  if (col < 0) return;
  t.rows.forEach(function (r) { if (r['受付番号'] === receipt) t.sheet.getRange(r._row, col + 1).setValue(state); });
}

/* ================= 申込んだ人への受付メール ================= */

var SITE = 'https://hohoemi2018.github.io/kouza/';

/** 受付メールの件名と本文。kind：auto＝申込みのすぐあと（未登録・LINEは使わない）／manual＝管理者ページから */
function applicantMail_(row, info, kind) {
  var reg = info.lineReg || row['LINEの登録'], noLine = reg === NO_LINE, yet = reg === NOT_YET, L = lineInfo_();
  var other = L.other && reg === L.other.name, acct = other ? L.other : { name: L.name, id: L.id };
  var no = row['受付番号'], w = info.word;
  var subject = '【発達支援ほほえみ】' + (kind === 'manual' && !noLine ? 'LINEでのご連絡のお願い' : info.next ? '次の日程のご希望を受け付けました' : 'お申込みを受け付けました') + '（受付番号 ' + no + '）';
  var b = [row['お名前'] + ' 様', ''];
  if (kind === 'manual' && !noLine) {
    b.push('講座にお申込みいただき、ありがとうございます。', 'LINEで「' + w + '」のメッセージが、まだこちらで確認できていないため、メールでご案内いたします。');
  } else {
    b.push('講座にお申込みいただき、ありがとうございます。', '下記の内容で受け付けました。');
  }
  b.push('', '■ 受付番号：' + no, '■ 講座：' + row['講座'], '■ 日時：' + row['日時']);
  if (info.fee) b.push('■ 参加費：' + info.fee);
  b.push('');
  var zoomPay = zoomAfterPay_(row, info);
  if (noLine) {
    b.push('【ご連絡について】', (info.next ? '次の日程が決まりましたら' : zoomPay ? 'ご連絡は' : 'Zoomのご案内などは') + '、このメールアドレスにお送りします。');
    if (zoomPay) b.push(ZOOM_AFTER_PAY);
  } else {
    var send = 'https://line.me/R/oaMessage/' + acct.id + '/?' + encodeURIComponent(w);
    b.push('【LINEで「' + w + '」と送ってください】', (info.next ? '次の日程のお知らせ' : zoomPay ? 'ご連絡' : 'Zoomのご案内など') + 'は、' + acct.name + 'のLINEでお送りします。');
    if (zoomPay) b.push(ZOOM_AFTER_PAY);
    if (yet && L.url) b.push('① 友だち追加：' + L.url, '② 「' + w + '」と送る：' + send);
    else b.push('「' + w + '」と送る：' + send);
    b.push('（スマホで押すとLINEが開き、「' + w + '」の文字が入った画面になります。右の送信ボタン（➤）を押してください。押すまで送られません）',
      'うまく開かないときは、LINEで「' + acct.id + '」を検索して' + (yet ? '友だち追加し、' : '') + '「' + w + '」と送ってください。');
    if (kind === 'manual') b.push('', 'すでに送ってくださった方は、お申込みのときのLINEのお名前と、いまのLINEのお名前がちがうことがあります。お手数ですが、このメールにご返信で、いまのLINEのお名前をお知らせください。');
  }
  if (info.payUrl || info.bank) {
    b.push('', '【参加費のお支払い】');
    if (info.fee) b.push(info.fee);
    if (info.payUrl) b.push('PayPalでのお支払い：' + info.payUrl, '（PayPalのアカウントでお支払いいただけます）');
    if (info.bank) b.push('お振込みの場合：', info.bank);
  }
  b.push('', '【お申込み内容の確認】', SITE + 'kakunin/', '（受付番号と、ふりがなで探せます）',
    '使い方ガイド：' + SITE + 'tsukaikata/',
    '', 'ご不明な点は、このメールにご返信ください。', '', '発達支援ほほえみ　安部知世');
  return { subject: subject, body: b.join('\n') };
}

/** 参加費のある Zoom の講座か（Zoomのご案内は、お支払いを確認したあとにメールで送る） */
var ZOOM_AFTER_PAY = 'Zoomのご案内は、参加費のお支払いを確認したあと、開始の24時間前ごろに、このメールアドレスにお送りします。';
function zoomAfterPay_(row, info) { return !info.next && !!(info.payUrl || info.bank) && /【Zoom/.test(row['日時'] || ''); }

/** 受付メールを送って、申込みシートの「受付メール」に記録する */
function sendApplicantMail_(row, info, kind) {
  var state;
  try {
    var m = applicantMail_(row, info, kind);
    MailApp.sendEmail({ to: row['メールアドレス'], name: '発達支援ほほえみ', replyTo: mailTo_().split(',')[0], subject: m.subject, body: m.body });
    state = '送信済み ' + Utilities.formatDate(new Date(), TZ, 'M/d HH:mm') + (kind === 'manual' ? '（手動）' : '（自動）');
  } catch (err) {
    console.error(err && err.stack || err);
    state = '送れませんでした ' + Utilities.formatDate(new Date(), TZ, 'M/d HH:mm');
  }
  try { markApplicantMail_(row['受付番号'], state); } catch (err2) { console.error(err2); }
  return state;
}

function markApplicantMail_(receipt, state) { markEntry_(receipt, '受付メール', ['お知らせメール'], state); }

/** 申込みシートの、ある列に記録する（列がなければ after の列のうしろに足す） */
function markEntry_(receipt, name, after, state) {
  var col = ensureEntryCol_(name, after), t = table_(SHEET.entry);
  t.rows.forEach(function (r) { if (r['受付番号'] === receipt) t.sheet.getRange(r._row, col).setNumberFormat('@').setValue(state); });
}

/** 申込みシートに列がなければ、after の列（いくつか書いたら、はじめに見つかった列）のうしろに足す。列の番号（1から）を返す */
function ensureEntryCol_(name, after) {
  var sh = sheet_(SHEET.entry), head = sheetHead_(SHEET.entry), i = head.indexOf(name);
  if (i >= 0) return i + 1;
  var a = [].concat(after).map(function (x) { return head.indexOf(x); }).filter(function (x) { return x >= 0; })[0];
  if (a === undefined) a = -1;
  if (a < 0) { sh.getRange(1, head.length + 1).setValue(name).setFontWeight('bold').setBackground('#F2E8D8'); return head.length + 1; }
  sh.insertColumnAfter(a + 1);
  sh.getRange(1, a + 2).setValue(name).setFontWeight('bold').setBackground('#F2E8D8');
  return a + 2;
}

/** 管理者ページの「メールを送る」 */
function sendMailByAdmin_(receipt) {
  var row = table_(SHEET.entry).rows.filter(function (r) { return receipt && r['受付番号'] === receipt; })[0];
  if (!row) throw userError_('この申込みが見つかりません。画面を開き直してください。');
  if (row['状態'] === CANCEL) throw userError_('キャンセルした申込みには送れません。');
  if (!row['メールアドレス']) throw userError_('この方はメールアドレスが入っていません。');
  var state = sendApplicantMail_(row, infoFor_(row), 'manual');
  if (state.indexOf('送信済み') !== 0) throw userError_('メールを送れませんでした。1日に送れる数をこえた可能性があります。明日もう一度お試しください。');
  return { ok: true, state: state, data: adminData_() };
}

/* ================= Zoomのご案内（お支払いを確認した方へ） ================= */

var ZOOM_KIND = { pay: '入金チェック', manual: '手動', time: '24時間前' };

/** この申込みに、いまZoomのご案内を送れるか。送れないときは理由（canceled / noemail / next / nosession / nozoom） */
function zoomReady_(row, sessions) {
  if (row['状態'] === CANCEL) return { reason: 'canceled' };
  if (row['日時ID'] === NEXT) return { reason: 'next' };
  var s = find_(sessions || readSessions_(), row['日時ID']);
  if (!s) return { reason: 'nosession' };
  if (!String(s.zoom || '').trim()) return { reason: 'nozoom', session: s };
  if (!row['メールアドレス']) return { reason: 'noemail', session: s };
  return { reason: '', session: s };
}

function zoomMail_(row, s) {
  var paid = String(row['入金']) === 'true';
  var subject = '【発達支援ほほえみ】Zoomのご案内（' + (shortDate_(row['日時']) || row['日時']) + (s.time ? ' ' + s.time : '') + '）';
  var b = [row['お名前'] + ' 様', ''];
  if (paid) b.push('参加費のお支払いを確認いたしました。ありがとうございます。');
  b.push('講座のZoomのご案内をお送りします。', '', '■ 講座：' + row['講座'], '■ 日時：' + row['日時'], '■ 受付番号：' + row['受付番号'], '',
    '【Zoomのご案内】', String(s.zoom).replace(/\r\n?/g, '\n').trim(), '',
    '当日は、上のリンクからご参加ください。', '',
    '【お申込み内容の確認】', SITE + 'kakunin/', '', 'ご不明な点は、このメールにご返信ください。',
    '当日お会いできるのを楽しみにしています。', '', '発達支援ほほえみ　安部知世');
  return { subject: subject, body: b.join('\n') };
}

/** Zoomのご案内を送って、申込みシートの「Zoomメール」に記録する。'sent' / 'failed' */
function sendZoomMail_(row, s, kind) {
  var state, ok = false;
  try {
    var m = zoomMail_(row, s);
    MailApp.sendEmail({ to: row['メールアドレス'], name: '発達支援ほほえみ', replyTo: mailTo_().split(',')[0], subject: m.subject, body: m.body });
    state = '送信済み ' + Utilities.formatDate(new Date(), TZ, 'M/d HH:mm') + '（' + (ZOOM_KIND[kind] || kind) + '）'; ok = true;
  } catch (err) {
    console.error(err && err.stack || err);
    state = '送れませんでした ' + Utilities.formatDate(new Date(), TZ, 'M/d HH:mm');
  }
  try { markEntry_(row['受付番号'], 'Zoomメール', ['受付メール', 'お知らせメール'], state); } catch (err2) { console.error(err2); }
  row['Zoomメール'] = state;
  return ok ? 'sent' : 'failed';
}

/** 講座の開始と、Zoomのご案内を送りはじめる時（開始の24時間前）。'yyyy-MM-dd HH:mm'。時間が読めないときは前日の9時から */
function zoomTimes_(s) {
  var m = z2h_(s.time).match(/(\d{1,2})\s*[:時]\s*(\d{2})?/), hhmm = '';
  if (m && Number(m[1]) < 24) hhmm = ('0' + m[1]).slice(-2) + ':' + (m[2] || '00');
  return { start: s.date + ' ' + (hhmm || '23:59'), from: addDays_(s.date, -1) + ' ' + (hhmm || '09:00') };
}

/** 「入金」にチェックがある方に、まだ送っていなければ送る（開始の24時間前から開始まで）。'sent' / 'later' / 'already' / 'failed' / 理由 */
function autoZoom_(row, kind, sessions) {
  if (String(row['入金']) !== 'true') return 'unpaid';
  if (/^送信済み/.test(String(row['Zoomメール'] || ''))) return 'already';
  var z = zoomReady_(row, sessions);
  if (z.reason) return z.reason;
  var t = zoomTimes_(z.session), now = nowKey_();
  if (now >= t.start) return 'past';
  if (now < t.from) return 'later';
  return sendZoomMail_(row, z.session, kind);
}

/** 送る時が来た分を、まとめて送る（1時間ごとのトリガーと、毎朝のお知らせから） */
function sendDueZoom_() {
  var sessions = readSessions_(), sent = [];
  table_(SHEET.entry).rows.forEach(function (r) {
    if (r['受付番号'] && autoZoom_(r, 'time', sessions) === 'sent') sent.push(r);
  });
  return sent;
}

/**
 * 5分ごと（時間で動くトリガー）
 * ① 受講生の画面に出す講座と日時を作り直しておく（申込みの画面が早く開くように。アプリも起きた状態になる）
 * ② 開始の24時間前になった講座の、入金ずみの方にZoomのご案内を送る
 */
function tick() {
  try { buildPublic_(); } catch (err) { console.error(err && err.stack || err); }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return;
  try { sendDueZoom_(); } finally { lock.releaseLock(); }
}
function hourlyZoom() { tick(); }

/** 管理者ページの「Zoomのご案内を送る」（もう一度送るときも） */
function sendZoomByAdmin_(receipt) {
  var row = table_(SHEET.entry).rows.filter(function (r) { return receipt && r['受付番号'] === receipt; })[0];
  if (!row) throw userError_('この申込みが見つかりません。画面を開き直してください。');
  if (String(row['入金']) !== 'true') throw userError_('「入金」にチェックがない方には送れません。入金を確認したら、先に「入金」にチェックを入れてください。');
  var z = zoomReady_(row);
  if (z.reason === 'canceled') throw userError_('キャンセルした申込みには送れません。');
  if (z.reason === 'next' || z.reason === 'nosession') throw userError_('この申込みには日時がないため、Zoomのご案内は送れません。');
  if (z.reason === 'nozoom') throw userError_('この日時にZoomのご案内が入っていません。「講座と日時」の日時の「なおす」で入れてください。');
  if (z.reason === 'noemail') throw userError_('この方はメールアドレスが入っていません。');
  if (sendZoomMail_(row, z.session, 'manual') !== 'sent') throw userError_('メールを送れませんでした。1日に送れる数をこえた可能性があります。明日もう一度お試しください。');
  return { ok: true, state: row['Zoomメール'], data: adminData_() };
}

function addDays_(ymd, n) { var t = new Date(ymd + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

/* ================= LINE確認がまだの人 ================= */

/** LINEで連絡を受け取る人のうち、「LINE確認」にチェックがない人（キャンセルはのぞく） */
function lineWaiting_() {
  return table_(SHEET.entry).rows.filter(function (r) {
    return r['受付番号'] && r['状態'] !== CANCEL && r['LINEの登録'] && r['LINEの登録'] !== NO_LINE && String(r['LINE確認']) !== 'true';
  });
}

/**
 * 毎日1回（時間で動くトリガー・朝8〜9時）
 * 安部さんに「1週間以内の講座で入金の確認がまだの方」「Zoomのご案内が入っていない日時」「LINE確認がまだの方」をメールでお知らせ。何もなければ送らない
 */
function dailyLineCheck() {
  var rows = table_(SHEET.entry).rows, sessions = readSessions_(), today = today_(), week = addDays_(today, 7);
  var sessionOf = function (r) { return r['日時ID'] === NEXT ? null : find_(sessions, r['日時ID']); };
  var active = rows.filter(function (r) { return r['受付番号'] && r['状態'] !== CANCEL; });

  sendDueZoom_();   // 1時間ごとのトリガーが止まっていても送れるように
  var zoomMissing = {};
  active.forEach(function (r) {
    var s = sessionOf(r);
    if (String(r['入金']) === 'true' && s && s.date >= today && !String(s.zoom || '').trim()) zoomMissing[s.id] = r['日時'];
  });
  var unpaid = active.filter(function (r) {
    var s = sessionOf(r), fee = String(r['参加費'] || '');
    return s && s.date >= today && s.date <= week && fee && !/無料/.test(fee) && String(r['入金']) !== 'true';
  });
  var waiting = lineWaiting_();
  var missing = Object.keys(zoomMissing);
  if (!waiting.length && !unpaid.length && !missing.length) return;

  var b = [], parts = [];
  var line = function (r, i, extra) {
    b.push((i + 1) + '. ' + r['お名前'] + ' 様' + (extra || ''), '　' + r['講座'] + '　' + r['日時'], '　受付 ' + r['受付日時'] + '　受付番号 ' + r['受付番号']);
  };
  if (unpaid.length) {
    parts.push('入金がまだ ' + unpaid.length + '人');
    b.push('■ 1週間以内の講座で、入金の確認がまだの方：' + unpaid.length + '人',
      '入金を確認したら、管理者ページかスプレッドシートで「入金」にチェックを入れてください。開始の24時間前ごろ（それより後にチェックしたときは、すぐ〜1時間以内）に、その方にZoomのご案内がメールで届きます。', '');
    unpaid.forEach(function (r, i) { line(r, i, '（' + (r['参加費'] || '') + '）'); });
    b.push('');
  }
  if (missing.length) {
    parts.push('Zoomのご案内が未入力の日時 ' + missing.length + 'つ');
    b.push('■ 入金ずみの方がいるのに、Zoomのご案内（参加リンク）が入っていない日時', '管理者ページの「講座と日時」→ 日時の「なおす」で入れてください。入れると、開始の24時間前ごろにお送りします（もう過ぎていたら1時間以内）。');
    missing.forEach(function (id) { b.push('・' + zoomMissing[id]); });
    b.push('');
  }
  if (waiting.length) {
    parts.push('LINE確認がまだ ' + waiting.length + '人');
    b.push('■ LINE確認がまだの方：' + waiting.length + '人',
      'LINEで「言葉」が届いているか、LINEのお名前で探してください。',
      '・見つかったら → 管理者ページで「LINE確認」を押す',
      '・見つからないとき → 管理者ページの「メールを送る」で、LINEの送り方をメールでお送りできます', '');
    waiting.forEach(function (r, i) {
      b.push((i + 1) + '. ' + r['お名前'] + ' 様（LINE：' + (r['LINEのお名前'] || '—') + '／' + r['LINEの登録'] + '）',
        '　' + r['講座'] + '　' + r['日時'],
        '　受付 ' + r['受付日時'] + '　受付番号 ' + r['受付番号'] + (r['受付メール'] ? '　受付メール：' + r['受付メール'] : ''));
    });
    b.push('');
  }
  b.push('管理者ページ：' + SITE + 'kanri/');
  MailApp.sendEmail({ to: mailTo_(), name: '講座申込み', subject: '【講座申込み 朝のお知らせ】' + parts.join('・') + '（' + Utilities.formatDate(new Date(), TZ, 'M/d') + '）', body: b.join('\n') });
}

/* ================= 管理者のページ ================= */

function login_(req) {
  var cache = CacheService.getScriptCache();
  if (!PropertiesService.getScriptProperties().getProperty('pw')) {
    throw userError_('まだパスワードが決まっていません。スプレッドシートの「講座申込みアプリ」メニューから決めてください。', 'NOPW');
  }
  var miss = Number(cache.get('miss') || 0);
  if (miss >= 8) throw userError_('まちがいが続いたため、10分ほどお休みしています。少し待ってからお試しください。', 'WAIT');
  if (!checkPassword_(req.password)) {
    cache.put('miss', String(miss + 1), 600);
    throw userError_('パスワードが違います。', 'PW');
  }
  cache.remove('miss');
  var token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('tok_' + token, '1', 21600); // 6時間
  return { ok: true, token: token };
}

function requireAdmin_(token) {
  if (!token || !CacheService.getScriptCache().get('tok_' + String(token).slice(0, 100))) {
    throw userError_('もう一度ログインしてください。', 'LOGIN');
  }
}

function savePassword_(pw) {
  var salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('pw', salt + '$' + hash_(salt, pw));
}

function checkPassword_(pw) {
  var v = PropertiesService.getScriptProperties().getProperty('pw');
  if (!v) return false;
  var p = v.split('$');
  return hash_(p[0], String(pw || '').trim()) === p[1];
}

function hash_(salt, pw) {
  var s = salt + pw;
  for (var i = 0; i < 300; i++) {
    s = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + s, Utilities.Charset.UTF_8));
  }
  return s;
}

function adminData_() {
  var counts = countBySession_(), entries = table_(SHEET.entry);
  return {
    today: today_(),
    now: nowKey_(),
    sheetUrl: SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    courses: readCourses_(),
    sessions: readSessions_().sort(bySession_).map(function (s) {
      s.count = counts[s.id] || 0; s.deadline = deadline_(s); s.label = sessionLabel_(s); s.zoomFrom = s.date ? zoomTimes_(s).from : ''; return s;
    }),
    questions: readQuestions_(),
    lineOptions: lineOptions_(),
    settings: settingsFor_(),
    checks: CHECKS.filter(function (k) { return entries.head.indexOf(k) >= 0; }),
    entryTotal: entries.rows.length,
    entries: entries.rows.slice(-300).reverse().map(function (r) {
      return entries.head.filter(function (h) { return h; }).map(function (h) { return [h, r[h]]; });
    })
  };
}

function saveCourse_(c) {
  var list = readCourses_(), name = clip_(c.name, 100);
  if (!name) throw userError_('講座名を入力してください。');
  var on = c.discOn === true, dName = clip_(c.discName, 40), dFee = clip_(c.discFee, 100), dText = String(c.discUntil || '').trim(), dKey = dText ? parseDeadline_(dText) : '';
  var word = clip_(c.word, 30).replace(/\s+/g, ''), pay = clip_(c.payUrl, 500), dPay = clip_(c.discPayUrl, 500);
  if (!word || word === '0') throw userError_('LINEのキーワードを入力してください（例：声かけ）。');
  if (dText && !dKey) throw userError_('割引の締切の日時をご確認ください。');
  if (on && !dName) throw userError_('割引の名前を入力してください（例：LINE登録者特典、早割）。');
  if (on && !dFee) throw userError_('割引後の参加費を入力してください。');
  [pay, dPay].forEach(function (u) { if (u && !/^https:\/\/[^\s<>"']+$/.test(u)) throw userError_('支払いリンクは「https://」ではじまるリンクを入れてください。'); });
  var miss = COL.course.filter(function (k) { return sheetHead_(SHEET.course).indexOf(k) < 0; });
  if (miss.length) addColumns_(SHEET.course, miss);
  var old = c.id ? find_(list, c.id) : null;
  if (c.id && !old) throw userError_('この講座が見つかりません。画面を開き直してください。');
  if (list.some(function (x) { return x.name === name && x.id !== c.id; })) throw userError_('同じ名前の講座があります。');
  var row = {
    '講座ID': old ? old.id : 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 8), '講座名': name, 'LINEのキーワード': word,
    'ひとこと': clip_(c.lead, 300), '参加費': clip_(c.fee, 100), '案内文': clip_(c.info, 5000),
    '支払いリンク': pay, '割引': on ? '有' : '無', '割引の名前': dName, '割引後の参加費': dFee, '割引の対象': c.discLineOnly === true ? LINE_ONLY : '全員',
    '割引の締切': dKey ? dKey.replace(/-/g, '/') : '', '割引の条件': clip_(c.discCond, 100), '割引の支払いリンク': dPay,
    '受付': c.open === false ? '停止' : '受付中', '表示順': old ? old.order : String(list.length + 1)
  };
  if (old) updateRow_(SHEET.course, function (r) { return r['講座ID'] === old.id; }, row);
  else appendRows_(SHEET.course, [row]);
  clearCache_();
  return { ok: true, id: row['講座ID'], data: adminData_() };
}

function deleteCourse_(id) {
  var c = find_(readCourses_(), id);
  if (!c) throw userError_('この講座が見つかりません。画面を開き直してください。');
  if (table_(SHEET.entry).rows.some(function (r) { return r['講座'] === c.name; })) {
    throw userError_('この講座には申込みがあるため、削除できません。「受付を止める」をお使いください。');
  }
  var ts = table_(SHEET.session);
  ts.rows.filter(function (r) { return r['講座ID'] === id; }).reverse().forEach(function (r) { ts.sheet.deleteRow(r._row); });
  var tc = table_(SHEET.course);
  tc.rows.filter(function (r) { return r['講座ID'] === id; }).reverse().forEach(function (r) { tc.sheet.deleteRow(r._row); });
  clearCache_();
  return { ok: true, data: adminData_() };
}

/** 新しく追加するときは、選んだ日ごとに1行ずつ入れる。なおすときは1日だけ */
function saveSession_(s) {
  var c = find_(readCourses_(), s.courseId);
  if (!c) throw userError_('講座を選んでください。');
  var dates = (s.dates || []).map(function (d) { return parseDate_(d); }).filter(String)
    .filter(function (d, i, a) { return a.indexOf(d) === i; }).sort();
  if (!dates.length) throw userError_('カレンダーで日にちを選んでください。');
  if (s.id && dates.length !== 1) throw userError_('なおすときは、日にちを1つだけ選んでください。');
  if (dates.length > 31) throw userError_('一度に追加できるのは31日分までです。');
  var cap = String(s.capacity || '').trim();
  if (cap && !/^\d{1,4}$/.test(cap)) throw userError_('定員は数字で入力してください。');
  var dl = String(s.deadline || '').trim(), dlKey = dl ? parseDeadline_(dl) : '';
  if (dl && !dlKey) throw userError_('締切の日時をご確認ください。');
  if (dlKey && dates.length > 1) throw userError_('締切を決めるときは、日にちを1つずつ追加してください。');
  var base = {
    '講座ID': c.id, '時間': clip_(s.time, 60), '開催形式': FORMATS.indexOf(s.format) >= 0 ? s.format : 'Zoom',
    '会場': clip_(s.place, 100), '定員': cap && Number(cap) ? String(Number(cap)) : '',
    '締切': dlKey ? dlKey.replace(/-/g, '/') : '', '補足': clip_(s.note, 500), 'Zoomのご案内': clip_(s.zoom, 1000), '受付': s.open === false ? '停止' : '受付中'
  };
  if (sheetHead_(SHEET.session).indexOf('Zoomのご案内') < 0) addColumns_(SHEET.session, ['Zoomのご案内']);
  if (!base['時間']) throw userError_('時間を入力してください。');
  var rows = dates.map(function (d) {
    var r = {}; Object.keys(base).forEach(function (k) { r[k] = base[k]; });
    r['日時ID'] = s.id ? String(s.id) : 'S' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    r['日にち'] = d.replace(/-0?/g, '/');
    return r;
  });
  if (s.id) {
    if (!updateRow_(SHEET.session, function (r) { return r['日時ID'] === String(s.id); }, rows[0])) throw userError_('この日時が見つかりません。画面を開き直してください。');
  } else {
    appendRows_(SHEET.session, rows);
  }
  clearCache_();
  return { ok: true, data: adminData_() };
}

function deleteSession_(id) {
  if (table_(SHEET.entry).rows.some(function (r) { return r['日時ID'] === id; })) {
    throw userError_('この日時には申込みがあるため、削除できません。「受付を止める」をお使いください。');
  }
  var t = table_(SHEET.session);
  t.rows.filter(function (r) { return r['日時ID'] === id; }).reverse().forEach(function (r) { t.sheet.deleteRow(r._row); });
  clearCache_();
  return { ok: true, data: adminData_() };
}

function saveQuestions_(questions) {
  if (!Array.isArray(questions) || questions.length > 20) throw userError_('質問は20こまでにしてください。');
  var seen = {}, reserved = COL.entryHead.concat(COL.entryTail);
  var rows = questions.map(function (q, i) {
    var col = clip_(q.column, 40), type = ['1つ', 'いくつでも', '文章'].indexOf(q.type) >= 0 ? q.type : '1つ';
    var opts = (Array.isArray(q.options) ? q.options : String(q.options || '').split('\n')).map(function (o) { return clip_(o, 200); }).filter(String);
    if (!col || !clip_(q.text, 600)) throw userError_('質問の「短い名前」と「質問文」を入力してください。');
    if (reserved.indexOf(col) >= 0 || /（くわしく）$/.test(col)) throw userError_('質問の短い名前「' + col + '」は使えません。別の名前にしてください。');
    if (seen[col]) throw userError_('質問の短い名前「' + col + '」が2つあります。');
    if (type !== '文章' && !opts.length) throw userError_('「' + col + '」の選択肢を入力してください。');
    seen[col] = true;
    var follow = type === '文章' ? [] : String(q.follow || '').split('\n').map(function (x) { return x.trim(); }).filter(String).map(function (line) {
      var p = line.split(/[=＝]/), o = clip_(p[0], 200), t = clip_(p.slice(1).join('＝'), 200);
      if (opts.indexOf(o) < 0 || !t) throw userError_('「' + col + '」の「くわしく聞く」は、「選択肢＝聞くこと」の形で、選択肢と同じ言葉を使ってください。（' + line + '）');
      return o + '＝' + t;
    });
    return {
      '列名': col, '質問文': clip_(q.text, 600), '選び方': type, '必須': q.required ? 'はい' : 'いいえ',
      '選択肢': type === '文章' ? '' : opts.join('\n'), 'くわしく聞く': follow.join('\n'), '表示順': String(i + 1)
    };
  });
  var t = table_(SHEET.question);
  t.rows.reverse().forEach(function (r) { t.sheet.deleteRow(r._row); });
  if (rows.length) appendRows_(SHEET.question, rows);
  // 新しい質問の列を、申込みシートに先に作っておく（テストの申込みがなくても見出しが並ぶように）
  var head = sheetHead_(SHEET.entry), add = {};
  readQuestions_().forEach(function (q) { answerColumns_(q).forEach(function (k) { if (head.indexOf(k) < 0) add[k] = ''; }); });
  if (Object.keys(add).length) addColumns_(SHEET.entry, Object.keys(add));
  clearCache_();
  return { ok: true, data: adminData_() };
}

function setStatus_(receipt, status) {
  if ([ACTIVE, CANCEL].indexOf(status) < 0) throw userError_('この状態にはできません。');
  var t = table_(SHEET.entry), col = t.head.indexOf('状態') + 1;
  var hit = t.rows.filter(function (r) { return receipt && r['受付番号'] === receipt; });
  if (!hit.length || !col) throw userError_('この申込みが見つかりません。画面を開き直してください。');
  hit.forEach(function (r) { t.sheet.getRange(r._row, col).setValue(status); });
  clearCache_();
  return { ok: true, data: adminData_() };
}

/** チェック欄（LINE確認・出席・個別相談）を入れたり外したりする */
function setCheck_(receipt, column, value) {
  if (CHECKS.indexOf(column) < 0) throw userError_('この欄は変えられません。');
  var t = table_(SHEET.entry), col = t.head.indexOf(column) + 1;
  if (!col) throw userError_('スプレッドシートに「' + column + '」の列がありません。');
  var hit = t.rows.filter(function (r) { return receipt && r['受付番号'] === receipt; });
  if (!hit.length) throw userError_('この申込みが見つかりません。画面を開き直してください。');
  hit.forEach(function (r) { t.sheet.getRange(r._row, col).setValue(value === true); r[column] = value === true; });
  var zoom = '', zoomAt = '';
  if (column === '入金' && value === true) {
    zoom = autoZoom_(hit[0], 'pay');
    var z = zoomReady_(hit[0]);
    if (zoom === 'later' && z.session) zoomAt = zoomTimes_(z.session).from;
  }
  return { ok: true, zoom: zoom, zoomAt: zoomAt, data: adminData_() };
}

var SETTING_KEYS = {
  mailTo: 'お知らせメールの宛先', doneMessage: '完了画面のメッセージ', lineName: 'LINEの名前', lineUrl: 'LINEの登録リンク',
  lineId: 'LINEのID', otherName: 'ほかのLINEの名前', otherId: 'ほかのLINEのID', bank: '振込先'
};

function settingsFor_() {
  var o = {};
  Object.keys(SETTING_KEYS).forEach(function (k) { o[k] = setting_(SETTING_KEYS[k]); });
  return o;
}

function saveSettings_(s) {
  var to = String(s.mailTo || '').split(/[、，,\s]+/).filter(String);
  if (!to.length) throw userError_('お知らせメールの宛先を入力してください。');
  to.forEach(function (m) { if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(m)) throw userError_('メールアドレス「' + m + '」をご確認ください。'); });
  var lineId = cleanLineId_(s.lineId), otherId = cleanLineId_(s.otherId), url = clip_(s.lineUrl, 300);
  if (!clip_(s.lineName, 40)) throw userError_('LINEの名前を入力してください。');
  if (!lineId) throw userError_('LINEのID（@からはじまる）をご確認ください。');
  if (url && !/^https:\/\/(lin\.ee|line\.me|page\.line\.me)\//.test(url)) throw userError_('LINEの登録リンクは「https://lin.ee/」などではじまるものを入れてください。');
  if ([NOT_YET, NO_LINE].indexOf(clip_(s.otherName, 40)) >= 0 || [NOT_YET, NO_LINE].indexOf(clip_(s.lineName, 40)) >= 0) throw userError_('LINEの名前に「' + NOT_YET + '」は使えません。');
  if (clip_(s.otherName, 40) && !otherId) throw userError_('ほかのLINEのID（@からはじまる）をご確認ください。');
  putSetting_(SETTING_KEYS.mailTo, to.join(', '));
  putSetting_(SETTING_KEYS.doneMessage, clip_(s.doneMessage, 3000));
  putSetting_(SETTING_KEYS.lineName, clip_(s.lineName, 40));
  putSetting_(SETTING_KEYS.lineUrl, url);
  putSetting_(SETTING_KEYS.lineId, lineId);
  putSetting_(SETTING_KEYS.otherName, clip_(s.otherName, 40));
  putSetting_(SETTING_KEYS.otherId, clip_(s.otherName, 40) ? otherId : '');
  putSetting_(SETTING_KEYS.bank, clip_(s.bank, 500));
  clearCache_();
  return { ok: true, data: adminData_() };
}

function cleanLineId_(x) {
  var v = clip_(x, 40).replace(/^＠/, '@').replace(/\s/g, '');
  if (v && v[0] !== '@') v = '@' + v;
  return /^@[A-Za-z0-9._\-]{2,30}$/.test(v) ? v : '';
}

/* ================= LINE ================= */

function lineInfo_() {
  var s = settingsFor_();
  return {
    name: s.lineName || 'LINE', url: s.lineUrl, id: s.lineId,
    other: s.otherName && s.otherId ? { name: s.otherName, id: s.otherId } : null
  };
}

/** 「LINEの登録」の選択肢。1つめ＝発達支援ほほえみ、2つめ＝ほかのLINE（☆ほほえみ☆）、最後＝未登録 */
function lineOptions_() {
  var s = settingsFor_(), o = [s.lineName || 'LINE'];
  if (s.otherName && s.otherId && s.otherName !== o[0]) o.push(s.otherName);
  o.push(NOT_YET, NO_LINE);
  return o;
}

/* ================= シートの読み書き ================= */

function sheet_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw userError_('準備がまだ終わっていません。スプレッドシートの「講座申込みアプリ」→「① はじめの準備」を押してください。', 'SETUP');
  return sh;
}

/** 見出しの名前で読み書きするので、列の順番を入れかえても動きます */
function table_(name) {
  var sh = sheet_(name), v = sh.getDataRange().getValues();
  var head = v[0].map(function (h) { return String(h).trim(); });
  var rows = [];
  for (var i = 1; i < v.length; i++) {
    var o = { _row: i + 1 }, any = false;
    for (var j = 0; j < head.length; j++) {
      if (!head[j]) continue;
      o[head[j]] = cell_(v[i][j]);
      if (o[head[j]] && o[head[j]] !== 'false') any = true;
    }
    if (any) rows.push(o);
  }
  return { sheet: sh, head: head, rows: rows };
}

function sheetHead_(name) {
  var sh = sheet_(name);
  return sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(function (h) { return String(h).trim(); });
}

function cell_(x) {
  if (x instanceof Date) {
    var t = Utilities.formatDate(x, TZ, 'HH:mm');
    return Utilities.formatDate(x, TZ, 'yyyy/M/d') + (t !== '00:00' ? ' ' + t : '');
  }
  if (x === true || x === false) return String(x);
  return String(x === null || x === undefined ? '' : x).trim();
}

/** 「=」などで始まる文字が、計算式として動かないようにする */
function safe_(x) {
  var s = String(x === null || x === undefined ? '' : x);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function addColumns_(name, keys) {
  var sh = sheet_(name), head = sheetHead_(name);
  keys.forEach(function (k) {
    if (head.indexOf(k) >= 0) return;
    // 「メールアドレス」より前（質問の列のあと）に入れると見やすいので、あれば、その前に差しこむ
    var before = head.indexOf('メールアドレス');
    if (before >= 0) {
      sh.insertColumnBefore(before + 1);
      head.splice(before, 0, k);
      sh.getRange(1, before + 1).setNumberFormat('@').setValue(k).setFontWeight('bold').setBackground('#F2E8D8');
    } else {
      if (sh.getMaxColumns() < head.length + 1) sh.insertColumnsAfter(sh.getMaxColumns(), 1);
      head.push(k);
      sh.getRange(1, head.length).setNumberFormat('@').setValue(k).setFontWeight('bold').setBackground('#F2E8D8');
    }
  });
}

function appendRows_(name, rows) {
  var sh = sheet_(name), more = {};
  var head = sheetHead_(name);
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (head.indexOf(k) < 0) more[k] = 1; }); });
  if (Object.keys(more).length) { addColumns_(name, Object.keys(more)); head = sheetHead_(name); }
  var start = sh.getLastRow() + 1, need = start + rows.length - 1 - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need);
  var range = sh.getRange(start, 1, rows.length, head.length);
  range.setNumberFormat('@').setVerticalAlignment('top');
  range.setValues(rows.map(function (r) { return head.map(function (h) { return safe_(r[h]); }); }));
  if (name === SHEET.entry) {
    CHECKS.forEach(function (k) {
      var c = head.indexOf(k);
      if (c >= 0) sh.getRange(start, c + 1, rows.length, 1).clearFormat().insertCheckboxes();
    });
  }
}

function updateRow_(name, match, values) {
  var t = table_(name), hit = t.rows.filter(match)[0];
  if (!hit) return false;
  Object.keys(values).forEach(function (k) {
    var col = t.head.indexOf(k);
    if (col >= 0) t.sheet.getRange(hit._row, col + 1).setNumberFormat('@').setValue(safe_(values[k]));
  });
  return true;
}

function readCourses_() {
  return table_(SHEET.course).rows.filter(function (r) { return r['講座ID'] && r['講座名']; }).map(function (r) {
    return {
      id: r['講座ID'], name: r['講座名'], word: (r['LINEのキーワード'] || '').replace(/\s+/g, ''), lead: r['ひとこと'] || '', fee: r['参加費'] || '', info: r['案内文'] || '',
      payUrl: r['支払いリンク'] || '',
      disc: {
        on: r['割引'] === '有', name: r['割引の名前'] || '', fee: r['割引後の参加費'] || '', lineOnly: r['割引の対象'] === LINE_ONLY,
        until: parseDeadline_(r['割引の締切']), cond: r['割引の条件'] || '', payUrl: r['割引の支払いリンク'] || ''
      },
      open: r['受付'] !== '停止', order: r['表示順'] || '99'
    };
  }).sort(function (a, b) { return Number(a.order) - Number(b.order); });
}

function readSessions_() {
  return table_(SHEET.session).rows.filter(function (r) { return r['日時ID'] && r['講座ID']; }).map(function (r) {
    return {
      id: r['日時ID'], courseId: r['講座ID'], date: parseDate_(r['日にち']), time: r['時間'] || '',
      format: r['開催形式'] || 'Zoom', place: r['会場'] || '', capacity: Number(r['定員']) || 0,
      deadlineText: r['締切'] || '', note: r['補足'] || '', zoom: r['Zoomのご案内'] || '', open: r['受付'] !== '停止'
    };
  });
}

function readQuestions_() {
  return table_(SHEET.question).rows.filter(function (r) { return r['列名']; }).map(function (r) {
    var follow = {};
    String(r['くわしく聞く'] || '').split('\n').forEach(function (line) {
      var p = line.split(/[=＝]/);
      if (p.length > 1 && p[0].trim() && p.slice(1).join('＝').trim()) follow[p[0].trim()] = p.slice(1).join('＝').trim();
    });
    return {
      column: r['列名'], text: r['質問文'] || r['列名'], type: r['選び方'] || '1つ', required: r['必須'] === 'はい',
      options: String(r['選択肢'] || '').split('\n').map(function (x) { return x.trim(); }).filter(String),
      follow: follow, order: Number(r['表示順']) || 99
    };
  }).sort(function (a, b) { return a.order - b.order; });
}

/** 質問1つが、申込みシートで使う列の名前 */
function answerColumns_(q) {
  return Object.keys(q.follow).length ? [q.column, q.column + '（くわしく）'] : [q.column];
}

function setting_(key) {
  var hit = table_(SHEET.setting).rows.filter(function (r) { return r['項目'] === key; })[0];
  return hit ? hit['内容'] || '' : '';
}

function putSetting_(key, value) {
  if (!updateRow_(SHEET.setting, function (r) { return r['項目'] === key; }, { '内容': value })) {
    appendRows_(SHEET.setting, [{ '項目': key, '内容': value }]);
  }
}

function countBySession_() {
  var n = {};
  table_(SHEET.entry).rows.forEach(function (r) {
    var id = r['日時ID'];
    if (id && id !== NEXT && r['状態'] !== CANCEL) n[id] = (n[id] || 0) + 1;
  });
  return n;
}

function nextReceipt_(now) {
  var head = Utilities.formatDate(now, TZ, 'yyMMdd') + '-', max = 0;
  table_(SHEET.entry).rows.forEach(function (r) {
    var v = r['受付番号'] || '';
    if (v.indexOf(head) === 0) max = Math.max(max, Number(v.slice(head.length)) || 0);
  });
  return head + ('00' + (max + 1)).slice(-3);
}

/* ================= こまかい道具 ================= */

function z2h_(s) { return String(s || '').replace(/[０-９／：]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); }); }

/** 「2027/1/23」「2027-01-23」「2027年1月23日」→ '2027-01-23' */
function parseDate_(text) {
  var p = z2h_(text).trim().match(/^(\d{4})[\/.\-年](\d{1,2})[\/.\-月](\d{1,2})日?/);
  if (!p) return '';
  var d = new Date(Date.UTC(Number(p[1]), Number(p[2]) - 1, Number(p[3])));
  if (d.getUTCMonth() !== Number(p[2]) - 1) return '';
  return d.toISOString().slice(0, 10);
}

/** 「2027/1/22 18:00」「2027-01-22T18:00」→ '2027-01-22 18:00' */
function parseDeadline_(text) {
  var t = z2h_(text).trim(), d = parseDate_(t);
  var m = t.match(/[T\s日](\d{1,2})[:時](\d{2})?/);
  if (!d || !m || Number(m[1]) > 23 || Number(m[2] || 0) > 59) return '';
  return d + ' ' + ('0' + Number(m[1])).slice(-2) + ':' + ('0' + Number(m[2] || 0)).slice(-2);
}

/** 割引：「有」で、名前と参加費が入っていて、締切がないか締切より前なら割引中 */
function discNow_(c) { var d = c.disc; return !!(d && d.on && d.name && d.fee && (!d.until || nowKey_() < d.until)); }

/** 割引の条件（画面に出す言葉）。対象が「LINEの人だけ」で条件が空なら、決まった言葉 */
function discCond_(c) { return c.disc.cond || (c.disc.lineOnly ? 'LINEに登録される方' : ''); }

/** 講座ごとのLINEのキーワード（入っていなければ「設定」シートの「LINEで送ってもらう言葉」、それもなければ「講座希望」） */
function wordOf_(c) { return c.word || setting_('LINEで送ってもらう言葉').replace(/\s+/g, '') || '講座希望'; }

/** この人の参加費：申込みシートの「参加費」に入れる言葉と、支払いリンク */
function feeFor_(c, lineReg) {
  if (discNow_(c) && !(c.disc.lineOnly && lineReg === NO_LINE)) {
    var cond = discCond_(c);
    return { label: c.disc.name + ' ' + c.disc.fee + (cond ? '（条件：' + cond + '）' : ''), url: c.disc.payUrl || c.payUrl };
  }
  return { label: (c.disc && c.disc.on && c.disc.fee && c.fee ? '通常 ' : '') + c.fee, url: c.payUrl };
}

/** 締切：決めていなければ、開催日の前日18:00 */
function deadline_(s) {
  var k = s.deadlineText ? parseDeadline_(s.deadlineText) : '';
  if (k) return k;
  if (!s.date) return '';
  var d = new Date(s.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10) + ' 18:00';
}

function bySession_(a, b) {
  var x = (a.date || '') + ' ' + (a.time || ''), y = (b.date || '') + ' ' + (b.time || '');
  return x < y ? -1 : x > y ? 1 : 0;
}

function sessionLabel_(s) {
  var w = ['日', '月', '火', '水', '木', '金', '土'];
  var t = new Date(s.date + 'T00:00:00Z');
  var where = s.format + (s.place && s.place !== s.format ? '・' + s.place : '');
  return t.getUTCFullYear() + '/' + (t.getUTCMonth() + 1) + '/' + t.getUTCDate() + '（' + w[t.getUTCDay()] + '）' + (s.time ? ' ' + s.time : '') + '【' + where + '】';
}

/** 件名用：「2027/1/23（土） 10:00～11:30【Zoom】」→「1/23（土）」 */
function shortDate_(label) {
  var m = String(label).match(/^\d{4}\/(\d{1,2}\/\d{1,2}（.）)/);
  return m ? m[1] : '';
}

function nowKey_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function find_(list, id) { return list.filter(function (x) { return x.id === id; })[0] || null; }
function clip_(x, n) { return String(x === null || x === undefined ? '' : x).replace(/\r\n?/g, '\n').trim().slice(0, n); }
function oneLine_(s) { return String(s).replace(/[\r\n]+/g, ' ').slice(0, 200); }
function clearCache_() { CacheService.getScriptCache().remove('public'); }
function userError_(message, code) { var e = new Error(message); e.userMessage = message; e.code = code; return e; }
function locked_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw userError_('ただいま混み合っています。少し待って、もう一度お試しください。');
  try { return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

/* ================= はじめに入れておく内容 ================= */

function seedData_() {
  return {
    questions: [
      ['お立場', 'あなたのお立場を教えてください', 'いくつでも', 'はい',
        '保護者\n保育士・幼稚園の先生\n放課後等デイサービス・児童発達支援のスタッフ\n学校の先生\n施設長・経営者\nその他', 'その他＝くわしく教えてください', '1'],
      ['お子さんの年代', '関わっているお子さんの年代', 'いくつでも', 'いいえ', '未就学\n小学生\n中学生以上', '', '2'],
      ['気になっていること', 'いま気になっていること', 'いくつでも', 'いいえ',
        '切り替え・かんしゃく\nことば\n落ち着き・集中\n友だち関係\n学習\nその他', 'その他＝くわしく教えてください', '3'],
      ['何で知ったか', 'この講座を何で知りましたか？\nいちばんのきっかけを1つ選んでください。', '1つ', 'はい',
        'LINEのお知らせ\nInstagramを見て\nFacebookを見て\nホームページを見て\n知り合いから聞いて\nYouTubeを見て\n講座・セミナー・研修で聞いて\nチラシ・QRコードを見て\n以前に講座や個別相談を受けたことがある\nその他',
        '知り合いから聞いて＝ご紹介者のお名前（よろしければ）\nその他＝何で知ったか教えてください', '4'],
      ['聞いてみたいこと', '講座で聞いてみたいことがあれば、お書きください', '文章', 'いいえ', '', '', '5']
    ],
    settings: [
      ['お知らせメールの宛先', 'hohoemi2018@gmail.com'],
      ['LINEの名前', '発達支援ほほえみ'],
      ['LINEの登録リンク', 'https://lin.ee/yRm2skz'],
      ['LINEのID', '@hohoemi'],
      ['ほかのLINEの名前', '☆ほほえみ☆'],
      ['ほかのLINEのID', '@268vjkec'],
      ['完了画面のメッセージ', 'Zoomのご案内は、LINEでお送りします。\n当日お会いできるのを楽しみにしています。\n\n発達支援ほほえみ　安部知世']
    ]
  };
}
