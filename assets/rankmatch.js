/* ランクマッチ戦績メモ */
(function () {
  'use strict';
  var D = window.DQM4;
  var root = document.getElementById('rank');
  if (!D || !root) return;

  var KEY = 'dqm4.rank.v1';
  // ランクは7段階（ビギナー〜レジェンド）。あいだの名前がわかったら書きかえる
  var RANKS = ['えらばない', 'ビギナー', '2段目', '3段目', '4段目', '5段目', '6段目', 'レジェンド'];
  var SPLIT = /[、,，\/／\s]+/;
  var PAGE = 10;
  var shown = PAGE;

  function $(id) { return document.getElementById(id); }

  function cleanMatch(m) {
    if (!m || typeof m !== 'object') return null;
    if (m.r !== 'w' && m.r !== 'l') return null;
    var rank = parseInt(m.rank, 10);
    var opp = Array.isArray(m.opp) ? m.opp : [];
    var seen = {};
    return {
      id: typeof m.id === 'string' && m.id ? m.id.slice(0, 40) : D.uid(),
      date: typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date) ? m.date : D.todayStr(),
      r: m.r,
      party: typeof m.party === 'string' ? m.party.trim().slice(0, 20) : '',
      rank: isNaN(rank) || rank < 0 || rank >= RANKS.length ? 0 : rank,
      opp: opp.filter(function (x) { return typeof x === 'string'; })
        .map(function (x) { return x.trim().slice(0, 20); })
        .filter(function (x) { if (!x || seen[x]) return false; seen[x] = true; return true; })
        .slice(0, 4),
      memo: typeof m.memo === 'string' ? m.memo.trim().slice(0, 200) : '',
      t: typeof m.t === 'number' ? m.t : 0
    };
  }

  function load() {
    var s = D.store.get(KEY, null);
    var arr = s && Array.isArray(s.matches) ? s.matches : [];
    return arr.map(cleanMatch).filter(Boolean).slice(-3000);
  }
  var matches = load();
  function save() { D.store.set(KEY, { v: 1, matches: matches }); }
  if (!D.storageOk()) $('rk-storage').hidden = false;

  function sorted() {
    return matches.slice().sort(function (a, b) {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return a.t - b.t;
    });
  }
  function rate(w, n) { return n ? Math.round(w / n * 100) : 0; }
  function fmtDate(d) {
    var p = d.split('-');
    return p[0] + '/' + parseInt(p[1], 10) + '/' + parseInt(p[2], 10);
  }

  // 集計（勝率・連勝・パーティ別・相手別）
  function summarize(list) {
    var s = { n: list.length, w: 0, cur: 0, best: 0, parties: {}, opp: {}, lastRank: 0, today: { w: 0, l: 0 } };
    var run = 0;
    var today = D.todayStr();
    list.forEach(function (m) {
      var win = m.r === 'w';
      if (win) { s.w++; run++; if (run > s.best) s.best = run; } else run = 0;
      if (m.party) {
        var p = s.parties[m.party] || (s.parties[m.party] = { n: 0, w: 0 });
        p.n++; if (win) p.w++;
      }
      m.opp.forEach(function (o) {
        var x = s.opp[o] || (s.opp[o] = { n: 0, w: 0 });
        x.n++; if (win) x.w++;
      });
      if (m.rank) s.lastRank = m.rank;
      if (m.date === today) { if (win) s.today.w++; else s.today.l++; }
    });
    s.cur = run;
    return s;
  }
  function partyRows(s) {
    return Object.keys(s.parties).map(function (k) { return { k: k, n: s.parties[k].n, w: s.parties[k].w }; })
      .sort(function (a, b) { return b.n - a.n || b.w - a.w; });
  }
  function oppRows(s) {
    return Object.keys(s.opp).map(function (k) { return { k: k, n: s.opp[k].n, w: s.opp[k].w }; });
  }
  // よく当たる順（同じ回数なら、勝率が低い＝手ごわいほうを先に）
  function byOften(a, b) { return b.n - a.n || a.w / a.n - b.w / b.n; }

  /* ---------- 表示 ---------- */
  function render() {
    var list = sorted();
    var s = summarize(list);
    $('rk-rate').textContent = s.n ? rate(s.w, s.n) + '%' : '-';
    $('rk-record').textContent = s.n ? s.w + '勝' + (s.n - s.w) + '敗' : '0戦';
    $('rk-streak').textContent = s.n ? s.cur + '連勝' : '-';
    $('rk-beststreak').textContent = s.n ? s.best + '連勝' : '-';
    var now = [];
    if (s.today.w + s.today.l) now.push('今日：' + s.today.w + '勝' + s.today.l + '敗');
    if (s.lastRank) now.push('いまのランク：' + RANKS[s.lastRank]);
    $('rk-now').textContent = now.join('　');
    $('rk-now').hidden = !now.length;
    $('rk-image').disabled = !s.n;

    // 最近の30戦
    var last = list.slice(-30);
    $('rk-strip').innerHTML = last.length
      ? '<div class="rk-strip" role="img" aria-label="最近' + last.length + '戦の結果。' + last.filter(function (m) { return m.r === 'w'; }).length + '勝">' +
        last.map(function (m) {
          return '<span class="rk-cell ' + (m.r === 'w' ? 'w' : 'l') + '" title="' + D.esc(fmtDate(m.date) + '：' + (m.r === 'w' ? '勝ち' : '負け') + (m.party ? '（' + m.party + '）' : '')) + '">' + (m.r === 'w' ? '勝' : '負') + '</span>';
        }).join('') + '</div><div class="chart-caption"><span>← 古い</span><span>新しい →</span></div>'
      : '<p class="empty">記録すると、ここに勝ち負けが並びます。</p>';

    // パーティごと
    var pr = partyRows(s).slice(0, 8);
    $('rk-parties').innerHTML = pr.length
      ? '<div class="table-scroll"><table class="rk-table"><thead><tr><th>パーティ</th><th>試合</th><th>勝率</th></tr></thead><tbody>' +
        pr.map(function (p) {
          return '<tr><td>' + D.esc(p.k) + '</td><td>' + p.n + '戦（' + p.w + '勝）</td><td><b>' + rate(p.w, p.n) + '%</b></td></tr>';
        }).join('') + '</tbody></table></div>'
      : '<p class="empty">パーティの名前を入れて記録すると、ここにまとまります。</p>';

    // よく当たる相手・苦手な相手
    var or = oppRows(s);
    var often = or.slice().sort(byOften).slice(0, 5);
    $('rk-often').innerHTML = often.length
      ? '<ol>' + often.map(function (o) { return '<li>' + D.esc(o.k) + ' <span class="sub">' + o.n + '回（勝率' + rate(o.w, o.n) + '%）</span></li>'; }).join('') + '</ol>'
      : '<p class="empty">相手のモンスターを入れると、ここに出ます。</p>';
    // 苦手＝3回以上当たって、負け越している（勝率5割未満の）相手。五分の相手は入れない
    var hard = or.filter(function (o) { return o.n >= 3 && o.w * 2 < o.n; })
      .sort(function (a, b) { return a.w / a.n - b.w / b.n || b.n - a.n; }).slice(0, 5);
    $('rk-hard').innerHTML = hard.length
      ? '<ol>' + hard.map(function (o) { return '<li>' + D.esc(o.k) + ' <span class="sub">勝率' + rate(o.w, o.n) + '%（' + o.n + '回）</span></li>'; }).join('') + '</ol>'
      : '<p class="empty">3回以上当たって、負け越している相手がいると、ここに出ます。</p>';

    renderList(list);
    renderChips();
    $('rk-export').value = JSON.stringify({ v: 1, matches: matches });
  }

  function renderList(list) {
    var rev = list.slice().reverse();
    var items = rev.slice(0, shown);
    $('rk-list').innerHTML = items.length ? items.map(function (m) {
      var meta = [];
      if (m.memo) meta.push('メモ：' + D.esc(m.memo));
      var chips = m.opp.map(function (n) { return '<span class="chip">' + D.esc(n) + '</span>'; }).join('');
      return '<li class="run">' +
        '<div><div class="run-head"><span class="date">' + fmtDate(m.date) + '</span>' +
        '<span class="rk-res ' + m.r + '">' + (m.r === 'w' ? '勝ち' : '負け') + '</span>' +
        (m.party ? ' <span class="sub">' + D.esc(m.party) + '</span>' : '') +
        (m.rank ? ' <span class="sub">／' + RANKS[m.rank] + '</span>' : '') + '</div>' +
        (chips ? '<div><span class="sub">相手：</span>' + chips + '</div>' : '') +
        (meta.length ? '<div class="run-meta">' + meta.join('　') + '</div>' : '') +
        '</div>' +
        '<div><button type="button" class="btn small ghost" data-del="' + D.esc(m.id) + '">削除</button></div>' +
        '</li>';
    }).join('') : '<li class="empty">まだ記録がありません。</li>';
    $('rk-more').hidden = rev.length <= shown;
  }

  function topOpp(max) {
    var count = {};
    matches.forEach(function (m) { m.opp.forEach(function (o) { count[o] = (count[o] || 0) + 1; }); });
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }).slice(0, max);
  }
  function renderChips() {
    var names = topOpp(8);
    $('rk-opp-chips').innerHTML = names.length
      ? '<span class="chip-label">前に入れた名前（タップで追加）</span>' + names.map(function (n) {
          return '<button type="button" class="chip-btn" data-opp="' + D.esc(n) + '">' + D.esc(n) + '</button>';
        }).join('')
      : '';
    var parties = Object.keys(matches.reduce(function (o, m) { if (m.party) o[m.party] = 1; return o; }, {}));
    $('rk-party-list').innerHTML = parties.slice(0, 50).map(function (p) { return '<option value="' + D.esc(p) + '"></option>'; }).join('');
  }

  /* ---------- 入力 ---------- */
  $('rk-rank').innerHTML = RANKS.map(function (r, i) { return '<option value="' + i + '">' + r + '</option>'; }).join('');
  $('rk-date').value = D.todayStr();
  // 前の試合のパーティとランクを入れておく（続けて記録しやすいように）
  (function () {
    var list = sorted();
    var last = list[list.length - 1];
    if (last) {
      $('rk-party').value = last.party;
      $('rk-rank').value = String(last.rank);
    }
  })();

  $('rk-form').addEventListener('submit', function (e) { e.preventDefault(); });
  Array.prototype.forEach.call(root.querySelectorAll('[data-res]'), function (btn) {
    btn.addEventListener('click', function () {
      var res = btn.getAttribute('data-res');
      var m = cleanMatch({
        id: D.uid(),
        date: $('rk-date').value || D.todayStr(),
        r: res,
        party: $('rk-party').value,
        rank: $('rk-rank').value,
        opp: $('rk-opp').value.split(SPLIT),
        memo: $('rk-memo').value,
        t: Date.now()
      });
      matches.push(m);
      save();
      $('rk-opp').value = '';
      $('rk-memo').value = '';
      shown = PAGE;
      render();
      var s = summarize(sorted());
      var msg = $('rk-msg');
      if (res === 'w' && s.cur >= 2) {
        msg.textContent = '記録しました（勝ち）。いま' + s.cur + '連勝中！';
        msg.className = 'tool-note good';
      } else {
        msg.textContent = '記録しました（' + (res === 'w' ? '勝ち' : '負け') + '）。通算の勝率は' + rate(s.w, s.n) + '%です。';
        msg.className = 'tool-note';
      }
    });
  });

  root.addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('[data-opp]') : null;
    if (!chip) return;
    var input = $('rk-opp');
    var name = chip.getAttribute('data-opp');
    var list = input.value.split(SPLIT).map(function (x) { return x.trim(); }).filter(Boolean);
    if (list.indexOf(name) === -1 && list.length < 4) list.push(name);
    input.value = list.join('、');
  });

  var delBtn = $('rk-delmode');
  delBtn.addEventListener('click', function () {
    var on = !$('rk-list').classList.contains('deleting');
    $('rk-list').classList.toggle('deleting', on);
    delBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    delBtn.textContent = on ? '消すのをやめる' : '記録を消す';
  });
  $('rk-list').addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-del]') : null;
    if (!btn) return;
    if (btn.getAttribute('data-armed') === '1') {
      var id = btn.getAttribute('data-del');
      matches = matches.filter(function (m) { return m.id !== id; });
      save();
      render();
      return;
    }
    btn.setAttribute('data-armed', '1');
    btn.textContent = 'もう一度押すと削除';
    btn.classList.add('armed');
    setTimeout(function () {
      if (!document.body.contains(btn)) return;
      btn.removeAttribute('data-armed');
      btn.textContent = '削除';
      btn.classList.remove('armed');
    }, 3000);
  });
  $('rk-more').addEventListener('click', function () {
    shown += PAGE;
    renderList(sorted());
  });

  /* ---------- バックアップ ---------- */
  $('rk-copy').addEventListener('click', function () {
    var ta = $('rk-export');
    var msg = $('rk-import-msg');
    function fallback() {
      ta.focus();
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      msg.textContent = ok ? 'コピーしました。' : '文字を選んだ状態にしたので、長押し（右クリック）でコピーしてください。';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(function () { msg.textContent = 'コピーしました。'; }, fallback);
    } else {
      fallback();
    }
  });
  D.twoStep($('rk-import-btn'), function () {
    var msg = $('rk-import-msg');
    var txt = $('rk-import').value.trim();
    if (!txt) { msg.textContent = '貼り付けた文字がありません。'; return; }
    try {
      var obj = JSON.parse(txt);
      var arr = Array.isArray(obj) ? obj : (obj && Array.isArray(obj.matches) ? obj.matches : null);
      if (!arr) throw new Error('format');
      matches = arr.map(cleanMatch).filter(Boolean).slice(-3000);
      save();
      shown = PAGE;
      render();
      $('rk-import').value = '';
      msg.textContent = matches.length + '件の記録を読み込みました。';
    } catch (e) {
      msg.textContent = '読み込めませんでした。バックアップした文字を、そのまま全部貼り付けてください。';
    }
  }, 'もう一度押すと置きかえ');

  /* ---------- 画像にする ---------- */
  $('rk-image').addEventListener('click', function () {
    var list = sorted();
    if (!list.length) return;
    var s = summarize(list);
    var base = D.makeCard('ランクマッチ戦績', { band: '#25335c', bg: '#f1f3f8', frame: '#b9c2d6', accent: '#e0b44c' });
    var ctx = base.ctx;
    ctx.textBaseline = 'alphabetic';
    // 左：勝率
    ctx.fillStyle = '#5c5446';
    ctx.font = D.font(28, 700);
    ctx.fillText('勝率', 60, 140);
    ctx.fillStyle = '#25335c';
    ctx.font = D.font(132, 800);
    var big = String(rate(s.w, s.n));
    ctx.fillText(big, 54, 290);
    var bw = ctx.measureText(big).width;
    ctx.font = D.font(56, 800);
    ctx.fillText('%', 60 + bw, 290);
    ctx.fillStyle = '#26231d';
    ctx.font = D.font(30, 800);
    ctx.fillText(s.w + '勝' + (s.n - s.w) + '敗（' + s.n + '戦）', 60, 346);

    // 右：くわしい成績
    D.roundRect(ctx, 600, 108, 556, 262, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#b9c2d6';
    ctx.stroke();
    var pr = partyRows(s)[0];
    var often = oppRows(s).sort(byOften)[0];
    var rows = [
      ['最高連勝', s.best + '連勝'],
      ['いまのランク', s.lastRank ? RANKS[s.lastRank] : '―'],
      ['よく使うパーティ', pr ? pr.k + '（勝率' + rate(pr.w, pr.n) + '%）' : '―'],
      ['よく当たる相手', often ? often.k + '（' + often.n + '回）' : '―']
    ];
    rows.forEach(function (r, i) {
      var y = 160 + i * 58;
      ctx.fillStyle = '#6f6656';
      ctx.font = D.font(20, 700);
      ctx.fillText(r[0], 628, y);
      ctx.fillStyle = '#26231d';
      ctx.font = D.font(28, 800);
      ctx.fillText(D.fitText(ctx, r[1], 312, 28, 800, 16), 820, y);
    });

    // 下：最近の20戦
    var last = list.slice(-20);
    ctx.fillStyle = '#5c5446';
    ctx.font = D.font(20, 700);
    ctx.fillText('最近の' + last.length + '戦', 60, 432);
    last.forEach(function (m, i) {
      var x = 60 + i * 54;
      D.roundRect(ctx, x, 450, 46, 46, 6);
      ctx.fillStyle = m.r === 'w' ? '#2e6b42' : '#d9d3c5';
      ctx.fill();
      ctx.fillStyle = m.r === 'w' ? '#ffffff' : '#6f6656';
      ctx.font = D.font(22, 800);
      ctx.textAlign = 'center';
      ctx.fillText(m.r === 'w' ? '勝' : '負', x + 23, 481);
      ctx.textAlign = 'left';
    });
    // 並びの向き（Xで見た人にも、いま連勝中か連敗中かが伝わるように）
    var stripEnd = 60 + last.length * 54 - 8;
    ctx.fillStyle = '#7a7160';
    ctx.font = D.font(17, 700);
    if (stripEnd - 60 >= 240) {
      ctx.fillText('← 古い', 60, 522);
      ctx.textAlign = 'right';
      ctx.fillText('新しい →', stripEnd, 522);
      ctx.textAlign = 'left';
    } else {
      ctx.fillText('← 古い　新しい →', 60, 522);
    }

    D.showImage(base.canvas, {
      filename: 'dqm4-rankmatch.png',
      alt: 'ランクマッチの戦績：勝率' + rate(s.w, s.n) + '%、' + s.w + '勝' + (s.n - s.w) + '敗',
      text: 'ランクマッチの戦績：' + s.w + '勝' + (s.n - s.w) + '敗（勝率' + rate(s.w, s.n) + '%）\n#ドラクエモンスターズ4 #DQM4'
    });
  });

  render();
})();
