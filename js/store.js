/*
 * 親子集點 — 資料層（Phase 1：生活積分核心）
 *
 * 純邏輯，不碰 DOM，可在瀏覽器與 Node（測試）共用。
 *
 * 資料格式（schemaVersion 1）：
 * {
 *   schemaVersion: 1,
 *   children: [{ id, name, avatar, color, startPoints, createdAt }],   // avatar = 冒險夥伴代號（舊版為表情符號，載入時自動轉換）
 *   items:    [{ id, kind: 'bonus'|'penalty'|'task', name, points, childIds: 'all'|[id],
 *                frequency: { type, days?, n? }, custom, stars, createdAt }],
 *   rewards:  [{ id, name, cost, createdAt }],
 *   records:  [{ id, childId, type: 'bonus'|'penalty'|'task'|'reward', refId, name,
 *                points, stars, date: 'YYYY-MM-DD', ts }]
 * }
 *
 * 選填欄位（舊資料沒有時自動補預設值，向後相容）：
 * - item.custom：true 表示點數由家長每次自填（item.points 為預設建議值）
 * - item.stars：額外能量星星數（Phase 1 只記錄，Phase 2 才發放）
 * - item.sourceId：外部規則表的規則ID（例如 CSV 的 R001），用於匯入時對應更新
 * - record.stars：記錄當下的額外星星快照
 * - record.backfill：true 表示事後補登
 * - child.title：頭銜（例如「小小店長」）；child.badge：代表圖示；child.weeklyGoal：每週目標點數（0 = 不設定）
 * - data.challenges：本週挑戰 [{ id, name, childIds, metric: 'item'|'net', itemId, target, rewardPoints, rewardStars, createdAt }]
 *   領取紀錄為 type 'bonus'、refId = 挑戰 id，同一週只能領一次
 * - data.adventure.settlements：能量星星每日結算 [{ id, childId, date, net, baseStars, bonusStars, stars, paidRecordIds, ts }]
 *   （Phase 2）能量星星與生活點數完全分開保存
 * - data.adventure.ledger：星星帳（Phase 3 購買扣星、寶箱與機會格加星）；星星餘額 = 結算總和 + 星星帳
 * - data.adventure.rolls：擲骰紀錄；data.adventure.players[childId]：{ island, tileId, pos, character, bag: { d6, d12, skates } }
 *   tileId 為穩定格子 ID（例如 gold-01-007）；pos 為該格的順序，由 tileId 推導
 * - 等級：依累積「賺到的加分」（加分、每日任務、挑戰獎勵的正數點數）計算，扣分與兌換不會降級
 *
 * 規則：
 * - 扣分以負數保存；加分、任務以正數保存；兌換獎勵以負數保存。
 * - 總點數 = 起始點數 + 所有紀錄點數總和（不另存，避免不同步）。
 * - 今日淨得分 = 今日加分 + 今日扣分 + 今日任務（不含兌換獎勵、不含起始點數）。
 * - 任務完成狀態由紀錄推導，每個孩子各自獨立。
 */
