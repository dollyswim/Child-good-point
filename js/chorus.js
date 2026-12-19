/* 親子集點 — 森林合唱團（2026-12-19；docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md 第三節、美術 docs/gold_wood/WOOD_GAMES_ART_PROMPTS.md 第二節）
 * 樹樁小舞台上站著小鳥、青蛙、蟋蟀。森林小精靈指揮，歌手依序唱一段，孩子照順序點回去，一次比一次長（像「我說你做」）。
 *   每位歌手顏色、形狀、位置、聲音都不一樣；輪到誰唱，誰就換成唱歌的圖、跳一下、發光（手機靜音也能玩）。聲音用 Web Audio 合成。
 * 模式（家長 12-19）：
 *   story＝第 50 格任務版（2 關：記 3 個、4 個音）；challenge＝木島小遊戲一般挑戰版（3 關：記 4、5、6 個音）；
 *     每關從 2 個音開始，每答對一次加 1 個，記到目標長度就過關。點錯：小精靈說「再聽一次」，重唱同一段（不會失敗）。
 *   king＝👑 王者挑戰版：一直加長、唱得越來越快，點錯扣 1 個音符生命（3 個），扣光結束，算最長記到幾個音。
 * 不碰存檔：結果交給呼叫的人寫入。家長試玩 #chorus-test。
 * 圖（木島，不放 SHELL，第一次用才下載）：images/wood/games/chorus_*.webp；指揮沿用 images/wood/elf.webp。
 * 自動測試：window.__cgpChFast（時間倍數，>1 比較快）；CGPChorus.peek() 回傳 { phase: 'sing'|'input'|'wait', seq, pos }。
 */
