/*
 * 火島小遊戲「火山隧道快車」灰盒原型（2026-12-02，企劃見 docs/fire/TUNNEL_EXPRESS_PLAN.md）
 * - 3D 用 Three.js（js/vendor，第一次玩才下載），場景、車子、障礙物全部用程式畫；星星、寶箱用 App 現有 2D 圖。
 * - buildCourse() 是純函式（不需要 Three.js），單元測試會檢查：星星 8 顆、寶箱在最後一道挑戰、每組障礙都有路可走。
 * - open({ mode: 'story' | 'challenge' | 'king' }) 回傳 Promise：{ mode, result: 'arrive' | 'rescue', stars, chest }（原型不存檔、不發獎）。
 */
(function (root) {
  'use strict';

  // ---------- 參數（孩子試玩後再調） ----------
  var CFG = {
    length: 900,            // 道路總長（公尺）：約 75 秒
    lane: 2.3,              // 跑道間距
    baseSpeed: 13,          // 基準車速（公尺／秒）
    laneTime: 0.25,         // 換一條跑道的時間（秒）
    jumpTime: 0.8,          // 跳躍時間（秒）
    jumpHeight: 1.5,        // 跳躍高度（約車高 1.2 倍）
    hearts: 3,              // 挑戰版愛心
    guard: 2,               // 碰撞後保護秒數
    deadZone: 0.3,          // 搖桿死區（0～1）
    trigger: 0.55,          // 搖桿超過這個比例才觸發
    repeat: 0.3,            // 2026-12-02 家長：搖桿停在左／右側，每隔這麼多秒再換一條跑道（不用來回推）
    zones: [                // 區域（占總長比例）：車庫、洞穴、岩漿湖、蒸氣隧道、出口
      { id: 'garage', name: '火山基地車庫', to: 0.10, speed: [1.00, 1.00] },
      { id: 'cave', name: '天然熔岩洞穴', to: 0.33, speed: [1.00, 1.03] },
      { id: 'lava', name: '地下岩漿湖', to: 0.60, speed: [1.03, 1.08] },
      { id: 'steam', name: '火山蒸氣隧道', to: 0.87, speed: [1.08, 1.10] },
      { id: 'exit', name: '重見陽光', to: 1.00, speed: [1.10, 0] }
    ],
    starPlan: { garage: 1, cave: 2, lava: 3, steam: 2 },   // 8 顆
    chestAt: 0.885          // 一般寶箱挑戰的位置（旅程比例）
  };
  var STARS_TOTAL = 8;
  // 道具（2026-12-02 家長）：吃到就生效；秒數可調
  var POWERS = {
    boost: { name: '加速', icon: '⚡', color: '#ff7a1a', secs: 3, tip: '⚡ 加速！撞到也不怕' },
    slow: { name: '減速', icon: '🐢', color: '#3cbf5a', secs: 5, tip: '🐢 減速，慢慢閃' },
    fly: { name: '飛起來', icon: '🎈', color: '#9b6cff', secs: 4, tip: '🎈 飛起來！飛過所有障礙' },
    shield: { name: '防護罩', icon: '🛡️', color: '#3d8bff', secs: 3, tip: '🛡️ 防護罩！把石頭撞飛' }
  };
  var POWER_KINDS = ['boost', 'slow', 'fly', 'shield'];
  var POWER_CLEAR = 130;   // 寶箱挑戰前 130 公尺內不放道具（不能飛過去或撞過去拿寶箱）
  // 三種模式（2026-12-02 家長：普通挑戰版改名「一般挑戰版」、新增「王者挑戰版」給大人）
  var MODES = {
    story: { name: '主線任務版', speed: 1, hearts: 0, chest: null },
    challenge: { name: '一般挑戰版', speed: 1, hearts: 3, chest: 'chest' },
    king: { name: '王者挑戰版', speed: 1.5, hearts: 3, chest: 'mystery' }
  };

  // ---------- 亂數（同一個種子 → 同一條路線） ----------
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function zoneAt(s) { var f = s / CFG.length; for (var i = 0; i < CFG.zones.length; i++) if (f < CFG.zones[i].to) return CFG.zones[i]; return CFG.zones[CFG.zones.length - 1]; }
  function zoneFrom(id) { var prev = 0; for (var i = 0; i < CFG.zones.length; i++) { if (CFG.zones[i].id === id) return prev; prev = CFG.zones[i].to; } return 0; }

  // ---------- 障礙組合（每一組都至少有一條不用冒險的路） ----------
  // 回傳 { span, items: [{k, lane, s, len}], arrows: [{dir, lane, s}], slots: [{lane, s, h}] }
  var LANES = [-1, 0, 1];
  function away(lane, free) { return free > lane ? 'r' : 'l'; }
  function others(a) { return LANES.filter(function (x) { return x !== a; }); }
  var PATTERNS = {
    rock1: function (r, s) {
      var a = pick(r, LANES), safe = others(a), f = pick(r, safe);
      return { span: 2, items: [{ k: 'rock', lane: a, s: s, len: 2 }], arrows: [{ dir: away(a, f), lane: a, s: s - 22 }], slots: [{ lane: f, s: s, h: 0.9 }] };
    },
    rock2: function (r, s) {
      var f = pick(r, LANES);
      return { span: 2, items: others(f).map(function (l) { return { k: 'rock', lane: l, s: s, len: 2 }; }),
        arrows: others(f).map(function (l) { return { dir: away(l, f), lane: l, s: s - 24 }; }), slots: [{ lane: f, s: s, h: 0.9 }] };
    },
    fence3: function (r, s) {   // 三條都有柵欄：要跳
      return { span: 1, items: LANES.map(function (l) { return { k: 'fence', lane: l, s: s, len: 0.6 }; }),
        arrows: LANES.map(function (l) { return { dir: 'j', lane: l, s: s - 8 }; }), slots: [{ lane: pick(r, LANES), s: s, h: 2.1 }] };
    },
    crack1: function (r, s) {
      var a = pick(r, LANES);
      return { span: 3, items: [{ k: 'crack', lane: a, s: s, len: 3 }], arrows: [{ dir: 'j', lane: a, s: s - 8 }], slots: [{ lane: a, s: s + 1.5, h: 2.1 }] };
    },
    lava2: function (r, s) {
      var f = pick(r, LANES), ob = others(f);
      return { span: 3.5, items: ob.map(function (l) { return { k: 'lava', lane: l, s: s, len: 3.5 }; }),
        arrows: ob.map(function (l) { return { dir: away(l, f), lane: l, s: s - 24 }; }), slots: [{ lane: pick(r, ob), s: s + 1.75, h: 2.1 }] };
    },
    steam1: function (r, s) {
      var a = pick(r, LANES), f = pick(r, others(a));
      return { span: 2, items: [{ k: 'steam', lane: a, s: s, len: 2 }], arrows: [{ dir: away(a, f), lane: a, s: s - 24 }], slots: [{ lane: f, s: s + 8, h: 0.9 }] };
    },
    steam2: function (r, s) {
      var f = pick(r, LANES), ob = others(f);
      return { span: 2, items: ob.map(function (l) { return { k: 'steam', lane: l, s: s, len: 2 }; }),
        arrows: ob.map(function (l) { return { dir: away(l, f), lane: l, s: s - 26 }; }), slots: [{ lane: f, s: s, h: 0.9 }] };
    },
    zigzag: function (r, s) {   // 王者：連續換兩次跑道（可能一次跨兩條）
      var f1 = pick(r, LANES), f2 = pick(r, others(f1)), G2 = 30;   // 兩排之間 30 公尺（2026-12-02 家長：一行 2 個障礙不要太近）
      return { span: G2, items: others(f1).map(function (l) { return { k: 'rock', lane: l, s: s, len: 2 }; }).concat(others(f2).map(function (l) { return { k: 'rock', lane: l, s: s + G2, len: 2 }; })),
        arrows: others(f1).map(function (l) { return { dir: away(l, f1), lane: l, s: s - 24 }; }).concat(others(f2).map(function (l) { return { dir: away(l, f2), lane: l, s: s + G2 - 22 }; })), slots: [{ lane: f2, s: s + G2, h: 0.9 }] };
    },
    rockjump: function (r, s) {   // 王者：閃過岩石後馬上跳裂縫
      var f = pick(r, LANES);
      return { span: 13, items: others(f).map(function (l) { return { k: 'rock', lane: l, s: s, len: 2 }; }).concat([{ k: 'crack', lane: f, s: s + 10, len: 3 }]),
        arrows: others(f).map(function (l) { return { dir: away(l, f), lane: l, s: s - 24 }; }).concat([{ dir: 'j', lane: f, s: s + 2 }]), slots: [{ lane: f, s: s + 11.5, h: 2.1 }] };
    },
    combo: function (r, s) {   // 先閃岩石，再跳柵欄（或再換跑道）
      var f = pick(r, LANES), ob = others(f);
      return { span: 20, items: ob.map(function (l) { return { k: 'rock', lane: l, s: s, len: 2 }; }).concat([{ k: 'fence', lane: f, s: s + 20, len: 0.6 }]),
        arrows: ob.map(function (l) { return { dir: away(l, f), lane: l, s: s - 24 }; }).concat([{ dir: 'j', lane: f, s: s + 12 }]), slots: [{ lane: f, s: s + 20, h: 2.1 }] };
    }
  };
  var DOUBLE = { rock2: 1, lava2: 1, steam2: 1, combo: 1, zigzag: 1, rockjump: 1 };   // 有「一行 2 個障礙」的組合
  var SINGLES = { cave: ['rock1', 'crack1'], lava: ['crack1', 'rock1'], steam: ['steam1', 'rock1'] };   // 一行只有 1 個障礙
  var POOLS = {
    challenge: { cave: ['rock1', 'rock1', 'rock2', 'crack1', 'fence3'], lava: ['lava2', 'crack1', 'rock2', 'fence3', 'combo'], steam: ['steam1', 'steam2', 'combo', 'rock2', 'lava2'] },
    king: { cave: ['rock2', 'zigzag', 'fence3', 'rockjump', 'crack1'], lava: ['lava2', 'rockjump', 'zigzag', 'combo', 'crack1'], steam: ['steam2', 'zigzag', 'combo', 'rockjump', 'steam1'] },   // 2026-12-02 家長：王者挑戰版（大人難度）
    story: { cave: ['rock1', 'rock1', 'fence3'], lava: ['crack1', 'lava2', 'rock1'], steam: ['steam1', 'rock1', 'steam1'] }
  };

  /**
   * 產生一趟的路線（純函式）。mode：story（主線：固定、簡單、沒有寶箱）／challenge（一般挑戰版：隨機組合、最後有一般寶箱）／
   * king（王者挑戰版：障礙密 2 倍、有連續換跑道、只有跳躍箭頭、最後是神祕寶箱；車速在 MODES 設定 1.5 倍）
   * @returns {{ mode, items, arrows, stars, chest, patterns }}
   */
  function buildCourse(mode, seed) {
    mode = MODES[mode] ? mode : 'challenge';
    var story = mode === 'story', king = mode === 'king', r = rng(story ? 7 : (seed == null ? Date.now() : seed));
    var L = CFG.length, chestS = Math.round(L * CFG.chestAt), endS = chestS - 40;
    var items = [], arrows = [], patterns = [], last = '';
    var s = Math.round(L * CFG.zones[0].to) + 25;
    while (s < endS) {
      var z = zoneAt(s).id; if (z === 'garage' || z === 'exit') { s += 10; continue; }
      var pool = POOLS[mode][z], name;
      do { name = pick(r, pool); } while (name === last && pool.length > 1 && r() < 0.8);
      if (DOUBLE[last] && DOUBLE[name]) name = pick(r, SINGLES[z]);   // 2026-12-02 家長：兩組「一行 2 個障礙」不連著出現，中間穿插 1 個障礙
      var p = PATTERNS[name](r, s);
      if (s + p.span > endS) break;
      p.name = name; p.s = s; p.zone = z; patterns.push(p); last = name;
      items = items.concat(p.items); arrows = arrows.concat(p.arrows);
      s += p.span + (story ? 52 + Math.round(r() * 8) : king ? 20 + Math.round(r() * 6) : 36 + Math.round(r() * 12));
    }
    // 星星：每區照分配數量，從那一區的障礙組合挑位置；不夠的放在空檔（容易拿的）
    var stars = [], id = 0;
    Object.keys(CFG.starPlan).forEach(function (z) {
      var want = CFG.starPlan[z];
      if (z === 'garage') { for (var g = 0; g < want; g++) stars.push({ id: 's' + (id++), lane: 0, s: 45 + g * 20, h: 0.9, zone: z }); return; }
      var cand = patterns.filter(function (p) { return p.zone === z; }).slice();
      for (var k = cand.length - 1; k > 0; k--) { var j = Math.floor(r() * (k + 1)), t = cand[k]; cand[k] = cand[j]; cand[j] = t; }
      cand.slice(0, want).forEach(function (p) { var sl = p.slots[0]; stars.push({ id: 's' + (id++), lane: sl.lane, s: sl.s, h: sl.h, zone: z }); });
      for (var m = cand.length; m < want; m++) {   // 這區的障礙組合不夠：放在區域中間的空路上
        var zs = Math.round(L * (zoneFrom(z) + 0.02 + 0.03 * m));
        stars.push({ id: 's' + (id++), lane: pick(r, LANES), s: zs, h: 0.9, zone: z });
      }
    });
    stars.sort(function (a, b) { return a.s - b.s; });
    var chest = null;
    if (!story) {   // 一般寶箱：中間跑道的岩漿溝上方；左右跑道是安全路線；之後沒有障礙物
      items.push({ k: 'lava', lane: 0, s: chestS, len: 3.5, chest: true });
      arrows.push({ dir: 'j', lane: 0, s: chestS - 8 });
      chest = { id: 'c0', lane: 0, s: chestS + 1.75, h: 2.1, trenchEnd: chestS + 3.5, kind: king ? 'mystery' : 'chest' };
    }
    if (king) arrows = arrows.filter(function (a) { return a.dir === 'j'; });   // 王者：只在要跳的地方有箭頭
    // 道具：放在障礙組合之間的空路上（主線 4 個、四種各一；挑戰版 5 個）
    var gaps = [], limit = story ? L * CFG.zones[3].to - 20 : chestS - POWER_CLEAR;
    patterns.forEach(function (p, i) {
      var a = p.s + p.span + 5, b = (patterns[i + 1] ? patterns[i + 1].s : endS) - 5, mid = (a + b) / 2;
      if (b - a >= 8 && mid < limit) gaps.push(mid);
    });
    var want = story ? 4 : 5, kinds = story ? ['slow', 'shield', 'fly', 'boost'] : POWER_KINDS.slice();
    if (!story) { for (var q = kinds.length - 1; q > 0; q--) { var w2 = Math.floor(r() * (q + 1)), t2 = kinds[q]; kinds[q] = kinds[w2]; kinds[w2] = t2; } kinds.push(pick(r, POWER_KINDS)); }
    var powers = [];
    for (var pk = 0; pk < want && gaps.length; pk++) {
      var gs = gaps[Math.min(gaps.length - 1, Math.floor((pk + 0.5) * gaps.length / want))];
      if (powers.some(function (x) { return x.s === gs; })) continue;
      var lanes = LANES.slice().sort(function () { return r() - 0.5; }).filter(function (l) { return !stars.some(function (st) { return st.lane === l && Math.abs(st.s - gs) < 5; }); });
      powers.push({ id: 'p' + pk, kind: kinds[pk], lane: lanes.length ? lanes[0] : 0, s: gs });
    }
    items.forEach(function (it, i) { it.id = 'o' + i; });
    return { mode: mode, items: items, arrows: arrows, stars: stars, chest: chest, powers: powers, patterns: patterns, length: L };
  }

  /** 路線檢查（單元測試和開始前都會跑）：回傳問題清單，空陣列＝沒問題 */
  function validateCourse(c) {
    var bad = [];
    if (c.stars.length !== STARS_TOTAL) bad.push('星星不是 8 顆：' + c.stars.length);
    var ids = {}; c.stars.forEach(function (x) { if (ids[x.id]) bad.push('星星編號重複'); ids[x.id] = 1; });
    if (c.mode !== 'story') {
      if (!c.chest) bad.push('沒有一般寶箱');
      else {
        var f = c.chest.s / c.length; if (f < 0.85 || f > 0.9) bad.push('寶箱位置不在 85～90%');
        if (c.items.some(function (it) { return !it.chest && it.s > c.chest.s - 5; })) bad.push('寶箱後面還有障礙物');
      }
    } else if (c.chest) bad.push('主線版不放寶箱');
    // 每個位置（同一公尺附近）至少有一條跑道沒有「只能閃」的障礙（岩石、蒸氣）——柵欄、裂縫、岩漿溝可以跳
    c.items.forEach(function (it) {
      var near = c.items.filter(function (o) { return Math.abs(o.s - it.s) < 3; });
      var blocked = {}; near.forEach(function (o) { if (o.k === 'rock' || o.k === 'steam') blocked[o.lane] = 1; });
      if (Object.keys(blocked).length >= 3) bad.push('第 ' + Math.round(it.s) + ' 公尺三條都被擋住');
    });
    c.stars.forEach(function (st) {
      if (c.items.some(function (o) { return (o.k === 'rock' || o.k === 'steam') && o.lane === st.lane && Math.abs(o.s - st.s) < 3; })) bad.push('星星 ' + st.id + ' 和岩石或蒸氣重疊');
    });
    // 一行 2 個障礙的排，前後兩排不能都是（中間要穿插 1 個障礙），王者版例外是同一組裡相隔 30 公尺以上
    var rows = [];
    c.items.slice().sort(function (a, b) { return a.s - b.s; }).forEach(function (it) {
      var row = rows[rows.length - 1];
      if (row && Math.abs(it.s - row.s) < 1.5) { if (row.lanes.indexOf(it.lane) < 0) row.lanes.push(it.lane); } else rows.push({ s: it.s, lanes: [it.lane] });
    });
    for (var ri = 1; ri < rows.length; ri++) {
      if (rows[ri].lanes.length === 2 && rows[ri - 1].lanes.length === 2 && rows[ri].s - rows[ri - 1].s < 30) bad.push('第 ' + Math.round(rows[ri].s) + ' 公尺：連續兩排各 2 個障礙太近');
      if (rows[ri].lanes.length === 2 && rows[ri - 1].lanes.length === 2 && c.mode !== 'king') bad.push('第 ' + Math.round(rows[ri].s) + ' 公尺：連續兩排各 2 個障礙，中間沒有穿插');
    }
    var pw = c.powers || [];
    if (pw.length !== (c.mode === 'story' ? 4 : 5)) bad.push('道具數量不對：' + pw.length);
    if (c.mode === 'story' && POWER_KINDS.some(function (k) { return !pw.some(function (x) { return x.kind === k; }); })) bad.push('主線版要四種道具各一');
    pw.forEach(function (x) {
      if (c.chest && x.s > c.chest.s - POWER_CLEAR) bad.push('道具 ' + x.id + ' 太靠近寶箱');
      if (c.items.some(function (o) { return o.lane === x.lane && Math.abs(o.s - x.s) < 4; })) bad.push('道具 ' + x.id + ' 和障礙重疊');
    });
    return bad;
  }

  // ---------- 以下是畫面（需要瀏覽器） ----------
  var THREE = null, loading = null;
  function loadThree() {
    if (THREE) return Promise.resolve(THREE);
    if (!loading) loading = import(new URL('js/vendor/three-0.160.1.module.min.js', document.baseURI).href).then(function (m) { THREE = m; return m; });
    return loading;
  }
  var IMG = { star: 'images/minigame/star.webp', chest: 'images/chest.webp',   // 透明背景的星星、一般寶箱圖
    lolo: 'images/fire/npc/lolo_happy.webp', loloWorried: 'images/fire/npc/lolo_worried.webp',
    mystery: 'images/fire/tunnel/mystery_chest.webp' };   // 王者版神祕寶箱（原圖只去除外框相連的白底）
  var LOLO = {
    rescueFirst: ['別擔心！洛洛的防護罩，啟動！', '好啦，我們繼續出發！'],
    rescueAgain: ['防護罩！'],
    final: ['哇！快車需要休息一下了！', '別擔心，啟動防護罩！剩下的路交給我吧！'],
    arrive: ['我們安全抵達啦！下次再挑戰看看吧！']
  };

  function injectStyle() {
    if (document.getElementById('tunnel-style')) return;
    var st = document.createElement('style'); st.id = 'tunnel-style';
    st.textContent = [
      '#tunnel-game{position:fixed;inset:0;z-index:300;background:#1d1613;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;font-family:inherit}',
      '#tunnel-game canvas{display:block;width:100%;height:100%}',
      '.tg-hud{position:absolute;left:0;right:0;top:0;padding:calc(env(safe-area-inset-top) + 10px) 12px 0;display:flex;align-items:center;gap:8px;pointer-events:none;color:#fff;text-shadow:0 1px 3px #000}',
      '.tg-pill{display:flex;align-items:center;gap:4px;background:rgba(0,0,0,.42);border-radius:999px;padding:4px 10px;font-weight:700;font-size:15px}',
      '.tg-pill img{width:22px;height:22px;object-fit:contain}',
      '.tg-hearts{letter-spacing:1px;font-size:17px}',
      '.tg-hearts i{font-style:normal;display:inline-block;transition:transform .3s,opacity .3s}',
      '.tg-hearts i.lost{opacity:.25;filter:grayscale(1);transform:scale(.7)}',
      '.tg-pause{margin-left:auto;pointer-events:auto;width:40px;height:40px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:18px}',
      '.tg-prog{position:absolute;left:14px;right:14px;top:calc(env(safe-area-inset-top) + 58px);height:8px;border-radius:4px;background:rgba(0,0,0,.4);pointer-events:none}',
      '.tg-prog b{display:block;height:100%;width:0;border-radius:4px;background:linear-gradient(90deg,#ffb347,#ff6a3d)}',
      '.tg-zone{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top) + 74px);text-align:center;color:#fff;font-weight:700;font-size:15px;text-shadow:0 1px 4px #000;opacity:0;transition:opacity .5s;pointer-events:none}',
      '.tg-zone.on{opacity:1}',
      '.tg-fx{position:absolute;left:12px;top:calc(env(safe-area-inset-top) + 96px);display:flex;flex-direction:column;gap:6px;pointer-events:none}',
      '.tg-fx span{background:rgba(0,0,0,.5);color:#fff;border-radius:999px;padding:3px 10px;font-weight:800;font-size:15px}',
      '.tg-tip{position:absolute;left:16px;right:16px;top:32%;text-align:center;color:#fff;font-size:22px;font-weight:800;text-shadow:0 2px 6px #000;pointer-events:none}',
      '.tg-stick{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom) + 26px);width:170px;height:170px;margin-left:-85px;border-radius:50%;touch-action:none}',
      '.tg-stick .base{position:absolute;inset:25px;border-radius:50%;background:rgba(255,255,255,.16);border:3px solid rgba(255,255,255,.45)}',
      '.tg-stick .knob{position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px 0 0 -31px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#ffcf7a 55%,#f08a2c);box-shadow:0 3px 8px rgba(0,0,0,.5)}',
      '.tg-stick .hint{position:absolute;inset:0;color:rgba(255,255,255,.7);font-size:15px;pointer-events:none}',
      '.tg-stick .hint span{position:absolute}',
      '.tg-lolo{position:absolute;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 96px);display:flex;align-items:center;gap:10px;background:rgba(255,248,232,.96);border-radius:18px;padding:8px 14px 8px 8px;box-shadow:0 4px 14px rgba(0,0,0,.35);color:#4a2a12;font-weight:700;font-size:17px;transform:translateY(-12px);opacity:0;transition:.25s;pointer-events:none}',
      '.tg-lolo.on{opacity:1;transform:none}',
      '.tg-lolo img{width:58px;height:58px;object-fit:contain;flex:none}',
      '.tg-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .6s}',
      '.tg-hit{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 rgba(255,60,40,0);transition:box-shadow .15s}',
      '.tg-hit.on{box-shadow:inset 0 0 60px rgba(255,60,40,.75)}',
      '.tg-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(320px,86vw);background:#fff8ec;border-radius:22px;padding:22px 18px 18px;text-align:center;color:#4a2a12;box-shadow:0 10px 30px rgba(0,0,0,.45)}',
      '.tg-card h2{margin:0 0 6px;font-size:24px}',
      '.tg-card p{margin:6px 0}',
      '.tg-card .row{display:flex;justify-content:center;gap:16px;margin:12px 0;font-size:20px;font-weight:800}',
      '.tg-card .row img{width:34px;height:34px;object-fit:contain;vertical-align:middle}',
      '.tg-card button{display:block;width:100%;margin-top:10px;padding:12px;border:0;border-radius:14px;font-size:18px;font-weight:800;background:#ff8a3d;color:#fff}',
      '.tg-card button.sub{background:#e8dccb;color:#4a2a12}',
      '.tg-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /** 家長試玩選單（#tunnel-test）：選模式 → 開始 */
  function testMenu() {
    injectStyle();
    return new Promise(function (resolve) {
      var el = document.createElement('div'); el.id = 'tunnel-game';
      el.innerHTML = '<div class="tg-card" data-testid="tunnel-menu"><h2>🚙 火山隧道快車</h2><p>灰盒原型・試玩不存檔</p>' +
        '<button type="button" data-mode="story">主線任務版（有教學、沒有愛心）</button>' +
        '<button type="button" data-mode="challenge">一般挑戰版（3 顆愛心＋一般寶箱）</button>' +
        '<button type="button" data-mode="king">👑 王者挑戰版（大人難度：快 1.5 倍＋神祕寶箱）</button>' +
        '<button type="button" class="sub" data-mode="">離開</button></div>';
      document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-mode]'); if (!b) return;
        el.remove(); resolve(b.getAttribute('data-mode') || null);
      });
    });
  }

  /**
   * 開始一趟。opts：{ mode: 'story'|'challenge'|'king', seed }
   * @returns {Promise<{ mode, result, stars, chest }>}
   */
  function open(opts) {
    opts = opts || {};
    injectStyle();
    var mode = MODES[opts.mode] ? opts.mode : 'challenge', story = mode === 'story';
    var course = buildCourse(mode, opts.seed);
    var el = document.createElement('div'); el.id = 'tunnel-game'; el.setAttribute('role', 'application'); el.setAttribute('aria-label', '火山隧道快車');
    el.innerHTML = '<div class="tg-loading">載入火山隧道……</div>';
    document.body.appendChild(el);
    return loadThree().then(function () { return run(el, course, opts); }).catch(function (err) {   // 下載失敗或手機不支援 3D（WebGL）
      var noGL = THREE && /WebGL/i.test(String(err && err.message || err));
      el.innerHTML = '<div class="tg-card"><h2>' + (noGL ? '這支手機不支援 3D 畫面' : '載入失敗') + '</h2><p>' + (noGL ? '火山隧道快車需要 3D 畫面。' : '請確認網路後再試一次。') + '</p><button type="button">好</button></div>';
      return new Promise(function (res) { el.querySelector('button').onclick = function () { el.remove(); res({ mode: mode, result: 'error', stars: 0, chest: 0, error: String(err) }); }; });
    });
  }

  function run(el, course, opts) {
    return new Promise(function (resolve) {
      var T = THREE, L = course.length, story = course.mode === 'story', MD = MODES[course.mode], chestImg = MD.chest === 'mystery' ? IMG.mystery : IMG.chest, chestName = MD.chest === 'mystery' ? '神祕寶箱' : '一般寶箱';
      var reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.innerHTML = '<div class="tg-view"></div>' +
        '<div class="tg-hud">' + (story ? '' : '<span class="tg-pill tg-hearts" data-testid="tunnel-hearts"></span>') +
        '<span class="tg-pill"><img src="' + IMG.star + '" alt="星星"><b data-testid="tunnel-stars">0/8</b></span>' +
        (story ? '' : '<span class="tg-pill"><img src="' + chestImg + '" alt="' + chestName + '"><b data-testid="tunnel-chest">0/1</b></span>') +
        '<button type="button" class="tg-pause" aria-label="暫停">❚❚</button></div>' +
        '<div class="tg-prog"><b></b></div><div class="tg-fx" data-testid="tunnel-fx"></div><div class="tg-zone"></div><div class="tg-tip"></div>' +
        '<div class="tg-lolo"><img src="' + IMG.lolo + '" alt=""><span></span></div>' +
        '<div class="tg-hit"></div><div class="tg-flash"></div>' +
        '<div class="tg-stick" aria-label="搖桿"><div class="base"></div><div class="hint"><span style="left:6px;top:72px">◀</span><span style="right:6px;top:72px">▶</span><span style="left:76px;top:4px">▲</span></div><div class="knob"></div></div>';
      var $ = function (q) { return el.querySelector(q); };

      // ---- 道路曲線：每 60 公尺一個控制點，左右彎、上下坡 ----
      var pts = [];
      for (var i = 0; i <= Math.ceil(L / 60) + 2; i++) {
        var z = -i * 60, fx = i / (L / 60);
        var x = i < 2 ? 0 : Math.sin(i * 0.9) * 14 + Math.sin(i * 0.37) * 10;
        var y = i < 2 ? 0 : Math.sin(i * 0.55) * 4 + (fx > 0.33 && fx < 0.6 ? -3 : 0);
        pts.push(new T.Vector3(x, y, z));
      }
      var curve = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
      var total = curve.getLength(), N = Math.ceil(L / 1.5), worldUp = new T.Vector3(0, 1, 0);
      var FP = [], FT = [], FR = [], FU = [];
      for (var k = 0; k <= N; k++) {
        var u = Math.min(1, (k * (L / N)) / total);
        var p = curve.getPointAt(u), t = curve.getTangentAt(u).normalize();
        var rgt = new T.Vector3().crossVectors(t, worldUp).normalize(), up = new T.Vector3().crossVectors(rgt, t).normalize();
        FP.push(p); FT.push(t); FR.push(rgt); FU.push(up);
      }
      function frame(s) {   // 道路上第 s 公尺的位置與方向（線性內插）
        var f = Math.max(0, Math.min(N - 1e-6, s / (L / N))), a = Math.floor(f), w = f - a;
        return { p: FP[a].clone().lerp(FP[a + 1], w), t: FT[a].clone().lerp(FT[a + 1], w).normalize(), r: FR[a].clone().lerp(FR[a + 1], w).normalize(), u: FU[a].clone().lerp(FU[a + 1], w).normalize() };
      }
      function at(s, lat, h) { var f = frame(s); return f.p.add(f.r.multiplyScalar(lat)).add(f.u.multiplyScalar(h || 0)); }
      function orient(obj, s) { var f = frame(s); var m = new T.Matrix4().makeBasis(f.r, f.u, f.t.clone().negate()); obj.quaternion.setFromRotationMatrix(m); }

      // ---- 場景 ----
      var view = $('.tg-view');
      var renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
      renderer.setSize(el.clientWidth, el.clientHeight);
      view.appendChild(renderer.domElement);
      var scene = new T.Scene();
      var fog = new T.Fog(0x2a211d, 18, 110); scene.fog = fog; scene.background = new T.Color(0x2a211d);
      var camera = new T.PerspectiveCamera(62, el.clientWidth / el.clientHeight, 0.3, 260);
      scene.add(new T.HemisphereLight(0xfff1df, 0x3a2a22, 1.15));
      var sun = new T.DirectionalLight(0xffe2c0, 1.0); sun.position.set(20, 40, 10); scene.add(sun); scene.add(sun.target);
      var lavaLight = new T.PointLight(0xff6a20, 0, 40, 1.6); scene.add(lavaLight);
      var disposables = [];
      function mat(o) { var m = new T.MeshStandardMaterial(Object.assign({ roughness: 0.95, metalness: 0, flatShading: true }, o)); disposables.push(m); return m; }
      function geo(g) { disposables.push(g); return g; }

      // 區域顏色（岩壁、路面、霧）
      var ZC = {
        garage: { wall: 0x6d7886, road: 0x5c6470, fog: 0x25292f },
        cave: { wall: 0x5a4741, road: 0x8a5a3c, fog: 0x2a1f1b },
        lava: { wall: 0x3b2d2a, road: 0x6e4a36, fog: 0x3a1c12 },
        steam: { wall: 0x6a6150, road: 0x86603f, fog: 0x5b5648 },
        exit: { wall: 0x4f4a46, road: 0x96704a, fog: 0xbfe3ff }
      };
      function zcol(s, key) {   // 區域交界附近漸變
        var f = s / L, prev = 0, zs = CFG.zones;
        for (var i = 0; i < zs.length; i++) {
          if (f < zs[i].to || i === zs.length - 1) {
            var c = new T.Color(ZC[zs[i].id][key]);
            var edge = (f - prev) * L;
            if (i > 0 && edge < 25) c = new T.Color(ZC[zs[i - 1].id][key]).lerp(c, edge / 25);
            return c;
          }
          prev = zs[i].to;
        }
      }
      function hash(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }

      // 路面（一條帶子）
      (function () {
        var pos = [], col = [], idx = [], W = CFG.lane * 1.5 + 1.0;
        for (var k = 0; k <= N; k++) {
          var s = k * (L / N), c = zcol(s, 'road');
          for (var j = 0; j <= 4; j++) {
            var lat = -W + (2 * W) * j / 4, v = FP[k].clone().add(FR[k].clone().multiplyScalar(lat)).add(FU[k].clone().multiplyScalar((j === 0 || j === 4 ? 0.05 : 0) + (hash(k, j) - 0.5) * 0.05));
            pos.push(v.x, v.y, v.z); var d = 0.9 + hash(j, k) * 0.15; col.push(c.r * d, c.g * d, c.b * d);
          }
          if (k > 0) for (var j2 = 0; j2 < 4; j2++) { var a = (k - 1) * 5 + j2, b = k * 5 + j2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
        }
        var g = geo(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
        scene.add(new T.Mesh(g, mat({ vertexColors: true })));
      })();

      // 洞穴岩壁（拱形斷面，岩漿湖區比較寬；出口區只留矮牆）
      (function () {
        var M = 14, pos = [], col = [], idx = [];
        for (var k = 0; k <= N; k++) {
          var s = k * (L / N), z = zoneAt(s).id, f = s / L;
          var R = z === 'lava' ? 15 : z === 'garage' ? 7.5 : 7.8, H = z === 'lava' ? 0.9 : 1.2;   // 夠高，鏡頭在彎道才不會穿出天花板
          var open = z === 'exit' ? Math.min(1, (f - 0.87) / 0.03) : 0;
          var c = zcol(s, 'wall');
          for (var j = 0; j <= M; j++) {
            var ang = Math.PI * j / M, jit = (hash(k * 0.7, j) - 0.5) * (z === 'garage' ? 0.3 : 1.6);
            var rr = R + jit, lx = -Math.cos(ang) * rr, ly = Math.sin(ang) * rr * H;
            if (open > 0 && j > 2 && j < M - 2) ly += open * 60;   // 出口：天花板打開
            var v = FP[k].clone().add(FR[k].clone().multiplyScalar(lx)).add(FU[k].clone().multiplyScalar(ly - 0.4));
            pos.push(v.x, v.y, v.z);
            var d = 0.75 + hash(j, k * 1.3) * 0.35, cc = c.clone();
            if (z === 'steam' && hash(j * 3, k) > 0.86) cc = new T.Color(0xd8c24a);       // 硫磺
            if (z === 'exit' && j <= 2 || z === 'exit' && j >= M - 2) cc = cc.lerp(new T.Color(0x5f9a4a), open);   // 出口植被
            col.push(cc.r * d, cc.g * d, cc.b * d);
          }
          if (k > 0) for (var j2 = 0; j2 < M; j2++) { var a = (k - 1) * (M + 1) + j2, b = k * (M + 1) + j2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
        }
        var g = geo(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
        scene.add(new T.Mesh(g, mat({ vertexColors: true, side: T.DoubleSide })));
      })();

      // 岩漿湖：路兩旁的岩漿（發光）
      var lavaMats = [];
      (function () {
        var from = zoneFrom('lava') * L, to = CFG.zones[2].to * L;
        [-1, 1].forEach(function (side) {
          var pos = [], idx = [], n = 0;
          for (var s = from - 5; s <= to + 5; s += 3) {
            var f = frame(s), a = f.p.clone().add(f.r.clone().multiplyScalar(side * 5.0)).add(f.u.clone().multiplyScalar(-0.9)), b = f.p.clone().add(f.r.clone().multiplyScalar(side * 9.5)).add(f.u.clone().multiplyScalar(-0.9));   // 太寬會在彎道內側蓋過路面
            pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
            if (n > 0) { var q = (n - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
            n++;
          }
          var g = geo(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
          var m = mat({ color: 0xff5a1a, emissive: 0xff4a10, emissiveIntensity: 1.4, side: T.DoubleSide }); lavaMats.push(m);
          scene.add(new T.Mesh(g, m));
        });
      })();

      // 裝飾：路旁的小石頭（實例化）、車庫燈條、出口的村莊和海
      (function () {
        var rockG = geo(new T.DodecahedronGeometry(0.6, 0)), rockM = mat({ color: 0x4a403c });
        var count = Math.floor(L / 6), inst = new T.InstancedMesh(rockG, rockM, count * 2), dummy = new T.Object3D(), n = 0;
        for (var i = 0; i < count; i++) {
          var s = i * 6 + 3; if (zoneAt(s).id === 'lava') continue;
          [-1, 1].forEach(function (side) {
            var lat = side * (CFG.lane * 1.5 + 1.6 + hash(i, side) * 1.2);
            dummy.position.copy(at(s, lat, 0.1)); var sc = 0.5 + hash(side, i) * 0.9; dummy.scale.set(sc, sc * 0.7, sc);
            dummy.rotation.set(hash(i, 2) * 3, hash(i, 3) * 3, 0); dummy.updateMatrix(); inst.setMatrixAt(n++, dummy.matrix);
          });
        }
        inst.count = n; scene.add(inst);
        var lightM = mat({ color: 0xfff2c0, emissive: 0xffe08a, emissiveIntensity: 1.2 }), lightG = geo(new T.BoxGeometry(0.25, 0.25, 2.2));
        for (var g2 = 6; g2 < zoneFrom('cave') * L; g2 += 9) [-1, 1].forEach(function (side) { var m = new T.Mesh(lightG, lightM); m.position.copy(at(g2, side * 5.6, 4.2)); orient(m, g2); scene.add(m); });
        var crateG = geo(new T.BoxGeometry(1.3, 1.3, 1.3)), crateM = mat({ color: 0xa8743f });
        [[12, -5.5], [14, -5.4], [30, 5.6], [52, -5.6], [70, 5.5]].forEach(function (c) { var m = new T.Mesh(crateG, crateM); m.position.copy(at(c[0], c[1], 0.65)); orient(m, c[0]); scene.add(m); });
        var wallM = mat({ color: 0xf4efe6 }), roofM = mat({ color: 0xe0773a }), houseG = geo(new T.BoxGeometry(3.4, 2.6, 3)), roofG = geo(new T.ConeGeometry(2.7, 1.6, 4));
        [[L - 30, -10], [L - 18, 11], [L - 8, -13], [L - 2, 9], [L + 6, -8], [L + 10, 14]].forEach(function (h) {
          var s = Math.min(L - 0.5, h[0]), b = new T.Mesh(houseG, wallM); b.position.copy(at(s, h[1], 1.3)); orient(b, s); scene.add(b);
          var r = new T.Mesh(roofG, roofM); r.position.copy(at(s, h[1], 3.4)); orient(r, s); r.rotateY(Math.PI / 4); scene.add(r);
        });
        var sea = new T.Mesh(geo(new T.PlaneGeometry(400, 160)), mat({ color: 0x4aa3d8, emissive: 0x174a6a, emissiveIntensity: 0.4 }));
        sea.position.copy(at(L - 1, 0, -2)).add(frame(L - 1).t.multiplyScalar(110)); sea.rotation.x = -Math.PI / 2; scene.add(sea);
      })();

      // ---- 障礙物 ----
      var obs = [];
      var G = {
        rock: geo(new T.DodecahedronGeometry(1.15, 0)), fenceBar: geo(new T.BoxGeometry(2.1, 0.28, 0.25)), post: geo(new T.BoxGeometry(0.2, 0.8, 0.2)),
        slab: geo(new T.BoxGeometry(2.0, 0.06, 1)), vent: geo(new T.CylinderGeometry(0.9, 1.1, 0.25, 8)), column: geo(new T.CylinderGeometry(0.8, 1.1, 4.5, 10, 1, true)),
        puff: geo(new T.IcosahedronGeometry(0.45, 0)), shield: geo(new T.SphereGeometry(2.3, 20, 14))
      };
      var M = {
        rock: mat({ color: 0x3f3634 }), barO: mat({ color: 0xff8a2a }), barW: mat({ color: 0xf6efe4 }), post: mat({ color: 0x6b5a4a }),
        crack: mat({ color: 0x140c0a }), crackGlow: mat({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1.1 }),
        lava: mat({ color: 0xff6a20, emissive: 0xff4a10, emissiveIntensity: 1.5 }), vent: mat({ color: 0xc9b23a }),
        steam: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }),
        puff: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false })
      };
      disposables.push(M.steam, M.puff);
      lavaMats.push(M.lava);
      course.items.forEach(function (it) {
        var g = new T.Group(), lat = it.lane * CFG.lane;
        if (it.k === 'rock') { var r = new T.Mesh(G.rock, M.rock); r.scale.set(1, 1.55, 0.95); r.position.y = 1.2; r.rotation.y = hash(it.s, 1) * 3; g.add(r); }
        else if (it.k === 'fence') {
          [-0.95, 0.95].forEach(function (x) { var pp = new T.Mesh(G.post, M.post); pp.position.set(x, 0.4, 0); g.add(pp); });
          var b1 = new T.Mesh(G.fenceBar, M.barO); b1.position.y = 0.62; g.add(b1);
          var b2 = new T.Mesh(G.fenceBar, M.barW); b2.position.y = 0.32; b2.scale.x = 0.98; g.add(b2);
        } else if (it.k === 'crack' || it.k === 'lava') {
          var sl = new T.Mesh(G.slab, it.k === 'lava' ? M.lava : M.crack); sl.scale.z = it.len; sl.position.z = -it.len / 2; sl.position.y = 0.04; g.add(sl);
          if (it.k === 'crack') { var gl = new T.Mesh(G.slab, M.crackGlow); gl.scale.set(0.25, 1, it.len * 0.9); gl.position.set(0, 0.06, -it.len / 2); g.add(gl); }
        } else if (it.k === 'steam') {
          g.add(new T.Mesh(G.vent, M.vent));
          var col = new T.Mesh(G.column, M.steam.clone()); col.position.y = 2.3; col.visible = false; g.add(col); disposables.push(col.material);
          var puffs = []; for (var q = 0; q < 4; q++) { var pf = new T.Mesh(G.puff, M.puff); pf.visible = false; g.add(pf); puffs.push(pf); }
          it.col = col; it.puffs = puffs;
        }
        g.position.copy(at(it.s, lat, 0)); orient(g, it.s); scene.add(g);
        it.g = g; it.hit = false; obs.push(it);
      });

      // ---- 路線箭頭（青綠色、平放在路上；跳躍箭頭直立） ----
      (function () {
        var arrowM = mat({ color: 0x2fe0c0, emissive: 0x1aa892, emissiveIntensity: 0.9, side: T.DoubleSide });
        var sh = new T.Shape(); sh.moveTo(0, 0.9); sh.lineTo(0.75, 0); sh.lineTo(0.4, 0); sh.lineTo(0.4, -0.8); sh.lineTo(-0.4, -0.8); sh.lineTo(-0.4, 0); sh.lineTo(-0.75, 0); sh.lineTo(0, 0.9);
        var ag = geo(new T.ShapeGeometry(sh));
        course.arrows.forEach(function (a) {
          var m = new T.Mesh(ag, arrowM), g = new T.Group(); g.add(m);
          if (a.dir === 'j') { m.position.y = 1.2; m.scale.set(1.1, 1.1, 1); }
          else { m.rotation.x = -Math.PI / 2; m.position.y = 0.08; if (a.dir === 'l') m.rotation.z = Math.PI / 2; if (a.dir === 'r') m.rotation.z = -Math.PI / 2; }
          g.position.copy(at(a.s, a.lane * CFG.lane, 0)); orient(g, a.s); scene.add(g);
        });
      })();

      // ---- 星星、寶箱（App 現有的 2D 圖，做成會浮動的看板） ----
      var loader = new T.TextureLoader();
      function sprite(src, size) {
        var tex = loader.load(src); tex.colorSpace = T.SRGBColorSpace; disposables.push(tex);
        var m = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }); disposables.push(m);
        var sp = new T.Sprite(m); sp.scale.set(size, size, 1); return sp;
      }
      var stars = course.stars.map(function (st) { var sp = sprite(IMG.star, 1.8); sp.position.copy(at(st.s, st.lane * CFG.lane, st.h)); scene.add(sp); return Object.assign({ sp: sp, got: false }, st); });
      var powerTex = {};
      function powerSprite(kind) {   // 彩色圓形＋圖示（程式畫）
        if (!powerTex[kind]) {
          var cv = document.createElement('canvas'); cv.width = cv.height = 128; var cx = cv.getContext('2d'), P = POWERS[kind];
          cx.beginPath(); cx.arc(64, 64, 58, 0, Math.PI * 2); cx.fillStyle = P.color; cx.fill(); cx.lineWidth = 8; cx.strokeStyle = '#fff'; cx.stroke();
          cx.font = '64px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(P.icon, 64, 70);
          var tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; disposables.push(tx); powerTex[kind] = tx;
        }
        var m = new T.SpriteMaterial({ map: powerTex[kind], transparent: true, depthWrite: false }); disposables.push(m);
        var sp = new T.Sprite(m); sp.scale.set(1.6, 1.6, 1); return sp;
      }
      var powers = (course.powers || []).map(function (pw) { var sp = powerSprite(pw.kind); sp.position.copy(at(pw.s, pw.lane * CFG.lane, 1.0)); scene.add(sp); return Object.assign({ sp: sp, got: false }, pw); });
      var chest = course.chest ? Object.assign({ sp: sprite(chestImg, 2.0), state: 'idle' }, course.chest) : null;
      if (chest) { chest.sp.position.copy(at(chest.s, chest.lane * CFG.lane, chest.h)); scene.add(chest.sp); }

      // ---- 車子（方塊＋圓柱拼成的全封閉越野車） ----
      var car = new T.Group(), body = new T.Group(); car.add(body);
      (function () {
        var bodyM = mat({ color: 0xe8562a }), roofM = mat({ color: 0x3a3a44 }), winM = mat({ color: 0x1b1d24, roughness: 0.4 }), tireM = mat({ color: 0x1f1b1a }), hubM = mat({ color: 0xb8b2a8 });
        var b = new T.Mesh(geo(new T.BoxGeometry(1.9, 0.75, 3.2)), bodyM); b.position.y = 0.85; body.add(b);
        var cab = new T.Mesh(geo(new T.BoxGeometry(1.7, 0.7, 2.0)), roofM); cab.position.set(0, 1.55, 0.25); body.add(cab);
        var win = new T.Mesh(geo(new T.BoxGeometry(1.72, 0.42, 1.6)), winM); win.position.set(0, 1.55, 0.25); body.add(win);
        var bump = new T.Mesh(geo(new T.BoxGeometry(2.0, 0.3, 0.3)), roofM); bump.position.set(0, 0.6, 1.6); body.add(bump);
        var tl = mat({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 1.6 }), hl = mat({ color: 0xfff3c0, emissive: 0xffe9a0, emissiveIntensity: 1.6 });
        var lg = geo(new T.BoxGeometry(0.4, 0.2, 0.08));
        [-0.65, 0.65].forEach(function (x) { var t = new T.Mesh(lg, tl); t.position.set(x, 0.95, 1.62); body.add(t); var h = new T.Mesh(lg, hl); h.position.set(x, 0.95, -1.62); body.add(h); });
        var spare = new T.Mesh(geo(new T.CylinderGeometry(0.45, 0.45, 0.25, 12)), tireM); spare.rotation.x = Math.PI / 2; spare.position.set(0, 1.25, 1.75); body.add(spare);
        car.wheels = [];
        var wg = geo(new T.CylinderGeometry(0.5, 0.5, 0.45, 12)), hg = geo(new T.CylinderGeometry(0.22, 0.22, 0.47, 8));
        [[-1.0, 1.05], [1.0, 1.05], [-1.0, -1.05], [1.0, -1.05]].forEach(function (w) {
          var holder = new T.Group(); holder.position.set(w[0], 0.5, w[1]);
          var spin = new T.Group(); var tire = new T.Mesh(wg, tireM); tire.rotation.z = Math.PI / 2; spin.add(tire); var hub = new T.Mesh(hg, hubM); hub.rotation.z = Math.PI / 2; spin.add(hub);
          holder.add(spin); car.add(holder); car.wheels.push({ holder: holder, spin: spin, front: w[1] < 0 });
        });
      })();
      var wings = new T.Group();   // 飛起來時的翅膀
      (function () {
        var wm = mat({ color: 0xffffff, emissive: 0xd8ccff, emissiveIntensity: 0.4 }), wgeo = geo(new T.BoxGeometry(1.8, 0.08, 0.9));
        [-1, 1].forEach(function (sd) { var w = new T.Mesh(wgeo, wm); w.position.set(sd * 1.7, 1.3, 0.2); w.rotation.z = sd * 0.25; wings.add(w); });
        wings.visible = false; car.add(wings);
      })();
      scene.add(car);
      var shield = new T.Mesh(G.shield, new T.MeshBasicMaterial({ color: 0x5ab4ff, transparent: true, opacity: 0, depthWrite: false })); disposables.push(shield.material);
      shield.position.y = 1.1; car.add(shield);
      var head = new T.PointLight(0xfff0c8, 1.2, 26, 1.5); car.add(head); head.position.set(0, 1.4, -3);

      // ---- 狀態 ----
      var S = {
        state: 'READY', s: 10, v: 0, lane: 0, lat: 0, latFrom: 0, latT: 1, jumpT: -1, y: 0,
        fx: { boost: 0, slow: 0, fly: 0, shield: 0 }, flyY: 0, powersGot: 0, jumps: 0,
        hearts: story ? Infinity : CFG.hearts, guard: 0, starsGot: 0, chestGot: 0, rescues: 0, result: null,
        shake: 0, time: 0, tutorial: story ? 0 : 3, paused: false, settled: false
      };
      var debug = { timeScale: 1 };
      root.__tunnelDebug = {
        get state() { return { state: S.state, jumping: S.jumpT >= 0, jumps: S.jumps, s: S.s, lane: S.lane, hearts: S.hearts, stars: S.starsGot, chest: S.chestGot, rescues: S.rescues }; },
        set timeScale(v) { debug.timeScale = v; }, hit: function () { damage(null); }, course: course,
        fall: function () { var it = obs.filter(function (o) { return (o.k === 'crack' || o.k === 'lava') && o.s > S.s; })[0]; if (it) fallInto(it); },
        move: function (d) { input(d); },
        power: function (kind) { power({ kind: kind }); },
        get fx() { return Object.assign({ flyY: S.flyY, v: S.v, powersGot: S.powersGot }, S.fx); }
      };

      // ---- HUD ----
      function hud() {
        if (!story) $('.tg-hearts').innerHTML = Array.from({ length: CFG.hearts }, function (_, i) { return '<i class="' + (i < S.hearts ? '' : 'lost') + '">❤️</i>'; }).join('');
        $('[data-testid=tunnel-stars]').textContent = S.starsGot + '/8';
        if (!story) $('[data-testid=tunnel-chest]').textContent = S.chestGot + '/1';
      }
      hud();
      var zoneShown = '';
      function showZone(s) { var z = zoneAt(s); if (z.id === zoneShown) return; zoneShown = z.id; var e = $('.tg-zone'); e.textContent = z.name; e.classList.add('on'); setTimeout(function () { e.classList.remove('on'); }, 1800); }
      function tip(t) { $('.tg-tip').textContent = t || ''; }
      var loloQ = Promise.resolve();
      function lolo(lines, worried) {   // 洛洛頭像＋對話（遊戲暫停中逐句播）
        loloQ = loloQ.then(function () {
          return lines.reduce(function (p, line) {
            return p.then(function () { return new Promise(function (res) {
              var b = $('.tg-lolo'); b.querySelector('img').src = worried ? IMG.loloWorried : IMG.lolo; b.querySelector('span').textContent = line; b.classList.add('on');
              setTimeout(function () { b.classList.remove('on'); setTimeout(res, 200); }, Math.max(1100, line.length * 110) / Math.max(1, debug.timeScale));
            }); });
          }, Promise.resolve());
        });
        return loloQ;
      }

      // ---- 輸入：虛擬搖桿（單次觸發、死區、斜推＝移動＋跳） ----
      var stick = $('.tg-stick'), knob = $('.tg-stick .knob'), armed = { h: true, v: true }, pid = null, hold = { dir: null, t: 0, up: false };
      function input(d) {
        if (S.state !== 'PLAYING') return;
        if (d === 'l' || d === 'r') {
          var nl = Math.max(-1, Math.min(1, S.lane + (d === 'l' ? -1 : 1)));
          if (nl !== S.lane) { S.latFrom = S.lat; S.lane = nl; S.latT = 0; if (S.tutorial === 0 && d === 'l') nextTut(); else if (S.tutorial === 1 && d === 'r') nextTut(); }
        } else if (d === 'j' && S.jumpT < 0 && !(S.fx.fly > 0)) { S.jumpT = 0; S.jumps++; if (S.tutorial === 2) nextTut(); }
      }
      function stickMove(cx, cy) {
        var r = stick.getBoundingClientRect(), R = 60, dx = (cx - (r.left + r.width / 2)) / R, dy = (cy - (r.top + r.height / 2)) / R, len = Math.hypot(dx, dy);
        if (len > 1) { dx /= len; dy /= len; }
        knob.style.transform = 'translate(' + (dx * 42).toFixed(0) + 'px,' + (dy * 42).toFixed(0) + 'px)';
        if (len < CFG.deadZone) { armed.h = armed.v = true; hold.dir = null; hold.up = false; return; }
        if (Math.abs(dx) >= CFG.trigger && armed.h) { armed.h = false; input(dx < 0 ? 'l' : 'r'); hold.dir = dx < 0 ? 'l' : 'r'; hold.t = CFG.repeat; }
        if (Math.abs(dx) >= CFG.trigger && hold.dir && (dx < 0 ? 'l' : 'r') !== hold.dir) { input(dx < 0 ? 'l' : 'r'); hold.dir = dx < 0 ? 'l' : 'r'; hold.t = CFG.repeat; }   // 直接推到另一邊
        if (Math.abs(dx) < CFG.deadZone) { armed.h = true; hold.dir = null; }
        if (dy <= -CFG.trigger && armed.v) { armed.v = false; input('j'); }
        hold.up = dy <= -CFG.trigger;   // 2026-12-02 家長：往上推住不放，落地就馬上再跳
        if (dy > -CFG.deadZone) armed.v = true;
      }
      function stickEnd() { pid = null; knob.style.transform = ''; armed.h = armed.v = true; hold.dir = null; hold.up = false; }
      function holdTick(dt) {   // 搖桿一直停在左／右側：每 CFG.repeat 秒再移一條跑道
        if (hold.up && S.jumpT < 0) input('j');   // 按住往上：落地就再跳
        if (!hold.dir) return;
        hold.t -= dt; if (hold.t <= 0) { hold.t = CFG.repeat; input(hold.dir); }
      }
      stick.addEventListener('pointerdown', function (e) { pid = e.pointerId; try { stick.setPointerCapture(pid); } catch (er) { /* 舊瀏覽器 */ } stickMove(e.clientX, e.clientY); e.preventDefault(); });
      stick.addEventListener('pointermove', function (e) { if (e.pointerId === pid) stickMove(e.clientX, e.clientY); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { stick.addEventListener(n, stickEnd); });
      function onKey(e) {
        var k = e.key; if (k === 'ArrowLeft' || k === 'a') input('l'); else if (k === 'ArrowRight' || k === 'd') input('r'); else if (k === 'ArrowUp' || k === 'w' || k === ' ') input('j'); else return;
        e.preventDefault();
      }
      root.addEventListener('keydown', onKey);
      function onVis() { if (document.hidden && !S.paused && S.state !== 'COMPLETED') pause(true); }
      document.addEventListener('visibilitychange', onVis);
      function onResize() { renderer.setSize(el.clientWidth, el.clientHeight); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); }
      root.addEventListener('resize', onResize);
      el.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });   // 防止頁面捲動

      // ---- 暫停 ----
      function pause(on) {
        S.paused = on;
        var old = el.querySelector('.tg-card.pause'); if (old) old.remove();
        if (on) {
          el.insertAdjacentHTML('beforeend', '<div class="tg-card pause"><h2>暫停中</h2><button type="button" data-go>繼續</button><button type="button" class="sub" data-quit>離開（試玩）</button></div>');
          el.querySelector('[data-go]').onclick = function () { pause(false); };
          el.querySelector('[data-quit]').onclick = function () { finish('quit'); };
        }
      }
      $('.tg-pause').onclick = function () { if (S.state !== 'COMPLETED') pause(!S.paused); };

      // ---- 教學（主線版：車庫慢速） ----
      var TUT = ['把搖桿往左推，換到左邊！', '再往右推，換回來！', '往上推，跳起來！'];
      function nextTut() { S.tutorial++; tip(S.tutorial < 3 ? TUT[S.tutorial] : '很好！出發囉！'); if (S.tutorial >= 3) setTimeout(function () { if ($('.tg-tip').textContent === '很好！出發囉！') tip(''); }, 1400); }

      // ---- 碰撞、救援 ----
      function flashHit() { var h = $('.tg-hit'); h.classList.add('on'); setTimeout(function () { h.classList.remove('on'); }, 250); }
      function damage(it) {   // 一般碰撞（岩石、柵欄、蒸氣）
        if (it) it.hit = true;
        S.shake = 0.45; flashHit();
        if (story || S.guard > 0 || S.fx.boost > 0 || S.fx.shield > 0) return;   // 加速、防護罩期間不扣愛心
        S.hearts--; S.guard = CFG.guard; hud();
        if (S.hearts <= 0) finalRescue();
      }
      function fallInto(it) {   // 掉進裂縫或岩漿溝
        it.hit = true;
        if (chest && chest.state === 'pending') { chest.state = 'lost'; }
        if (!story && S.guard <= 0) { S.hearts--; S.guard = CFG.guard; hud(); flashHit(); if (S.hearts <= 0) { finalRescue(); return; } }
        recover(it);
      }
      function safeLaneAfter(s, lane) {
        var bad = function (l) { return obs.some(function (o) { return o.lane === l && o.s > s - 2 && o.s < s + 16; }); };
        if (!bad(lane)) return lane;
        return [0, -1, 1].filter(function (l) { return !bad(l); })[0] != null ? [0, -1, 1].filter(function (l) { return !bad(l); })[0] : lane;
      }
      function recover(it) {   // 洛洛的防護罩：浮起來，回到前面最近的安全路面
        S.state = 'RECOVERING'; S.rescues++; clearFx(); S.flyY = 0;
        var first = story && S.rescues === 1, sFrom = S.s, latFrom = S.lat, toS = it.s + it.len + 4, toLane = safeLaneAfter(toS, it.lane);
        var talk = story ? lolo(first ? LOLO.rescueFirst.slice(0, 1) : LOLO.rescueAgain) : Promise.resolve();
        anim(0.25, function (k) { S.y = -0.6 * k; body.rotation.z = 0.25 * k; }).then(function () { return talk; }).then(function () {
          return anim(0.35, function (k) { shield.material.opacity = 0.38 * k; S.y = -0.6 + 2.4 * k; });
        }).then(function () {
          return anim(0.45, function (k) { S.s = sFrom + (toS - sFrom) * k; S.lat = latFrom + (toLane * CFG.lane - latFrom) * k; body.rotation.z = 0.25 * (1 - k); });
        }).then(function () {
          S.lane = toLane; S.latT = 1;
          return anim(0.3, function (k) { S.y = 1.8 * (1 - k); shield.material.opacity = 0.38 * (1 - k); });
        }).then(function () { return first ? lolo(LOLO.rescueFirst.slice(1)) : null; }).then(function () {
          S.y = 0; S.jumpT = -1; if (S.state === 'RECOVERING') S.state = 'PLAYING';
        });
      }
      function finalRescue() {   // 挑戰版愛心歸零：停止操作和收集，洛洛送到村莊
        if (S.state === 'FINAL_RESCUE' || S.state === 'FINISHING') return;
        S.state = 'FINAL_RESCUE'; tip(''); clearFx();
        if (chest && chest.state === 'pending') chest.state = 'lost';
        lolo(LOLO.final, true).then(function () {
          return anim(0.4, function (k) { shield.material.opacity = 0.4 * k; S.y = Math.max(S.y, 0.6 * k); });
        }).then(function () {
          var fl = $('.tg-flash'), s0 = S.s;
          fl.style.opacity = '1';
          return anim(1.4, function (k) { S.s = s0 + 30 * k; }).then(function () {   // 自動行駛轉場（不播完整路程）
            S.s = L - 40; S.v = CFG.baseSpeed * 0.8; S.lane = 0; S.lat = 0; S.latT = 1; S.state = 'FINISHING'; fl.style.opacity = '0';
          });
        });
      }
      var anims = [];
      function anim(dur, fn) { return new Promise(function (res) { anims.push({ t: 0, d: dur, fn: fn, res: res }); }); }

      // ---- 結算 ----
      function finish(kind) {
        if (S.settled) return; S.settled = true;
        S.state = 'COMPLETED';
        var rescue = kind === 'rescue', starsOut = S.starsGot;
        if (rescue && starsOut < 1) starsOut = 1;   // 2026-12-02 家長：救援抵達保底 ⭐1
        var out = { mode: course.mode, chestKind: MD.chest, result: kind === 'quit' ? 'quit' : rescue ? 'rescue' : 'arrive', stars: kind === 'quit' ? 0 : starsOut, chest: kind === 'quit' ? 0 : S.chestGot, rescues: S.rescues };
        if (kind === 'quit') { cleanup(); resolve(out); return; }
        el.insertAdjacentHTML('beforeend', '<div class="tg-card" data-testid="tunnel-result"><h2>' + (rescue ? '救援抵達' : '冒險成功') + '</h2><p>' + (rescue ? '洛洛幫助你安全抵達！' : '安全抵達村莊！') + '</p>' +
          '<div class="row"><span><img src="' + IMG.star + '" alt="星星"> ×' + out.stars + '</span>' + (story ? '' : '<span><img src="' + chestImg + '" alt="' + chestName + '"> ×' + out.chest + '</span>') + '</div>' +
          (rescue && S.starsGot < 1 ? '<p class="small">（救援保底 ⭐1）</p>' : '') + '<p class="small">試玩不存檔</p><button type="button" data-ok>返回</button></div>');
        el.querySelector('[data-ok]').onclick = function () { cleanup(); resolve(out); };
      }

      // ---- 每一步（固定時間步進，避免低幀率漏判） ----
      function speedFactor(s) {
        var f = s / L, prev = 0;
        for (var i = 0; i < CFG.zones.length; i++) {
          var z = CFG.zones[i];
          if (f < z.to) {
            var w = (f - prev) / (z.to - prev);
            if (z.id === 'exit') return Math.max(0.12, Math.sqrt(Math.max(0, (L - s) / ((z.to - prev) * L)))) * z.speed[0];
            return z.speed[0] + (z.speed[1] - z.speed[0]) * w;
          }
          prev = z.to;
        }
        return 0;
      }
      function step(dt) {
        S.time += dt;
        for (var a = anims.length - 1; a >= 0; a--) { var an = anims[a]; an.t += dt; var k = Math.min(1, an.t / an.d); an.fn(k); if (k >= 1) { anims.splice(a, 1); an.res(); } }
        if (S.guard > 0) S.guard = Math.max(0, S.guard - dt);
        if (S.shake > 0) S.shake = Math.max(0, S.shake - dt);
        if (S.state === 'PLAYING' || S.state === 'FINISHING') {
          var target = CFG.baseSpeed * MD.speed * speedFactor(S.s) * (S.fx.boost > 0 ? 1.5 : 1) * (S.fx.slow > 0 ? 0.6 : 1);
          if (S.tutorial < 3 && S.s < zoneFrom('cave') * L - 5) target = Math.min(target, CFG.baseSpeed * 0.42);   // 教學時車庫慢慢開
          if (S.s >= zoneFrom('cave') * L - 5 && S.tutorial < 3) { S.tutorial = 3; tip(''); }
          var acc = S.v < target ? 6 : 10; S.v += Math.max(-acc * dt, Math.min(acc * dt, target - S.v));
          S.s += S.v * dt;
          if (S.s >= L - 0.6) { S.s = L - 0.6; S.v = 0; if (S.state === 'FINISHING') { S.state = 'COMPLETED_PENDING'; lolo(LOLO.arrive).then(function () { finish('rescue'); }); } else { S.state = 'COMPLETED_PENDING'; finish('arrive'); } return; }
        }
        // 換跑道、跳躍
        if (S.latT < 1 && S.state !== 'RECOVERING') { S.latT = Math.min(1, S.latT + dt / CFG.laneTime); var e = S.latT * S.latT * (3 - 2 * S.latT); S.lat = S.latFrom + (S.lane * CFG.lane - S.latFrom) * e; }
        if (S.jumpT >= 0 && S.state !== 'RECOVERING') {
          S.jumpT += dt / CFG.jumpTime;
          if (S.jumpT >= 1) { S.jumpT = -1; S.y = 0; land(); } else S.y = CFG.jumpHeight * Math.sin(Math.PI * S.jumpT);
        }
        // 道具計時、飛行高度
        if (S.state === 'PLAYING') POWER_KINDS.forEach(function (k) { if (S.fx[k] > 0) S.fx[k] = Math.max(0, S.fx[k] - dt); });
        S.flyY += ((S.fx.fly > 0 ? 3.2 : 0) - S.flyY) * Math.min(1, dt * 5); if (S.flyY < 0.01) S.flyY = 0;
        if (S.state !== 'PLAYING') return;
        var cy = S.y + S.flyY, flying = S.flyY > 0.8, safe = S.fx.boost > 0 || S.fx.shield > 0;
        // 碰撞（飛起來時不碰任何障礙；加速、防護罩時撞到的岩石柵欄會被撞飛、裂縫直接開過去）
        if (!flying) for (var i = 0; i < obs.length; i++) {
          var o = obs[i]; if (o.hit) continue;
          var ds = S.s - o.s, dx = Math.abs(S.lat - o.lane * CFG.lane);
          if (o.k === 'rock' && Math.abs(ds) < 1.6 && dx < 1.55) { if (safe) knock(o); else damage(o); }
          else if (o.k === 'fence' && Math.abs(ds) < 0.7 && dx < 1.45 && cy < 0.8) { if (safe) knock(o); else damage(o); }
          else if (o.k === 'steam' && o.erupt && Math.abs(ds) < 1.3 && dx < 1.35) { if (safe) o.hit = true; else damage(o); }
          else if ((o.k === 'crack' || o.k === 'lava') && ds > 0.3 && ds < o.len - 0.3 && dx < 1.0 && cy < 0.12) { if (safe) o.hit = true; else { fallInto(o); return; } }
        }
        // 收集（飛起來時，同一條跑道的星星都吃得到）
        stars.forEach(function (st) {
          if (st.got) return;
          if (Math.abs(S.s - st.s) < 1.4 && Math.abs(S.lat - st.lane * CFG.lane) < 1.3 && (flying || Math.abs((cy + 0.9) - st.h) < 1.0)) { st.got = true; st.sp.visible = false; S.starsGot++; hud(); pop(st.sp.position); }
        });
        powers.forEach(function (pw) {
          if (pw.got) return;
          if (Math.abs(S.s - pw.s) < 1.6 && Math.abs(S.lat - pw.lane * CFG.lane) < 1.4 && (flying || cy < 2.4)) power(pw);
        });
        if (chest && chest.state === 'idle' && Math.abs(S.s - chest.s) < 1.6 && Math.abs(S.lat - chest.lane * CFG.lane) < 1.3 && Math.abs((cy + 0.9) - chest.h) < 1.0) {
          chest.state = 'pending'; chest.sp.material.opacity = 0.45;   // 第一階段：碰到寶箱（還沒算數）
        }
        if (chest && chest.state === 'pending' && S.s > chest.trenchEnd + 0.5 && cy < 0.05) confirmChest();
      }
      function power(pw) {   // 吃到道具
        if (pw.got !== undefined) { pw.got = true; pw.sp.visible = false; pop(pw.sp.position); }
        var P = POWERS[pw.kind]; S.fx[pw.kind] = P.secs; S.powersGot++;
        if (pw.kind === 'fly') { S.jumpT = -1; S.y = 0; }
        tip(P.tip); var t0 = P.tip; setTimeout(function () { if ($('.tg-tip').textContent === t0) tip(''); }, 1300 / Math.max(1, debug.timeScale));
      }
      function knock(o) {   // 撞飛岩石、柵欄
        o.hit = true; S.shake = 0.2;
        var f = frame(o.s), side = (o.lane * CFG.lane - S.lat) >= 0 ? 1 : -1, base = o.g.position.clone();
        pop(base.clone().addScaledVector(f.u, 1));
        anim(0.7, function (k) {
          o.g.position.copy(base).addScaledVector(f.r, side * 7 * k).addScaledVector(f.u, 6 * k - 5 * k * k).addScaledVector(f.t, 6 * k);
          o.g.rotation.x += 0.25; o.g.rotation.z += 0.2 * side;
        }).then(function () { o.g.visible = false; });
      }
      function clearFx() { POWER_KINDS.forEach(function (k) { S.fx[k] = 0; }); }
      function land() { if (chest && chest.state === 'pending' && S.s > chest.trenchEnd) confirmChest(); }
      function confirmChest() { if (chest.state !== 'pending') return; chest.state = 'got'; chest.sp.visible = false; S.chestGot = 1; hud(); pop(chest.sp.position, true); }
      var pops = [];
      function pop(pos, big) {   // 收集特效：幾顆小金點往上飄
        for (var i = 0; i < (big ? 10 : 6); i++) {
          var m = new T.Mesh(G.puff, new T.MeshBasicMaterial({ color: big ? 0xffe066 : 0xfff0a0, transparent: true })); m.scale.setScalar(0.35);
          m.position.copy(pos); scene.add(m); pops.push({ m: m, v: new T.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3), t: 0 });
        }
      }

      // ---- 畫面更新 ----
      var fxShown = '';
      function flame(pos) {   // 加速尾焰
        var m = new T.Mesh(G.puff, new T.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xff8a2a : 0xffd24a, transparent: true })); m.scale.setScalar(0.3);
        var f = frame(S.s); m.position.copy(pos).addScaledVector(f.t, -1.9).addScaledVector(f.u, 0.7).addScaledVector(f.r, (Math.random() - 0.5) * 1.2);
        scene.add(m); pops.push({ m: m, v: f.t.clone().multiplyScalar(-4).add(new T.Vector3(0, 1, 0)), t: 0.35 });
      }
      var camPos = new T.Vector3(), camLook = new T.Vector3(), first = true, raf = 0, lastT = 0, lavaTime = 0;
      function render(dtReal) {
        // 車子
        var f = frame(S.s), pos = f.p.clone().add(f.r.clone().multiplyScalar(S.lat)).add(f.u.clone().multiplyScalar(S.y + S.flyY));
        // 道具效果：防護罩泡泡、飛行翅膀、加速尾焰、HUD 倒數、加速時鏡頭視角變寬
        if (S.state === 'PLAYING') shield.material.opacity = S.fx.shield > 0 ? 0.3 + Math.sin(S.time * 10) * 0.06 : 0;
        wings.visible = S.flyY > 0.3;
        if (S.fx.boost > 0 && S.state === 'PLAYING' && Math.random() < 0.6) flame(pos);
        var fov = 62 + (S.fx.boost > 0 ? 8 : 0); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dtReal * 4); camera.updateProjectionMatrix(); }
        var fxText = POWER_KINDS.filter(function (k) { return S.fx[k] > 0; }).map(function (k) { return '<span>' + POWERS[k].icon + ' ' + POWERS[k].name + ' ' + Math.ceil(S.fx[k]) + '</span>'; }).join('');
        if (fxText !== fxShown) { fxShown = fxText; $('.tg-fx').innerHTML = fxText; }
        powers.forEach(function (pw) { if (!pw.got) pw.sp.position.copy(at(pw.s, pw.lane * CFG.lane, 1.0 + Math.sin(S.time * 3 + pw.s) * 0.15)); });
        car.position.copy(pos); orient(car, S.s);
        var lean = S.latT < 1 ? (S.lane * CFG.lane - S.lat) * 0.08 : 0;
        if (S.state === 'PLAYING') body.rotation.z = -lean;
        body.rotation.x = S.jumpT >= 0 ? -0.12 * Math.cos(Math.PI * S.jumpT) : 0;
        body.position.x = S.shake > 0 ? Math.sin(S.time * 60) * 0.12 * (S.shake / 0.45) : 0;
        car.visible = !(S.guard > 0 && !story && Math.floor(S.time * 10) % 2 === 0);
        car.wheels.forEach(function (w) { w.spin.rotation.x -= S.v * dtReal / 0.5; w.holder.rotation.y = w.front ? lean * 2 : 0; });
        // 鏡頭：後上方追蹤，沿路平滑轉向
        var back = S.s - 8.5, fb = frame(Math.max(0, back)), ahead = frame(Math.min(L, S.s + 15));
        if (back < 0) fb.p.addScaledVector(fb.t, back);   // 起點：鏡頭往後延伸，不會壓在車子上
        var want = fb.p.clone().add(fb.r.clone().multiplyScalar(S.lat * 0.55)).add(fb.u.clone().multiplyScalar(5.0 + S.flyY * 0.9));   // 飛起來時鏡頭跟著升高
        var look = ahead.p.clone().add(ahead.r.clone().multiplyScalar(S.lat * 0.35)).add(ahead.u.clone().multiplyScalar(-1.0 + S.flyY * 0.8));
        if (first) { camPos.copy(want); camLook.copy(look); first = false; }
        var kk = 1 - Math.pow(0.002, dtReal); camPos.lerp(want, kk); camLook.lerp(look, kk);
        camera.position.copy(camPos); camera.lookAt(camLook);
        sun.position.copy(pos).add(new T.Vector3(15, 30, 10)); sun.target.position.copy(pos);
        // 區域：霧、岩漿光
        var zc = zcol(S.s, 'fog'); fog.color.copy(zc); scene.background.copy(zc);
        var inLava = zoneAt(S.s).id === 'lava'; lavaLight.intensity += ((inLava ? 2.2 : 0) - lavaLight.intensity) * Math.min(1, dtReal * 2); lavaLight.position.copy(pos).add(new T.Vector3(0, -2, 0));
        lavaTime += dtReal; lavaMats.forEach(function (m) { m.emissiveIntensity = 1.3 + Math.sin(lavaTime * 2.4) * 0.25; });
        fog.far = zoneAt(S.s).id === 'exit' ? 200 : 110;
        // 蒸氣：車子接近時先冒白煙（預警），再噴發，車子過了才停
        obs.forEach(function (o) {
          if (o.k !== 'steam') return;
          var d = o.s - S.s;
          var vv = Math.max(CFG.baseSpeed, S.v);   // 預警和噴發依車速換算成時間（王者版也有一樣的反應時間）
          o.erupt = d < vv * 1.2 && d > -4; var warn = d < vv * 2.6 && d > -4;
          o.puffs.forEach(function (pf, i) { pf.visible = warn && !reduce; var ph = (S.time * 1.4 + i / 4) % 1; pf.position.set((i - 1.5) * 0.25, 0.4 + ph * 2.2, 0); pf.scale.setScalar(0.5 + ph); });
          o.col.visible = o.erupt; o.col.material.opacity = o.erupt ? 0.55 + Math.sin(S.time * 18) * 0.08 : 0;
        });
        // 星星、寶箱浮動
        stars.forEach(function (st) { if (!st.got) st.sp.position.copy(at(st.s, st.lane * CFG.lane, st.h + Math.sin(S.time * 3 + st.s) * 0.12)); });
        if (chest && chest.state === 'idle') chest.sp.position.copy(at(chest.s, chest.lane * CFG.lane, chest.h + Math.sin(S.time * 2.5) * 0.15));
        for (var i = pops.length - 1; i >= 0; i--) { var pp = pops[i]; pp.t += dtReal; pp.v.y -= 6 * dtReal; pp.m.position.addScaledVector(pp.v, dtReal); pp.m.material.opacity = Math.max(0, 1 - pp.t / 0.7); if (pp.t > 0.7) { scene.remove(pp.m); pp.m.material.dispose(); pops.splice(i, 1); } }
        $('.tg-prog b').style.width = (100 * Math.min(1, S.s / L)).toFixed(1) + '%';
        showZone(S.s);
        renderer.render(scene, camera);
      }
      function loop(t) {
        raf = requestAnimationFrame(loop);
        var dtReal = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0; lastT = t;
        if (S.paused) return;
        holdTick(dtReal);
        var dt = dtReal * debug.timeScale, n = Math.max(1, Math.ceil(dt / (1 / 60)));
        for (var i = 0; i < n; i++) step(dt / n);
        render(dtReal);
      }
      function cleanup() {
        cancelAnimationFrame(raf);
        root.removeEventListener('keydown', onKey); root.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
        disposables.forEach(function (d) { try { d.dispose(); } catch (er) { /* 已釋放 */ } });
        renderer.dispose(); el.remove(); delete root.__tunnelDebug;
      }

      // ---- 開始 ----
      render(0);
      var issues = validateCourse(course); if (issues.length && root.console) console.warn('火山隧道快車路線檢查：', issues);
      el.insertAdjacentHTML('beforeend', '<div class="tg-card start" data-testid="tunnel-start"><h2>🚙 火山隧道快車</h2><p>' + (story ? '跟洛洛和伊格尼一起，穿過火山回到村莊！' : '閃過障礙、收集星星，安全抵達村莊！') + '</p>' +
        '<p class="small">左右推搖桿換跑道，往上推跳躍' + (story ? '' : '；有 3 顆愛心') + (course.mode === 'king' ? '<br>👑 王者挑戰：車速 1.5 倍、障礙更密、只有跳躍箭頭' : '') + '</p><button type="button" data-start>出發！</button></div>');
      el.querySelector('[data-start]').onclick = function () {
        el.querySelector('.tg-card.start').remove(); S.state = 'PLAYING'; if (story) tip(TUT[0]);
      };
      raf = requestAnimationFrame(loop);
    });
  }

  var api = { DOUBLE: DOUBLE, CFG: CFG, MODES: MODES, POWERS: POWERS, buildCourse: buildCourse, validateCourse: validateCourse, open: open, testMenu: testMenu, PATTERNS: PATTERNS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CGPTunnel = api;
})(typeof window !== 'undefined' ? window : globalThis);
