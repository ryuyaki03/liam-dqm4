/* DQM4 はじめてガイド — 全ページ共通のスクリプト
   ・ネタバレ防止スイッチ
   ・ツールで使う共通の部品（保存、画像づくり、シェア）
*/
(function () {
  'use strict';

  /* ---------- 保存（このブラウザの中だけ） ---------- */
  var store = {
    get: function (key, fallback) {
      try {
        var v = window.localStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    }
  };

  function storageOk() {
    try {
      var k = 'dqm4.test';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // 今日の日付（端末の時刻で）。toISOStringは使わない（日本時間でずれるため）
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // 1回目で確認表示、3秒以内にもう1回押すと実行するボタン（confirm()の代わり）
  function twoStep(btn, onConfirm, armedLabel) {
    var armed = false;
    var timer = null;
    var original = btn.textContent;
    function reset() {
      armed = false;
      btn.textContent = original;
      btn.classList.remove('armed');
    }
    btn.addEventListener('click', function () {
      if (armed) {
        clearTimeout(timer);
        reset();
        onConfirm();
        return;
      }
      armed = true;
      btn.textContent = armedLabel || 'もう一度押すと削除';
      btn.classList.add('armed');
      timer = setTimeout(reset, 3000);
    });
  }

  /* ---------- ネタバレ防止スイッチ ----------
     記事の中で <div data-stage="2"> のように印をつけた部分を、
     読者が選んだ進み具合より先の内容ならぼかす。
     読者に見せる名前に地方名は出さない（地方名そのものがネタバレになるため）。 */
  var STAGES = [
    { v: 0, label: 'オフ（すべて表示）' },
    { v: 1, label: '1つ目の地方（カレキ地方）' },
    { v: 2, label: '2つ目の地方' },
    { v: 3, label: '3つ目の地方' },
    { v: 4, label: '4つ目の地方' },
    { v: 5, label: '5つ目の地方' },
    { v: 6, label: '最後の地方' },
    { v: 7, label: 'エンディングを見た' }
  ];
  var MAX_STAGE = 7;
  var STAGE_KEY = 'dqm4.stage';

  function stageOf(el) {
    var s = parseInt(el.getAttribute('data-stage'), 10);
    return isNaN(s) ? 0 : Math.max(0, Math.min(MAX_STAGE, s));
  }

  function coverText(s) {
    if (s >= MAX_STAGE) return 'ストーリークリア後の内容です';
    for (var i = 0; i < STAGES.length; i++) {
      if (STAGES[i].v === s) return '「' + STAGES[i].label + '」以降の内容です';
    }
    return 'この先の内容です';
  }

  function prepareSpoilers() {
    var els = document.querySelectorAll('[data-stage]');
    Array.prototype.forEach.call(els, function (el) {
      if (el.querySelector(':scope > .spoiler-cover')) return;
      var inline = /^(P|LI|SPAN|DD|DT|H[1-6])$/.test(el.tagName);
      var inner = document.createElement(inline ? 'span' : 'div');
      inner.className = 'spoiler-inner';
      while (el.firstChild) inner.appendChild(el.firstChild);
      el.appendChild(inner);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'spoiler-cover';
      btn.innerHTML = '<span class="spoiler-cover-title">ネタバレ注意</span>' +
        '<span>' + esc(coverText(stageOf(el))) + '。タップで表示</span>';
      btn.addEventListener('click', function () {
        el.classList.add('is-revealed');
        inner.removeAttribute('aria-hidden');
      });
      el.appendChild(btn);
    });
  }

  // ヘッダーのボタンに出す短い名前
  var SHORT_STAGE = ['オフ', '1つ目の地方', '2つ目の地方', '3つ目の地方', '4つ目の地方', '5つ目の地方', '最後の地方', 'クリア後'];

  function applyStage(v) {
    var count = 0;
    var els = document.querySelectorAll('[data-stage]');
    Array.prototype.forEach.call(els, function (el) {
      var hide = v > 0 && v < stageOf(el);
      el.classList.toggle('is-spoiler', hide);
      el.classList.remove('is-revealed');
      var inner = el.querySelector(':scope > .spoiler-inner');
      if (inner) {
        if (hide) inner.setAttribute('aria-hidden', 'true');
        else inner.removeAttribute('aria-hidden');
      }
      if (hide) count++;
    });

    // ヘッダーのボタンと、スマホの下のメニュー
    var pillText = document.getElementById('spoiler-pill-text');
    if (pillText) pillText.textContent = 'ネタバレ：' + (SHORT_STAGE[v] || 'オフ');
    var pill = document.getElementById('spoiler-pill');
    if (pill) pill.setAttribute('aria-label', 'ネタバレ防止（いまの設定：' + (SHORT_STAGE[v] || 'オフ') + '）を変える');
    var bnText = document.getElementById('bn-spoiler-text');
    // スマホの下のメニューは、オンのとき今の進み具合を出す（右上のボタンはスマホでは出さないため）
    if (bnText) bnText.textContent = v === 0 ? 'ネタバレ' : (SHORT_STAGE[v] || 'オン');

    // ぼかしがあるページだけ、ヘッダーのすぐ下にお知らせを出す
    var banner = document.getElementById('spoiler-banner');
    if (banner) {
      if (v > 0 && count > 0) {
        banner.innerHTML =
          '<div class="wrap spoiler-banner-inner">' +
          '<span id="spoiler-status">ネタバレ防止中：' + count + 'か所をぼかしています</span>' +
          '<button type="button" data-open-spoiler>変える</button>' +
          '</div>';
        banner.hidden = false;
      } else {
        banner.hidden = true;
        banner.innerHTML = '';
      }
    }

    document.documentElement.setAttribute('data-spoiler', v > 0 ? 'on' : 'off');
    stageGuide(v);
    // ほかのツール（いまやることリストなど）に、進み具合が変わったことを知らせる
    try { document.dispatchEvent(new CustomEvent('dqm4:stage', { detail: v })); } catch (e) {}
  }

  // トップページだけ：ネタバレ防止で選んだ進み具合に合わせて、1行の案内を出す（オフなら出さない）
  function stageGuide(v) {
    var guide = document.getElementById('stage-guide');
    if (!guide) return;
    if (!v) {
      guide.hidden = true;
      guide.innerHTML = '';
      return;
    }
    if (v <= 2) {
      guide.innerHTML = '<b>序盤のガイド：</b>この地方でやることは<a href="yarukoto.html">いまやることリスト</a>に。仲間集めは<a href="scout.html">スカウトの基本</a>、配合は<a href="haigou.html">配合のやり方</a>からどうぞ。';
    } else if (v <= 6) {
      guide.innerHTML = '<b>中盤〜終盤のガイド：</b>この地方でやることは<a href="yarukoto.html">いまやることリスト</a>に。狙いたいモンスターが出てきたら、<a href="planner.html">四体配合プランナー</a>で家系図を作っておくと迷いません。';
    } else {
      guide.innerHTML = '<b>クリア後のガイド：</b>真モンスターマスターへの道に挑むなら<a href="roguelike.html">ローグライク戦績</a>、対戦するなら<a href="rankmatch.html">ランクマ戦績</a>を。<a href="meishi.html">マスター名刺</a>で冒険の記念もどうぞ。';
    }
    guide.hidden = false;
  }

  // 進み具合を選ぶ小さな窓（ヘッダーのボタン・スマホの下のメニューから開く）
  function openSpoilerModal() {
    var old = document.getElementById('spoiler-modal');
    if (old) old.parentNode.removeChild(old);
    var lastFocus = document.activeElement;
    var current = parseInt(store.get(STAGE_KEY, 0), 10) || 0;

    var wrap = document.createElement('div');
    wrap.id = 'spoiler-modal';
    wrap.className = 'modal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'sp-modal-title');
    wrap.innerHTML =
      '<div class="sp-modal-box">' +
      '<div class="sp-modal-head">' +
      '<p class="sp-modal-title" id="sp-modal-title">ネタバレ防止スイッチ</p>' +
      '<button type="button" class="btn small ghost sp-close" id="sp-close">閉じる</button>' +
      '</div>' +
      '<p class="sp-modal-desc">いまどこまで進んだかを選ぶと、その先の内容をサイト全体でぼかします。</p>' +
      '<div class="sp-opts" role="radiogroup" aria-labelledby="sp-modal-title">' +
      STAGES.map(function (s) {
        var on = s.v === current;
        return '<button type="button" class="sp-opt" role="radio" data-stage-pick="' + s.v + '" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '">' + esc(s.label) + '</button>';
      }).join('') +
      '</div>' +
      '<div class="sp-modal-foot"><a href="tools.html#spoiler">使い方を見る</a><span>このブラウザに保存されます</span></div>' +
      '</div>';
    document.body.appendChild(wrap);
    var opts = Array.prototype.slice.call(wrap.querySelectorAll('.sp-opt'));

    function close() {
      document.removeEventListener('keydown', onKey);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function pick(v) {
      store.set(STAGE_KEY, v);
      applyStage(v);
      close();
    }
    function onKey(e) {
      if (e.key === 'Escape') { close(); return; }
      // 選択肢の中は上下の矢印キーで動ける
      var i = opts.indexOf(document.activeElement);
      if (i !== -1 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        var n = opts[(i + (e.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length];
        opts.forEach(function (o) { o.tabIndex = o === n ? 0 : -1; });
        n.focus();
        return;
      }
      // Tabで窓の外に出ないようにする
      if (e.key === 'Tab') {
        var f = Array.prototype.filter.call(wrap.querySelectorAll('button, a'), function (el) { return el.tabIndex !== -1; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    }
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) { close(); return; }
      var btn = e.target.closest ? e.target.closest('[data-stage-pick]') : null;
      if (btn) pick(parseInt(btn.getAttribute('data-stage-pick'), 10) || 0);
    });
    wrap.querySelector('#sp-close').addEventListener('click', close);
    var active = wrap.querySelector('[aria-checked="true"]') || opts[0];
    if (active) active.focus();
  }

  function setupSpoilerBar() {
    var current = parseInt(store.get(STAGE_KEY, 0), 10) || 0;
    if (current < 0 || current > MAX_STAGE) current = 0;
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-open-spoiler]') : null;
      if (btn) openSpoilerModal();
    });
    applyStage(current);
  }

  /* ---------- 画像づくり（1200×630のカード） ---------- */
  var FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic UI","Yu Gothic",Meiryo,sans-serif';

  function font(size, weight) {
    return (weight || 400) + ' ' + size + 'px ' + FONT;
  }

  // 幅に収まるまで文字を小さくし、それでも入らなければ末尾を「…」にする
  function fitText(ctx, text, maxW, size, weight, minSize) {
    var s = size;
    var min = minSize || 16;
    text = String(text);
    ctx.font = font(s, weight);
    while (ctx.measureText(text).width > maxW && s > min) {
      s -= 2;
      ctx.font = font(s, weight);
    }
    if (ctx.measureText(text).width > maxW) {
      var t = text;
      while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
      text = t + '…';
    }
    return text;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawLogo(ctx, x, y, size) {
    if (!window.Path2D) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 32, size / 32);
    var shield = new Path2D('M16 2.5 27.5 6.5v8.6c0 7-4.7 12.1-11.5 14.4C9.2 27.2 4.5 22.1 4.5 15.1V6.5Z');
    ctx.fillStyle = '#f4efe3';
    ctx.fill(shield);
    ctx.strokeStyle = '#c48b1c';
    ctx.lineWidth = 2;
    ctx.stroke(shield);
    ctx.strokeStyle = '#6e452a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, 23.5);
    ctx.lineTo(16, 14);
    ctx.stroke();
    ctx.fillStyle = '#2e6b42';
    ctx.fill(new Path2D('M16 15c0-4.4 3-7.4 7.6-7.4 0 4.8-3 7.8-7.6 7.4z'));
    ctx.fillStyle = '#5d9468';
    ctx.fill(new Path2D('M16 18c0-3.6-2.6-6.2-6.6-6.2 0 4 2.6 6.4 6.6 6.2z'));
    ctx.restore();
  }

  function diamond(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
  }

  // ページの中にあるドット絵（<symbol id="px-…">）を、そのままCanvasに描く
  // s=1で16px、s=2で32px。絵のデータは build.py の PX_ICONS だけに置いておけばいい
  var pxCache = {};
  function drawPx(ctx, id, x, y, s) {
    s = s || 1;
    var rects = pxCache[id];
    if (!rects) {
      var sym = document.getElementById(id);
      if (!sym) return;
      rects = pxCache[id] = Array.prototype.map.call(sym.querySelectorAll('rect'), function (r) {
        return [+r.getAttribute('x'), +r.getAttribute('y'), +r.getAttribute('width'), +r.getAttribute('height'), r.getAttribute('fill')];
      });
    }
    rects.forEach(function (r) {
      ctx.fillStyle = r[4];
      ctx.fillRect(x + r[0] * s, y + r[1] * s, r[2] * s, r[3] * s);
    });
  }

  // 共通の土台（上の帯・飾り枠・下のサイト名）を描いて返す
  // theme：{ band: 帯の色, bg: 背景, frame: 枠の色, accent: 角の飾りの色 }
  function makeCard(label, theme) {
    theme = theme || {};
    var band = theme.band || '#1f4d2f';
    var bg = theme.bg || '#f4efe3';
    var frame = theme.frame || '#c4b398';
    var accent = theme.accent || '#c48b1c';
    var c = document.createElement('canvas');
    c.width = 1200;
    c.height = 630;
    var ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 630);
    // 上の帯
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 1200, 56);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 56, 1200, 4);
    drawLogo(ctx, 30, 10, 36);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = font(24, 800);
    ctx.fillText('DQM4 はじめてガイド', 76, 29);
    if (label) {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.font = font(20, 700);
      ctx.fillText(label, 1170, 29);
      ctx.textAlign = 'left';
    }
    // 二重の飾り枠と、四隅のひし形
    ctx.strokeStyle = frame;
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 72, 1172, 544);
    ctx.lineWidth = 1;
    ctx.strokeRect(22, 80, 1156, 528);
    [[14, 72], [1186, 72], [14, 616], [1186, 616]].forEach(function (p) { diamond(ctx, p[0], p[1], 9, accent); });
    // 下のサイト名
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#6f6656';
    ctx.font = font(16, 400);
    var host = /^https?:$/.test(location.protocol) ? location.host : '';
    ctx.fillText('ドラクエモンスターズ4 個人攻略サイト（非公式）' + (host ? '　' + host : ''), 40, 598);
    return { canvas: c, ctx: ctx };
  }

  /* ---------- シェア ---------- */
  function pageUrl() {
    if (!/^https?:$/.test(location.protocol)) return '';
    return location.origin + location.pathname;
  }

  function xIntent(text) {
    var url = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text || '');
    var p = pageUrl();
    if (p) url += '&url=' + encodeURIComponent(p);
    return url;
  }

  // 画像をプレビュー表示して、保存・共有・Xへの投稿を選べるようにする
  function showImage(canvas, opts) {
    opts = opts || {};
    var filename = opts.filename || 'dqm4.png';
    var text = opts.text || '';
    var dataUrl = '';
    try { dataUrl = canvas.toDataURL('image/png'); } catch (e) { dataUrl = ''; }

    var old = document.getElementById('img-modal');
    if (old) old.parentNode.removeChild(old);
    var lastFocus = document.activeElement;

    var wrap = document.createElement('div');
    wrap.id = 'img-modal';
    wrap.className = 'modal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'img-modal-title');
    wrap.innerHTML =
      '<div class="modal-box">' +
      '<p class="modal-title" id="img-modal-title">画像ができました</p>' +
      '<img class="modal-img" alt="' + esc(opts.alt || '作成した画像') + '" src="' + dataUrl + '">' +
      '<div class="btn-row">' +
      '<a class="btn primary" id="m-save" href="' + dataUrl + '" download="' + esc(filename) + '">画像を保存</a>' +
      '<button type="button" class="btn" id="m-share" hidden>共有する</button>' +
      '<a class="btn x" id="m-x" href="' + esc(xIntent(text)) + '" target="_blank" rel="noopener">Xに投稿</a>' +
      '<button type="button" class="btn ghost" id="m-close">閉じる</button>' +
      '</div>' +
      '<p class="modal-hint">Xに画像をのせるときは、先に「画像を保存」してから、投稿画面で添付してください。保存ボタンが効かないときは、画像を長押し（パソコンは右クリック）して保存できます。</p>' +
      '</div>';
    document.body.appendChild(wrap);

    function close() {
      document.removeEventListener('keydown', onKey);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    wrap.querySelector('#m-close').addEventListener('click', close);

    // スマホなどで「共有」が使えるときだけボタンを出す
    var shareBtn = wrap.querySelector('#m-share');
    if (navigator.canShare && canvas.toBlob && window.File) {
      try {
        canvas.toBlob(function (blob) {
          if (!blob) return;
          var file = new File([blob], filename, { type: 'image/png' });
          var ok = false;
          try { ok = navigator.canShare({ files: [file] }); } catch (e) { ok = false; }
          if (!ok) return;
          shareBtn.hidden = false;
          shareBtn.addEventListener('click', function () {
            navigator.share({ files: [file], text: text }).catch(function () {});
          });
        }, 'image/png');
      } catch (e) { /* 共有は使わない */ }
    }
    wrap.querySelector('#m-save').focus();
  }

  // プランナーと戦績メモで入力したことのあるモンスター名（多い順）
  function knownNames() {
    var count = {};
    function add(n) {
      if (typeof n !== 'string') return;
      n = n.trim();
      if (!n || n.length > 20) return;
      count[n] = (count[n] || 0) + 1;
    }
    var pl = store.get('dqm4.planner.v1', null);
    if (pl && Array.isArray(pl.plans)) {
      pl.plans.forEach(function (p) {
        if (p && p.nodes) Object.keys(p.nodes).forEach(function (k) { if (p.nodes[k]) add(p.nodes[k].n); });
      });
    }
    var rl = store.get('dqm4.rogue.v1', null);
    if (rl && Array.isArray(rl.runs)) {
      rl.runs.forEach(function (r) { if (r && Array.isArray(r.party)) r.party.forEach(add); });
    }
    if (pl && Array.isArray(pl.keep)) pl.keep.forEach(add);
    var cd = store.get('dqm4.card.v1', null);
    if (cd && Array.isArray(cd.oshi)) cd.oshi.forEach(function (o) { if (o) add(o.n); });
    var rk = store.get('dqm4.rank.v1', null);
    if (rk && Array.isArray(rk.matches)) {
      rk.matches.forEach(function (m) { if (m && Array.isArray(m.opp)) m.opp.forEach(add); });
    }
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a]; });
  }

  window.DQM4 = {
    knownNames: knownNames,
    store: store,
    storageOk: storageOk,
    esc: esc,
    todayStr: todayStr,
    uid: uid,
    twoStep: twoStep,
    font: font,
    fitText: fitText,
    roundRect: roundRect,
    makeCard: makeCard,
    drawPx: drawPx,
    xIntent: xIntent,
    showImage: showImage
  };

  // deferで読み込むので、この時点でページのHTMLはそろっている
  prepareSpoilers();
  setupSpoilerBar();
})();
