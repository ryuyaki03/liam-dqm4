/* いまやることリスト（ネタバレ防止の進み具合と連動） */
(function () {
  'use strict';
  var D = window.DQM4;
  var root = document.getElementById('yarukoto');
  if (!D || !root) return;

  var KEY = 'dqm4.yarukoto.v1';
  var STAGE_NAMES = ['', '1つ目の地方', '2つ目の地方', '3つ目の地方', '4つ目の地方', '5つ目の地方', '最後の地方', 'クリア後'];

  function $(id) { return document.getElementById(id); }
  function clean(d) {
    var c = { done: {}, mine: {} };
    if (!d || typeof d !== 'object') return c;
    if (d.done && typeof d.done === 'object') {
      Object.keys(d.done).slice(0, 500).forEach(function (k) { if (d.done[k] === true && k.length <= 40) c.done[k] = true; });
    }
    if (d.mine && typeof d.mine === 'object') {
      for (var st = 1; st <= 7; st++) {
        var arr = Array.isArray(d.mine[st]) ? d.mine[st] : [];
        c.mine[st] = arr.filter(function (x) { return x && typeof x.t === 'string' && x.t.trim(); }).slice(0, 30).map(function (x) {
          return { id: typeof x.id === 'string' && x.id ? x.id.slice(0, 40) : D.uid(), t: x.t.trim().slice(0, 60), d: !!x.d };
        });
      }
    }
    return c;
  }
  var data = clean(D.store.get(KEY, null));
  for (var s0 = 1; s0 <= 7; s0++) if (!data.mine[s0]) data.mine[s0] = [];
  function save() { D.store.set(KEY, data); }
  if (!D.storageOk()) $('yk-storage').hidden = false;

  function currentStage() {
    var v = parseInt(D.store.get('dqm4.stage', 0), 10) || 0;
    return v >= 0 && v <= 7 ? v : 0;
  }

  /* ---------- 表示 ---------- */
  function renderMine(st) {
    var ul = root.querySelector('[data-yk-mine="' + st + '"]');
    if (!ul) return;
    ul.innerHTML = data.mine[st].map(function (x) {
      return '<li class="yk-item"><label class="check"><input type="checkbox" data-yk-mine-id="' + D.esc(x.id) + '" data-yk-st="' + st + '"' + (x.d ? ' checked' : '') + '><span>' + D.esc(x.t) + '</span></label>' +
        '<button type="button" class="yk-del" data-yk-del="' + D.esc(x.id) + '" data-yk-st="' + st + '" aria-label="「' + D.esc(x.t) + '」を消す">×</button></li>';
    }).join('');
  }
  function renderCounts() {
    for (var st = 1; st <= 7; st++) {
      var sec = root.querySelector('[data-yk-stage="' + st + '"]');
      if (!sec) continue;
      var boxes = sec.querySelectorAll('input[type="checkbox"]');
      var done = Array.prototype.filter.call(boxes, function (b) { return b.checked; }).length;
      var el = root.querySelector('[data-yk-count="' + st + '"]');
      if (el) el.textContent = boxes.length ? done + '/' + boxes.length : '';
      sec.classList.toggle('all-done', boxes.length > 0 && done === boxes.length);
    }
  }
  function renderNow(open) {
    var v = currentStage();
    $('yk-now').innerHTML = v
      ? 'いまの地方：<b>' + STAGE_NAMES[v] + '</b>（ネタバレ防止の設定より）'
      : '<b>ネタバレ防止で進み具合を選ぶと、</b>その地方のリストが最初に開きます。いまは全部の地方を表示しています。';
    Array.prototype.forEach.call(root.querySelectorAll('.yk-sec'), function (sec) {
      var st = +sec.getAttribute('data-yk-stage');
      sec.classList.toggle('current', st === v);
      if (open) sec.open = v ? st === v : st === 1;
    });
  }
  function renderAll(open) {
    // 管理人のおすすめのチェック
    Array.prototype.forEach.call(root.querySelectorAll('[data-yk]'), function (b) {
      b.checked = !!data.done[b.getAttribute('data-yk')];
    });
    for (var st = 1; st <= 7; st++) renderMine(st);
    renderCounts();
    renderNow(open);
  }

  /* ---------- 操作 ---------- */
  root.addEventListener('change', function (e) {
    var el = e.target;
    if (el.hasAttribute('data-yk')) {
      var id = el.getAttribute('data-yk');
      if (el.checked) data.done[id] = true; else delete data.done[id];
    } else if (el.hasAttribute('data-yk-mine-id')) {
      var st = el.getAttribute('data-yk-st');
      data.mine[st].forEach(function (x) { if (x.id === el.getAttribute('data-yk-mine-id')) x.d = el.checked; });
    } else return;
    save();
    renderCounts();
  });
  function addMine(st) {
    var inp = root.querySelector('[data-yk-in="' + st + '"]');
    var v = inp.value.trim().slice(0, 60);
    if (!v) return;
    if (data.mine[st].length >= 30) { inp.value = ''; return; }
    data.mine[st].push({ id: D.uid(), t: v, d: false });
    save();
    inp.value = '';
    renderMine(st);
    renderCounts();
    inp.focus();
  }
  root.addEventListener('click', function (e) {
    var add = e.target.closest ? e.target.closest('[data-yk-add]') : null;
    if (add) { addMine(add.getAttribute('data-yk-add')); return; }
    var del = e.target.closest ? e.target.closest('[data-yk-del]') : null;
    if (del) {
      var st = del.getAttribute('data-yk-st');
      data.mine[st] = data.mine[st].filter(function (x) { return x.id !== del.getAttribute('data-yk-del'); });
      save();
      renderMine(st);
      renderCounts();
    }
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.hasAttribute && e.target.hasAttribute('data-yk-in')) {
      e.preventDefault();
      addMine(e.target.getAttribute('data-yk-in'));
    }
  });
  D.twoStep($('yk-clear'), function () {
    data.done = {};
    for (var st = 1; st <= 7; st++) data.mine[st].forEach(function (x) { x.d = false; });
    save();
    renderAll(false);
  }, '全地方のチェックをはずす？');
  // ネタバレ防止の進み具合を変えたら、その地方を開きなおす
  document.addEventListener('dqm4:stage', function () { renderNow(true); });

  renderAll(true);
})();
