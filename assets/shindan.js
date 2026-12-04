/* 主人公診断（ビアンカ／フローラ） */
(function () {
  'use strict';
  var D = window.DQM4;
  var box = document.getElementById('quiz');
  if (!D || !box) return;

  var KEY = 'dqm4.shindan';

  // b：ビアンカの点、f：フローラの点、why：結果画面に出す理由
  var Q = [
    { q: 'いちばん好きなモンスターの系統は？', many: true, a: [
      { t: 'ドラゴン系', ico: 'px-sys-dragon', b: 2, why: '推しのドラゴン系が、ビアンカだと仲間にしやすい' },
      { t: '魔獣系', ico: 'px-sys-beast', b: 2, why: '推しの魔獣系が、ビアンカだと仲間にしやすい' },
      { t: 'ゾンビ系', ico: 'px-sys-zombie', b: 2, why: '推しのゾンビ系が、ビアンカだと仲間にしやすい' },
      { t: 'スライム系', ico: 'px-sys-slime', f: 2, why: '推しのスライム系が、フローラだと仲間にしやすい' },
      { t: '自然系', ico: 'px-sys-nature', f: 2, why: '推しの自然系が、フローラだと仲間にしやすい' },
      { t: '物質系', ico: 'px-sys-material', f: 2, why: '推しの物質系が、フローラだと仲間にしやすい' },
      { t: '悪魔系', ico: 'px-sys-devil' },
      { t: '特にない' }
    ] },
    { q: 'バトルでは、どう戦いたい？', a: [
      { t: 'どんどん攻めて、早く倒したい', b: 2, why: '攻めて早く倒したい派には、攻撃力アップ系のオーラが相性よし' },
      { t: '回復しながら、安全に勝ちたい', f: 2, why: '安全に勝ちたい派には、回復や守備力アップのオーラが心強い' },
      { t: 'そのときの気分で決める' }
    ] },
    { q: 'ピンチのとき、主人公に助けてほしいのは？', a: [
      { t: '敵を弱らせて、一気に逆転したい', b: 1, why: 'ピンチは攻めて返したい。敵をまとめて弱らせるオーラが合う' },
      { t: '倒れた仲間を起こして、立て直したい', f: 1, why: '倒れた仲間を起こせるオーラは、立て直したい人の味方' }
    ] },
    { q: 'モンスターズシリーズを遊んだことはある？', a: [
      { t: 'はじめて遊ぶ', f: 1, why: 'はじめてなら、立て直しやすいフローラだと安心' },
      { t: '遊んだことがある' }
    ] },
    { q: 'ゲームの進め方は？', a: [
      { t: 'テンポよく、サクサク進めたい', b: 1, why: 'サクサク進めたいなら、押し切れるビアンカがちょうどいい' },
      { t: 'じっくり、ていねいに進めたい', f: 1, why: 'じっくり派なら、負けにくい守り寄りのフローラが合いそう' }
    ] },
    { q: '『ドラゴンクエストV』で花嫁に選んだのは？', a: [
      { t: 'ビアンカ', b: 1, why: 'ドラクエVでもビアンカを選んだ（もう運命）' },
      { t: 'フローラ', f: 1, why: 'ドラクエVでもフローラを選んだ（ぶれない）' },
      { t: 'デボラ', deb: true },
      { t: '遊んでいない・忘れた' }
    ] }
  ];

  var INFO = {
    bianca: {
      name: 'ビアンカ', color: '#c96f1e', ink: '#a4560f', pale: '#fbeedf', type: '攻めて押し切るタイプ',
      sys: 'ドラゴン系・魔獣系・ゾンビ系',
      comment: '攻めのオーラで押し切るスタイルが合いそうです。ドラゴン系・魔獣系・ゾンビ系のモンスターが仲間になりやすくなります。'
    },
    flora: {
      name: 'フローラ', color: '#2b739a', ink: '#1f5f82', pale: '#e3f0f7', type: '守って立て直すタイプ',
      sys: 'スライム系・自然系・物質系',
      comment: '回復や蘇生のオーラで立て直せるので、安定して進めたい人に合いそうです。スライム系・自然系・物質系のモンスターが仲間になりやすくなります。'
    }
  };

  var BOTH = { color: '#2e6b42', ink: '#1f4d2f', pale: '#e7efe3', type: 'どっちもいけるバランス型' };

  var step = 0;
  var answers = [];
  var last = null;

  function focusQuestion() {
    // 質問や結果が画面の外に出ていたら、診断の先頭までスクロールする
    var top = box.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.6) {
      var smooth = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      try { box.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' }); } catch (e) { box.scrollIntoView(); }
    }
    var q = document.getElementById('qz-q');
    if (q && q.focus) {
      try { q.focus({ preventScroll: true }); } catch (e) { q.focus(); }
    }
  }

  function resultLabel(r) {
    return r.type === 'both' ? 'どっちも向いてる' : INFO[r.type].name + '向き';
  }

  function renderQ() {
    var q = Q[step];
    var prev = step === 0 ? D.store.get(KEY, null) : null;
    var prevLine = '';
    if (prev && (prev.type === 'bianca' || prev.type === 'flora' || prev.type === 'both')) {
      prevLine = '<p class="tool-note">前回の結果：' + D.esc(resultLabel(prev)) + '</p>';
    }
    box.innerHTML =
      '<div class="quiz-top"><span>質問 ' + (step + 1) + ' / ' + Q.length + '</span>' +
      (step > 0 ? '<button type="button" class="btn small ghost" data-act="back">← もどる</button>' : '<span></span>') +
      '</div>' +
      '<div class="progress-bar" aria-hidden="true"><span style="width:' + Math.round(step / Q.length * 100) + '%"></span></div>' +
      '<p class="quiz-q" id="qz-q" tabindex="-1">' + q.q + '</p>' +
      '<div class="quiz-options' + (q.many ? ' many' : '') + '" role="group" aria-labelledby="qz-q">' +
      q.a.map(function (a, i) {
        // 系統の質問だけ、系統のドット絵をつける
        var ico = a.ico ? '<svg class="px" aria-hidden="true"><use href="#' + a.ico + '"/></svg>' : '';
        return '<button type="button" class="quiz-opt" data-i="' + i + '" aria-pressed="' + (answers[step] === i ? 'true' : 'false') + '">' + ico + '<span>' + a.t + '</span></button>';
      }).join('') +
      '</div>' + prevLine;
  }

  function calc() {
    var b = 0, f = 0, whyB = [], whyF = [], deb = false;
    answers.forEach(function (ai, qi) {
      var a = Q[qi] && Q[qi].a[ai];
      if (!a) return;
      if (a.b) { b += a.b; whyB.push(a.why); }
      if (a.f) { f += a.f; whyF.push(a.why); }
      if (a.deb) deb = true;
    });
    var type = b > f ? 'bianca' : (f > b ? 'flora' : 'both');
    var pb = b + f ? Math.round(b / (b + f) * 100) : 50;
    return { type: type, b: b, f: f, pb: pb, whyB: whyB, whyF: whyF, deb: deb };
  }

  function renderResult() {
    var r = calc();
    last = r;
    D.store.set(KEY, { type: r.type, pb: r.pb });
    var reasons = r.type === 'bianca' ? r.whyB : (r.type === 'flora' ? r.whyF : r.whyB.slice(0, 2).concat(r.whyF.slice(0, 2)));
    reasons = reasons.slice(0, 4);
    var cls = r.type === 'both' ? 'both' : r.type;
    var head = r.type === 'both' ? 'どっちも向いてる！' : INFO[r.type].name + ' 向き！';
    var comment = r.type === 'both'
      ? 'ビアンカとフローラ、どちらの良さも当てはまりました。最後は見た目や声で、ピンときたほうを選んでOKです。'
      : INFO[r.type].comment;

    var html =
      '<div class="result-hero ' + cls + '">' +
      '<p class="result-pre">あなたが主人公にするなら…</p>' +
      '<p class="result-name" id="qz-q" tabindex="-1">' + head + '</p>' +
      '<p class="result-type">' + (r.type === 'both' ? BOTH : INFO[r.type]).type + '</p>' +
      '<p style="margin:0">' + comment + '</p>' +
      '<div class="meter" aria-hidden="true"><span class="b" style="width:' + r.pb + '%"></span><span class="f" style="width:' + (100 - r.pb) + '%"></span></div>' +
      '<div class="meter-legend"><span class="lb">ビアンカ度 ' + r.pb + '%</span><span class="lf">フローラ度 ' + (100 - r.pb) + '%</span></div>' +
      '</div>';
    if (reasons.length) {
      html += '<p class="tool-heading">こう判断した理由</p><ul>' +
        reasons.map(function (w) { return '<li>' + w + '</li>'; }).join('') + '</ul>';
    }
    if (r.deb) {
      html += '<div class="box note"><span class="box-title">デボラを選んだあなたへ</span><p>今作には、デボラも子どもの姿で登場します。</p></div>';
    }
    html +=
      '<div class="btn-row">' +
      '<button type="button" class="btn primary" data-act="image">結果を画像にしてシェア</button>' +
      '<button type="button" class="btn" data-act="retry">もう一度診断する</button>' +
      '</div>' +
      '<p class="tool-note">この診断は、公式に発表されている主人公ごとの違いをもとにした、遊びの診断です。なお、最初に仲間になるモンスターは、ゲームの中でわたぼうの質問に答えて決まります。</p>';
    box.innerHTML = html;
  }

  function makeImage() {
    var r = last;
    if (!r) return;
    var info = r.type === 'both' ? BOTH : INFO[r.type];
    var c = D.makeCard('主人公診断', { band: info.color, bg: info.pale, frame: info.color, accent: '#c48b1c' });
    var ctx = c.ctx;

    D.roundRect(ctx, 64, 104, 1072, 320, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = info.color;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#5c5446';
    ctx.font = D.font(28, 700);
    ctx.fillText('DQM4 主人公診断の結果', 600, 160);
    ctx.fillStyle = info.ink;
    var head = r.type === 'both' ? 'どっちも向いてる！' : INFO[r.type].name + ' 向き！';
    ctx.fillText(D.fitText(ctx, head, 1000, 104, 800, 40), 600, 272);

    // タイプのバッジ
    ctx.font = D.font(30, 800);
    var tw = ctx.measureText(info.type).width + 48;
    D.roundRect(ctx, 600 - tw / 2, 296, tw, 52, 4);
    ctx.fillStyle = info.color;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(info.type, 600, 333);

    ctx.fillStyle = '#26231d';
    var sub = r.type === 'both'
      ? 'ビアンカとフローラ、どちらの良さも当てはまりました'
      : '仲間になりやすい系統：' + INFO[r.type].sys;
    ctx.fillText(D.fitText(ctx, sub, 1000, 26, 400, 18), 600, 396);
    ctx.textAlign = 'left';

    var mx = 160, my = 452, mw = 880, mh = 30;
    ctx.save();
    D.roundRect(ctx, mx, my, mw, mh, 15);
    ctx.clip();
    ctx.fillStyle = '#2f7fa6';
    ctx.fillRect(mx, my, mw, mh);
    ctx.fillStyle = '#d9822b';
    ctx.fillRect(mx, my, mw * r.pb / 100, mh);
    ctx.restore();
    ctx.font = D.font(26, 800);
    ctx.fillStyle = '#a4560f';
    ctx.fillText('ビアンカ度 ' + r.pb + '%', mx, my + 66);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1f5f82';
    ctx.fillText('フローラ度 ' + (100 - r.pb) + '%', mx + mw, my + 66);
    ctx.textAlign = 'left';

    var text = '【DQM4 主人公診断】わたしは「' + resultLabel(r) + '」でした。' + info.type + '！（ビアンカ度' + r.pb + '%）';
    D.showImage(c.canvas, {
      filename: 'dqm4-shujinko-shindan.png',
      alt: '主人公診断の結果：' + resultLabel(r),
      text: text + '\n#ドラクエモンスターズ4 #DQM4'
    });
  }

  box.addEventListener('click', function (e) {
    var t = e.target;
    var opt = t.closest ? t.closest('.quiz-opt') : null;
    if (opt) {
      answers[step] = parseInt(opt.getAttribute('data-i'), 10);
      step++;
      if (step >= Q.length) renderResult();
      else renderQ();
      focusQuestion();
      return;
    }
    var act = t.closest ? t.closest('[data-act]') : null;
    if (!act) return;
    var a = act.getAttribute('data-act');
    if (a === 'back' && step > 0) {
      step--;
      renderQ();
      focusQuestion();
    } else if (a === 'retry') {
      step = 0;
      answers = [];
      renderQ();
      focusQuestion();
    } else if (a === 'image') {
      makeImage();
    }
  });

  renderQ();
})();
