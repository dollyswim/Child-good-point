/* 親子集點 — 啄木鳥幫樹抓蟲（2026-12-19；docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md 第三節、美術 docs/gold_wood/WOOD_GAMES_ART_PROMPTS.md 第一節）
 * 正面看一棵大樹，樹洞由程式排；蟲從洞裡探出頭，過一下會縮回去。孩子點蟲，啄木鳥飛過去把蟲啄掉。
 *   偶爾探頭的是小鳥寶寶或小松鼠：不能啄，點到只提示（不扣分）。
 *   王者挑戰啄錯（家長 12-19）：啄木鳥休息 2 秒（REST_MS；計時照走、蟲照冒，但點不到），啄木鳥換成抱歉、被點到的小動物換成嚇到的圖。
 *   任務版、一般挑戰啄錯（家長 12-22）：一樣換成抱歉＋嚇到的圖（約 1 秒），但不用休息。
 *   沒點到的蟲縮回去就算了，之後還會再冒出來（不懲罰）。
 * 模式（家長 12-19，比照金島礦車轉軌道）：
 *   story＝第 20 格任務版（前 2 關、不會失敗）；challenge＝木島小遊戲一般挑戰版（3 關，抓到幾隻就過關、不限時）；
 *   king＝👑 王者挑戰版（限時 1 分鐘，蟲越冒越快，算抓到幾隻）。
 * 不碰存檔：結果交給呼叫的人寫入。家長試玩 #woodpecker-test。
 * 圖（木島，不放 SHELL，第一次用才下載）：images/wood/games/wp_*.webp（物品圖已去除與外框相連的白底）。
 * 自動測試：window.__cgpWpFast（時間倍數，>1 比較快）、window.__cgpWpFake（有小鳥寶寶的關卡改用這個機率）、window.__cgpQuickSec（王者秒數）；CGPWood.peek() 回傳現在探頭的洞。
 */
