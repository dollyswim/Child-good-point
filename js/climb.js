/* 親子集點 — 爬樹洞小遊戲（2026-12-13；docs/earth/EARTH_TRIP_FINALE_SPEC.md 第四節）
 * 樹洞直井往上爬：點第 1 下魔法木棍開始長（也可以按住），點第 2 下（或放開）停，木棍以「我」的腳邊為支點，倒向斜上方的下一層平台。
 *   剛好（木棍尖端落在平台上）→ 順著木棍爬上去；太短 → 木棍掉下去；太長 → 撞到樹洞牆壁彈回來。只重來這一層、不限次數、不扣星、不限時。
 * 獨立小遊戲，不碰存檔：尋寶書木島頁（故事版 12 層，js/fire.js tripPart 'woodArrive'）、家長試玩 #climb-test、
 * 以後五島全通的水島第 0 格（docs/earth/FIVE_ISLAND_CLEAR_PLAN.md）、一般版、挑戰版都呼叫同一支 CGPClimb.play()。
 * 圖（不放 SHELL）：樹洞直井 climb_shaft（中段由程式往上接）、平台 ledge（依寬度左右拉長／壓窄）、魔法木棍 magic_stick（卡片用）。
 * 音效（家長 12-14）：木棍每長 CFG.note 響一個音，Do Re Mi 往上（越長越高、拍子跟著變長的速度）；太短斷掉「喀＋咻」、太長彈回「咚嗡」。o.sound === false 就安靜（設定的音效開關）。
 * 座標：以畫面寬度 W 為 1，y 由下往上算。
 */
