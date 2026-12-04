/* 四体配合プランナー */
(function () {
  'use strict';
  var D = window.DQM4;
  var root = document.getElementById('planner');
  if (!D || !root) return;

  var KEY = 'dqm4.planner.v1';
  var IDS = ['gA1', 'gA2', 'pA', 'gB1', 'gB2', 'pB', 'child'];
  var NODES = { four: IDS, two: ['pA', 'pB', 'child'] };
  var LABELS = {
    gA1: '祖父母1', gA2: '祖父母2', gB1: '祖父母3', gB2: '祖父母4',
    pA: '親A', pB: '親B', child: '目標のモンスター'
  };

  function blankPlan(n) {
    var nodes = {};
    IDS.forEach(function (id) { nodes[id] = { n: '', d: false }; });
    return { id: D.uid(), name: '計画' + n, mode: 'four', nodes: nodes, memo: '' };
  }

  // 保存データの形をととのえる（古いデータや壊れたデータでも動くように）
  function clean(p, i) {
    var plan = blankPlan(i + 1);
    if (!p || typeof p !== 'object') return plan;
    if (typeof p.id === 'string' && p.id) plan.id = p.id;
    if (typeof p.name === 'string') plan.name = p.name.slice(0, 30);
    plan.mode = p.mode === 'two' ? 'two' : 'four';
    if (typeof p.memo === 'string') plan.memo = p.memo.slice(0, 400);
    IDS.forEach(function (id) {
      var nd = p.nodes && p.nodes[id];
      if (nd && typeof nd === 'object') {
        plan.nodes[id] = { n: typeof nd.n === 'string' ? nd.n.slice(0, 20) : '', d: !!nd.d };
      }
    });
    return plan;
  }

  // keep：手放したくないモンスター（推し）の名前。すべての計画で共通
  var state = { current: null, plans: [], keep: [] };
  var saved = D.store.get(KEY, null);
  if (saved && Array.isArray(saved.plans)) {
    state.plans = saved.plans.slice(0, 50).map(clean);
    state.current = saved.current;
  }
  if (saved && Array.isArray(saved.keep)) {
    saved.keep.forEach(function (k) {
      var v = typeof k === 'string' ? k.trim().slice(0, 20) : '';
      if (v && state.keep.indexOf(v) === -1 && state.keep.length < 30) state.keep.push(v);
    });
  }
  if (!state.plans.length) state.plans = [blankPlan(1)];
  if (!state.plans.some(function (p) { return p.id === state.current; })) state.current = state.plans[0].id;

  if (!D.storageOk()) document.getElementById('pl-storage').hidden = false;

  function $(id) { return document.getElementById(id); }
  var sel = $('pl-select');
  var nameIn = $('pl-name');
  var memoIn = $('pl-memo');
  var tree = $('pl-tree');

  function plan() {
    for (var i = 0; i < state.plans.length; i++) {
      if (state.plans[i].id === state.current) return state.plans[i];
    }
    return state.plans[0];
  }
  function save() { D.store.set(KEY, state); }

  function nameOf(id, fallback) {
    var v = plan().nodes[id].n.trim();
    return v ? '「' + v + '」' : fallback;
  }

  /* ---------- 画面づくり ---------- */
  function slotHtml(id, role) {
    var p = plan();
    var nd = p.nodes[id];
    var chk = role === 'g' ? '用意できた' : role === 'p' ? (p.mode === 'four' ? '作れた' : '用意できた') : '完成！';
    var ph = role === 'c' ? '例：ゴールデンゴーレム' : (role === 'p' && p.mode === 'four' ? '空欄でもOK' : 'モンスター名');
    // 種（祖父母）→ 若葉（親）→ 王冠（目標）のドット絵
    var ico = role === 'g' ? 'px-seed' : (role === 'p' ? 'px-sprout' : 'px-crown');
    // 祖父母と親は、配合すると手元からいなくなる → 推しなら注意を出す
    var keepNote = role === 'c' ? '' : '<span class="keep-note" data-keep-note="' + id + '" hidden>♥ 手放したくない子です</span>';
    return '<div class="slot' + (nd.d ? ' done' : '') + '" data-slot="' + id + '">' +
      '<label class="slot-label" for="in-' + id + '"><svg class="px" aria-hidden="true"><use href="#' + ico + '"/></svg>' + LABELS[id] + '</label>' +
      '<input type="text" id="in-' + id + '" data-node="' + id + '" list="pl-names" maxlength="20" placeholder="' + ph + '" value="' + D.esc(nd.n) + '" autocomplete="off">' +
      '<label class="check"><input type="checkbox" data-check="' + id + '"' + (nd.d ? ' checked' : '') + '><span>' + chk + '</span></label>' +
      keepNote +   // チェックの下に出す（となりの枠とチェックの高さがずれないように）
      '</div>';
  }
  function slotRow(a, b, role) {
    return '<div class="slot-row">' + slotHtml(a, role) + '<span class="op" aria-hidden="true">×</span>' + slotHtml(b, role) + '</div>';
  }
  function arrow() { return '<div class="tree-arrow" aria-hidden="true">↓</div>'; }
  function card(title, body, goal) {
    return '<section class="tree-card' + (goal ? ' goal' : '') + '"><p class="tree-card-title">' + title + '</p>' + body + '</section>';
  }

  function renderTree() {
    var p = plan();
    if (p.mode === 'four') {
      tree.innerHTML = '<div class="tree-grid four">' +
        card('① 親Aを作る', slotRow('gA1', 'gA2', 'g') + arrow() + slotHtml('pA', 'p')) +
        card('② 親Bを作る', slotRow('gB1', 'gB2', 'g') + arrow() + slotHtml('pB', 'p')) +
        card('③ 目標のモンスターを作る', '<p class="parents-line" id="pl-parents"></p>' + arrow() + slotHtml('child', 'c'), true) +
        '</div>';
    } else {
      tree.innerHTML = '<div class="tree-grid two">' +
        card('配合する', slotRow('pA', 'pB', 'p') + arrow() + slotHtml('child', 'c'), true) +
        '</div>';
    }
  }

  function nextSteps(p) {
    var n = p.nodes;
    if (n.child.d) return null;
    var goal = nameOf('child', '目標のモンスター');
    var steps = [];
    function need(ids) {
      return ids.filter(function (id) { return !n[id].d; }).map(function (id) {
        return nameOf(id, LABELS[id]) + 'を用意する（スカウトや配合で）';
      });
    }
    // まだ何も入っていないときは、1行だけ案内する
    var named = NODES[p.mode].some(function (id) { return n[id].n.trim() || n[id].d; });
    if (!named) {
      return [p.mode === 'four'
        ? 'まずは、目標のモンスターと、祖父母にあたる4体の名前を入れる'
        : 'まずは、目標のモンスターと、親にする2体の名前を入れる'];
    }
    if (p.mode === 'four') {
      [['gA1', 'gA2', 'pA', '親A'], ['gB1', 'gB2', 'pB', '親B']].forEach(function (s) {
        if (n[s[2]].d) return;
        if (n[s[0]].d && n[s[1]].d) {
          var made = n[s[2]].n.trim() ? '（' + nameOf(s[2], '') + '）' : '';
          steps.push(nameOf(s[0], LABELS[s[0]]) + 'と' + nameOf(s[1], LABELS[s[1]]) + 'を配合して、' + s[3] + made + 'を作る');
        } else {
          steps = steps.concat(need([s[0], s[1]]));
        }
      });
      if (n.pA.d && n.pB.d) steps.push('親Aと親Bを配合して、' + goal + 'を作る');
    } else {
      if (n.pA.d && n.pB.d) steps.push(nameOf('pA', '親A') + 'と' + nameOf('pB', '親B') + 'を配合して、' + goal + 'を作る');
      else steps = need(['pA', 'pB']);
    }
    if (steps.some(function (s) { return s.indexOf('配合して') !== -1; })) {
      steps.push('配合に使うモンスターは、レベル10以上にしておこう');
    }
    return steps;
  }

  /* ---------- 推しを守る ---------- */
  // その枠のモンスターが、これからの配合で使われる（＝手元からいなくなる）かどうか
  function willBeUsed(p, id) {
    var n = p.nodes;
    if (id === 'child') return false;
    if (p.mode === 'four') {
      if (id === 'gA1' || id === 'gA2') return !n.pA.d;
      if (id === 'gB1' || id === 'gB2') return !n.pB.d;
    }
    return !n.child.d;   // 親A・親B
  }
  function isKept(id, p) {
    var v = p.nodes[id].n.trim();
    return !!v && state.keep.indexOf(v) !== -1 && willBeUsed(p, id);
  }
  function keepHits(p) {
    var hits = [];
    NODES[p.mode].forEach(function (id) {
      if (isKept(id, p)) {
        var v = p.nodes[id].n.trim();
        if (hits.indexOf(v) === -1) hits.push(v);
      }
    });
    return hits;
  }
  function cardOshi() {
    var c = D.store.get('dqm4.card.v1', null);
    if (!c || !Array.isArray(c.oshi)) return [];
    return c.oshi.map(function (o) { return o && typeof o.n === 'string' ? o.n.trim().slice(0, 20) : ''; })
      .filter(function (v) { return v; });
  }
  function renderKeep() {
    $('pl-keep-count').textContent = state.keep.length ? '（' + state.keep.length + '）' : '';
    $('pl-keep-list').innerHTML = state.keep.map(function (k) {
      return '<button type="button" class="chip-btn keep-chip" data-unkeep="' + D.esc(k) + '" aria-label="' + D.esc(k) + 'をリストから外す">♥ ' + D.esc(k) + ' <span aria-hidden="true">×</span></button>';
    }).join('');
    var fromCard = cardOshi().filter(function (v) { return state.keep.indexOf(v) === -1; });
    $('pl-keep-card').hidden = !fromCard.length;
  }
  function addKeep(names) {
    names.forEach(function (v) {
      v = String(v).trim().slice(0, 20);
      if (v && state.keep.indexOf(v) === -1 && state.keep.length < 30) state.keep.push(v);
    });
    save();
    renderKeep();
    updateDerived();
  }

  function isEmpty(p) {
    return !p.memo.trim() && IDS.every(function (id) { return !p.nodes[id].n.trim() && !p.nodes[id].d; });
  }

  // これまでに入れたことのあるモンスター名を入力候補にする
  function renderNames() {
    var dl = $('pl-names');
    if (!dl) return;
    dl.innerHTML = D.knownNames().slice(0, 200).map(function (n) {
      return '<option value="' + D.esc(n) + '"></option>';
    }).join('');
  }

  function countDone(p) {
    return NODES[p.mode].filter(function (id) { return p.nodes[id].d; }).length;
  }

  function updateDerived() {
    var p = plan();
    var ids = NODES[p.mode];
    var done = countDone(p);
    $('pl-progress').textContent = '進み具合：' + ids.length + 'つ中 ' + done + 'つ完了';
    $('pl-bar').style.width = Math.round(done / ids.length * 100) + '%';

    var line = $('pl-parents');
    if (line) {
      line.innerHTML = '<b>親A</b>' + D.esc(nameOf('pA', '')) + '　×　<b>親B</b>' + D.esc(nameOf('pB', ''));
    }
    ids.forEach(function (id) {
      var el = tree.querySelector('[data-slot="' + id + '"]');
      if (el) el.classList.toggle('done', p.nodes[id].d);
      var cb = tree.querySelector('[data-check="' + id + '"]');
      if (cb) cb.checked = p.nodes[id].d;
    });

    $('pl-hint').hidden = !isEmpty(p);

    // 推しが配合に使われる計画なら、お知らせする
    ids.forEach(function (id) {
      var note = tree.querySelector('[data-keep-note="' + id + '"]');
      var kept = isKept(id, p);
      if (note) note.hidden = !kept;
      var el = tree.querySelector('[data-slot="' + id + '"]');
      if (el) el.classList.toggle('keep', kept);
    });
    var hits = keepHits(p);
    var alertBox = $('pl-keep-alert');
    alertBox.hidden = !hits.length;
    alertBox.textContent = hits.length
      ? '♥ ' + hits.map(function (h) { return '「' + h + '」'; }).join('') + 'は、手放したくないモンスターです。この計画で配合すると手元からいなくなるので、同じ種族をもう1体用意しておくと安心です。'
      : '';

    var box = $('pl-next');
    var steps = nextSteps(p);
    if (!steps) {
      box.className = 'next-step complete';
      box.innerHTML = '<span class="next-step-title">完成！</span>' + D.esc(nameOf('child', '目標のモンスター')) +
        'ができました。おつかれさまでした。「画像にしてシェア」で記念に残せます。';
    } else {
      box.className = 'next-step';
      box.innerHTML = '<span class="next-step-title">次にやること</span><ul>' +
        steps.map(function (s) { return '<li>' + D.esc(s) + '</li>'; }).join('') + '</ul>';
    }
  }

  function renderSelect() {
    sel.innerHTML = state.plans.map(function (p) {
      return '<option value="' + D.esc(p.id) + '"' + (p.id === state.current ? ' selected' : '') + '>' +
        D.esc(p.name || '名前なしの計画') + '</option>';
    }).join('');
  }

  function renderAll() {
    var p = plan();
    renderSelect();
    $('pl-switch').hidden = state.plans.length < 2;
    renderNames();
    nameIn.value = p.name;
    memoIn.value = p.memo;
    Array.prototype.forEach.call(root.querySelectorAll('[data-mode]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-mode') === p.mode ? 'true' : 'false');
    });
    renderTree();
    renderKeep();
    updateDerived();
  }

  /* ---------- 操作 ---------- */
  $('pl-keep-add').addEventListener('click', function () {
    var inp = $('pl-keep-in');
    if (!inp.value.trim()) return;
    addKeep([inp.value]);
    inp.value = '';
    inp.focus();
  });
  $('pl-keep-in').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('pl-keep-add').click(); }
  });
  $('pl-keep-list').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-unkeep]') : null;
    if (!b) return;
    var v = b.getAttribute('data-unkeep');
    state.keep = state.keep.filter(function (k) { return k !== v; });
    save();
    renderKeep();
    updateDerived();
  });
  $('pl-keep-card').addEventListener('click', function () {
    addKeep(cardOshi());
  });
  tree.addEventListener('input', function (e) {
    var id = e.target.getAttribute('data-node');
    if (!id) return;
    plan().nodes[id].n = e.target.value.slice(0, 20);
    save();
    updateDerived();
  });

  tree.addEventListener('change', function (e) {
    if (e.target.getAttribute('data-node')) { renderNames(); return; }
    var id = e.target.getAttribute('data-check');
    if (!id) return;
    var p = plan();
    var on = e.target.checked;
    p.nodes[id].d = on;
    // 配合に使ったモンスターにも自動でチェックを入れる
    if (on && p.mode === 'four') {
      if (id === 'pA') { p.nodes.gA1.d = true; p.nodes.gA2.d = true; }
      if (id === 'pB') { p.nodes.gB1.d = true; p.nodes.gB2.d = true; }
      if (id === 'child') IDS.forEach(function (k) { p.nodes[k].d = true; });
    }
    if (on && p.mode === 'two' && id === 'child') { p.nodes.pA.d = true; p.nodes.pB.d = true; }
    save();
    updateDerived();
  });

  sel.addEventListener('change', function () {
    state.current = sel.value;
    save();
    renderAll();
  });

  nameIn.addEventListener('input', function () {
    plan().name = nameIn.value.slice(0, 30);
    save();
    renderSelect();
  });

  memoIn.addEventListener('input', function () {
    plan().memo = memoIn.value.slice(0, 400);
    save();
  });

  Array.prototype.forEach.call(root.querySelectorAll('[data-mode]'), function (b) {
    b.addEventListener('click', function () {
      plan().mode = b.getAttribute('data-mode') === 'two' ? 'two' : 'four';
      save();
      renderAll();
    });
  });

  $('pl-new').addEventListener('click', function () {
    if (state.plans.length >= 50) return;
    var p = blankPlan(state.plans.length + 1);
    state.plans.push(p);
    state.current = p.id;
    save();
    renderAll();
    nameIn.focus();
    nameIn.select();
  });

  // いまの計画が空なら、そこに例を入れる（空でなければ新しい計画として足す）
  $('pl-example').addEventListener('click', function () {
    var p = isEmpty(plan()) ? plan() : null;
    if (!p) {
      p = blankPlan(state.plans.length + 1);
      if (state.plans.length >= 50) state.plans.pop();
      state.plans.push(p);
    }
    p.mode = 'four';
    p.name = 'ゴールデンゴーレムを作る（例）';
    p.nodes.gA1.n = 'ようがんまじん';
    p.nodes.gA2.n = 'ひょうがまじん';
    p.nodes.gB1.n = 'ゴーレム';
    p.nodes.gB2.n = 'シーゴーレム';
    p.nodes.child.n = 'ゴールデンゴーレム';
    p.memo = 'ファミ通で紹介された四体配合の例。両親の種族は何でもいい。';
    state.current = p.id;
    save();
    renderAll();
  });

  /* ---------- リンクで計画をやりとりする ---------- */
  // 形：planner.html#mode=four&name=…&gA1=…&gA2=…&gB1=…&gB2=…&child=…&memo=…
  // （2体なら mode=two と pA・pB・child）。「#」より後ろはサーバーに送られない
  function readLink() {
    var h = location.hash.replace(/^#/, '');
    if (!h || h.indexOf('=') === -1 || !window.URLSearchParams) return null;
    var q;
    try { q = new URLSearchParams(h); } catch (e) { return null; }
    var mode = q.get('mode') === 'two' ? 'two' : 'four';
    var nodes = {};
    var any = false;
    IDS.forEach(function (id) {
      var v = NODES[mode].indexOf(id) !== -1 ? (q.get(id) || '').trim().slice(0, 20) : '';
      nodes[id] = v;
      if (v) any = true;
    });
    if (!any) return null;
    var name = (q.get('name') || '').trim().slice(0, 30);
    if (!name && nodes.child) name = (nodes.child + 'を作る').slice(0, 30);
    return { mode: mode, nodes: nodes, name: name, memo: (q.get('memo') || '').trim().slice(0, 400) };
  }

  function showNotice(text, warn) {
    var el = $('pl-notice');
    el.textContent = text;
    el.className = 'tool-notice' + (warn ? ' warn' : '');
    el.hidden = false;
  }

  function importLink() {
    var got = readLink();
    if (!got) return;
    // URLの「#」から後ろを消す（ページを再読みこみしても、同じ計画が増えないように）
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    var same = state.plans.filter(function (p) {
      return p.mode === got.mode && NODES[got.mode].every(function (id) { return p.nodes[id].n.trim() === got.nodes[id]; });
    })[0];
    if (same) {
      state.current = same.id;
      showNotice('同じ組み合わせの計画がもうあったので、それを開きました。');
      save();
      return;
    }
    var p = isEmpty(plan()) ? plan() : null;
    if (!p) {
      if (state.plans.length >= 50) {
        showNotice('計画が50個あるので、これ以上は増やせません。いらない計画を削除してから、もう一度リンクを開いてください。', true);
        return;
      }
      p = blankPlan(state.plans.length + 1);
      state.plans.push(p);
    }
    p.mode = got.mode;
    if (got.name) p.name = got.name;
    IDS.forEach(function (id) { p.nodes[id] = { n: got.nodes[id], d: false }; });
    p.memo = got.memo;
    state.current = p.id;
    save();
    showNotice('リンクの組み合わせを、計画に入れました。用意できたものから、チェックしていきましょう。');
  }

  $('pl-link').addEventListener('click', function () {
    var p = plan();
    var msg = $('pl-link-msg');
    var q = new URLSearchParams();
    q.set('mode', p.mode);
    var any = false;
    if (p.name.trim()) q.set('name', p.name.trim());
    NODES[p.mode].forEach(function (id) {
      var v = p.nodes[id].n.trim();
      if (v) { q.set(id, v); any = true; }
    });
    if (!any) {
      msg.className = 'tool-note';
      msg.textContent = 'モンスターの名前を入れてから使ってください。';
      return;
    }
    if (p.memo.trim()) q.set('memo', p.memo.trim());
    var url = location.href.split('#')[0] + '#' + q.toString();
    function fallback() {
      msg.className = 'tool-note';
      msg.innerHTML = 'コピーできなかったので、下のURLを長押し（右クリック）してコピーしてください。' +
        '<input type="text" class="link-box" readonly aria-label="この計画のURL" value="' + D.esc(url) + '">';
      var box = msg.querySelector('input');
      box.focus();
      box.select();
    }
    function done() {
      msg.className = 'tool-note good';
      msg.textContent = 'この計画のURLをコピーしました。開くと、同じ組み合わせが計画に入ります（チェックの状態は入りません）。';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else {
      fallback();
    }
  });

  D.twoStep($('pl-delete'), function () {
    state.plans = state.plans.filter(function (p) { return p.id !== state.current; });
    if (!state.plans.length) state.plans = [blankPlan(1)];
    state.current = state.plans[0].id;
    save();
    renderAll();
  }, 'もう一度押すと削除');

  /* ---------- 画像にする ---------- */
  function drawCheck(ctx, x, y) {
    ctx.fillStyle = '#2e6b42';
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x - 1.5, y + 5);
    ctx.lineTo(x + 6.5, y - 5);
    ctx.stroke();
  }

  function drawNode(ctx, p, id, cx, y, w) {
    var nd = p.nodes[id];
    var goal = id === 'child';
    var h = goal ? 90 : 74;
    var x = cx - w / 2;
    D.roundRect(ctx, x, y, w, h, 6);
    ctx.fillStyle = goal ? '#fff8e6' : (nd.d ? '#e7efe3' : '#ffffff');
    ctx.fill();
    ctx.lineWidth = goal ? 5 : (nd.d ? 3 : 2);
    ctx.strokeStyle = goal ? '#c48b1c' : (nd.d ? '#2e6b42' : '#c4b398');
    if (!goal && !nd.d && ctx.setLineDash) ctx.setLineDash([8, 6]);
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);
    // 枠の名前の左に、種（祖父母）・若葉（親）・王冠（目標）のドット絵
    var lbl = goal ? '目標' : LABELS[id];
    var ico = goal ? 'px-crown' : (id === 'pA' || id === 'pB' ? 'px-sprout' : 'px-seed');
    ctx.font = D.font(goal ? 18 : 16, 800);
    var lx = Math.round(cx - (16 + 6 + ctx.measureText(lbl).width) / 2);
    D.drawPx(ctx, ico, lx, y + (goal ? 10 : 11), 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = goal ? '#8a5e08' : '#6e452a';
    ctx.fillText(lbl, lx + 22, y + 25);
    ctx.textAlign = 'center';
    var name = nd.n.trim();
    var empty = (id === 'pA' || id === 'pB') && p.mode === 'four' ? '種族は自由' : '（未定）';
    ctx.fillStyle = name ? '#26231d' : '#8f8572';
    var t = D.fitText(ctx, name || empty, w - 44, goal ? 34 : 28, 800, 16);
    ctx.fillText(t, cx, y + (goal ? 70 : 59));
    ctx.textAlign = 'left';
    if (nd.d) drawCheck(ctx, x + w - 16, y + 16);
  }

  function line(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
  }

  function times(ctx, x, y) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6e452a';
    ctx.font = D.font(24, 800);
    ctx.fillText('×', x, y);
    ctx.textAlign = 'left';
  }

  $('pl-image').addEventListener('click', function () {
    var p = plan();
    var ids = NODES[p.mode];
    var done = countDone(p);
    var complete = p.nodes.child.d;
    var c = D.makeCard(p.mode === 'four' ? '四体配合プランナー' : '配合プランナー', complete ? { band: '#5a3e0c' } : null);
    var ctx = c.ctx;

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#26231d';
    var title = D.fitText(ctx, p.name || '配合の計画', 840, 36, 800, 22);
    ctx.fillText(title, 44, 136);

    // 進み具合
    D.roundRect(ctx, 936, 100, 220, 46, 4);
    ctx.fillStyle = complete ? '#c48b1c' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = complete ? '#9c6c10' : '#c4b398';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = complete ? '#1f1604' : '#1f4d2f';
    ctx.font = D.font(22, 800);
    ctx.fillText(complete ? '完成！' : '進み具合 ' + done + ' / ' + ids.length, 1046, 131);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#a8957a';
    ctx.lineWidth = 3;
    if (p.mode === 'four') {
      line(ctx, [165, 254, 165, 286, 435, 286, 435, 254]);
      line(ctx, [300, 286, 300, 318]);
      line(ctx, [765, 254, 765, 286, 1035, 286, 1035, 254]);
      line(ctx, [900, 286, 900, 318]);
      line(ctx, [300, 392, 300, 424, 900, 424, 900, 392]);
      line(ctx, [600, 424, 600, 456]);
      drawNode(ctx, p, 'gA1', 165, 180, 232);
      drawNode(ctx, p, 'gA2', 435, 180, 232);
      drawNode(ctx, p, 'gB1', 765, 180, 232);
      drawNode(ctx, p, 'gB2', 1035, 180, 232);
      times(ctx, 300, 227);
      times(ctx, 900, 227);
      drawNode(ctx, p, 'pA', 300, 318, 300);
      drawNode(ctx, p, 'pB', 900, 318, 300);
      times(ctx, 600, 366);
      drawNode(ctx, p, 'child', 600, 456, 380);
    } else {
      line(ctx, [360, 304, 360, 342, 840, 342, 840, 304]);
      line(ctx, [600, 342, 600, 390]);
      drawNode(ctx, p, 'pA', 360, 230, 360);
      drawNode(ctx, p, 'pB', 840, 230, 360);
      times(ctx, 600, 278);
      drawNode(ctx, p, 'child', 600, 390, 420);
    }

    var goal = p.nodes.child.n.trim() || 'モンスター';
    var kind = p.mode === 'four' ? '四体配合' : '配合';
    var text = complete
      ? '【DQM4】' + kind + 'で' + goal + 'が完成しました！'
      : '【DQM4】' + kind + 'で' + goal + 'を作る計画（' + done + '/' + ids.length + '）';
    D.showImage(c.canvas, {
      filename: 'dqm4-haigou-plan.png',
      alt: p.name + 'の配合の計画',
      text: text + '\n#ドラクエモンスターズ4 #DQM4'
    });
  });

  importLink();
  renderAll();
  // プランナーを開いたまま、同じタブにリンクを貼って開いたとき（ページは読みこみ直されない）
  window.addEventListener('hashchange', function () {
    if (!readLink()) return;
    importLink();
    renderAll();
  });
})();
