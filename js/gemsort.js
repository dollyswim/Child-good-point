/* 親子集點 — 分類寶石（2026-12-18；docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md 第二節、美術 docs/gold_wood/GOLD_GAMES_ART_PROMPTS.md 第二節）
 * 水晶洞裡，礦車運出來的寶石混在一起，放在輸送帶上從左往右跑；孩子把寶石拖到（或點寶石再點）對的礦車。
 *   3 關規則越來越難：第 1 關看顏色 → 第 2 關看形狀 → 第 3 關顏色和形狀都要對（不是這兩種的放「其他」）。
 *   寶石由程式畫（4 色 × 4 形：紅、藍、綠、黃 × 圓、方、三角、星星），標示牌上的規則也由程式畫，不只靠顏色分辨。
 *   不扣分、不懲罰：放錯車，寶石彈回輸送帶；來不及掉下去，等一下會再送過來。
 * 不碰存檔：結果交給呼叫的人（app.js）寫入。家長試玩 #gemsort-test。
 * 模式（家長 12-19，比照火山隧道快車）：story＝第 48 格任務版（看顏色、看形狀 2 關，不會失敗）；challenge＝一般挑戰版（3 關）；
 *   king＝👑 王者挑戰版（速度 2 倍、5 顆寶石生命，放錯一次碎一顆，碎光就結束；掉下去不扣）。
 * 圖（金島，放 SHELL）：images/gold/gem_sort_bg.webp（背景 9:16）、gem_belt.webp（輸送帶，左右可以無縫接）、gem_cart.webp、gem_sign.webp（已去白底）。
 * 座標：以畫面寬 W、高 H 的比例計算。
 * 自動測試：window.__cgpGemFast（速度倍數）；CGPGem.need() 回傳輸送帶上每顆寶石要放哪台車。
 */