(function (root) {
  'use strict';

  var SCHEMA_VERSION = 1;
  var STORAGE_KEY = 'cgp-data';

  var FREQUENCY_TYPES = ['daily', 'weekdays', 'weekends', 'days', 'weeklyN', 'once'];
  var ITEM_KINDS = ['bonus', 'penalty', 'task'];
  var SCORE_TYPES = ['bonus', 'penalty', 'task']; // 計入今日淨得分的紀錄類型
  // 2026-11-09 家長決定：冒險世界每日使用上限的預設值（設定裡可調 0～LIMIT_MAX）
  var DEFAULT_LIMITS = { dice: 3, minigame: 1, move: 5, door: 1, magic: 1, starCall: 1, pineHide: 1, bubbleNet: 1, lavaShoes: 1, lemoBasket: 1, railLever: 1, gemPouch: 1, birdWhistle: 1, chorusBaton: 1, woodKit: 1, trainTicket: 1, beluga: 3, sub: 1, shoes: 1, remote: 1, droneRide: 2 };   // remote：火島無人機遙控器（2026-12-03 第 5 批）   // bubbleNet／lavaShoes：水島、火島小遊戲道具（2026-12-02）   // shoes：魔法鞋（2026-11-25）   // beluga／sub：水島小白鯨、潛水艇（2026-11-16）
  var LIMIT_MAX = 10;
  // 2026-11-24 家長：家庭點數尺度。typicalDay＝「表現不錯的一天大約拿幾分」，倍率 scale＝typicalDay / 200（我們家 200＝倍率 1，行為完全不變）
  var TYPICAL_DAY_DEFAULT = 200, TYPICAL_DAY_MIN = 1, TYPICAL_DAY_MAX = 100000;
  var SCALE_PRESETS = [{ id: 'small', label: '小額制', typicalDay: 20 }, { id: 'medium', label: '中額制', typicalDay: 50 }, { id: 'large', label: '大額制', typicalDay: 200 }];
  function normTypicalDay(v) { var n = Math.round(Number(v)); return Number.isFinite(n) && n >= TYPICAL_DAY_MIN ? Math.min(TYPICAL_DAY_MAX, n) : TYPICAL_DAY_DEFAULT; }
  /** 倍率 */
  function pointScale(typicalDay) { return normTypicalDay(typicalDay) / TYPICAL_DAY_DEFAULT; }
  /** 生活點數換算（唯一的換算函式）：x × 倍率，四捨五入成整數、最少 1 */
  function scalePoints(x, typicalDay) { return Math.max(1, Math.round(x * pointScale(typicalDay))); }
  var EXTRA_STARS_MAX = 20;   // 加分時另外給的能量星星上限
  var STAR_REWARD_DEFAULT = { name: '愛的飛高高', cost: 5 };   // 能量星星兌換的預設獎勵
  /** Phase 4 命運卡特殊任務：抽到當天就出現在任務頁、含當天 3 天內有效、完成 +20 點（生活點數） */
  var SPECIAL_TASKS = {
    chore: { name: '完成指定家務', icon: '🧹' },
    praise: { name: '和所有家人說一句讚美的話和感謝的話', icon: '💬' },
    helper: { name: '幫忙大師：幫家人做 3 件事', icon: '🤝' }
  };
  var SPECIAL_TASK_POINTS = 20;
  /** 冒險背包的道具代號（穩定、唯一；不以中文名稱判斷） */
  var BAG_KEYS = ['d6', 'd12', 'skates', 'shield', 'magicDice', 'luckyMedal', 'wings', 'door', 'airplane', 'goldenKey', 'magnet', 'rerollTicket', 'bonusPlay', 'starCall', 'pineHide', 'bubbleNet', 'lavaShoes', 'lemoBasket', 'railLever', 'gemPouch', 'birdWhistle', 'chorusBaton', 'woodKit', 'trainTicket', 'submarine', 'magicShoes', 'droneRemote', 'droneRide', 'stoneShard',   // droneRemote／droneRide：火島無人機遙控器（不會用掉）、無人機載我（2026-12-03 第 5 批）
    'chest', 'giftMysteryChest', 'mysteryChest']; // 寶箱庫存：一般寶箱、神諭祝福的神祕寶箱（免鑰匙）、地圖撿到的神祕寶箱（要鑰匙）
  function emptyBag() { var b = {}; BAG_KEYS.forEach(function (k) { b[k] = 0; }); return b; }
  var SPECIAL_TASK_DAYS = 3;
  /** 8 種冒險夥伴代號：孩子的頭像與冒險棋子共用（child.avatar） */
  var CHARACTER_IDS = ['roundear', 'longear', 'horn', 'wing', 'drop', 'sprout', 'flame', 'stone'];
  function isCharacter(id) { return CHARACTER_IDS.indexOf(id) >= 0; }

  // ---------- 工具 ----------
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function parseDateKey(k) {
    var p = String(k).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  /** 週一為一週的開始 */
  function weekStartKey(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var offset = (x.getDay() + 6) % 7;
    x.setDate(x.getDate() - offset);
    return dateKey(x);
  }
  function toInt(v, fallback) {
    var n = Math.round(Number(v));
    return Number.isFinite(n) ? n : (fallback || 0);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------- 預設資料 ----------
  /** 孩子的代表色：只接受 #RGB／#RRGGBB／#RRGGBBAA，其他一律用預設黃色 */
  function safeColor(v) { return /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(v || '')) ? String(v) : '#ffd166'; }
  function emptyData() {
    return { schemaVersion: SCHEMA_VERSION, children: [], items: [], rewards: [], records: [], challenges: [], specialTasks: [], parentPin: null, achievements: {}, carry: {}, backup: { lastExportAt: 0, since: 0, snoozeUntil: '' },
      settings: { limits: {} }, flags: { tourSeen: false, tipsDone: false, rulesSeen: false, ddTips: {} },   // 新安裝：要看新手導覽與新手任務
      milestones: {}, graduation: {}, adventure: { settlements: [], ledger: [], rolls: [], minigames: [], bonusQuota: [], mapChests: [], dayEnds: [], blessings: [], itemLog: [], limitResets: [], players: {} } };
  }

  function defaultData() {
    var d = emptyData();
    var t = Date.now();
    var mk = function (kind, name, points, freq) {
      return { id: uid(), kind: kind, name: name, points: points, childIds: 'all',
        frequency: freq || { type: 'daily' }, createdAt: t };
    };
    d.items.push(
      mk('task', '刷牙', 5),
      mk('task', '完成功課', 10, { type: 'weekdays' }),
      mk('bonus', '整理書包', 5),
      mk('bonus', '主動幫忙', 5),
      mk('bonus', '自己收玩具', 3),
      mk('penalty', '違反約定', -5),
      mk('penalty', '發脾氣', -3)
    );
    var help = d.items.find(function (i) { return i.name === '主動幫忙'; });
    d.challenges.push(
      { id: uid(), name: '本週主動幫忙 3 次', childIds: 'all', metric: 'item', itemId: help.id, target: 3, rewardPoints: 20, rewardStars: 0, createdAt: t },
      { id: uid(), name: '本週淨得分 100 點', childIds: 'all', metric: 'net', itemId: null, target: 100, rewardPoints: 30, rewardStars: 0, createdAt: t }
    );
    d.rewards.push(
      { id: uid(), name: '看卡通 30 分鐘', cost: 30, currency: 'points', createdAt: t },
      { id: uid(), name: '小點心', cost: 50, currency: 'points', createdAt: t },
      { id: uid(), name: STAR_REWARD_DEFAULT.name, cost: STAR_REWARD_DEFAULT.cost, currency: 'stars', createdAt: t }
    );
    d.flags.starRewardSeeded = true;
    return d;
  }

  // ---------- 正規化與遷移 ----------
  function normalizeFrequency(f) {
    f = f && typeof f === 'object' ? f : { type: 'daily' };
    var type = FREQUENCY_TYPES.indexOf(f.type) >= 0 ? f.type : 'daily';
    var out = { type: type };
    if (type === 'days') {
      out.days = Array.isArray(f.days)
        ? f.days.map(Number).filter(function (x) { return x >= 0 && x <= 6; })
        : [];
      out.days = Array.from(new Set(out.days)).sort();
      if (!out.days.length) out.days = [1, 2, 3, 4, 5];
    }
    if (type === 'weeklyN') out.n = Math.max(1, Math.min(7, toInt(f.n, 1)));
    return out;
  }

  /**
   * 好習慣升級設定（2026-11-24）：off＝這個項目不升級；weeks＝連續幾週；rate＝每週完成率（%）；
   * n＝沒有頻率的加分項目「每週至少幾次」（預設 3）。扣分項目沒有。
   */
  var GRAD_DEFAULT = { weeks: 4, rate: 85, n: 3 };
  function normalizeGrad(kind, g) {
    if (kind === 'penalty') return undefined;
    g = g && typeof g === 'object' ? g : {};
    return { off: !!g.off, weeks: Math.max(1, Math.min(12, toInt(g.weeks, GRAD_DEFAULT.weeks))),
      rate: Math.max(50, Math.min(100, toInt(g.rate, GRAD_DEFAULT.rate))), n: Math.max(1, Math.min(7, toInt(g.n, GRAD_DEFAULT.n))) };
  }
  function normalizeItemPoints(kind, points) {
    var p = Math.abs(toInt(points, 0));
    return kind === 'penalty' ? -p : p;
  }

  /**
   * 將任何來源（舊版本、匯入檔）轉成目前版本格式。
   * 未來修改資料模型時，在此依 schemaVersion 依序加入遷移步驟。
   */
  function migrate(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('資料格式不正確');
    }
    var d = clone(raw);
    var v = toInt(d.schemaVersion, 1) || 1;
    if (v > SCHEMA_VERSION) {
      throw new Error('此資料來自較新版本的 App（版本 ' + v + '），請先更新 App');
    }
    // --- 遷移步驟範例：if (v < 2) { ...; v = 2; } ---
    d.schemaVersion = SCHEMA_VERSION;

    var children = Array.isArray(d.children) ? d.children : [];
    d.children = children.filter(function (c) { return c && c.id; }).map(function (c) {
      return {
        id: String(c.id),
        name: String(c.name || '未命名'),
        avatar: String(c.avatar || '🙂'),
        color: safeColor(c.color),   // 2026-11-09：只接受 #色碼，避免備份檔在畫面樣式裡塞東西
        startPoints: toInt(c.startPoints, 0),
        title: String(c.title || ''),
        badge: String(c.badge || ''),
        weeklyGoal: Math.max(0, toInt(c.weeklyGoal, 0)),
        createdAt: toInt(c.createdAt, Date.now()),
        tester: !!c.tester   // 2026-11-18：水島試玩模式建立的「測試」孩子（不受每日上限）
      };
    });
    var childIdSet = new Set(d.children.map(function (c) { return c.id; }));

    var items = Array.isArray(d.items) ? d.items : [];
    d.items = items.filter(function (i) { return i && i.id && ITEM_KINDS.indexOf(i.kind) >= 0; })
      .map(function (i) {
        var childIds = i.childIds === 'all' ? 'all'
          : (Array.isArray(i.childIds) ? i.childIds.map(String).filter(function (id) { return childIdSet.has(id); }) : 'all');
        return {
          id: String(i.id),
          kind: i.kind,
          name: String(i.name || '未命名'),
          points: normalizeItemPoints(i.kind, i.points),
          childIds: childIds,
          frequency: normalizeFrequency(i.frequency),
          custom: !!i.custom,
          stars: Math.max(0, toInt(i.stars, 0)),
          sourceId: i.sourceId ? String(i.sourceId) : null,
          createdAt: toInt(i.createdAt, Date.now()),
          grad: normalizeGrad(i.kind, i.grad)
        };
      });

    var rewards = Array.isArray(d.rewards) ? d.rewards : [];
    d.rewards = rewards.filter(function (r) { return r && r.id; }).map(function (r) {
      return {
        id: String(r.id),
        name: String(r.name || '未命名'),
        cost: Math.abs(toInt(r.cost, 0)),
        currency: r.currency === 'stars' ? 'stars' : 'points',   // 2026-11-09：用生活點數或能量星星兌換
        createdAt: toInt(r.createdAt, Date.now())
      };
    });
    // 2026-11-09：能量星星兌換的預設獎勵（舊存檔只自動加一次，家長刪掉後不再加回來）
    var oldFlags = d.flags && typeof d.flags === 'object' ? d.flags : {};
    d.flags = { starRewardSeeded: !!oldFlags.starRewardSeeded };
    // 2026-11-09：新手導覽、首頁新手步驟。舊存檔（已經有孩子）視為已經會用，不再顯示
    d.flags.tourSeen = 'tourSeen' in oldFlags ? !!oldFlags.tourSeen : d.children.length > 0;
    d.flags.tipsDone = 'tipsDone' in oldFlags ? !!oldFlags.tipsDone : d.children.length > 0;
    d.flags.rulesSeen = 'rulesSeen' in oldFlags ? !!oldFlags.rulesSeen : d.children.length > 0;   // 看過加扣分設定
    d.flags.scaleAsked = 'scaleAsked' in oldFlags ? !!oldFlags.scaleAsked : d.children.length > 0;
    d.flags.ddTips = (function () {   // 2026-12-23 點點：設定頁哪些分頁的說明看過了（docs/MASCOT_DIANDIAN_PLAN.md 1-A），舊存檔補 {}
      var v = oldFlags.ddTips && typeof oldFlags.ddTips === 'object' ? oldFlags.ddTips : {}, o = {};
      Object.keys(v).forEach(function (k) { if (/^[a-z]{1,16}$/.test(k) && v[k]) o[k] = true; });
      return o;
    })();   // 2026-11-24：新家庭新增第一個孩子時問一次點數尺度；舊使用者不問
    if (!d.flags.starRewardSeeded) {
      d.rewards.push({ id: uid(), name: STAR_REWARD_DEFAULT.name, cost: STAR_REWARD_DEFAULT.cost, currency: 'stars', createdAt: Date.now() });
      d.flags.starRewardSeeded = true;
    }
    // 2026-11-09：冒險世界每日使用上限（全部孩子共用，0～10；沒設定的項目用預設）
    d.settings = (function () {
      var src = d.settings && typeof d.settings === 'object' && d.settings.limits && typeof d.settings.limits === 'object' ? d.settings.limits : {}, lim = {};
      Object.keys(DEFAULT_LIMITS).forEach(function (k) { if (src[k] != null && src[k] !== '') lim[k] = Math.max(0, Math.min(LIMIT_MAX, toInt(src[k], DEFAULT_LIMITS[k]))); });
      return { limits: lim, typicalDay: normTypicalDay(d.settings && d.settings.typicalDay), tunnelUnlock: !!(d.settings && d.settings.tunnelUnlock),
        xmasCardMsg: (function () {   // 2026-12-24 聖誕賀卡：家長寫給每個孩子的話 { 孩子 id: 文字 }，舊存檔補 {}
          var v = d.settings && d.settings.xmasCardMsg, o = {};
          if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { var t = typeof v[k] === 'string' ? v[k].trim().slice(0, 150) : ''; if (t) o[k] = t; });
          return o;
        })() };   // tunnelUnlock：2026-12-03 家長先解鎖火山隧道快車   // 舊資料沒有 typicalDay → 200（倍率 1）
    })();

    var records = Array.isArray(d.records) ? d.records : [];
    d.records = records.filter(function (r) {
      return r && r.id && childIdSet.has(String(r.childId)) && /^\d{4}-\d{2}-\d{2}$/.test(r.date);
    }).map(function (r) {
      return {
        id: String(r.id),
        childId: String(r.childId),
        type: SCORE_TYPES.concat('reward').indexOf(r.type) >= 0 ? r.type : 'bonus',
        refId: r.refId == null ? null : String(r.refId),
        name: String(r.name || ''),
        points: toInt(r.points, 0),
        date: r.date,
        stars: Math.max(0, toInt(r.stars, 0)),
        starsPaid: !!r.starsPaid || undefined,                            // 2026-11-09：額外能量星星記錄當下就入帳（星星帳 recordId 對應這筆）
        starCost: r.starCost ? Math.max(0, toInt(r.starCost, 0)) : undefined,   // 用能量星星兌換的獎勵：花了幾顆
        backfill: !!r.backfill,
        ts: toInt(r.ts, Date.now())
      };
    }).sort(function (a, b) { return a.ts - b.ts; });

    // Phase 4：命運卡抽到的特殊任務（完成與否由紀錄 refId = 'special:<id>' 判斷，不另存）
    d.specialTasks = (Array.isArray(d.specialTasks) ? d.specialTasks : []).filter(function (x) {
      return x && x.id && childIdSet.has(String(x.childId)) && SPECIAL_TASKS[x.kind] &&
        /^\d{4}-\d{2}-\d{2}$/.test(x.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(x.endDate);
    }).map(function (x) {
      return { id: String(x.id), childId: String(x.childId), kind: x.kind, name: String(x.name || SPECIAL_TASKS[x.kind].name),
        points: Math.max(0, toInt(x.points, SPECIAL_TASK_POINTS)), createdDate: String(x.createdDate || x.startDate),
        startDate: x.startDate, endDate: x.endDate, cancelled: !!x.cancelled, doneArchived: !!x.doneArchived, ts: toInt(x.ts, Date.now()) };
    });

    // 2026-11-24 改點數尺度時記下每個孩子的等級進度（{ childId: { earned: 當時累計得分, units: 當時的（等級−1＋進度） } }）
    // 之後的等級＝當時進度＋（之後多拿的分數 ÷ 新的每級分數）；不會因門檻變低暴衝，也不會因門檻變高降級
    d.levelBase = (function () {
      var src = d.levelBase && typeof d.levelBase === 'object' ? d.levelBase : {}, out = {};
      Object.keys(src).forEach(function (cid) {
        var b = src[cid];
        if (!childIdSet.has(cid) || !b || typeof b !== 'object') return;
        var e = Number(b.earned), u = Number(b.units);
        if (isFinite(e) && isFinite(u) && u >= 0) out[cid] = { earned: Math.max(0, e), units: u };
      });
      return out;
    })();
    // 2026-11-24 好習慣升級：{ childId: { itemId: 狀態 } }；舊資料沒有任何項目升級
    d.graduation = (function () {
      var src = d.graduation && typeof d.graduation === 'object' ? d.graduation : {}, out = {};
      var dk = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; };
      Object.keys(src).forEach(function (cid) {
        if (!childIdSet.has(cid) || !src[cid] || typeof src[cid] !== 'object') return;
        out[cid] = {};
        Object.keys(src[cid]).forEach(function (iid) {
          var g = src[cid][iid];
          if (!g || typeof g !== 'object') return;
          var arch = {};
          if (g.arch && typeof g.arch === 'object') Object.keys(g.arch).forEach(function (wk) { var v = Number(g.arch[wk]); if (dk(wk) && isFinite(v)) arch[wk] = Math.max(0, Math.min(1, v)); });
          out[cid][iid] = {
            status: g.status === 'graduated' ? 'graduated' : 'practice',
            since: dk(g.since), snoozeUntil: dk(g.snoozeUntil),
            graduatedAt: dk(g.graduatedAt), note: String(g.note || '').slice(0, 60), name: String(g.name || ''),
            ceremonySeen: g.ceremonySeen !== false, badgeDate: dk(g.badgeDate), chestGiven: !!g.chestGiven, chestAt: dk(g.chestAt),
            doneDates: Array.isArray(g.doneDates) ? g.doneDates.map(String).filter(dk).slice(-400) : [],
            arch: arch,
            history: Array.isArray(g.history) ? g.history.filter(function (x) { return x && dk(x.at); }).map(function (x) { return { at: x.at, action: String(x.action || '') }; }).slice(-50) : [],
            extra: g.extra && typeof g.extra === 'object' ? g.extra : {}   // 預留：夥伴小屋裝飾等
          };
        });
      });
      return out;
    })();
    // 累計得分里程碑：base＝開始計算時的累計得分；keys／chests＝已發的黃金鑰匙／神祕寶箱數
    d.milestones = (function () {
      var src = d.milestones && typeof d.milestones === 'object' ? d.milestones : {}, out = {};
      Object.keys(src).forEach(function (cid) {
        if (!childIdSet.has(cid) || !src[cid]) return;
        out[cid] = { base: toInt(src[cid].base, 0), keys: Math.max(0, toInt(src[cid].keys, 0)), chests: Math.max(0, toInt(src[cid].chests, 0)) };
      });
      return out;
    })();
    // 封存結轉：{ childId: { total, earned, special, count, until } }（封存掉的舊紀錄總和，讓點數、等級、成就維持不變）
    d.carry = (function () {
      var src = d.carry && typeof d.carry === 'object' ? d.carry : {}, out = {};
      Object.keys(src).forEach(function (cid) {
        var c = src[cid];
        if (!childIdSet.has(cid) || !c || typeof c !== 'object') return;
        out[cid] = { total: toInt(c.total, 0), earned: toInt(c.earned, 0), special: Math.max(0, toInt(c.special, 0)),
          stars: toInt(c.stars, 0), bestCatch: Math.max(0, toInt(c.bestCatch, 0)), bestLeaf: Math.max(0, toInt(c.bestLeaf, 0)), bestSquirrel: Math.max(0, toInt(c.bestSquirrel, 0)), bestFish: Math.max(0, toInt(c.bestFish, 0)), settled: !!c.settled, advCount: Math.max(0, toInt(c.advCount, 0)),
          count: Math.max(0, toInt(c.count, 0)), until: /^\d{4}-\d{2}-\d{2}$/.test(c.until) ? c.until : '' };
      });
      return out;
    })();
    // 成就：{ childId: { 成就代號: { date, ts } } }
    d.achievements = (function () {
      var src = d.achievements && typeof d.achievements === 'object' ? d.achievements : {}, out = {};
      Object.keys(src).forEach(function (cid) {
        if (!childIdSet.has(cid) || !src[cid] || typeof src[cid] !== 'object') return;
        out[cid] = {};
        Object.keys(src[cid]).forEach(function (k) { var a = src[cid][k] || {}; out[cid][k] = { date: String(a.date || ''), ts: toInt(a.ts, 0) }; if (a.keep) out[cid][k].keep = true; });   // keep：改點數尺度前已拿到的分數成就，不因門檻變高而收回
      });
      return out;
    })();
    // 備份提醒：lastExportAt＝最後一次匯出 JSON 的時間；since＝開始計算的時間（舊存檔＝載入當下）；snoozeUntil＝「明天再提醒」到期日
    var bk = d.backup && typeof d.backup === 'object' ? d.backup : {};
    d.backup = { lastExportAt: bk.lastExportAt ? toInt(bk.lastExportAt, 0) : 0, since: toInt(bk.since, 0), snoozeUntil: /^\d{4}-\d{2}-\d{2}$/.test(bk.snoozeUntil) ? bk.snoozeUntil : '' };
    // 家長密碼（只存雜湊與鹽，不存原文）
    d.parentPin = d.parentPin && typeof d.parentPin === 'object' && /^[0-9a-f]{8}$/.test(d.parentPin.hash) && d.parentPin.salt
      ? { salt: String(d.parentPin.salt), hash: d.parentPin.hash } : null;

    var adv = d.adventure && typeof d.adventure === 'object' ? d.adventure : {};
    var seenSettle = {};
    d.adventure = {
      settlements: (Array.isArray(adv.settlements) ? adv.settlements : []).filter(function (x) {
        if (!x || !x.id || !childIdSet.has(String(x.childId)) || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return false;
        var key = x.childId + '|' + x.date;   // 同一孩子同一天只保留一筆，防止重複發放
        if (seenSettle[key]) return false;
        seenSettle[key] = true;
        return true;
      }).map(function (x) {
        return {
          id: String(x.id), childId: String(x.childId), date: x.date,
          net: toInt(x.net, 0),
          baseStars: Math.max(0, toInt(x.baseStars, 0)),
          bonusStars: Math.max(0, toInt(x.bonusStars, 0)),
          stars: Math.max(0, toInt(x.stars, 0)),
          paidRecordIds: Array.isArray(x.paidRecordIds) ? x.paidRecordIds.map(String) : [],
          lateIds: Array.isArray(x.lateIds) ? x.lateIds.map(String) : [],   // 已換成星星的「出發後才拿到的加分」紀錄
          latePoints: Math.max(0, toInt(x.latePoints, 0)),                  // 這次結算併入的出發後加分
          resettles: Array.isArray(x.resettles) ? x.resettles : undefined,
          ts: toInt(x.ts, Date.now())
        };
      }),
      // Phase 3：星星帳（購買為負、寶箱／機會為正）
      ledger: (Array.isArray(adv.ledger) ? adv.ledger : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId));
      }).map(function (x) {
        return { id: String(x.id), childId: String(x.childId), date: String(x.date || ''), delta: toInt(x.delta, 0),
          reason: String(x.reason || ''), recordId: x.recordId ? String(x.recordId) : undefined, ts: toInt(x.ts, Date.now()) };
      }),
      // Phase 3：擲骰紀錄（每日上限依此計算）
      rolls: (Array.isArray(adv.rolls) ? adv.rolls : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId)) && /^\d{4}-\d{2}-\d{2}$/.test(x.date);
      }).map(function (x) {
        return { id: String(x.id), childId: String(x.childId), date: x.date, die: x.die === 'd12' ? 'd12' : 'd6',
          kind: x.kind === 'bonus' || x.kind === 'magic' ? x.kind : 'base',   // base＝每日 3 次；bonus＝再來 3 次；magic＝神奇骰子
          value: toInt(x.value, 0), from: toInt(x.from, 0), to: toInt(x.to, 0), ts: toInt(x.ts, Date.now()), limitReset: !!x.limitReset || undefined };
      }),
      // Phase 4：小遊戲「抓住星星」（每孩子每天 1 筆；pending＝停在小遊戲格還沒玩完）
      minigames: (function () {
        var seen = {};
        return (Array.isArray(adv.minigames) ? adv.minigames : []).filter(function (x) {
          if (!x || !x.id || !childIdSet.has(String(x.childId)) || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return false;
          if (x.bonus) return true;                          // 再來 3 次的額外場次不受每天 1 筆限制
          var key = x.childId + '|' + x.date;
          if (seen[key]) return false;
          seen[key] = true;
          return true;
        }).map(function (x) {
          return { id: String(x.id), childId: String(x.childId), date: x.date, tile: toInt(x.tile, 0), bonus: !!x.bonus,
            status: x.status === 'done' || x.status === 'expired' ? x.status : 'pending', caught: Math.max(0, toInt(x.caught, 0)), stars: Math.max(0, toInt(x.stars, 0)),
            ts: toInt(x.ts, Date.now()), doneTs: x.doneTs ? toInt(x.doneTs, 0) : undefined, limitReset: !!x.limitReset || undefined, starCall: !!x.starCall || undefined, game: /^(leaf|fish|lava|tunnel|rail|gem|flight|market|resto|woodpecker|chorus|treehouse)$/.test(x.game || '') ? x.game : undefined,   /* 2026-12-19 補上 tunnel（原本重新整理會變回抓住星星）、金島 rail／gem */ squirrels: x.game === 'leaf' && x.squirrels ? Math.max(0, toInt(x.squirrels, 0)) : undefined,
            lava: x.game === 'lava' && x.lava && typeof x.lava === 'object' ? { easy: x.lava.easy === 'clear' || x.lava.easy === 'rescue' ? x.lava.easy : undefined, hard: x.lava.hard === 'clear' || x.lava.hard === 'rescue' ? x.lava.hard : undefined, king: x.lava.king === 'clear' || x.lava.king === 'rescue' ? x.lava.king : undefined, outcome: x.lava.outcome || undefined } : undefined };
          // game：leaf＝木島落葉找松果、fish＝水島撈魚（2026-11-22 修正：之前重新整理後會被當成抓住星星）、lava＝火島熔岩跳跳路（lava.easy＝簡易版成績）；沒有＝抓住星星
        });
      })(),
      // 結束今日冒險（當天鎖住）
      // 家長重置今天的次數上限：{ id, childId, date, ts }（之後的使用才計入今天的上限）
      limitResets: (Array.isArray(adv.limitResets) ? adv.limitResets : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId)) && /^\d{4}-\d{2}-\d{2}$/.test(x.date);
      }).map(function (x) { return { id: String(x.id), childId: String(x.childId), date: x.date, ts: toInt(x.ts, 0) }; }),
      dayEnds: (Array.isArray(adv.dayEnds) ? adv.dayEnds : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId)) && /^\d{4}-\d{2}-\d{2}$/.test(x.date);
      }).map(function (x) { return { id: String(x.id), childId: String(x.childId), date: x.date, ts: toInt(x.ts, Date.now()) }; }),
      // 地圖上的神祕寶箱：tileId 為空＝還沒出現（下次冒險時出現在角色前方還沒走到的格子）
      mapChests: (Array.isArray(adv.mapChests) ? adv.mapChests : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId));
      }).map(function (x) {
        return { id: String(x.id), childId: String(x.childId), island: String(x.island || 'gold'), source: String(x.source || 'overflow'),
          createdDate: String(x.createdDate || ''), tileId: x.tileId ? String(x.tileId) : '', n: x.tileId ? toInt(x.n, 0) : 0,
          hinted: !!x.hinted, ts: toInt(x.ts, Date.now()) };
      }),
      // 再來 3 次：今天的額外擲骰／小遊戲次數（只在當天有效）
      bonusQuota: (Array.isArray(adv.bonusQuota) ? adv.bonusQuota : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId)) && /^\d{4}-\d{2}-\d{2}$/.test(x.date);
      }).map(function (x) {
        return { id: String(x.id), childId: String(x.childId), date: x.date, rolls: Math.max(0, toInt(x.rolls, 0)), games: Math.max(0, toInt(x.games, 0)), ts: toInt(x.ts, Date.now()) };
      }),
      // 神諭祝福（媽媽加碼）發送紀錄：時間、對象、獎勵、數量、鼓勵文字；seen＝孩子已看過領取畫面
      blessings: (Array.isArray(adv.blessings) ? adv.blessings : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId)) && x.kind;
      }).map(function (x) {
        return { id: String(x.id), childId: String(x.childId), kind: String(x.kind), qty: Math.max(1, toInt(x.qty, 1)),
          message: String(x.message || '').slice(0, 100), date: String(x.date || ''), ts: toInt(x.ts, Date.now()), seen: !!x.seen,
          revoked: x.revoked && typeof x.revoked === 'object' ? { ts: toInt(x.revoked.ts, Date.now()), taken: Math.max(0, toInt(x.revoked.taken, 0)), total: Math.max(0, toInt(x.revoked.total, 0)) } : undefined };
      }),
      // 道具與寶箱紀錄：取得、開箱、使用（時間、孩子、道具、來源、結果）
      itemLog: (Array.isArray(adv.itemLog) ? adv.itemLog : []).filter(function (x) {
        return x && x.id && childIdSet.has(String(x.childId));
      }).map(function (x) {
        return { id: String(x.id), childId: String(x.childId), action: String(x.action || ''), item: String(x.item || ''),
          qty: toInt(x.qty, 1), source: String(x.source || ''), result: String(x.result || ''), date: String(x.date || ''), ts: toInt(x.ts, Date.now()), limitReset: !!x.limitReset || undefined };
      }),
      // Phase 3：每個孩子的棋子位置、角色、背包
      players: (function () {
        var src = adv.players && typeof adv.players === 'object' ? adv.players : {};
        var out = {};
        Object.keys(src).forEach(function (cid) {
          if (!childIdSet.has(cid)) return;
          var p = src[cid] || {};
          var bag = p.bag && typeof p.bag === 'object' ? p.bag : {};
          out[cid] = {
            island: String(p.island || 'gold'),
            pos: Math.max(0, toInt(p.pos, 0)),
            tileId: p.tileId ? String(p.tileId) : '',  // 穩定格子 ID；舊存檔沒有時由 game.js 依 pos 對應
            character: String(p.character || ''),
            medalArmed: !!p.medalArmed,   // 好運金牌已啟用（下一次寶箱／機會效果 2 次）
            looted: Array.isArray(p.looted) ? p.looted.map(String) : [],
            dayStart: p.dayStart && /^\d{4}-\d{2}-\d{2}$/.test(p.dayStart.date) ? { date: p.dayStart.date, pos: Math.max(0, toInt(p.dayStart.pos, 0)) } : null,   // 被寶物磁鐵吸走的一般寶箱格（這一輪停上去不再給獎勵）
            pendingRoll: p.pendingRoll && p.pendingRoll.rollId ? {   // 已擲出還沒前進（命運重骰券可用）
              rollId: String(p.pendingRoll.rollId), die: ['d6', 'd12', 'magic'].indexOf(p.pendingRoll.die) >= 0 ? p.pendingRoll.die : 'd6',
              kind: String(p.pendingRoll.kind || 'base'), sides: toInt(p.pendingRoll.sides, 6) === 12 ? 12 : 6,
              value: Math.max(1, toInt(p.pendingRoll.value, 1)), from: Math.max(0, toInt(p.pendingRoll.from, 0)), rerolled: !!p.pendingRoll.rerolled, lap: !!p.pendingRoll.lap,
              travel: p.pendingRoll.travel && p.pendingRoll.travel.island ? { island: String(p.pendingRoll.travel.island), name: String(p.pendingRoll.travel.name || '') } : null } : null,
            laps: Math.max(0, toInt(p.laps, 0)),   // 走完目前開放區域幾輪
            goldClears: Math.max(0, toInt(p.goldClears, 0)),   // 金島通關次數（走到第 100 格）
            towerIntro: !!p.towerIntro,   // 能源主塔：技師已主動求助過
            storyAsk: null,   // 2026-12-15 整座島重置拿掉：舊的詢問一律清掉
            // 2026-12-15 五島全通（docs/earth/FIVE_ISLAND_CLEAR_SPEC.md 第 2 節）；舊存檔看過開幕（story.opening）的補 allClear 在 game.js getPlayer
            allClear: !!p.allClear,
            wp20: !!p.wp20,
            th59: !!p.th59,   // 2026-12-19 木島第 59 格疊木頭蓋樹屋：舊存檔補完成只做一次
            ch50: !!p.ch50,   // 2026-12-19 木島第 50 格森林合唱團：舊存檔補完成只做一次   // 2026-12-19 木島第 20 格啄木鳥：舊存檔補完成只做一次（game.js getPlayer）
            title: typeof p.title === 'string' ? p.title.slice(0, 20) : '',
            flyDay: /^\d{4}-\d{2}-\d{2}$/.test(p.flyDay || '') ? p.flyDay : '',
            climbStarDay: /^\d{4}-\d{2}-\d{2}$/.test(p.climbStarDay || '') ? p.climbStarDay : '',
            replay: p.replay && typeof p.replay === 'object' ? JSON.parse(JSON.stringify(p.replay)) : {},
            // 2026-12-16 外島特產庫存、第 97 格每頁重做日期（數值在 game.js getPlayer 再檢查上限）
            specials: p.specials && typeof p.specials === 'object' ? JSON.parse(JSON.stringify(p.specials)) : {},
            tripRedo: p.tripRedo && typeof p.tripRedo === 'object' ? JSON.parse(JSON.stringify(p.tripRedo)) : {},
            replayHold: p.replayHold && typeof p.replayHold === 'object' && p.replayHold.left >= 0 ? { group: String(p.replayHold.group || ''), tile: Number(p.replayHold.tile) || 0, left: Math.max(0, Math.floor(p.replayHold.left)) } : null,
            story: (function () {   // 金島劇情完成日期 { ore, rail, tower }
              var o = {}, src2 = p.story && typeof p.story === 'object' ? p.story : {};
              Object.keys(src2).forEach(function (k) { if (/^\d{4}-\d{2}-\d{2}$/.test(src2[k])) o[k] = src2[k]; });
              return o;
            })(),
            water: (function () {   // 水島故事進度（2026-11-17）
              var w = p.water && typeof p.water === 'object' ? p.water : {}, seen = {};
              if (w.seen && typeof w.seen === 'object') Object.keys(w.seen).forEach(function (k) { if (/^[a-z0-9]{1,16}$/.test(k) && w.seen[k]) seen[k] = true; });
              return { seen: seen, bucket: !!w.bucket, bottle: !!w.bottle, welcomed: !!w.welcomed, rulesSeen: !!w.rulesSeen, bossStage: Math.max(0, Math.min(3, toInt(w.bossStage, 0))), folkMet: !!w.folkMet, fishCaught: Math.max(0, Math.min(99, toInt(w.fishCaught, 0))) };   // fishCaught：2026-11-19 第 34 格撈魚累積   // folkMet：2026-11-18 看過結尾的火島居民
            })(),
            tunnelUnlocked: /^\d{4}-\d{2}-\d{2}$/.test(p.tunnelUnlocked || '') ? p.tunnelUnlocked : undefined,   // 2026-12-03 第 80 格第 2 天搭過火山隧道快車的日期（第 5 批）
            belugaFeed: (function () {   // 2026-12-02 家長：魚桶存魚、每天餵小白鯨 1 次（stock＝魚桶裡的魚、count＝餵過幾次、date＝最近一次餵的日期）
              var b = p.belugaFeed && typeof p.belugaFeed === 'object' ? p.belugaFeed : {};
              return { stock: Math.max(0, Math.min(99, toInt(b.stock, 0))), count: Math.max(0, toInt(b.count, 0)), date: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : undefined };
            })(),
            fire: (function () {   // 火島故事進度（2026-11-29）：洛洛登場、沿路短句、奇怪的黑塊
              var f = p.fire && typeof p.fire === 'object' ? p.fire : {}, seen = {};
              if (f.seen && typeof f.seen === 'object') Object.keys(f.seen).forEach(function (k) { if (/^[a-z0-9]{1,16}$/.test(k) && f.seen[k]) seen[k] = true; });
              return { intro: !!f.intro, seen: seen, block: !!f.block, friend: !!f.friend, d1: Math.max(0, Math.min(3, toInt(f.d1, 0))), d2: Math.max(0, Math.min(3, toInt(f.d2, 0))), d3: Math.max(0, Math.min(1, toInt(f.d3, 0))), done80: !!f.done80, crew: !!f.crew, launched: !!f.launched, droneOpen: /^\d{4}-\d{2}-\d{2}$/.test(f.droneOpen || '') ? f.droneOpen : undefined, restDate: /^\d{4}-\d{2}-\d{2}$/.test(f.restDate || '') ? f.restDate : undefined };   // 2026-12-01 第 80 格第 1 天進度、劇情日；2026-12-03 第 2、3 天進度（d2、d3）、done80＝第 80 格三天都演完過（重玩時一天演完）、droneOpen＝無人機小遊戲開了還沒結算的日期；2026-12-04 第 6 批：crew＝火箭搶修隊全對（成就）、launched＝看過火箭發射（重玩可略過對話）
            })(),
            // 齒輪小屋（2026-11-19；2026-11-23 補上：之前重新載入會被洗掉，神祕寶箱可能重複給）
            gearHouse: (function () {
              var g = p.gearHouse && typeof p.gearHouse === 'object' ? p.gearHouse : {}, day = function (d) { return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined; };
              return { plays: Math.max(0, toInt(g.plays, 0)), giftDone: day(g.giftDone), chestDate: day(g.chestDate), wakeChestDate: day(g.wakeChestDate) };   // wakeChestDate：2026-12-16 第 53 格重玩小齒起床拿寶箱的日期
            })(),
            earthBest: (function () { var b = p.earthBest && typeof p.earthBest === 'object' ? p.earthBest : {}, o = {}; Object.keys(b).forEach(function (k) { if (/^[a-zA-Z]{1,20}$/.test(k) && typeof b[k] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b[k])) o[k] = b[k]; }); return o; })(),   // 2026-12-20 土島成就第一次達成日期
            lavaBest: (function () { var b = p.lavaBest && typeof p.lavaBest === 'object' ? p.lavaBest : {}, o = {}; ['easy', 'hard', 'king'].forEach(function (k) { if (typeof b[k] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b[k])) o[k] = b[k]; }); return o; })(),   // 熔岩跳跳路各關第一次正常過關日期（成就）
            lavaDemo: typeof p.lavaDemo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lavaDemo) ? p.lavaDemo : undefined,   // 熔岩跳跳路：洛洛示範看過的日期
            // 換島：其他島的保存進度 { 島: { laps, maxReached } }、金島以外的通關次數 { 島: 次數 }
            islands: (function () {
              var o = {}, src2 = p.islands && typeof p.islands === 'object' ? p.islands : {};
              Object.keys(src2).forEach(function (k) { var v = src2[k] || {}; o[k] = { laps: Math.max(0, toInt(v.laps, 0)), maxReached: Math.max(0, toInt(v.maxReached, 0)) }; });
              return o;
            })(),
            islandClears: (function () {
              var o = {}, src2 = p.islandClears && typeof p.islandClears === 'object' ? p.islandClears : {};
              Object.keys(src2).forEach(function (k) { o[k] = Math.max(0, toInt(src2[k], 0)); });
              return o;
            })(),
            // 2026-12-12 補上：土島進度、小板板作品、島嶼幣、餐廳裝飾之前沒列在這裡，重新載入會被洗掉（內容由 game.js 的 getPlayer 再整理）
            earth: p.earth && typeof p.earth === 'object' ? JSON.parse(JSON.stringify(p.earth)) : undefined,
            boardArt: p.boardArt && typeof p.boardArt === 'object' ? JSON.parse(JSON.stringify(p.boardArt)) : undefined,
            coins: Math.max(0, toInt(p.coins, 0)),
            job: p.job && typeof p.job === 'object' ? JSON.parse(JSON.stringify(p.job)) : undefined,   // 2026-12-12 小小職人
            jobCount: p.jobCount && typeof p.jobCount === 'object' ? JSON.parse(JSON.stringify(p.jobCount)) : undefined,
            fridge: Array.isArray(p.fridge) ? JSON.parse(JSON.stringify(p.fridge)) : undefined,   // 2026-12-20 我的餐廳：冰箱、餐廳日、壞掉的材料（內容由 game.js 的 getPlayer 再整理）
            specialLots: p.specialLots && typeof p.specialLots === 'object' ? JSON.parse(JSON.stringify(p.specialLots)) : undefined,   // 2026-12-21 特產每批放了幾天
            biz: p.biz && typeof p.biz === 'object' ? JSON.parse(JSON.stringify(p.biz)) : undefined,   // 2026-12-21 我的餐廳 3b 營業
            bizLast: p.bizLast && typeof p.bizLast === 'object' ? JSON.parse(JSON.stringify(p.bizLast)) : undefined,
            bizRep: p.bizRep || undefined,
            restoDay: p.restoDay && typeof p.restoDay === 'object' ? JSON.parse(JSON.stringify(p.restoDay)) : undefined,
            fridgeWaste: p.fridgeWaste && typeof p.fridgeWaste === 'object' ? JSON.parse(JSON.stringify(p.fridgeWaste)) : undefined,
            tools: Array.isArray(p.tools) ? p.tools.filter(function (t) { return typeof t === 'string'; }) : undefined,   // 2026-12-20 小小職人買的工具（內容由 game.js 的 getPlayer 再整理）
            restoDeco: p.restoDeco && typeof p.restoDeco === 'object' ? JSON.parse(JSON.stringify(p.restoDeco)) : undefined,
            videosSeen: (function () {   // 2026-12-22 AI 短影片：看過哪幾支（docs/VIDEO_PLAN.md 2-7；冒險回憶用），舊存檔補 {}
              var v = p.videosSeen && typeof p.videosSeen === 'object' ? p.videosSeen : {}, o = {};
              Object.keys(v).forEach(function (k) { if (/^[a-z_]{1,16}$/.test(k) && v[k]) o[k] = true; });
              return o;
            })(),
            xmas: p.xmas && typeof p.xmas === 'object' && ('metDate' in p.xmas || 'count' in p.xmas) ? {   // 2026-12-23 聖誕活動（家長改版）：位置跨天保留；metDate＝最後碰到的日期（隔天休息）；gift＝碰到了、禮物盒還沒打開（docs/XMAS_EVENT_PLAN.md）
              pos: p.xmas.pos == null ? null : Math.max(0, toInt(p.xmas.pos, 0)), island: String(p.xmas.island || ''),
              metDate: /^\d{4}-\d{2}-\d{2}$/.test(p.xmas.metDate) ? p.xmas.metDate : '', count: Math.max(0, toInt(p.xmas.count, 0)), gift: !!p.xmas.gift } : null,
            xmasCards: (Array.isArray(p.xmasCards) ? p.xmasCards : []).filter(function (c) {   // 2026-12-24 聖誕賀卡：每年一張、永久保留（docs/XMAS_EVENT_PLAN.md 第 7 節），舊存檔補 []
              return c && typeof c === 'object' && toInt(c.year, 0) > 2000 && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && Array.isArray(c.lines);
            }).map(function (c) {
              return { year: toInt(c.year, 0), date: c.date, lines: c.lines.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 3), gift: String(c.gift || '').slice(0, 30), seen: !!c.seen };
            }),
            ddNight: typeof p.ddNight === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.ddNight) ? p.ddNight : '',   // 2026-12-23 點點：骰子和前進道具都用完的晚安提醒，今天跳過的日期（docs/MASCOT_DIANDIAN_PLAN.md 1-D）
            maxReached: Math.max(toInt(p.maxReached, 0), toInt(p.pos, 0)),   // 曾經到過最遠的格子（成就用）
            starterGift: !!p.starterGift,
            starterBuy: !!p.starterBuy,   // 新手任務「去商店買 1 顆 6 面骰」已完成（送過 1 顆）
            tutorial: ['stars', 'shop', 'buy', 'roll', 'move', 'done'].indexOf(p.tutorial) >= 0 ? p.tutorial : '',   // 2026-11-19 冒險新手引導進度   // 2026-11-19 第一次出發的新手禮（6 面骰 ×2）已送過
            stats: { chests: Math.max(0, toInt(p.stats && p.stats.chests, 0)), mystery: Math.max(0, toInt(p.stats && p.stats.mystery, 0)),
              // 2026-12-24 土島新玩法成就：做過的職業、賣出過的料理、餐廳營業 profit 累計
              jobKinds: p.stats && p.stats.jobKinds && typeof p.stats.jobKinds === 'object' ? JSON.parse(JSON.stringify(p.stats.jobKinds)) : {},
              restoSold: p.stats && p.stats.restoSold && typeof p.stats.restoSold === 'object' ? JSON.parse(JSON.stringify(p.stats.restoSold)) : {},
              restoProfit: Math.max(0, toInt(p.stats && p.stats.restoProfit, 0)) },   // 開過的一般寶箱／神祕寶箱數
            bag: BAG_KEYS.reduce(function (o, k) { o[k] = Math.max(0, toInt(bag[k], 0)); return o; }, {})
          };
        });
        return out;
      })()
    };

    // 頭像統一為 8 種冒險夥伴：舊版表情符號頭像 → 已選的冒險夥伴，否則依順序分配；並同步到冒險棋子
    d.children.forEach(function (c, idx) {
      var p = d.adventure.players[c.id];
      if (!isCharacter(c.avatar)) c.avatar = p && isCharacter(p.character) ? p.character : CHARACTER_IDS[idx % CHARACTER_IDS.length];
      if (p) p.character = c.avatar;
    });

    var itemIdSet = new Set(d.items.map(function (i) { return i.id; }));
    var challenges = Array.isArray(d.challenges) ? d.challenges : [];
    d.challenges = challenges.filter(function (c) { return c && c.id; }).map(function (c) {
      var metric = c.metric === 'net' ? 'net' : 'item';
      return {
        id: String(c.id),
        name: String(c.name || '未命名挑戰'),
        childIds: c.childIds === 'all' || !Array.isArray(c.childIds) ? 'all'
          : c.childIds.map(String).filter(function (id) { return childIdSet.has(id); }),
        metric: metric,
        itemId: metric === 'item' && c.itemId && itemIdSet.has(String(c.itemId)) ? String(c.itemId) : null,
        target: Math.max(1, toInt(c.target, 1)),
        rewardPoints: Math.max(0, toInt(c.rewardPoints, 0)),
        rewardStars: Math.max(0, toInt(c.rewardStars, 0)),
        createdAt: toInt(c.createdAt, Date.now())
      };
    });

    return d;
  }

  // ---------- 儲存介面 ----------
  function memoryStorage() {
    var m = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; }
    };
  }

  // ---------- Store ----------
  /**
   * @param {object} opts
   * @param {Storage} [opts.storage] 預設 localStorage
   * @param {() => Date} [opts.now] 測試用時間注入
   * @param {boolean} [opts.seed] 無資料時是否放入範例項目（預設 true）
   */
  function Store(opts) {
    opts = opts || {};
    this.storage = opts.storage || (typeof localStorage !== 'undefined' ? localStorage : memoryStorage());
    this.now = opts.now || function () { return new Date(); };
    this.random = opts.random || Math.random; // 遊戲隨機數（測試時可注入）
    this.seed = opts.seed !== false;
    this.listeners = [];
    this.load();
    if (this._initMilestones && this._initMilestones()) this.save();   // 舊存檔：里程碑從功能上線當下開始算（不補發）
    if (this._initBackup()) this.save();
    this.snapReady = this._initSnapshots(opts.snapBackend);   // 自動備份（非同步）
  }

  // ----- 自動備份（每天第一次開啟時存一份完整資料，保留最近 7 天；還原或載入備份檔前另存「還原前」） -----
  // 備份放在 IndexedDB（容量大，不和主資料搶 localStorage 的約 5MB 空間）；沒有 IndexedDB 時退回 localStorage 並限制大小。
  var SNAP_KEY = STORAGE_KEY + '-snapshots', SNAP_DAYS = 7, SNAP_DB = 'cgp-snapshots';
  /** 記憶體備份區（測試用） */
  function memorySnapBackend() {
    var m = {};
    return {
      kind: 'memory',
      list: function () { return Promise.resolve(Object.keys(m).map(function (k) { return m[k]; })); },
      get: function (id) { return Promise.resolve(m[id] || null); },
      put: function (x) { m[x.id] = x; return Promise.resolve(true); },
      remove: function (id) { delete m[id]; return Promise.resolve(); },
      clear: function () { m = {}; return Promise.resolve(); }
    };
  }
  /** localStorage 備份區（沒有 IndexedDB 時；空間不足時從最舊的每日備份開始刪） */
  function localSnapBackend(storage) {
    function read() { try { var a = JSON.parse(storage.getItem(SNAP_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function write(list) {
      for (;;) {
        try { storage.setItem(SNAP_KEY, JSON.stringify(list)); return true; } catch (e) {
          var i = list.findIndex(function (x) { return x.kind === 'daily'; });
          if (i < 0 || list.filter(function (x) { return x.kind === 'daily'; }).length <= 1) return false;
          list.splice(i, 1);
        }
      }
    }
    return {
      kind: 'local',
      list: function () { return Promise.resolve(read()); },
      get: function (id) { return Promise.resolve(read().find(function (x) { return x.id === id; }) || null); },
      put: function (x) { var l = read().filter(function (y) { return y.id !== x.id; }); l.push(x); return Promise.resolve(write(l)); },
      remove: function (id) { write(read().filter(function (x) { return x.id !== id; })); return Promise.resolve(); },
      clear: function () { try { storage.removeItem(SNAP_KEY); } catch (e) { /* ignore */ } return Promise.resolve(); }
    };
  }
  /** IndexedDB 備份區 */
  function idbSnapBackend(idb) {
    var dbp = null;
    function db() {
      if (!dbp) dbp = new Promise(function (resolve, reject) {
        var rq = idb.open(SNAP_DB, 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('snaps', { keyPath: 'id' }); };
        rq.onsuccess = function () { resolve(rq.result); };
        rq.onerror = function () { reject(rq.error); };
      });
      return dbp;
    }
    function run(mode, fn) {
      return db().then(function (d) {
        return new Promise(function (resolve, reject) {
          var tx = d.transaction('snaps', mode), st = tx.objectStore('snaps'), out;
          var rq = fn(st);
          if (rq) rq.onsuccess = function () { out = rq.result; };
          tx.oncomplete = function () { resolve(out); };
          tx.onerror = tx.onabort = function () { reject(tx.error); };
        });
      });
    }
    return {
      kind: 'indexeddb',
      list: function () { return run('readonly', function (st) { return st.getAll(); }).then(function (a) { return a || []; }); },
      get: function (id) { return run('readonly', function (st) { return st.get(id); }).then(function (x) { return x || null; }); },
      put: function (x) { return run('readwrite', function (st) { st.put(x); }).then(function () { return true; }); },
      remove: function (id) { return run('readwrite', function (st) { st.delete(id); }); },
      clear: function () { return run('readwrite', function (st) { st.clear(); }); }
    };
  }
  function indexOf(x) { return { id: x.id, kind: x.kind, date: x.date, ts: x.ts, summary: x.summary }; }
  /** 啟動：選備份區、把舊的 localStorage 備份搬到 IndexedDB、讀索引、存今天的備份 */
  Store.prototype._initSnapshots = function (backend) {
    var self = this;
    this._snapIndex = [];
    this._snaps = backend || (typeof indexedDB !== 'undefined' && indexedDB ? idbSnapBackend(indexedDB) : localSnapBackend(this.storage));
    var chain = Promise.resolve();
    if (this._snaps.kind === 'indexeddb') {
      var legacy = localSnapBackend(this.storage);
      chain = legacy.list().then(function (old) {
        if (!old.length) return;
        return Promise.all(old.map(function (x) { return self._snaps.put(x); })).then(function () { return legacy.clear(); });
      });
    }
    return chain.then(function () { return self._snaps.list(); })
      .then(function (all) { self._snapIndex = all.map(indexOf); return self.dailySnapshot(); })
      .catch(function (e) {
        // IndexedDB 無法使用（例如無痕模式）：改用 localStorage
        if (self._snaps.kind !== 'indexeddb') return false;
        self._snaps = localSnapBackend(self.storage);
        return self._snaps.list().then(function (all) { self._snapIndex = all.map(indexOf); return self.dailySnapshot(); });
      });
  };
  Store.prototype._snap = function (kind) {
    var d = this.data, now = this.now();
    return { id: uid(), kind: kind, date: dateKey(now), ts: now.getTime(),
      summary: { children: d.children.length, records: d.records.length }, data: JSON.stringify(d) };
  };
  Store.prototype._putSnap = function (snap) {
    var self = this;
    this._snapIndex = this._snapIndex.filter(function (x) { return x.id !== snap.id; }).concat([indexOf(snap)]);
    return this._snaps.put(snap).then(function (ok) {
      if (ok === false) self._snapIndex = self._snapIndex.filter(function (x) { return x.id !== snap.id; });   // 存不進去
      return self._snaps.kind === 'local' ? self._snaps.list().then(function (all) { self._snapIndex = all.map(indexOf); return ok; }) : ok;
    });
  };
  /** 今天還沒有自動備份就存一份（＝今天開始時的狀態），只保留最近 7 天 @returns Promise<boolean> */
  Store.prototype.dailySnapshot = function () {
    var self = this, today = this.today();
    if (this._snapIndex.some(function (x) { return x.kind === 'daily' && x.date === today; })) return Promise.resolve(false);
    var snap = this._snap('daily');
    return this._putSnap(snap).then(function (ok) {
      var daily = self._snapIndex.filter(function (x) { return x.kind === 'daily'; }).sort(function (a, b) { return a.ts - b.ts; });
      var drop = daily.slice(0, Math.max(0, daily.length - SNAP_DAYS));
      self._snapIndex = self._snapIndex.filter(function (x) { return drop.indexOf(x) < 0; });
      return Promise.all(drop.map(function (x) { return self._snaps.remove(x.id); })).then(function () { return ok !== false; });
    });
  };
  /** 備份清單（新的在前，不含資料本體） */
  Store.prototype.getSnapshots = function () {
    return this._snapIndex.map(function (x) { return Object.assign({}, x); }).sort(function (a, b) { return b.ts - a.ts; });
  };
  /** 覆蓋資料前先存「還原前」的狀態（只保留最新一份）。內容當下就複製，寫入在背景完成 */
  Store.prototype._snapBefore = function () {
    var self = this, snap = this._snap('before');
    var old = this._snapIndex.filter(function (x) { return x.kind === 'before'; });
    this._snapIndex = this._snapIndex.filter(function (x) { return x.kind !== 'before'; }).concat([indexOf(snap)]);   // 清單立即更新
    this._snapWrite = Promise.all(old.map(function (x) { return self._snaps.remove(x.id); })).then(function () { return self._putSnap(snap); });
    return this._snapWrite;
  };
  /** 刪除一份自動備份（需家長解鎖）@returns Promise */
  Store.prototype.deleteSnapshot = function (id) {
    this._requireParent();
    var self = this;
    if (!this._snapIndex.some(function (x) { return x.id === id; })) return Promise.reject(new Error('找不到這份備份'));
    this._snapIndex = this._snapIndex.filter(function (x) { return x.id !== id; });   // 清單立即更新
    return (this._snapWrite || Promise.resolve()).then(function () { return self._snaps.remove(id); });
  };
  /** 還原到某一份自動備份（需家長解鎖）；整個 App 回到那時的狀態 @returns Promise */
  Store.prototype.restoreSnapshot = function (id) {
    this._requireParent();
    var self = this;
    return (this._snapWrite || Promise.resolve()).then(function () { return self._snaps.get(id); }).then(function (snap) {   // 等背景寫入完成
      if (!snap) throw new Error('找不到這份備份');
      var data;
      try { data = migrate(JSON.parse(snap.data)); } catch (e) { throw new Error('這份備份已損毀，無法還原'); }
      var before = self._snapBefore();
      self.data = data;
      if (self._initMilestones) self._initMilestones();
      self._initBackup();
      self.save();
      return before.then(function () { return snap; });
    });
  };

  Store.prototype.load = function () {
    var text = null;
    try { text = this.storage.getItem(STORAGE_KEY); } catch (e) { text = null; }
    if (text) {
      try {
        this.data = migrate(JSON.parse(text));
        return;
      } catch (e) {
        // 資料損毀：保留原始內容於備份鍵，避免直接覆蓋
        try { this.storage.setItem(STORAGE_KEY + '-corrupt-' + Date.now(), text); } catch (e2) { /* ignore */ }
      }
    }
    this.data = this.seed ? defaultData() : emptyData();
    this.save();
  };

  /** 主資料接近 localStorage 上限（約 5MB）的警示門檻（字元數） */
  var STORAGE_WARN_CHARS = 3500000;
  /** 介面用的旗標（新手導覽看過了、新手步驟收起來）；只接受 true／false */
  Store.prototype.setFlag = function (name, value) {
    if (['tourSeen', 'tipsDone', 'rulesSeen'].indexOf(name) < 0) throw new Error('不明的旗標');
    this.data.flags[name] = !!value;
    this.save();
  };
  /** 2026-12-23 點點：設定頁這個分頁的說明看過了 */
  Store.prototype.setDdTip = function (tab) {
    if (!/^[a-z]{1,16}$/.test(tab)) throw new Error('不明的分頁');
    if (!this.data.flags.ddTips) this.data.flags.ddTips = {};
    this.data.flags.ddTips[tab] = true;
    this.save();
  };
  Store.prototype.save = function () {
    try {
      var text = JSON.stringify(this.data);
      this.storageUsed = text.length;
      this.storageNearFull = text.length > STORAGE_WARN_CHARS;
      this.storage.setItem(STORAGE_KEY, text);
      this.storageError = null;
    } catch (e) {
      // 儲存空間已滿或被封鎖：資料仍保留在記憶體中，介面可提示使用者匯出備份
      this.storageError = e;
    }
    var self = this;
    this.listeners.forEach(function (fn) { fn(self); });
  };

  Store.prototype.subscribe = function (fn) { this.listeners.push(fn); };

  Store.prototype.today = function () { return dateKey(this.now()); };

  // ----- 孩子 -----
  Store.prototype.getChildren = function () { return this.data.children.slice(); };
  Store.prototype.getChild = function (id) {
    return this.data.children.find(function (c) { return c.id === id; }) || null;
  };

  Store.prototype.addChild = function (input) {
    var name = String(input.name || '').trim();
    if (!name) throw new Error('請輸入孩子名稱');
    var c = {
      id: uid(),
      name: name,
      avatar: isCharacter(input.avatar) ? input.avatar : this._nextCharacter(),
      color: safeColor(input.color),
      startPoints: toInt(input.startPoints, 0),
      title: String(input.title || '').trim(),
      badge: String(input.badge || ''),
      weeklyGoal: Math.max(0, toInt(input.weeklyGoal, 0)),
      createdAt: this.now().getTime(),
      tester: !!input.tester
    };
    this.data.children.push(c);
    if (this._initMilestones) this._initMilestones();   // 新孩子：里程碑從起始點數開始算
    this.save();
    return c;
  };

  Store.prototype.updateChild = function (id, patch) {
    var c = this.getChild(id);
    if (!c) throw new Error('找不到孩子');
    if (patch.name != null) {
      var name = String(patch.name).trim();
      if (!name) throw new Error('請輸入孩子名稱');
      c.name = name;
    }
    if (patch.avatar != null) {
      if (!isCharacter(patch.avatar)) throw new Error('請選擇一個冒險夥伴當頭像');
      c.avatar = patch.avatar;
      var pl = this.data.adventure.players[id];
      if (pl) pl.character = c.avatar;
    }
    if (patch.color != null) c.color = patch.color;
    if (patch.startPoints != null) c.startPoints = toInt(patch.startPoints, 0);
    if (patch.title != null) c.title = String(patch.title).trim();
    if (patch.badge != null) c.badge = String(patch.badge);
    if (patch.weeklyGoal != null) c.weeklyGoal = Math.max(0, toInt(patch.weeklyGoal, 0));
    this.save();
    return c;
  };

  /** 新孩子的預設頭像：還沒被用過的第一隻夥伴 */
  Store.prototype._nextCharacter = function () {
    var used = this.data.children.map(function (c) { return c.avatar; });
    return CHARACTER_IDS.find(function (id) { return used.indexOf(id) < 0; }) || CHARACTER_IDS[this.data.children.length % CHARACTER_IDS.length];
  };

  Store.prototype.deleteChild = function (id) {
    this.data.children = this.data.children.filter(function (c) { return c.id !== id; });
    this.data.records = this.data.records.filter(function (r) { return r.childId !== id; });
    this.data.specialTasks = this.data.specialTasks.filter(function (t) { return t.childId !== id; });
    var adv = this.data.adventure;
    adv.settlements = adv.settlements.filter(function (x) { return x.childId !== id; });
    adv.ledger = adv.ledger.filter(function (x) { return x.childId !== id; });
    adv.rolls = adv.rolls.filter(function (x) { return x.childId !== id; });
    adv.minigames = adv.minigames.filter(function (x) { return x.childId !== id; });
    adv.bonusQuota = adv.bonusQuota.filter(function (x) { return x.childId !== id; });
    adv.mapChests = adv.mapChests.filter(function (x) { return x.childId !== id; });
    adv.dayEnds = adv.dayEnds.filter(function (x) { return x.childId !== id; });
    adv.limitResets = (adv.limitResets || []).filter(function (x) { return x.childId !== id; });
    delete this.data.milestones[id];
    if (this.data.carry) delete this.data.carry[id];
    delete this.data.achievements[id];
    adv.blessings = adv.blessings.filter(function (x) { return x.childId !== id; });
    adv.itemLog = adv.itemLog.filter(function (x) { return x.childId !== id; });
    delete adv.players[id];
    if (this.data.settings && this.data.settings.xmasCardMsg) delete this.data.settings.xmasCardMsg[id];
    this.data.items.concat(this.data.challenges).forEach(function (i) {
      if (Array.isArray(i.childIds)) i.childIds = i.childIds.filter(function (cid) { return cid !== id; });
    });
    this.save();
  };

  // ----- 規則項目（加分 / 扣分 / 任務） -----
  Store.prototype.getItem = function (id) {
    return this.data.items.find(function (i) { return i.id === id; }) || null;
  };

  Store.prototype.getItems = function (kind) {
    return this.data.items.filter(function (i) { return !kind || i.kind === kind; });
  };

  Store.prototype.addItem = function (input) {
    if (ITEM_KINDS.indexOf(input.kind) < 0) throw new Error('項目類型不正確');
    var name = String(input.name || '').trim();
    if (!name) throw new Error('請輸入名稱');
    var item = {
      id: uid(),
      kind: input.kind,
      name: name,
      points: normalizeItemPoints(input.kind, input.points),
      childIds: this._normalizeChildIds(input.childIds),
      frequency: normalizeFrequency(input.frequency),
      custom: !!input.custom,
      stars: Math.max(0, toInt(input.stars, 0)),
      sourceId: input.sourceId ? String(input.sourceId) : null,
      createdAt: this.now().getTime(),
      grad: normalizeGrad(input.kind, input.grad)
    };
    this.data.items.push(item);
    this.save();
    return item;
  };

  Store.prototype.updateItem = function (id, patch) {
    var item = this.getItem(id);
    if (!item) throw new Error('找不到項目');
    if (patch.name != null) {
      var name = String(patch.name).trim();
      if (!name) throw new Error('請輸入名稱');
      item.name = name;
    }
    if (patch.kind != null && patch.kind !== item.kind) {
      // 加分與每日任務可互相切換（兩者都是加分）；扣分不可改成加分，以免正負號混淆
      var pair = ['bonus', 'task'];
      if (pair.indexOf(patch.kind) < 0 || pair.indexOf(item.kind) < 0) throw new Error('扣分項目不能改成加分');
      item.kind = patch.kind;
      if (item.kind === 'task') item.custom = false;
    }
    if (patch.points != null) item.points = normalizeItemPoints(item.kind, patch.points);
    if (patch.childIds != null) item.childIds = this._normalizeChildIds(patch.childIds);
    if (patch.frequency != null) item.frequency = normalizeFrequency(patch.frequency);
    if (patch.grad != null) item.grad = normalizeGrad(item.kind, Object.assign({}, item.grad, patch.grad));
    if (patch.custom != null) item.custom = !!patch.custom;
    if (patch.stars != null) item.stars = Math.max(0, toInt(patch.stars, 0));
    this.save();
    return item;
  };

  Store.prototype.deleteItem = function (id) {
    // 歷史紀錄保留名稱快照，不受刪除影響
    this.data.items = this.data.items.filter(function (i) { return i.id !== id; });
    this.data.challenges.forEach(function (c) { if (c.itemId === id) c.itemId = null; });
    this.save();
  };

  Store.prototype._normalizeChildIds = function (childIds) {
    if (childIds === 'all' || childIds == null) return 'all';
    var valid = new Set(this.data.children.map(function (c) { return c.id; }));
    var ids = Array.from(new Set((childIds || []).map(String))).filter(function (id) { return valid.has(id); });
    if (!ids.length) throw new Error('請至少選擇一位孩子');
    return ids;
  };

  Store.prototype.appliesTo = function (item, childId) {
    return item.childIds === 'all' || item.childIds.indexOf(childId) >= 0;
  };

  Store.prototype.getItemsFor = function (childId, kind) {
    var self = this;
    return this.data.items.filter(function (i) { return i.kind === kind && self.appliesTo(i, childId); });
  };

  // ----- 獎勵 -----
  Store.prototype.getRewards = function () { return this.data.rewards.slice(); };
  Store.prototype.getReward = function (id) {
    return this.data.rewards.find(function (r) { return r.id === id; }) || null;
  };
  Store.prototype.addReward = function (input) {
    var name = String(input.name || '').trim();
    if (!name) throw new Error('請輸入獎勵名稱');
    var r = { id: uid(), name: name, cost: Math.abs(toInt(input.cost, 0)), currency: input.currency === 'stars' ? 'stars' : 'points', createdAt: this.now().getTime() };
    this.data.rewards.push(r);
    this.save();
    return r;
  };
  Store.prototype.updateReward = function (id, patch) {
    var r = this.getReward(id);
    if (!r) throw new Error('找不到獎勵');
    if (patch.name != null) {
      var name = String(patch.name).trim();
      if (!name) throw new Error('請輸入獎勵名稱');
      r.name = name;
    }
    if (patch.cost != null) r.cost = Math.abs(toInt(patch.cost, 0));
    if (patch.currency != null) r.currency = patch.currency === 'stars' ? 'stars' : 'points';
    this.save();
    return r;
  };
  Store.prototype.deleteReward = function (id) {
    this.data.rewards = this.data.rewards.filter(function (r) { return r.id !== id; });
    this.save();
  };

  // ----- 家長密碼（保護整個設定與神諭祝福） -----
  function pinHash(pin, salt) {
    var h = 0x811c9dc5, s = salt + ':' + pin;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  Store.prototype.hasParentPin = function () { return !!this.data.parentPin; };
  /** 設定或更換家長密碼（4 位數字）。已有密碼時需先解鎖（或通過忘記密碼驗證） */
  Store.prototype.setParentPin = function (pin) {
    if (!/^\d{4}$/.test(String(pin))) throw new Error('請輸入 4 位數字');
    if (this.data.parentPin && !this._parentUnlocked) throw new Error('需要先輸入家長密碼');
    var salt = Math.random().toString(36).slice(2, 10);
    this.data.parentPin = { salt: salt, hash: pinHash(String(pin), salt) };
    this._parentUnlocked = true;
    this.save();
  };
  Store.prototype.checkParentPin = function (pin) {
    var p = this.data.parentPin;
    return !!p && pinHash(String(pin), p.salt) === p.hash;
  };
  /** 輸入正確密碼後解鎖（只存在記憶體；離開設定或重新整理就上鎖） */
  Store.prototype.unlockParent = function (pin) {
    this._parentUnlocked = this.checkParentPin(pin);
    return this._parentUnlocked;
  };
  Store.prototype.lockParent = function () { this._parentUnlocked = false; };
  Store.prototype.isParentUnlocked = function () { return !!this._parentUnlocked; };
  /** 忘記密碼：通過家長驗證題後允許重設 */
  Store.prototype.allowPinReset = function () { this._parentUnlocked = true; };
  Store.prototype._requireParent = function () {
    if (!this._parentUnlocked) throw new Error('需要家長密碼才能執行');
  };

  // ----- 特殊任務（Phase 4 命運卡） -----
  function addDaysKey(key, n) { var d = parseDateKey(key); d.setDate(d.getDate() + n); return dateKey(d); }
  /** 狀態：active（可完成）、done、expired、cancelled；抽到當天就可以完成（舊資料的開始日若是隔天，也從抽到當天起可完成） */
  Store.prototype._specialStatus = function (t, today) {
    var done = t.doneArchived || this.data.records.some(function (r) { return r.refId === 'special:' + t.id; });   // 完成紀錄已封存的仍算完成
    if (done) return 'done';
    if (t.cancelled) return 'cancelled';
    if (today < (t.createdDate || t.startDate)) return 'upcoming';
    if (today > t.endDate) return 'expired';
    return 'active';
  };
  /** @returns 此孩子的特殊任務（含 status），依開始日排序 */
  Store.prototype.getSpecialTasks = function (childId) {
    var self = this, today = this.today();
    return this.data.specialTasks.filter(function (t) { return t.childId === childId; })
      .map(function (t) { return Object.assign({}, t, { status: self._specialStatus(t, today), icon: SPECIAL_TASKS[t.kind].icon }); })
      .sort(function (a, b) { return a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : a.ts - b.ts; });
  };
  /**
   * 命運卡抽到特殊任務：明天起 3 天內有效。同一種還沒完成（未過期、未取消）時不重複新增。
   * @returns {{ task, duplicate }}
   */
  Store.prototype.addSpecialTask = function (childId, kind) {
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    if (!SPECIAL_TASKS[kind]) throw new Error('沒有這種特殊任務');
    var self = this, today = this.today();
    var open = this.data.specialTasks.find(function (t) {
      if (t.childId !== childId || t.kind !== kind) return false;
      var s = self._specialStatus(t, today);
      return s === 'upcoming' || s === 'active';
    });
    if (open) return { task: open, duplicate: true };
    var task = { id: uid(), childId: childId, kind: kind, name: SPECIAL_TASKS[kind].name, points: this.scalePoints(SPECIAL_TASK_POINTS),
      createdDate: today, startDate: today, endDate: addDaysKey(today, SPECIAL_TASK_DAYS - 1), cancelled: false, ts: this.now().getTime() };
    this.data.specialTasks.push(task);
    this.save();
    return { task: task, duplicate: false };
  };
  /** 家長按完成：記一筆加分 +20（撤銷這筆紀錄即恢復為未完成） */
  Store.prototype.completeSpecialTask = function (id) {
    var t = this.data.specialTasks.find(function (x) { return x.id === id; });
    if (!t) throw new Error('找不到這個特殊任務');
    var s = this._specialStatus(t, this.today());
    if (s === 'done') throw new Error('這個特殊任務已經完成了');
    if (s === 'upcoming') throw new Error('這個特殊任務明天才開始');
    if (s !== 'active') throw new Error('這個特殊任務已經' + (s === 'cancelled' ? '取消' : '過期'));
    return this._addRecord(t.childId, 'bonus', 'special:' + t.id, '特殊任務：' + t.name, t.points, 0);
  };
  /** 取消勾選：刪掉完成時記的加分紀錄（恢復為未完成） */
  Store.prototype.uncompleteSpecialTask = function (id) {
    var rec = this.data.records.find(function (r) { return r.refId === 'special:' + id; });
    if (!rec) throw new Error('這個特殊任務還沒完成');
    this.deleteRecord(rec.id);
    return rec;
  };
  /** 完成時間（紀錄日期） */
  Store.prototype.getSpecialDoneRecord = function (id) {
    return this.data.records.find(function (r) { return r.refId === 'special:' + id; }) || null;
  };
  Store.prototype.cancelSpecialTask = function (id) {
    var t = this.data.specialTasks.find(function (x) { return x.id === id; });
    if (!t) throw new Error('找不到這個特殊任務');
    t.cancelled = true;
    this.save();
    return t;
  };

  // ----- 紀錄 -----
  Store.prototype._addRecord = function (childId, type, refId, name, points, stars) {
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    var now = this.now();
    var last = this.data.records.length ? this.data.records[this.data.records.length - 1].ts : 0;
    var rec = {
      id: uid(),
      childId: childId,
      type: type,
      refId: refId,
      name: name,
      points: toInt(points, 0),
      stars: Math.max(0, toInt(stars, 0)),
      date: dateKey(now),
      ts: Math.max(now.getTime(), last + 1) // 保證順序嚴格遞增
    };
    this.data.records.push(rec);
    this._payRecordStars(rec);
    if (this._checkMilestones) rec.milestone = this._checkMilestones(childId);   // 累計得分里程碑（黃金鑰匙、神祕寶箱）
    this.save();
    return rec;
  };
  /** 星星帳加一筆（recordId：對應的生活紀錄，撤銷或刪除那筆紀錄時一併拿掉） */
  Store.prototype._starLedger = function (childId, delta, reason, recordId) {
    this.data.adventure.ledger.push({ id: uid(), childId: childId, date: this.today(), delta: delta, reason: reason, recordId: recordId, ts: this.now().getTime() });
  };
  /** 2026-11-09 家長決定：紀錄上的額外能量星星（規則、挑戰、加分時另外給）記錄當下就入帳，不用等進入冒險 */
  Store.prototype._payRecordStars = function (rec) {
    if (!(rec.stars > 0) || rec.starsPaid) return;
    rec.starsPaid = true;
    this._starLedger(rec.childId, rec.stars, '額外星星：' + rec.name, rec.id);
  };
  /**
   * 撤銷或刪除紀錄前：拿掉這筆紀錄的星星帳（給的星星收回、兌換花的星星退回）。
   * 給的星星已經花掉、餘額不夠收回時不能撤銷。
   */
  Store.prototype._takeBackStars = function (rec, check) {
    var ledger = this.data.adventure.ledger, mine = ledger.filter(function (x) { return x.recordId === rec.id; });
    if (!mine.length) return;
    var delta = mine.reduce(function (s, x) { return s + x.delta; }, 0);
    if (check && delta > 0 && this.getStarBalance(rec.childId) < delta) throw new Error('「' + rec.name + '」給的 ⭐' + delta + ' 已經用掉了，不能撤銷這筆紀錄');
    if (check) return;
    this.data.adventure.ledger = ledger.filter(function (x) { return x.recordId !== rec.id; });
  };

  /**
   * 點一下記錄加分或扣分項目
   * @param {number} [customPoints] 自填點數（item.custom 時必填，輸入正數即可，扣分自動轉負數）
   */
  Store.prototype.recordItem = function (childId, itemId, customPoints, extraStars) {   // extraStars：加分時另外給的能量星星（0～20，馬上入帳）
    var item = this.getItem(itemId);
    if (!item || item.kind === 'task') throw new Error('找不到項目');
    if (!this.appliesTo(item, childId)) throw new Error('此項目不適用這位孩子');
    var points = item.points;
    if (item.custom) {
      var n = Number(customPoints);
      if (customPoints === '' || customPoints == null || !Number.isFinite(n)) throw new Error('請輸入點數');
      points = normalizeItemPoints(item.kind, n);
    }
    var extra = item.kind === 'bonus' ? Math.max(0, Math.min(EXTRA_STARS_MAX, toInt(extraStars, 0))) : 0;
    return this._addRecord(childId, item.kind, item.id, item.name, points, (item.stars || 0) + extra);
  };

  /** 判斷任務在某日是否排程（不含每週 N 次 / 單次的完成次數判斷） */
  Store.prototype.isScheduledOn = function (task, date) {
    var dow = date.getDay();
    var f = task.frequency;
    switch (f.type) {
      case 'daily': return true;
      case 'weekdays': return dow >= 1 && dow <= 5;
      case 'weekends': return dow === 0 || dow === 6;
      case 'days': return f.days.indexOf(dow) >= 0;
      case 'weeklyN': return true;
      case 'once': return true;
      default: return true;
    }
  };

  Store.prototype._taskRecords = function (childId, taskId) {
    return this.data.records.filter(function (r) {
      return r.type === 'task' && r.childId === childId && r.refId === taskId;
    });
  };

  /**
   * 取得任務對某孩子今天的狀態
   * @returns {{visible, doneToday, canComplete, weekCount, totalCount, label}}
   */
  Store.prototype.getTaskStatus = function (childId, task, date) {
    date = date || this.now();
    var today = dateKey(date);
    var recs = this._taskRecords(childId, task.id);
    var doneToday = recs.some(function (r) { return r.date === today; });
    var ws = weekStartKey(date);
    var weekCount = recs.filter(function (r) { return r.date >= ws && r.date <= today; }).length;
    var totalCount = recs.length;
    var s = { visible: false, doneToday: doneToday, canComplete: false, weekCount: weekCount, totalCount: totalCount, label: '' };
    var f = task.frequency;
    if (f.type === 'weeklyN') {
      s.visible = true;
      s.canComplete = !doneToday && weekCount < f.n;
      s.label = '本週 ' + weekCount + '/' + f.n;
    } else if (f.type === 'once') {
      s.visible = totalCount === 0 || doneToday;
      s.canComplete = totalCount === 0;
      s.label = '單次';
    } else {
      s.visible = this.isScheduledOn(task, date);
      s.canComplete = s.visible && !doneToday;
    }
    return s;
  };

  /** 今日任務清單（只含適用此孩子、今天需要顯示的任務） */
  Store.prototype.getTodayTasks = function (childId) {
    var self = this;
    var date = this.now();
    return this.getItemsFor(childId, 'task').map(function (task) {
      return { task: task, status: self.getTaskStatus(childId, task, date) };
    }).filter(function (x) { return x.status.visible; });
  };

  Store.prototype.completeTask = function (childId, taskId) {
    var task = this.getItem(taskId);
    if (!task || task.kind !== 'task') throw new Error('找不到任務');
    if (!this.appliesTo(task, childId)) throw new Error('此任務不適用這位孩子');
    var s = this.getTaskStatus(childId, task);
    if (!s.canComplete) throw new Error(s.doneToday ? '今天已完成' : '目前無法完成此任務');
    return this._addRecord(childId, 'task', task.id, task.name, task.points, task.stars);
  };

  /** 取消今天的任務完成（點已完成的任務時使用） */
  Store.prototype.uncompleteTask = function (childId, taskId) {
    var today = this.today();
    var idx = -1;
    for (var i = this.data.records.length - 1; i >= 0; i--) {
      var r = this.data.records[i];
      if (r.type === 'task' && r.childId === childId && r.refId === taskId && r.date === today) { idx = i; break; }
    }
    if (idx < 0) return null;
    var removed = this.data.records.splice(idx, 1)[0];
    this.save();
    return removed;
  };

  Store.prototype.redeemReward = function (childId, rewardId) {
    var reward = this.getReward(rewardId);
    if (!reward) throw new Error('找不到獎勵');
    if (reward.currency === 'stars') {
      // 用能量星星兌換：扣星星帳（撤銷這筆紀錄會退回），生活點數不變
      if (this.getStarBalance(childId) < reward.cost) throw new Error('能量星星不足');
      var rec = this._addRecord(childId, 'reward', reward.id, reward.name, 0);
      rec.starCost = reward.cost;
      this._starLedger(childId, -reward.cost, '兌換：' + reward.name, rec.id);
      this.save();
      return rec;
    }
    if (this.getTotal(childId) < reward.cost) throw new Error('點數不足');
    return this._addRecord(childId, 'reward', reward.id, reward.name, -reward.cost);
  };

  Store.prototype.getLastRecord = function (childId) {
    for (var i = this.data.records.length - 1; i >= 0; i--) {
      if (this.data.records[i].childId === childId) return this.data.records[i];
    }
    return null;
  };

  /** 撤銷此孩子的上一筆紀錄 */
  /** 寶物商店購買紀錄（refId = 'treasure:<道具代號>'）被撤銷或刪除時，一併收回 1 件道具；已用掉則不能撤銷 */
  Store.prototype._takeBackTreasure = function (rec) {
    if (!rec || rec.type !== 'reward' || !/^treasure:/.test(rec.refId || '')) return;
    var key = rec.refId.slice(9);
    var p = this.data.adventure.players[rec.childId];
    if (!p || !p.bag || !(p.bag[key] > 0)) throw new Error('「' + rec.name.replace(/^寶物：/, '') + '」已經用掉了，不能撤銷這筆兌換');
    p.bag[key]--;
  };
  Store.prototype.undoLast = function (childId) {
    var last = this.getLastRecord(childId);
    if (!last) return null;
    this._takeBackStars(last, true);
    this._takeBackTreasure(last);
    this._takeBackStars(last);
    this.data.records = this.data.records.filter(function (r) { return r.id !== last.id; });
    this.save();
    this._afterRecordChange([last.childId]);
    return last;
  };

  Store.prototype.getRecord = function (id) {
    return this.data.records.find(function (r) { return r.id === id; }) || null;
  };

  /** 依時間排序紀錄（修改日期或補登後呼叫，讓「上一筆」維持時間順序） */
  Store.prototype._sortRecords = function () {
    this.data.records.sort(function (a, b) { return a.ts - b.ts; });
  };

  /** 指定日期的時間戳：沿用原本的時分；同一毫秒則往後錯開，保證順序唯一 */
  Store.prototype._tsOn = function (key, timeFrom) {
    var d = parseDateKey(key);
    var t = new Date(timeFrom);
    d.setHours(t.getHours(), t.getMinutes(), t.getSeconds(), t.getMilliseconds());
    var ts = d.getTime();
    var used = new Set(this.data.records.map(function (r) { return r.ts; }));
    while (used.has(ts)) ts++;
    return ts;
  };

  Store.prototype._checkDate = function (key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key)) || dateKey(parseDateKey(key)) !== key) throw new Error('日期格式不正確');
    if (key > this.today()) throw new Error('不能記錄未來的日期');
  };

  /** 同一孩子同一天同一任務只能完成一次 */
  Store.prototype._checkTaskDup = function (childId, taskId, key, exceptId) {
    var dup = this.data.records.some(function (r) {
      return r.id !== exceptId && r.type === 'task' && r.refId === taskId && r.childId === childId && r.date === key;
    });
    if (dup) throw new Error('這一天已經完成過此任務');
  };

  /** 依紀錄類型把輸入的點數轉成正確正負號（扣分、兌換為負數） */
  function signedFor(type, points) {
    var p = Math.abs(toInt(points, 0));
    return (type === 'penalty' || type === 'reward') ? -p : p;
  }

  /**
   * 修改任一筆紀錄
   * @param {object} patch { childId?, date?, points?（輸入正數即可，扣分與兌換自動轉負數） }
   */
  Store.prototype.updateRecord = function (id, patch) {
    var r = this.getRecord(id);
    if (!r) throw new Error('找不到這筆紀錄');
    var childId = patch.childId != null ? String(patch.childId) : r.childId;
    var date = patch.date != null ? String(patch.date) : r.date;
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    if (childId !== r.childId && /^treasure:/.test(r.refId || '')) throw new Error('寶物兌換紀錄不能改成其他孩子（道具在原本孩子的背包裡）');
    this._checkDate(date);
    if (r.type === 'task') this._checkTaskDup(childId, r.refId, date, r.id);
    if (patch.points != null && !r.starCost) {   // 用能量星星兌換的紀錄沒有點數可改
      if (patch.points === '' || !Number.isFinite(Number(patch.points))) throw new Error('請輸入點數');
      r.points = signedFor(r.type, patch.points);
    }
    var oldChild = r.childId;
    if (childId !== oldChild && r.starCost) throw new Error('用能量星星兌換的紀錄不能改成其他孩子');
    if (childId !== oldChild) this.data.adventure.ledger.forEach(function (x) { if (x.recordId === r.id) x.childId = childId; });   // 給的星星跟著改到新的孩子
    r.childId = childId;
    if (date !== r.date) {
      r.date = date;
      r.ts = this._tsOn(date, r.ts);
      this._sortRecords();
    }
    this.save();
    this._afterRecordChange([oldChild]);
    return r;
  };

  /** 紀錄被撤銷、刪除或修改後：收回條件不成立的成就，結果放在 lastRevoked（介面提示用） */
  Store.prototype._afterRecordChange = function (childIds) {
    var self = this, out = [];
    if (this.revokeAchievements) childIds.forEach(function (c) { out = out.concat(self.revokeAchievements(c)); });
    this.lastRevoked = out;
    return out;
  };

  Store.prototype.deleteRecord = function (id) {
    var r = this.getRecord(id);
    if (!r) return null;
    this._takeBackStars(r, true);
    this._takeBackTreasure(r);
    this._takeBackStars(r);
    this.data.records = this.data.records.filter(function (x) { return x.id !== id; });
    this.save();
    this._afterRecordChange([r.childId]);
    return r;
  };

  /**
   * 補登過去日期的紀錄（加分、扣分或任務）
   * @param {number} [points] 不填則用規則點數；輸入正數即可
   */
  Store.prototype.addRecordOn = function (childId, itemId, key, points) {
    var item = this.getItem(itemId);
    if (!item) throw new Error('找不到規則');
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    this._checkDate(key);
    if (item.kind === 'task') this._checkTaskDup(childId, item.id, key);
    var p = (points === '' || points == null) ? item.points : signedFor(item.kind, points);
    if (item.custom && (points === '' || points == null)) throw new Error('請輸入點數');
    var now = this.now();
    var rec = {
      id: uid(), childId: childId, type: item.kind, refId: item.id, name: item.name,
      points: toInt(p, 0), stars: item.stars || 0, date: key, backfill: true,
      ts: key === dateKey(now) ? Math.max(now.getTime(), this._lastTs() + 1) : this._tsOn(key, new Date(2000, 0, 1, 20, 0, 0).getTime())
    };
    this.data.records.push(rec);
    this._sortRecords();
    this._payRecordStars(rec);
    if (this._checkMilestones) rec.milestone = this._checkMilestones(childId);
    this.save();
    return rec;
  };

  Store.prototype._lastTs = function () {
    return this.data.records.length ? this.data.records[this.data.records.length - 1].ts : 0;
  };

  /** 期間內的紀錄（含頭尾日期），childId 省略時為全部孩子；新到舊排序 */
  Store.prototype.getRecordsBetween = function (childId, startKey, endKey) {
    return this.data.records.filter(function (r) {
      return (!childId || r.childId === childId) && r.date >= startKey && r.date <= endKey;
    }).slice().reverse();
  };

  Store.prototype.getRecords = function (childId, limit) {
    var recs = this.data.records.filter(function (r) { return r.childId === childId; }).reverse();
    return limit ? recs.slice(0, limit) : recs;
  };

  // ----- 封存舊紀錄（2026-11-07 家長決定：只封存生活紀錄、家長選日期、數字結轉不變） -----
  /** 最晚能封存到哪一天之前：本週與本月的紀錄都不能封存 */
  Store.prototype.getArchiveMaxCutoff = function () {
    var now = this.now(), ms = dateKey(new Date(now.getFullYear(), now.getMonth(), 1)), ws = weekStartKey(now);
    return ms < ws ? ms : ws;
  };
  /** 預設封存日：保留最近 6 個月（6 個月前的那個月 1 號），不晚於最晚日期 */
  Store.prototype.getArchiveDefaultCutoff = function () {
    var now = this.now(), d = dateKey(new Date(now.getFullYear(), now.getMonth() - 6, 1)), max = this.getArchiveMaxCutoff();
    return d < max ? d : max;
  };
  /** 冒險紀錄中可以封存的種類（地圖寶箱、背包、位置不封存） */
  var ARCHIVE_ADV = ['settlements', 'ledger', 'rolls', 'minigames', 'bonusQuota', 'dayEnds', 'itemLog', 'blessings', 'limitResets'];
  function addDays(key, n) { var d = parseDateKey(key); d.setDate(d.getDate() + n); return dateKey(d); }
  /**
   * 封存計畫：日期早於 cutoff 的生活紀錄與冒險紀錄
   * - 還沒發放的額外星星紀錄不封存（避免少發星星）
   * - 結算保留封存日前 7 天（連續 7 天冒險不被切斷）；孩子還沒看過的媽媽加碼保留
   * @returns {{ records, adventure: { 種類: [] }, count }}
   */
  Store.prototype.getArchivePlan = function (cutoff) {
    var plan = { records: [], adventure: {}, count: 0 };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(cutoff))) return plan;
    var self = this, unpaid = {}, adv = this.data.adventure, keepSettle = addDays(cutoff, -7);
    this.data.children.forEach(function (c) { self._unpaidStarRecords(c.id).forEach(function (r) { unpaid[r.id] = true; }); });
    plan.records = this.data.records.filter(function (r) { return r.date < cutoff && !unpaid[r.id]; });
    plan.count = plan.records.length;
    ARCHIVE_ADV.forEach(function (k) {
      plan.adventure[k] = (adv[k] || []).filter(function (x) {
        if (!(x.date < cutoff)) return false;
        if (k === 'settlements') return x.date < keepSettle;
        if (k === 'blessings') return !!x.seen;
        if (k === 'minigames') return x.status !== 'pending';
        return true;
      });
      plan.count += plan.adventure[k].length;
    });
    return plan;
  };
  /** 相容：只回傳會封存的生活紀錄 */
  Store.prototype.getArchivableRecords = function (cutoff) { return this.getArchivePlan(cutoff).records; };
  /**
   * 封存（需家長密碼）：把 cutoff 以前的生活與冒險紀錄從手機移除，總和記入結轉；
   * 點數、等級、累計得分、能量星星、特殊任務與小遊戲成就都不變
   * @returns {{ cutoff, records, adventure, count }} 給介面存成封存檔
   */
  Store.prototype.archiveRecords = function (cutoff) {
    if (this._requireParent) this._requireParent();
    cutoff = String(cutoff || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoff) || dateKey(parseDateKey(cutoff)) !== cutoff) throw new Error('日期格式不正確');
    if (cutoff > this.getArchiveMaxCutoff()) throw new Error('本週與本月的紀錄不能封存');
    var plan = this.getArchivePlan(cutoff);
    if (!plan.count) throw new Error('這個日期以前沒有可以封存的紀錄');
    var carry = this.data.carry || (this.data.carry = {}), done = {}, adv = this.data.adventure;
    function cc(cid) { return carry[cid] || (carry[cid] = { total: 0, earned: 0, special: 0, stars: 0, bestCatch: 0, bestLeaf: 0, bestSquirrel: 0, bestFish: 0, settled: false, advCount: 0, count: 0, until: '' }); }
    plan.records.forEach(function (r) {
      var c = cc(r.childId);
      c.total += r.points;
      if (SCORE_TYPES.indexOf(r.type) >= 0) c.earned += r.points;
      if (/^special:/.test(r.refId || '')) { c.special++; done[r.refId.slice(8)] = true; }
      c.count++;
    });
    ARCHIVE_ADV.forEach(function (k) {
      plan.adventure[k].forEach(function (x) {
        var c = cc(x.childId);
        if (k === 'settlements') { c.stars += x.stars || 0; c.settled = true; }
        if (k === 'ledger') c.stars += x.delta || 0;
        if (k === 'minigames' && x.status === 'done' && (!x.game || x.game === 'stars') && x.caught > c.bestCatch) c.bestCatch = x.caught;   // 只算抓住星星
        if (k === 'minigames' && x.status === 'done' && x.game === 'fish' && x.caught > (c.bestFish || 0)) c.bestFish = x.caught;   // 撈魚單局最佳（成就用）
        if (k === 'minigames' && x.status === 'done' && x.game === 'leaf') {   // 落葉找松果單局最佳（成就用）
          if (x.caught > (c.bestLeaf || 0)) c.bestLeaf = x.caught;
          if ((x.squirrels || 0) > (c.bestSquirrel || 0)) c.bestSquirrel = x.squirrels;
        }
        c.advCount++;
      });
      var ids = {};
      plan.adventure[k].forEach(function (x) { ids[x.id] = true; });
      adv[k] = (adv[k] || []).filter(function (x) { return !ids[x.id]; });
    });
    Object.keys(carry).forEach(function (cid) { if (cutoff > carry[cid].until && (carry[cid].count || carry[cid].advCount)) carry[cid].until = cutoff; });
    this.data.specialTasks.forEach(function (t) { if (done[t.id]) t.doneArchived = true; });
    var rid = {};
    plan.records.forEach(function (r) { rid[r.id] = true; });
    this.data.records = this.data.records.filter(function (r) { return !rid[r.id]; });
    this.save();
    return { cutoff: cutoff, records: plan.records, adventure: plan.adventure, count: plan.count };
  };

  Store.prototype.getTotal = function (childId) {
    var c = this.getChild(childId);
    if (!c) return 0;
    var carry = (this.data.carry || {})[childId];
    return this.data.records.reduce(function (sum, r) {
      return r.childId === childId ? sum + r.points : sum;
    }, c.startPoints + (carry ? carry.total : 0));   // 加上封存結轉
  };

  Store.prototype.getNetForDate = function (childId, key) {
    return this.data.records.reduce(function (sum, r) {
      return (r.childId === childId && r.date === key && SCORE_TYPES.indexOf(r.type) >= 0) ? sum + r.points : sum;
    }, 0);
  };

  Store.prototype.getTodayNet = function (childId) {
    return this.getNetForDate(childId, this.today());
  };

  // ----- 備份與還原 -----
  var BACKUP_REMIND_DAYS = 7;
  /** 備份提醒從何時開始算：還沒設定時＝現在（使用 App 的時鐘） */
  Store.prototype._initBackup = function () {
    if (!this.data.backup) this.data.backup = { lastExportAt: 0, since: 0, snoozeUntil: '' };
    if (this.data.backup.since) return false;
    this.data.backup.since = this.now().getTime();
    return true;
  };
  /** 匯出後記下時間（備份提醒重新計算） */
  Store.prototype.markExported = function () {
    this.data.backup.lastExportAt = this.now().getTime();
    this.data.backup.snoozeUntil = '';
    this.save();
  };
  /** 幾天沒備份；超過 7 天且不在「明天再提醒」期間時 due＝true */
  Store.prototype.getBackupStatus = function () {
    var b = this.data.backup, now = this.now();
    var from = b.lastExportAt || b.since;
    var days = Math.floor((now.getTime() - from) / 86400000);
    var due = this.data.children.length > 0 && days >= BACKUP_REMIND_DAYS && !(b.snoozeUntil && this.today() < b.snoozeUntil);
    return { days: days, never: !b.lastExportAt, due: due };
  };
  /** 明天再提醒 */
  Store.prototype.snoozeBackup = function () {
    var d = this.now(); d.setDate(d.getDate() + 1);
    this.data.backup.snoozeUntil = dateKey(d);
    this.save();
  };

  Store.prototype.exportJSON = function () {
    var out = clone(this.data);
    out.exportedAt = this.now().toISOString();
    out.app = 'child-good-point';
    return JSON.stringify(out, null, 2);
  };

  Store.prototype.importJSON = function (text) {
    var parsed;
    try { parsed = JSON.parse(text); } catch (e) { throw new Error('檔案不是有效的 JSON'); }
    if (!parsed || !Array.isArray(parsed.children)) throw new Error('這不是親子集點的備份檔');
    var data = migrate(parsed);
    delete data.exportedAt;
    delete data.app;
    this._snapBefore();   // 覆蓋前先自動備份目前狀態
    this.data = data;
    if (this._initMilestones) this._initMilestones();
    this._initBackup();
    this.save();
    return data;
  };

  // ----- 冒險世界每日使用上限（2026-11-09 家長決定：設定裡可調 0～10，全部孩子共用） -----
  /** @returns {{ dice, minigame, move, door, magic, starCall, pineHide }} 目前的上限（沒設定的用預設） */
  // ----- 家庭點數尺度（2026-11-24 家長） -----
  /** 表現不錯的一天大約拿幾分（預設 200） */
  Store.prototype.getTypicalDay = function () { return normTypicalDay(this.data.settings && this.data.settings.typicalDay); };
  /** 倍率＝typicalDay / 200 */
  Store.prototype.pointScale = function () { return pointScale(this.getTypicalDay()); };
  /** 依家庭尺度換算生活點數（四捨五入、最少 1） */
  Store.prototype.scalePoints = function (x) { return scalePoints(x, this.getTypicalDay()); };
  /** 依目前尺度：表現不錯的一天約可換幾顆星星（預覽用） */
  Store.prototype.previewScale = function (typicalDay) {
    var td = normTypicalDay(typicalDay);
    return { typicalDay: td, scale: pointScale(td), stars: starsForNetAt(td, td), level: scalePoints(1000, td), special: scalePoints(SPECIAL_TASK_POINTS, td), sp: function (x) { return scalePoints(x, td); } };
  };
  /**
   * 修改家庭點數尺度（需家長密碼）。只影響之後：已結算的星星、已兌換的寶物、已發出的獎勵都不回溯。
   * 避免門檻變低時一次大量發放：
   * - 里程碑（黃金鑰匙、神祕寶箱）以「現在的累計得分」重新起算（同功能上線時，不補發）
   * - 等級只升不降：記下每個孩子目前的等級
   * - 由 game.js 的 _onScaleChange 處理分數成就（當下已達成的一併標記、不跳劇場；已拿到的不收回）
   * opts.seedRescale：新家庭第一次選尺度時，把還沒改過的範例項目一併換算
   */
  Store.prototype.setTypicalDay = function (v, opts) {
    if (this._requireParent && !(opts && opts.firstAsk)) this._requireParent();
    var td = normTypicalDay(v), old = this.getTypicalDay(), self = this;
    if (!this.data.settings) this.data.settings = { limits: {} };
    this.data.flags.scaleAsked = true;
    if (td === old) { this.save(); return td; }
    if (!this.data.levelBase) this.data.levelBase = {};
    this.data.children.forEach(function (c) { var lv = self.getLevel(c.id); self.data.levelBase[c.id] = { earned: lv.earned, units: lv.level - 1 + lv.progress }; });
    this.data.settings.typicalDay = td;
    if (this.data.milestones) this.data.children.forEach(function (c) { self.data.milestones[c.id] = { base: self.getEarned(c.id), keys: 0, chests: 0 }; });
    if (opts && opts.seedRescale) this._rescaleSeeds(old, td);
    if (this._onScaleChange) this._onScaleChange();
    this.save();
    return td;
  };
  /** 範例項目原始值（defaultData）：只換算名稱、點數都還沒被改過的 */
  var SEED_POINTS = { items: { '刷牙': 5, '完成功課': 10, '整理書包': 5, '主動幫忙': 5, '自己收玩具': 3, '違反約定': -5, '發脾氣': -3 },
    rewards: { '看卡通 30 分鐘': 30, '小點心': 50 }, challenges: { '本週主動幫忙 3 次': [0, 20], '本週淨得分 100 點': [100, 30] } };
  Store.prototype._rescaleSeeds = function (oldTd, td) {
    var sp = function (x) { return x < 0 ? -scalePoints(-x, td) : scalePoints(x, td); };
    if (normTypicalDay(oldTd) !== TYPICAL_DAY_DEFAULT) return;
    this.data.items.forEach(function (i) { if (SEED_POINTS.items[i.name] === i.points) i.points = sp(i.points); });
    this.data.rewards.forEach(function (r) { if (r.currency !== 'stars' && SEED_POINTS.rewards[r.name] === r.cost) r.cost = sp(r.cost); });
    this.data.challenges.forEach(function (c) {
      var o = SEED_POINTS.challenges[c.name];
      if (!o || c.rewardPoints !== o[1] || (o[0] && c.target !== o[0])) return;
      c.rewardPoints = sp(c.rewardPoints);
      if (o[0]) { c.target = sp(c.target); c.name = '本週淨得分 ' + c.target + ' 點'; }
    });
  };
  Store.prototype.getLimits = function (childId) {
    var set = (this.data.settings && this.data.settings.limits) || {}, out = {};
    var tester = childId && this.isTester(childId);   // 測試孩子：各種每日上限都不限（999）
    Object.keys(DEFAULT_LIMITS).forEach(function (k) { out[k] = tester ? 999 : set[k] != null ? set[k] : DEFAULT_LIMITS[k]; });
    return out;
  };
  /** 水島試玩模式建立的測試孩子 */
  Store.prototype.isTester = function (childId) { var c = this.getChild(childId); return !!(c && c.tester); };
  /** 家長修改每日上限（需家長密碼解鎖）；patch 裡沒有的項目不變；reset：全部恢復預設 */
  /** 家長設定：火山隧道快車先解鎖（2026-12-03；第 5 批劇情上線前，家長可以先打開）——需家長密碼 */
  Store.prototype.setTunnelUnlock = function (on) {
    this._requireParent();
    if (!this.data.settings) this.data.settings = { limits: {} };
    this.data.settings.tunnelUnlock = !!on;
    this.save();
    return !!on;
  };
  Store.prototype.setLimits = function (patch, reset) {
    if (this._requireParent) this._requireParent();
    if (!this.data.settings) this.data.settings = { limits: {} };
    if (reset) this.data.settings.limits = {};
    var lim = this.data.settings.limits;
    Object.keys(patch || {}).forEach(function (k) {
      if (!(k in DEFAULT_LIMITS)) return;
      var n = Number(patch[k]);
      if (!Number.isFinite(n)) throw new Error('請輸入 0～' + LIMIT_MAX + ' 的數字');
      lim[k] = Math.max(0, Math.min(LIMIT_MAX, Math.round(n)));
    });
    this.save();
    return this.getLimits();
  };

  // ----- 冒險解鎖與能量星星（Phase 2） -----
  /** 能量星星 = ceil(今日淨得分 / 5)；淨得分 ≤ 0 時為 0 */
  /** 能量星星 = ceil(今日淨得分 / (5 × 倍率))，除數最小 1；淨得分 ≤ 0 時為 0 */
  function starsForNetAt(net, typicalDay) { return net > 0 ? Math.ceil(net / Math.max(1, 5 * pointScale(typicalDay))) : 0; }
  /** 舊介面：倍率 1（我們家 200 分）＝ ceil(net / 5) */
  function starsForNet(net) { return starsForNetAt(net, TYPICAL_DAY_DEFAULT); }

  Store.prototype.getSettlement = function (childId, key) {
    key = key || this.today();
    return this.data.adventure.settlements.find(function (x) { return x.childId === childId && x.date === key; }) || null;
  };

  /** 尚未發放的額外星星紀錄（規則、挑戰上的 ⭐）；結算後才記的會留到下次結算 */
  Store.prototype._unpaidStarRecords = function (childId) {
    var paid = new Set();
    this.data.adventure.settlements.forEach(function (x) {
      if (x.childId === childId) x.paidRecordIds.forEach(function (id) { paid.add(id); });
    });
    return this.data.records.filter(function (r) { return r.childId === childId && r.stars > 0 && !r.starsPaid && !paid.has(r.id); });
  };

  /** 星星餘額（Phase 3 起扣除商店花費） */
  /**
   * 出發後才拿到的加分（2026-11-08 家長決定）：某天已進入冒險（已結算）之後才記的「加分」紀錄
   * （例如冒險中抽到特殊任務、當天就完成），留到下一次進入冒險時一起換成能量星星；
   * 扣分留在當天，不往後帶。只算 LATE_CARRY_FROM 以後的紀錄，避免更新後把很久以前的紀錄一次補發。
   */
  var LATE_CARRY_FROM = '2026-11-07';
  Store.prototype._lateBonusRecords = function (childId) {
    var adv = this.data.adventure, settledTs = {}, paid = new Set();
    adv.settlements.forEach(function (x) {
      if (x.childId !== childId) return;
      settledTs[x.date] = x.ts;
      (x.lateIds || []).forEach(function (id) { paid.add(id); });
    });
    return this.data.records.filter(function (r) {
      return r.childId === childId && SCORE_TYPES.indexOf(r.type) >= 0 && r.points > 0 && r.date >= LATE_CARRY_FROM &&
        settledTs[r.date] !== undefined && r.ts > settledTs[r.date] && !paid.has(r.id);
    });
  };

  Store.prototype.getStarBalance = function (childId) {
    var adv = this.data.adventure;
    var fromSettle = adv.settlements.reduce(function (sum, x) { return x.childId === childId ? sum + x.stars : sum; }, 0);
    var fromLedger = adv.ledger.reduce(function (sum, x) { return x.childId === childId ? sum + x.delta : sum; }, 0);
    var carry = (this.data.carry || {})[childId];
    return fromSettle + fromLedger + (carry ? carry.stars : 0);   // 加上封存結轉
  };

  /**
   * 今日冒險狀態
   * @returns {{ unlocked, settled, settlement, net, previewBase, previewBonus, previewStars, balance }}
   */
  /** 冒險新手引導進度（不需要家長密碼；只是畫面提示） */
  Store.prototype.setTutorial = function (childId, step) { this.getPlayer(childId).tutorial = step; this.save(); };
  var STARTER_STARS = 5;   // 第一次出發的新手禮：能量星星（剛好買 1 顆 6 面骰）
  Store.prototype.getAdventureStatus = function (childId) {
    var net = this.getTodayNet(childId);
    var settlement = this.getSettlement(childId);
    var bonus = this._unpaidStarRecords(childId).reduce(function (sum, r) { return sum + r.stars; }, 0);
    var late = settlement ? 0 : this._lateBonusRecords(childId).reduce(function (sum, r) { return sum + r.points; }, 0);
    var base = net > 0 ? starsForNetAt(net + late, this.getTypicalDay()) : 0;   // 出發後的加分併入（解鎖仍只看今日淨得分）
    return {
      unlocked: !!settlement || net > 0,     // 今天結算過就維持解鎖
      settled: !!settlement,
      settlement: settlement,
      net: net,
      previewBase: base,
      previewBonus: bonus,
      previewStars: base + bonus,
      balance: this.getStarBalance(childId)
    };
  };

  /**
   * 進入今日冒險：依當下的今日淨得分結算能量星星。
   * 同一孩子同一天只結算一次，重複呼叫回傳同一筆結算，不會重複發放。
   */
  Store.prototype.settleToday = function (childId) {
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    var existing = this.getSettlement(childId);
    if (existing) return existing;
    var net = this.getTodayNet(childId);
    if (net <= 0) throw new Error('今日冒險尚未解鎖：今日淨得分要大於 0');
    var unpaid = this._unpaidStarRecords(childId);
    var late = this._lateBonusRecords(childId);   // 之前出發後才拿到的加分，這次一起換成星星
    var latePoints = late.reduce(function (sum, r) { return sum + r.points; }, 0);
    var base = starsForNetAt(net + latePoints, this.getTypicalDay());
    var bonus = unpaid.reduce(function (sum, r) { return sum + r.stars; }, 0);
    var x = {
      id: uid(), childId: childId, date: this.today(), net: net,
      baseStars: base, bonusStars: bonus, stars: base + bonus,
      paidRecordIds: unpaid.map(function (r) { return r.id; }),
      lateIds: late.map(function (r) { return r.id; }), latePoints: latePoints,
      ts: this.now().getTime()
    };
    // 2026-11-19 家長：第一次出發送新手禮 ⭐5（剛好買 1 顆 6 面骰；每個孩子只送一次）。第一次在商店買 6 面骰再送 1 顆（buyItem）
    var adv0 = this.data.adventure, carry0 = (this.data.carry || {})[childId];
    var firstEver = !adv0.settlements.some(function (s) { return s.childId === childId; }) && !(carry0 && carry0.settled);
    var noStarter = typeof globalThis !== 'undefined' && globalThis.__cgpNoStarter;   // 自動測試：舊案例不含新手禮（新手禮另有專門測試）
    if (firstEver && this.getPlayer && !noStarter) {
      var pl = this.getPlayer(childId);
      if (!pl.starterGift) {
        pl.starterGift = true; x.starterStars = STARTER_STARS;
        if (this._ledger) this._ledger(childId, STARTER_STARS, '新手禮：第一次出發');
      }
    }
    this.data.adventure.settlements.push(x);
    this.save();
    return x;
  };

  /**
   * 重新結算今天的預覽：用目前的今日淨得分重算，只補發差額（分數變少不扣星星）
   * @returns {{ settlement, net, base, bonus, added }|null} 今天還沒結算時回傳 null
   */
  Store.prototype.getResettlePreview = function (childId) {
    var x = this.getSettlement(childId);
    if (!x) return null;
    var net = this.getTodayNet(childId);
    var base = Math.max(0, starsForNetAt(net + (x.latePoints || 0), this.getTypicalDay()) - x.baseStars);
    var unpaid = this._unpaidStarRecords(childId);
    var bonus = unpaid.reduce(function (sum, r) { return sum + r.stars; }, 0);
    // 重新結算會把今天出發後的加分算進今天 → 標記為已換星星，明天不再重複併入
    var today = this.today(), lateToday = this._lateBonusRecords(childId).filter(function (r) { return r.date === today; });
    return { settlement: x, net: net, base: base, bonus: bonus, added: base + bonus, recordIds: unpaid.map(function (r) { return r.id; }),
      lateIds: lateToday.map(function (r) { return r.id; }) };
  };

  /**
   * 家長重新結算今天（需家長密碼解鎖）：補發差額到今天的結算紀錄，不會重複發放、不會扣回
   * @returns {{ added, settlement }}
   */
  Store.prototype.resettleToday = function (childId) {
    if (this._requireParent) this._requireParent();
    var pv = this.getResettlePreview(childId);
    if (!pv) throw new Error('今天還沒結算，請先進入今日冒險');
    var x = pv.settlement;
    if (pv.lateIds.length) { x.lateIds = (x.lateIds || []).concat(pv.lateIds); this.save(); }
    if (pv.added > 0) {
      x.net = Math.max(x.net, pv.net);
      x.baseStars += pv.base;
      x.bonusStars += pv.bonus;
      x.stars += pv.added;
      x.paidRecordIds = x.paidRecordIds.concat(pv.recordIds);
      (x.resettles || (x.resettles = [])).push({ net: pv.net, added: pv.added, ts: this.now().getTime() });
      this.save();
    }
    if (pv.added > 0 && this._afterResettle) this._afterResettle(childId);   // 2026-12-20 餐廳日：補換島嶼幣到上限
    return { added: pv.added, settlement: x };
  };

  // ----- 等級 -----
  /** 升到 Lv.n 需要的累積加分：每 1000 點 1 級，Lv.1 從 0 開始，Lv.2 = 2000、Lv.3 = 3000…Lv.10 = 10000 */
  /** 每 1000 分升 1 級：Lv.1＝0～999、Lv.2＝1000～1999… */
  function levelThreshold(n, typicalDay) { return n <= 1 ? 0 : scalePoints(1000, typicalDay) * (n - 1); }   // 2026-11-24：每級門檻跟著點數尺度

  /** 等級用的總分＝起始點數＋累計得分（加分、每日任務累加，扣分抵銷；兌換獎勵不影響），最少 0 */
  Store.prototype.getEarned = function (childId) {
    var child = this.getChild(childId);
    var carry = (this.data.carry || {})[childId];
    var total = this.data.records.reduce(function (sum, r) {
      return (r.childId === childId && SCORE_TYPES.indexOf(r.type) >= 0) ? sum + r.points : sum;
    }, (child ? child.startPoints || 0 : 0) + (carry ? carry.earned : 0));   // 加上封存結轉
    return Math.max(0, total);
  };

  /** @returns {{level, earned, current, next, progress}} progress 為 0～1 */
  Store.prototype.getLevel = function (childId) {
    var earned = this.getEarned(childId);
    var td = this.getTypicalDay(), level = 1;
    var base = (this.data.levelBase || {})[childId];
    if (base) {   // 改過點數尺度：從當時的進度接著算（不暴衝、不降級）
      var step = scalePoints(1000, td), minLv = Math.floor(base.units + 1e-9) + 1;
      var units = base.units + (earned - base.earned) / step;
      level = Math.max(minLv, Math.floor(units + 1e-9) + 1);
      var c0 = Math.round(base.earned + (level - 1 - base.units) * step);
      return { level: level, earned: earned, current: Math.max(0, c0), next: Math.max(0, c0) + step, progress: Math.max(0, Math.min(1, units - (level - 1))) };
    }
    while (earned >= levelThreshold(level + 1, td)) level++;
    var cur = levelThreshold(level, td), next = levelThreshold(level + 1, td);
    return { level: level, earned: earned, current: cur, next: next, progress: Math.max(0, Math.min(1, (earned - cur) / (next - cur))) };
  };

  // ----- 每週目標 -----
  Store.prototype.getWeekNet = function (childId, date) {
    date = date || this.now();
    var ws = weekStartKey(date), today = dateKey(date);
    return this.data.records.reduce(function (sum, r) {
      return (r.childId === childId && r.date >= ws && r.date <= today && SCORE_TYPES.indexOf(r.type) >= 0) ? sum + r.points : sum;
    }, 0);
  };

  // ----- 本週挑戰 -----
  Store.prototype.getChallenges = function () { return this.data.challenges.slice(); };
  Store.prototype.getChallenge = function (id) {
    return this.data.challenges.find(function (c) { return c.id === id; }) || null;
  };
  Store.prototype.getChallengesFor = function (childId) {
    return this.data.challenges.filter(function (c) {
      return c.childIds === 'all' || c.childIds.indexOf(childId) >= 0;
    });
  };

  Store.prototype._normChallenge = function (input, base) {
    var c = base || {};
    if (input.name != null) {
      var name = String(input.name).trim();
      if (!name) throw new Error('請輸入挑戰名稱');
      c.name = name;
    }
    if (input.childIds != null) c.childIds = this._normalizeChildIds(input.childIds);
    if (input.metric != null) c.metric = input.metric === 'net' ? 'net' : 'item';
    if (input.itemId !== undefined) c.itemId = input.itemId ? String(input.itemId) : null;
    if (input.target != null) c.target = Math.max(1, toInt(input.target, 1));
    if (input.rewardPoints != null) c.rewardPoints = Math.max(0, toInt(input.rewardPoints, 0));
    if (input.rewardStars != null) c.rewardStars = Math.max(0, toInt(input.rewardStars, 0));
    if (c.metric === 'item') {
      if (!c.itemId || !this.getItem(c.itemId)) throw new Error('請選擇要達成的規則');
      if (this.getItem(c.itemId).kind === 'penalty') throw new Error('挑戰請選擇加分項目');
    } else c.itemId = null;
    return c;
  };

  Store.prototype.addChallenge = function (input) {
    var c = this._normChallenge(Object.assign({ childIds: 'all', metric: 'item', target: 1, rewardPoints: 0, rewardStars: 0 }, input),
      { id: uid(), createdAt: this.now().getTime() });
    if (!c.name) throw new Error('請輸入挑戰名稱');
    this.data.challenges.push(c);
    this.save();
    return c;
  };
  Store.prototype.updateChallenge = function (id, patch) {
    var c = this.getChallenge(id);
    if (!c) throw new Error('找不到挑戰');
    var copy = this._normChallenge(patch, clone(c));
    Object.assign(c, copy);
    this.save();
    return c;
  };
  Store.prototype.deleteChallenge = function (id) {
    this.data.challenges = this.data.challenges.filter(function (c) { return c.id !== id; });
    this.save();
  };

  /** 本週進度：{ progress, target, done, claimed, claimRecord } */
  Store.prototype.getChallengeStatus = function (childId, ch, date) {
    date = date || this.now();
    var ws = weekStartKey(date), today = dateKey(date);
    var inWeek = function (r) { return r.childId === childId && r.date >= ws && r.date <= today; };
    var progress;
    if (ch.metric === 'net') {
      // 淨得分不含本挑戰自己的獎勵
      progress = this.data.records.reduce(function (sum, r) {
        return inWeek(r) && SCORE_TYPES.indexOf(r.type) >= 0 && r.refId !== ch.id ? sum + r.points : sum;
      }, 0);
    } else {
      var days = {}, count = 0;
      this.data.records.forEach(function (r) {
        if (inWeek(r) && r.refId === ch.itemId) { count++; days[r.date] = true; }
      });
      var item = this.getItem(ch.itemId);
      // 每日任務一天最多一次，以天數計；一般加分以次數計
      progress = item && item.kind === 'task' ? Object.keys(days).length : count;
    }
    var claimRecord = this.data.records.find(function (r) { return inWeek(r) && r.refId === ch.id; }) || null;
    return { progress: progress, target: ch.target, done: progress >= ch.target, claimed: !!claimRecord, claimRecord: claimRecord };
  };

  Store.prototype.claimChallenge = function (childId, chId) {
    var ch = this.getChallenge(chId);
    if (!ch) throw new Error('找不到挑戰');
    var st = this.getChallengeStatus(childId, ch);
    if (st.claimed) throw new Error('本週已經領取過了');
    if (!st.done) throw new Error('還沒達成挑戰');
    return this._addRecord(childId, 'bonus', ch.id, '🏆 ' + ch.name, ch.rewardPoints, ch.rewardStars);
  };

  /**
   * 匯入規則（新增＋更新）：保留現有孩子、紀錄與兌換歷史。
   * - 檔案中的孩子依「名稱」對應到現有孩子；找不到同名孩子時新增
   * - 規則對應方式：先比對規則ID（sourceId），沒有時比對「種類＋名稱＋適用孩子有交集」
   * - 對應到的規則會更新分數、頻率、適用孩子等；沒對應到的新增
   * - 只靠名稱對應、且原規則適用範圍較大時，原規則保留給其他孩子，不會被縮小範圍
   * - 檔案中沒有的規則不會刪除；檔案中的紀錄不匯入
   * - 獎勵依名稱對應，名稱相同時更新所需點數
   * @param {string|object} input JSON 文字，或已解析的 { children, items, rewards }（例如 CSV 轉換結果）
   */
  Store.prototype.mergeRules = function (input) {
    var parsed = input;
    if (typeof input === 'string') {
      try { parsed = JSON.parse(input); } catch (e) { throw new Error('檔案不是有效的 JSON'); }
    }
    if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.items) && !Array.isArray(parsed.rewards))) {
      throw new Error('檔案裡沒有規則（items）或獎勵（rewards）');
    }
    var src = migrate(Object.assign({ children: [], flags: { starRewardSeeded: true } }, parsed));   // 匯入規則檔不自動補預設的星星獎勵
    var next = clone(this.data);
    var t = this.now().getTime();
    var result = {
      childrenAdded: [], itemsAdded: 0, itemsUpdated: 0, itemsUnchanged: 0, itemsSkipped: 0,
      rewardsAdded: 0, rewardsUpdated: 0, rewardsUnchanged: 0
    };

    var idMap = {};
    src.children.forEach(function (c) {
      var found = next.children.find(function (x) { return x.name === c.name; });
      if (!found) {
        found = { id: uid(), name: c.name, avatar: c.avatar, color: c.color, startPoints: c.startPoints, title: c.title, badge: c.badge, weeklyGoal: c.weeklyGoal, createdAt: t };
        next.children.push(found);
        result.childrenAdded.push(c.name);
      }
      idMap[c.id] = found.id;
    });

    function scopeKey(ids) { return ids === 'all' ? 'all' : ids.slice().sort().join(','); }
    function overlaps(a, b) {
      if (a === 'all' || b === 'all') return true;
      return a.some(function (id) { return b.indexOf(id) >= 0; });
    }
    var FIELDS = ['kind', 'name', 'points', 'childIds', 'frequency', 'custom', 'stars', 'sourceId'];
    var claimed = {};

    src.items.forEach(function (i) {
      var childIds = i.childIds === 'all' ? 'all'
        : Array.from(new Set(i.childIds.map(function (id) { return idMap[id]; }).filter(Boolean)));
      if (childIds !== 'all' && !childIds.length) { result.itemsSkipped++; return; }
      var free = next.items.filter(function (x) { return !claimed[x.id]; });
      var match = i.sourceId && free.find(function (x) { return x.sourceId === i.sourceId; });
      var byName = false;
      if (!match) {
        byName = true;
        var cands = free.filter(function (x) {
          return x.kind === i.kind && x.name === i.name && overlaps(x.childIds, childIds) &&
            !(x.sourceId && i.sourceId && x.sourceId !== i.sourceId);
        });
        match = cands.find(function (x) { return scopeKey(x.childIds) === scopeKey(childIds); }) || cands[0];
      }
      var incoming = {
        kind: i.kind, name: i.name, points: i.points, childIds: childIds, frequency: i.frequency,
        custom: i.custom, stars: i.stars, sourceId: i.sourceId || (match && match.sourceId) || null
      };
      // 名稱對應到的規則適用範圍比檔案大：拆開，原規則留給其他孩子，檔案的規則另外新增
      if (match && byName) {
        var expand = function (ids) { return ids === 'all' ? next.children.map(function (c) { return c.id; }) : ids; };
        var incomingIds = expand(childIds);
        var remainder = expand(match.childIds).filter(function (id) { return incomingIds.indexOf(id) < 0; });
        if (remainder.length) {
          match.childIds = remainder;
          match = null;
        }
      }
      if (match) {
        claimed[match.id] = true;
        var changed = FIELDS.some(function (f) { return JSON.stringify(match[f]) !== JSON.stringify(incoming[f]); });
        if (changed) { FIELDS.forEach(function (f) { match[f] = clone(incoming[f]); }); result.itemsUpdated++; }
        else result.itemsUnchanged++;
        return;
      }
      var item = clone(incoming);
      item.id = uid();
      item.createdAt = t;
      next.items.push(item);
      claimed[item.id] = true;
      result.itemsAdded++;
    });

    src.rewards.forEach(function (r) {
      var found = next.rewards.find(function (x) { return x.name === r.name; });
      if (!found) {
        next.rewards.push({ id: uid(), name: r.name, cost: r.cost, currency: r.currency, createdAt: t });
        result.rewardsAdded++;
      } else if (found.cost !== r.cost || found.currency !== r.currency) {
        found.cost = r.cost; found.currency = r.currency;
        result.rewardsUpdated++;
      } else result.rewardsUnchanged++;
    });

    this.data = next;
    this.save();
    return result;
  };

  /** 外部（其他分頁）修改後重新讀取 */
  Store.prototype.reload = function () {
    this.load();
    var self = this;
    this.listeners.forEach(function (fn) { fn(self); });
  };

  var api = {
    Store: Store,
    migrate: migrate,
    dateKey: dateKey,
    parseDateKey: parseDateKey,
    weekStartKey: weekStartKey,
    memoryStorage: memoryStorage,
    defaultData: defaultData,
    SCHEMA_VERSION: SCHEMA_VERSION,
    levelThreshold: levelThreshold,
    SPECIAL_TASKS: SPECIAL_TASKS,
    memorySnapBackend: memorySnapBackend,
    STORAGE_WARN_CHARS: STORAGE_WARN_CHARS,
    BAG_KEYS: BAG_KEYS,
    emptyBag: emptyBag,
    DEFAULT_LIMITS: DEFAULT_LIMITS, LIMIT_MAX: LIMIT_MAX, EXTRA_STARS_MAX: EXTRA_STARS_MAX, STAR_REWARD_DEFAULT: STAR_REWARD_DEFAULT,
    SPECIAL_TASK_POINTS: SPECIAL_TASK_POINTS,
    CHARACTER_IDS: CHARACTER_IDS,
    starsForNet: starsForNet, starsForNetAt: starsForNetAt, scalePoints: scalePoints, pointScale: pointScale, SCALE_PRESETS: SCALE_PRESETS, TYPICAL_DAY_DEFAULT: TYPICAL_DAY_DEFAULT,
    GRAD_DEFAULT: GRAD_DEFAULT, normalizeGrad: normalizeGrad, addDaysKey: addDaysKey,
    STORAGE_KEY: STORAGE_KEY
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CGP = api;
})(typeof self !== 'undefined' ? self : this);
