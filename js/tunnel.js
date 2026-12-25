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
  var POWER_COUNT = 10;   // 一般、王者挑戰版每趟的道具數（2026-12-04 家長：從 5 個加倍）
  var POWER_CLEAR = 130;   // 寶箱挑戰前 130 公尺內不放道具（不能飛過去或撞過去拿寶箱）
  // 三種模式（2026-12-02 家長：普通挑戰版改名「一般挑戰版」、新增「王者挑戰版」給大人）
  var MODES = {
    story: { name: '主線任務版', speed: 1, hearts: 0, chest: null },
    // 2026-12-04 家長：一般、王者挑戰版的道具效果時間加倍（fxScale）
    challenge: { name: '一般挑戰版', speed: 1, hearts: 3, chest: 'chest', fxScale: 2 },
    king: { name: '王者挑戰版', speed: 1.5, hearts: 3, chest: 'mystery', fxScale: 2 }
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
    shieldShow: function (r, s) {   // 2026-12-03 家長：防護罩示範——吃到防護罩後同一條跑道兩顆石頭，第二顆後面藏星星（其他兩條跑道空著）
      var a = pick(r, LANES);
      return { span: 26, items: [{ k: 'rock', lane: a, s: s + 12, len: 2, show: true }, { k: 'rock', lane: a, s: s + 22, len: 2, show: true }],
        arrows: [], slots: [{ lane: a, s: s + 25.6, h: 0.9 }], shield: { lane: a, s: s }, mustStar: true };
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
    var items = [], arrows = [], patterns = [], last = '', shown = false;
    var s = Math.round(L * CFG.zones[0].to) + 25;
    while (s < endS) {
      var z = zoneAt(s).id; if (z === 'garage' || z === 'exit') { s += 10; continue; }
      var pool = POOLS[mode][z], name;
      do { name = pick(r, pool); } while (name === last && pool.length > 1 && r() < 0.8);
      if (DOUBLE[last] && DOUBLE[name]) name = pick(r, SINGLES[z]);   // 2026-12-02 家長：兩組「一行 2 個障礙」不連著出現，中間穿插 1 個障礙
      if (z === 'lava' && !shown) { name = 'shieldShow'; shown = true; }   // 每趟一段防護罩示範（進岩漿湖的第一組）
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
      cand.sort(function (a, b) { return (b.mustStar ? 1 : 0) - (a.mustStar ? 1 : 0); });   // 防護罩示範的星星一定放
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
    arrows = arrows.filter(function (a) { return a.dir === 'j'; });   // 2026-12-03 家長：左右箭頭改成沿路的引路標記，只留直立的「跳」箭頭
    // 道具：放在障礙組合之間的空路上（主線 4 個、四種各一；挑戰版 5 個）
    var gaps = [], limit = story ? L * CFG.zones[3].to - 20 : chestS - POWER_CLEAR;
    patterns.forEach(function (p, i) {
      var a = p.s + p.span + 5, b = (patterns[i + 1] ? patterns[i + 1].s : endS) - 5, mid = (a + b) / 2;
      if (b - a >= 8 && mid < limit) gaps.push(mid);
    });
    var powers = [];
    patterns.forEach(function (p) { if (p.shield) powers.push({ id: 'ps', kind: 'shield', lane: p.shield.lane, s: p.shield.s, show: true }); });   // 示範區的防護罩
    // 2026-12-04 家長：一般、王者挑戰版的道具（特殊效果標記）數量加倍：5 → 10（含示範區防護罩）
    var want = (story ? 4 : POWER_COUNT) - powers.length, kinds = story ? ['slow', 'fly', 'boost'] : [];
    if (!story) {
      while (kinds.length < want) {   // 加速、慢動作、飛起來輪流洗牌放，最後不足的隨機補（四種都可能）
        var bag = want - kinds.length >= 3 ? ['boost', 'slow', 'fly'] : [pick(r, POWER_KINDS)];
        for (var q = bag.length - 1; q > 0; q--) { var w2 = Math.floor(r() * (q + 1)), t2 = bag[q]; bag[q] = bag[w2]; bag[w2] = t2; }
        kinds = kinds.concat(bag);
      }
    }
    if (!powers.length) kinds = story ? ['slow', 'shield', 'fly', 'boost'] : POWER_KINDS.concat([pick(r, POWER_KINDS)]);   // 沒有示範區（理論上不會）就照舊
    for (var pk = 0; pk < want && gaps.length; pk++) {
      var gs = gaps[Math.min(gaps.length - 1, Math.floor((pk + 0.5) * gaps.length / want))];
      if (powers.some(function (x) { return x.s === gs; })) continue;
      var lanes = LANES.slice().sort(function () { return r() - 0.5; }).filter(function (l) { return !stars.some(function (st) { return st.lane === l && Math.abs(st.s - gs) < 5; }); });
      powers.push({ id: 'p' + pk, kind: kinds[pk], lane: lanes.length ? lanes[0] : 0, s: gs });
    }
    powers.sort(function (a, b) { return a.s - b.s; });
    if (story) {   // 2026-12-03 家長：主線版吃到「飛起來」後，同一條跑道的空中有 2 顆星星（從同一區移過來，總數不變）
      var fp = powers.filter(function (x) { return x.kind === 'fly'; })[0];
      if (fp) {
        fp.airStars = true;
        [14, 26].forEach(function (d) {
          var z3 = zoneAt(fp.s + d).id, cand3 = stars.filter(function (x) { return x.zone === z3 && !x.air && !patterns.some(function (p) { return p.mustStar && p.slots[0].s === x.s; }); });
          if (!cand3.length) return;
          var rm = cand3[cand3.length - 1]; stars.splice(stars.indexOf(rm), 1);
          stars.push({ id: rm.id, lane: fp.lane, s: fp.s + d, h: 3.6, zone: z3, air: true });
        });
        stars.sort(function (a, b) { return a.s - b.s; });
      }
    }
    items.forEach(function (it, i) { it.id = 'o' + i; });
    var out = { mode: mode, items: items, arrows: arrows, stars: stars, chest: chest, powers: powers, patterns: patterns, length: L };
    out.guides = king ? [] : buildGuides(out);   // 王者挑戰版不放引路標記（大人難度）
    return out;
  }

  /**
   * 引路標記（2026-12-03 家長：沿著建議路線放、像手遊跑酷的一串路標）：
   * 遇到擋路的障礙提早換到最近的空跑道；三條都擋（柵欄）就排成一道跳躍弧線；星星、道具附近不放。
   * @returns [{ s, lat, h }]（lat：橫向位置，公尺）
   */
  var GUIDE_GAP = 3.5;
  function buildGuides(c) {
    var JUMPABLE = { fence: 1, crack: 1, lava: 1 }, flyPw = (c.powers || []).filter(function (p) { return p.kind === 'fly' && p.airStars; })[0];
    var flyA = flyPw ? flyPw.s : -1, flyB = flyPw ? flyPw.s + 40 : -1;   // 主線版：飛起來那段（空中星星）
    var rows = [];
    c.items.filter(function (it) { return !it.show; }).sort(function (a, b) { return a.s - b.s; }).forEach(function (it) {
      var row = rows[rows.length - 1];
      if (row && Math.abs(it.s - row.s) < 1.5) { row.blocked[it.lane] = it.k; row.end = Math.max(row.end, it.s + it.len); }
      else { var bl = {}; bl[it.lane] = it.k; rows.push({ s: it.s, end: it.s + it.len, blocked: bl }); }
    });
    var events = rows.filter(function (r) { return !(r.s > flyA && r.s < flyB); }).map(function (r) { return { s: r.s, row: r }; });   // 飛行中不用閃障礙
    function rockAhead(lane, from, to) { return c.items.some(function (o) { return (o.k === 'rock' || o.k === 'steam') && o.lane === lane && o.s + o.len > from && o.s < to; }); }
    function target(s, lane, rowAt) {   // 引導到某條跑道（星星、寶箱、示範防護罩）；中途會撞到岩石或蒸氣就不引導
      if (rockAhead(lane, s - 16, s + 0.5)) return;
      if (rowAt && rowAt.blocked[lane]) { if (!JUMPABLE[rowAt.blocked[lane]]) return; rowAt.jumpLane = lane; }   // 星星在柵欄、裂縫上方：跳過去吃
      events.push({ s: s - 0.02, force: lane });
    }
    (c.powers || []).forEach(function (pw) { if (pw.show || pw === flyPw) target(pw.s, pw.lane); });
    c.stars.forEach(function (st) {
      if (st.h > 3) { events.push({ s: st.s - 0.02, force: st.lane }); return; }   // 空中星星（飛行中）
      var row = rows.filter(function (r) { return st.s >= r.s - 2 && st.s <= r.end + 1; })[0];
      target(row ? Math.min(row.s, st.s) : st.s, st.lane, row);
    });
    if (c.chest) { var crow = rows.filter(function (r) { return Math.abs(r.s - (c.chest.s - 1.75)) < 0.5; })[0]; target(crow ? crow.s : c.chest.s, c.chest.lane, crow); }
    events.sort(function (a, b) { return a.s - b.s; });
    var lane = 0, changes = [], jumps = [];
    events.forEach(function (e) {
      if (e.force != null) { if (e.force !== lane) { changes.push({ s: e.s, from: lane, to: e.force }); lane = e.force; } return; }
      var r = e.row, free = LANES.filter(function (l) { return !r.blocked[l]; });
      if (!r.blocked[lane]) return;
      if (!free.length || r.jumpLane === lane) { jumps.push(r); return; }
      var to = free.slice().sort(function (a, b) { return Math.abs(a - lane) - Math.abs(b - lane); })[0];
      changes.push({ s: r.s, from: lane, to: to }); lane = to;
    });
    var prevB = -1e9;
    changes.forEach(function (ch) { ch.a = Math.max(ch.s - 16, prevB); ch.b = Math.max(ch.s - 6, ch.a + 4); prevB = ch.b; });   // 前一次換完才開始下一次
    function latAt(s) {
      var cur = 0;
      for (var i = 0; i < changes.length; i++) {
        var ch = changes[i];
        if (s < ch.a) break;
        if (s < ch.b) return (ch.from + (ch.to - ch.from) * (s - ch.a) / (ch.b - ch.a)) * CFG.lane;
        cur = ch.to;
      }
      return cur * CFG.lane;
    }
    function hAt(s) {
      if (flyPw && s > flyA + 6 && s < flyB) return 3.4;   // 飛起來那段：標記也在空中
      for (var i = 0; i < jumps.length; i++) { var a = jumps[i].s - 7, b = jumps[i].end + 5; if (s > a && s < b) return 0.6 + 1.4 * Math.sin(Math.PI * (s - a) / (b - a)); }
      return 0.6;
    }
    var out = [], end = c.chest ? c.chest.trenchEnd + 8 : c.length - 30;
    for (var s = 28; s < end; s += GUIDE_GAP) {
      var lat = latAt(s), h = hAt(s);
      var near = c.stars.concat(c.powers || []).concat(c.chest ? [c.chest] : []).some(function (x) { return Math.abs(x.s - s) < 2.6 && Math.abs(x.lane * CFG.lane - lat) < 1.2; });
      if (c.items.some(function (o) { return o.show && s > o.s - 6 && s < o.s + o.len + 1 && Math.abs(o.lane * CFG.lane - lat) < 1.3; })) near = true;   // 示範石頭前後留空，看得清楚
      var onObs = h < 3 && c.items.some(function (o) { return Math.abs(o.lane * CFG.lane - lat) < 1.3 && s > o.s - 1.5 && s < o.s + o.len + 1.5 && (o.k === 'rock' || o.k === 'steam' || h < 0.9); });
      if (!near && !onObs) out.push({ s: s, lat: lat, h: h });
    }
    return out;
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
      if (st.h < 3 && c.items.some(function (o) { return (o.k === 'rock' || o.k === 'steam') && o.lane === st.lane && Math.abs(o.s - st.s) < 3; })) bad.push('星星 ' + st.id + ' 和岩石或蒸氣重疊');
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
    (c.guides || []).forEach(function (g) {
      if (c.items.some(function (o) { return (o.k === 'rock' || o.k === 'steam') && Math.abs(o.lane * CFG.lane - g.lat) < 1.3 && g.s > o.s - 1.5 && g.s < o.s + o.len + 1.5; })) bad.push('引路標記在第 ' + Math.round(g.s) + ' 公尺壓到障礙');
    });
    var pw = c.powers || [];
    if (pw.length !== (c.mode === 'story' ? 4 : POWER_COUNT)) bad.push('道具數量不對：' + pw.length);
    if (c.mode === 'story' && POWER_KINDS.some(function (k) { return !pw.some(function (x) { return x.kind === k; }); })) bad.push('主線版要四種道具各一');
    pw.forEach(function (x) {
      if (c.chest && x.s > c.chest.s - POWER_CLEAR) bad.push('道具 ' + x.id + ' 太靠近寶箱');
      if (c.items.some(function (o) { return o.lane === x.lane && Math.abs(o.s - x.s) < 4; })) bad.push('道具 ' + x.id + ' 和障礙重疊');
    });
    return bad;
  }

  // 引路標記的旋律（公版童謠，2026-12-03）：兩隻老虎（法國童謠 Frère Jacques）、小星星（法國童謠，莫札特變奏曲）
  var N = { G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880 };
  var TUNES = {
    // 〈火車快飛〉（沈秉廉詞曲；2026-12-03 家長確認：智慧財產局說明已是公共財）簡譜 1＝C：5 5 3 1｜5 5 3 1｜2 3 4 4｜3 4 5 5｜5 3 5 3｜2 3 1｜4 2 2 2｜3 1 1 1｜2 3 4 2｜1 7̣ 1
    train: ['G5', 'G5', 'E5', 'C5', 'G5', 'G5', 'E5', 'C5', 'D5', 'E5', 'F5', 'F5', 'E5', 'F5', 'G5', 'G5', 'G5', 'E5', 'G5', 'E5', 'D5', 'E5', 'C5', 'F5', 'D5', 'D5', 'D5', 'E5', 'C5', 'C5', 'C5', 'D5', 'E5', 'F5', 'D5', 'C5', 'B4', 'C5'].map(function (k) { return N[k]; }),
    tigers: ['C5', 'D5', 'E5', 'C5', 'C5', 'D5', 'E5', 'C5', 'E5', 'F5', 'G5', 'E5', 'F5', 'G5', 'G5', 'A5', 'G5', 'F5', 'E5', 'C5', 'G5', 'A5', 'G5', 'F5', 'E5', 'C5', 'C5', 'G4', 'C5', 'C5', 'G4', 'C5'].map(function (k) { return N[k]; }),
    star: ['C5', 'C5', 'G5', 'G5', 'A5', 'A5', 'G5', 'F5', 'F5', 'E5', 'E5', 'D5', 'D5', 'C5', 'G5', 'G5', 'F5', 'F5', 'E5', 'E5', 'D5', 'G5', 'G5', 'F5', 'F5', 'E5', 'E5', 'D5'].map(function (k) { return N[k]; })
  };
  var TUNE = 'train';   // 預設〈火車快飛〉；備用：'tigers'（兩隻老虎）、'star'（小星星）

  // ---------- 音效（Web Audio 合成，不需音檔；跟著 App 的音效開關） ----------
  function makeSound(on) {
    var ctx = null, osc = null, filt = null, eng = null, noiseBuf = null;
    function tone(f, dur, type, vol, to, delay) {
      if (!ctx) return;
      var t0 = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function noise(dur, vol, freq) {
      if (!ctx) return;
      if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = ctx.currentTime;
      src.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq || 600; g.gain.setValueAtTime(vol || 0.2, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f).connect(g).connect(ctx.destination); src.start(t0); src.stop(t0 + dur);
    }
    var api = {
      start: function () {
        if (!on || ctx) return;
        try {
          var AC = root.AudioContext || root.webkitAudioContext; ctx = new AC();   // 2026-12-03 家長：不要引擎聲（太吵）
        } catch (e) { ctx = null; }
      },
      engine: function () { /* 2026-12-03 拿掉引擎聲 */ },
      play: function (name) {
        if (!ctx) return;
        // 8-bit 風格的原創音效（2026-12-03 家長：每種事件不同音效）
        if (name === 'jump') tone(330, 0.16, 'square', 0.08, 880);
        else if (name === 'go') [[392, 0], [523, 0.12], [659, 0.24], [784, 0.36]].forEach(function (n) { tone(n[0], n[1] === 0.36 ? 0.3 : 0.1, 'square', 0.08, null, n[1]); });   // 出發
        else if (name === 'star') { tone(1319, 0.07, 'square', 0.09); tone(1760, 0.07, 'square', 0.09, null, 0.06); tone(2093, 0.16, 'triangle', 0.14, null, 0.12); }
        else if (name.indexOf('guide') === 0) {   // 引路標記：連續碰到，一個音接一個音彈出童謠旋律（2026-12-03 家長）
          var st = parseInt(name.slice(5), 10) || 0, tune = TUNES[TUNE];
          tone(tune[st % tune.length], 0.15, 'triangle', 0.17); tone(tune[st % tune.length] * 2, 0.07, 'square', 0.03);
        }
        else if (name === 'hit') { noise(0.22, 0.25, 500); tone(140, 0.2, 'sine', 0.08, 70); }
        else if (name === 'knock') { noise(0.18, 0.2, 900); tone(500, 0.15, 'square', 0.04, 900); }
        else if (name === 'fall') tone(420, 0.45, 'sine', 0.07, 110);
        else if (name === 'shield') { tone(600, 0.35, 'sine', 0.05, 1400); tone(900, 0.35, 'sine', 0.03, 1800, 0.05); }
        else if (name === 'power') [392, 523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.07, 'square', 0.08, null, i * 0.045); });
        else if (name === 'chest') { [523, 659, 784].forEach(function (f, i) { tone(f, 0.09, 'square', 0.09, null, i * 0.08); }); tone(1047, 0.4, 'triangle', 0.16, null, 0.26); }
        else if (name === 'win') [[523, 0], [659, 0.12], [784, 0.24], [659, 0.36], [784, 0.48], [1047, 0.6]].forEach(function (n) { tone(n[0], n[1] === 0.6 ? 0.45 : 0.11, 'square', 0.08, null, n[1]); });
        else if (name === 'lane') tone(520, 0.05, 'triangle', 0.06);
      },
      stop: function () { if (ctx) { try { ctx.close(); } catch (e) { /* 已關閉 */ } ctx = null; } }
    };
    return api;
  }

  // ---------- 以下是畫面（需要瀏覽器） ----------
  var THREE = null, loading = null;
  function loadThree() {
    if (THREE) return Promise.resolve(THREE);
    // 2026-12-22 載入畫面：先下載 3D 程式庫（超過 0.5 秒才顯示「準備中」），再 import（走快取）
    var src = 'js/vendor/three-0.160.1.module.min.js', pre = root.CGPLoad ? root.CGPLoad.wait([src], { island: 'fire' }) : Promise.resolve();
    if (!loading) loading = pre.then(function () { return import(new URL(src, document.baseURI).href); }).then(function (m) { THREE = m; return m; }, function (e) { loading = null; throw e; });
    return loading;
  }
  // 美術貼圖（2026-12-03 方案 B）：檔案到了就把檔名填進來（images/fire/tunnel/），沒填就用程式畫的貼圖
  var TEX_ART = { metal: 'images/fire/tunnel/metal.webp', gravel: 'images/fire/tunnel/gravel.webp', road: 'images/fire/tunnel/road2.webp',   // road2：2026-12-03 洞穴路面加強版（新檔名，快取才會立刻換）
    wall: 'images/fire/tunnel/wall.webp', lava: 'images/fire/tunnel/lava.webp', plaza: 'images/fire/tunnel/plaza.webp', sky: 'images/fire/tunnel/sky.webp' };   // 2026-12-03 家長 Gemini 貼圖（已修接縫、512×512）   // sky：村莊後方的天空背景（2048×512 橫幅）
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
        '<button type="button" data-mode="story">主線任務版</button>' +   // 2026-12-03 家長：只留名稱
        '<button type="button" data-mode="challenge">一般挑戰版</button>' +
        '<button type="button" data-mode="king">👑 王者挑戰版</button>' +
        '<button type="button" class="sub" data-mode="">離開</button></div>';
      document.body.appendChild(el);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-mode]'); if (!b) return;
        el.remove(); resolve(b.getAttribute('data-mode') || null);
      });
    });
  }

  /** 正式遊戲的開始畫面：選一般挑戰版或王者挑戰版（2026-12-03 家長：開始畫面可切換）；回傳 'challenge'／'king'／null（等一下再玩） */
  function chooseMode(subtitle, bonus) {
    injectStyle();
    return new Promise(function (resolve) {
      var el = document.createElement('div'); el.id = 'tunnel-game';
      el.innerHTML = '<div class="tg-card" data-testid="tunnel-choose"><h2>🚙 火山隧道快車</h2>' + (subtitle ? '<p class="small">' + String(subtitle).replace(/[<>&]/g, '') + '</p>' : '') +
        '<p>閃過障礙、收集星星，安全抵達村莊！</p>' +
        '<button type="button" data-mode="challenge">一般挑戰版</button>' +
        '<button type="button" data-mode="king">👑 王者挑戰版</button>' +
        '<button type="button" class="sub" data-mode="">等一下再玩</button><p class="small">' + (bonus ? '額外一局，不占今天的 1 次小遊戲' : '兩種都算今天的 1 次小遊戲') + '</p></div>';
      document.body.appendChild(el);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-mode]'); if (!b) return; el.remove(); resolve(b.getAttribute('data-mode') || null); });
    });
  }

  /**
   * 開始一趟。opts：{ mode: 'story'|'challenge'|'king', seed, job（小小職人打工：結算不顯示星星寶箱） }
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
      var snd = makeSound(opts.sound !== false);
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
      var total = curve.getLength(), LG = L + 40, N = Math.ceil(LG / 1.5), STEP = LG / N, worldUp = new T.Vector3(0, 1, 0);
      var FP = [], FT = [], FR = [], FU = [];
      for (var k = 0; k <= N; k++) {
        var u = Math.min(1, (k * STEP) / total);
        var p = curve.getPointAt(u), t = curve.getTangentAt(u).normalize();
        var rgt = new T.Vector3().crossVectors(t, worldUp).normalize(), up = new T.Vector3().crossVectors(rgt, t).normalize();
        FP.push(p); FT.push(t); FR.push(rgt); FU.push(up);
      }
      function frame(s) {   // 道路上第 s 公尺的位置與方向（線性內插）
        var f = Math.max(0, Math.min(N - 1e-6, s / STEP)), a = Math.floor(f), w = f - a;
        return { p: FP[a].clone().lerp(FP[a + 1], w), t: FT[a].clone().lerp(FT[a + 1], w).normalize(), r: FR[a].clone().lerp(FR[a + 1], w).normalize(), u: FU[a].clone().lerp(FU[a + 1], w).normalize() };
      }
      function at(s, lat, h) { var f = frame(s); return f.p.add(f.r.multiplyScalar(lat)).add(f.u.multiplyScalar(h || 0)); }
      function orient(obj, s) { var f = frame(s); var m = new T.Matrix4().makeBasis(f.r, f.u, f.t.clone().negate()); obj.quaternion.setFromRotationMatrix(m); }

      // ---- 場景 ----
      var view = $('.tg-view');
      var renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;   // 電影感色調（2026-12-03 精修）
      // 自動畫質（2026-12-03）：2 高、1 中、0 低；卡的時候自動往下降，記住這支手機的畫質
      var QKEY = 'cgp-tunnel-quality', quality = 2;
      try { var qv = parseInt(root.localStorage.getItem(QKEY), 10); if (qv >= 0 && qv <= 2) quality = qv; } catch (e) { /* 無法讀取就用高畫質 */ }
      function pixelRatioFor(q) { var dpr = root.devicePixelRatio || 1; return q === 2 ? Math.min(dpr, 1.5) : q === 1 ? Math.min(dpr, 1) : 0.75; }
      renderer.setPixelRatio(pixelRatioFor(quality));
      renderer.setSize(el.clientWidth, el.clientHeight);
      view.appendChild(renderer.domElement);
      var scene = new T.Scene();
      var fog = new T.Fog(0x2a211d, 18, 110); scene.fog = fog; scene.background = new T.Color(0x2a211d);
      var camera = new T.PerspectiveCamera(62, el.clientWidth / el.clientHeight, 0.3, 700);   // 看得到村莊後方的天空背景（約 300 公尺外）
      var hemi = new T.HemisphereLight(0xfff1df, 0x3a2a22, 1.15); scene.add(hemi);
      var sun = new T.DirectionalLight(0xffe2c0, 1.0); sun.position.set(20, 40, 10); scene.add(sun); scene.add(sun.target);
      var lavaLight = new T.PointLight(0xff6a20, 0, 40, 1.6); scene.add(lavaLight);
      var disposables = [];
      function mat(o) { var m = new T.MeshStandardMaterial(Object.assign({ roughness: 0.95, metalness: 0, flatShading: true }, o)); disposables.push(m); return m; }
      function geo(g) { disposables.push(g); return g; }

      // 區域顏色（岩壁、路面、霧）
      var ZC = {
        garage: { wall: 0x8994a3, road: 0x6c7480, fog: 0x25292f },   // 2026-12-03 家長：岩壁太暗 → 調亮約三成
        cave: { wall: 0x7d6359, road: 0x8a5a3c, fog: 0x2a1f1b },
        lava: { wall: 0x574440, road: 0x6e4a36, fog: 0x3a1c12 },
        steam: { wall: 0x8c806a, road: 0x86603f, fog: 0x5b5648 },
        exit: { wall: 0x4f4a46, road: 0xcdb08a, fog: 0xbfe3ff }   // 出口：淺色石板路（比照港口村地圖）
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
      // 出口地形（2026-12-03 家長：比照港口村地圖——深色火山土、苔蘚、玄武岩，廣場是平的石板地，不是草地）
      var PLAZA_S = L + 23, PLAZA_R = 12;
      function plazaFlat(s, lat) { var d = Math.sqrt((s - PLAZA_S) * (s - PLAZA_S) + lat * lat); return Math.max(0, Math.min(1, (d - PLAZA_R) / 8)); }   // 廣場附近壓平
      function exitGround(s, lat) {   // 出口兩旁地面高度（廣場附近是平的）
        var a = Math.abs(lat); if (a <= 4.2) return 0.02;
        var q = Math.sqrt((a - 4.2) / 1.6); return (-0.1 + q * 0.5 + hash(Math.round(s), Math.round(lat)) * 0.3) * plazaFlat(s, lat) + 0.02;
      }
      function hash(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }

      // ---- 材質用的小貼圖（程式畫：泥土、岩石、岩漿、警示條紋、蒸氣） ----
      function canvasTex(size, draw, rep) {
        var cv = document.createElement('canvas'); cv.width = cv.height = size; draw(cv.getContext('2d'), size);
        var tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; if (rep) tx.repeat.set(rep[0], rep[1]);
        disposables.push(tx); return tx;
      }
      var rnd = rng(20261203);
      var TEX = {
        dirt: canvasTex(128, function (c, n) {   // 淺色泥土（乘上各區域顏色）：碎石、小坑
          c.fillStyle = '#e9e2da'; c.fillRect(0, 0, n, n);
          for (var i = 0; i < 900; i++) { var g = 200 + Math.floor(rnd() * 55); c.fillStyle = 'rgb(' + g + ',' + (g - 8) + ',' + (g - 16) + ')'; c.fillRect(rnd() * n, rnd() * n, 2, 2); }
          for (var j = 0; j < 40; j++) { c.fillStyle = 'rgba(90,70,60,' + (0.15 + rnd() * 0.2) + ')'; c.beginPath(); c.ellipse(rnd() * n, rnd() * n, 1.5 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); c.fill(); }
        }),
        rock: canvasTex(128, function (c, n) {   // 岩壁：斑駁＋裂紋
          c.fillStyle = '#ddd6cf'; c.fillRect(0, 0, n, n);
          for (var i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,255,255,' + rnd() * 0.18 + ')'; c.beginPath(); c.arc(rnd() * n, rnd() * n, 4 + rnd() * 12, 0, 7); c.fill(); }
          for (var k = 0; k < 60; k++) { c.fillStyle = 'rgba(40,30,28,' + rnd() * 0.18 + ')'; c.beginPath(); c.arc(rnd() * n, rnd() * n, 3 + rnd() * 9, 0, 7); c.fill(); }
          c.strokeStyle = 'rgba(30,22,20,.35)'; c.lineWidth = 1.2;
          for (var j = 0; j < 9; j++) { var x = rnd() * n, y = rnd() * n; c.beginPath(); c.moveTo(x, y); for (var q = 0; q < 4; q++) { x += (rnd() - 0.5) * 30; y += rnd() * 22; c.lineTo(x, y); } c.stroke(); }
        }),
        lava: canvasTex(128, function (c, n) {   // 岩漿：亮橘底、黃色亮塊、深色硬殼紋
          c.fillStyle = '#ff5a14'; c.fillRect(0, 0, n, n);
          for (var i = 0; i < 26; i++) { var x = rnd() * n, y = rnd() * n, r = 6 + rnd() * 18, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,236,120,.95)'); g.addColorStop(1, 'rgba(255,140,30,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
          c.strokeStyle = 'rgba(110,25,5,.55)'; c.lineWidth = 3;
          for (var j = 0; j < 7; j++) { var a = rnd() * n, b = rnd() * n; c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a + 20, b + rnd() * 30, a + 40, b - rnd() * 30, a + 60, b + 10); c.stroke(); }
        }),
        hazard: canvasTex(64, function (c, n) {   // 黃黑警示條紋
          c.fillStyle = '#ffc928'; c.fillRect(0, 0, n, n); c.fillStyle = '#2a2420';
          for (var i = -n; i < n * 2; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 8, 0); c.lineTo(i + 8 - n, n); c.lineTo(i - n, n); c.fill(); }
        }),
        stripe: canvasTex(64, function (c, n) {   // 施工柵欄：橘白斜紋
          c.fillStyle = '#fff6ea'; c.fillRect(0, 0, n, n); c.fillStyle = '#ff7a24';
          for (var i = -n; i < n * 2; i += 22) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 11, 0); c.lineTo(i + 11 - n, n); c.lineTo(i - n, n); c.fill(); }
        }),
        metal: canvasTex(128, function (c, n) {   // 車庫地面：鋼板（防滑菱紋＋接縫＋鉚釘），淺色好讓區域顏色乘上去
          c.fillStyle = '#e4e8ec'; c.fillRect(0, 0, n, n);
          c.strokeStyle = 'rgba(120,128,138,.45)'; c.lineWidth = 2;
          for (var y = 6; y < n; y += 12) for (var x = (y / 12 % 2) * 6; x < n; x += 12) { c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x + 5, y - 2); c.stroke(); }
          c.strokeStyle = 'rgba(60,66,74,.8)'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, n - 3, n - 3); c.beginPath(); c.moveTo(n / 2, 0); c.lineTo(n / 2, n); c.stroke();
          c.fillStyle = 'rgba(90,96,104,.9)'; [[8, 8], [n / 2 - 8, 8], [n / 2 + 8, 8], [n - 8, 8], [8, n - 8], [n / 2 - 8, n - 8], [n / 2 + 8, n - 8], [n - 8, n - 8]].forEach(function (p2) { c.beginPath(); c.arc(p2[0], p2[1], 3, 0, 7); c.fill(); });
        }),
        gravel: canvasTex(128, function (c, n) {   // 路肩：火山碎石
          c.fillStyle = '#cfc8c2'; c.fillRect(0, 0, n, n);
          for (var i = 0; i < 260; i++) { var g = 120 + Math.floor(rnd() * 120), r = 2 + rnd() * 6; c.fillStyle = 'rgb(' + g + ',' + (g - 6) + ',' + (g - 10) + ')'; c.beginPath(); c.ellipse(rnd() * n, rnd() * n, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, 7); c.fill(); }
          for (var k2 = 0; k2 < 90; k2++) { c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(rnd() * n, rnd() * n, 1.2, 0, 7); c.fill(); }
        }),
        puff: canvasTex(64, function (c, n) {   // 柔和的白煙
          var g = c.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = g; c.fillRect(0, 0, n, n);
        })
      };
      // 美術貼圖（2026-12-03 修正）：每張各自載入成獨立的貼圖（不能用 clone 共用圖片來源，否則後載入的會蓋掉前一張）；載入失敗就用程式畫的
      TEX.rockObj = TEX.rock;   // 岩石、大石塊、石台保留程式畫的岩石紋（岩壁的美術圖是石牆，用在石頭上會像磚塊）
      function artTex(url, fallback) {
        if (!url) return fallback;
        var t = new T.TextureLoader().load(url, undefined, undefined, function () { t.image = fallback.image; t.needsUpdate = true; });
        t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.copy(fallback.repeat); disposables.push(t); return t;
      }
      TEX.metal = artTex(TEX_ART.metal, TEX.metal); TEX.gravel = artTex(TEX_ART.gravel, TEX.gravel);
      TEX.dirt = artTex(TEX_ART.road, TEX.dirt); TEX.wall = artTex(TEX_ART.wall, TEX.rock); TEX.plaza = artTex(TEX_ART.plaza, TEX.rock);
      TEX.lava2 = artTex(TEX_ART.lava, TEX.lava); TEX.lava = artTex(TEX_ART.lava, TEX.lava);
      function ribbon(pos, uv, col, idx) {   // 建立帶 UV／顏色的網格
        var g = geo(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      }

      // 路面（一條帶子，泥土貼圖×區域顏色）
      (function () {
        var pos = [], uv = [], col = [], idx = [], idxG = [], W = CFG.lane * 1.5 + 1.0, garageEnd = zoneFrom('cave') * L;
        for (var k = 0; k <= N; k++) {
          var s = k * STEP, c = zcol(s, 'road');
          for (var j = 0; j <= 4; j++) {
            var lat = -W + (2 * W) * j / 4, v = FP[k].clone().add(FR[k].clone().multiplyScalar(lat)).add(FU[k].clone().multiplyScalar((j === 0 || j === 4 ? 0.08 : 0) + (hash(k, j) - 0.5) * 0.04));
            pos.push(v.x, v.y, v.z); uv.push(j / 4 * 2, s / 5);
            var d = (j === 0 || j === 4 ? 0.8 : 1) * (0.94 + hash(j, k) * 0.1); col.push(c.r * d, c.g * d, c.b * d);
          }
          if (k > 0) for (var j2 = 0; j2 < 4; j2++) { var a = (k - 1) * 5 + j2, b = k * 5 + j2; (s <= garageEnd ? idxG : idx).push(a, a + 1, b, a + 1, b + 1, b); }
        }
        var rg = ribbon(pos, uv, col, idxG.concat(idx)); rg.addGroup(0, idxG.length, 0); rg.addGroup(idxG.length, idx.length, 1);   // 車庫一段用鋼板地面，其餘用泥土路
        scene.add(new T.Mesh(rg, [mat({ vertexColors: true, map: TEX.metal, flatShading: false }), mat({ vertexColors: true, map: TEX.dirt, flatShading: false })]));
      })();
      // 路肩（2026-12-03）：路邊到岩壁之間補上地面，出口變亮時才不會看到空隙（岩漿湖那段是岩漿，不補）
      (function () {
        var W = CFG.lane * 1.5 + 1.0, pos = [], uv = [], col = [], idx = [], n = 0;
        for (var k = 0; k <= N; k++) {
          var s = k * STEP, z = zoneAt(s).id, c = zcol(s, 'wall').multiplyScalar(0.85), outer = z === 'lava' ? W : 9.2;
          [-1, 1].forEach(function (sd) {
            var a2 = FP[k].clone().addScaledVector(FR[k], sd * (W - 0.05)).addScaledVector(FU[k], 0.06), b2 = FP[k].clone().addScaledVector(FR[k], sd * outer).addScaledVector(FU[k], z === 'lava' ? 0.06 : -0.35);
            pos.push(a2.x, a2.y, a2.z, b2.x, b2.y, b2.z); uv.push(0, s / 4, 1.3, s / 4); col.push(c.r, c.g, c.b, c.r * 0.8, c.g * 0.8, c.b * 0.8);
          });
          if (k > 0) { var q0 = (k - 1) * 4, q1 = k * 4; idx.push(q0, q1, q0 + 1, q0 + 1, q1, q1 + 1); idx.push(q0 + 2, q0 + 3, q1 + 2, q0 + 3, q1 + 3, q1 + 2); }
        }
        scene.add(new T.Mesh(ribbon(pos, uv, col, idx), mat({ vertexColors: true, map: TEX.gravel, side: T.DoubleSide })));   // 2026-12-03 家長：路肩加碎石紋理
      })();

      // 洞穴岩壁（拱形斷面，岩漿湖區比較寬；出口區只留矮牆）
      var archH = function (z) { return z === 'lava' ? 0.9 : 1.2; }, archR = function (z) { return z === 'lava' ? 15 : z === 'garage' ? 7.5 : 7.8; };
      (function () {
        var M = 16, pos = [], uv = [], col = [], idx = [];
        for (var k = 0; k <= N; k++) {
          var s = k * STEP, z = zoneAt(s).id, f = s / L;
          var R = archR(z), H = archH(z);
          var open = z === 'exit' ? Math.min(1, (f - 0.87) / 0.03) : 0;
          var c = zcol(s, 'wall');
          for (var j = 0; j <= M; j++) {
            // 凹凸：大塊起伏（每 3 段、每 2 格一塊）＋中等起伏＋細碎；車庫是人工牆，起伏小（2026-12-03 家長：加強立體感）
            var big = z === 'garage' ? 0.25 : 2.4, mid = z === 'garage' ? 0.15 : 1.0;
            var ang = Math.PI * j / M, jit = (hash(Math.floor(k / 3) * 1.3, Math.floor(j / 2)) - 0.5) * big + (hash(Math.floor(k / 2) * 0.7, j) - 0.5) * mid + (hash(k, j * 2) - 0.5) * 0.25;
            var rr = R + jit, lx = -Math.cos(ang) * rr, ly = Math.sin(ang) * rr * H;
            if (open > 0 && (j <= 2 || j >= M - 2)) ly *= (1 - 0.75 * open) * plazaFlat(s, lx);   // 出口：路旁的矮岩脊壓低，看得到後面的村莊；廣場附近完全壓平
            var v = FP[k].clone().add(FR[k].clone().multiplyScalar(lx)).add(FU[k].clone().multiplyScalar(ly - 0.4));
            pos.push(v.x, v.y, v.z); uv.push(j / M * 5, s / 7);
            var d = (0.78 + hash(j, k * 1.3) * 0.3 - (ly > 6 ? 0.12 : 0)) * (j <= 1 || j >= M - 1 ? 0.72 : 1), cc = c.clone();   // 貼地的地方暗一點（假的環境光遮蔽）
            if (z === 'steam' && hash(j * 3, Math.floor(k / 3)) > 0.84) cc = new T.Color(0xd9c24c);   // 硫磺
            if (z === 'lava' && j <= 3 || z === 'lava' && j >= M - 3) cc = cc.lerp(new T.Color(0x8a3a1a), 0.35);   // 岩漿照亮的下緣
            if (z === 'exit') cc = cc.lerp(new T.Color(0x5a4a42), open);   // 出口：深色火山土
            col.push(cc.r * d, cc.g * d, cc.b * d);
          }
          var openPrev = k > 0 && zoneAt((k - 1) * STEP).id === 'exit' ? Math.min(1, ((k - 1) * STEP / L - 0.87) / 0.03) : 0;
          if (k > 0) for (var j2 = 0; j2 < M; j2++) {
            if (open >= 1 && openPrev >= 1 && j2 >= 2 && j2 < M - 2) continue;   // 出口：沒有天花板，看得到天空
            var a = (k - 1) * (M + 1) + j2, b = k * (M + 1) + j2; idx.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
        scene.add(new T.Mesh(ribbon(pos, uv, col, idx), mat({ vertexColors: true, map: TEX.wall, side: T.DoubleSide })));
        // 出口兩旁的地面：深色火山土＋一塊塊苔蘚（廣場附近壓平）
        var gp = [], gc = [], gi = [], n = 0, from = CFG.zones[3].to * L + 22;
        for (var s2 = from; s2 <= L + 40; s2 += 3) {
          var fr = frame(s2);
          [-1, 1].forEach(function (sd) {
            for (var q = 0; q <= 6; q++) {
              var lat = sd * (4.2 + q * q * 1.6), h = exitGround(s2, lat);   // 第一排貼齊路邊，不留縫
              var v = fr.p.clone().addScaledVector(fr.r, lat).addScaledVector(fr.u, h); gp.push(v.x, v.y, v.z);
              var moss = hash(Math.round(s2 / 6), q * 3 + sd) > 0.82 && q > 0 && plazaFlat(s2, lat) > 0.5;   // 苔蘚只是零星幾塊
              var gcol = new T.Color(q === 0 ? 0xb59a7a : moss ? 0x6e9a48 : 0x5c4c44).multiplyScalar(0.85 + hash(q, Math.round(s2)) * 0.25); gc.push(gcol.r, gcol.g, gcol.b);
            }
          });
          if (n > 0) [0, 1].forEach(function (side) {
            for (var q2 = 0; q2 < 6; q2++) {
              var a2 = (n - 1) * 14 + side * 7 + q2, b2 = n * 14 + side * 7 + q2;
              if (side === 0) gi.push(a2, a2 + 1, b2, a2 + 1, b2 + 1, b2); else gi.push(a2, b2, a2 + 1, a2 + 1, b2, b2 + 1);
            }
          });
          n++;
        }
        scene.add(new T.Mesh(ribbon(gp, null, gc, gi), mat({ vertexColors: true, side: T.DoubleSide })));
      })();

      // 岩漿湖：路兩旁會流動的岩漿（不受光照，自己發亮）
      var lavaTex = [TEX.lava, TEX.lava2];
      (function () {
        var from = zoneFrom('lava') * L, to = CFG.zones[2].to * L;
        var lm = new T.MeshBasicMaterial({ map: TEX.lava, side: T.DoubleSide }); disposables.push(lm);
        [-1, 1].forEach(function (side) {
          var pos = [], uv = [], idx = [], n = 0;
          for (var s = from - 5; s <= to + 5; s += 3) {
            var f = frame(s), a = f.p.clone().add(f.r.clone().multiplyScalar(side * 5.0)).add(f.u.clone().multiplyScalar(-0.9)), b = f.p.clone().add(f.r.clone().multiplyScalar(side * 9.5)).add(f.u.clone().multiplyScalar(-0.9));   // 太寬會在彎道內側蓋過路面
            pos.push(a.x, a.y, a.z, b.x, b.y, b.z); uv.push(0, s / 9, 1.2, s / 9);
            if (n > 0) { var q = (n - 1) * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
            n++;
          }
          scene.add(new T.Mesh(ribbon(pos, uv, null, idx), lm));
        });
      })();
      // 岩漿湖的火星（往上飄的小光點）
      var embers = null;
      (function () {
        var from = zoneFrom('lava') * L, to = CFG.zones[2].to * L, n = 260, pos = new Float32Array(n * 3), data = [];
        for (var i = 0; i < n; i++) data.push({ s: from + rnd() * (to - from), lat: (rnd() < 0.5 ? -1 : 1) * (5.5 + rnd() * 6), h: rnd() * 6, sp: 0.6 + rnd() * 1.2 });
        var g = geo(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3));
        var m = new T.PointsMaterial({ color: 0xffb040, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }); disposables.push(m);
        embers = { pts: new T.Points(g, m), data: data, pos: pos }; embers.pts.frustumCulled = false; scene.add(embers.pts);
      })();
      function updateEmbers(time) {
        if (quality < 2) { embers.pts.visible = false; return; }   // 中、低畫質不畫火星
        if (zoneAt(S.s).id !== 'lava' && Math.abs(S.s - (zoneFrom('lava') * L)) > 80 && Math.abs(S.s - CFG.zones[2].to * L) > 80) { embers.pts.visible = false; return; }
        embers.pts.visible = true;
        embers.data.forEach(function (e, i) { var h = (e.h + time * e.sp) % 6, p = at(e.s, e.lat, h - 0.8); embers.pos[i * 3] = p.x; embers.pos[i * 3 + 1] = p.y; embers.pos[i * 3 + 2] = p.z; });
        embers.pts.geometry.attributes.position.needsUpdate = true;
      }

      // ---- 各區域的裝飾（實例化，減少繪圖次數） ----
      function instances(g, m, list) {   // list: [{ s, lat, h, sx, sy, sz, rx, ry, rz }]
        var inst = new T.InstancedMesh(g, m, Math.max(1, list.length)), d = new T.Object3D();
        list.forEach(function (o, i) {
          d.position.copy(at(o.s, o.lat, o.h || 0)); orient(d, o.s); d.rotateX(o.rx || 0); d.rotateY(o.ry || 0); d.rotateZ(o.rz || 0);
          d.scale.set(o.sx || 1, o.sy || o.sx || 1, o.sz || o.sx || 1); d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
        });
        inst.count = list.length; scene.add(inst); return inst;
      }
      var loaderInst = null; function loader0() { return loaderInst || (loaderInst = new T.TextureLoader()); }
      var farVolcano = null;
      var campfire = null, decor = [], glowAt = [];   // decor：低畫質時隱藏的裝飾；glowAt：[s, lat, h, 顏色, 大小] 柔光點
      var glowTex = null;
      function glowMat(color) {   // 柔和的發光（加法混合的光暈）
        if (!glowTex) glowTex = canvasTex(64, function (c, n) { var g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, n, n); });
        var m = new T.SpriteMaterial({ map: glowTex, color: color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.75 }); disposables.push(m); return m;
      }
      function M_SMOKE() { var m = new T.SpriteMaterial({ map: TEX.puff, color: 0xbdb6b0, transparent: true, opacity: 0.5, depthWrite: false }); disposables.push(m); return m; }
      function ceilingAt(z, lat) { var R = archR(z), H = archH(z), c = Math.max(-1, Math.min(1, -lat / R)); return Math.sin(Math.acos(c)) * R * H - 0.4; }
      (function () {
        var Lg = zoneFrom('cave') * L, rocks = [], spikes = [], columns = [], crystals = [], bushes = [];
        // 路旁碎石（洞穴、蒸氣隧道、出口）
        for (var i = 0; i < L / 5; i++) {
          var s = i * 5 + 2, z = zoneAt(s).id; if (z === 'lava' || s < Lg) continue;
          [-1, 1].forEach(function (sd) { var sc = 0.45 + hash(i, sd) * 1.0; rocks.push({ s: s + hash(sd, i) * 3, lat: sd * (CFG.lane * 1.5 + 1.5 + hash(i, sd * 2) * 1.6), h: 0.1, sx: sc, sy: sc * 0.7, sz: sc, rx: hash(i, 2) * 3, ry: hash(i, 3) * 3 }); });
        }
        instances(geo(new T.DodecahedronGeometry(0.6, 0)), mat({ color: 0x4d413c }), rocks);
        // 鐘乳石（洞穴、蒸氣隧道的天花板往下長）
        for (var k = 0; k < L / 4; k++) {
          var s2 = k * 4 + hash(k, 5) * 3, z2 = zoneAt(s2).id; if (z2 !== 'cave' && z2 !== 'steam') continue;
          if (hash(k, 6) < (z2 === 'cave' ? 0.25 : 0.55)) continue;
          var lat = (hash(k, 7) - 0.5) * 10, len = 0.8 + hash(k, 8) * 1.8;
          spikes.push({ s: s2, lat: lat, h: ceilingAt(z2, lat) - len / 2 + 0.2, sx: 0.5 + hash(k, 9) * 0.5, sy: len, rx: Math.PI });
        }
        decor.push(instances(geo(new T.ConeGeometry(0.45, 1, 6)), mat({ color: 0x5f4d45 }), spikes));
        // 岩漿湖的玄武岩柱（六角柱，一半泡在岩漿裡）
        for (var m = 0; m < 90; m++) {
          var s3 = zoneFrom('lava') * L + 4 + m * ((CFG.zones[2].to - zoneFrom('lava')) * L - 8) / 90, sd3 = hash(m, 1) < 0.5 ? -1 : 1;
          columns.push({ s: s3, lat: sd3 * (5.6 + hash(m, 2) * 3.4), h: -0.9, sx: 0.6 + hash(m, 3) * 0.6, sy: 0.6 + hash(m, 4) * 2.4, ry: hash(m, 5) * 3 });
        }
        instances(geo(new T.CylinderGeometry(0.7, 0.85, 1, 6).translate(0, 0.5, 0)), mat({ color: 0x2e2624 }), columns);
        // 蒸氣隧道的硫磺結晶
        for (var c = 0; c < 70; c++) {
          var s4 = zoneFrom('steam') * L + 5 + c * ((CFG.zones[3].to - zoneFrom('steam')) * L - 10) / 70, sd4 = hash(c, 11) < 0.5 ? -1 : 1;
          crystals.push({ s: s4, lat: sd4 * (5.4 + hash(c, 12) * 1.4), h: 0.2, sx: 0.35 + hash(c, 13) * 0.4, sy: 0.6 + hash(c, 14) * 0.9, rz: (hash(c, 15) - 0.5) * 0.8 });
        }
        decor.push(instances(geo(new T.OctahedronGeometry(0.6, 0)), mat({ color: 0xf2d64a, emissive: 0x6a5a10, emissiveIntensity: 0.5 }), crystals));
        // 出口：綠色灌木
        for (var b = 0; b < 46; b++) {
          var s5 = CFG.zones[3].to * L + 18 + b * 2.6, sd5 = b % 2 ? -1 : 1;
          var bl = sd5 * (CFG.lane * 1.5 + 1.8 + hash(b, 21) * 3); if (plazaFlat(s5, bl) < 1) continue;
          bushes.push({ s: Math.min(L + 20, s5), lat: bl, h: exitGround(s5, bl) + 0.3, sx: 0.6 + hash(b, 22) * 0.7, sy: 0.45 });   // 苔蘚團
        }
        instances(geo(new T.IcosahedronGeometry(0.9, 1)), mat({ color: 0x6fa34a }), bushes);
        // 出口：玄武岩大石塊（部分有岩漿光的裂縫），避開廣場
        var boulders = [], glows = [];
        for (var bo = 0; bo < 60; bo++) {
          var sb = CFG.zones[3].to * L + 25 + hash(bo, 31) * (L + 40 - CFG.zones[3].to * L - 25), lb = (hash(bo, 32) < 0.5 ? -1 : 1) * (6.5 + hash(bo, 33) * 18);
          if (plazaFlat(sb, lb) < 1) continue;
          var sc2 = 0.8 + hash(bo, 34) * 1.4; boulders.push({ s: sb, lat: lb, h: exitGround(sb, lb) + sc2 * 0.4, sx: sc2, sy: sc2 * 0.75, ry: hash(bo, 35) * 3 });
          if (hash(bo, 36) > 0.7) glows.push({ s: sb + 0.3, lat: lb + (lb > 0 ? -sc2 * 0.6 : sc2 * 0.6), h: exitGround(sb, lb) + 0.15, sx: sc2 * 0.35 });
        }
        instances(geo(new T.DodecahedronGeometry(0.9, 0)), mat({ color: 0x4a3c38, map: TEX.rockObj }), boulders);
        instances(geo(new T.DodecahedronGeometry(0.9, 0)), mat({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1.4 }), glows);
        // 車庫：鋼架拱門（警示條紋柱）、管線、燈條、木箱
        var postM = mat({ map: TEX.hazard, flatShading: false }), beamM = mat({ color: 0x55606c, metalness: 0.2, roughness: 0.6 }), posts = [], beams = [];
        for (var g2 = 8; g2 < Lg; g2 += 10) { [-1, 1].forEach(function (sd) { posts.push({ s: g2, lat: sd * 5.4, h: 2.6 }); }); beams.push({ s: g2, lat: 0, h: 5.9 }); }
        instances(geo(new T.BoxGeometry(0.45, 5.2, 0.45)), postM, posts);
        instances(geo(new T.BoxGeometry(11.2, 0.45, 0.5)), beamM, beams);
        var pipes = [];
        for (var p2 = 0; p2 < Lg + 10; p2 += 6) [-1, 1].forEach(function (sd) { pipes.push({ s: p2 + 3, lat: sd * 6.4, h: 2.3, rx: Math.PI / 2 }); pipes.push({ s: p2 + 3, lat: sd * 6.6, h: 3.1, rx: Math.PI / 2, sx: 0.7, sz: 0.7 }); });
        instances(geo(new T.CylinderGeometry(0.22, 0.22, 6.05, 8)), mat({ color: 0xd8742e, roughness: 0.6 }), pipes);
        var lightM = mat({ color: 0xfff2c0, emissive: 0xffe08a, emissiveIntensity: 1.3 }), lamps = [];
        for (var l2 = 6; l2 < Lg; l2 += 9) [-1, 1].forEach(function (sd) { lamps.push({ s: l2, lat: sd * 4.2, h: 5.5 }); });
        instances(geo(new T.BoxGeometry(0.3, 0.2, 2.2)), lightM, lamps);
        lamps.forEach(function (o) { glowAt.push([o.s, o.lat, o.h - 0.3, 0xffe4a0, 3]); });
        var crates = [[12, -5.2], [13.6, -5.0], [30, 5.3], [52, -5.3], [70, 5.2], [71.2, 4.6]].map(function (c2) { return { s: c2[0], lat: c2[1], h: 0.65, ry: hash(c2[0], 1) }; });
        instances(geo(new T.BoxGeometry(1.3, 1.3, 1.3)), mat({ color: 0xb07a40 }), crates);
        // 洞穴裡的暖色燈籠（發光的小方塊，沿岩壁）
        var lanterns = [];
        for (var t2 = Lg + 10; t2 < CFG.zones[3].to * L; t2 += 22) { var sd6 = (t2 / 22) % 2 < 1 ? -1 : 1; if (zoneAt(t2).id !== 'lava') lanterns.push({ s: t2, lat: sd6 * 6.2, h: 2.6 }); }
        instances(geo(new T.BoxGeometry(0.35, 0.5, 0.35)), mat({ color: 0xffb648, emissive: 0xff9a2a, emissiveIntensity: 1.6 }), lanterns);
        lanterns.forEach(function (o) { glowAt.push([o.s, o.lat, o.h, 0xffa040, 2.6]); });
        // 出口：白牆橘屋頂的村莊、遠方冒煙的火山、海
        var wallM = mat({ color: 0xfff8ee, emissive: 0x2a2620, emissiveIntensity: 0.6, flatShading: false }), roofM = mat({ color: 0xea7a3a }), doorM = mat({ color: 0x3f86c4 }),
          baseM = mat({ color: 0x4a3c38, map: TEX.rockObj }), winM2 = mat({ color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: 1.3 }), chimM = mat({ color: 0xfff8ee, flatShading: false });
        var houseG = geo(new T.BoxGeometry(3.4, 2.6, 3)), roofG = geo(new T.ConeGeometry(2.75, 1.4, 4)), doorG = geo(new T.BoxGeometry(0.8, 1.3, 0.1)),
          baseG = geo(new T.BoxGeometry(4.2, 0.8, 3.8)), winG = geo(new T.BoxGeometry(0.6, 0.6, 0.08)), chimG = geo(new T.BoxGeometry(0.5, 0.9, 0.5));
        function groundH(s, lat) { return exitGround(s, lat) + 0.35; }   // 房子底下的地面高度（廣場附近是平的）
        var PS = PLAZA_S;
        [[L - 36, -8.6], [L - 24, 9], [L - 12, -9.2], [L - 30, 15], [L - 18, -16],
          [PS - 9, -13.5], [PS - 9, 13.5], [PS + 3, -14.5], [PS + 3, 14.5], [PS + 12, -9.5], [PS + 12, 9.5], [PS + 16, 0], [PS + 10, -19], [PS + 9, 20]].forEach(function (h, hi) {
          // 2026-12-03 家長：白牆橘屋頂、藍門、亮著的窗，坐在玄武岩石台上；圍著廣場一圈
          var s = h[0], g0 = groundH(s, h[1]), hs = new T.Group(); hs.position.copy(at(s, h[1], g0)); orient(hs, s);
          var toCenter = Math.atan2(-h[1], PS - s);   // 面向廣場或道路
          hs.rotateY(s > PS - 12 ? toCenter : hash(h[0], 2) * 0.6); scene.add(hs);
          var base = new T.Mesh(baseG, baseM); base.position.y = 0.0; hs.add(base);
          var b2 = new T.Mesh(houseG, wallM); b2.position.y = 1.7; hs.add(b2);
          var r = new T.Mesh(roofG, roofM); r.position.y = 3.7; r.rotation.y = Math.PI / 4; hs.add(r);
          var dr = new T.Mesh(doorG, doorM); dr.position.set(-0.6, 1.05, 1.52); hs.add(dr);
          var wn = new T.Mesh(winG, winM2); wn.position.set(0.8, 1.9, 1.52); hs.add(wn);
          if (hi % 3 === 0) { var ch = new T.Mesh(chimG, chimM); ch.position.set(1.0, 4.0, -0.6); hs.add(ch); }
        });
        // 道路盡頭：村莊中心的團結火堆廣場（2026-12-03 家長；呼應港口村第 8、10 格的團結火堆）
        var plaza = new T.Group(); plaza.position.copy(at(PS, 0, 0.04)); orient(plaza, PS); scene.add(plaza);
        var stoneM = mat({ color: 0xd2b48e, map: TEX.plaza, flatShading: false });
        var floor = new T.Mesh(geo(new T.CylinderGeometry(PLAZA_R, PLAZA_R + 0.4, 0.14, 36)), stoneM); plaza.add(floor);   // 平的石板廣場
        var lpM = mat({ color: 0x6a5c54 }), lgM2 = mat({ color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: 1.6 });
        [0.9, 2.3, 3.9, 5.4].forEach(function (a4) {   // 廣場邊的石燈籠
          var post = new T.Mesh(geo(new T.BoxGeometry(0.45, 1.2, 0.45)), lpM); post.position.set(Math.cos(a4) * 9, 0.6, Math.sin(a4) * 9); plaza.add(post);
          var lt = new T.Mesh(geo(new T.BoxGeometry(0.55, 0.5, 0.55)), lgM2); lt.position.set(Math.cos(a4) * 9, 1.45, Math.sin(a4) * 9); plaza.add(lt);
          var lgw = new T.Sprite(glowMat(0xffc060)); lgw.scale.setScalar(2.6); lgw.position.copy(lt.position); plaza.add(lgw);
          var cap = new T.Mesh(geo(new T.ConeGeometry(0.5, 0.35, 4)), lpM); cap.position.set(Math.cos(a4) * 9, 1.85, Math.sin(a4) * 9); cap.rotation.y = Math.PI / 4; plaza.add(cap);
        });
        var pitM = mat({ color: 0x6a5f58 }), pitG = geo(new T.DodecahedronGeometry(0.42, 0));
        for (var ps = 0; ps < 12; ps++) { var a2 = ps / 12 * Math.PI * 2, st = new T.Mesh(pitG, pitM); st.position.set(Math.cos(a2) * 1.5, 0.28, Math.sin(a2) * 1.5); st.rotation.y = a2; plaza.add(st); }
        var logM = mat({ color: 0x7a4a26 }), logG = geo(new T.CylinderGeometry(0.16, 0.16, 1.9, 7));
        for (var lg2 = 0; lg2 < 4; lg2++) { var lgm = new T.Mesh(logG, logM); lgm.rotation.z = Math.PI / 2 - 0.35; lgm.rotation.y = lg2 * Math.PI / 4; lgm.position.y = 0.45; plaza.add(lgm); }
        var flames = [[0xff6a1a, 1.1, 2.0], [0xffa030, 0.8, 1.6], [0xffe070, 0.45, 1.1]].map(function (f, i) {
          var fm = new T.Mesh(geo(new T.ConeGeometry(f[1], f[2], 7)), new T.MeshBasicMaterial({ color: f[0], transparent: true, opacity: 0.92 })); disposables.push(fm.material);
          fm.position.y = 0.6 + f[2] / 2; plaza.add(fm); return fm;
        });
        var glowM = new T.SpriteMaterial({ map: TEX.puff, color: 0xff9a40, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }); disposables.push(glowM);
        var glow = new T.Sprite(glowM); glow.scale.setScalar(6); glow.position.y = 1.4; plaza.add(glow);
        var fireSmoke = []; for (var fs2 = 0; fs2 < 4; fs2++) { var sp3 = new T.Sprite(M_SMOKE()); sp3.position.y = 3; plaza.add(sp3); fireSmoke.push(sp3); }
        var fireLight = new T.PointLight(0xff8a30, 2.2, 22, 1.4); fireLight.position.y = 2; plaza.add(fireLight);
        var benchM = mat({ color: 0x9a6a3c }), seatG = geo(new T.BoxGeometry(2.4, 0.16, 0.6)), legG2 = geo(new T.BoxGeometry(0.14, 0.45, 0.5));
        [0.6, 2.2, 3.8, 5.4].forEach(function (a3) {   // 圍著火堆的四張長椅（留出車子來的方向）
          var b3 = new T.Group(); b3.position.set(Math.cos(a3) * 4.2, 0, Math.sin(a3) * 4.2); b3.rotation.y = -a3 + Math.PI / 2;
          var seat = new T.Mesh(seatG, benchM); seat.position.y = 0.5; b3.add(seat);
          [-1, 1].forEach(function (sd) { var lgx = new T.Mesh(legG2, benchM); lgx.position.set(sd * 1.0, 0.22, 0); b3.add(lgx); });
          plaza.add(b3);
        });
        campfire = { flames: flames, glow: glow, smoke: fireSmoke, light: fireLight };
        var fe = frame(L - 1);
        var sea = new T.Mesh(geo(new T.PlaneGeometry(500, 220)), mat({ color: 0x3f9fd8, emissive: 0x1a5a80, emissiveIntensity: 0.35, flatShading: false }));
        sea.position.copy(at(L - 1, 0, -2.5)).add(fe.t.clone().multiplyScalar(140)); sea.rotation.x = -Math.PI / 2; scene.add(sea);
        var volcano = new T.Mesh(geo(new T.ConeGeometry(70, 60, 9, 1, true)), mat({ color: 0x5a4a44 }));
        volcano.position.copy(at(L - 1, -110, 24)).add(fe.t.clone().multiplyScalar(60)); scene.add(volcano);
        farVolcano = new T.Group(); scene.remove(volcano); farVolcano.add(volcano); scene.add(farVolcano);
        var smokeM = new T.SpriteMaterial({ map: TEX.puff, color: 0x777070, transparent: true, opacity: 0.7, depthWrite: false }); disposables.push(smokeM);
        for (var sm = 0; sm < 5; sm++) { var sp = new T.Sprite(smokeM); sp.scale.setScalar(18 + sm * 6); sp.position.copy(volcano.position).add(new T.Vector3(sm * 4, 34 + sm * 9, 0)); farVolcano.add(sp); }
      })();

      // ---- 障礙物 ----
      var obs = [];
      var G = {
        rock: geo(new T.DodecahedronGeometry(1.15, 0)), rockS: geo(new T.DodecahedronGeometry(0.6, 0)),
        board: geo(new T.BoxGeometry(2.1, 0.42, 0.14)), leg: geo(new T.BoxGeometry(0.14, 0.95, 0.14)), lamp: geo(new T.SphereGeometry(0.13, 8, 6)),
        slab: geo(new T.BoxGeometry(2.0, 0.06, 1)), rim: geo(new T.DodecahedronGeometry(0.28, 0)),
        vent: geo(new T.CylinderGeometry(0.9, 1.15, 0.3, 9)), ventHole: geo(new T.CylinderGeometry(0.55, 0.55, 0.32, 9)),
        puff: geo(new T.IcosahedronGeometry(0.45, 0)), shield: geo(new T.SphereGeometry(2.3, 24, 16))
      };
      var M = {
        rock: mat({ color: 0x3d3432, map: TEX.rockObj }), rockLight: mat({ color: 0x5b4d47, map: TEX.rockObj }),
        board: mat({ map: TEX.stripe, flatShading: false }), leg: mat({ color: 0x4a4440 }), lamp: mat({ color: 0xffa040, emissive: 0xff8a20, emissiveIntensity: 1.8 }),
        crack: mat({ color: 0x120a08 }), crackGlow: mat({ color: 0xff7a2a, emissive: 0xff5a10, emissiveIntensity: 1.3 }), rim: mat({ color: 0x3a302c }),
        lava: new T.MeshBasicMaterial({ map: TEX.lava2 }), vent: mat({ color: 0xc9b23a, map: TEX.rockObj }), ventHole: mat({ color: 0x1a1410 }),
        puff: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }),
        steamSp: new T.SpriteMaterial({ map: TEX.puff, transparent: true, opacity: 0.9, depthWrite: false })
      };
      disposables.push(M.lava, M.puff, M.steamSp);
      course.items.forEach(function (it) {
        var g = new T.Group(), lat = it.lane * CFG.lane;
        if (it.k === 'rock') {   // 大岩石：一大兩小、深淺兩色
          var r = new T.Mesh(G.rock, M.rock); r.scale.set(1, 1.5, 0.95); r.position.y = 1.15; r.rotation.set(hash(it.s, 1), hash(it.s, 2) * 3, 0); g.add(r);
          var r2 = new T.Mesh(G.rockS, M.rockLight); r2.position.set(0.75, 0.35, 0.4); r2.rotation.y = hash(it.s, 3) * 3; g.add(r2);
          var r3 = new T.Mesh(G.rockS, M.rock); r3.scale.setScalar(0.7); r3.position.set(-0.8, 0.25, -0.3); g.add(r3);
        } else if (it.k === 'fence') {   // 施工柵欄：橘白斜紋板＋閃燈
          [-0.85, 0.85].forEach(function (x) { [-0.18, 0.18].forEach(function (zz) { var lg = new T.Mesh(G.leg, M.leg); lg.position.set(x, 0.45, zz); lg.rotation.x = zz > 0 ? -0.25 : 0.25; g.add(lg); }); });
          var bd = new T.Mesh(G.board, M.board); bd.position.y = 0.62; g.add(bd);
          var lp = new T.Mesh(G.lamp, M.lamp); lp.position.set(-0.85, 0.95, 0); g.add(lp); it.lamp = lp;
        } else if (it.k === 'crack' || it.k === 'lava') {
          var sl = new T.Mesh(G.slab, it.k === 'lava' ? M.lava : M.crack); sl.scale.z = it.len; sl.position.z = -it.len / 2; sl.position.y = 0.04; g.add(sl);
          if (it.k === 'crack') { var gl = new T.Mesh(G.slab, M.crackGlow); gl.scale.set(0.3, 1, it.len * 0.85); gl.position.set((hash(it.s, 4) - 0.5) * 0.4, 0.06, -it.len / 2); gl.rotation.y = (hash(it.s, 5) - 0.5) * 0.3; g.add(gl); }
          for (var e = 0; e < 6; e++) { var rm = new T.Mesh(G.rim, M.rim); var side = e % 2 ? 1 : -1; rm.position.set(side * (0.95 + hash(it.s, e) * 0.15), 0.12, -it.len * (e >> 1) / 2.2 - 0.2); rm.scale.setScalar(0.8 + hash(e, it.s) * 0.6); g.add(rm); }
        } else if (it.k === 'steam') {   // 蒸氣噴口：硫磺色的口＋白煙
          g.add(new T.Mesh(G.vent, M.vent)); var hole = new T.Mesh(G.ventHole, M.ventHole); hole.position.y = 0.02; g.add(hole);
          var col = new T.Group(); col.visible = false; g.add(col);
          for (var cc = 0; cc < 7; cc++) { var sp2 = new T.Sprite(M.steamSp.clone()); disposables.push(sp2.material); sp2.position.y = 0.5 + cc * 0.65; sp2.scale.setScalar(1.6 + cc * 0.25); col.add(sp2); }
          var puffs = []; for (var q = 0; q < 4; q++) { var pf = new T.Sprite(M.steamSp); pf.visible = false; pf.scale.setScalar(0.9); g.add(pf); puffs.push(pf); }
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

      // ---- 引路標記：半透明、微發光、在地上旋轉的光圈（實例化，只更新車子附近的） ----
      var guides = (course.guides || []).map(function (g) { return Object.assign({ got: false }, g); });
      var guideMesh = null;
      if (guides.length) {
        var gTex = canvasTex(128, function (c, n) {
          var g = c.createRadialGradient(n / 2, n / 2, 8, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(120,255,230,.55)'); g.addColorStop(0.55, 'rgba(60,230,200,.35)'); g.addColorStop(1, 'rgba(60,230,200,0)');
          c.fillStyle = g; c.fillRect(0, 0, n, n);
          c.strokeStyle = 'rgba(120,255,225,.95)'; c.lineWidth = 7; c.beginPath(); c.arc(n / 2, n / 2, n * 0.33, 0, Math.PI * 2); c.stroke();
          c.fillStyle = 'rgba(170,255,240,.95)'; c.beginPath(); c.moveTo(n / 2, n * 0.3); c.lineTo(n * 0.62, n / 2); c.lineTo(n / 2, n * 0.7); c.lineTo(n * 0.38, n / 2); c.closePath(); c.fill();   // 中間一顆菱形
        });
        var gMat = new T.MeshBasicMaterial({ map: gTex, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false }); disposables.push(gMat);
        guideMesh = new T.InstancedMesh(geo(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2)), gMat, guides.length);
        guideMesh.frustumCulled = false; scene.add(guideMesh);
      }
      var gDummy = new T.Object3D(), guideFrom = 0;
      function setGuide(i, time, hide) {
        var g = guides[i];
        gDummy.position.copy(at(g.s, g.lat, g.h + Math.sin(time * 3 + g.s) * 0.06)); orient(gDummy, g.s); gDummy.rotateY(time * 2.2 + g.s * 0.3);
        gDummy.scale.setScalar(hide || g.got ? 0.0001 : 1 + Math.sin(time * 4 + g.s) * 0.06); gDummy.updateMatrix(); guideMesh.setMatrixAt(i, gDummy.matrix);
      }
      if (guideMesh) for (var gi0 = 0; gi0 < guides.length; gi0++) setGuide(gi0, 0, guides[gi0].s > 100);   // 一開始只顯示前 100 公尺，其餘先藏起來
      function updateGuides(time) {   // 只更新車子附近（後 12 公尺到前 90 公尺）
        if (!guideMesh) return;
        while (guideFrom < guides.length && guides[guideFrom].s < S.s - 12) { setGuide(guideFrom, time, true); guideFrom++; }
        for (var i = guideFrom; i < guides.length && guides[i].s < S.s + 90; i++) setGuide(i, time, false);
        guideMesh.instanceMatrix.needsUpdate = true;
      }
      var guideStreak = 0, guideLast = -9;

      // ---- 星星、寶箱（App 現有的 2D 圖，做成會浮動的看板） ----
      var loader = loader0();
      function sprite(src, size) {
        var tex = loader.load(src); tex.colorSpace = T.SRGBColorSpace; disposables.push(tex);
        var m = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }); disposables.push(m);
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
        var m = new T.SpriteMaterial({ map: powerTex[kind], transparent: true, depthWrite: false, toneMapped: false }); disposables.push(m);
        var sp = new T.Sprite(m); sp.scale.set(1.6, 1.6, 1); return sp;
      }
      var powers = (course.powers || []).map(function (pw) { var sp = powerSprite(pw.kind); sp.position.copy(at(pw.s, pw.lane * CFG.lane, 1.0)); scene.add(sp); return Object.assign({ sp: sp, got: false }, pw); });
      var chest = course.chest ? Object.assign({ sp: sprite(chestImg, 2.0), state: 'idle' }, course.chest) : null;
      if (chest) { chest.sp.position.copy(at(chest.s, chest.lane * CFG.lane, chest.h)); scene.add(chest.sp); }

      // ---- 車子（圓潤的黏土風全封閉越野車：橘色車身、奶油色車頂、深色車窗） ----
      function roundedBox(w, h, d, r, seg) {   // 圓角方塊：把方塊頂點推成圓角
        var g = new T.BoxGeometry(w, h, d, seg || 4, seg || 4, seg || 4), p = g.attributes.position, v = new T.Vector3(), c = new T.Vector3();
        var hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
        for (var i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i); c.set(Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z)));
          v.sub(c).normalize().multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals(); return geo(g);
      }
      var car = new T.Group(), body = new T.Group(); car.add(body);
      (function () {
        function sm(o) { return mat(Object.assign({ flatShading: false, roughness: 0.75 }, o)); }   // 車子用平滑的黏土質感
        var bodyM = sm({ color: 0xf0652c, roughness: 0.42 }), creamM = sm({ color: 0xfff0d8, roughness: 0.55 }), winM = sm({ color: 0x1c2534, roughness: 0.35, metalness: 0.1 }),
          darkM = sm({ color: 0x3a3836 }), tireM = sm({ color: 0x24201e, roughness: 0.95 }), hubM = sm({ color: 0xffb347 }),
          tl = sm({ color: 0xff3a2a, emissive: 0xff2010, emissiveIntensity: 1.6 }), hl = sm({ color: 0xfff6d0, emissive: 0xffeaa0, emissiveIntensity: 1.6 });
        var add = function (g, m, x, y, z) { var o = new T.Mesh(g, m); o.position.set(x, y, z); body.add(o); return o; };
        add(roundedBox(2.0, 0.85, 3.3, 0.32), bodyM, 0, 0.98, 0);                 // 下車身
        add(roundedBox(1.8, 0.82, 2.1, 0.34), creamM, 0, 1.75, 0.18);             // 車頂
        add(roundedBox(1.86, 0.44, 1.7, 0.2), winM, 0, 1.8, 0.18);               // 側窗（一圈）
        add(roundedBox(1.36, 0.42, 0.12, 0.08), winM, 0, 1.82, 1.25);            // 後窗
        add(roundedBox(1.5, 0.4, 0.12, 0.08), winM, 0, 1.84, -0.88);             // 擋風玻璃
        add(roundedBox(2.14, 0.32, 0.38, 0.14), darkM, 0, 0.66, 1.62);           // 後保險桿
        add(roundedBox(2.14, 0.32, 0.38, 0.14), darkM, 0, 0.66, -1.62);          // 前保險桿
        [[-1, 1.05], [1, 1.05], [-1, -1.05], [1, -1.05]].forEach(function (w) { add(roundedBox(0.42, 0.24, 1.3, 0.1), darkM, w[0] * 1.0, 1.3, w[1]); });   // 輪拱
        var lightG = geo(new T.CylinderGeometry(0.15, 0.15, 0.08, 14)).rotateX(Math.PI / 2);
        [-0.68, 0.68].forEach(function (x) { add(lightG, tl, x, 1.08, 1.66); add(lightG, hl, x, 1.08, -1.66); });
        var spare = add(geo(new T.CylinderGeometry(0.46, 0.46, 0.28, 18)).rotateX(Math.PI / 2), tireM, 0, 1.25, 1.8);   // 後面的備胎
        add(geo(new T.CylinderGeometry(0.3, 0.3, 0.3, 18)).rotateX(Math.PI / 2), hubM, 0, 1.25, 1.82);
        // 車頂架＋燈條、天線小旗、排氣管
        [-0.7, 0.7].forEach(function (x) { add(roundedBox(0.1, 0.1, 1.7, 0.04), darkM, x, 2.22, 0.2); });
        add(roundedBox(1.5, 0.16, 0.2, 0.06), darkM, 0, 2.28, -0.55);
        var barLight = geo(new T.CylinderGeometry(0.08, 0.08, 0.06, 10)).rotateX(Math.PI / 2);
        [-0.5, -0.17, 0.17, 0.5].forEach(function (x) { add(barLight, hl, x, 2.28, -0.67); });
        add(geo(new T.CylinderGeometry(0.025, 0.025, 1.2, 6)), darkM, -0.75, 2.6, 1.0);
        var flagG = new T.BufferGeometry(); flagG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, -0.3, 0, -0.45, -0.15, 0], 3)); flagG.computeVertexNormals(); geo(flagG);
        var flag = add(flagG, sm({ color: 0xffc23a, side: T.DoubleSide }), -0.75, 3.18, 1.0); flag.rotation.y = Math.PI / 2; car.flag = flag;
        add(geo(new T.CylinderGeometry(0.08, 0.08, 0.35, 8)).rotateX(Math.PI / 2), darkM, 0.7, 0.55, 1.78);
        car.wheels = [];
        var wg = geo(new T.CylinderGeometry(0.56, 0.56, 0.52, 20)), hg = geo(new T.CylinderGeometry(0.26, 0.26, 0.54, 12)), tread = geo(new T.BoxGeometry(0.54, 0.1, 0.16));
        [[-1.02, 1.05], [1.02, 1.05], [-1.02, -1.05], [1.02, -1.05]].forEach(function (w) {
          var holder = new T.Group(); holder.position.set(w[0], 0.56, w[1]);
          var spin = new T.Group(); var tire = new T.Mesh(wg, tireM); tire.rotation.z = Math.PI / 2; spin.add(tire);
          var hub = new T.Mesh(hg, hubM); hub.rotation.z = Math.PI / 2; spin.add(hub);
          for (var k = 0; k < 8; k++) { var tr = new T.Mesh(tread, tireM); var a = k / 8 * Math.PI * 2; tr.position.set(0, Math.cos(a) * 0.56, Math.sin(a) * 0.56); tr.rotation.x = -a; spin.add(tr); }   // 越野胎紋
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
      // ---- 精修（2026-12-03）：燈的柔光、出口的漸層天空、車子影子、揚塵 ----
      var glows = new T.Group(); scene.add(glows);
      glowAt.forEach(function (g) { var sp = new T.Sprite(glowMat(g[3])); sp.scale.setScalar(g[4]); sp.position.copy(at(g[0], g[1], g[2])); glows.add(sp); });
      obs.forEach(function (o) { if (o.k === 'lava' || o.k === 'crack') { var sp = new T.Sprite(glowMat(0xff7a2a)); sp.scale.set(2.4, 1.2, 1); sp.material.opacity = 0.5; sp.position.copy(at(o.s + o.len / 2, o.lane * CFG.lane, 0.3)); glows.add(sp); } });
      var sky = (function () {
        var g = geo(new T.SphereGeometry(230, 24, 12)), c = [], p = g.attributes.position, top = new T.Color(TEX_ART.sky ? 0x4a90d0 : 0x5aa8ea), hor = new T.Color(0xd4ecff);   // 有天空背景圖時，天頂顏色配合背景圖上緣
        for (var i = 0; i < p.count; i++) { var k = Math.max(0, Math.min(1, p.getY(i) / 120)); var cc = hor.clone().lerp(top, Math.pow(k, 0.7)); c.push(cc.r, cc.g, cc.b); }
        g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
        var m = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }); disposables.push(m);
        var mesh = new T.Mesh(g, m); mesh.visible = false; mesh.renderOrder = -2; scene.add(mesh); return mesh;
      })();
      // 出口的天空：程式畫的卡通白雲；美術天空背景（TEX_ART.sky）到了就掛在村莊後方
      var EXIT_MOUTH = CFG.zones[3].to * L + 18;
      function exitK(s) { var a = CFG.zones[3].to * L - 50, b = EXIT_MOUTH + 10, t = Math.max(0, Math.min(1, (s - a) / (b - a))); return t * t * (3 - 2 * t); }
      var tunnelLight = new T.Sprite(glowMat(0xfff6e0)); tunnelLight.scale.set(18, 12, 1); tunnelLight.position.copy(at(EXIT_MOUTH + 6, 0, 3.5)); tunnelLight.material.fog = false; tunnelLight.visible = false; scene.add(tunnelLight);
      var cloudTex = canvasTex(128, function (c, n) {
        c.fillStyle = 'rgba(255,255,255,.96)';
        [[40, 74, 26], [64, 62, 32], [90, 72, 24], [52, 84, 22], [80, 86, 22]].forEach(function (b) { c.beginPath(); c.arc(b[0], b[1], b[2], 0, Math.PI * 2); c.fill(); });
        c.fillStyle = 'rgba(210,225,240,.55)'; c.fillRect(22, 92, 88, 8);
      });
      var clouds = new T.Group(); clouds.visible = false; scene.add(clouds);
      (function () {
        var fe2 = frame(L - 1);
        for (var ci = 0; ci < 9; ci++) {
          var cm = new T.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0.95 }); disposables.push(cm);
          var cs = new T.Sprite(cm); var w = 26 + hash(ci, 41) * 22; cs.scale.set(w, w * 0.55, 1);
          cs.position.copy(at(L - 1, (ci - 4) * 36 + (hash(ci, 42) - 0.5) * 14, 38 + hash(ci, 43) * 34)).addScaledVector(fe2.t, 150 + hash(ci, 44) * 60);
          clouds.add(cs);
        }
      })();
      var backdrop = null;
      if (TEX_ART.sky) {   // 美術天空背景：一段圓弧形的大看板，面向道路盡頭
        var bt = loader0().load(TEX_ART.sky); bt.colorSpace = T.SRGBColorSpace; disposables.push(bt);
        var bm = new T.MeshBasicMaterial({ map: bt, transparent: true, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }); disposables.push(bm);
        // 弧長 210×2π/3≈440、圖 2048×394 → 高約 85；下緣（海）放在海面高度附近
        backdrop = new T.Mesh(geo(new T.CylinderGeometry(210, 210, 85, 32, 1, true, -Math.PI / 3, Math.PI * 2 / 3)), bm);
        var fe3 = frame(L - 1); backdrop.position.copy(at(L - 1, 0, 39)); backdrop.lookAt(backdrop.position.clone().add(fe3.t)); backdrop.visible = false; backdrop.renderOrder = -1; scene.add(backdrop);
        bm.map.wrapS = T.RepeatWrapping; bm.map.repeat.x = -1;   // 從圓弧內側看，左右翻回來（火山在左邊）
        if (farVolcano) farVolcano.visible = false;   // 背景圖已經有火山
      }
      if (backdrop) clouds.children.forEach(function (c) { c.visible = false; });   // 背景圖已經有雲
      if (false) {
      }
      var shadowTex = canvasTex(64, function (c, n) { var g = c.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, n, n); });
      var shadowM = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 }); disposables.push(shadowM);
      var carShadow = new T.Mesh(geo(new T.PlaneGeometry(3.0, 4.4)), shadowM); scene.add(carShadow);
      var dustM = new T.SpriteMaterial({ map: TEX.puff, color: 0xb59070, transparent: true, depthWrite: false, opacity: 0.5 }); disposables.push(dustM);
      var dusts = [];
      function updatePolish(dt, pos, f) {
        // 車子影子：貼在路面，跳越高越淡
        var gp = f.p.clone().addScaledVector(f.r, S.lat).addScaledVector(f.u, 0.05); carShadow.position.copy(gp); orient(carShadow, S.s); carShadow.rotateX(-Math.PI / 2);
        var hy = S.y + S.flyY; shadowM.opacity = 0.55 * Math.max(0.15, 1 - hy / 4); carShadow.scale.setScalar(1 + hy * 0.08);
        // 出口：漸層天空
        sky.visible = S.s > CFG.zones[3].to * L - 10; if (sky.visible) sky.position.copy(camera.position);
        clouds.visible = sky.visible; if (backdrop) backdrop.visible = sky.visible;
        // 揚塵：在地面開動時從後輪冒出（低畫質不做）
        if (quality > 0 && S.state === 'PLAYING' && hy < 0.05 && S.v > 5 && dusts.length < (quality === 2 ? 26 : 12) && Math.random() < (quality === 2 ? 0.55 : 0.3)) {
          var sp = new T.Sprite(dustM.clone()); disposables.push(sp.material); sp.scale.setScalar(0.6);
          sp.position.copy(pos).addScaledVector(f.t, 1.6).addScaledVector(f.r, (Math.random() < 0.5 ? -1 : 1) * 0.95).addScaledVector(f.u, 0.3); scene.add(sp);
          dusts.push({ sp: sp, t: 0, v: f.u.clone().multiplyScalar(0.8).addScaledVector(f.t, 1.5) });
        }
        for (var i = dusts.length - 1; i >= 0; i--) {
          var d = dusts[i]; d.t += dt; d.sp.position.addScaledVector(d.v, dt); d.sp.scale.setScalar(0.6 + d.t * 2.2); d.sp.material.opacity = 0.45 * (1 - d.t / 0.7);
          if (d.t > 0.7) { scene.remove(d.sp); d.sp.material.dispose(); dusts.splice(i, 1); }
        }
      }
      // ---- 自動畫質：每 2 秒看一次幀率，太低就往下降一級（不會再升回去，避免忽高忽低） ----
      var fpsWin = { t: 0, n: 0, low: 0 };
      function applyQuality() {
        renderer.setPixelRatio(pixelRatioFor(quality)); renderer.setSize(el.clientWidth, el.clientHeight);
        if (embers) embers.pts.visible = quality === 2 && embers.pts.visible;
        glows.visible = quality > 0; decor.forEach(function (d) { d.visible = quality > 0; });
        fog.near = quality === 0 ? 12 : 18;   // 出口附近另外在畫面更新時加大
        try { root.localStorage.setItem(QKEY, String(quality)); } catch (e) { /* 無法儲存 */ }
      }
      function watchFps(dtReal) {
        if (S.state !== 'PLAYING' || dtReal <= 0) return;
        fpsWin.t += dtReal; fpsWin.n++;
        if (fpsWin.t < 2) return;
        var fps = fpsWin.n / fpsWin.t; fpsWin.t = 0; fpsWin.n = 0;
        if (fps < 38) fpsWin.low++; else fpsWin.low = 0;
        if (fpsWin.low >= 2 && quality > 0) { quality--; fpsWin.low = 0; applyQuality(); }
      }
      var shield = new T.Mesh(G.shield, new T.MeshBasicMaterial({ color: 0x5ab4ff, transparent: true, opacity: 0, depthWrite: false })); disposables.push(shield.material);
      shield.position.y = 1.1; car.add(shield);
      var head = new T.PointLight(0xfff0c8, 1.2, 26, 1.5); car.add(head); head.position.set(0, 1.4, -3);
      var wallLight = new T.PointLight(0xffe6c8, 1.6, 20, 1.2); car.add(wallLight); wallLight.position.set(0, 4.5, 1);   // 跟著車子照亮兩側岩壁，看得出凹凸

      // ---- 狀態 ----
      var S = {
        state: 'READY', s: 10, v: 0, lane: 0, lat: 0, latFrom: 0, latT: 1, jumpT: -1, y: 0,
        fx: { boost: 0, slow: 0, fly: 0, shield: 0 }, flyY: 0, powersGot: 0, jumps: 0, guidesGot: 0,
        hearts: story ? Infinity : CFG.hearts, guard: 0, starsGot: 0, chestGot: 0, rescues: 0, result: null,
        shake: 0, time: 0, tutorial: story ? 0 : 3, paused: false, settled: false
      };
      var debug = { timeScale: 1 };
      root.__tunnelDebug = {
        get state() { return { state: S.state, jumping: S.jumpT >= 0, jumps: S.jumps, guidesGot: S.guidesGot, guides: guides.length, s: S.s, lane: S.lane, hearts: S.hearts, stars: S.starsGot, chest: S.chestGot, rescues: S.rescues }; },
        set timeScale(v) { debug.timeScale = v; }, hit: function () { damage(null); }, course: course,
        fall: function () { var it = obs.filter(function (o) { return (o.k === 'crack' || o.k === 'lava') && o.s > S.s; })[0]; if (it) fallInto(it); },
        move: function (d) { input(d); },
        power: function (kind) { power({ kind: kind }); },
        clearPowers: function () { powers.forEach(function (pw) { pw.got = true; pw.sp.visible = false; }); },   // 測試用：跑道上剩下的道具都拿掉
        get quality() { return quality; }, set quality(v) { quality = Math.max(0, Math.min(2, v)); applyQuality(); },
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
          if (nl !== S.lane) { S.latFrom = S.lat; S.lane = nl; S.latT = 0; snd.play('lane'); if (S.tutorial === 0 && d === 'l') nextTut(); else if (S.tutorial === 1 && d === 'r') nextTut(); }
        } else if (d === 'j' && S.jumpT < 0 && !(S.fx.fly > 0)) { S.jumpT = 0; S.jumps++; snd.play('jump'); if (S.tutorial === 2) nextTut(); }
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
        snd.engine(0, false);
        S.paused = on;
        var old = el.querySelector('.tg-card.pause'); if (old) old.remove();
        if (on) {
          el.insertAdjacentHTML('beforeend', '<div class="tg-card pause"><h2>暫停中</h2><button type="button" data-go>繼續</button><button type="button" class="sub" data-quit>' + (opts.test ? '離開（試玩）' : '離開（這趟不算，等一下再玩）') + '</button></div>');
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
        snd.play('hit');
        if (it) it.hit = true;
        S.shake = 0.45; flashHit();
        if (story || S.guard > 0 || S.fx.boost > 0 || S.fx.shield > 0) return;   // 加速、防護罩期間不扣愛心
        S.hearts--; S.guard = CFG.guard; hud();
        if (S.hearts <= 0) finalRescue();
      }
      function fallInto(it) {   // 掉進裂縫或岩漿溝
        snd.play('fall');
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
        snd.play('shield');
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
        snd.engine(0, false); if (kind !== 'quit') snd.play('win');
        if (S.settled) return; S.settled = true;
        S.state = 'COMPLETED';
        var rescue = kind === 'rescue', starsOut = S.starsGot;
        if (rescue && starsOut < 1) starsOut = 1;   // 2026-12-02 家長：救援抵達保底 ⭐1
        var out = { mode: course.mode, chestKind: MD.chest, result: kind === 'quit' ? 'quit' : rescue ? 'rescue' : 'arrive', stars: kind === 'quit' ? 0 : starsOut, chest: kind === 'quit' ? 0 : S.chestGot, rescues: S.rescues };
        if (kind === 'quit') { cleanup(); resolve(out); return; }
        el.insertAdjacentHTML('beforeend', '<div class="tg-card" data-testid="tunnel-result"><h2>' + (rescue ? '救援抵達' : '冒險成功') + '</h2><p>' + (rescue ? '洛洛幫助你安全抵達！' : '安全抵達村莊！') + '</p>' +
          (opts.job ? '<p>🧑‍🍳 今天的駕駛工作完成了！</p><p class="small">（打工這趟不給星星和寶箱）</p><button type="button" data-ok>好！</button></div>' :   // 2026-12-20 小小職人：火島小小駕駛
          '<div class="row"><span><img src="' + IMG.star + '" alt="星星"> ×' + out.stars + '</span>' + (story ? '' : '<span><img src="' + chestImg + '" alt="' + chestName + '"> ×' + out.chest + '</span>') + '</div>' +
          (rescue && S.starsGot < 1 ? '<p class="small">（救援保底 ⭐1）</p>' : '') + (opts.test ? '<p class="small">試玩不存檔</p><button type="button" data-ok>返回</button>' : '<button type="button" data-ok>領取獎勵</button>') + '</div>'));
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
          if (Math.abs(S.s - st.s) < 1.4 && Math.abs(S.lat - st.lane * CFG.lane) < 1.3 && (flying || Math.abs((cy + 0.9) - st.h) < 1.0)) { st.got = true; st.sp.visible = false; S.starsGot++; hud(); pop(st.sp.position); snd.play('star'); }
        });
        if (story && !S.shieldHint) {   // 主線版：快到防護罩示範區前，洛洛先提醒
          var spw = powers.filter(function (x) { return x.show; })[0];
          if (spw && S.s > spw.s - 40 && S.s < spw.s) { S.shieldHint = true; lolo(['前面有防護罩！吃到就能把石頭撞飛喔！']); }
        }
                for (var gi = guideFrom; gi < guides.length && guides[gi].s < S.s + 2; gi++) {   // 碰到引路標記：消失＋叮（連續碰到音越來越高；不算獎勵）
          var gd = guides[gi]; if (gd.got) continue;
          if (Math.abs(S.s - gd.s) < 1.3 && Math.abs(S.lat - gd.lat) < 1.2 && (flying || Math.abs((cy + 0.5) - gd.h) < 1.0)) {
            gd.got = true; guideStreak = S.time - guideLast < 1.3 ? guideStreak + 1 : 0; guideLast = S.time; S.guidesGot++; snd.play('guide' + guideStreak);
          }
        }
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
        snd.play(pw.kind === 'shield' ? 'shield' : 'power');
        if (pw.got !== undefined) { pw.got = true; pw.sp.visible = false; pop(pw.sp.position); }
        var P = POWERS[pw.kind]; S.fx[pw.kind] = P.secs * (MD.fxScale || 1); S.powersGot++;   // 挑戰版效果時間 ×2
        if (pw.show) { var t1 = '🛡️ 防護罩！前面的石頭直接撞過去！'; tip(t1); setTimeout(function () { if ($('.tg-tip').textContent === t1) tip(''); }, 2200 / Math.max(1, debug.timeScale)); return; }
        if (pw.kind === 'fly') { S.jumpT = -1; S.y = 0; }
        tip(P.tip); var t0 = P.tip; setTimeout(function () { if ($('.tg-tip').textContent === t0) tip(''); }, 1300 / Math.max(1, debug.timeScale));
      }
      function knock(o) {   // 撞飛岩石、柵欄
        snd.play('knock');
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
      function confirmChest() { if (chest.state !== 'pending') return; chest.state = 'got'; chest.sp.visible = false; S.chestGot = 1; hud(); pop(chest.sp.position, true); snd.play('chest'); }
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
        updatePolish(dtReal, pos, f);
        // 道具效果：防護罩泡泡、飛行翅膀、加速尾焰、HUD 倒數、加速時鏡頭視角變寬
        if (S.state === 'PLAYING') shield.material.opacity = S.fx.shield > 0 ? 0.3 + Math.sin(S.time * 10) * 0.06 : 0;
        wings.visible = S.flyY > 0.3;
        if (S.fx.boost > 0 && S.state === 'PLAYING' && Math.random() < 0.6) flame(pos);
        var fov = 62 + (S.fx.boost > 0 ? 8 : 0); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dtReal * 4); camera.updateProjectionMatrix(); }
        var fxText = POWER_KINDS.filter(function (k) { return S.fx[k] > 0; }).map(function (k) { return '<span>' + POWERS[k].icon + ' ' + POWERS[k].name + ' ' + Math.ceil(S.fx[k]) + '</span>'; }).join('');
        if (fxText !== fxShown) { fxShown = fxText; $('.tg-fx').innerHTML = fxText; }
        snd.engine(S.v, !S.paused && (S.state === 'PLAYING' || S.state === 'FINISHING' || S.state === 'RECOVERING'));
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
        // 2026-12-03 家長：快到出口時慢慢變亮（約 60 公尺前開始：霧色、環境光、整體亮度一起漸變）
        var ek = exitK(S.s), zc = ek > 0 ? new T.Color(ZC.steam.fog).lerp(new T.Color(ZC.exit.fog), ek) : zcol(S.s, 'fog');
        fog.color.copy(zc); scene.background.copy(zc);
        hemi.intensity = 1.15 + 0.35 * ek; renderer.toneMappingExposure = 1.15 + 0.1 * ek;
        tunnelLight.visible = S.s > CFG.zones[3].to * L - 110 && S.s < EXIT_MOUTH + 2;   // 隧道盡頭透出來的白光：越靠近越亮
        if (tunnelLight.visible) { var lk = Math.max(0, Math.min(1, (S.s - (CFG.zones[3].to * L - 110)) / 90)); tunnelLight.material.opacity = 0.85 * lk * Math.min(1, (EXIT_MOUTH + 2 - S.s) / 10); }
        var inLava = zoneAt(S.s).id === 'lava'; lavaLight.intensity += ((inLava ? 2.2 : 0) - lavaLight.intensity) * Math.min(1, dtReal * 2); lavaLight.position.copy(pos).add(new T.Vector3(0, -2, 0));
        lavaTime += dtReal; lavaTex[0].offset.set(Math.sin(lavaTime * 0.3) * 0.05, -lavaTime * 0.04); lavaTex[1].offset.set(lavaTime * 0.03, -lavaTime * 0.06);   // 岩漿慢慢流動
        updateEmbers(S.time); updateGuides(S.time);
        obs.forEach(function (o) { if (o.lamp) o.lamp.visible = Math.floor(S.time * 3 + o.s) % 2 === 0; });   // 柵欄閃燈
        if (campfire && S.s > L - 120) {   // 廣場火堆：火焰晃動、火光閃爍、炊煙往上飄
          campfire.flames.forEach(function (fl, i) { var k2 = 1 + Math.sin(S.time * (9 + i * 3) + i) * 0.12; fl.scale.set(1 + Math.sin(S.time * 7 + i) * 0.08, k2, 1 + Math.cos(S.time * 8 + i) * 0.08); fl.rotation.y = S.time * (0.8 + i * 0.4); });
          campfire.glow.material.opacity = 0.45 + Math.sin(S.time * 11) * 0.08; campfire.light.intensity = 2 + Math.sin(S.time * 13) * 0.35;
          campfire.smoke.forEach(function (sp, i) { var ph = (S.time * 0.25 + i / 4) % 1; sp.position.set(Math.sin(ph * 6 + i) * 0.6, 3 + ph * 7, 0); sp.scale.setScalar(1.5 + ph * 3.5); sp.material.opacity = 0.5 * (1 - ph); });
        }
        if (car.flag) car.flag.rotation.y = Math.PI / 2 + Math.sin(S.time * 12) * 0.35;
        fog.near = (quality === 0 ? 12 : 18) + 70 * ek; fog.far = 110 + 330 * ek;   // 2026-12-03 家長：出口兩側的山壁不要被淡藍的霧洗成白色（出口霧變薄、變遠）
        // 蒸氣：車子接近時先冒白煙（預警），再噴發，車子過了才停
        obs.forEach(function (o) {
          if (o.k !== 'steam') return;
          var d = o.s - S.s;
          var vv = Math.max(CFG.baseSpeed, S.v);   // 預警和噴發依車速換算成時間（王者版也有一樣的反應時間）
          o.erupt = d < vv * 1.2 && d > -4; var warn = d < vv * 2.6 && d > -4;
          o.puffs.forEach(function (pf, i) { pf.visible = warn && !reduce; var ph = (S.time * 1.4 + i / 4) % 1; pf.position.set((i - 1.5) * 0.25, 0.4 + ph * 2.2, 0); pf.scale.setScalar(0.6 + ph * 1.2); });
          o.col.visible = o.erupt;
          if (o.erupt) o.col.children.forEach(function (sp, i) { var ph = (S.time * 2.6 + i / 7) % 1; sp.position.y = 0.4 + ph * 4.6; sp.scale.setScalar(1.3 + ph * 1.6); sp.material.opacity = 0.9 * (1 - ph * 0.7); });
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
        holdTick(dtReal); watchFps(dtReal);
        var dt = dtReal * debug.timeScale, n = Math.max(1, Math.ceil(dt / (1 / 60)));
        for (var i = 0; i < n; i++) step(dt / n);
        render(dtReal);
      }
      function cleanup() {
        snd.stop();
        cancelAnimationFrame(raf);
        root.removeEventListener('keydown', onKey); root.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
        disposables.forEach(function (d) { try { d.dispose(); } catch (er) { /* 已釋放 */ } });
        renderer.dispose(); el.remove(); delete root.__tunnelDebug;
      }

      // ---- 開始 ----
      if (quality < 2) applyQuality();
      render(0);
      var issues = validateCourse(course); if (issues.length && root.console) console.warn('火山隧道快車路線檢查：', issues);
      el.insertAdjacentHTML('beforeend', '<div class="tg-card start" data-testid="tunnel-start"><h2>🚙 火山隧道快車</h2><p>' + (story ? '跟洛洛和伊格尼一起，穿過火山回到村莊！' : '閃過障礙、收集星星，安全抵達村莊！') + '</p>' +
        '<p class="small">左右推搖桿換跑道，往上推跳躍' + (story ? '' : '；有 3 顆愛心') + (course.mode === 'king' ? '<br>👑 王者挑戰：車速 1.5 倍、障礙更密、只有跳躍箭頭' : '') + '</p><button type="button" data-start>出發！</button></div>');
      el.querySelector('[data-start]').onclick = function () {
        el.querySelector('.tg-card.start').remove(); snd.start(); snd.play('go'); S.state = 'PLAYING'; if (story) tip(TUT[0]);
      };
      raf = requestAnimationFrame(loop);
    });
  }

  var api = { TUNES: TUNES, chooseMode: chooseMode, DOUBLE: DOUBLE, CFG: CFG, MODES: MODES, POWERS: POWERS, buildCourse: buildCourse, validateCourse: validateCourse, open: open, testMenu: testMenu, PATTERNS: PATTERNS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CGPTunnel = api;
})(typeof window !== 'undefined' ? window : globalThis);