(function () {
  'use strict';
  var IMG = 'images/gold/';
  var COLORS = {
    red: { name: '紅色', hex: '#e2453c', hi: '#ff9a8f', lo: '#8e1d17' },
    blue: { name: '藍色', hex: '#3d6fe0', hi: '#9cbcff', lo: '#1c3a8a' },
    green: { name: '綠色', hex: '#3fae4a', hi: '#a5ec9e', lo: '#1d6424' },
    yellow: { name: '黃色', hex: '#f2c230', hi: '#fff0a0', lo: '#a07810' }
  };
  var SHAPES = { round: '圓形', square: '方形', tri: '三角形', star: '星星' };
  var CKEYS = Object.keys(COLORS), SKEYS = Object.keys(SHAPES);
  /** 3 關（家長試玩後再調）：rule＝看什麼；goal＝要放對幾顆；speed＝每秒走畫面寬的幾分之幾；every＝幾秒送出一顆 */
  var LEVELS = [
    { rule: 'color', title: '看顏色', goal: 8, speed: 0.10, every: 2.6 },
    { rule: 'shape', title: '看形狀', goal: 8, speed: 0.115, every: 2.4 },
    { rule: 'both', title: '顏色和形狀都要對', goal: 10, speed: 0.125, every: 2.3 }
  ];
  var CFG = {
    belt: { top: 0.445, h: 0.115, surf: 0.30 },   // 輸送帶：上緣、高（畫面高的比例）；寶石底部放在帶子高度的 30%（黑色皮帶上）
    gem: 0.13,                                    // 寶石大小（畫面寬）
    cart: { top: 0.685, w: 0.28, xs: [0.2, 0.5, 0.8] },
    sign: { top: 0.565, w: 0.22 },
    fallAt: 1.04                                  // 寶石中心走到這裡就掉下去
  };
  var SPEEDS = { slow: 0.75, normal: 1, fast: 1.3 };
  var LIVES = 5;
  var MODES = { story: '任務版', challenge: '一般挑戰版', king: '👑 王者挑戰版' };
  var OUT_LINE = '唉呀，放錯的寶石太多了，我們先告一段落，回去工作室整理吧！';   // 家長 12-19
  var cur = null;   // 自動測試用（play 進行中才有）

  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  /** 程式畫的寶石（SVG）：有亮面、暗邊，像會發光的寶石 */
  function gemSvg(color, shape, gray) {
    var C = gray ? { hex: '#9b8f80', hi: '#d8cfc2', lo: '#5d544a' } : COLORS[color], id = 'g' + Math.random().toString(36).slice(2, 8);
    var body;
    if (shape === 'round') body = '<circle cx="50" cy="50" r="40"/>';
    else if (shape === 'square') body = '<rect x="13" y="13" width="74" height="74" rx="10"/>';
    else if (shape === 'tri') body = '<path d="M50 9 L92 86 Q94 90 89 90 L11 90 Q6 90 8 86 Z"/>';
    else body = '<path d="M50 6 L61.5 36 L93 37.5 L68.5 57.5 L77 89 L50 71 L23 89 L31.5 57.5 L7 37.5 L38.5 36 Z" stroke-linejoin="round"/>';
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="' + C.hi + '"/><stop offset=".55" stop-color="' + C.hex + '"/><stop offset="1" stop-color="' + C.lo + '"/></radialGradient></defs>' +
      '<g fill="url(#' + id + ')" stroke="' + C.lo + '" stroke-width="5">' + body + '</g>' +
      '<ellipse cx="38" cy="33" rx="11" ry="6" fill="#fff" opacity=".7" transform="rotate(-30 38 33)"/></svg>';
  }
  /** 寶石的名字（給孩子聽） */
  function gemName(g) { return COLORS[g.color].name + SHAPES[g.shape]; }

  /** 依關卡排 3 台礦車的規則；回傳 [{ color?, shape?, other? , label }] */
  function makeCarts(lv) {
    var cs = shuffle(CKEYS), ss = shuffle(SKEYS);
    if (lv.rule === 'color') return cs.slice(0, 3).map(function (c) { return { color: c, label: COLORS[c].name }; });
    if (lv.rule === 'shape') return ss.slice(0, 3).map(function (s) { return { shape: s, label: SHAPES[s] }; });
    var a = { color: cs[0], shape: ss[0] }, b = { color: cs[1], shape: ss[1] };
    a.label = COLORS[a.color].name + SHAPES[a.shape]; b.label = COLORS[b.color].name + SHAPES[b.shape];
    return shuffle([a, b, { other: true, label: '其他' }]);
  }
  /** 這顆寶石該放哪台車（索引） */
  function target(carts, g) {
    for (var i = 0; i < carts.length; i++) {
      var c = carts[i];
      if (c.other) continue;
      if ((!c.color || c.color === g.color) && (!c.shape || c.shape === g.shape)) return i;
    }
    for (var k = 0; k < carts.length; k++) if (carts[k].other) return k;
    return -1;
  }
  /** 下一顆寶石：每台車都要輪得到；第 3 關「其他」多是只對一半的（同色不同形、同形不同色） */
  function nextGem(lv, carts, last) {
    var g;
    for (var tries = 0; tries < 20; tries++) {
      if (lv.rule === 'color') g = { color: pick(carts).color, shape: pick(SKEYS) };
      else if (lv.rule === 'shape') g = { color: pick(CKEYS), shape: pick(carts).shape };
      else {
        var real = carts.filter(function (c) { return !c.other; }), r = Math.random();
        if (r < 0.6) { var c = pick(real); g = { color: c.color, shape: c.shape }; }
        else { var c2 = pick(real); g = Math.random() < 0.5 ? { color: c2.color, shape: pick(SKEYS.filter(function (s) { return s !== c2.shape; })) } : { color: pick(CKEYS.filter(function (x) { return x !== c2.color; })), shape: c2.shape }; }
      }
      if (!last || target(carts, g) !== target(carts, last) || tries > 2) break;   // 不要連續太多顆放同一台
    }
    return g;
  }

  function assets() { return ['gem_sort_bg', 'gem_belt', 'gem_cart', 'gem_sign'].map(function (n) { return IMG + n + '.webp'; }); }

  /**
   * 玩一局。o：{ mode: 'story'|'challenge'|'king', from: 0～2, speed: 'slow'|'normal'|'fast', sound, reduceMotion, name, npc: 說話的人 }
   * 回傳 Promise：resolve({ done, levels, right, wrong, fell, out: 王者挑戰寶石碎光, mode })。
   */
  function play(o) {
    o = o || {};
    var mode = o.mode === 'story' || o.mode === 'king' ? o.mode : 'challenge', king = mode === 'king';
    var rm = !!o.reduceMotion, mult = (SPEEDS[o.speed] || 1) * (window.__cgpGemFast || 1) * (king ? 2 : 1);
    var lastLv = mode === 'story' ? 1 : LEVELS.length - 1;   // 任務版只玩前 2 關
    var lvIdx = Math.max(0, Math.min(lastLv, o.from || 0)), startLv = lvIdx;
    if (o.only && !king) lastLv = lvIdx;   // 2026-12-20 小小職人打工：只玩這 1 關
    var right = 0, wrong = 0, fell = 0, lives = LIVES;
    var el = document.createElement('div');
    el.id = 'gemsort'; el.className = 'gemsort'; el.setAttribute('data-testid', 'gemsort');
    el.innerHTML = '<div class="gs-box"><div class="gs-belt"><div class="gs-band"></div></div><div class="gs-carts"></div><div class="gs-gems"></div>' +
      '<div class="gs-hud"><span class="gs-lv" data-testid="gs-level"></span><span class="gs-prog" data-testid="gs-prog"></span>' + (king ? '<span class="life-gems" data-testid="gs-lives"></span>' : '') + '</div>' +
      '<button type="button" class="gs-x" data-testid="gs-quit" aria-label="離開">✕</button>' +
      '<p class="gs-say" data-testid="gs-say" aria-live="polite"></p><div class="gs-card" hidden></div></div>';
    document.body.appendChild(el);
    var box = el.querySelector('.gs-box'), band = el.querySelector('.gs-band'), cartBox = el.querySelector('.gs-carts'), gemBox = el.querySelector('.gs-gems');
    var hudLv = el.querySelector('.gs-lv'), hudProg = el.querySelector('.gs-prog'), sayEl = el.querySelector('.gs-say'), card = el.querySelector('.gs-card'), lifeEl = el.querySelector('.life-gems');
    var W = 1, H = 1;
    function measure() { var r = box.getBoundingClientRect(); W = r.width; H = r.height; }

    /* ---------- 音效（Web Audio 合成；關掉音效就安靜） ---------- */
    var actx = null;
    function tone(f, t0, dur, type, vol) {
      var o2 = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + t0;
      o2.type = type || 'sine'; o2.frequency.setValueAtTime(f[0], t); if (f[1]) o2.frequency.linearRampToValueAtTime(f[1], t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o2.connect(g).connect(actx.destination); o2.start(t); o2.stop(t + dur + 0.02);
    }
    function sfx(name) {
      el.setAttribute('data-sfx', name);
      if (o.sound === false) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
        if (name === 'pick') tone([620, 760], 0, 0.08, 'triangle', 0.1);
        else if (name === 'ok') { tone([988], 0, 0.15); tone([1319], 0.08, 0.25); }
        else if (name === 'wrong') tone([330, 230], 0, 0.28, 'triangle', 0.16);
        else if (name === 'fall') tone([500, 160], 0, 0.4, 'sine', 0.12);
        else if (name === 'win') [523, 659, 784, 1047].forEach(function (f, i) { tone([f], i * 0.12, 0.25); });
      } catch (e) { /* 沒聲音也能玩 */ }
    }
    var sayT = 0;
    function say(t, ms) { sayEl.textContent = t; clearTimeout(sayT); if (ms) sayT = setTimeout(function () { sayEl.textContent = ''; }, ms); }

    /* ---------- 關卡 ---------- */
    var lv, carts, gems, got, spawnT, beltX, running = false, raf = 0, last = 0, seq = 0, touched = false, hinted = false, lastGem = null, held = null, drag = null;
    function startLevel(i) {
      lvIdx = i; lv = LEVELS[i]; carts = makeCarts(lv);
      gems = []; got = 0; spawnT = 1e9; beltX = 0; held = null; drag = null; lastGem = null; hinted = false;
      gemBox.innerHTML = '';
      cartBox.innerHTML = carts.map(function (c, k) {
        var icon = c.other ? '<span class="gs-q">❓</span>' : gemSvg(c.color || 'red', c.shape || 'round', !c.color);
        if (c.color && !c.shape) icon = '<span class="gs-blob" style="background:' + COLORS[c.color].hex + '"></span>';
        return '<div class="gs-cart" data-testid="gs-cart-' + k + '" data-k="' + k + '" style="left:' + (CFG.cart.xs[k] * 100) + '%">' +
          '<div class="gs-sign"><img alt="" src="' + IMG + 'gem_sign.webp"><div class="gs-rule">' + icon + '<b>' + c.label + '</b></div></div>' +
          '<button type="button" class="gs-cartbtn" aria-label="放進' + c.label + '的礦車"><img alt="" src="' + IMG + 'gem_cart.webp"><span class="gs-pile"></span></button></div>';
      }).join('');
      cartBox.querySelectorAll('.gs-cart').forEach(function (n) {
        n.querySelector('.gs-cartbtn').addEventListener('click', function () { if (held) drop(held, +n.getAttribute('data-k')); });
      });
      hud();
    }
    function hud() {
      hudLv.textContent = '第 ' + (lvIdx + 1) + ' 關・' + lv.title; hudProg.textContent = '💎 ' + got + ' / ' + lv.goal;
      if (lifeEl) lifeEl.innerHTML = Array.apply(null, Array(LIVES)).map(function (x, k) { return '<i class="' + (k < lives ? '' : 'broken') + '">💎</i>'; }).join('');
    }

    /* ---------- 寶石 ---------- */
    function spawn() {
      var g = nextGem(lv, carts, lastGem); lastGem = g;
      g.id = ++seq; g.x = -CFG.gem / 2; g.state = 'belt';
      var n = document.createElement('button');
      n.type = 'button'; n.className = 'gs-gem'; n.setAttribute('data-testid', 'gs-gem'); n.setAttribute('data-id', g.id);
      n.setAttribute('data-color', g.color); n.setAttribute('data-shape', g.shape); n.setAttribute('aria-label', gemName(g));
      n.innerHTML = gemSvg(g.color, g.shape);
      gemBox.appendChild(n); g.el = n; gems.push(g);
      n.addEventListener('pointerdown', function (e) { grab(g, e); });
      n.addEventListener('click', function (e) { e.preventDefault(); });
      spawnT = 0; place(g);
    }
    function place(g) {
      var s = CFG.gem * W, top = (CFG.belt.top + CFG.belt.h * CFG.belt.surf) * H - s;
      if (g.state === 'drag') { g.el.style.transform = 'translate(' + (g.px - s / 2) + 'px,' + (g.py - s / 2) + 'px) scale(1.15)'; return; }
      var lift = g.state === 'held' ? -0.35 * s : 0;
      g.el.style.transform = 'translate(' + (g.x * W - s / 2) + 'px,' + (top + lift) + 'px)';
    }
    function setHeld(g) {
      if (held && held !== g) { held.state = 'belt'; held.el.classList.remove('on'); place(held); }
      held = g;
      if (g) { g.state = 'held'; g.el.classList.add('on'); say('👉 放進哪一台礦車？看看牌子！', 0); }
      cartBox.classList.toggle('pick', !!g);
    }
    function grab(g, e) {
      if (!running || g.state === 'gone') return;
      e.preventDefault(); touched = true; sfx('pick');
      var r = box.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, moved = false, prev = g.state;
      try { g.el.setPointerCapture(e.pointerId); } catch (er) { /* 舊瀏覽器 */ }
      function mv(ev) {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return;
        if (!moved) { moved = true; if (held === g) setHeld(null); g.state = 'drag'; g.el.classList.add('drag'); }
        g.px = ev.clientX - r.left; g.py = ev.clientY - r.top; place(g);
        var k = cartAt(ev.clientX, ev.clientY); cartBox.querySelectorAll('.gs-cart').forEach(function (n, i) { n.classList.toggle('over', i === k); });
      }
      function up(ev) {
        g.el.removeEventListener('pointermove', mv); g.el.removeEventListener('pointerup', up); g.el.removeEventListener('pointercancel', up);
        cartBox.querySelectorAll('.gs-cart').forEach(function (n) { n.classList.remove('over'); });
        g.el.classList.remove('drag');
        if (!moved) { if (prev === 'held') { setHeld(null); g.state = 'belt'; g.el.classList.remove('on'); place(g); say(''); } else setHeld(g); return; }
        var k = ev.type === 'pointerup' ? cartAt(ev.clientX, ev.clientY) : -1;
        g.state = 'belt';
        if (k >= 0) drop(g, k); else place(g);
      }
      g.el.addEventListener('pointermove', mv); g.el.addEventListener('pointerup', up); g.el.addEventListener('pointercancel', up);
    }
    function cartAt(x, y) {
      var hit = -1;
      cartBox.querySelectorAll('.gs-cart').forEach(function (n, i) {
        var b = n.getBoundingClientRect();
        if (x >= b.left - 6 && x <= b.right + 6 && y >= b.top && y <= b.bottom + 6) hit = i;
      });
      return hit;
    }
    function drop(g, k) {
      var t = target(carts, g), C = carts[k];
      setHeld(null);
      if (k === t) {
        got++; right++; g.state = 'gone'; sfx('ok');
        var pile = cartBox.querySelectorAll('.gs-pile')[k];
        if (pile.children.length < 12) {
          var m = document.createElement('i'); m.innerHTML = gemSvg(g.color, g.shape);
          var n = pile.children.length; m.style.left = ((n % 4) * 24 + Math.random() * 3) + '%'; m.style.bottom = (Math.floor(n / 4) * 22 + Math.random() * 3) + '%';   // 放在車斗開口裡（家長 12-18）
          pile.appendChild(m);
        }
        g.el.remove();
        say(pick(['放對了！', '好棒！', '叮！對了！']) + gemName(g) + '放進「' + C.label + '」！', 1600);
        hud();
        if (got >= lv.goal) setTimeout(levelDone, rm ? 200 : 700);
      } else {
        wrong++; sfx('wrong');
        var n2 = cartBox.querySelectorAll('.gs-cart')[k]; n2.classList.remove('no'); void n2.offsetWidth; n2.classList.add('no');
        if (king) {   // 王者挑戰：放錯的寶石碎掉，扣一顆生命
          g.state = 'gone'; g.el.classList.add('shatter'); setTimeout(function () { g.el.remove(); }, rm ? 50 : 500);
          lives--; hud();
          var b = lifeEl.children[lives]; if (b) b.classList.add('crack');
          if (lives <= 0) { outOfLives(); return; }
          say('💥 放錯了，寶石碎掉了！還剩 ' + lives + ' 顆寶石。', 2400);
          return;
        }
        g.state = 'belt'; place(g);
        var why = C.other ? '這台放「其他」：不是另外兩台要的寶石。' : '這台要「' + C.label + '」。';
        say('哎呀，這是' + gemName(g) + '。' + why + '再看看！', 2600);
      }
    }
    async function outOfLives() {
      stop(); setHeld(null);
      gems.forEach(function (g) { if (g.state !== 'gone') g.el.remove(); }); gems = [];
      await showCard('<h3>💎 寶石都碎掉了</h3><p class="gs-npc"><b>' + (o.npc || '大石叔叔') + '：</b>' + OUT_LINE + '</p><p class="gs-note">過了 ' + (lvIdx - startLv) + ' 關・放對 ' + right + ' 顆</p>', [{ label: '好', tid: 'gs-out' }]);
      finish(false, true);
    }
    function fall(g) {
      g.state = 'gone'; fell++; sfx('fall');
      if (held === g) setHeld(null);
      g.el.classList.add('fall');
      setTimeout(function () { g.el.remove(); }, rm ? 50 : 600);
      say('寶石掉下去了，沒關係，等一下會再送過來！', 2000);
    }

    /* ---------- 迴圈 ---------- */
    function step(dt) {
      var v = lv.speed * mult;
      beltX += v * dt * W;
      band.style.backgroundPositionX = beltX + 'px';   // 只有皮帶在走，轉軸和支架不動（家長 12-18）
      spawnT += dt;
      var onBelt = gems.filter(function (g) { return g.state !== 'gone'; }).length;
      if (spawnT >= lv.every / mult && onBelt < 5) spawn();
      gems.forEach(function (g) {
        if (g.state !== 'belt') return;
        g.x += v * dt; place(g);
        if (g.x >= CFG.fallAt) fall(g);
        else if (lvIdx === 0 && !touched && !hinted && !king && g.x > 0.6) { hinted = true; g.el.classList.add('hint'); say('👆 按住寶石，拖到對的礦車！（也可以點寶石，再點礦車）', 3200); }
      });
      gems = gems.filter(function (g) { return g.state !== 'gone'; });
    }
    function loop(t) {
      if (!running) return;
      var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      step(dt); raf = requestAnimationFrame(loop);
    }
    function go() { running = true; last = 0; spawnT = 1e9; raf = requestAnimationFrame(loop); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    /* ---------- 卡片 ---------- */
    function showCard(html, btns) {
      return new Promise(function (res) {
        card.innerHTML = html + '<div class="gs-acts">' + btns.map(function (b) { return '<button type="button" class="btn primary" data-testid="' + b.tid + '">' + b.label + '</button>'; }).join('') + '</div>';
        card.hidden = false;
        card.querySelector('button').addEventListener('click', function () { card.hidden = true; res(); });
      });
    }
    function ruleCard(i) {
      var L = LEVELS[i];
      var how = L.rule === 'color' ? '這一關<b>看顏色</b>：形狀不一樣沒關係，顏色一樣就放進同一台。' :
        L.rule === 'shape' ? '這一關<b>看形狀</b>：顏色不一樣沒關係，形狀一樣就放進同一台。' :
          '這一關<b>顏色和形狀都要對</b>！只對一半的（例如顏色對、形狀不對），要放進「其他」。';
      return '<h3>第 ' + (i + 1) + ' 關：' + L.title + '</h3><p>' + how + '</p><p class="gs-note">看礦車上的牌子，放對 ' + L.goal + ' 顆就過關。</p>';
    }
    var finish;
    async function levelDone() {
      stop(); sfx('win'); setHeld(null);
      gems.forEach(function (g) { g.el.remove(); }); gems = [];
      if (lvIdx >= lastLv) {
        await showCard('<h3>🎉 寶石全部分好了！</h3><p>' + (o.name || '你') + '把混在一起的寶石都分好了，礦場的寶石可以送出去了！</p><p class="gs-note">放對 ' + right + ' 顆・放錯再試 ' + wrong + ' 次・掉下去 ' + fell + ' 顆</p>', [{ label: '完成', tid: 'gs-end' }]);
        finish(true); return;
      }
      await showCard('<h3>✅ 第 ' + (lvIdx + 1) + ' 關完成！</h3>' + ruleCard(lvIdx + 1).replace(/<h3>.*?<\/h3>/, '<p><b>下一關：' + LEVELS[lvIdx + 1].title + '</b></p>'), [{ label: '下一關 ▶', tid: 'gs-next' }]);
      startLevel(lvIdx + 1); say(''); go();
    }

    cur = function () {
      return gems.filter(function (g) { return g.state !== 'gone'; }).map(function (g) { return { id: g.id, x: g.x, cart: target(carts, g), state: g.state }; })
        .sort(function (a, b) { return b.x - a.x; });
    };
    return new Promise(function (resolve) {
      finish = function (done, out) {
        cur = null; stop(); clearTimeout(sayT); window.removeEventListener('resize', onResize);
        el.remove();
        resolve({ done: done, levels: lvIdx - startLv + (done ? 1 : 0), right: right, wrong: wrong, fell: fell, out: !!out, mode: mode });
      };
      function onResize() { measure(); gems.forEach(place); }
      el.querySelector('.gs-x').addEventListener('click', function () { finish(false); });
      window.addEventListener('resize', onResize);
      measure(); startLevel(lvIdx);
      var legend = '<div class="gs-legend">' + CKEYS.map(function (c, i) { return '<span>' + gemSvg(c, SKEYS[i]) + '</span>'; }).join('') + '</div>';
      showCard('<h3>💎 分類寶石' + (o.job ? '・打工' : mode === 'story' ? '' : '・' + MODES[mode]) + '</h3><p>礦車運出來的寶石混在一起了！<br>寶石會在輸送帶上跑，<b>按住寶石拖到對的礦車</b>（也可以點寶石，再點礦車）。</p>' + legend +
        (king ? '<p class="gs-note gs-king">👑 王者挑戰：速度 2 倍！有 5 顆寶石，放錯一次寶石就碎掉一顆；碎光就結束。掉下去的不扣。</p>' : '<p class="gs-note">放錯了寶石會彈回來；來不及也沒關係，掉下去的寶石等一下會再送過來。</p>') +
        (mode === 'story' ? '<p class="gs-note">要過 2 關喔！</p>' : ''), [{ label: '開始 ▶', tid: 'gs-start' }])
        .then(function () { return showCard(ruleCard(lvIdx), [{ label: '好！', tid: 'gs-go' }]); })
        .then(go);
    });
  }

  /** 家長試玩選單：選從第幾關開始、速度；回傳 Promise：{ from, speed } 或 null */
  function testMenu() {
    return new Promise(function (res) {
      var el = document.createElement('div');
      el.id = 'gs-menu'; el.className = 'gemsort'; el.setAttribute('data-testid', 'gs-menu');
      el.innerHTML = '<div class="gs-card gs-menu"><h3>💎 分類寶石（試玩，不存檔）</h3><p>第 48 格的任務版、金島小遊戲格的一般／王者挑戰版都在這裡試玩。</p>' +
        '<p class="gs-note">模式：</p><div class="gs-acts gs-mode">' + [['story', '任務版（2 關）'], ['challenge', '一般挑戰'], ['king', '👑 王者挑戰']].map(function (x) { return '<button type="button" class="btn small' + (x[0] === 'challenge' ? ' on' : '') + '" data-testid="gs-mode-' + x[0] + '" data-md="' + x[0] + '" aria-pressed="' + (x[0] === 'challenge') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<p class="gs-note">速度：</p><div class="gs-acts gs-speed">' + [['slow', '🐢 慢'], ['normal', '💎 一般'], ['fast', '🐇 快']].map(function (x) { return '<button type="button" class="btn small' + (x[0] === 'normal' ? ' on' : '') + '" data-sp="' + x[0] + '" aria-pressed="' + (x[0] === 'normal') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="gs-acts">' + LEVELS.map(function (L, i) { return '<button type="button" class="btn' + (i ? '' : ' primary') + '" data-testid="gs-from-' + i + '" data-from="' + i + '">' + (i ? '從第 ' + (i + 1) + ' 關開始' : '從頭玩（3 關）') + '<small>' + L.title + '・放對 ' + L.goal + ' 顆</small></button>'; }).join('') +
        '<button type="button" class="btn" data-testid="gs-back" data-from="-1">← 回上一頁</button></div></div>';
      document.body.appendChild(el);
      var speed = 'normal', md = 'challenge';
      el.querySelectorAll('[data-md]').forEach(function (b) {
        b.addEventListener('click', function () {
          md = b.getAttribute('data-md');
          el.querySelectorAll('[data-md]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        });
      });
      el.querySelectorAll('[data-sp]').forEach(function (b) {
        b.addEventListener('click', function () {
          speed = b.getAttribute('data-sp');
          el.querySelectorAll('[data-sp]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        });
      });
      el.querySelectorAll('[data-from]').forEach(function (b) {
        b.addEventListener('click', function () { var f = +b.getAttribute('data-from'); el.remove(); res(f < 0 ? null : { from: md === 'story' ? Math.min(f, 1) : f, speed: speed, mode: md }); });
      });
    });
  }

  window.CGPGem = { play: play, MODES: MODES, LIVES: LIVES, OUT_LINE: OUT_LINE, testMenu: testMenu, assets: assets, LEVELS: LEVELS, COLORS: COLORS, SHAPES: SHAPES, target: target, makeCarts: makeCarts,
    need: function () { return cur ? cur() : []; } };
})();
