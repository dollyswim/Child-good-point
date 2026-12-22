/* 親子集點 — 疊木頭蓋樹屋（2026-12-19；docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md 第三節 3、美術 docs/gold_wood/WOOD_GAMES_ART_PROMPTS.md 第三節）
 * 家長 12-19 改成「照設計圖仿拼」：角落有一張設計圖小圖（點一下放大），孩子照著把木頭疊到平台上，放上去就受重力（Matter.js 2D 物理），不穩就會倒。
 *   評分＝完成度＋相似度：設計圖每一塊，平台上有同種類、同方向、位置在附近的木頭就算對；多放的木頭會扣相似度。站穩才算。
 * 操作：拖曳材料到平台上方放開；或先點材料、再點想放的位置（按住可以左右移動看預覽）。
 *   半透明預覽會顯示木頭「往下落到哪裡」（從上方輕輕放下），放開才真的放上去。「🔄 轉一轉」：長木板、短木頭直放／橫放。
 *   任務版有對齊輔助：靠近設計圖的位置就吸過去對齊（一般挑戰、王者沒有）。
 * 不懲罰：掉下去的木頭回到材料區；「↺ 重來」；不扣星、不限次數。
 * 限時（家長 12-20）：任務版、一般挑戰每關 3 分鐘（LEVEL_SEC）。任務版時間到還沒蓋好，森林小精靈用魔法幫忙蓋完（照樣算完成）；
 * 模式（家長 12-19）：
 *   story＝第 59 格任務版（1 關，蓋得和設計圖一模一樣、站穩 3 秒就完成）；
 *   challenge＝木島小遊戲一般挑戰版（3 關，造型越來越難，每關 3 分鐘；全對自動結束這關，或按「✅ 蓋好了」、時間到，照相似度給星 TIERS：60% 以下 ⭐1、60～79% ⭐2、80% 以上 ⭐3）；
 *   king＝👑 王者挑戰版：最難的造型、限時 2 分鐘，時間到（或按蓋好了）算相似度（%）給星。
 * 物理（手感）：摩擦力高、反彈 0、開啟休眠、碰撞精度調高；全部停住時不計算；離開畫面（visibilitychange）時暫停。
 * 不碰存檔：結果交給呼叫的人寫入。家長試玩 #treehouse-test。
 * 圖（木島，不放 SHELL，第一次用才下載）：images/wood/games/th_*.webp；Matter.js 在 js/vendor/（走圖片快取，第一次玩才下載）。
 * 自動測試：window.__cgpThFast（時間倍數，>1 比較快）；CGPTreehouse.peek()（含 plan、score）；CGPTreehouse.drop(kind, x, rot) 用和孩子一樣的方式放一塊木頭。
 */