(function () {
  'use strict';
  var IMG = 'images/wood/games/';
  /** 三位歌手：x＝在舞台上的位置（%），聲音各不相同 */
  var SINGERS = [
    { id: 'bird', name: '小鳥', x: 27 },
    { id: 'frog', name: '青蛙', x: 50 },
    { id: 'cricket', name: '蟋蟀', x: 73 }
  ];
  /** len＝記到幾個音過關；gap＝每個音間隔（毫秒） */
  var STORY_LEVELS = [{ len: 3, gap: 750 }, { len: 4, gap: 750 }];
  var LEVELS = [{ len: 4, gap: 720 }, { len: 5, gap: 680 }, { len: 6, gap: 620 }];
  var KING = { lives: 3, gap: [650, 380] };   // 王者：一段比一段快（每多 1 個音快 30 毫秒，最快 380）
  /** 王者挑戰給星（最長記到幾個音）：0～3 ⭐1、4～5 ⭐3、6～7 ⭐5、8 以上 ⭐8＋神祕寶箱（家長試玩後再調；正式規則在 game.js 的 WOOD_GAMES.chorus.king） */
  var KING_STARS = [[8, 8], [6, 5], [4, 3], [0, 1]];
  function kingStars(n) { if (window.CGPGame && window.CGPGame.woodKingStars) return window.CGPGame.woodKingStars(n, 'chorus');
    n = Math.max(0, Math.floor(Number(n) || 0)); return KING_STARS.filter(function (r) { return n >= r[0]; })[0][1]; }
  var MODES = { story: '任務版', challenge: '一般挑戰版', king: '👑 王者挑戰版' };
  var cur = null;

  function assets() {
    var a = [IMG + 'chorus_bg.webp', 'images/wood/elf.webp'];
    SINGERS.forEach(function (s) { a.push(IMG + 'chorus_' + s.id + '_idle.webp', IMG + 'chorus_' + s.id + '_sing.webp'); });
    return a;
  }

  /**
   * 玩一局。o：{ mode: 'story'|'challenge'|'king', from: 0～2, sound, reduceMotion, name, test }
   * 回傳 Promise：resolve({ done, levels: 過了幾關, best: 王者最長記到幾個音, wrong: 點錯幾次, mode })
   */
  function play(o) {
    o = o || {};
    var mode = o.mode === 'story' || o.mode === 'king' ? o.mode : 'challenge', king = mode === 'king';
    var LVS = mode === 'story' ? STORY_LEVELS : LEVELS;
    var fast = Math.max(0.2, Number(window.__cgpChFast) || 1);
    var lvIdx = king ? 0 : Math.max(0, Math.min(LVS.length - 1, o.from || 0)), startLv = lvIdx;
    var seq = [], pos = 0, phase = 'wait', lives = KING.lives, best = 0, wrong = 0, timers = [], closed = false, finish;
    var el = document.createElement('div');
    el.id = 'chorus'; el.className = 'railgame ch-game'; el.setAttribute('data-testid', 'chorus');
    el.innerHTML = '<div class="rg-box ch-box"><img class="ch-bg" alt="" draggable="false" src="' + IMG + 'chorus_bg.webp">' +
      '<div class="ch-stage">' + SINGERS.map(function (s) {
        return '<button type="button" class="ch-singer ch-' + s.id + '" style="left:' + s.x + '%" data-singer="' + s.id + '" data-testid="ch-singer-' + s.id + '" aria-label="' + s.name + '" disabled>' +
          '<img alt="" draggable="false" src="' + IMG + 'chorus_' + s.id + '_idle.webp"></button>';
      }).join('') + '</div>' +
      '<img class="ch-elf" alt="森林小精靈指揮" draggable="false" src="images/wood/elf.webp">' +
      '<div class="rg-hud"><span class="rg-lv" data-testid="ch-level"></span><span class="rg-prog" data-testid="ch-prog"></span></div>' +
      '<button type="button" class="rg-x" data-testid="ch-quit" aria-label="離開">✕</button>' +
      '<p class="rg-say" data-testid="ch-say" aria-live="polite"></p><div class="rg-card" hidden></div></div>';
    document.body.appendChild(el);
    var sayEl = el.querySelector('.rg-say'), card = el.querySelector('.rg-card'), elf = el.querySelector('.ch-elf');
    var hudLv = el.querySelector('.rg-lv'), hudProg = el.querySelector('.rg-prog');
    var btns = {};
    el.querySelectorAll('.ch-singer').forEach(function (b) { btns[b.getAttribute('data-singer')] = b; });
    if (o.reduceMotion) el.classList.add('ch-rm');

    /* ---------- 音效（Web Audio 合成，各歌手不同音色） ---------- */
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
        if (name === 'bird') { tone([1050, 1450], 0, 0.12, 'sine', 0.2); tone([1250, 1700], 0.14, 0.14, 'sine', 0.2); }   // 啾啾
        else if (name === 'frog') { tone([200, 150], 0, 0.11, 'square', 0.08); tone([190, 140], 0.16, 0.13, 'square', 0.08); }   // 呱呱
        else if (name === 'cricket') { [0, 0.06, 0.12, 0.18].forEach(function (t) { tone([3100], t, 0.035, 'triangle', 0.1); }); }   // 唧唧唧唧
        else if (name === 'oops') { tone([440, 330], 0, 0.3, 'triangle', 0.14); }
        else if (name === 'ok') { [659, 784].forEach(function (f, i) { tone([f], i * 0.1, 0.16); }); }
        else if (name === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { tone([f], i * 0.12, 0.25); }); }
      } catch (e) { /* 沒聲音也能玩 */ }
    }
    var sayT = 0;
    function say(t, ms) { sayEl.textContent = t; clearTimeout(sayT); if (ms) sayT = setTimeout(function () { sayEl.textContent = ''; }, ms); }
    function wait(ms) { return new Promise(function (r) { timers.push(setTimeout(r, ms / fast)); }); }
    function clearAll() { timers.forEach(clearTimeout); timers = []; }
    function name(id) { return SINGERS.filter(function (s) { return s.id === id; })[0].name; }

    /** 唱一個音：換唱歌圖、跳一下、發光 */
    function sing(id, ms) {
      var b = btns[id], img = b.querySelector('img');
      img.src = IMG + 'chorus_' + id + '_sing.webp'; b.classList.remove('sing'); void b.offsetWidth; b.classList.add('sing');
      sfx(id);
      var t = setTimeout(function () { img.src = IMG + 'chorus_' + id + '_idle.webp'; b.classList.remove('sing'); }, (ms || 420) / fast);
      timers.push(t);
    }
    function setInput(on) {
      phase = on ? 'input' : (phase === 'input' ? 'wait' : phase);
      el.classList.toggle('ch-turn', on);
      Object.keys(btns).forEach(function (k) { btns[k].disabled = !on; });
    }
    function gapNow() {
      if (king) return Math.max(KING.gap[1], KING.gap[0] - 30 * Math.max(0, seq.length - 2));
      return LVS[lvIdx].gap;
    }
    function addNote() {
      var last = seq[seq.length - 1], pick;
      do { pick = SINGERS[Math.floor(Math.random() * SINGERS.length)].id; } while (pick === last && Math.random() < 0.7);   // 少一點連續同一位，比較好記
      seq.push(pick);
    }

    /* ---------- 流程 ---------- */
    function hud() {
      if (king) {
        hudLv.textContent = '👑 ' + '🎵'.repeat(lives) + '🤍'.repeat(KING.lives - lives);
        hudProg.textContent = '最長 ' + best + ' 個音';
        return;
      }
      hudLv.textContent = (mode === 'challenge' && !o.test ? '' : MODES[mode] + '・') + '第 ' + (lvIdx + 1) + ' 關';
      hudProg.textContent = '🎵 ' + seq.length + ' / ' + LVS[lvIdx].len + ' 個音';
    }
    async function perform() {   // 小精靈指揮、歌手照順序唱
      setInput(false); phase = 'sing'; pos = 0; hud();
      el.classList.add('ch-conduct');
      say('🎼 仔細聽！' + seq.length + ' 個音');
      await wait(700);
      for (var i = 0; i < seq.length; i++) {
        if (closed) return;
        var g = gapNow();
        sing(seq[i], Math.min(480, g * 0.75));
        await wait(g);
      }
      if (closed) return;
      el.classList.remove('ch-conduct');
      say('👉 換你了！照順序點歌手');
      setInput(true);
    }
    function tap(id) {
      if (phase !== 'input' || closed) return;
      if (id !== seq[pos]) {   // 點錯
        wrong++; setInput(false); phase = 'wait'; sfx('oops');
        btns[id].classList.add('no'); timers.push(setTimeout(function () { btns[id].classList.remove('no'); }, 400));
        if (king) {
          lives--; hud();
          if (lives <= 0) { say('🎵 音符用完了！'); timers.push(setTimeout(kingEnd, 700 / fast)); return; }
          say('差一點！第 ' + (pos + 1) + ' 個是' + name(seq[pos]) + '。再聽一次喔', 0);
        } else say('差一點！第 ' + (pos + 1) + ' 個是' + name(seq[pos]) + '。再聽一次喔', 0);
        wait(1500).then(function () { if (!closed) perform(); });
        return;
      }
      sing(id, 380); pos++;
      if (pos < seq.length) return;
      setInput(false); phase = 'wait';   // 整段答對
      if (king) {
        best = Math.max(best, seq.length); hud(); sfx('ok');
        say('👏 答對了！再加 1 個音');
        wait(1000).then(function () { if (closed) return; addNote(); perform(); });
        return;
      }
      if (seq.length >= LVS[lvIdx].len) { sfx('win'); wait(700).then(levelDone); return; }
      sfx('ok'); say('👏 答對了！再加 1 個音');
      wait(1000).then(function () { if (closed) return; addNote(); perform(); });
    }
    function showCard(html, bs) {
      return new Promise(function (res) {
        card.innerHTML = html + '<div class="rg-acts">' + bs.map(function (b) { return '<button type="button" class="btn' + (b.primary ? ' primary' : '') + '" data-testid="' + b.tid + '" data-v="' + b.v + '">' + b.label + '</button>'; }).join('') + '</div>';
        card.hidden = false;
        card.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { card.hidden = true; res(b.getAttribute('data-v')); }); });
      });
    }
    function startLevel(i) { lvIdx = i; seq = []; addNote(); addNote(); hud(); }
    async function levelDone() {
      if (closed) return;
      if (lvIdx >= LVS.length - 1) {
        await showCard('<h3>🎉 排練成功！</h3><p>' + (o.name || '你') + '記住了 ' + seq.length + ' 個音的順序，森林合唱團唱得好好聽！</p>', [{ v: 'end', label: '完成', tid: 'ch-end', primary: true }]);
        finish(true); return;
      }
      await showCard('<h3>✅ 第 ' + (lvIdx + 1) + ' 關完成！</h3><p>下一關要記 ' + LVS[lvIdx + 1].len + ' 個音' + (LVS[lvIdx + 1].gap < LVS[lvIdx].gap ? '，大家會唱得快一點' : '') + '！</p>', [{ v: 'next', label: '下一關 ▶', tid: 'ch-next', primary: true }]);
      startLevel(lvIdx + 1); perform();
    }
    async function kingEnd() {
      if (closed) return;
      setInput(false); phase = 'wait'; sfx('win'); hud();
      await showCard('<h3>🎵 合唱結束！</h3><p>' + (o.name || '你') + '最長記住了 <b>' + best + '</b> 個音！</p>', [{ v: 'end', label: '完成', tid: 'ch-end', primary: true }]);
      finish(true);
    }

    cur = function () { return { phase: phase, seq: seq.slice(), pos: pos }; };
    return new Promise(function (resolve) {
      finish = function (done) {
        closed = true; cur = null; clearAll(); clearTimeout(sayT); el.remove();
        resolve({ done: done, levels: king ? 0 : lvIdx - startLv + (done ? 1 : 0), best: best, wrong: wrong, mode: mode });
      };
      el.querySelector('.rg-x').addEventListener('click', function () { finish(false); });
      Object.keys(btns).forEach(function (k) {
        btns[k].addEventListener('pointerdown', function (e) { e.preventDefault(); tap(k); });
        btns[k].addEventListener('click', function (e) { if (e.detail === 0) tap(k); });   // 鍵盤／自動測試
      });
      startLevel(lvIdx);
      var guide = '<p>小精靈指揮，歌手會照順序唱歌。<b>仔細聽、仔細看</b>，再照一樣的順序點歌手！</p>' +
        '<div class="ch-legend">' + SINGERS.map(function (s) { return '<span><img alt="" src="' + IMG + 'chorus_' + s.id + '_idle.webp">' + s.name + '</span>'; }).join('') + '</div>';
      var note = king ? '<p class="rg-note rg-king">👑 王者挑戰：一段比一段長、越唱越快！點錯會用掉 1 個音符（共 ' + KING.lives + ' 個），看你最長能記住幾個音！</p>'
        : '<p class="rg-note">點錯沒關係，會再唱一次。' + (mode === 'story' ? '要過 2 關喔！' : '要過 3 關喔！') + '</p>';
      showCard('<h3>🎶 森林合唱團' + (mode === 'story' ? '' : '・' + MODES[mode]) + '</h3>' + guide + note, [{ v: 'go', label: '開始 ▶', tid: 'ch-start', primary: true }]).then(function () { perform(); });
    });
  }

  /** 家長試玩選單；回傳 Promise：{ mode, from } 或 null */
  function testMenu() {
    return new Promise(function (res) {
      var el = document.createElement('div');
      el.id = 'ch-menu'; el.className = 'railgame'; el.setAttribute('data-testid', 'ch-menu');
      el.innerHTML = '<div class="rg-card rg-menu"><h3>🎶 森林合唱團（試玩，不存檔）</h3><p>木島第 50 格的任務版、木島小遊戲格的一般／王者挑戰版都在這裡試玩。</p>' +
        '<p class="rg-note">模式：</p><div class="rg-acts rg-mode">' + [['story', '任務版（記 3、4 個）'], ['challenge', '一般挑戰'], ['king', '👑 王者']].map(function (x) { return '<button type="button" class="btn small' + (x[0] === 'challenge' ? ' on' : '') + '" data-testid="ch-mode-' + x[0] + '" data-md="' + x[0] + '" aria-pressed="' + (x[0] === 'challenge') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="rg-acts">' + LEVELS.map(function (L, i) { return '<button type="button" class="btn' + (i ? '' : ' primary') + '" data-testid="ch-from-' + i + '" data-from="' + i + '">' + (i ? '從第 ' + (i + 1) + ' 關開始' : '開始玩') + '<small>一般挑戰：記 ' + L.len + ' 個音</small></button>'; }).join('') +
        '<button type="button" class="btn" data-testid="ch-back" data-from="-1">← 回上一頁</button></div></div>';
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

  window.CGPChorus = { play: play, testMenu: testMenu, assets: assets, LEVELS: LEVELS, STORY_LEVELS: STORY_LEVELS, KING: KING, kingStars: kingStars, MODES: MODES, SINGERS: SINGERS, peek: function () { return cur ? cur() : null; } };
})();
