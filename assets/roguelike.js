/* 真モンスターマスターへの道 戦績メモ */
(function () {
  'use strict';
  var D = window.DQM4;
  var root = document.getElementById('rogue');
  if (!D || !root) return;

  var KEY = 'dqm4.rogue.v1';
  var MAX = 50;
  var ENDS = { wipe: '全滅', retire: 'リタイア', turns: '50ターン経過', clear: '勝ち抜き' };
  var SPLIT = /[、,，\/／\s]+/;
  var PAGE = 10;
  var shown = PAGE;

  function $(id) { return document.getElementById(id); }

  // 1回分の記録の形をととのえる（読み込んだデータが壊れていても動くように）
  function cleanRun(r) {
    if (!r || typeof r !== 'object') return null;
    var wins = parseInt(r.wins, 10);
    if (isNaN(wins)) return null;
    wins = Math.max(0, Math.min(MAX, wins));
    var end = ENDS.hasOwnProperty(r.end) ? r.end : 'wipe';
    if (wins === MAX) end = 'clear';
    if (end === 'clear') wins = MAX;
    var party = Array.isArray(r.party) ? r.party : [];
    return {
      id: typeof r.id === 'string' && r.id ? r.id.slice(0, 40) : D.uid(),
      date: typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : D.todayStr(),
      wins: wins,
      end: end,
      lost: typeof r.lost === 'string' ? r.lost.trim().slice(0, 40) : '',
      party: party.filter(function (x) { return typeof x === 'string'; })
        .map(function (x) { return x.trim().slice(0, 20); })
        .filter(Boolean).slice(0, 8),
      memo: typeof r.memo === 'string' ? r.memo.trim().slice(0, 200) : '',
      t: typeof r.t === 'number' ? r.t : 0
    };
  }

  function load() {
    var s = D.store.get(KEY, null);
    var arr = s && Array.isArray(s.runs) ? s.runs : [];
    return arr.map(cleanRun).filter(Boolean).slice(-2000);
  }
  var runs = load();
  function save() { D.store.set(KEY, { v: 1, runs: runs }); }

  if (!D.storageOk()) $('rl-storage').hidden = false;

  // 日付順（同じ日なら記録した順）
  function sortedRuns() {
    return runs.slice().sort(function (a, b) {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return a.t - b.t;
    });
  }

  function bestOf(list) {
    var b = null;
    list.forEach(function (r) {
      if (!b || r.wins > b.wins || (r.wins === b.wins && r.date >= b.date)) b = r;
    });
    return b;
  }

  function winsText(w) { return w === MAX ? '50勝' : w + '連勝'; }
  function fmtDate(d) {
    var p = d.split('-');
    return p[0] + '/' + parseInt(p[1], 10) + '/' + parseInt(p[2], 10);
  }

  /* ---------- 表示 ---------- */
  function renderStats(sorted) {
    var n = sorted.length;
    var best = bestOf(sorted);
    var sum = 0;
    var clears = 0;
    sorted.forEach(function (r) { sum += r.wins; if (r.end === 'clear') clears++; });
    $('st-best').textContent = best ? winsText(best.wins) : '-';
    $('st-count').textContent = n + '回';
    $('st-avg').textContent = n ? (sum / n).toFixed(1) : '-';
    $('st-clear').textContent = clears + '回';
    var bw = best ? best.wins : -1;
    $('rl-badges').innerHTML = [10, 20, 50].map(function (m) {
      var on = bw >= m;
      return '<span class="badge' + (on ? ' on' : '') + '">' + (m === MAX ? '50勝 勝ち抜き' : m + '連勝') + (on ? ' 達成' : '') + '</span>';
    }).join('');
    $('rl-image').disabled = !n;
  }

  function renderChart(sorted) {
    var wrap = $('rl-chart-wrap');
    var last = sorted.slice(-20);
    if (!last.length) {
      wrap.innerHTML = '<p class="empty">記録すると、ここに連勝数のグラフが出ます。</p>';
      return;
    }
    var ws = last.map(function (r) { return r.wins; });
    var bw = Math.max.apply(null, ws);
    var bi = ws.lastIndexOf(bw);
    var marks = [10, 20].map(function (m) {
      return '<div class="mark" style="bottom:' + (m / MAX * 100) + '%"><span>' + m + '連勝</span></div>';
    }).join('');
    var bars = last.map(function (r, i) {
      var h = Math.max(2, r.wins / MAX * 100);
      var cls = 'bar' + (r.end === 'clear' ? ' clear' : (i === bi ? ' best' : ''));
      var label = (i === bi || i === last.length - 1) ? '<span class="bar-label">' + r.wins + '</span>' : '';
      return '<div class="' + cls + '" style="height:' + h + '%" title="' + D.esc(fmtDate(r.date) + '：' + winsText(r.wins)) + '">' + label + '</div>';
    }).join('');
    wrap.innerHTML = '<div class="chart" role="img" aria-label="最近' + last.length + '回の連勝数のグラフ。この中での最高は' + D.esc(winsText(bw)) + '">' +
      marks + bars + '</div><div class="chart-caption"><span>← 古い</span><span>新しい →</span></div>';
  }

  function renderRanks(sorted) {
    var lostCount = {};
    sorted.forEach(function (r) { if (r.lost) lostCount[r.lost] = (lostCount[r.lost] || 0) + 1; });
    var lost = Object.keys(lostCount).map(function (k) { return [k, lostCount[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
    $('rl-lostrank').innerHTML = lost.length
      ? '<ol>' + lost.map(function (x) { return '<li>' + D.esc(x[0]) + ' <span class="sub">' + x[1] + '回</span></li>'; }).join('') + '</ol>'
      : '<p class="empty">負けた相手を記録すると、ここに出ます。</p>';

    var mon = {};
    sorted.forEach(function (r) {
      var seen = {};
      r.party.forEach(function (name) {
        if (seen[name]) return;
        seen[name] = true;
        if (!mon[name]) mon[name] = { c: 0, s: 0 };
        mon[name].c++;
        mon[name].s += r.wins;
      });
    });
    var good = Object.keys(mon).filter(function (k) { return mon[k].c >= 2; })
      .map(function (k) { return { k: k, c: mon[k].c, a: mon[k].s / mon[k].c }; })
      .sort(function (a, b) { return b.a - a.a || b.c - a.c; }).slice(0, 5);
    $('rl-goodrank').innerHTML = good.length
      ? '<ol>' + good.map(function (x) {
          return '<li>' + D.esc(x.k) + ' <span class="sub">平均' + x.a.toFixed(1) + '連勝（' + x.c + '回使用）</span></li>';
        }).join('') + '</ol>'
      : '<p class="empty">同じモンスターを2回以上使うと、ここに出ます。</p>';
  }

  function renderList(sorted) {
    var rev = sorted.slice().reverse();
    var list = rev.slice(0, shown);
    $('rl-list').innerHTML = list.length ? list.map(function (r) {
      var meta = [];
      if (r.lost) meta.push('負けた相手：' + D.esc(r.lost));
      if (r.memo) meta.push('メモ：' + D.esc(r.memo));
      var chips = r.party.map(function (n) { return '<span class="chip">' + D.esc(n) + '</span>'; }).join('');
      return '<li class="run">' +
        '<div><div class="run-head"><span class="date">' + fmtDate(r.date) + '</span>' +
        (r.end === 'clear' ? '50勝 勝ち抜き！' : r.wins + '連勝 <span class="sub">（' + ENDS[r.end] + '）</span>') +
        '</div>' +
        (meta.length ? '<div class="run-meta">' + meta.join('　') + '</div>' : '') +
        (chips ? '<div>' + chips + '</div>' : '') +
        '</div>' +
        '<div><button type="button" class="btn small ghost" data-del="' + D.esc(r.id) + '">削除</button></div>' +
        '</li>';
    }).join('') : '<li class="empty">まだ記録がありません。</li>';
    $('rl-more').hidden = rev.length <= shown;
  }

  function renderExport() {
    $('rl-export').value = JSON.stringify({ v: 1, runs: runs });
  }

  // 過去の入力から、ワンタップで入れられる候補を作る
  function topNames(list, pick, max) {
    var count = {};
    list.forEach(function (r) {
      pick(r).forEach(function (n) { if (n) count[n] = (count[n] || 0) + 1; });
    });
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }).slice(0, max);
  }

  function renderChips() {
    var party = topNames(runs, function (r) { return r.party; }, 8);
    var lost = topNames(runs, function (r) { return r.lost ? [r.lost] : []; }, 5);
    function chips(names, kind) {
      if (!names.length) return '';
      return '<span class="chip-label">前に入れた名前（タップで追加）</span>' + names.map(function (n) {
        return '<button type="button" class="chip-btn" data-chip="' + kind + '" data-name="' + D.esc(n) + '">' + D.esc(n) + '</button>';
      }).join('');
    }
    $('rl-party-chips').innerHTML = chips(party, 'party');
    $('rl-lost-chips').innerHTML = chips(lost, 'lost');
  }

  function render() {
    var sorted = sortedRuns();
    renderChips();
    renderStats(sorted);
    renderChart(sorted);
    renderRanks(sorted);
    renderList(sorted);
    renderExport();
  }

  /* ---------- 入力 ---------- */
  var winsIn = $('rl-wins');
  var endIn = $('rl-end');
  $('rl-date').value = D.todayStr();

  endIn.addEventListener('change', function () {
    if (endIn.value === 'clear') winsIn.value = MAX;
  });
  winsIn.addEventListener('input', function () {
    var w = parseInt(winsIn.value, 10);
    if (w === MAX) endIn.value = 'clear';
    else if (endIn.value === 'clear') endIn.value = 'wipe';
  });

  $('rl-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('rl-error');
    var msg = $('rl-msg');
    var raw = String(winsIn.value).trim();
    var w = parseInt(raw, 10);
    if (!/^\d+$/.test(raw) || w < 0 || w > MAX) {
      err.textContent = '連勝数は0〜50の数字で入れてください。';
      err.hidden = false;
      winsIn.focus();
      return;
    }
    err.hidden = true;
    var before = bestOf(runs);
    var r = cleanRun({
      id: D.uid(),
      date: $('rl-date').value || D.todayStr(),
      wins: w,
      end: endIn.value,
      lost: $('rl-lost').value,
      party: $('rl-party').value.split(SPLIT),
      memo: $('rl-memo').value,
      t: Date.now()
    });
    runs.push(r);
    save();
    winsIn.value = '';
    endIn.value = 'wipe';
    $('rl-lost').value = '';
    $('rl-party').value = '';
    $('rl-memo').value = '';
    shown = PAGE;
    render();
    if (before && r.wins > before.wins) {
      msg.textContent = '自己ベスト更新！ ' + winsText(r.wins) + 'です。';
      msg.className = 'tool-note good';
    } else {
      msg.textContent = '記録しました（' + winsText(r.wins) + '）。';
      msg.className = 'tool-note';
    }
  });

  root.addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('[data-chip]') : null;
    if (!chip) return;
    var name = chip.getAttribute('data-name');
    if (chip.getAttribute('data-chip') === 'lost') {
      $('rl-lost').value = name;
      return;
    }
    var input = $('rl-party');
    var list = input.value.split(SPLIT).map(function (x) { return x.trim(); }).filter(Boolean);
    if (list.indexOf(name) === -1 && list.length < 8) list.push(name);
    input.value = list.join('、');
  });

  var delBtn = $('rl-delmode');
  delBtn.addEventListener('click', function () {
    var on = !$('rl-list').classList.contains('deleting');
    $('rl-list').classList.toggle('deleting', on);
    delBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    delBtn.textContent = on ? '消すのをやめる' : '記録を消す';
  });

  $('rl-list').addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-del]') : null;
    if (!btn) return;
    if (btn.getAttribute('data-armed') === '1') {
      var id = btn.getAttribute('data-del');
      runs = runs.filter(function (r) { return r.id !== id; });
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

  $('rl-more').addEventListener('click', function () {
    shown += PAGE;
    renderList(sortedRuns());
  });

  /* ---------- バックアップ ---------- */
  $('rl-copy').addEventListener('click', function () {
    var ta = $('rl-export');
    var msg = $('rl-import-msg');
    function fallback() {
      ta.focus();
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      msg.textContent = ok ? 'コピーしました。' : '文字を選んだ状態にしたので、長押し（右クリック）でコピーしてください。';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(function () {
        msg.textContent = 'コピーしました。';
      }, fallback);
    } else {
      fallback();
    }
  });

  D.twoStep($('rl-import-btn'), function () {
    var msg = $('rl-import-msg');
    var txt = $('rl-import').value.trim();
    if (!txt) { msg.textContent = '貼り付けた文字がありません。'; return; }
    try {
      var obj = JSON.parse(txt);
      var arr = Array.isArray(obj) ? obj : (obj && Array.isArray(obj.runs) ? obj.runs : null);
      if (!arr) throw new Error('format');
      runs = arr.map(cleanRun).filter(Boolean).slice(-2000);
      save();
      shown = PAGE;
      render();
      $('rl-import').value = '';
      msg.textContent = runs.length + '件の記録を読み込みました。';
    } catch (e) {
      msg.textContent = '読み込めませんでした。バックアップした文字を、そのまま全部貼り付けてください。';
    }
  }, 'もう一度押すと置きかえ');

  /* ---------- 画像にする ---------- */
  // 画像に入れる称号。上から順に、最初に当てはまったものになる
  function titleOf(sorted, best, clears) {
    if (clears > 0) return '真モンスターマスター';
    if (best.wins >= 20) return '20連勝の壁を突破';
    var fav = topNames(sorted, function (r) { return r.party; }, 1)[0];
    if (fav) {
      var favCount = sorted.filter(function (r) { return r.party.indexOf(fav) !== -1; }).length;
      if (favCount >= 5) return fav + '一筋';
    }
    var turns = sorted.filter(function (r) { return r.end === 'turns'; }).length;
    if (turns >= 2) return '粘りの長期戦マスター';
    if (sorted.length >= 10) return '不屈のチャレンジャー';
    if (best.wins >= 10) return '10連勝突破';
    return '新たな挑戦者';
  }

  $('rl-image').addEventListener('click', function () {
    var sorted = sortedRuns();
    if (!sorted.length) return;
    var best = bestOf(sorted);
    var n = sorted.length;
    var sum = 0;
    var clears = 0;
    sorted.forEach(function (r) { sum += r.wins; if (r.end === 'clear') clears++; });

    var tier = best.end === 'clear' ? 3 : (best.wins >= 20 ? 2 : (best.wins >= 10 ? 1 : 0));
    var c = D.makeCard('真モンスターマスターへの道', tier === 3 ? { band: '#5a3e0c' } : null);
    var ctx = c.ctx;
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = '#5c5446';
    ctx.font = D.font(28, 700);
    ctx.fillText('自己ベスト', 60, 140);

    // 称号（記録から自動で決まる、遊びのバッジ）
    var title = titleOf(sorted, best, clears);
    ctx.font = D.font(20, 800);
    var tText = D.fitText(ctx, '称号：' + title, 440, 20, 800, 16);
    var tW = Math.ceil(ctx.measureText(tText).width) + 28;
    D.roundRect(ctx, 224, 111, tW, 36, 4);
    ctx.fillStyle = tier >= 2 ? '#6e452a' : '#2e6b42';
    ctx.fill();
    ctx.fillStyle = '#fffdf8';
    ctx.fillText(tText, 238, 136);

    // 数字と「連勝」をひとつの板にのせる（10連勝以上で板を敷き、20連勝以上は金色）
    var big = String(best.wins);
    var unit = best.end === 'clear' ? '勝 勝ち抜き！' : '連勝';
    ctx.font = D.font(150, 800);
    var bwid = ctx.measureText(big).width;
    ctx.font = D.font(52, 800);
    var uwid = ctx.measureText(unit).width;
    var x0 = tier >= 1 ? 62 : 52;
    if (tier >= 1) {
      D.roundRect(ctx, 40, 160, (x0 - 40) + bwid + 14 + uwid + 26, 170, 6);
      ctx.fillStyle = tier >= 2 ? '#fbe7b0' : '#ece4d1';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = tier >= 2 ? '#c48b1c' : '#cdbd9c';
      ctx.stroke();
    }
    ctx.fillStyle = tier >= 2 ? '#8a5e08' : (tier === 1 ? '#1f4d2f' : '#26231d');
    ctx.font = D.font(150, 800);
    ctx.fillText(big, x0, 310);
    ctx.font = D.font(52, 800);
    ctx.fillText(unit, x0 + bwid + 14, 310);

    ctx.fillStyle = '#6f6656';
    ctx.font = D.font(22, 400);
    ctx.fillText('記録した日　' + fmtDate(best.date), 60, 364);

    // バッジ
    var bx = 60;
    [10, 20, 50].forEach(function (m) {
      var on = best.wins >= m;
      var label = m === MAX ? '50勝 勝ち抜き' : m + '連勝';
      ctx.font = D.font(20, 700);
      var w = ctx.measureText(label).width + 36;
      D.roundRect(ctx, bx, 384, w, 40, 4);
      ctx.fillStyle = on ? '#fbf1d9' : '#ebe3d2';
      ctx.fill();
      if (on) { ctx.lineWidth = 2; ctx.strokeStyle = '#c48b1c'; ctx.stroke(); }
      ctx.fillStyle = on ? '#6f4f08' : '#958b78';
      ctx.fillText(label, bx + 18, 411);
      bx += w + 10;
    });

    // 右側の成績
    D.roundRect(ctx, 716, 108, 440, 316, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#c4b398';
    ctx.stroke();
    var rows = [
      ['挑戦した回数', n + '回'],
      ['平均の連勝数', (sum / n).toFixed(1)],
      ['勝ち抜いた回数', clears + '回'],
      ['いちばん最近', fmtDate(sorted[n - 1].date)]
    ];
    rows.forEach(function (row, i) {
      var y = 176 + i * 70;
      ctx.fillStyle = '#5d584e';
      ctx.font = D.font(22, 400);
      ctx.fillText(row[0], 750, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#2a2823';
      ctx.font = D.font(30, 800);
      ctx.fillText(row[1], 1134, y);
      ctx.textAlign = 'left';
      if (i < rows.length - 1) {
        ctx.fillStyle = '#efe9dd';
        ctx.fillRect(750, y + 24, 384, 2);
      }
    });

    // そのときのパーティ
    ctx.fillStyle = '#5d584e';
    ctx.font = D.font(22, 700);
    ctx.fillText('自己ベストのときのパーティ', 60, 482);
    var px = 60;
    var names = best.party.length ? best.party : ['（記録なし）'];
    for (var i = 0; i < names.length; i++) {
      ctx.font = D.font(22, 700);
      var t = D.fitText(ctx, names[i], 300, 22, 700, 16);
      var w = ctx.measureText(t).width + 32;
      if (px + w > 1164) {
        ctx.fillStyle = '#7a7466';
        ctx.fillText('…', px, 534);
        break;
      }
      D.roundRect(ctx, px, 500, w, 46, 4);
      ctx.fillStyle = '#f3e9dc';
      ctx.fill();
      ctx.fillStyle = '#6b4a33';
      ctx.fillText(t, px + 16, 531);
      px += w + 10;
    }

    var text = '【DQM4】真モンスターマスターへの道の自己ベストは' +
      (best.end === 'clear' ? '50勝 勝ち抜き' : best.wins + '連勝') + '！（挑戦' + n + '回）';
    D.showImage(c.canvas, {
      filename: 'dqm4-shin-monster-master.png',
      alt: '真モンスターマスターへの道の自己ベスト ' + winsText(best.wins),
      text: text + '\n#ドラクエモンスターズ4 #DQM4'
    });
  });

  render();
})();