(function () {
  'use strict';
  var IMG = 'images/wood/games/';
  var MATTER_SRC = 'js/vendor/matter-0.20.0.min.js';
  /** 世界座標：900×1600（和 9:16 的畫面一樣比例） */
  var W = 900, H = 1600, TOP = 840, PLAT = { x: 450, w: 480, imgH: 217 }, SKY = 120;
  /** 木頭：w、h 是世界座標的大小；rot＝可以轉 */
  var KINDS = {
    plank: { name: '長木板', img: 'th_plank_long.webp', w: 300, h: 66, rot: true },
    block: { name: '短木頭', img: 'th_block_short.webp', w: 140, h: 71, rot: true },
    log: { name: '圓木', img: 'th_log.webp', w: 100, h: 100 },
    roof: { name: '屋頂', img: 'th_roof.webp', w: 280, h: 150 }
  };
  var ORDER = ['plank', 'block', 'log', 'roof'];
  /** 工具按鈕圖示（家長 12-20：四顆要一眼分得出來；不用 emoji，手機上 🔄、✅ 都是一樣的方塊） */
  var SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">';
  var ICON = {
    rot: SVG + '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3v5h-5"/></svg>',
    undo: SVG + '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H10"/></svg>',
    reset: SVG + '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v5M14 11v5"/></svg>',
    ok: SVG + '<path d="M4 12.5 9.5 18 20 6"/></svg>'
  };
  /**
   * 設計圖：照順序放的木頭 [種類, x, 直放?]，每塊從上面輕輕放下（和孩子放的方式一樣），落點就是目標位置；材料＝設計圖用到的木頭。
   * 每張都在 Node 用同樣的物理參數模擬過，照著蓋站得穩（縮小後、照 10 單位格點放也穩）。
   * 設計圖比平台寬的，整張（木頭大小和位置）等比例縮小到放得進平台（家長 12-20），見 planScale()。
   */
  var STORY_LEVELS = [{ name: '小紅松鼠的小樹屋', plan: [['block', 300, 1], ['block', 600, 1], ['log', 450, 0], ['plank', 450, 0], ['roof', 450, 0]] }];
  /** 一般挑戰：每關一個題庫，每次隨機抽一張（家長 12-20：每關 3 張；第 1 關 7 塊、第 2 關 9 塊、第 3 關 12 塊） */
  var LEVELS = [
    [{ name: '兩層樓樹屋', plan: [['block', 300, 1], ['block', 600, 1], ['plank', 450, 0], ['block', 380, 1], ['block', 520, 1], ['plank', 450, 0], ['roof', 450, 0]] },
      { name: '有煙囪的樹屋', plan: [['plank', 450, 0], ['block', 330, 1], ['block', 570, 1], ['log', 450, 0], ['plank', 450, 0], ['block', 450, 0], ['roof', 450, 0]] },
      { name: '高腳兩層樹屋', plan: [['block', 450, 0], ['plank', 330, 1], ['plank', 570, 1], ['plank', 450, 0], ['block', 380, 1], ['block', 520, 1], ['roof', 450, 0]] }],
    [{ name: '墊高兩層樹屋', plan: [['block', 300, 0], ['block', 600, 0], ['block', 300, 1], ['block', 600, 1], ['plank', 450, 0], ['block', 380, 1], ['block', 520, 1], ['plank', 450, 0], ['roof', 450, 0]] },
      { name: '三層煙囪樹屋', plan: [['plank', 450, 0], ['block', 330, 1], ['block', 570, 1], ['plank', 450, 0], ['block', 380, 1], ['block', 520, 1], ['plank', 450, 0], ['block', 450, 0], ['roof', 450, 0]] },
      { name: '寬地板樹屋', plan: [['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['plank', 300, 0], ['plank', 600, 0], ['block', 330, 1], ['block', 570, 1], ['plank', 450, 0], ['roof', 450, 0]] }],
    [{ name: '三層樓大樹屋', plan: [['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['plank', 300, 0], ['plank', 600, 0], ['block', 330, 1], ['block', 570, 1], ['plank', 450, 0], ['block', 380, 1], ['block', 520, 1], ['plank', 450, 0], ['roof', 450, 0]] },
      { name: '高腳寬樹屋', plan: [['block', 250, 1], ['block', 450, 1], ['block', 650, 1], ['plank', 300, 0], ['plank', 600, 0], ['block', 230, 1], ['block', 370, 1], ['block', 530, 1], ['block', 670, 1], ['plank', 300, 0], ['plank', 600, 0], ['roof', 450, 0]] },
      { name: '閣樓寬樹屋', plan: [['block', 250, 1], ['block', 450, 1], ['block', 650, 1], ['plank', 300, 0], ['plank', 600, 0], ['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['block', 330, 1], ['block', 570, 1], ['plank', 450, 0], ['roof', 450, 0]] }]
  ];
  /** 王者：題庫 4 張，每張 16 塊（家長 12-20：積木數多 1 倍），兩棟並排的寬造型 */
  var KING = { seconds: 120, plans: [
    { name: '雙子樹屋', plan: [['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['plank', 300, 0], ['plank', 600, 0], ['block', 190, 1], ['block', 410, 1], ['block', 490, 1], ['block', 710, 1], ['plank', 300, 0], ['plank', 600, 0], ['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['roof', 300, 0], ['roof', 600, 0]] },
    { name: '高腳雙子樹屋', plan: [['block', 250, 1], ['block', 450, 1], ['block', 650, 1], ['plank', 300, 0], ['plank', 600, 0], ['block', 190, 1], ['block', 410, 1], ['block', 490, 1], ['block', 710, 1], ['plank', 300, 0], ['plank', 600, 0], ['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['roof', 300, 0], ['roof', 600, 0]] },
    { name: '松鼠公寓', plan: [['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['plank', 300, 0], ['plank', 600, 0], ['block', 230, 1], ['block', 370, 1], ['block', 530, 1], ['block', 670, 1], ['plank', 300, 0], ['plank', 600, 0], ['block', 450, 0], ['block', 330, 1], ['block', 570, 1], ['plank', 450, 0], ['roof', 450, 0]] },
    { name: '兩棟連排樹屋', plan: [['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['plank', 300, 0], ['plank', 600, 0], ['block', 230, 1], ['block', 370, 1], ['block', 530, 1], ['block', 670, 1], ['plank', 300, 0], ['plank', 600, 0], ['block', 300, 0], ['block', 450, 0], ['block', 600, 0], ['roof', 300, 0], ['roof', 600, 0]] }
  ] };
  /** 設計圖比平台寬就縮小：以平台中心為準，最外側的木頭要在平台裡面 */
  function planScale(plan) {
    var half = 0;
    plan.forEach(function (st) { var K = KINDS[st[0]]; half = Math.max(half, Math.abs(st[1] - PLAT.x) + (st[2] && K.rot ? K.h : K.w) / 2); });
    return Math.min(1, (PLAT.w / 2 - 6) / half);
  }
  /** 從題庫抽一張：window.__cgpThPick（數字）給自動測試指定第幾張；同一個題庫不會連續抽到同一張 */
  var lastPick = {};
  function pick(pool, key) {
    if (typeof window.__cgpThPick === 'number') return pool[window.__cgpThPick % pool.length];
    var i = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && i === lastPick[key]) i = (i + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    lastPick[key] = i; return pool[i];
  }
  /** 任務版、一般挑戰每關限時（秒，家長 12-20）；自動測試用 o.levelSeconds 縮短 */
  var LEVEL_SEC = 180;
  /** 一般挑戰每關照相似度給星（家長 12-20，取代原本 70% 過關）：60% 以下 ⭐1、60～79% ⭐2、80% 以上 ⭐3；正式規則在 game.js 的 WOOD_GAMES.treehouse.tiers */
  var TIERS = [[80, 3], [60, 2], [0, 1]];
  function tierStars(n) { if (window.CGPGame && window.CGPGame.treehouseTier) return window.CGPGame.treehouseTier(n);
    n = Math.max(0, Math.floor(Number(n) || 0)); return TIERS.filter(function (r) { return n >= r[0]; })[0][1]; }
  /** 位置誤差：木頭中心離設計圖在這個距離內算對（世界座標；木頭會滑一點點） */
  var TOL = 45, SNAP = 70;
  /** 王者挑戰給星（時間到時的相似度 %）：0～49 ⭐1、50～74 ⭐3、75～89 ⭐5、90 以上 ⭐8＋神祕寶箱（家長試玩後再調；正式規則在 game.js 的 WOOD_GAMES.treehouse.king） */
  var KING_STARS = [[90, 8], [75, 5], [50, 3], [0, 1]];
  function kingStars(n) { if (window.CGPGame && window.CGPGame.woodKingStars) return window.CGPGame.woodKingStars(n, 'treehouse');
    n = Math.max(0, Math.floor(Number(n) || 0)); return KING_STARS.filter(function (r) { return n >= r[0]; })[0][1]; }
  var MODES = { story: '任務版', challenge: '一般挑戰版', king: '👑 王者挑戰版' };
  var STABLE_MS = 3000;
  var cur = null;

  function assets() {
    return ['th_bg', 'th_base', 'th_plank_long', 'th_block_short', 'th_log', 'th_roof', 'th_done'].map(function (n) { return IMG + n + '.webp'; });
  }
  var loading = null;
  function loadMatter(o) {
    if (window.Matter) return Promise.resolve(window.Matter);
    // 2026-12-22 載入畫面：先下載物理引擎（超過 0.5 秒才顯示「準備中」），再放進 <script>（走快取）
    var pre = window.CGPLoad ? window.CGPLoad.wait([MATTER_SRC], { child: o && o.name ? { name: o.name } : null, island: 'wood' }) : Promise.resolve();
    if (!loading) loading = pre.then(function () { return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = MATTER_SRC;
      s.onload = function () { res(window.Matter); };
      s.onerror = function () { loading = null; rej(new Error('物理引擎下載失敗，請連上網路再試一次')); };
      document.head.appendChild(s);
    }); });
    return loading;
  }

  /**
   * 玩一局。o：{ mode: 'story'|'challenge'|'king', from: 0～2, sound, reduceMotion, name, test, seconds }
   * 回傳 Promise：resolve({ done, levels: 過了幾關, best: 王者最高幾公分, drops: 掉下去幾次, mode })
   */
  function play(o) {
    o = o || {};
    return loadMatter(o).then(function (M) { return run(M, o); }, function (err) {
      return { done: false, levels: 0, best: 0, drops: 0, scores: [], mode: o.mode, error: err.message };
    });
  }

  function run(M, o) {
    var mode = o.mode === 'story' || o.mode === 'king' ? o.mode : 'challenge', king = mode === 'king';
    var LVS = mode === 'story' ? STORY_LEVELS : king ? [pick(KING.plans, 'k')] : LEVELS.map(function (pool, i) { return pick(pool, i); }), snapOn = mode === 'story';
    /** 這一關的木頭尺寸（設計圖太寬時整張縮小，見 planScale） */
    var sc = 1, KS = {};
    function setScale(v) { sc = v; ORDER.forEach(function (k) { KS[k] = Object.assign({}, KINDS[k], { w: KINDS[k].w * v, h: KINDS[k].h * v }); }); }
    setScale(1);
    var fast = Math.max(0.2, Number(window.__cgpThFast) || 1);
    var lvIdx = king ? 0 : Math.max(0, Math.min(LVS.length - 1, o.from || 0)), startLv = lvIdx;
    var lastLv = o.only && !king ? lvIdx : LVS.length - 1, job = !!o.job;   // 2026-12-20 小小職人打工：只玩這 1 關、不說星星
    var awake = 0, hinted = false, phase = 'wait', closed = false, finish, timers = [], drops = 0, best = 0, scores = [], slots = [], last = { m: 0, extra: 0, score: 0 };
    var counts = {}, sel = null, rot = { plank: 0, block: 0 }, pieces = [], ghost = null, stableSince = 0, raf = 0, lastT = 0, acc = 0, kingLeft = 0, kingT = 0, scale = 1, magicUsed = false;

    var el = document.createElement('div');
    el.id = 'treehouse'; el.className = 'railgame th-game'; el.setAttribute('data-testid', 'treehouse');
    el.innerHTML = '<div class="rg-box th-box"><img class="th-bg" alt="" draggable="false" src="' + IMG + 'th_bg.webp">' +
      '<div class="th-world" data-testid="th-stage"></div>' +
      '<button type="button" class="th-plan" data-testid="th-plan" aria-label="設計圖（點一下放大）"></button>' +
      '<div class="rg-hud"><span class="rg-lv" data-testid="th-level"></span><span class="rg-prog" data-testid="th-prog"></span></div>' +
      '<button type="button" class="rg-x" data-testid="th-quit" aria-label="離開">✕</button>' +
      '<div class="th-tools th-tools-r"><button type="button" class="th-tool th-t-undo" data-testid="th-undo" aria-label="回上一步">' + ICON.undo + '<small>回上一步</small></button>' +
      '<button type="button" class="th-tool th-t-rot" data-testid="th-rotate" aria-label="轉一轉">' + ICON.rot + '<small>轉一轉</small></button></div>' +
      '<div class="th-tools th-tools-l"><button type="button" class="th-tool th-t-ok" data-testid="th-done" aria-label="蓋好了">' + ICON.ok + '<small>蓋好了</small></button>' +
      '<button type="button" class="th-tool th-t-reset" data-testid="th-reset" aria-label="重來">' + ICON.reset + '<small>重來</small></button></div>' +
      '<div class="th-tray" data-testid="th-tray">' + ORDER.map(function (k) {
        return '<button type="button" class="th-mat" data-kind="' + k + '" data-testid="th-mat-' + k + '" aria-label="' + KS[k].name + '">' +
          '<img alt="" draggable="false" src="' + IMG + KS[k].img + '"><b class="th-n"></b></button>';
      }).join('') + '</div>' +
      '<p class="rg-say" data-testid="th-say" aria-live="polite"></p><div class="rg-card" hidden></div></div>';
    document.body.appendChild(el);
    if (o.reduceMotion) el.classList.add('th-rm');
    var box = el.querySelector('.th-box'), world = el.querySelector('.th-world'), sayEl = el.querySelector('.rg-say'), card = el.querySelector('.rg-card');
    var planEl = el.querySelector('.th-plan'), tray = el.querySelector('.th-tray');
    var hudLv = el.querySelector('.rg-lv'), hudProg = el.querySelector('.rg-prog');
    var mats = {};
    el.querySelectorAll('.th-mat').forEach(function (b) { mats[b.getAttribute('data-kind')] = b; });

    /* ---------- 物理世界 ---------- */
    var engine = M.Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
    engine.gravity.y = 1;
    var OPT = { friction: 0.8, frictionStatic: 1, restitution: 0, density: 0.002, frictionAir: 0.02, slop: 0.02 };
    var STAT = { isStatic: true, friction: 1, frictionStatic: 1.2, restitution: 0 };
    var platform = M.Bodies.rectangle(PLAT.x, TOP + 50, PLAT.w, 100, STAT);
    M.Composite.add(engine.world, platform);
    var baseImg = document.createElement('img');
    baseImg.className = 'th-base'; baseImg.alt = ''; baseImg.draggable = false; baseImg.src = IMG + 'th_base.webp';
    world.appendChild(baseImg);

    function makeBody(kind, x, y, r) {
      var K = KS[kind], b;
      if (kind === 'log') b = M.Bodies.circle(x, y, K.w / 2, Object.assign({}, OPT, { frictionAir: 0.04 }));
      else if (kind === 'roof') b = M.Bodies.fromVertices(x, y, [[{ x: -K.w / 2, y: K.h / 2 }, { x: K.w / 2, y: K.h / 2 }, { x: 0, y: -K.h / 2 }]], OPT);
      else { b = M.Bodies.rectangle(x, y, K.w, K.h, OPT); if (r) M.Body.setAngle(b, Math.PI / 2); }
      if (kind === 'roof') M.Body.setPosition(b, { x: x, y: y });
      b.kind = kind;
      return b;
    }
    /** 圖片中心相對物體位置的偏移（屋頂的物體位置是三角形重心，在圖片中心下面 h/6） */
    function offY(kind) { return kind === 'roof' ? -KS.roof.h / 6 : 0; }
    function makeImg(kind, cls) {
      var im = document.createElement('img');
      im.className = 'th-piece th-' + kind + (cls ? ' ' + cls : ''); im.alt = ''; im.draggable = false; im.src = IMG + KS[kind].img;
      im.style.width = (KS[kind].w * scale) + 'px'; im.style.height = (KS[kind].h * scale) + 'px';
      world.appendChild(im);
      return im;
    }
    function placeImg(im, kind, x, y, a) {
      var oy = offY(kind), cx = x - Math.sin(a) * oy, cy = y + Math.cos(a) * oy;
      im.style.transform = 'translate(' + ((cx - KS[kind].w / 2) * scale).toFixed(1) + 'px,' + ((cy - KS[kind].h / 2) * scale).toFixed(1) + 'px) rotate(' + a.toFixed(3) + 'rad)';
    }
    function layout() {
      scale = box.clientWidth / W || 1;
      baseImg.style.width = (PLAT.w * scale) + 'px';
      baseImg.style.transform = 'translate(' + ((PLAT.x - PLAT.w / 2) * scale) + 'px,' + ((TOP - 4) * scale) + 'px)';
      pieces.forEach(function (p) { p.img.style.width = (KS[p.kind].w * scale) + 'px'; p.img.style.height = (KS[p.kind].h * scale) + 'px'; });
      if (ghost) { ghost.img.style.width = (KS[ghost.kind].w * scale) + 'px'; ghost.img.style.height = (KS[ghost.kind].h * scale) + 'px'; }
      draw();
    }
    function draw() {
      pieces.forEach(function (p) { placeImg(p.img, p.kind, p.body.position.x, p.body.position.y, p.body.angle); });
    }

    /* ---------- 設計圖 ---------- */
    /** 照設計圖的順序，每塊從上面輕輕放下（暫時的世界，放好就固定），算出每塊的目標位置 */
    function planSlots(plan) {
      var tmp = M.Engine.create(), out = [];
      M.Composite.add(tmp.world, M.Bodies.rectangle(PLAT.x, TOP + 50, PLAT.w, 100, STAT));
      plan.forEach(function (st) {
        var L = landing(st[0], PLAT.x + (st[1] - PLAT.x) * sc, st[2], M.Composite.allBodies(tmp.world));
        var b = makeBody(st[0], L.x, L.y, st[2]); M.Body.setStatic(b, true); M.Composite.add(tmp.world, b);
        out.push({ kind: st[0], r: KS[st[0]].rot ? (st[2] ? 1 : 0) : 0, x: L.x, y: L.y });
      });
      M.Engine.clear(tmp);
      return out;
    }
    /** 設計圖畫成小圖（百分比位置，跟著框縮放）：平台上方那一段 */
    function planHtml(sl) {
      var X0 = Math.min(180, Math.min.apply(null, sl.map(function (t) { var K = KS[t.kind]; return t.x - (t.r ? K.h : K.w) / 2; })) - 10), X1 = Math.max(720, Math.max.apply(null, sl.map(function (t) { var K = KS[t.kind]; return t.x + (t.r ? K.h : K.w) / 2; })) + 10), Y0 = Math.min.apply(null, sl.map(function (t) { var K = KS[t.kind]; return t.y - (t.r ? K.w : K.h) / 2; })) - 30, Y1 = TOP + 70, w = X1 - X0, hgt = Y1 - Y0;
      function im(src, x, y, kw, kh, a, cls) {
        return '<img class="' + cls + '" alt="" draggable="false" src="' + src + '" style="left:' + ((x - kw / 2 - X0) / w * 100).toFixed(2) + '%;top:' + ((y - kh / 2 - Y0) / hgt * 100).toFixed(2) + '%;width:' + (kw / w * 100).toFixed(2) + '%;height:' + (kh / hgt * 100).toFixed(2) + '%' + (a ? ';transform:rotate(90deg)' : '') + '">';
      }
      return '<span class="th-plan-in" style="padding-bottom:' + (hgt / w * 100).toFixed(1) + '%">' +
        im(IMG + 'th_base.webp', PLAT.x, TOP - 4 + PLAT.imgH / 2, PLAT.w, PLAT.imgH, 0, 'th-plan-base') +
        sl.map(function (t) { var K = KS[t.kind]; return im(IMG + K.img, t.x, t.y + offY(t.kind), K.w, K.h, t.r, 'th-plan-p'); }).join('') + '</span>';
    }
    /** 比對：設計圖每一塊找最近的同種類、同方向、在 TOL 內的木頭；回傳 { m: 對了幾塊, extra: 多放幾塊, score: 相似度 %, used: 對到的設計圖格 } */
    function vertical(p) { return Math.abs(Math.sin(p.body.angle)) > 0.7 ? 1 : 0; }
    function match() {
      var used = {}, hit = {}, m = 0;
      slots.forEach(function (t, si) {
        var bestP = -1, bd = TOL * sc + 1;
        pieces.forEach(function (p, pi) {
          if (used[pi] || p.kind !== t.kind) return;
          if (KS[t.kind].rot ? vertical(p) !== t.r : (t.kind === 'roof' && Math.abs(p.body.angle) > 0.35)) return;
          var d = Math.hypot(p.body.position.x - t.x, p.body.position.y - t.y);
          if (d < bd) { bd = d; bestP = pi; }
        });
        if (bestP >= 0) { used[bestP] = true; hit[si] = true; m++; }
      });
      var extra = pieces.length - m;
      return { m: m, extra: extra, score: Math.round(100 * m / (slots.length + extra * 0.5)), hit: hit };
    }

    /* ---------- 音效 ---------- */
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
        if (name === 'tok') { tone([520, 300], 0, 0.08, 'triangle', 0.22); }   // 叩（木頭）
        else if (name === 'oops') { tone([440, 220], 0, 0.35, 'triangle', 0.14); }
        else if (name === 'tick') { tone([880], 0, 0.08, 'sine', 0.12); }
        else if (name === 'win') { [523, 659, 784, 1047].forEach(function (f, i) { tone([f], i * 0.12, 0.25); }); }
      } catch (e) { /* 沒聲音也能玩 */ }
    }
    var sayT = 0;
    function say(t, ms) { sayEl.textContent = t; clearTimeout(sayT); if (ms) sayT = setTimeout(function () { sayEl.textContent = ''; }, ms); }
    function later(fn, ms) { timers.push(setTimeout(fn, ms / fast)); }

    /* ---------- 材料區 ---------- */
    function trayUi() {
      ORDER.forEach(function (k) {
        var b = mats[k], n = counts[k] || 0;
        b.hidden = !(k in mats0());
        b.querySelector('.th-n').textContent = '×' + n;
        b.disabled = phase !== 'build' || n <= 0;
        b.classList.toggle('on', sel === k);
        b.classList.toggle('rot', !!(KS[k].rot && rot[k]));
      });
      el.querySelector('[data-testid="th-rotate"]').disabled = phase !== 'build';
      el.querySelector('[data-testid="th-reset"]').disabled = phase !== 'build';
      el.querySelector('[data-testid="th-undo"]').disabled = phase !== 'build' || !pieces.length;
      el.querySelector('[data-testid="th-done"]').disabled = phase !== 'build';
    }
    function hud() {
      var sec = Math.max(0, Math.ceil(kingLeft / 1000));
      hudLv.textContent = king ? '👑 ⏱ ' + sec + ' 秒' : (mode === 'challenge' && !o.test ? '' : MODES[mode] + '・') + '第 ' + (lvIdx + 1) + ' 關・⏱ ' + Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2);
      el.classList.toggle('th-hurry', phase === 'build' && sec <= 20);
      hudProg.textContent = '🧩 ' + last.m + ' / ' + slots.length + ' 塊';
    }
    function select(k) {
      if (phase !== 'build' || !(counts[k] > 0)) return;
      sel = k; trayUi();
      say('放到平台上方' + (KS[k].rot ? '（可以按 🔄 轉一轉）' : ''), 2500);
    }

    /* ---------- 放木頭 ---------- */
    function allBodies() { return M.Composite.allBodies(engine.world); }
    /** 從上面往下找會落在哪裡（像吸附）：回傳 { x, y, ok } */
    function landing(kind, x, r, bodies) {
      var K = KS[kind], half = (r && K.rot ? K.w : K.h) / 2, halfW = (r && K.rot ? K.h : K.w) / 2;
      x = Math.max(halfW, Math.min(W - halfW, bodies ? x : Math.round(x / 10) * 10));   // 設計圖的位置不對齊格點（縮小後不是整數）
      if (snapOn && !bodies) x = snapX(kind, x, r);
      var b = makeBody(kind, x, SKY + half, r), bs = bodies || allBodies(), y = SKY + half, last = null;
      function hit(yy) { M.Body.setPosition(b, { x: x, y: yy }); return M.Query.collides(b, bs).length > 0; }
      if (hit(y)) return { x: x, y: y, ok: false };   // 太高了
      for (; y < TOP + 400; y += 16) { if (hit(y)) break; last = y; }
      if (y >= TOP + 400) return { x: x, y: TOP + 400, ok: true, fall: true };   // 下面什麼都沒有：會掉下去
      for (y = last; y < last + 16; y += 2) { if (hit(y + 2)) break; }
      return { x: x, y: y, ok: true };
    }
    /** 任務版對齊輔助：靠近設計圖還沒放對的位置，就吸過去 */
    function snapX(kind, x, r) {
      var hit = match().hit, bx = x, bd = SNAP * sc + 1, rr = KS[kind].rot ? (r ? 1 : 0) : 0;
      slots.forEach(function (t, si) { if (!hit[si] && t.kind === kind && t.r === rr && Math.abs(t.x - x) < bd) { bd = Math.abs(t.x - x); bx = t.x; } });
      return bx;
    }
    function showGhost(wx) {
      if (!sel) return;
      var r = KS[sel].rot ? rot[sel] : 0;
      if (!ghost || ghost.kind !== sel) { hideGhost(); ghost = { kind: sel, img: makeImg(sel, 'ghost') }; }
      var L = landing(sel, wx, r);
      ghost.at = L; ghost.r = r;
      ghost.img.classList.toggle('bad', !L.ok);
      placeImg(ghost.img, sel, L.x, L.fall ? Math.min(L.y, TOP + 120) : L.y, r ? Math.PI / 2 : 0);
    }
    function hideGhost() { if (ghost) { ghost.img.remove(); ghost = null; } }
    function drop(kind, x, r) {
      if (phase !== 'build' || !(counts[kind] > 0)) return false;
      var L = landing(kind, x, r);
      if (!L.ok) { say('太高了，放不下！', 1800); sfx('oops'); return false; }
      var b = makeBody(kind, L.x, L.fall ? SKY + KS[kind].h : L.y, r);
      M.Composite.add(engine.world, b);
      var p = { kind: kind, body: b, img: makeImg(kind) };
      pieces.push(p);
      counts[kind]--;
      if (counts[kind] <= 0 && sel === kind) sel = null;
      sfx('tok'); stableSince = 0; hinted = false; awake = 60; wantCheck = false;
      wakeAll(); trayUi(); hud(); draw(); loop();
      return true;
    }
    function wakeAll() { pieces.forEach(function (p) { M.Sleeping.set(p.body, false); }); }
    function removePiece(p, back) {
      M.Composite.remove(engine.world, p.body); p.img.remove();
      pieces.splice(pieces.indexOf(p), 1);
      if (back) counts[p.kind]++;
      wakeAll(); awake = Math.max(awake, 30);
    }
    function toWorld(e) { var r = world.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale, inStage: e.clientY < tray.getBoundingClientRect().top - 4 }; }

    /* ---------- 物理更新、檢查 ---------- */
    function settled(p) { return awake <= 0 && (p.body.isSleeping || (p.body.speed < 0.25 && Math.abs(p.body.angularVelocity) < 0.02)); }
    function step() {
      var gone = pieces.filter(function (p) { return p.body.position.y > TOP + 260 || p.body.position.x < -150 || p.body.position.x > W + 150; });
      if (gone.length) {
        gone.forEach(function (p) { removePiece(p, true); });
        drops += gone.length; sfx('oops'); stableSince = 0; wantCheck = false;
        say('掉下去了！木頭回到材料區，可以再用', 2200);
        trayUi(); hud();
      }
      if (awake > 0) return;
      var all = pieces.every(settled);
      if (all) { var mm = match(); if (mm.m !== last.m || mm.extra !== last.extra) { last = mm; hud(); } else last = mm; }
      if (phase !== 'build') return;
      if (wantCheck && all) { wantCheck = false; checkDone(); return; }
      var ok = all && last.m === slots.length && last.extra === 0;   // 和設計圖一模一樣：站穩 3 秒自動完成
      if (window.__cgpThWin) ok = all && pieces.length > 0;
      if (!king && all && !ok && !hinted && pieces.length && counts && ORDER.every(function (k) { return !(counts[k] > 0); })) {   // 木頭都用完了，還不一樣：提醒一次
        hinted = true; say('木頭都放上去了，可是和設計圖還不一樣喔！點右上角的設計圖對照看看', 4000);
      }
      if (!ok) { if (stableSince) { stableSince = 0; el.classList.remove('th-hold'); say('還沒站穩喔…', 1200); } return; }
      var now = performance.now();
      if (!stableSince) { stableSince = now; el.classList.add('th-hold'); }
      var left = Math.ceil((STABLE_MS / fast - (now - stableSince)) / (1000 / fast));
      if (left !== el._thLeft) { el._thLeft = left; if (left > 0) { say('🏠 和設計圖一樣！穩穩站住… ' + left, 0); sfx('tick'); } }
      if (now - stableSince >= STABLE_MS / fast) { stableSince = 0; el.classList.remove('th-hold'); if (king) kingTimeUp(true); else levelDone(100); }   // 王者全對也提早結束
    }
    /** 按「蓋好了」：等木頭停住再比對 */
    var wantCheck = false;
    function askDone() {
      if (phase !== 'build') return;
      if (!pieces.length) { say('還沒有放木頭喔！照右上角的設計圖蓋', 2000); return; }
      if (king) { kingTimeUp(true); return; }
      wantCheck = true; say('看看蓋得像不像…', 0); loop();
    }
    async function checkDone() {
      var mm = match(); last = mm; hud();
      if (mm.score >= 100) { levelDone(mm.score); return; }
      if (mode === 'story') { say('還差一點！對了 ' + mm.m + ' / ' + slots.length + ' 塊' + (mm.extra ? '、多放了 ' + mm.extra + ' 塊' : '') + '，點設計圖對照看看', 4500); return; }
      // 一般挑戰（家長 12-20）：沒有過關門檻，先問要不要就這樣交出去（看卡片時計時暫停）
      say('', 0); phase = 'wait'; trayUi();
      var v = await showCard('<h3>現在和設計圖有 ' + mm.score + '% 像</h3><p>對了 ' + mm.m + ' / ' + slots.length + ' 塊' + (mm.extra ? '、多放了 ' + mm.extra + ' 塊' : '') + (job ? '。</p>' : '，這關會得到 ⭐' + tierStars(mm.score) + '。</p><p class="rg-note">60% 以下 ⭐1・60～79% ⭐2・80% 以上 ⭐3</p>'),
        [{ v: 'more', label: '再蓋一下', tid: 'th-more' }, { v: 'ok', label: '就這樣交出去', tid: 'th-submit', primary: true }]);
      if (closed) return;
      if (v === 'ok') { levelDone(mm.score); return; }
      phase = 'build'; trayUi(); hud(); loop(); say('加油！還有 ' + Math.max(0, Math.ceil(kingLeft / 1000)) + ' 秒', 2000);
    }
    /** 時間到：王者算相似度；一般挑戰照現在的相似度結算這關；任務版森林小精靈用魔法幫忙蓋完 */
    function timeUp() {
      if (king) { kingTimeUp(); return; }
      if (mode === 'story') { magic(); return; }
      phase = 'settle'; sel = null; hideGhost(); trayUi(); el.classList.remove('th-hold', 'th-hurry'); stableSince = 0; wantCheck = false;
      say('⏱ 時間到！看看蓋得像不像…', 0); sfx('oops');
      var t0 = performance.now();
      (function waitSettle() {
        if (closed) return;
        if (pieces.every(settled) || performance.now() - t0 > 3000 / fast) { last = match(); hud(); levelDone(last.score, true); return; }
        timers.push(setTimeout(waitSettle, 100));
      })();
      loop();
    }
    /** 任務版時間到：森林小精靈用魔法把設計圖上的木頭一塊一塊變出來（固定不動），照樣算完成 */
    async function magic() {
      phase = 'magic'; sel = null; hideGhost(); stableSince = 0; wantCheck = false; el.classList.remove('th-hold', 'th-hurry'); magicUsed = true;
      clearAll(); counts = {}; trayUi(); el.classList.add('th-magic-on');
      say('⏱ 時間到！' + (o.npc || '森林小精靈') + '：「我來用魔法幫你蓋完！✨」', 0); sfx('win');
      for (var i = 0; i < slots.length; i++) {
        await new Promise(function (r) { later(r, o.reduceMotion ? 60 : 260); });
        if (closed) return;
        var t = slots[i], b = makeBody(t.kind, t.x, t.y, t.r); M.Body.setStatic(b, true); M.Composite.add(engine.world, b);
        pieces.push({ kind: t.kind, body: b, img: makeImg(t.kind, 'th-magic') }); draw(); sfx('tok');
      }
      last = match(); hud();
      await new Promise(function (r) { later(r, 700); });
      if (closed) return;
      phase = 'wait';
      await showCard('<h3>✨ 樹屋蓋好了！</h3><img class="th-done" alt="蓋好的樹屋" src="' + IMG + 'th_done.webp"><p>時間到了，' + (o.npc || '森林小精靈') + '用魔法幫' + (o.name || '你') + '把「' + LVS[lvIdx].name + '」蓋好了！小紅松鼠開心地住進去了。下次自己蓋蓋看吧！</p>', [{ v: 'end', label: '完成', tid: 'th-end', primary: true }]);
      finish(true);
    }
    function frame(t) {
      raf = 0;
      if (closed) return;
      var dt = Math.min(100, t - (lastT || t)); lastT = t; acc += dt * fast;
      var moving = awake > 0 || pieces.some(function (p) { return !p.body.isSleeping; });
      var n = 0;
      while (acc >= 1000 / 60 && n < 8) {
        if (awake > 0) { awake--; wakeAll(); }   // 剛放下的 1 秒內不讓木頭睡著（不然搭在角上、慢慢傾斜的木頭會被當成停住）
        if (moving) M.Engine.update(engine, 1000 / 60);
        acc -= 1000 / 60; n++;
      }
      if (n >= 8) acc = 0;
      draw(); step();
      if (phase === 'build') { kingLeft -= dt * fast; if (Math.ceil(kingLeft / 1000) !== kingT) { kingT = Math.ceil(kingLeft / 1000); hud(); } if (kingLeft <= 0) { timeUp(); } }   // 2026-12-20 每一關都限時
      if ((moving || stableSince || wantCheck || phase === 'build' || phase === 'settle') && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function loop() { if (!raf && !closed && !document.hidden) { lastT = 0; acc = 0; raf = requestAnimationFrame(frame); } }
    function onVis() { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; } else loop(); }
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', layout);

    /* ---------- 關卡 ---------- */
    function clearAll() { pieces.slice().forEach(function (p) { removePiece(p, false); }); hideGhost(); }
    function mats0() { var m = {}; LVS[lvIdx].plan.forEach(function (st) { m[st[0]] = (m[st[0]] || 0) + 1; }); return m; }
    function startLevel(i) {
      lvIdx = i; clearAll(); sel = null; stableSince = 0; wantCheck = false; hinted = false;
      counts = mats0();
      setScale(planScale(LVS[i].plan)); layout();
      slots = planSlots(LVS[i].plan);
      planEl.innerHTML = planHtml(slots) + '<small>設計圖</small>';
      planEl.classList.remove('big');
      last = { m: 0, extra: 0, score: 0 };
      if (!king) { kingLeft = (o.levelSeconds || LEVEL_SEC) * 1000; kingT = 0; }   // 每關重新計時
      layout(); trayUi(); hud();
    }
    /** 回上一步：收回最後放上去的那塊木頭（回材料區） */
    function undo() {
      if (phase !== 'build' || !pieces.length) return;
      var p = pieces[pieces.length - 1];
      removePiece(p, true);
      stableSince = 0; wantCheck = false; hinted = false; el.classList.remove('th-hold');
      trayUi(); hud(); draw(); loop(); say('收回上一塊' + KS[p.kind].name, 1500);
    }
    function reset() {
      if (phase !== 'build') return;
      clearAll();
      counts = mats0();
      sel = null; stableSince = 0; wantCheck = false; hinted = false; el.classList.remove('th-hold'); last = { m: 0, extra: 0, score: 0 };
      trayUi(); hud(); draw(); say('重來！木頭都回到材料區了', 1800);
    }
    function showCard(html, bs) {
      return new Promise(function (res) {
        card.innerHTML = html + '<div class="rg-acts">' + bs.map(function (b) { return '<button type="button" class="btn' + (b.primary ? ' primary' : '') + '" data-testid="' + b.tid + '" data-v="' + b.v + '">' + b.label + '</button>'; }).join('') + '</div>';
        card.hidden = false;
        card.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { card.hidden = true; res(b.getAttribute('data-v')); }); });
      });
    }
    function levelIntro() {
      say('照右上角的設計圖「' + LVS[lvIdx].name + '」蓋！' + (snapOn ? '放到差不多的地方，木頭會自己對齊' : '點設計圖可以放大'), 4000);
    }
    async function levelDone(score, late) {
      if (closed) return;
      phase = 'wait'; sel = null; hideGhost(); trayUi(); sfx('win'); scores.push(score); el.classList.remove('th-hurry');
      var line = (late ? '時間到！' : '') + (score >= 100 ? '和設計圖一模一樣！' : '和設計圖有 ' + score + '% 像！') + (mode === 'challenge' && !job ? '這關得到 ⭐' + tierStars(score) + '。' : '');
      if (lvIdx >= lastLv) {
        await showCard('<h3>🎉 樹屋蓋好了！</h3><img class="th-done" alt="蓋好的樹屋" src="' + IMG + 'th_done.webp"><p>' + (o.name || '你') + '蓋的「' + LVS[lvIdx].name + '」' + line + '小紅松鼠開心地住進去了！</p>', [{ v: 'end', label: '完成', tid: 'th-end', primary: true }]);
        finish(true); return;
      }
      await showCard('<h3>✅ 第 ' + (lvIdx + 1) + ' 關完成！</h3><p>' + line + '下一關是「' + LVS[lvIdx + 1].name + '」，造型更難喔！</p>', [{ v: 'next', label: '下一關 ▶', tid: 'th-next', primary: true }]);
      startLevel(lvIdx + 1); phase = 'build'; trayUi(); levelIntro(); loop();
    }
    function kingTimeUp(early) {
      phase = 'settle'; sel = null; hideGhost(); trayUi();
      say(early ? '看看蓋得像不像…' : '⏱ 時間到！看看蓋得像不像…', 0);
      var t0 = performance.now();
      (function waitSettle() {
        if (closed) return;
        if (pieces.every(settled) || performance.now() - t0 > 3000 / fast) { kingEnd(); return; }
        timers.push(setTimeout(waitSettle, 100));
      })();
      loop();
    }
    async function kingEnd() {
      if (closed) return;
      last = match(); best = last.score; scores.push(best); phase = 'over'; sfx('win'); hud();
      await showCard('<h3>🏠 蓋好了！</h3><div class="th-card-plan">' + planHtml(slots) + '<small>設計圖：' + LVS[0].name + '</small></div><p>' + (o.name || '你') + '蓋的「' + LVS[0].name + '」和設計圖有 <b>' + best + '</b>% 像！（對了 ' + last.m + ' / ' + slots.length + ' 塊' + (last.extra ? '、多放 ' + last.extra + ' 塊' : '') + '）</p>', [{ v: 'end', label: '完成', tid: 'th-end', primary: true }]);
      finish(true);
    }

    /* ---------- 操作 ---------- */
    var drag = null;
    function down(e, fromTray) {
      if (phase !== 'build') return;
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, tray: fromTray };
      try { (fromTray || world).setPointerCapture(e.pointerId); } catch (err) { /* 不支援也沒關係 */ }
      if (!fromTray && sel) { var w = toWorld(e); showGhost(w.x); }
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.id || phase !== 'build') return;
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 10) drag.moved = true;
      var w = toWorld(e);
      if (sel && w.inStage && (drag.moved || !drag.tray)) showGhost(w.x); else if (drag.tray) hideGhost();
    }
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null;
      var w = toWorld(e);
      if (phase === 'build' && sel && w.inStage && (d.moved || !d.tray) && ghost) {
        var k = ghost.kind, r = ghost.r; hideGhost(); drop(k, w.x, r);
      } else hideGhost();
    }
    tray.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.th-mat'); if (!b || b.disabled) return;
      e.preventDefault(); select(b.getAttribute('data-kind')); down(e, b);
    });
    tray.addEventListener('click', function (e) { var b = e.target.closest('.th-mat'); if (b && e.detail === 0) select(b.getAttribute('data-kind')); });   // 鍵盤
    world.addEventListener('pointerdown', function (e) { if (!sel) { if (phase === 'build') say('先點下面的木頭，再點要放的地方', 2000); return; } e.preventDefault(); down(e, null); });
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', function () { drag = null; hideGhost(); });
    el.querySelector('[data-testid="th-rotate"]').addEventListener('click', function () {
      if (phase !== 'build') return;
      if (!sel) { say('先選一塊長木板或短木頭，再轉一轉', 2000); return; }
      if (!KS[sel].rot) { say(KS[sel].name + '不用轉喔', 1600); return; }
      rot[sel] = rot[sel] ? 0 : 1; trayUi();
      say(KS[sel].name + (rot[sel] ? '直著放' : '橫著放'), 1400);
    });
    el.querySelector('[data-testid="th-reset"]').addEventListener('click', reset);
    el.querySelector('[data-testid="th-undo"]').addEventListener('click', undo);
    el.querySelector('[data-testid="th-done"]').addEventListener('click', askDone);
    planEl.addEventListener('click', function () { planEl.classList.toggle('big'); });

    cur = function () {
      return { phase: phase, level: lvIdx, counts: Object.assign({}, counts), sel: sel, top: TOP, plan: LVS[lvIdx].plan.map(function (st) { return st.slice(); }), slots: slots.slice(), score: match(),
        pieces: pieces.map(function (p) { return { kind: p.kind, x: Math.round(p.body.position.x), y: Math.round(p.body.position.y), a: +p.body.angle.toFixed(2), sleep: !!p.body.isSleeping }; }),
        stable: !!stableSince, toScreen: function (wx, wy) { var r = world.getBoundingClientRect(); return { x: r.left + wx * scale, y: r.top + wy * scale }; } };
    };
    curDrop = function (kind, x, r) { return drop(kind, x, r ? 1 : 0); };
    return new Promise(function (resolve) {
      finish = function (done) {
        closed = true; cur = null; curDrop = null; timers.forEach(clearTimeout); clearTimeout(sayT); if (raf) cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', layout);
        M.Engine.clear(engine); el.remove();
        resolve({ done: done, levels: king ? 0 : lvIdx - startLv + (done ? 1 : 0), best: best, drops: drops, scores: scores, mode: mode, magic: magicUsed,
          stars: mode === 'challenge' ? scores.reduce(function (a, n) { return a + tierStars(n); }, 0) : 0 });
      };
      el.querySelector('.rg-x').addEventListener('click', function () { finish(false); });
      startLevel(lvIdx);
      var guide = '<p><b>照設計圖蓋一間一樣的樹屋！</b>從下面拿木頭，拖到平台上方放開（或先點木頭、再點位置）。放上去就會受重力，不穩會倒喔！</p>' +
        '<div class="th-card-plan">' + planHtml(slots) + '<small>設計圖：' + LVS[lvIdx].name + '（玩的時候在右上角，點一下放大）</small></div>' +
        '<div class="th-legend">' + ORDER.map(function (k) { return '<span><img alt="" src="' + IMG + KS[k].img + '">' + KS[k].name + '</span>'; }).join('') + '</div>';
      var note = king ? '<p class="rg-note rg-king">👑 王者挑戰：最難的造型（' + LVS[0].plan.length + ' 塊）！' + Math.round((o.seconds || KING.seconds) / 60 * 10) / 10 + ' 分鐘內照設計圖蓋，時間到（或按 ✅ 蓋好了）看和設計圖有幾 % 像。</p>'
        : mode === 'story' ? '<p class="rg-note">蓋得和設計圖一樣、站穩 3 秒就完成。放到差不多的地方，木頭會自己對齊。掉下去的木頭會回到材料區。限時 ' + Math.round((o.levelSeconds || LEVEL_SEC) / 60 * 10) / 10 + ' 分鐘，時間到了' + (o.npc || '森林小精靈') + '會用魔法幫忙蓋完。</p>'
        : job ? '<p class="rg-note">打工蓋 1 間（' + Math.round((o.levelSeconds || LEVEL_SEC) / 60 * 10) / 10 + ' 分鐘）。蓋好按 ✅ 蓋好了（或時間到）就完成，不給星星。</p>'
        : '<p class="rg-note">共 ' + LVS.length + ' 關，每關 ' + Math.round((o.levelSeconds || LEVEL_SEC) / 60 * 10) / 10 + ' 分鐘。蓋好按 ✅ 蓋好了（或時間到），照和設計圖有幾 % 像給星星：60% 以下 ⭐1、60～79% ⭐2、80% 以上 ⭐3。</p>';
      showCard('<h3>🏠 疊木頭蓋樹屋' + (job ? '・打工' : mode === 'story' ? '' : '・' + MODES[mode]) + '</h3>' + guide + note, [{ v: 'go', label: '開始 ▶', tid: 'th-start', primary: true }]).then(function () {
        phase = 'build'; trayUi();
        if (king) kingLeft = (o.seconds || KING.seconds) * 1000;
        else kingLeft = (o.levelSeconds || LEVEL_SEC) * 1000;   // 2026-12-20 任務版、一般挑戰每關 3 分鐘
        levelIntro(); loop();
        hud();
      });
    });
  }
  var curDrop = null;

  /** 家長試玩選單；回傳 Promise：{ mode, from } 或 null */
  function testMenu() {
    return new Promise(function (res) {
      var el = document.createElement('div');
      el.id = 'th-menu'; el.className = 'railgame'; el.setAttribute('data-testid', 'th-menu');
      el.innerHTML = '<div class="rg-card rg-menu"><h3>🏠 疊木頭蓋樹屋（試玩，不存檔）</h3><p>木島第 59 格的任務版、木島小遊戲格的一般／王者挑戰版都在這裡試玩。</p>' +
        '<p class="rg-note">模式：</p><div class="rg-acts rg-mode">' + [['story', '任務版（1 關、會對齊、3 分鐘）'], ['challenge', '一般挑戰（每關 3 分鐘）'], ['king', '👑 王者（2 分鐘）']].map(function (x) { return '<button type="button" class="btn small' + (x[0] === 'challenge' ? ' on' : '') + '" data-testid="th-mode-' + x[0] + '" data-md="' + x[0] + '" aria-pressed="' + (x[0] === 'challenge') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="rg-acts">' + LEVELS.map(function (L, i) { return '<button type="button" class="btn' + (i ? '' : ' primary') + '" data-testid="th-from-' + i + '" data-from="' + i + '">' + (i ? '從第 ' + (i + 1) + ' 關開始' : '開始玩') + '<small>一般挑戰：' + L.map(function (x) { return x.name; }).join('、') + '（隨機一張）</small></button>'; }).join('') +
        '<button type="button" class="btn" data-testid="th-back" data-from="-1">← 回上一頁</button></div></div>';
      document.body.appendChild(el);
      var md = 'challenge';
      el.querySelectorAll('[data-md]').forEach(function (b) {
        b.addEventListener('click', function () {
          md = b.getAttribute('data-md');
          el.querySelectorAll('[data-md]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        });
      });
      el.querySelectorAll('[data-from]').forEach(function (b) {
        b.addEventListener('click', function () { var f = +b.getAttribute('data-from'); el.remove(); res(f === -1 ? null : { mode: md, from: md === 'story' ? 0 : f, test: true }); });
      });
    });
  }

  window.CGPTreehouse = { play: play, testMenu: testMenu, assets: assets, LEVELS: LEVELS, STORY_LEVELS: STORY_LEVELS, KING: KING, KINDS: KINDS, LEVEL_SEC: LEVEL_SEC, TIERS: TIERS, tierStars: tierStars, kingStars: kingStars, MODES: MODES, loadMatter: loadMatter,
    peek: function () { return cur ? cur() : null; }, drop: function (kind, x, r) { return curDrop ? curDrop(kind, x, r) : false; } };
})();
