/* 親子集點 — 礦車轉軌道（2026-12-18；docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md 第二節、美術 docs/gold_wood/GOLD_GAMES_ART_PROMPTS.md 第一節）
 * 正上方俯視：礦車一台一台從上面的礦坑口開出來，沿著程式畫的軌道往下跑；孩子點岔路口的轉轍器切換方向，讓每台車開到同色、同寶石的車站。
 *   紅＝圓形、藍＝方形、綠＝三角形、黃＝星星（不能只靠顏色分辨）。
 *   開錯車站不扣分、不懲罰：那台車「繞一圈回來」，排到後面重新開出來。
 *   3 關：第 1 關 1 個岔路、2 個車站；第 2 關 2 個岔路、3 個車站；第 3 關 3 個岔路、4 個車站。關卡越後面車越多、越快。
 * 獨立小遊戲，不碰存檔：家長試玩 #railgame-test 呼叫 CGPRail.play()；確認好玩後再接第 30 格（劇情 rail 升級，已經過的存檔不重跑）。
 * 圖（金島，放 SHELL）：images/gold/rail_*.webp（物品圖已去除與外框相連的白底）。軌道由程式畫。
 * 座標：邏輯畫面 1080×1920（9:16），y 往下。
 * 自動測試：window.__cgpRailFast（速度倍數）；CGPRail.need() 回傳每台車要的下一個轉轍器方向（近的排前面）。
 */