(function () {
  'use strict';
  var IMG = 'images/wood/games/';
  /** 9 個樹洞（中心 x、y，% ；畫面 9:16）：兩排、中間一排交錯，避開樹幹兩側的青苔 */
  var SPOTS = [[36, 21], [64, 21], [50, 32], [36, 43], [64, 43], [50, 54], [36, 65], [64, 65], [50, 76]];
  /**
   * 3 關（家長試玩後再調）：holes＝用哪幾個洞；goal＝抓到幾隻過關；up＝探頭停多久（毫秒）；gap＝多久冒一隻；
   * max＝同時最多幾隻探頭；fake＝冒出小鳥寶寶或松鼠的機率。
   */
  var LEVELS = [
    { holes: [0, 1, 3, 4, 6, 7], goal: 6, up: 1900, gap: 1100, max: 1, fake: 0 },
    { holes: [0, 1, 2, 3, 4, 5, 6, 7, 8], goal: 8, up: 1500, gap: 900, max: 2, fake: 0.25 },
    { holes: [0, 1, 2, 3, 4, 5, 6, 7, 8], goal: 10, up: 1200, gap: 750, max: 2, fake: 0.3 }
  ];
  var KING = { sec: 60, holes: [0, 1, 2, 3, 4, 5, 6, 7, 8], up: [1300, 800], gap: [800, 450], max: 3, fake: 0.3 };   // 王者：時間越後面越快（up、gap 從前面的值慢慢變到後面的值）
  /** 王者挑戰給星（1 分鐘抓幾隻）：0～9 ⭐1、10～19 ⭐3、20～29 ⭐5、30 以上 ⭐8＋神祕寶箱（家長試玩後再調） */
  var KING_STARS = [[30, 8], [20, 5], [10, 3], [0, 1]];
  function kingStars(n) { if (window.CGPGame && window.CGPGame.woodKingStars) return window.CGPGame.woodKingStars(n);   // 正式規則在 game.js（WOOD_KING）
    n = Math.max(0, Math.floor(Number(n) || 0)); return KING_STARS.filter(function (r) { return n >= r[0]; })[0][1]; }
  var BUGS = ['caterpillar', 'beetle'], FAKES = ['baby_bird', 'squirrel_peek'];
  var SCARED = { baby_bird: 'baby_bird_scared', squirrel_peek: 'squirrel_scared' };   // 啄錯：嚇到的圖（三種模式都有，家長 12-22）
  var REST_MS = 2000;   // 王者挑戰啄錯：休息幾毫秒
  var FAKE_NAME = { baby_bird: '小鳥寶寶', squirrel_peek: '小松鼠' };
  var MODES = { story: '任務版', challenge: '一般挑戰版', king: '👑 王者挑戰版' };
  var cur = null;   // 自動測試：現在探頭的洞

  function assets() {
    return ['bg', 'hole', 'bird_idle', 'bird_peck', 'bird_sorry', 'bug_caterpillar', 'bug_beetle', 'baby_bird', 'squirrel_peek', 'baby_bird_scared', 'squirrel_scared'].map(function (n) { return IMG + 'wp_' + n + '.webp'; });
  }
  function src(kind) { return IMG + 'wp_' + (BUGS.indexOf(kind) >= 0 ? 'bug_' + kind : kind) + '.webp'; }

  /**
   * 玩一局。o：{ mode: 'story'|'challenge'|'king', from: 0～2, seconds（王者秒數）, sound, reduceMotion, name, npc, test }
   * 回傳 Promise：resolve({ done, levels: 過了幾關, got: 抓到幾隻蟲, oops: 點到小鳥寶寶／松鼠幾次, miss: 蟲縮回去幾次, mode })
   */
  function play(o) {
    o = o || {};
    var mode = o.mode === 'story' || o.mode === 'king' ? o.mode : 'challenge', king = mode === 'king';
    var fast = Math.max(0.2, Number(window.__cgpWpFast) || 1);
    var lastLv = mode === 'story' ? 1 : LEVELS.length - 1;
    var lvIdx = king ? 0 : Math.max(0, Math.min(lastLv, o.from || 0)), startLv = lvIdx;
    var got = 0, oops = 0, miss = 0, lvGot = 0, running = false, timers = [], tick = 0, t0 = 0, SEC = Math.max(5, Number(o.seconds) || KING.sec);
    var el = document.createElement('div');
    el.id = 'woodpecker'; el.className = 'railgame wp-game'; el.setAttribute('data-testid', 'woodpecker');
    el.innerHTML = '<div class="rg-box wp-box"><img class="wp-bg" alt="" draggable="false" src="' + IMG + 'wp_bg.webp"><div class="wp-holes"></div>' +
      '<img class="wp-bird" alt="啄木鳥" draggable="false" src="' + IMG + 'wp_bird_idle.webp">' +
      '<div class="rg-hud"><span class="rg-lv" data-testid="wp-level"></span><span class="rg-prog" data-testid="wp-prog"></span></div>' +
      '<button type="button" class="rg-x" data-testid="wp-quit" aria-label="離開">✕</button>' +
      '<p class="rg-say" data-testid="wp-say" aria-live="polite"></p><p class="wp-rest" data-testid="wp-rest" hidden></p><div class="rg-card" hidden></div></div>';
    document.body.appendChild(el);
    var holesEl = el.querySelector('.wp-holes'), bird = el.querySelector('.wp-bird'), sayEl = el.querySelector('.rg-say'), card = el.querySelector('.rg-card');
    var hudLv = el.querySelector('.rg-lv'), hudProg = el.querySelector('.rg-prog'), restEl = el.querySelector('.wp-rest');
    var restUntil = 0, restTick = 0;
    if (o.reduceMotion) el.classList.add('wp-rm');
    var LV = null, holes = [];

    /* ---------- 音效（Web Audio 合成） ---------- */
    var actx = null;
    function tone(f, t, dur, type, vol) {
      var g = actx.createGain(), os = actx.createOscillator();
      os.type = type || 'sine'; os.frequency.setValueAtTime(f[0], actx.currentTime + t);
      if (f[1]) os.frequency.linearRampToValueAtTime(f[1], actx.currentTime + t + dur);
      g.gain.setValueAtTime(0.0001, actx.currentTime + t); g.gain.exponentialRampToValueAtTime(vol || 0.18, actx.currentTime + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t + dur);
      os.connect(g).connect(actx.destination); os.start(actx.currentTime + t); os.stop(actx.currentTime + t + dur + 0.02);
    }
    function sfx(name) {
      el.setAttribute('data-sfx', name);
      if (o.sound === false) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
        if (name === 'peck') { [0, 0.07, 0.14].forEach(function (t) { tone([1500, 900], t, 0.04, 'square', 0.07); }); }   // 叩叩叩
        else if (name === 'oops') { tone([660, 520], 0, 0.25, 'triangle', 0.14); }
        else if (name === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { tone([f], i * 0.12, 0.25); }); }
      } catch (e) { /* 沒聲音也能玩 */ }
    }
    var sayT = 0;
    function say(t, ms) { sayEl.textContent = t; clearTimeout(sayT); if (ms) sayT = setTimeout(function () { sayEl.textContent = ''; }, ms); }
    function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
    function clearAll() { timers.forEach(clearTimeout); timers = []; clearInterval(tick); }

    /* ---------- 樹洞 ---------- */
    function makeHoles(list) {
      holesEl.innerHTML = '';
      holes = list.map(function (k) {
        var p = SPOTS[k], d = document.createElement('div');
        d.className = 'wp-hole'; d.style.left = p[0] + '%'; d.style.top = p[1] + '%'; d.setAttribute('data-hole', k);
        d.innerHTML = '<img class="wp-h" alt="" draggable="false" src="' + IMG + 'wp_hole.webp"><div class="wp-clip"><button type="button" class="wp-pop" tabindex="-1" aria-hidden="true"><img alt="" draggable="false"></button></div>';
        var H = { k: k, el: d, btn: d.querySelector('.wp-pop'), kind: null, t: 0 };
        H.btn.addEventListener('pointerdown', function (e) { e.preventDefault(); hit(H); });
        H.btn.addEventListener('click', function (e) { if (e.detail === 0) hit(H); });   // 鍵盤／自動測試
        holesEl.appendChild(d); return H;
      });
    }
    function upCount() { return holes.filter(function (H) { return H.kind; }).length; }
    function pace() {   // 現在的 up、gap、max、fake
      if (!king) return LV;
      var f = Math.min(1, (Date.now() - t0) / (SEC * 1000));
      return { up: KING.up[0] + (KING.up[1] - KING.up[0]) * f, gap: KING.gap[0] + (KING.gap[1] - KING.gap[0]) * f, max: f < 0.3 ? 2 : KING.max, fake: KING.fake };
    }
    function popOne() {
      if (!running) return;
      var P = pace();
      var free = holes.filter(function (H) { return !H.kind && !H.cool; });
      if (free.length && upCount() < P.max) {
        var H = free[Math.floor(Math.random() * free.length)];
        var fk = P.fake && window.__cgpWpFake != null ? Number(window.__cgpWpFake) : P.fake;   // 自動測試可以調高冒出小鳥寶寶／松鼠的機率
        var kind = Math.random() < fk ? FAKES[Math.floor(Math.random() * 2)] : BUGS[Math.floor(Math.random() * 2)];
        H.kind = kind; H.btn.querySelector('img').src = src(kind);
        H.btn.setAttribute('aria-label', BUGS.indexOf(kind) >= 0 ? '探頭的蟲' : FAKE_NAME[kind]); H.btn.tabIndex = 0; H.btn.removeAttribute('aria-hidden');
        H.el.setAttribute('data-kind', kind); H.el.classList.add('up');
        var me = H.t = Date.now();
        later(function () { if (H.t === me && H.kind) { if (BUGS.indexOf(H.kind) >= 0) miss++; down(H); } }, P.up / fast);
      }
      later(popOne, P.gap / fast * (0.8 + Math.random() * 0.4));
    }
    function down(H) {
      H.kind = null; H.t = 0; H.el.classList.remove('up', 'hit'); H.el.removeAttribute('data-kind');
      H.btn.tabIndex = -1; H.btn.setAttribute('aria-hidden', 'true');
      H.cool = true; later(function () { H.cool = false; }, 350 / fast);   // 剛縮回去的洞休息一下
    }
    var birdT = 0;
    function flyTo(H) {   // 啄木鳥飛到洞的左邊（面向右）啄
      var p = SPOTS[H.k];
      bird.style.left = (p[0] - 15) + '%'; bird.style.top = p[1] + '%';
      bird.src = IMG + 'wp_bird_peck.webp'; bird.classList.add('peck');
      clearTimeout(birdT); birdT = setTimeout(function () { bird.src = IMG + 'wp_bird_idle.webp'; bird.classList.remove('peck'); }, 320);
    }
    function resting() { return king && Date.now() < restUntil; }
    /** 啄錯：被點到的小動物嚇一跳、啄木鳥飛過去說抱歉（ms 毫秒後小動物縮回洞裡；sorryMs＞0 時啄木鳥到時候變回原樣） */
    function oopsShow(H, kind, ms, sorryMs) {
      var p = SPOTS[H.k];
      H.kind = null; H.t = 0; H.cool = true; H.el.classList.add('scared');
      H.btn.querySelector('img').src = IMG + 'wp_' + SCARED[kind] + '.webp';
      later(function () { H.el.classList.remove('scared'); down(H); }, ms);
      clearTimeout(birdT);
      bird.classList.remove('peck'); bird.classList.add('sorry');
      bird.style.left = (p[0] - 15) + '%'; bird.style.top = p[1] + '%'; bird.src = IMG + 'wp_bird_sorry.webp';
      if (sorryMs) birdT = setTimeout(function () { bird.classList.remove('sorry'); bird.src = IMG + 'wp_bird_idle.webp'; }, sorryMs);
    }
    function rest(H, kind) {   // 王者挑戰啄錯：休息 2 秒（計時照走、蟲照冒，但點不到）
      var ms = REST_MS / fast;
      restUntil = Date.now() + ms;
      oopsShow(H, kind, Math.min(ms, 1100 / fast), 0);
      el.classList.add('wp-resting');
      say(kind === 'baby_bird' ? '🐣 嚇到小鳥寶寶了！啄木鳥休息一下…' : '🐿️ 嚇到小松鼠了！啄木鳥休息一下…');
      function show() {
        var left = Math.ceil((restUntil - Date.now()) / 1000 * fast);
        if (Date.now() >= restUntil) {
          clearInterval(restTick); restEl.hidden = true; el.classList.remove('wp-resting'); say('');
          bird.classList.remove('sorry'); bird.src = IMG + 'wp_bird_idle.webp'; return;
        }
        restEl.textContent = '😓 休息 ' + Math.max(1, left) + ' 秒'; restEl.hidden = false;
      }
      clearInterval(restTick); show(); restTick = setInterval(show, 100);
    }
    function hit(H) {
      if (!running || !H.kind) return;
      if (resting()) return;   // 王者挑戰休息中：點不到
      var kind = H.kind;
      if (king && FAKES.indexOf(kind) >= 0) { oops++; sfx('oops'); rest(H, kind); return; }
      if (FAKES.indexOf(kind) >= 0) {   // 不能啄：只提示
        oops++; sfx('oops');
        say(kind === 'baby_bird' ? '🐣 那是小鳥寶寶，不是蟲喔！不要啄牠！' : '🐿️ 那是小松鼠，不是蟲喔！不要啄牠！', 1600);
        oopsShow(H, kind, 1100 / fast, 1100 / fast);   // 家長 12-22：任務版、一般挑戰也演抱歉＋嚇一跳（不用休息）
        return;
      }
      H.t = 0; H.kind = null; H.el.classList.add('hit'); flyTo(H); sfx('peck');
      got++; lvGot++; hud();
      later(function () { down(H); }, 260);
      if (!king && lvGot >= LV.goal) { running = false; later(levelDone, 500); }
      else if (!king && lvGot === 1 && lvIdx === startLv) say('啄到了！繼續抓蟲！', 1200);
    }

    /* ---------- 關卡 ---------- */
    function hud() {
      if (king) {
        var left = Math.max(0, SEC - Math.floor((Date.now() - t0) / 1000));
        hudLv.textContent = '👑 ⏱ ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
        hudProg.textContent = '🐛 ' + got + ' 隻';
        return;
      }
      hudLv.textContent = (mode === 'challenge' && !o.test ? '' : MODES[mode] + '・') + '第 ' + (lvIdx + 1) + ' 關';
      hudProg.textContent = '🐛 ' + lvGot + ' / ' + LV.goal;
    }
    function startLevel(i) {
      lvIdx = i; LV = LEVELS[i]; lvGot = 0;
      makeHoles(LV.holes); hud();
    }
    function go() { running = true; later(popOne, 400 / fast); }
    function showCard(html, btns) {
      return new Promise(function (res) {
        card.innerHTML = html + '<div class="rg-acts">' + btns.map(function (b) { return '<button type="button" class="btn' + (b.primary ? ' primary' : '') + '" data-testid="' + b.tid + '" data-v="' + b.v + '">' + b.label + '</button>'; }).join('') + '</div>';
        card.hidden = false;
        card.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { card.hidden = true; res(b.getAttribute('data-v')); }); });
      });
    }
    function clearHoles() { holes.forEach(function (H) { if (H.kind) down(H); }); }
    var finish;
    async function levelDone() {
      clearAll(); clearHoles(); sfx('win');
      if (lvIdx >= lastLv) {
        await showCard('<h3>🎉 大樹的蟲都抓光了！</h3><p>' + (o.name || '你') + '和啄木鳥一起把蟲抓光，大樹好開心！</p><p class="rg-sum">抓到 ' + got + ' 隻蟲</p>', [{ v: 'end', label: '完成', tid: 'wp-end', primary: true }]);
        finish(true); return;
      }
      var nxt = LEVELS[lvIdx + 1];
      await showCard('<h3>✅ 第 ' + (lvIdx + 1) + ' 關完成！</h3><p>下一關要抓 ' + nxt.goal + ' 隻，樹洞變多、蟲也會跑得快一點' + (nxt.fake && !LV.fake ? '。<br>小心！小鳥寶寶和小松鼠也會探頭，<b>不要啄牠們</b>！' : '！') + '</p>', [{ v: 'next', label: '下一關 ▶', tid: 'wp-next', primary: true }]);
      startLevel(lvIdx + 1); say(''); go();
    }
    async function kingEnd() {
      running = false; clearAll(); clearHoles(); sfx('win'); hud();
      clearInterval(restTick); restUntil = 0; restEl.hidden = true; el.classList.remove('wp-resting'); bird.classList.remove('sorry'); bird.src = IMG + 'wp_bird_idle.webp';
      await showCard('<h3>⏱ 時間到！</h3><p>' + (o.name || '你') + '抓到了 <b>' + got + '</b> 隻蟲！</p>', [{ v: 'end', label: '完成', tid: 'wp-end', primary: true }]);
      finish(true);
    }

    cur = function () { return holes.filter(function (H) { return H.kind; }).map(function (H) { return { hole: H.k, kind: H.kind, bug: BUGS.indexOf(H.kind) >= 0 }; }); };
    return new Promise(function (resolve) {
      finish = function (done) {
        cur = null; running = false; clearAll(); clearTimeout(sayT); clearTimeout(birdT); clearInterval(restTick); el.remove();
        resolve({ done: done, levels: king ? 0 : lvIdx - startLv + (done ? 1 : 0), got: got, oops: oops, miss: miss, mode: mode });
      };
      el.querySelector('.rg-x').addEventListener('click', function () { finish(false); });
      if (king) makeHoles(KING.holes); else startLevel(lvIdx);
      var guide = '<p>蟲在咬大樹！蟲從樹洞探出頭的時候，<b>點蟲</b>，啄木鳥就會飛過去把牠啄掉。</p>' +
        '<div class="wp-legend"><span><img alt="" src="' + src('caterpillar') + '"><img alt="" src="' + src('beetle') + '">✅ 要啄</span><span><img alt="" src="' + src('baby_bird') + '"><img alt="" src="' + src('squirrel_peek') + '">🚫 不要啄</span></div>';
      var note = king ? '<p class="rg-note rg-king">👑 王者挑戰：' + SEC + ' 秒內，蟲會越冒越快，看你能抓到幾隻！點到小鳥寶寶或松鼠，啄木鳥要<b>休息 2 秒</b>喔！</p>'
        : '<p class="rg-note">沒點到也沒關係，蟲還會再跑出來。' + (mode === 'story' ? '要過 2 關喔！' : '') + '</p>';
      showCard('<h3>🐦 啄木鳥幫樹抓蟲' + (mode === 'story' ? '' : '・' + MODES[mode]) + '</h3>' + guide + note, [{ v: 'go', label: '開始 ▶', tid: 'wp-start', primary: true }]).then(function () {
        if (king) { t0 = Date.now(); hud(); tick = setInterval(function () { hud(); if (Date.now() - t0 >= SEC * 1000) kingEnd(); }, 200); }
        go();
      });
    });
  }

  /** 家長試玩選單；回傳 Promise：{ mode, from } 或 null */
  function testMenu() {
    return new Promise(function (res) {
      var el = document.createElement('div');
      el.id = 'wp-menu'; el.className = 'railgame'; el.setAttribute('data-testid', 'wp-menu');
      el.innerHTML = '<div class="rg-card rg-menu"><h3>🐦 啄木鳥幫樹抓蟲（試玩，不存檔）</h3><p>木島第 20 格的任務版、之後木島小遊戲格的一般／王者挑戰版都在這裡試玩。</p>' +
        '<p class="rg-note">模式：</p><div class="rg-acts rg-mode">' + [['story', '任務版（2 關）'], ['challenge', '一般挑戰'], ['king', '👑 王者 1 分鐘']].map(function (x) { return '<button type="button" class="btn small' + (x[0] === 'challenge' ? ' on' : '') + '" data-testid="wp-mode-' + x[0] + '" data-md="' + x[0] + '" aria-pressed="' + (x[0] === 'challenge') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="rg-acts">' + LEVELS.map(function (L, i) { return '<button type="button" class="btn' + (i ? '' : ' primary') + '" data-testid="wp-from-' + i + '" data-from="' + i + '">' + (i ? '從第 ' + (i + 1) + ' 關開始' : '開始玩') + '<small>' + L.holes.length + ' 個樹洞・抓 ' + L.goal + ' 隻' + (L.fake ? '・有小鳥寶寶和松鼠' : '') + '</small></button>'; }).join('') +
        '<button type="button" class="btn" data-testid="wp-back" data-from="-1">← 回上一頁</button></div></div>';
      document.body.appendChild(el);
      var md = 'challenge';
      el.querySelectorAll('[data-md]').forEach(function (b) {
        b.addEventListener('click', function () {
          md = b.getAttribute('data-md');
          el.querySelectorAll('[data-md]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        });
      });
      el.querySelectorAll('[data-from]').forEach(function (b) {
        b.addEventListener('click', function () { var f = +b.getAttribute('data-from'); el.remove(); res(f === -1 ? null : { mode: md, from: md === 'story' ? Math.min(f, 1) : f, test: true }); });
      });
    });
  }

  window.CGPWood = { play: play, testMenu: testMenu, assets: assets, LEVELS: LEVELS, KING: KING, kingStars: kingStars, MODES: MODES, peek: function () { return cur ? cur() : []; } };
})();
