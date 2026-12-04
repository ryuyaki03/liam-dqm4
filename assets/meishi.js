/* マスター名刺メーカー */
(function () {
  'use strict';
  var D = window.DQM4;
  var root = document.getElementById('meishi');
  if (!D || !root) return;

  var KEY = 'dqm4.card.v1';
  // 進み具合（ネタバレ防止と同じ番号。名刺には地方名を出さない）
  var STAGE_OPTS = ['ないしょ', '1つ目の地方（カレキ地方）', '2つ目の地方', '3つ目の地方', '4つ目の地方', '5つ目の地方', '最後の地方', 'クリア後'];
  var STAGE_CARD = ['', '1つ目の地方', '2つ目の地方', '3つ目の地方', '4つ目の地方', '5つ目の地方', '最後の地方', 'クリア後'];
  // ランクマッチは7段階（ビギナー〜レジェンド）。あいだの名前がわかったら書きかえる
  var RANKS = ['ないしょ・まだ', 'ビギナー', '2段目', '3段目', '4段目', '5段目', '6段目', 'レジェンド'];
  var HW = ['ないしょ', 'Nintendo Switch 2', 'Nintendo Switch', 'PS5', 'Xbox Series X|S', 'Steam', 'Windows'];
  // [値, 選ぶ欄に出す短い名前（スマホで欄が狭いため）, 名刺に描く名前]
  var KEI = [
    ['', '系統', ''], ['slime', 'スライム', 'スライム系'], ['dragon', 'ドラゴン', 'ドラゴン系'], ['nature', '自然', '自然系'],
    ['beast', '魔獣', '魔獣系'], ['material', '物質', '物質系'], ['devil', '悪魔', '悪魔系'], ['zombie', 'ゾンビ', 'ゾンビ系'],
    ['hatena', '？？？', '？？？系']
  ];
  var KEI_ICON = { slime: 'px-sys-slime', dragon: 'px-sys-dragon', nature: 'px-sys-nature', beast: 'px-sys-beast',
    material: 'px-sys-material', devil: 'px-sys-devil', zombie: 'px-sys-zombie', hatena: 'px-question' };
  var THEMES = {
    bianca: { band: '#8a4a12', bg: '#fbf3e6', frame: '#d8b48a', accent: '#e0a040', chip: '#a4560f', label: 'ビアンカと旅するマスター' },
    flora: { band: '#1f5577', bg: '#eef5f8', frame: '#a9c6d6', accent: '#7fb7d6', chip: '#2b739a', label: 'フローラと旅するマスター' },
    none: { band: '#1f4d2f', bg: '#f4efe3', frame: '#c4b398', accent: '#c48b1c', chip: '#2e6b42', label: '' }
  };

  function num(v, max) {
    var n = parseInt(v, 10);
    return isNaN(n) || n < 0 ? '' : String(Math.min(n, max));
  }
  function clean(d) {
    var c = { name: '', hero: '', stage: '', rank: 0, hours: '', dex: '', hw: 0, oshi: [], word: '' };
    if (!d || typeof d !== 'object') return c;
    if (typeof d.name === 'string') c.name = d.name.slice(0, 12);
    if (d.hero === 'bianca' || d.hero === 'flora') c.hero = d.hero;
    var st = parseInt(d.stage, 10);
    c.stage = isNaN(st) || st < 0 || st > 7 ? '' : st;
    var rk = parseInt(d.rank, 10);
    c.rank = isNaN(rk) || rk < 0 || rk >= RANKS.length ? 0 : rk;
    c.hours = num(d.hours, 9999);
    c.dex = num(d.dex, 999);
    var hw = parseInt(d.hw, 10);
    c.hw = isNaN(hw) || hw < 0 || hw >= HW.length ? 0 : hw;
    if (Array.isArray(d.oshi)) {
      c.oshi = d.oshi.slice(0, 4).map(function (o) {
        o = o || {};
        var k = typeof o.k === 'string' && KEI_ICON[o.k] ? o.k : '';
        return { n: typeof o.n === 'string' ? o.n.slice(0, 20) : '', k: k };
      });
    }
    if (typeof d.word === 'string') c.word = d.word.slice(0, 40);
    return c;
  }

  // 進み具合をまだ一度も選んでいない（''）なら、ネタバレ防止で選んでいる地方を入れておく。
  // 「ないしょ」を選んだときは 0 で保存するので、勝手に入れなおさない
  function fillStage(d) {
    while (d.oshi.length < 4) d.oshi.push({ n: '', k: '' });
    if (d.stage === '') {
      var cur = parseInt(D.store.get('dqm4.stage', 0), 10) || 0;
      if (cur > 0 && cur <= 7) d.stage = cur;
    }
    return d;
  }
  var data = fillStage(clean(D.store.get(KEY, null)));
  if (!D.storageOk()) document.getElementById('mc-storage').hidden = false;

  function $(id) { return document.getElementById(id); }
  function save() { D.store.set(KEY, data); }
  function options(list, selected) {
    return list.map(function (t, i) {
      return '<option value="' + i + '"' + (String(i) === String(selected) ? ' selected' : '') + '>' + D.esc(t) + '</option>';
    }).join('');
  }

  /* ---------- 入力欄 ---------- */
  function renderForm() {
    $('mc-name').value = data.name;
    $('mc-stage').innerHTML = options(STAGE_OPTS, data.stage === '' ? 0 : data.stage);
    $('mc-rank').innerHTML = options(RANKS, data.rank);
    $('mc-hw').innerHTML = options(HW, data.hw);
    $('mc-hours').value = data.hours;
    $('mc-dex').value = data.dex;
    $('mc-word').value = data.word;
    Array.prototype.forEach.call(root.querySelectorAll('[data-hero]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-hero') === data.hero ? 'true' : 'false');
    });
    $('mc-oshi').innerHTML = data.oshi.map(function (o, i) {
      var opts = KEI.map(function (k) {
        return '<option value="' + k[0] + '"' + (k[0] === o.k ? ' selected' : '') + '>' + k[1] + '</option>';
      }).join('');
      return '<div class="oshi-row">' +
        '<span class="oshi-ico" data-oshi-ico="' + i + '" aria-hidden="true"></span>' +
        '<input type="text" data-oshi-n="' + i + '" list="mc-names" maxlength="20" placeholder="' + (i + 1) + '体目の名前" aria-label="推しモンスター' + (i + 1) + '体目の名前" value="' + D.esc(o.n) + '" autocomplete="off">' +
        '<select data-oshi-k="' + i + '" aria-label="推しモンスター' + (i + 1) + '体目の系統">' + opts + '</select>' +
        '</div>';
    }).join('');
    data.oshi.forEach(function (o, i) { setIcon(i); });
    $('mc-names').innerHTML = D.knownNames().slice(0, 200).map(function (n) {
      return '<option value="' + D.esc(n) + '"></option>';
    }).join('');
  }
  function setIcon(i) {
    var el = root.querySelector('[data-oshi-ico="' + i + '"]');
    var k = data.oshi[i].k;
    if (el) el.innerHTML = k ? '<svg class="px"><use href="#' + KEI_ICON[k] + '"/></svg>' : '';
  }

  /* ---------- 名刺の絵 ---------- */
  function draw(canvas) {
    var t = THEMES[data.hero] || THEMES.none;
    var base = D.makeCard('マスター名刺', t);
    var ctx = base.ctx;
    var word = data.word.trim();
    // ひとことが無いと下が空くので、左右のかたまりを少し下げて、上下のバランスをとる
    var dy = word ? 0 : 36;
    // 左：名前と、ステータスの窓
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#6f6656';
    ctx.font = D.font(20, 700);
    ctx.fillText('モンスターマスター', 52, 122 + dy);
    ctx.fillStyle = '#26231d';
    var nm = D.fitText(ctx, data.name.trim() || 'なまえ未入力', 500, 60, 800, 30);
    ctx.fillText(nm, 50, 186 + dy);
    var y = 214 + dy;
    if (t.label) {
      ctx.font = D.font(20, 800);
      var lw = ctx.measureText(t.label).width + 28;
      D.roundRect(ctx, 52, y, lw, 34, 4);
      ctx.fillStyle = t.chip;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(t.label, 66, y + 24);
    }
    var rows = [];
    if (data.stage !== '' && data.stage > 0) rows.push(['いま', STAGE_CARD[data.stage]]);
    if (data.hours !== '') rows.push(['プレイ時間', data.hours + '時間']);
    if (data.dex !== '') rows.push(['図鑑', data.dex + '種']);
    if (data.rank > 0) rows.push(['ランクマッチ', RANKS[data.rank]]);
    if (data.hw > 0) rows.push(['機種', HW[data.hw]]);
    // 主人公が「ないしょ」（帯の文字なし）なら、ステータスの窓を名前のすぐ下に詰める
    var top = (t.label ? 262 : 222) + dy;
    var h = Math.max(1, rows.length) * 32 + 24;
    D.roundRect(ctx, 52, top, 508, h, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = t.frame;
    ctx.stroke();
    if (!rows.length) {
      ctx.fillStyle = '#958b78';
      ctx.font = D.font(20, 700);
      ctx.fillText('進み具合などは、ないしょ', 76, top + 40);
    }
    rows.forEach(function (r, i) {
      var ry = top + 40 + i * 32;
      ctx.fillStyle = '#6f6656';
      ctx.font = D.font(19, 700);
      ctx.fillText(r[0], 76, ry);
      ctx.fillStyle = '#26231d';
      ctx.font = D.font(24, 800);
      ctx.fillText(D.fitText(ctx, r[1], 300, 24, 800, 16), 220, ry);
    });

    // 右：推しモンスター（系統のドット絵つき）
    ctx.fillStyle = t.band;
    ctx.font = D.font(22, 800);
    ctx.fillText('推しモンスター', 618, 122 + dy);
    [[600, 140], [886, 140], [600, 296], [886, 296]].forEach(function (pos, i) {
      var o = data.oshi[i];
      var x = pos[0], sy = pos[1] + dy;
      D.roundRect(ctx, x, sy, 270, 142, 6);
      if (o.n.trim()) {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = t.frame;
        ctx.stroke();
        if (o.k) D.drawPx(ctx, KEI_ICON[o.k], x + 16, sy + 16, 3);
        ctx.fillStyle = '#6f6656';
        ctx.font = D.font(18, 700);
        ctx.fillText(o.k ? KEI.filter(function (k) { return k[0] === o.k; })[0][2] : '', x + 76, sy + 48);
        ctx.fillStyle = '#26231d';
        ctx.fillText(D.fitText(ctx, o.n.trim(), 238, 28, 800, 16), x + 16, sy + 112);
      } else {
        // 空いている枠は薄くして、書き忘れではなく「まだ空いているところ」に見せる
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        ctx.strokeStyle = t.frame;
        if (ctx.setLineDash) ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#d2cab8';
        ctx.font = D.font(22, 700);
        ctx.fillText('―', x + 124, sy + 80);
      }
    });

    // 下：ひとこと（ドラクエの会話の窓ふう）
    if (word) {
      D.roundRect(ctx, 52, 464, 1096, 100, 8);
      ctx.fillStyle = '#14281c';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f0ead8';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(D.fitText(ctx, '＊「' + word + '」', 1040, 30, 700, 18), 80, 525);
    }
    if (canvas) {
      var c2 = canvas.getContext('2d');
      c2.clearRect(0, 0, 1200, 630);
      c2.drawImage(base.canvas, 0, 0);
    }
    return base.canvas;
  }

  var pending = false;
  function preview() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      draw($('mc-canvas'));
    });
  }

  /* ---------- 操作 ---------- */
  root.addEventListener('input', function (e) {
    var el = e.target;
    var i;
    if (el.id === 'mc-name') data.name = el.value.slice(0, 12);
    else if (el.id === 'mc-word') data.word = el.value.slice(0, 40);
    else if (el.id === 'mc-hours') data.hours = num(el.value, 9999);
    else if (el.id === 'mc-dex') data.dex = num(el.value, 999);
    else if (el.hasAttribute('data-oshi-n')) {
      i = +el.getAttribute('data-oshi-n');
      data.oshi[i].n = el.value.slice(0, 20);
    } else return;
    save();
    preview();
  });
  root.addEventListener('change', function (e) {
    var el = e.target;
    var i;
    if (el.id === 'mc-stage') data.stage = +el.value || 0;
    else if (el.id === 'mc-rank') data.rank = +el.value || 0;
    else if (el.id === 'mc-hw') data.hw = +el.value || 0;
    else if (el.hasAttribute('data-oshi-k')) {
      i = +el.getAttribute('data-oshi-k');
      data.oshi[i].k = KEI_ICON[el.value] ? el.value : '';
      setIcon(i);
    } else return;
    save();
    preview();
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-hero]') : null;
    if (!b) return;
    data.hero = b.getAttribute('data-hero');
    Array.prototype.forEach.call(root.querySelectorAll('[data-hero]'), function (x) {
      x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    });
    save();
    preview();
  });
  $('mc-image').addEventListener('click', function () {
    var c = draw(null);
    D.showImage(c, {
      filename: 'dqm4-meishi.png',
      alt: 'DQM4 マスター名刺',
      text: 'マスター名刺を作りました\n#ドラクエモンスターズ4 #DQM4'
    });
  });
  D.twoStep($('mc-reset'), function () {
    data = fillStage(clean(null));
    save();
    renderForm();
    preview();
  }, '本当に消す？');

  renderForm();
  preview();
})();