(function () {
  'use strict';
  var IMG = 'images/gold/';
  var W = 1080, H = 1920;
  var COLORS = {
    red: { name: '紅色', gem: '圓形', ico: '🔴', hex: '#e2453c' },
    blue: { name: '藍色', gem: '方形', ico: '🟦', hex: '#3d6fe0' },
    green: { name: '綠色', gem: '三角形', ico: '🔺', hex: '#3fae4a' },
    yellow: { name: '黃色', gem: '星星', ico: '⭐', hex: '#f2c230' }
  };
  var ORDER = ['red', 'blue', 'green', 'yellow'];
  /**
   * 3 關的軌道（家長試玩後再調）：sw＝岔路口 [x, y, 往左接誰, 往右接誰]，接的是 'sN'（岔路）或數字（車站編號）；
   * st＝車站中心 x；goal＝要送對幾台；speed＝每秒走幾個邏輯像素；gap＝前後兩台車至少隔多遠才開出下一台。
   */
  var LEVELS = [
    { sw: [[540, 760, 0, 1]], st: [300, 780], goal: 5, speed: 190, gap: 760 },
    { sw: [[540, 640, 0, 's1'], [720, 1060, 1, 2]], st: [270, 540, 810], goal: 6, speed: 215, gap: 640 },
    { sw: [[540, 600, 's1', 's2'], [330, 1000, 0, 1], [750, 1000, 2, 3]], st: [210, 420, 660, 870], goal: 8, speed: 240, gap: 560 }
  ];
  var CFG = {
    tunnel: { x: 540, top: 70, w: 330 },   // 礦坑口：洞口在圖的下半，車從這裡開出來
    startY: 300,                            // 軌道起點（藏在礦坑口裡面）
    stTop: 1450, stW: 190,                  // 車站：上緣 y、寬（圖 366×512）
    cartW: 98,                              // 礦車寬（圖 392×512）
    tie: 66, gauge: 38, tieGap: 34,         // 枕木長、兩條鐵軌的距離、枕木間隔
    swBtn: 150                              // 轉轍器按鈕大小
  };
  var SPEEDS = { slow: 0.75, normal: 1, fast: 1.3 };
  /** 自動測試用：每台還沒過岔路的車，要下一個岔路往哪邊（近的排前面；play 進行中才有） */
  var cur = null;

  /* ---------- 小工具 ---------- */
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function img(src) { var i = new Image(); i.decoding = 'async'; i.src = src; return i; }
  function ready(i) { return i.complete && i.naturalWidth > 0; }
  /** 圓角折線：Chaikin 平滑 3 次（端點不動） */
  function smooth(pts) {
    for (var k = 0; k < 3; k++) {
      var out = [pts[0]];
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        if (i > 0) out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        if (i < pts.length - 2) out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      out.push(pts[pts.length - 1]); pts = out;
    }
    return pts;
  }
  /** 把折線切成每 6 像素一點，記下累計長度 */
  function sample(pts) {
    var out = [pts[0]], cum = [0], L = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 6));
      for (var k = 1; k <= n; k++) { out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); L += d / n; cum.push(L); }
    }
    return { pts: out, cum: cum, len: L };
  }
  /** 沿著路走 d 的位置和角度 */
  function at(seg, d) {
    var c = seg.cum, p = seg.pts, i = 1;
    d = Math.max(0, Math.min(seg.len, d));
    while (i < c.length - 1 && c[i] < d) i++;
    var a = p[i - 1], b = p[i], f = (c[i] - c[i - 1]) ? (d - c[i - 1]) / (c[i] - c[i - 1]) : 0;
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  /** 從 (x,y) 接到 (cx,cy)：先直直往下一小段，斜斜過去，再直直往下 */
  function route(x, y, cx, cy) {
    var dx = Math.abs(cx - x), down = 70, slope = Math.max(dx * 0.9, 120);
    var y2 = Math.min(y + down + slope, cy - 60);
    return [[x, y], [x, y + down], [cx, y2], [cx, cy]];
  }

  /** 依關卡建軌道：segs［起點那段、每個岔路往左／往右］；回傳 { root, sw:[{x,y,dir,kids:[seg,seg]}], st:[{x,color}] } */
  function build(lv, colors) {
    var st = lv.st.map(function (x, i) { return { x: x, color: colors[i], y: CFG.stTop + CFG.stW * 512 / 366 * 0.09 }; });
    var sw = lv.sw.map(function (s) { return { x: s[0], y: s[1], dir: 0, to: [s[2], s[3]] }; });
    function seg(x, y, to) {
      var end = typeof to === 'number' ? st[to] : sw[+String(to).slice(1)];
      var s = sample(smooth(route(x, y, end.x, end.y)));
      s.to = to; return s;
    }
    var root = sample(smooth([[CFG.tunnel.x, CFG.startY], [sw[0].x, sw[0].y]]));
    root.to = 's0';
    sw.forEach(function (s) { s.kids = [seg(s.x, s.y, s.to[0]), seg(s.x, s.y, s.to[1])]; });
    // 每個車站要經過哪些岔路、各往哪邊
    st.forEach(function (S, i) {
      S.need = {};
      (function find(k, acc) {
        var s = sw[k];
        for (var d = 0; d < 2; d++) {
          var to = s.to[d], a = Object.assign({}, acc); a[k] = d;
          if (to === i) { S.need = a; return true; }
          if (typeof to === 'string' && find(+to.slice(1), a)) return true;
        }
        return false;
      })(0, {});
    });
    // 轉轍器按鈕放在岔路旁邊（靠畫面中間的那一側比較不會擋到車站）
    sw.forEach(function (s) { s.bx = s.x + (s.x <= 540 ? -150 : 150); if (s.x === 540) s.bx = s.x + 165; s.by = s.y - 40; });
    return { root: root, sw: sw, st: st };
  }

  /** 要預先下載的圖 */
  function assets() {
    var a = [IMG + 'rail_game_bg.webp', IMG + 'rail_tunnel.webp', IMG + 'rail_switch_left.webp', IMG + 'rail_switch_right.webp'];
    ORDER.forEach(function (c) { a.push(IMG + 'rail_cart_' + c + '.webp', IMG + 'rail_station_' + c + '.webp'); });
    return a;
  }

  /**
   * 玩一局。o：{ from: 0～2 從第幾關開始, speed: 'slow'|'normal'|'fast', sound, reduceMotion, name }
   * 回傳 Promise：resolve({ done: true/false, levels: 過了幾關, right: 送對幾台, wrong: 開錯幾次 })。
   */
  function play(o) {
    o = o || {};
    var rm = !!o.reduceMotion, mult = (SPEEDS[o.speed] || 1) * (window.__cgpRailFast || 1);
    var lvIdx = Math.max(0, Math.min(LEVELS.length - 1, o.from || 0)), startLv = lvIdx;
    var right = 0, wrong = 0;
    var el = document.createElement('div');
    el.id = 'railgame'; el.className = 'railgame'; el.setAttribute('data-testid', 'railgame');
    el.innerHTML = '<div class="rg-box"><canvas class="rg-cv"></canvas><div class="rg-sws"></div>' +
      '<div class="rg-hud"><span class="rg-lv" data-testid="rg-level"></span><span class="rg-prog" data-testid="rg-prog"></span></div>' +
      '<button type="button" class="rg-x" data-testid="rg-quit" aria-label="離開">✕</button>' +
      '<p class="rg-say" data-testid="rg-say" aria-live="polite"></p><div class="rg-card" hidden></div></div>';
    document.body.appendChild(el);
    var box = el.querySelector('.rg-box'), cv = el.querySelector('.rg-cv'), ctx = cv.getContext('2d');
    var swBox = el.querySelector('.rg-sws'), hudLv = el.querySelector('.rg-lv'), hudProg = el.querySelector('.rg-prog');
    var sayEl = el.querySelector('.rg-say'), card = el.querySelector('.rg-card');
    var pic = { bg: img(IMG + 'rail_game_bg.webp'), tunnel: img(IMG + 'rail_tunnel.webp'), sl: img(IMG + 'rail_switch_left.webp'), sr: img(IMG + 'rail_switch_right.webp'), cart: {}, st: {} };
    ORDER.forEach(function (c) { pic.cart[c] = img(IMG + 'rail_cart_' + c + '.webp'); pic.st[c] = img(IMG + 'rail_station_' + c + '.webp'); });

    var S = 1, dpr = Math.min(2, window.devicePixelRatio || 1);
    function resize() {
      var r = box.getBoundingClientRect(); S = r.width / W;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      placeButtons();
    }

    /* ---------- 音效（Web Audio 合成；關掉音效就安靜） ---------- */
    var actx = null;
    function tone(f, t0, dur, type, vol) {
      var o2 = actx.createOscillator(), g = actx.createGain();
      o2.type = type || 'sine'; o2.frequency.setValueAtTime(f[0], actx.currentTime + t0);
      if (f[1]) o2.frequency.linearRampToValueAtTime(f[1], actx.currentTime + t0 + dur);
      g.gain.setValueAtTime(0.0001, actx.currentTime + t0); g.gain.exponentialRampToValueAtTime(vol || 0.18, actx.currentTime + t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t0 + dur);
      o2.connect(g).connect(actx.destination); o2.start(actx.currentTime + t0); o2.stop(actx.currentTime + t0 + dur + 0.02);
    }
    function sfx(name) {
      el.setAttribute('data-sfx', name);
      if (o.sound === false) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
        if (name === 'switch') { tone([700], 0, 0.06, 'square', 0.08); tone([420], 0.05, 0.08, 'square', 0.08); }
        else if (name === 'ok') { tone([880], 0, 0.18); tone([1320], 0.1, 0.28); }
        else if (name === 'wrong') { tone([330, 220], 0, 0.3, 'triangle', 0.16); }
        else if (name === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { tone([f], i * 0.12, 0.25); }); }
      } catch (e) { /* 沒聲音也能玩 */ }
    }
    var sayT = 0;
    function say(t, ms) { sayEl.textContent = t; clearTimeout(sayT); if (ms) sayT = setTimeout(function () { sayEl.textContent = ''; }, ms); }

    /* ---------- 關卡狀態 ---------- */
    var lv, map, carts, queue, got, spawnedDist, fx, running = false, raf = 0, last = 0, hinted = false, toggled = false;
    function startLevel(i) {
      lvIdx = i; lv = LEVELS[i];
      var colors = shuffle(ORDER).slice(0, lv.st.length);
      map = build(lv, colors);
      carts = []; fx = []; got = 0; spawnedDist = 1e9; hinted = false; toggled = false;
      // 每個車站至少一台，剩下的隨機；開錯的會排回後面
      queue = shuffle(colors.concat(Array.apply(null, Array(lv.goal - colors.length)).map(function () { return colors[Math.floor(Math.random() * colors.length)]; })));
      makeButtons(); hud();
    }
    function hud() {
      hudLv.textContent = '第 ' + (lvIdx + 1) + ' 關';
      hudProg.textContent = '🚃 ' + got + ' / ' + lv.goal;
    }
    function makeButtons() {
      swBox.innerHTML = '';
      map.sw.forEach(function (s, k) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'rg-sw'; b.setAttribute('data-testid', 'rg-sw-' + k); b.setAttribute('data-sw', k);
        b.innerHTML = '<img alt="" src="' + IMG + 'rail_switch_left.webp">';
        b.addEventListener('click', function () { flip(k); });
        swBox.appendChild(b); s.btn = b; syncBtn(s);
      });
      placeButtons();
    }
    function syncBtn(s) {
      s.btn.querySelector('img').src = IMG + (s.dir ? 'rail_switch_right.webp' : 'rail_switch_left.webp');
      s.btn.setAttribute('data-dir', s.dir ? 'right' : 'left');
      s.btn.setAttribute('aria-label', '轉轍器：現在往' + (s.dir ? '右' : '左') + '，點一下換方向');
    }
    function placeButtons() {
      if (!map) return;
      map.sw.forEach(function (s) {
        var sz = CFG.swBtn * S;
        s.btn.style.width = s.btn.style.height = sz + 'px';
        s.btn.style.left = (s.bx * S - sz / 2) + 'px'; s.btn.style.top = (s.by * S - sz / 2) + 'px';
      });
    }
    function flip(k) {
      if (!running) return;
      var s = map.sw[k]; s.dir = 1 - s.dir; s.flash = 1; toggled = true;
      syncBtn(s); s.btn.classList.remove('hint'); sfx('switch');
    }

    /* ---------- 礦車 ---------- */
    function spawn() {
      var c = queue.shift();
      carts.push({ color: c, seg: map.root, d: 0, path: [], st: -1, done: 0 });
      spawnedDist = 0;
    }
    /** 礦車要經過的下一個岔路（還沒到）；回傳 { k, rest：還要走多遠 } */
    function nextSwitch(c) {
      if (c.st >= 0 || typeof c.seg.to !== 'string') return null;
      return { k: +c.seg.to.slice(1), rest: c.seg.len - c.d };
    }
    function step(dt) {
      var v = lv.speed * mult;
      spawnedDist += v * dt;
      if (queue.length && spawnedDist >= lv.gap && carts.filter(function (c) { return !c.done; }).length < 3) spawn();
      carts.forEach(function (c) {
        if (c.done) { c.done += dt; return; }
        c.d += v * dt;
        while (c.d >= c.seg.len && c.st < 0) {
          var to = c.seg.to;
          if (typeof to === 'string') {   // 到岔路：照轉轍器現在的方向走
            var s = map.sw[+to.slice(1)]; c.d -= c.seg.len; c.seg = s.kids[s.dir];
          } else { c.st = to; c.d = c.seg.len; arrive(c); }
        }
      });
      carts = carts.filter(function (c) { return !c.done || c.done < 0.6; });
      fx.forEach(function (f) { f.t += dt; }); fx = fx.filter(function (f) { return f.t < 1.2; });
      map.sw.forEach(function (s) { if (s.flash) s.flash = Math.max(0, s.flash - dt * 2.5); });
      // 第 1 關：車快到岔路、轉轍器方向不對，轉轍器會閃一閃提示
      if (lvIdx === 0 && !toggled) {
        carts.forEach(function (c) {
          var n = nextSwitch(c); if (!n || n.rest > 360) return;
          var target = map.st.filter(function (x) { return x.color === c.color; })[0];
          var s = map.sw[n.k];
          if (target.need[n.k] != null && target.need[n.k] !== s.dir) { s.btn.classList.add('hint'); if (!hinted) { hinted = true; say('👆 點轉轍器，換方向！', 2600); } }
        });
      }
    }
    function arrive(c) {
      var S2 = map.st[c.st], C = COLORS[c.color];
      c.done = 0.001;
      if (S2.color === c.color) {
        got++; right++; S2.bump = 1; sfx('ok');
        fx.push({ x: S2.x, y: CFG.stTop - 20, t: 0, ok: true });
        say(['送到了！', '好棒！', '叮！對了！'][got % 3] + C.name + C.gem + '寶石到站！', 1600);
        hud();
        if (got >= lv.goal) setTimeout(levelDone, rm ? 200 : 900);
      } else {
        wrong++; S2.shake = 1; sfx('wrong');
        fx.push({ x: S2.x, y: CFG.stTop - 20, t: 0, ok: false });
        queue.push(c.color);   // 開錯了：繞一圈回來，排到後面再開一次（不扣分）
        say('哎呀，這是' + COLORS[S2.color].name + '車站。' + C.name + '礦車繞一圈回來，再試一次！', 2400);
      }
    }

    /* ---------- 畫面 ---------- */
    function drawTrack(seg, active) {
      var p = seg.pts, i;
      // 枕木
      ctx.fillStyle = '#7a4d2a'; ctx.strokeStyle = '#4f2f17'; ctx.lineWidth = 3;
      for (var d = 10; d < seg.len; d += CFG.tieGap) {
        var q = at(seg, d);
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.ang + Math.PI / 2);
        ctx.beginPath(); ctx.rect(-CFG.tie / 2, -7, CFG.tie, 14); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      // 現在會走的方向：亮黃色光（只亮岔路出去的前段）
      if (active) {
        ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffe680'; ctx.lineWidth = CFG.gauge + 26; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
        for (i = 1; i < p.length && seg.cum[i] < 230; i++) ctx.lineTo(p[i][0], p[i][1]);
        ctx.stroke(); ctx.restore();
      }
      // 兩條鐵軌
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        for (i = 0; i < p.length; i++) {
          var a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
          var x = p[i][0] - Math.sin(ang) * side * CFG.gauge / 2, y = p[i][1] + Math.cos(ang) * side * CFG.gauge / 2;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = '#3c3a3a'; ctx.lineWidth = 11; ctx.stroke();
        ctx.strokeStyle = '#b9b5b0'; ctx.lineWidth = 6; ctx.stroke();
      });
    }
    function drawSprite(i, x, y, w, ang, alpha) {
      if (!ready(i)) return;
      var h = w * i.naturalHeight / i.naturalWidth;
      ctx.save(); ctx.translate(x, y); if (ang) ctx.rotate(ang); if (alpha != null) ctx.globalAlpha = alpha;
      ctx.drawImage(i, -w / 2, -h / 2, w, h); ctx.restore();
    }
    function draw() {
      ctx.setTransform(S * dpr, 0, 0, S * dpr, 0, 0);
      ctx.fillStyle = '#d9a86a'; ctx.fillRect(0, 0, W, H);
      if (ready(pic.bg)) ctx.drawImage(pic.bg, 0, 0, W, H);
      drawTrack(map.root, false);
      map.sw.forEach(function (s) { drawTrack(s.kids[1 - s.dir], false); });
      map.sw.forEach(function (s) { drawTrack(s.kids[s.dir], true); });
      // 車站
      var sh = CFG.stW * 512 / 366;
      map.st.forEach(function (s) {
        var dx = 0, sc = 1;
        if (s.shake) { dx = Math.sin(s.shake * 30) * 10 * s.shake; s.shake = Math.max(0, s.shake - 0.03); }
        if (s.bump) { sc = 1 + 0.08 * Math.sin(s.bump * Math.PI); s.bump = Math.max(0, s.bump - 0.04); }
        drawSprite(pic.st[s.color], s.x + dx, CFG.stTop + sh / 2, CFG.stW * sc);
      });
      // 礦車（車頭朝上的圖：角度 + 90°）
      carts.forEach(function (c) {
        var q = at(c.seg, c.d), a = c.done ? Math.max(0, 1 - c.done / 0.6) : 1;
        drawSprite(pic.cart[c.color], q.x, q.y, CFG.cartW * (c.done ? 1 - c.done * 0.4 : 1), q.ang + Math.PI / 2, a);
      });
      // 礦坑口蓋在礦車上面（車像從洞裡開出來）
      var T = CFG.tunnel;
      drawSprite(pic.tunnel, T.x, T.top + T.w * 474 / 512 / 2, T.w);
      // 岔路口的小圓點：剛切換時閃一下
      map.sw.forEach(function (s) {
        ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * (s.flash || 0); ctx.fillStyle = '#ffe680';
        ctx.beginPath(); ctx.arc(s.x, s.y, 16 + 14 * (s.flash || 0), 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
      // 送對／開錯的小特效
      fx.forEach(function (f) {
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2); ctx.font = 'bold 72px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(f.ok ? '✨' : '🔄', f.x, f.y - f.t * 90); ctx.restore();
      });
    }
    function loop(t) {
      if (!running) return;
      var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      step(dt); draw();
      raf = requestAnimationFrame(loop);
    }
    function go() { running = true; last = 0; raf = requestAnimationFrame(loop); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    /* ---------- 卡片（開始、過關、全部完成） ---------- */
    function showCard(html, btns) {
      return new Promise(function (res) {
        card.innerHTML = html + '<div class="rg-acts">' + btns.map(function (b) { return '<button type="button" class="btn' + (b.primary ? ' primary' : '') + '" data-testid="' + b.tid + '" data-v="' + b.v + '">' + b.label + '</button>'; }).join('') + '</div>';
        card.hidden = false;
        card.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { card.hidden = true; res(b.getAttribute('data-v')); }); });
      });
    }
    function legend(list) {
      return '<div class="rg-legend">' + list.map(function (c) { var C = COLORS[c]; return '<span><img alt="" src="' + IMG + 'rail_cart_' + c + '.webp">' + C.name + C.gem + '</span>'; }).join('') + '</div>';
    }
    var finish;
    async function levelDone() {
      stop(); sfx('win');
      if (lvIdx >= LEVELS.length - 1) {
        await showCard('<h3>🎉 礦車全部送到了！</h3><p>' + (o.name || '你') + '把每一台礦車都送到對的車站，礦場又開始運作了！</p><p class="rg-sum">送對 ' + right + ' 台・繞回來 ' + wrong + ' 次</p>', [{ v: 'end', label: '完成', tid: 'rg-end', primary: true }]);
        finish(true);
        return;
      }
      var nxt = LEVELS[lvIdx + 1];
      await showCard('<h3>✅ 第 ' + (lvIdx + 1) + ' 關完成！</h3><p>下一關有 ' + nxt.sw.length + ' 個岔路、' + nxt.st.length + ' 個車站，礦車也會開得快一點喔！</p>', [{ v: 'next', label: '下一關 ▶', tid: 'rg-next', primary: true }]);
      startLevel(lvIdx + 1); say(''); draw(); go();
    }

    cur = function () {
      var list = [];
      carts.forEach(function (c) {
        var n = nextSwitch(c); if (!n) return;
        var t = map.st.filter(function (x) { return x.color === c.color; })[0];
        if (t.need[n.k] == null) return;   // 已經開錯路了：這台會到別的車站，繞回來再說
        list.push({ k: n.k, dir: t.need[n.k], now: map.sw[n.k].dir, rest: n.rest, color: c.color });
      });
      return list.sort(function (a, b) { return a.rest - b.rest; });
    };
    return new Promise(function (resolve) {
      finish = function (done) {
        cur = null; stop(); clearTimeout(sayT); window.removeEventListener('resize', resize);
        el.remove();
        resolve({ done: done, levels: lvIdx - startLv + (done ? 1 : 0), right: right, wrong: wrong });
      };
      el.querySelector('.rg-x').addEventListener('click', function () { finish(false); });
      window.addEventListener('resize', resize);
      startLevel(lvIdx); resize(); draw();
      // 圖下載好再重畫一次（還沒開始跑的時候）
      [pic.bg, pic.tunnel].concat(ORDER.map(function (c) { return pic.st[c]; })).forEach(function (i) { i.addEventListener('load', function () { if (!running) draw(); }); });
      showCard('<h3>🚃 礦車轉軌道</h3><p>礦車要送寶石去車站！<br>點 <b>轉轍器</b> 換方向，讓每一台礦車開到<b>一樣顏色、一樣寶石</b>的車站。</p>' + legend(ORDER) + '<p class="rg-note">開錯了也沒關係，礦車會繞一圈回來再試一次。</p>',
        [{ v: 'go', label: '開始 ▶', tid: 'rg-start', primary: true }]).then(function () { go(); });
    });
  }

  /** 家長試玩選單：選從第幾關開始、速度；回傳 Promise：{ from, speed } 或 null（回上一頁） */
  function testMenu() {
    return new Promise(function (res) {
      var el = document.createElement('div');
      el.id = 'rg-menu'; el.className = 'railgame'; el.setAttribute('data-testid', 'rg-menu');
      el.innerHTML = '<div class="rg-card rg-menu"><h3>🚃 礦車轉軌道（試玩，不存檔）</h3><p>金島第 30 格「礦車轉轍」升級的遊戲。確認好玩、難度適合再接上地圖。</p>' +
        '<p class="rg-note">速度：</p><div class="rg-acts rg-speed">' + [['slow', '🐢 慢'], ['normal', '🚃 一般'], ['fast', '🐇 快']].map(function (x) { return '<button type="button" class="btn small' + (x[0] === 'normal' ? ' on' : '') + '" data-sp="' + x[0] + '" aria-pressed="' + (x[0] === 'normal') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="rg-acts">' + LEVELS.map(function (L, i) { return '<button type="button" class="btn' + (i ? '' : ' primary') + '" data-testid="rg-from-' + i + '" data-from="' + i + '">' + (i ? '從第 ' + (i + 1) + ' 關開始' : '從頭玩（3 關）') + '<small>' + L.sw.length + ' 個岔路・' + L.st.length + ' 個車站・送對 ' + L.goal + ' 台</small></button>'; }).join('') +
        '<button type="button" class="btn" data-testid="rg-back" data-from="-1">← 回上一頁</button></div></div>';
      document.body.appendChild(el);
      var speed = 'normal';
      el.querySelectorAll('[data-sp]').forEach(function (b) {
        b.addEventListener('click', function () {
          speed = b.getAttribute('data-sp');
          el.querySelectorAll('[data-sp]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        });
      });
      el.querySelectorAll('[data-from]').forEach(function (b) {
        b.addEventListener('click', function () { var f = +b.getAttribute('data-from'); el.remove(); res(f < 0 ? null : { from: f, speed: speed }); });
      });
    });
  }

  window.CGPRail = { testMenu: testMenu, play: play, assets: assets, LEVELS: LEVELS, COLORS: COLORS, need: function () { return cur ? cur() : []; } };
})();