(function () {
  'use strict';
  var IMG = 'images/earth/trip/';
  var CFG = {
    levels: 12,
    shaft: IMG + 'climb_shaft.webp', ledge: IMG + 'ledge.webp', stick: IMG + 'magic_stick.webp',
    ASPECT: 16 / 9,          // climb_shaft 900×1600：高＝寬 × 16/9
    BAND: [0.30, 0.72],
    HOLE: [0.03, 0.16],      // 直井圖最上面出口的亮光（從上往下的比例）
    HOLE_X: 0.49,            // 出口的中心（橫向）      // 直井圖中段（從上往下的比例）：往上接的那一段
    width: function (k, n) { return k >= n - 2 ? 0.14 : 0.26 - 0.08 * (k / Math.max(1, n - 3)); },   // 第 k 層平台的寬（越上面越窄，最上 2 層最窄）；家長實機試玩後再調
    dy: [0.30, 0.40],        // 上下兩層的高度差
    gap: [0.06, 0.24],       // 支點到下一層近端的水平距離
    lh: 0.085,               // 平台圖的高（平台圖 640×289 → 站的地方在圖的上方 24%）
    top: 0.24,
    kid: 0.17,               // 「我」的寬
    grow: 0.42,              // 木棍每秒長多少（畫面寬）
    max: 1.25,               // 木棍最長（自動停）
    hold: 260,               // 按住超過幾毫秒，放開就停（按住模式）
    note: 0.08               // 木棍每長這麼多（畫面寬）響一個音（家長 12-14：Do Re Mi 往上爬，拍子跟著木棍變長的速度）
  };
  /** 第 i 個音的頻率：C 大調音階，從中央 Do 往上（0＝Do、1＝Re、2＝Mi……7＝高音 Do）；越長越高 */
  var SCALE = [0, 2, 4, 5, 7, 9, 11];
  function noteHz(i) { var o = Math.floor(i / 7), k = i % 7; return 261.63 * Math.pow(2, o + SCALE[k] / 12); }
  /** 音效（Web Audio 合成，不用音檔；沒有聲音或關掉音效就安靜略過） */
  var actx = null;
  function audio(on) {
    if (!on) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function tone(c, hz, t, dur, vol, type, toHz) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(hz, t);
    if (toHz) o.frequency.exponentialRampToValueAtTime(toHz, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  var SFX = {
    /** 木棍長一格：像木琴敲一下 */
    note: function (c, i) { var t = c.currentTime + 0.005, hz = noteHz(i); tone(c, hz, t, 0.22, 0.14, 'triangle'); tone(c, hz * 2, t, 0.08, 0.04, 'sine'); },
    /** 太短、斷掉掉下去：「喀」一聲＋往下滑的「咻——」 */
    snap: function (c) {
      var t = c.currentTime + 0.005, n = Math.floor(c.sampleRate * 0.06), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (var j = 0; j < n; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / n, 3);
      var s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 0.35; s.connect(g); g.connect(c.destination); s.start(t);
      tone(c, 880, t + 0.05, 0.6, 0.12, 'sine', 160);
    },
    /** 太長、撞牆彈回來：「咚～嗡嗡」的彈簧聲 */
    boing: function (c) {
      var t = c.currentTime + 0.005, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(320, t + 0.5);
      lfo.frequency.value = 18; lg.gain.setValueAtTime(70, t); lg.gain.exponentialRampToValueAtTime(5, t + 0.5);
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(g); g.connect(c.destination); o.start(t); lfo.start(t); o.stop(t + 0.6); lfo.stop(t + 0.6);
    }
  };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /**
   * 排好每一層平台：x＝平台中心、y＝站的高度、w＝寬、side＝下一層在左（-1）還是右（1）。
   * 保證下一層的近端一定在「我」的支點前面（gap 的距離），而且整塊在樹洞牆壁裡面（0.14～0.86）：
   * 先試想要的那一邊，放不下換另一邊；兩邊都放不下，挑空間大的那邊、間距用最小、平台壓窄（2026-12-13 修：以前撞牆往回拉，平台會疊在正上方）。
   */
  function layout(n) {
    var L = [{ x: 0.5, y: 0.55, w: 0.34 }], side = Math.random() < 0.5 ? 1 : -1, WL = 0.14, WR = 0.86;
    function pivotX(P, s) { return P.x + s * (P.w / 2 - 0.035); }   // 跟 pivotOf 一樣
    for (var k = 1; k <= n; k++) {
      var prev = L[k - 1], w = CFG.width(k, n), d = rnd(CFG.gap[0], CFG.gap[1]), pick = null;
      if (Math.random() < 0.25) side = -side;
      if (k < n - 1) [side, -side].some(function (s) {
        var x = pivotX(prev, s) + s * (d + w / 2);
        if (x - w / 2 >= WL && x + w / 2 <= WR) { pick = { s: s, x: x, w: w }; return true; }
        return false;
      });
      // 最後兩層要瞄準：最後一層在直井頂端出口正下方（家長 12-14：要真的搭到出口），倒數第二層在出口左右兩邊，讓最後一層搭得過去
      var aims = k === n ? [CFG.HOLE_X] : k === n - 1 ? [CFG.HOLE_X - 0.21, CFG.HOLE_X + 0.21] : null;
      if (aims) {
        pick = null;
        [1, -1].forEach(function (s) {
          aims.forEach(function (tx) {
            var pv = pivotX(prev, s), dd = Math.max(CFG.gap[0], Math.min(CFG.gap[1], (tx - pv) * s - w / 2)), x = pv + s * (dd + w / 2);
            if (x - w / 2 >= WL && x + w / 2 <= WR && (!pick || Math.abs(x - tx) < pick.err)) pick = { s: s, x: x, w: w, err: Math.abs(x - tx) };
          });
        });
      }
      if (!pick) {
        var room = function (s) { var nr = pivotX(prev, s) + s * CFG.gap[0]; return s > 0 ? WR - nr : nr - WL; };
        var s2 = room(1) >= room(-1) ? 1 : -1, w2 = Math.max(0.1, Math.min(w, room(s2)));
        pick = { s: s2, w: w2, x: pivotX(prev, s2) + s2 * (CFG.gap[0] + w2 / 2) };
      }
      L.push({ x: pick.x, y: prev.y + rnd(CFG.dy[0], CFG.dy[1]), w: pick.w, side: pick.s });
      side = -pick.s;
    }
    return L;
  }

  /**
   * 開始爬。o：levels 層數（故事版 12）、from 從第幾層開始（中途存檔）、kidImg、name、reduceMotion、
   * onLevel(k) 爬上第 k 層時呼叫（存檔點）、hint(kind, msg) 連續失敗 3 次的提示（不給就用預設：上面傳來吱吱聲）、
   * firstFail 第一次失敗時「我」說的話。回傳 Promise：爬到頂 resolve({ tries, fails })。
   */
  function play(o) {
    o = o || {};
    var n = o.levels || CFG.levels, rm = !!o.reduceMotion, T = function (ms) { return rm ? Math.min(ms, 60) : ms; };
    var L = o.layout || layout(n), cur = Math.max(0, Math.min(n - 1, o.from || 0));
    var tries = 0, fails = 0, streak = 0, lastKind = '', saidFirst = false, startLv = cur;   // 家長 12-14：統計這一局爬了幾層、掉了幾根棍子
    var el = document.createElement('div');
    el.id = 'climb'; el.className = 'climb'; el.setAttribute('data-testid', 'climb');
    el.innerHTML = '<div class="cl-box"><div class="cl-view"><div class="cl-world"></div></div>' +
      '<div class="cl-hud"><span class="cl-lv" data-testid="cl-level"></span></div>' +
      '<p class="cl-say" data-testid="cl-say" aria-live="polite"></p>' +
      '<button type="button" class="cl-tap" data-testid="cl-tap" aria-label="伸長魔法木棍"></button></div>';
    document.body.appendChild(el);
    var view = el.querySelector('.cl-view'), world = el.querySelector('.cl-world'), sayEl = el.querySelector('.cl-say'), lv = el.querySelector('.cl-lv'), tap = el.querySelector('.cl-tap');
    var H0 = CFG.ASPECT, b0 = CFG.BAND[0], b1 = CFG.BAND[1];
    var bottomH = H0 * (1 - b0), topH = H0 * b1, bandH = H0 * (b1 - b0), OV = 0.28;   // OV＝上下兩塊重疊多少（上面那塊從下緣淡入，蓋住接縫）
    var worldH = Math.max(L[n].y + CFG.HOLE[1] * H0 + 0.02, bottomH + topH);   // 最後一層站的地方就在出口下緣
    var W = 1, kid, stick, plats = [];
    var soundOn = o.sound !== false, notes = 0;
    function sfx(name, arg) {   // 音效失敗不影響遊戲；data-sfx 給自動測試看
      el.setAttribute('data-sfx', name);
      var c = audio(soundOn); if (!c) return;
      try { SFX[name](c, arg); } catch (e) { /* 安靜略過 */ }
    }
    function px(v) { return v * W + 'px'; }
    /** 直井背景：最下面樹根（圖的下段）＋中段一直往上接（上下淡入淡出蓋住接縫）＋最上面洞口（圖的上段） */
    function shaftHtml() {
      var s = '', imgH = H0;
      function piece(y, h, from, cls) {   // y＝這塊的底、h＝高、from＝取圖的哪裡（從上往下的比例）
        return '<i class="cl-bg ' + (cls || '') + '" style="bottom:' + px(y) + ';height:' + px(h) + ';background-size:' + px(1) + ' ' + px(imgH) + ';background-position:0 ' + px(-from * imgH) + '"></i>';
      }
      s += piece(0, bottomH, b0, 'b');
      var y = bottomH - OV, topBase = worldH - topH;
      var covered = 0;
      while (covered < topBase + topH * 0.4) { s += piece(y, bandH, b0, 'm'); covered = y + bandH; y += bandH - OV; }   // 中段要蓋過最上面那塊淡入的部分（否則看得到接縫）
      s += piece(topBase, topH, 0, 't');
      return s;
    }
    function draw() {
      W = view.clientWidth || 360;
      world.style.height = px(worldH);
      world.innerHTML = shaftHtml() + L.map(function (P, k) {
        var h = CFG.lh;
        return '<img class="cl-ledge" data-k="' + k + '" src="' + CFG.ledge + '" alt="" draggable="false" style="left:' + px(P.x - P.w / 2) + ';width:' + px(P.w) + ';height:' + px(h) + ';bottom:' + px(P.y - h * (1 - CFG.top)) + '">';
      }).join('') + '<i class="cl-stick" data-testid="cl-stick"></i><img class="cl-kid" data-testid="cl-kid" src="' + (o.kidImg || '') + '" alt="' + (o.name || '我') + '" draggable="false">';
      kid = world.querySelector('.cl-kid'); stick = world.querySelector('.cl-stick');
      kid.style.width = px(CFG.kid);
      plats = L;
    }
    function kidAt(x, y, ms) {
      kid.style.transition = ms ? 'left ' + ms + 'ms linear, bottom ' + ms + 'ms linear' : 'none';
      kid.style.left = px(x - CFG.kid / 2); kid.style.bottom = px(y);
      kid.setAttribute('data-x', x.toFixed(3));
    }
    function camera(y, ms) {
      var vh = view.clientHeight / W, off = Math.max(0, Math.min(worldH - vh, y - vh * 0.3));
      world.style.transition = ms ? 'transform ' + ms + 'ms ease-in-out' : 'none';
      world.style.transform = 'translateY(' + px(off) + ')';
    }
    function say(t) { sayEl.textContent = t || ''; }
    function hud() { lv.textContent = '🪵 第 ' + cur + ' / ' + n + ' 層'; el.setAttribute('data-level', cur); el.setAttribute('data-fails', fails); }   // 上方只顯示層數；掉了幾根棍子最後才結算（家長 12-14；王者挑戰才顯示剩下的棍子小圖）
    /** 「我」站在第 k 層、朝下一層那一邊的邊上（支點） */
    function pivotOf(k) { var P = L[k], N = L[k + 1], side = N ? (N.side || (N.x >= P.x ? 1 : -1)) : 1; return { x: P.x + side * (P.w / 2 - 0.035), y: P.y, side: side }; }
    /** 木棍長 len 會落在哪裡：倒到下一層的高度時，尖端的 x；搆不到那個高度＝-1 */
    function landing(k, len) {
      var p = pivotOf(k), N = L[k + 1], dy = N.y - p.y;
      if (len < dy) return { kind: 'short', p: p, dy: dy };
      var tx = p.x + p.side * Math.sqrt(len * len - dy * dy), a = N.x - N.w / 2, b = N.x + N.w / 2;
      var kind = tx < a ? (p.side > 0 ? 'short' : 'long') : tx > b ? (p.side > 0 ? 'long' : 'short') : 'ok';
      return { kind: kind, p: p, dy: dy, tx: tx, need: [Math.hypot(dy, (p.side > 0 ? a : b) - p.x), Math.hypot(dy, (p.side > 0 ? b : a) - p.x)] };
    }
    function setStick(len, deg, ms) {
      var p = pivotOf(cur);
      stick.style.transition = ms ? 'transform ' + ms + 'ms ease-in, height 0s' : 'none';
      stick.style.left = px(p.x); stick.style.bottom = px(p.y); stick.style.height = px(len);
      stick.style.transform = 'translateX(-50%) rotate(' + deg + 'deg)';
    }
    function place() {
      draw(); hud();
      var p = pivotOf(cur); kidAt(p.x, p.y, 0); setStick(0, 0, 0); stick.classList.remove('fall');
      camera(L[cur].y, 0);
      el.setAttribute('data-need', JSON.stringify(cur < n ? landing(cur, 9).need : null));   // 自動測試用：這一層「剛好」的木棍長度範圍
    }
    var resolveAll, state = 'ready', len = 0, t0 = 0, raf = 0, downAt = 0;
    function growLoop(ts) {
      if (state !== 'grow') return;
      if (!t0) t0 = ts;
      len = Math.min(CFG.max, (ts - t0) / 1000 * CFG.grow);
      setStick(len, 0, 0);
      el.setAttribute('data-len', len.toFixed(3));
      var ni = Math.floor(len / CFG.note);   // 每長一格響下一個音：Do、Re、Mi……越長越高
      if (ni > notes) { notes = ni; el.setAttribute('data-notes', notes); sfx('note', ni - 1); }
      if (len >= CFG.max) { stop(); return; }
      raf = requestAnimationFrame(growLoop);
    }
    function start() {
      if (state !== 'ready') return;
      state = 'grow'; len = 0; t0 = 0; notes = 0; stick.classList.remove('fall');
      el.setAttribute('data-state', 'grow');
      say('🪄 木棍變長了……再點一下就停！');
      raf = requestAnimationFrame(growLoop);
    }
    async function stop() {
      if (state !== 'grow') return;
      state = 'busy'; cancelAnimationFrame(raf);
      el.setAttribute('data-state', 'busy');
      var cheat = window.__cgpClimbNext && window.__cgpClimbNext.length ? window.__cgpClimbNext.shift() : null;   // 自動測試：'ok'／'short'／'long'
      if (cheat) { var nd = landing(cur, 9).need; len = cheat === 'ok' ? (nd[0] + nd[1]) / 2 : cheat === 'short' ? nd[0] * 0.8 : nd[1] * 1.2; setStick(len, 0, 0); }
      tries++;
      var r = landing(cur, len), p = r.p, deg = p.side * (r.kind === 'short' && len < r.dy ? 100 : 90 - Math.asin(Math.min(1, r.dy / len)) * 180 / Math.PI);
      await wait(T(150));
      if (r.kind === 'ok') {
        setStick(len, deg, T(450)); await wait(T(480));
        var N = L[cur + 1];
        say('👍 剛好！爬上去！');
        kidAt(r.tx, N.y, T(700)); await wait(T(720));
        streak = 0; cur++; hud(); setStick(0, 0, 0);
        if (o.onLevel) { try { o.onLevel(cur); } catch (e) { /* 存檔失敗不影響遊戲 */ } }
        if (cur >= n) { await finish(); return; }
        var q = pivotOf(cur); kidAt(q.x, q.y, T(350)); camera(L[cur].y, T(700)); await wait(T(720));
        el.setAttribute('data-need', JSON.stringify(landing(cur, 9).need));
        say(cur === Math.floor(n / 2) ? '🌟 爬到一半了！加油！' : '');
      } else {
        fails++; streak++; lastKind = r.kind; hud();
        if (r.kind === 'short') {   // 太短：倒下去搆不到，掉下樹洞
          setStick(len, p.side * 100, T(500)); await wait(T(520));
          sfx('snap'); stick.classList.add('fall'); await wait(T(500));
          say('😮 太短了，木棍掉下去了！');
        } else {                    // 太長：撞到牆壁彈回來
          setStick(len, deg * 1.04, T(420)); await wait(T(440));
          sfx('boing'); el.classList.add('bump'); setStick(len, 0, T(380)); await wait(T(400)); el.classList.remove('bump');
          say('💥 太長了，撞到樹洞的牆，彈回來了！');
        }
        setStick(0, 0, 0); stick.classList.remove('fall');
        if (!saidFirst && o.firstFail) { saidFirst = true; await wait(T(500)); say(typeof o.firstFail === 'function' ? o.firstFail(r.kind) : o.firstFail); }
        if (streak >= 3) {
          var msg = lastKind === 'short' ? '長一點點！' : '短一點點！';
          await wait(T(600));
          say(o.hint ? o.hint(lastKind, msg) : '🐿️ 樹洞上面傳來吱吱的聲音：「' + msg + '」');
        }
      }
      state = 'ready'; el.setAttribute('data-state', 'ready');
    }
    async function finish() {
      state = 'done'; el.setAttribute('data-state', 'done');
      camera(worldH, T(700)); await wait(T(720));
      // 爬進出口的光裡：往上鑽、慢慢淡出（家長 12-14）
      kidAt(CFG.HOLE_X, worldH - CFG.HOLE[1] * H0 + 0.05, T(800));
      kid.style.transition += ', opacity ' + T(600) + 'ms ease-in ' + T(500) + 'ms'; kid.classList.add('out');
      say('🎉 爬到頂了！這次爬了 ' + (cur - startLv) + ' 層・掉了 ' + fails + ' 根棍子');
      await wait(T(2200));
      el.remove(); window.removeEventListener('resize', onResize);
      resolveAll({ tries: tries, fails: fails, levels: cur - startLv });
    }
    tap.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (state === 'ready') { downAt = Date.now(); start(); }
      else if (state === 'grow') stop();
    });
    tap.addEventListener('pointerup', function () { if (state === 'grow' && downAt && Date.now() - downAt > CFG.hold) stop(); downAt = 0; });
    tap.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (state === 'ready') start(); else if (state === 'grow') stop(); } });
    function onResize() { if (state === 'ready') place(); }
    window.addEventListener('resize', onResize);
    return new Promise(function (res) {
      resolveAll = res;
      requestAnimationFrame(function () {
        place();
        el.setAttribute('data-state', 'ready');
        say(o.intro || '👆 點一下，木棍開始變長；再點一下停！');
      });
    });
  }
  function assets() { return [CFG.shaft, CFG.ledge, CFG.stick]; }
  window.CGPClimb = { play: play, layout: layout, assets: assets, CFG: CFG, noteHz: noteHz };
})();
