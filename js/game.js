/*
 * 親子集點 — 冒險遊戲邏輯（Phase 3：最小可玩金島）
 *
 * 純邏輯，不碰 DOM。擴充 Store.prototype，瀏覽器與 Node 共用。
 *
 * 規則：
 * - 當天必須已解鎖並結算（進入今日冒險）才能使用地圖與商店
 * - 商店：6 面骰 5 星、12 面骰 10 星、溜冰鞋 4 星（前進 3 格）
 * - 每天最多擲 3 次骰子（6 面、12 面都算一次；溜冰鞋不算）
 * - 背包道具沒用完隔天仍保留
 * - 金島測試版 30 格；走到第 30 格停在終點（多餘步數不走、骰子不浪費：在終點就不能再擲）
 * - 地圖資料結構可擴充為 100 格（tiles 陣列長度即格數）
 * - 角色：8 種冒險夥伴，每個孩子各自選擇；與孩子頭像為同一個（child.avatar）
 */
(function (root) {
  'use strict';

  var CGP = (typeof module !== 'undefined' && module.exports) ? require('./store.js') : root.CGP;
  var Store = CGP.Store;
  var dateKey = CGP.dateKey;

  var DAILY_DICE_LIMIT = 3;
  /** Phase 4「抓住星星」：每天 1 次、約 10 秒；星星出現數不限，每抓 1 顆得 1 顆能量星星，獎勵最多 15 顆 */
  var DAILY_MINIGAME_LIMIT = 1;
  var MINIGAME_MAX_STARS = 8;   // 2026-11-25 家長：小遊戲獎勵上限 15 → 8（成就標準不變）
  /** 2026-11-08 家長調整：抓到的星星每 3 顆換 1 顆能量星星（無條件進位），最多 MINIGAME_MAX_STARS 顆 */
  var MINIGAME_RATE = 3;
  function minigameStars(caught) { var c = Math.max(0, Math.floor(Number(caught) || 0)); return Math.min(MINIGAME_MAX_STARS, Math.ceil(c / MINIGAME_RATE)); }
  var MINIGAME_SECONDS = 10;
  /**
   * 木島小遊戲「落葉找松果」（2026-11-08 家長決定）：25 堆落葉（5×5），先亮出松果位置讓孩子記住，蓋回去後翻找。
   * 計分版（木島小遊戲格）：3 回合越來越難，每回合翻錯 3 次就進下一回合；每顆松果換 1 顆能量星星（2026-11-19 家長改：三種小遊戲上限都 15；原本每 2 顆換 1 顆）（無條件進位；2026-11-08 家長曾改 1 換 1，後來改回 2 換 1），最多 15 顆松果 → 8 顆。
   * 劇情版（木島第 8 格）：1 回合、松果 5 顆、看 3 秒，翻錯沒關係、找齊就完成。
   */
  // 干擾物（2026-11-08 家長決定）：每回合 2 隻吃松果的松鼠，先看時和松果一起亮出來（同樣淡色底）；翻到松鼠算翻錯 1 次（劇情版不會失敗）
  var LEAF_GAME = { piles: 25, misses: 3, rate: 2, decoys: 2,   // rate：2026-11-25 家長改成 2 顆松果換 1 顆（無條件進位，最多 8，和其他小遊戲一致）
    rounds: [{ pine: 4, show: 3000 }, { pine: 5, show: 2500 }, { pine: 6, show: 2000 }],
    story: { pine: 5, show: 3000 } };
  var LEAF_MAX_FOUND = LEAF_GAME.rounds.reduce(function (n, r) { return n + r.pine; }, 0);
  function leafStars(found) { var c = Math.max(0, Math.min(LEAF_MAX_FOUND, Math.floor(Number(found) || 0))); return Math.min(MINIGAME_MAX_STARS, Math.ceil(c / LEAF_GAME.rate)); }
  /** 這座島的小遊戲（木島＝落葉找松果，其他島＝抓住星星） */
  /**
   * 這座島的小遊戲：木島＝落葉找松果；金島在木島上線前（2026-11-08 家長決定）各 1/2 機率抓住星星或落葉找松果，木島上線後回到抓住星星
   * rand：決定金島這一場玩哪一種（只有真的要開新的一場時才傳，避免多用掉亂數）
   */
  var GOLD_LEAF_CHANCE = 0.5;
  /**
   * 水島小遊戲「珊瑚灣撈魚趣」（2026-11-19 家長定稿）：參數全部集中在這裡。
   * 日常：水島小遊戲格一律撈魚，每天次數照既有小遊戲規則；能量星星每 3 條換 1 顆（無條件進位，2026-11-19 家長試玩撈到 54 條後調整）、最多 15 顆、至少 1 顆。
   * 劇情：第 34 格餵小白鯨前要撈滿 storyGoal 條（可分好幾局累積、存檔），不算每日次數、不給能量星星。
   */
  var FISH_GAME = { seconds: 45, nets: 5, durability: 100, grace: 0.5, drainPerSec: 20, puffer: 35, storyGoal: 10, rate: 3, maxStars: 8, maxCaught: 99,
    fish: 10, puffers: 1, jellies: 1, warnAt: 35 };   // fish：2026-11-19 家長改 2 倍；warnAt：耐久低於這個值網子變紅、抖動、顯示「快破了！」   // 畫面上同時游動的數量：可撈的魚、河豚、水母
  function fishStars(caught) { var c = Math.max(0, Math.floor(Number(caught) || 0)); return Math.max(1, Math.min(FISH_GAME.maxStars, Math.ceil(c / FISH_GAME.rate))); }
  function minigameOf(island, rand) {
    if (island === 'water') return 'fish';
    if (island === 'fire') return 'lava';   // 2026-11-22 火島《熔岩跳跳路》（火島開放後小遊戲格自動使用；docs/fire/LAVA_GAME_PLAN.md）
    if (island === 'wood') return 'leaf';
    if (island === 'gold' && !BOARDS.wood && rand) {
      if (typeof window !== 'undefined' && window.__cgpGoldGame) return window.__cgpGoldGame;   // 自動測試用：固定金島玩哪一種（不用亂數）
      return rand() < GOLD_LEAF_CHANCE ? 'leaf' : 'stars';
    }
    return 'stars';
  }

  /** 道具圖示：家長提供的白底插圖（images/items/，256×256 WebP，原圖 1024×1024 PNG），介面以白色圖示框＋contain 顯示 */
  /**
   * 冒險寶物商店（生活點數兌換）：每個孩子每週最多 3 件、同款最多持有 2 件（只限寶物商店購買）
   * 效果於後續階段接入；購買後放進背包。
   */
  var TREASURE_WEEKLY_LIMIT = 3, TREASURE_HOLD_LIMIT = 2;
  var TREASURES = [
    { id: 'skates', name: '溜冰鞋', icon: '🛼', img: 'images/items/roller_skate.webp', price: 10, desc: '向前移動 3 格（和飛行翼合計每天最多 5 次）' },
    { id: 'shield', name: '防護罩', icon: '🛡️', img: 'images/items/shield.webp', price: 10, desc: '自動擋住一次命運卡的「往回退」或「路障」（擋住路障還能前進 1 格）' },
    // 2026-11-25 家長：神奇骰子從寶物商店拿掉，改在星星商店賣（⭐50，每週 2 顆）；神祕寶箱照樣會開出
    { id: 'luckyMedal', name: '好運金牌', icon: '🥇', img: 'images/items/lucky_medal.webp', price: 100, desc: '下一次停在寶箱：升級成神祕寶箱（不用鑰匙，直接打開）；停在機會格：效果發生 2 次' },
    { id: 'wings', name: '飛行翼', icon: '🪽', img: 'images/items/flying_wings.webp', price: 100, desc: '向前飛行 20 格（和溜冰鞋合計每天最多 5 次）' },
    { id: 'starCall', name: '星星呼喚', icon: '🌠', img: 'images/minigame/star.webp', price: 50, desc: '馬上玩一局「抓住星星」（不占每天 1 次，每天最多用 1 個）' },   // 2026-11-08 新增
    { id: 'pineHide', name: '松果躲躲', icon: '🌰', img: 'images/wood/leaf_pinecone.webp', price: 50, desc: '馬上玩一局「落葉找松果」（不占每天 1 次，每天最多用 1 個）' },   // 2026-11-08 新增（比照星星呼喚，和星星呼喚各自計算）
    // 2026-12-02 家長：水島、火島的小遊戲也能用點數買（比照星星呼喚、松果躲躲；每天各用 1 個）
    { id: 'bubbleNet', name: '泡泡網', icon: '🫧', img: 'images/water/items/fish_bucket.webp', price: 50, desc: '馬上玩一局「珊瑚灣撈魚趣」（不占每天 1 次，每天最多用 1 個）', island: 'water' },
    { id: 'lavaShoes', name: '熔岩跳鞋', icon: '🌋', img: 'images/fire/tiles/hazard_lava.webp', price: 50, desc: '馬上玩一局「熔岩跳跳路」（不占每天 1 次，每天最多用 1 個）', island: 'fire' },
    // 2026-12-20 家長（docs/earth/EARTH_BADGES_ART_PROMPTS.md 第一節）：土島小遊戲道具，自己選快手補貨或忙碌午餐（要先解鎖）
    { id: 'lemoBasket', name: '萊莫的購物籃', icon: '🧺', img: 'images/earth/market/basket.webp', price: 50, desc: '馬上玩一局「萊莫的快手補貨」或「小莉的忙碌午餐」，自己選（要先在土島解鎖；不占每天 1 次，每天最多用 1 個）', island: 'earth' },
    // 2026-12-25 家長（docs/MINIGAME_ITEMS_PLAN.md）：每個小遊戲各 1 個道具；還沒解鎖的遊戲看得到但不能買（EXTRA_GAMES 的 tile）
    { id: 'railLever', name: '彩色轉轍桿', icon: '🎛️', img: 'images/items/railLever.webp', price: 50, desc: '馬上玩一局金島「礦車轉軌道」（不占每天 1 次，每天最多用 1 個）', island: 'gold' },
    { id: 'gemPouch', name: '寶石小布袋', icon: '💎', img: 'images/items/gemPouch.webp', price: 50, desc: '馬上玩一局金島「分類寶石」（不占每天 1 次，每天最多用 1 個）', island: 'gold' },
    { id: 'birdWhistle', name: '啄木鳥哨子', icon: '🐦', img: 'images/items/birdWhistle.webp', price: 50, desc: '馬上玩一局木島「啄木鳥幫樹抓蟲」（不占每天 1 次，每天最多用 1 個）', island: 'wood' },
    { id: 'chorusBaton', name: '小精靈指揮棒', icon: '🎵', img: 'images/items/chorusBaton.webp', price: 50, desc: '馬上玩一局木島「森林合唱團」（不占每天 1 次，每天最多用 1 個）', island: 'wood' },
    { id: 'woodKit', name: '樹屋積木箱', icon: '🪵', img: 'images/items/woodKit.webp', price: 50, desc: '馬上玩一局木島「疊木頭蓋樹屋」（不占每天 1 次，每天最多用 1 個）', island: 'wood' },
    { id: 'trainTicket', name: '隧道快車車票', icon: '🎫', img: 'images/items/trainTicket.webp', price: 50, desc: '馬上玩一局火島「火山隧道快車」（不占每天 1 次，每天最多用 1 個）', island: 'fire' },
    { id: 'door', name: '傳送門', icon: '🚪', img: 'images/items/magic_door.webp', price: 200, desc: '傳送到本島指定的格子（水島不能用）' },
    { id: 'submarine', name: '潛水艇', icon: '🚤', img: 'images/items/submarine.webp', price: 200, hold: 3, desc: '只能在水島用：從第 25 格以後直接開到水中的指定格子', island: 'water' }   // 2026-11-16 新增（2026-11-17 正式圖 E-30 驗收通過）
  ];
  /** 寶物價格（生活點數）依家庭點數尺度換算（2026-11-24） */
  Store.prototype.treasurePrice = function (itemId) { var t = TREASURES.find(function (x) { return x.id === itemId; }); return t ? this.scalePoints(t.price) : 0; };
  function treasureHold(id) { var t = TREASURES.find(function (x) { return x.id === id; }); return (t && t.hold) || TREASURE_HOLD_LIMIT; }

  var SHOP = [
    { id: 'd6', name: '6 面骰', icon: '🎲', img: 'images/items/dice_6.webp', price: 5, desc: '擲出 1～6 步' },
    { id: 'd12', name: '12 面骰', icon: '🎲', img: 'images/items/dice_12.webp', price: 10, desc: '擲出 1～12 步（每天還是只能擲 3 次骰子，只是換成大骰子）' },   // 2026-12-09 家長：說明不占額外次數
    { id: 'skates', name: '溜冰鞋', icon: '🛼', img: 'images/items/roller_skate.webp', price: 4, desc: '直接前進 3 格（不算擲骰次數；和飛行翼合計每天最多 5 次）' },
    { id: 'goldenKey', name: '黃金鑰匙', icon: '🔑', img: 'images/items/golden_key.webp', price: 10, desc: '打開地圖上撿到的神祕寶箱' },
    { id: 'magnet', name: '寶物磁鐵', icon: '🧲', img: 'images/items/treasure_magnet.webp', price: 10, desc: '吸取前後 5 格內的寶箱' },
    { id: 'rerollTicket', name: '命運重骰券', icon: '🎲', img: 'images/items/reroll_ticket.webp', price: 15, desc: '擲骰後可以重擲一次（不占每日次數；同一次只能用 1 張）' },   // 2026-11-24 家長：星星的新用途
    { id: 'magicDice', name: '神奇骰子', icon: '🎲', img: 'images/items/magic_dice.webp', price: 50, weekly: 2, desc: '額外擲一次 12 面骰（不占每日 3 次，每天最多用 1 顆）' },   // 2026-11-25 家長：每週最多買 2 顆
    { id: 'wings', name: '飛行翼', icon: '🪽', img: 'images/items/flying_wings.webp', price: 100, weekly: 1, desc: '向前飛行 20 格（和溜冰鞋合計每天最多 5 次）' },   // 2026-11-25 家長：每週最多買 1 個；2026-12-09 家長：⭐150 降到 ⭐100
    { id: 'magicShoes', name: '魔法鞋', icon: '👟', img: 'images/items/magic_shoes.webp', price: 40, weekly: 2, desc: '在地圖上選前後 3 格內的任一格走過去（不占擲骰和溜冰鞋次數，每天最多用 1 個）' }   // 2026-11-25 家長：docs/MAGIC_SHOES_PLAN.md
  ];
  /** 星星商店本週還能買幾個（沒有每週上限回傳 null） */
  Store.prototype.shopWeeklyLeft = function (childId, itemId) {
    var item = SHOP.find(function (x) { return x.id === itemId; });
    if (!item || !item.weekly) return null;
    var ws = CGP.weekStartKey(this.now()), reason = '購買' + item.name;
    var n = this.data.adventure.ledger.filter(function (l) { return l.childId === childId && l.reason === reason && l.date >= ws; }).length;
    return Math.max(0, item.weekly - n);
  };

  /** 8 種原創冒險夥伴（家長提供的原創設計），圖檔在 images/characters/v2/<id>.webp（2026-11-24 換新版黏土風） */
  var CHARACTERS = [
    { id: 'roundear', name: '圓耳獸', trait: '陽光・活力', icon: '🐾' },
    { id: 'longear', name: '長耳獸', trait: '溫柔・親切', icon: '🌿' },
    { id: 'horn', name: '小角龍獸', trait: '勇敢・探索', icon: '🪨' },
    { id: 'wing', name: '小翼獸', trait: '自由・飛翔', icon: '🪽' },
    { id: 'drop', name: '水滴獸', trait: '聰明・靈活', icon: '💧' },
    { id: 'sprout', name: '葉芽獸', trait: '成長・療癒', icon: '🌱' },
    { id: 'flame', name: '火苗獸', trait: '熱情・衝勁', icon: '🔥' },
    { id: 'stone', name: '石球獸', trait: '穩重・守護', icon: '⛰️' }
  ];
  var DEFAULT_CHARACTER = 'roundear';

  /**
   * 金島：分為四區（1～30、31～55、56～80、81～100 格）。
   * 目前只開放第一區「黃金沙灘與初級礦場」；座標來自 js/board-gold.js（由 data/gold_region01_tiles.json 產生）。
   * tiles[0] 為起點（第 1 格前方的沙灘，依第 1、2 格方向往回延伸一步），tiles[n] = 第 n 格。
   * 存檔使用穩定格子 ID（例如 gold-01-007），未來不重編。
   */
  var REGION01 = (typeof module !== 'undefined' && module.exports) ? require('./board-gold.js') : root.CGP_GOLD_REGION01;
  var REGION02 = (typeof module !== 'undefined' && module.exports) ? require('./board-gold-02.js') : root.CGP_GOLD_REGION02;
  var REGION03 = (typeof module !== 'undefined' && module.exports) ? require('./board-gold-03.js') : root.CGP_GOLD_REGION03;
  var REGION04 = (typeof module !== 'undefined' && module.exports) ? require('./board-gold-04.js') : root.CGP_GOLD_REGION04;
  var WOOD_DATA = (typeof module !== 'undefined' && module.exports) ? require('./board-wood.js') : root.CGP_WOOD_BOARD;
  var WATER_DATA = (typeof module !== 'undefined' && module.exports) ? require('./board-water.js') : root.CGP_WATER_BOARD;
  var FIRE_DATA = (typeof module !== 'undefined' && module.exports) ? require('./board-fire.js') : root.CGP_FIRE_BOARD;
  var EARTH_DATA = (typeof module !== 'undefined' && module.exports) ? require('./board-earth.js') : root.CGP_EARTH_BOARD;
  /**
   * 金島長地圖（總覽座標 1080×5400，左上為原點，由下往上走）：四張 1080×1350 背景由上到下為
   * 第四區（y 0）、第三區（1350）、第二區（2700）、第一區（4050）。格子的 gx、gy 為總覽座標；x、y 為所在背景圖內 0～1。
   */
  var WORLD = { width: 1080, height: 5400 };
  /**
   * 已開放到第幾區（1～4）。背景與最終座標到貨並核對後往上加：
   * 2026-11-07 第二區水晶礦谷（Codex 核定版 v3）；2026-11-07 第三區齒輪工坊（檢視版 v1）；2026-11-07 第四區金冠城堡（四區整合交件 v1）＝全島 100 格開放
   */
  var OPEN_REGIONS = 4;
  // 事件依既有遊戲規格（JSON 的 eventType 僅為占位；第 30 格為區域邊界）
  var TYPES = { 3: 'chance', 5: 'chest', 7: 'minigame', 9: 'chance', 11: 'fate', 12: 'chest', 14: 'fate', 15: 'chance', 17: 'minigame',
    19: 'chest', 21: 'fate', 22: 'chance', 24: 'minigame', 26: 'chest', 27: 'fate', 28: 'chance' };

  /**
   * Phase 4 命運卡（家長決定：特殊任務多一點）
   * 特殊任務 3 種各 22%、後退 1～2 格 19%、路障 15%（2026-11-08 家長調整：原本各 25%／10%／15%，讓防護罩更有用）
   */
  var FATE_CARDS = [
    { id: 'chore', weight: 22 }, { id: 'praise', weight: 22 }, { id: 'helper', weight: 22 },
    { id: 'back', weight: 19 }, { id: 'roadblock', weight: 15 }
  ];
  var ROADBLOCKS = [
    '一隻小螃蟹橫著走過來擋路，停下來跟牠打個招呼吧！',
    '礦車軌道上有一顆大石頭，大家一起等工人搬開。',
    '一陣海風吹來，帽子差點飛走，先停下來整理一下。',
    '路邊的小花開得好漂亮，停下來欣賞一下再出發。'
  ];
  /**
   * 各島的卡片文字（2026-11-08 家長決定：木島的機會卡／命運卡效果與機率完全不變，只換成森林主題的文字）
   * 沒列到的島沿用金島文字；cart＝機會卡「前進 2 格」、ore＝機會卡 ⭐2、back＝命運卡後退、roadblocks＝命運卡路障
   */
  var CARD_TEXT = {
    gold: { cart: '礦車載你額外前進 2 格！', ore: '發現發光礦石，得到 ⭐2', oreLedger: '機會：發現礦石',
      d6: '撿到一顆 🎲 6 面骰', chest: '找到一個小寶箱，得到 ⭐', skates: '撿到一雙 🛼 溜冰鞋',
      backShield: '一陣大風吹來，🛡️ 防護罩擋住了！沒有後退。', back: '一陣大風吹來，往回退了 {n} 格！', roadblocks: ROADBLOCKS },
    wood: { cart: '抓住藤蔓盪過去，額外前進 2 格！', ore: '發現一朵發光蘑菇，得到 ⭐2', oreLedger: '機會：發光蘑菇',
      d6: '在樹洞裡撿到一顆 🎲 6 面骰', chest: '在樹根下找到一個小寶箱，得到 ⭐', skates: '在落葉堆裡撿到一雙 🛼 溜冰鞋',
      backShield: '腳下的青苔好滑，🛡️ 防護罩擋住了！沒有滑回去。', back: '踩到滑滑的青苔，往回滑了 {n} 格！',
      roadblocks: [
        '一隻小刺蝟縮成一顆球擋在路中間，等牠慢慢走開吧！',
        '一棵倒下的大樹橫在小路上，大家一起從旁邊繞過去。',
        '松鼠們在路上排隊搬松果，先讓牠們過去。',
        '一群螢火蟲在前面跳舞，停下來欣賞一下再出發。'
      ] }
  };
  // 2026-11-18 家長：水島的命運卡後退改成鯊魚靠近（其他文字暫時沿用金島）
  CARD_TEXT.water = { cart: '一群海豚游過來，載你額外前進 2 格！', ore: '發現一顆發光的珍珠貝，得到 ⭐2', oreLedger: '機會：發光珍珠貝',
    d6: '在海草叢裡撿到一顆 🎲 6 面骰', chest: '在沙子底下找到一個小寶箱，得到 ⭐', skates: '在沉船碎片裡撿到一雙 🛼 溜冰鞋（上岸才能用）',
    backShield: '前面有鯊魚靠近，🛡️ 防護罩擋住了！不用後退。', back: '前面有鯊魚靠近，快後退 {n} 格！',
    roadblocks: [   // 2026-11-19 家長確認水島版文字（效果與機率不變）
      '一群小丑魚排隊游過去，先讓牠們過去吧！',
      '一隻大海龜慢慢游過路中間，等牠游走再出發。',
      '一團海草纏住了腳，先解開再繼續。',
      '一群水母在前面飄來飄去，停下來等牠們飄走。'
    ] };
  // 2026-12-01 家長：火島的機會卡、命運卡、路障改成火島相關（效果與機率不變）
  CARD_TEXT.fire = { cart: '一陣溫暖的熱氣流吹過來，載你額外前進 2 格！', cartOver: '一架小無人機飛過來！抓住它飛過{zone}，額外前進 {n} 格！', ore: '發現一顆發光的火山晶石，得到 ⭐2', oreLedger: '機會：火山晶石',
    d6: '在火山石縫裡撿到一顆 🎲 6 面骰', chest: '在黑沙底下找到一個小寶箱，得到 ⭐', skates: '在大岩石旁撿到一雙 🛼 溜冰鞋',
    backShield: '火山噴出一陣煙灰，🛡️ 防護罩擋住了！沒有後退。', back: '火山噴出一陣煙灰，往回退了 {n} 格！',
    roadblocks: [
      '一群小火山蜥蜴在路上曬太陽，等牠們爬走再出發。',
      '地上冒出一陣白白的蒸氣，等它散開再走。',
      '幾顆小火山石滾到路中間，先把它們推到旁邊。',
      '村民推著一車葡萄經過，先讓他們過去吧！'
    ] };
  // 2026-12-06 家長：土島的機會卡、命運卡、路障（docs/earth/EARTH_ISLAND_PLAN.md 第 3 節；效果與機率不變）
  CARD_TEXT.earth = { cart: '一支駱駝商隊經過，讓你坐上駝峰，載你額外前進 2 格！', cartOver: '駱駝不怕{zone}！牠有長長的睫毛，鼻孔還能關起來。商隊帶著你穿過{zone}，額外前進 {n} 格！', ore: '在紅土裡挖到一顆亮晶晶的沙漠玫瑰石，得到 ⭐2', oreLedger: '機會：沙漠玫瑰石',
    d6: '在仙人掌旁邊撿到一顆 🎲 6 面骰', chest: '在紅砂岩縫裡找到一個小寶箱，得到 ⭐', skates: '在路邊的木箱裡撿到一雙 🛼 溜冰鞋',
    backShield: '腳下的紅土突然鬆鬆的，🛡️ 防護罩擋住了！沒有滑下去。', back: '腳下的紅土突然鬆鬆的，往回滑了 {n} 格！',
    roadblocks: [
      '一團大大的風滾草滾過路中間，等它滾走再出發。',
      '一隻小蜥蜴趴在紅石頭上曬太陽，別吵醒牠，從旁邊繞過去。',
      '前面的仙人掌開花了，停下來欣賞一下再出發。',
      '一台載滿蔬菜的小貨車經過，先讓它過去吧！'
    ] };
  function cardText(island) { return CARD_TEXT[island] || CARD_TEXT.gold; }
  function pickWeighted(rand, list) {
    var total = list.reduce(function (s, x) { return s + x.weight; }, 0);
    var r = rand() * total;
    for (var i = 0; i < list.length; i++) { r -= list[i].weight; if (r < 0) return list[i]; }
    return list[list.length - 1];
  }
  var REGIONS = [
    { id: 'gold-01', name: '黃金沙灘與初級礦場', from: 1, to: 30, stripY: 4050,
      background: { webp: 'images/gold/region01.webp', jpg: 'images/gold/region01.webp' }, size: REGION01.referenceSize },
    { id: 'gold-02', name: '水晶礦谷', from: 31, to: 55, stripY: 2700, data: REGION02,
      background: { webp: 'images/gold/region02.webp', jpg: 'images/gold/region02.webp' }, size: { width: 1080, height: 1350 } },
    { id: 'gold-03', name: '齒輪工坊', from: 56, to: 80, stripY: 1350, data: REGION03,
      background: { webp: 'images/gold/region03.webp', jpg: 'images/gold/region03.webp' }, size: { width: 1080, height: 1350 } },
    { id: 'gold-04', name: '金冠城堡', from: 81, to: 100, stripY: 0, data: REGION04,
      background: { webp: 'images/gold/region04.webp', jpg: 'images/gold/region04.webp' }, size: { width: 1080, height: 1350 } }
  ];
  REGIONS.forEach(function (r, i) { r.available = i < OPEN_REGIONS; });
  /**
   * 建立金島格子：開放到第 open 區。只有最後開放區域的最後一格是邊界（第 100 格為全島終點 end），
   * 前面各區的邊界格改為一般格（可通過）。
   * @param {number} [open] 開放區數（預設 OPEN_REGIONS；測試可傳入模擬）
   */
  function buildGold(open) {
    if (open === undefined) open = OPEN_REGIONS;
    if (open === true) open = 2;                       // 相容舊測試 buildGold(true)＝開放到第二區
    var src = REGION01.tiles;
    var t1 = src[0], t2 = src[1];
    var r1 = REGIONS[0];
    var g = function (t) { t.gx = t.x * WORLD.width; t.gy = r1.stripY + t.y * r1.size.height; return t; };
    var tiles = [g({ n: 0, id: 'gold-01-start', regionId: 'gold-01', x: t1.x - (t2.x - t1.x), y: t1.y - (t2.y - t1.y), type: 'start' })];
    src.forEach(function (t) {
      tiles.push(g({ n: t.order, id: t.id, regionId: 'gold-01', x: t.x, y: t.y,
        type: t.eventType === 'region_boundary' ? 'boundary' : (TYPES[t.order] || 'normal') }));
    });
    for (var i = 1; i < open && i < REGIONS.length; i++) {
      var r = REGIONS[i];
      if (!r.data) break;
      r.data.tiles.forEach(function (t) {
        tiles.push({ n: t.order, id: t.id, regionId: r.id, gx: t.gx, gy: t.gy,
          x: t.gx / WORLD.width, y: (t.gy - r.stripY) / r.size.height, type: t.type });
      });
    }
    // 只有最後一格保留邊界；前面區域的邊界改為一般格
    tiles.forEach(function (t, k) { if (t.type === 'boundary' && k !== tiles.length - 1) t.type = 'normal'; });
    return { id: 'gold', name: '金島', goalName: '金冠城堡', totalTiles: 100, world: WORLD, regions: REGIONS, tiles: tiles };
  }
  var GOLD = buildGold();
  var BOARDS = { gold: GOLD };
  /**
   * 五座島環狀順序（規格書 Phase 6）：金 → 木 → 水 → 火 → 土 → 金。
   * 島嶼地圖資料到貨後用 registerBoard() 加入 BOARDS 就會開放；還沒開放的島會被跳過。
   */
  var ISLAND_ORDER = ['gold', 'wood', 'water', 'fire', 'earth'];
  var FIVE_TITLE = '五島冒險王';   // 2026-12-15 家長決定：五島全通稱號
  /**
   * 木島（2026-11-12 接入，Codex 第 2 版地圖）。格子類型沿用金島同格號（家長決定）；第 0 格起點、第 100 格全島終點（精靈巨樹樹洞）。
   * WOOD_OPEN＝false：資料與畫面都準備好，但孩子還不能前往（等滑梯正式圖與家長說開放）。開放時改成 true 即可。
   */
  var WOOD_OPEN = true;   // 2026-11-13 家長決定開放木島
  var woodOn = (WOOD_OPEN || !!root.__cgpWoodOpen) && !root.__cgpWoodClosed;   // __cgpWoodClosed：自動測試模擬「只有金島」的舊流程
  var WOOD_REGIONS = [['wood-01', '森林入口', 1, 30, 4050], ['wood-02', '藤蔓吊橋', 31, 55, 2700], ['wood-03', '樹屋村', 56, 80, 1350], ['wood-04', '精靈巨樹', 81, 100, 0]].map(function (r, i) {
    var img = 'images/wood/region0' + (i + 1) + '.webp';
    return { id: r[0], name: r[1], from: r[2], to: r[3], stripY: r[4], available: true, background: { webp: img, jpg: img }, size: { width: 1080, height: 1350 } };
  });
  function buildWood() {
    var tiles = WOOD_DATA.tiles.map(function (t) {
      var r = WOOD_REGIONS.filter(function (x) { return x.id === t.regionId; })[0];
      return { n: t.n, id: t.id, regionId: t.regionId, gx: t.gx, gy: t.gy, x: t.gx / WORLD.width, y: (t.gy - r.stripY) / r.size.height,
        type: t.n === 0 ? 'start' : GOLD.tiles[t.n].type };
    });
    return { id: 'wood', name: '木島', goalName: '精靈巨樹', totalTiles: 100, world: WORLD, regions: WOOD_REGIONS, tiles: tiles,
      guideSpots: WOOD_DATA.guideSpots, partyLawn: WOOD_DATA.partyLawn };
  }
  if (woodOn) BOARDS.wood = buildWood();
  /**
   * 水島（2026-11-17 接入，Codex 正式圖；計畫見 docs/water/WATER_ISLAND_PLAN.md）：4 張獨立場景（各 1080×1350，不接成長圖），
   * 格子的 gx、gy 是所在場景內的座標，regionId＝場景代號；畫面一次只顯示一個場景（board.scenes＝true）。
   * WATER_OPEN＝true：2026-11-19 家長決定正式開放（之前是 false，只能用試玩模式或 window.__cgpWaterOpen 預覽）。
   * 自動測試的舊流程用 window.__cgpWaterClosed = true 關掉水島。
   */
  var WATER_OPEN = true;
  // 2026-11-18 家長試玩模式：設定裡打開後只在「這台裝置」開放水島（存在 localStorage 的 cgp-water-trial），孩子其他裝置不受影響
  var waterTrial = false;
  // 正式開放後，舊的試玩設定不再作用（不會再顯示「試玩模式」橫幅）
  try { waterTrial = !WATER_OPEN && !!(root.localStorage && root.localStorage.getItem('cgp-water-trial') === '1'); } catch (e) { waterTrial = false; }
  var flagRoot = typeof globalThis !== 'undefined' ? globalThis : root;   // Node 測試裡 root 是 module.exports，開關要從 globalThis 讀（瀏覽器兩者相同）
  var waterOn = (WATER_OPEN || !!flagRoot.__cgpWaterOpen || waterTrial) && !flagRoot.__cgpWaterClosed;
  var WATER_SCENES = [['water-01', '珊瑚淺灘', 0, 24, 'images/water/scene01_v2.webp'], ['water-02', '深海世界', 25, 58, 'images/water/scene02_v2.webp'],
    ['water-03', '水下洞穴', 59, 82, 'images/water/scene03.webp'], ['water-04', '沉船', 83, 100, 'images/water/scene04.webp']].map(function (r) {
    return { id: r[0], name: r[1], from: r[2], to: r[3], stripY: 0, available: true, background: { webp: r[4], jpg: r[4] }, size: { width: 1080, height: 1350 } };
  });
  // 水島格子類型（計畫第 3 節；劇情格底層為一般格）
  var WATER_TYPES = (function () {
    var o = { 100: 'end' }, add = function (type, list) { list.forEach(function (n) { o[n] = type; }); };
    add('chest', [6, 14, 23, 28, 38, 52, 64, 74, 88, 96]);
    add('chance', [3, 11, 19, 26, 36, 44, 54, 60, 72, 80, 84, 94]);
    add('fate', [12, 20, 32, 46, 66, 76, 90]);
    add('minigame', [7, 15, 33, 40, 51, 68, 79, 93]);   // 2026-11-22 家長：多 2 格（第 79、93 格，後段原本沒有小遊戲）
    return o;
  })();
  function buildWater() {
    var tiles = WATER_DATA.tiles.map(function (t) {
      return { n: t.n, id: t.id, regionId: t.regionId, gx: t.gx, gy: t.gy, x: t.gx / 1080, y: t.gy / 1350, type: t.n === 0 ? 'start' : (WATER_TYPES[t.n] || 'normal') };
    });
    return { id: 'water', name: '水島', goalName: '萊莫的沉船', totalTiles: 100, world: { width: 1080, height: 1350 }, scenes: true,
      regions: WATER_SCENES, tiles: tiles, npcSpots: WATER_DATA.npcSpots };
  }
  if (waterOn) BOARDS.water = buildWater();
  /**
   * 火島（2026-11-28 第 0 批骨架；計畫 docs/fire/FIRE_ISLAND_PLAN.md）：比照水島 4 張場景。
   * FIRE_OPEN＝true：2026-12-06 家長實機驗收後正式開放（之前是 false，只能用 window.__cgpFireOpen 或 localStorage「cgp-fire-trial」＝1 預覽）。
   * S1～S4 都是正式圖與正式座標（2026-11-30 S3、S4 換上）。
   */
  var FIRE_OPEN = true;
  var fireTrial = false;
  try { fireTrial = !FIRE_OPEN && !!(root.localStorage && root.localStorage.getItem('cgp-fire-trial') === '1'); } catch (e) { fireTrial = false; }
  var fireOn = !!FIRE_DATA && waterOn && (FIRE_OPEN || !!flagRoot.__cgpFireOpen || fireTrial) && !flagRoot.__cgpFireClosed;
  var FIRE_SCENES = [['fire-01', '港口村莊', 0, 20, 'images/fire/map/scene01.webp'], ['fire-02', '山坡農園', 21, 40, 'images/fire/map/scene02.webp'],
    ['fire-03', '火山峭壁', 41, 65, 'images/fire/map/scene03.webp'], ['fire-04', '秘密基地', 66, 100, 'images/fire/map/scene04.webp']].map(function (r) {
    return { id: r[0], name: r[1], from: r[2], to: r[3], stripY: 0, available: true, background: { webp: r[4], jpg: r[4] }, size: { width: 1080, height: 1350 } };
  });
  // 火島格子類型（主線格 5、30、55、80、90 底層為一般格；危險格 hazard：停在格上才觸發）
  var FIRE_TYPES = (function () {
    var o = { 100: 'end' }, add = function (type, list) { list.forEach(function (n) { o[n] = type; }); };
    add('chest', [3, 12, 19, 33, 42, 52, 68, 78, 88, 97]);
    add('chance', [9, 17, 22, 35, 40, 49, 57, 64, 70, 83, 95, 99]);
    add('fate', [11, 20, 39, 51, 66, 74, 92]);
    add('minigame', [7, 15, 24, 37, 47, 62, 72, 93]);   // 2026-11-24 家長確認
    add('hazard', [27, 44, 59, 76, 86]);   // 2026-11-24 家長追加：熔岩危險格
    return o;
  })();
  /** 熔岩危險格：停在格上才觸發；有防護罩自動擋住（用掉 1 個），沒有就後退 2 格（落點不觸發事件） */
  var HAZARD_BACK = 2;
  var HAZARD_ZONE = { sandstorm: '沙塵暴', rockfall: '落石區', 'lava-stream': '岩漿小溪', 'lava-fissure': '岩漿裂縫', 'lava-fountain': '岩漿噴泉', 'steam-valve': '蒸氣閥' };   // 機會卡飛過危險格時的說法
  var HAZARD_TEXT = { sandstorm: '一陣沙塵暴捲過來，風沙好大，眼睛都睜不開！', 'lava-stream': '一道岩漿小溪流過路面！', 'lava-fissure': '岩縫裡的岩漿流過路面！', rockfall: '上面有落石滾下來！',
    'lava-fountain': '岩漿噴泉噴出來，溢到走道上了！', 'steam-valve': '蒸氣閥「噗——」地噴出熱氣！' };
  function buildFire() {
    var tiles = FIRE_DATA.tiles.map(function (t) {
      return { n: t.n, id: t.id, regionId: t.regionId, gx: t.gx, gy: t.gy, x: t.gx / 1080, y: t.gy / 1350, type: t.n === 0 ? 'start' : (FIRE_TYPES[t.n] || 'normal'),
        hazard: FIRE_DATA.hazards[String(t.n)] || undefined };
    });
    return { id: 'fire', name: '火島', goalName: '火箭發射台', totalTiles: 100, world: { width: 1080, height: 1350 }, scenes: true,
      regions: FIRE_SCENES, tiles: tiles, npcSpots: FIRE_DATA.npcSpots };
  }
  if (fireOn) BOARDS.fire = buildFire();
  /**
   * 土島（2026-12-06 第 0 批骨架；計畫 docs/earth/EARTH_ISLAND_PLAN.md）：比照火島 4 張場景，S1～S4 都是 Codex 正式圖與正式座標。
   * EARTH_OPEN＝false：孩子還不能前往；家長預覽＝這台裝置 localStorage「cgp-earth-trial」＝1（設定 → 土島預覽），自動測試＝window.__cgpEarthOpen。
   */
  var EARTH_OPEN = false;
  var earthTrial = false;
  try { earthTrial = !EARTH_OPEN && !!(root.localStorage && root.localStorage.getItem('cgp-earth-trial') === '1'); } catch (e) { earthTrial = false; }
  var earthOn = !!EARTH_DATA && fireOn && (EARTH_OPEN || !!flagRoot.__cgpEarthOpen || earthTrial) && !flagRoot.__cgpEarthClosed;
  var EARTH_SCENES = [['earth-01', '紅土荒漠', 0, 15, 'images/earth/map/scene01.webp'], ['earth-02', '砂岩峽谷', 16, 45, 'images/earth/map/scene02.webp'],
    ['earth-03', '綠洲生活小鎮', 46, 75, 'images/earth/map/scene03.webp'], ['earth-04', '美食小鎮', 76, 100, 'images/earth/map/scene04.webp']].map(function (r) {
    return { id: r[0], name: r[1], from: r[2], to: r[3], stripY: 0, available: true, background: { webp: r[4], jpg: r[4] }, size: { width: 1080, height: 1350 } };
  });
  // 土島格子類型（家長 12-06 定：數量比照火島；避開主線格 0、20、30、40、45、50、55、65、78、95、97、100 與沙塵暴前後格）
  var EARTH_TYPES = (function () {
    var o = { 100: 'end' }, add = function (type, list) { list.forEach(function (n) { o[n] = type; }); };
    add('chest', [3, 14, 22, 33, 43, 53, 68, 76, 89, 98]);
    add('chance', [6, 17, 28, 38, 47, 57, 63, 71, 81, 84, 92, 99]);
    add('fate', [11, 19, 31, 42, 58, 73, 90]);
    add('minigame', [7, 16, 27, 39, 48, 62, 74, 93]);
    add('hazard', [9, 25, 36, 60, 86]);   // 🌪️ 沙塵暴（共用火島 hazard 機制）
    return o;
  })();
  function buildEarth() {
    var tiles = EARTH_DATA.tiles.map(function (t) {
      return { n: t.n, id: t.id, regionId: t.regionId, gx: t.gx, gy: t.gy, x: t.gx / 1080, y: t.gy / 1350, type: t.n === 0 ? 'start' : (EARTH_TYPES[t.n] || 'normal'),
        hazard: EARTH_DATA.hazards[String(t.n)] || undefined };
    });
    return { id: 'earth', name: '土島', goalName: '綠洲餐廳', totalTiles: 100, world: { width: 1080, height: 1350 }, scenes: true,
      regions: EARTH_SCENES, tiles: tiles, npcSpots: EARTH_DATA.npcSpots };
  }
  if (earthOn) BOARDS.earth = buildEarth();
  if (!woodOn) TREASURES = TREASURES.filter(function (t) { return t.island !== 'wood'; });
  if (!waterOn) TREASURES = TREASURES.filter(function (t) { return t.island !== 'water'; });
  if (!fireOn) TREASURES = TREASURES.filter(function (t) { return t.island !== 'fire'; });   // 火島還沒開放：不賣熔岩跳鞋   // 水島還沒開放：商店先不賣潛水艇
  if (!earthOn) TREASURES = TREASURES.filter(function (t) { return t.island !== 'earth'; });   // 土島還沒開放：不賣萊莫的購物籃
  function registerBoard(id, board) { board.id = id; BOARDS[id] = board; return board; }
  /** 下一座已開放的島（沒有其他已開放的島時回傳 null＝留在原島繞下一輪） */
  function nextIsland(id) {
    var i = ISLAND_ORDER.indexOf(id);
    for (var k = 1; k < ISLAND_ORDER.length; k++) {
      var n = ISLAND_ORDER[(i + k) % ISLAND_ORDER.length];
      if (n !== id && BOARDS[n]) return n;
    }
    return null;
  }
  /** 金島的最遠格子（金島區域成就用；人在其他島時讀金島的保存進度） */
  function goldMax(p) { return p.island === 'gold' ? p.maxReached : (((p.islands || {}).gold || {}).maxReached || 0); }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function rint(rand, min, max) { return min + Math.floor(rand() * (max - min + 1)); }

  // ---------- 狀態 ----------
  Store.prototype.getPlayer = function (childId) {
    var adv = this.data.adventure;
    if (!adv.players[childId]) {
      var child = this.getChild(childId);
      adv.players[childId] = { island: 'gold', pos: 0, tileId: 'gold-01-start', character: child ? child.avatar : '', bag: CGP.emptyBag() };
    }
    var p = adv.players[childId];
    CGP.BAG_KEYS.forEach(function (k) { if (!(p.bag[k] >= 0)) p.bag[k] = 0; });   // 新道具代號補 0
    if (!Array.isArray(p.looted)) p.looted = [];
    if (!p.stats) p.stats = { chests: 0, mystery: 0 };
    if (!(p.goldClears >= 0)) p.goldClears = 0;
    if (!(p.maxReached >= p.pos)) p.maxReached = p.pos || 0;
    if (!p.islands || typeof p.islands !== 'object') p.islands = {};           // 其他島的保存進度 { 島: { laps, maxReached } }
    if (!p.islandClears || typeof p.islandClears !== 'object') p.islandClears = {};   // 金島以外的通關次數（金島沿用 goldClears）
    if (!p.story || typeof p.story !== 'object') p.story = {};   // 劇情完成日期 { ore, rail, tower, pinecone, flowers, invite, party }
    if (!p.gearHouse || typeof p.gearHouse !== 'object') p.gearHouse = { plays: 0 };   // 齒輪小屋：plays＝玩過幾局、giftDone＝拿過神祕寶箱的日期、chestDate＝最近一次拿一般寶箱的日期
    if (!p.fire || typeof p.fire !== 'object') p.fire = {};   // 火島故事進度（2026-11-29）：intro、seen（沿路短句）、block（奇怪的黑塊）
    if (!p.fire.seen || typeof p.fire.seen !== 'object') p.fire.seen = {};
    if (!p.earth || typeof p.earth !== 'object') p.earth = {};   // 土島故事進度（2026-12-06）：intro（降落過場＋開場看過）、base（基地蓋好，接著第二章）、seen（沿路短句）
    if (!p.earth.seen || typeof p.earth.seen !== 'object') p.earth.seen = {};
    if (p.earth.list !== null) p.earth.list = SHOPLIST.clean(p.earth.list);   // 2026-12-08 第 65 格購物清單進度（中途離開可以接著做；沒有＝null）
    if (p.earth.cook !== null) p.earth.cook = COOK.clean(p.earth.cook);   // 2026-12-09 第 78 格料理教室做到第幾步 {done}（中途離開接著做；沒有＝null）
    // 2026-12-10 長關卡拆天：restDate＝劇情日、oneDay＝{list, cook} 演完過（重玩連著演）
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.earth.restDate || '')) delete p.earth.restDate;
    var od = p.earth.oneDay && typeof p.earth.oneDay === 'object' ? p.earth.oneDay : {};
    p.earth.oneDay = { list: !!od.list, cook: !!od.cook, resto: !!od.resto, trip: !!od.trip };
    // 2026-12-12 第 97 格四島之旅（docs/earth/EARTH_TRIP_FINALE_SPEC.md）：tripDate＝最後演完一天的日期（一個遊玩日只演一天，不算劇情日）、
    // tripStep＝今天這一天做到第幾個存檔點、food＝開幕食材（紀念品，重置任務不清）
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.earth.tripDate || '')) p.earth.tripDate = '';
    p.earth.tripStep = Math.max(0, Math.min(9, Math.floor(Number(p.earth.tripStep)) || 0));
    var fd = p.earth.food && typeof p.earth.food === 'object' ? p.earth.food : {};
    p.earth.food = {}; TRIP.FOOD.forEach(function (f) { if (fd[f.id]) p.earth.food[f.id] = 1; });
    var hadBook = p.earth.book && typeof p.earth.book === 'object';
    p.earth.book = bookClean(p.earth.book, p.story);   // 2026-12-13 開幕大餐尋寶書（第 97 格）
    if (!hadBook) p.earth.tripStep = 0;
    // 2026-12-14 金島頁第 10 格幫小齒起床：wake＝存檔點時的狀態 {t, refused, dawdle, used, said}（沒有＝null）、wakeBest＝最早出門 {t, refused}
    p.earth.wake = wakeClean(p.earth.wake);
    var wb = p.earth.wakeBest;
    p.earth.wakeBest = wb && typeof wb === 'object' && Number(wb.t) >= 0 ? { t: Math.floor(Number(wb.t)), refused: Math.max(0, Math.floor(Number(wb.refused)) || 0) } : null;
    p.earth.resto = restoClean(p.earth.resto);
    p.earth.opened = !!p.earth.opened;   // 2026-12-15 第 100 格看過正式開幕（重玩可以略過劇情）
    p.earth.photo = photoClean(p.earth.photo);   // 2026-12-15 孩子排的大合照 {角色代號: [x×10, y×10, 波浪 0／1]}（沒有＝null）   // 2026-12-11 第 95 格餐廳進度（中途離開接著做；沒有＝null）
    // 2026-12-15 五島全通（docs/earth/FIVE_ISLAND_CLEAR_SPEC.md 第 2 節）：allClear＝看過土島正式開幕；title＝稱號；
    // flyDay＝阿翔第 100 格免費專機今天用過（日期）；climbStarDay＝爬樹洞今天給過星；replay＝逐格重玩紀錄（第 3 批）
    p.allClear = !!p.allClear || !!p.story.opening;
    if (typeof p.title !== 'string') p.title = '';
    if (p.allClear && !p.title) p.title = FIVE_TITLE;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.flyDay || '')) p.flyDay = '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.climbStarDay || '')) p.climbStarDay = '';
    if (!p.replay || typeof p.replay !== 'object') p.replay = {};
    // 2026-12-20 土島成就（docs/earth/EARTH_BADGES_ART_PROMPTS.md 第三節）：earthBest＝各成就第一次達成的日期（沒達成＝不放；舊紀錄不補算）
    var eb = p.earthBest && typeof p.earthBest === 'object' ? p.earthBest : {};
    p.earthBest = {}; EARTH_BEST.forEach(function (k) { if (/^\d{4}-\d{2}-\d{2}$/.test(eb[k] || '')) p.earthBest[k] = eb[k]; });
    // 2026-12-16 外島特產庫存（每種最多 9 份）、tripRedo＝第 97 格每頁最後重做的日期
    var spc = p.specials && typeof p.specials === 'object' ? p.specials : {};
    p.specials = {}; SPECIALS.forEach(function (s) { p.specials[s.id] = Math.max(0, Math.min(SPECIAL_MAX, Math.floor(Number(spc[s.id])) || 0)); });
    if (!p.tripRedo || typeof p.tripRedo !== 'object') p.tripRedo = {};
    // 2026-12-20 我的餐廳經營模式 3a（docs/earth/MY_RESTAURANT_PLAN.md）：fridge＝冰箱庫存 [{ id, n: 份數, d: 經過幾個開餐廳日（乾貨 -1） }]；restoDay＝今天選了餐廳日 { date, stars: 換掉幾顆星, coins: 換到幾元 }
    p.fridge = fridgeClean(p.fridge);
    syncSpecialLots(p);   // 2026-12-21 家長：特產也會壞（放 SPECIAL_KEEP 個開餐廳日），每批記住放了幾天
    if (!p.restoDay || typeof p.restoDay !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(p.restoDay.date || '')) p.restoDay = null;
    else p.restoDay = { date: p.restoDay.date, stars: Math.max(0, Math.floor(Number(p.restoDay.stars)) || 0), coins: Math.max(0, Math.floor(Number(p.restoDay.coins)) || 0) };
    if (!p.fridgeWaste || typeof p.fridgeWaste !== 'object' || !Array.isArray(p.fridgeWaste.items)) p.fridgeWaste = null;
    // 2026-12-21 我的餐廳 3b 營業：biz＝今天的營業（菜單、客人、收入）；bizLast＝上次營業的結算（給小莉比較）；bizRep＝口碑加分（3c）
    if (!p.biz || typeof p.biz !== 'object' || !p.biz.date || !Array.isArray(p.biz.guests) || !p.biz.menu) p.biz = null;
    if (!p.bizLast || typeof p.bizLast !== 'object') p.bizLast = null;
    p.bizRep = Math.max(0, Math.min(1, Math.floor(Number(p.bizRep)) || 0));
    // replayHold＝走路途中停在重玩格、還沒回答（{ group, tile, left }：剩下的步數）
    if (!p.replayHold || typeof p.replayHold !== 'object' || !(p.replayHold.left >= 0)) p.replayHold = null;
    p.storyAsk = null;   // 舊的「整座島重置」詢問作廢（第 1 批拿掉）
    p.coins = Math.max(0, Math.floor(Number(p.coins)) || 0);   // 2026-12-12 島嶼幣（土島超市、餐廳用；不能和能量星星互換）
    p.restoDeco = decoClean(p.restoDeco);   // 2026-12-12 餐廳裝飾（重置任務不清掉）
    p.job = jobClean(p.job);   // 2026-12-12 小小職人：今天的打工 {date, place, kind, paid}（沒有＝null）
    var jc = p.jobCount && typeof p.jobCount === 'object' ? p.jobCount : {};
    p.jobCount = {}; Object.keys(JOB.PLACES).forEach(function (k) { p.jobCount[k] = Math.max(0, Math.floor(Number(jc[k])) || 0); });   // 各職業打工總次數
    // 2026-12-24 土島新玩法成就（docs/earth/EARTH_NEW_BADGES_PLAN.md）：jobKinds＝做過的職業 {market: true, …}（舊存檔從 jobCount 補算）、
    // restoSold＝賣出過的料理 {bbq: true, …}、restoProfit＝餐廳營業 profit 累計（這兩個從現在開始記，不補算）
    var st0 = p.stats, jk = st0.jobKinds && typeof st0.jobKinds === 'object' ? st0.jobKinds : {}, rs = st0.restoSold && typeof st0.restoSold === 'object' ? st0.restoSold : {};
    st0.jobKinds = {}; Object.keys(JOB.PLACES).forEach(function (k) { if (jk[k] || p.jobCount[k] > 0) st0.jobKinds[k] = true; });
    st0.restoSold = {}; BIZ.ORDER.forEach(function (d) { if (rs[d]) st0.restoSold[d] = true; });
    st0.restoProfit = Math.max(0, Math.floor(Number(st0.restoProfit)) || 0);
    p.tools = toolsClean(p.tools);   // 2026-12-20 小小職人買的工具 ['flightCap', …]
    if (!p.earth.split) {   // 拆天以前的存檔（只做一次）：整關做完的兩天都算完成；料理教室做到第 3 步以後的，第 1 天算完成（不補星星）
      // （2026-12-19 拿掉「market65 做完 → list65 也算完成」：第 65 格拆開後陸龜奶奶在前面的第 59 格）
      if (p.story.cookClass && !p.story.cookPrep) p.story.cookPrep = p.story.cookClass;
      if (!p.story.cookPrep && p.earth.cook && p.earth.cook.done >= 3) p.story.cookPrep = this.today();
      if (p.story.market65) p.earth.oneDay.list = true;
      if (p.story.cookClass) p.earth.oneDay.cook = true;
      p.earth.split = true;
    }
    if (!p.earth.s59) {   // 2026-12-19 第 65 格拆開以前的存檔（只做一次）：已經走過第 59 格的，陸龜奶奶那關算完成（不補星星）；第 65 格做完的補小板板（二）
      if (!p.story.market65 && (p.story.list65 || (p.island === 'earth' && p.pos > 59))) p.story.market65 = p.story.list65 || this.today();
      if (p.story.list65 && !(p.bag.lemoBoard2 > 0)) p.bag.lemoBoard2 = 1;
      p.earth.s59 = true;
    }
    if (!p.wp20) {   // 2026-12-19 木島第 20 格啄木鳥加入以前的存檔（只做一次）：已經走過第 20 格或通關過木島的算完成（不補演、不補星星）
      var wi = p.islands.wood || {};
      if (!p.story.woodpecker && ((p.island === 'wood' && ((p.maxReached || 0) >= 20 || (p.laps || 0) > 0)) || (wi.maxReached || 0) >= 20 || (wi.laps || 0) > 0 || (p.islandClears.wood || 0) > 0)) p.story.woodpecker = this.today();
      p.wp20 = true;
    }
    if (!p.ch50) {   // 2026-12-19 木島第 50 格森林合唱團加入以前的存檔（只做一次）：已經走過第 50 格或通關過木島的算完成（不補演、不補星星）
      var wj = p.islands.wood || {};
      if (!p.story.chorus && ((p.island === 'wood' && ((p.maxReached || 0) >= 50 || (p.laps || 0) > 0)) || (wj.maxReached || 0) >= 50 || (wj.laps || 0) > 0 || (p.islandClears.wood || 0) > 0)) p.story.chorus = this.today();
      p.ch50 = true;
    }
    if (!p.th59) {   // 2026-12-19 木島第 59 格疊木頭蓋樹屋加入以前的存檔（只做一次）：已經走過第 59 格或通關過木島的算完成（不補演、不補星星；地圖上照樣出現新樹屋）
      var wk = p.islands.wood || {};
      if (!p.story.treehouse && ((p.island === 'wood' && ((p.maxReached || 0) >= 59 || (p.laps || 0) > 0)) || (wk.maxReached || 0) >= 59 || (wk.laps || 0) > 0 || (p.islandClears.wood || 0) > 0)) p.story.treehouse = this.today();
      p.th59 = true;
    }
    var ba = p.boardArt && typeof p.boardArt === 'object' ? p.boardArt : {};   // 2026-12-09 萊莫的小板板創作 {1: {d, s}, 2: {d, s}}（紀念品，重置任務不清）
    p.boardArt = {}; [1, 2].forEach(function (n) { var c = boardArtClean(ba[n]); if (c) p.boardArt[n] = c; });
    var ck = p.earth.clerk && typeof p.earth.clerk === 'object' ? p.earth.clerk : {};   // 2026-12-10 超市小店員：n＝接過幾位客人（前 4 位依序）、day＝最近一次領星的日期
    p.earth.clerk = { n: Math.max(0, Math.floor(Number(ck.n) || 0)), day: typeof ck.day === 'string' ? ck.day : '' };
    if (!p.earth.market || typeof p.earth.market !== 'object') p.earth.market = {};   // 2026-12-08 萊莫的超市找東西紀錄：find1（第 50 格整理前）、find2（第 55 格整理後），各是 {sec, opens}
    if (!p.belugaFeed || typeof p.belugaFeed !== 'object') p.belugaFeed = { stock: 0, count: 0 };   // 2026-12-02 餵小白鯨（魚桶存魚）
    if (!p.water || typeof p.water !== 'object') p.water = {};   // 水島故事進度：seen（沿路對話）、bucket（魚桶）、bottle（牛奶瓶）、welcomed、bossStage、folkMet（看過結尾昏倒的火島居民；重置任務會清掉）
    // 位置以穩定格子 ID 為準；舊存檔只有整數格號時對應到同號的格子（第 n 格 → gold-01-00n）
    var board = BOARDS[p.island] || GOLD;
    var idx = p.tileId ? board.tiles.findIndex(function (t) { return t.id === p.tileId; }) : -1;
    if (idx >= 0) p.pos = idx;
    else {
      p.pos = Math.max(0, Math.min(p.pos || 0, board.tiles.length - 1));
      p.tileId = board.tiles[p.pos].id;
    }
    return p;
  };
  /** 目前所在格子（含起點） */
  Store.prototype.getPlayerTile = function (childId) {
    var p = this.getPlayer(childId);
    return this.getBoard(childId).tiles[p.pos];
  };
  Store.prototype.getBoard = function (childId) {
    var p = this.data.adventure.players[childId]; // 不經 getPlayer，避免移動途中重新對應位置
    return (p && BOARDS[p.island]) || GOLD;
  };
  /** 直接移到指定格子（測試與修正用） */
  Store.prototype.setPlayerTile = function (childId, n) {
    var p = this.getPlayer(childId);
    var tiles = this.getBoard(childId).tiles;
    p.pos = Math.max(0, Math.min(n, tiles.length - 1));
    p.tileId = tiles[p.pos].id;
  };
  /** 今天是否可以玩（已解鎖並結算） */
  Store.prototype.canPlayToday = function (childId) {
    if (this.isTester && this.isTester(childId)) return !this.isAdventureEnded(childId);   // 測試孩子不用先結算
    return !!this.getSettlement(childId) && !this.isAdventureEnded(childId);
  };
  /** 今天的冒險是否已按「結束今日冒險」 */
  Store.prototype.isAdventureEnded = function (childId) {
    var today = this.today();
    return this.data.adventure.dayEnds.some(function (x) { return x.childId === childId && x.date === today; });
  };

  Store.prototype.setCharacter = function (childId, charId) {
    if (!CHARACTERS.some(function (c) { return c.id === charId; })) throw new Error('沒有這個角色');
    // 頭像與冒險夥伴是同一個：一起更新
    this.updateChild(childId, { avatar: charId });
  };

  Store.prototype._requirePlay = function (childId) {
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    if (this.isAdventureEnded(childId)) throw new Error('今天的冒險已經結束了，明天再來！');
    if (!this.canPlayToday(childId)) throw new Error('今日冒險尚未出發：先在任務頁按「進入今日冒險」');
    if (this.isRestoDay && this.isRestoDay(childId)) throw new Error('今天是餐廳日，明天再去冒險！');   // 2026-12-20 餐廳日：不擲骰、不走步數、不打工
  };

  Store.prototype._ledger = function (childId, delta, reason) {
    this.data.adventure.ledger.push({ id: uid(), childId: childId, date: this.today(), delta: delta, reason: reason, ts: this.now().getTime() });
  };

  // ---------- 商店 ----------
  Store.prototype.buyItem = function (childId, itemId) {
    this._requirePlay(childId);
    var item = SHOP.find(function (x) { return x.id === itemId; });
    if (!item) throw new Error('沒有這個商品');
    if (item.weekly && this.shopWeeklyLeft(childId, item.id) <= 0) throw new Error(item.name + '每週最多買 ' + item.weekly + ' 個，下週再來！');
    if (this.getStarBalance(childId) < item.price) throw new Error('能量星星不夠');
    this._ledger(childId, -item.price, '購買' + item.name);
    var p = this.getPlayer(childId);
    p.bag[item.id]++;
    var bonus = 0;
    if (item.id === 'd6' && !p.starterBuy && !(typeof globalThis !== 'undefined' && globalThis.__cgpNoStarter)) {   // 2026-11-19 家長：新手任務「去商店買 1 顆 6 面骰」→ 再送 1 顆（每個孩子只送一次）
      p.starterBuy = true; p.bag.d6++; bonus = 1;
      this._logItem(childId, 'grant', 'd6', 1, '新手獎勵', '第一次在商店買 6 面骰');
    }
    this.save();
    return bonus ? Object.assign({}, item, { starterBonus: bonus }) : item;
  };

  // ---------- 寶箱內容（地圖寶箱格與背包寶箱共用同一套） ----------
  /** 一般寶箱（2026-11-24 家長：寶箱變大）：55% 得 3～8 星；其餘溜冰鞋、6 面骰、12 面骰各 15% */
  Store.prototype._rollRegularChest = function (childId, reason) {
    var rand = this.random, p = this.getPlayer(childId), out = { stars: 0, items: {}, text: '' };
    p.stats.chests++;
    var roll = rand();
    if (roll < 0.55) {
      out.stars = rint(rand, 3, 8);
      this._ledger(childId, out.stars, reason);
      out.text = '得到 ⭐' + out.stars + ' 能量星星';
    } else if (roll < 0.7) {
      p.bag.skates++; out.items.skates = 1; out.text = '得到一雙 🛼 溜冰鞋';
    } else if (roll < 0.85) {
      p.bag.d6++; out.items.d6 = 1; out.text = '得到一顆 🎲 6 面骰';
    } else {
      p.bag.d12++; out.items.d12 = 1; out.text = '得到一顆 🎲 12 面骰';
    }
    Object.keys(out.items).forEach(function (k) { this._logItem(childId, 'grant', k, out.items[k], reason, out.text); }, this);
    return out;
  };
  /** 神祕寶箱獎勵池：7 種特殊道具（呼叫專機為稀有獎勵） */
  // 2026-12-02 家長：加 4 種小遊戲道具各 5%；傳送門太強改 3%、飛行翼 7%；其餘 4 種平分剩下的 70%（權重以千分比計）
  var MYSTERY_POOL = [
    { id: 'skates', name: '溜冰鞋', icon: '🛼', weight: 175 }, { id: 'magicDice', name: '神奇骰子', icon: '🎲', weight: 175 },
    { id: 'luckyMedal', name: '好運金牌', icon: '🥇', weight: 175 }, { id: 'shield', name: '防護罩', icon: '🛡️', weight: 175 },
    { id: 'starCall', name: '星星呼喚', icon: '🌠', weight: 50 }, { id: 'pineHide', name: '松果躲躲', icon: '🌰', weight: 50 },
    { id: 'bubbleNet', name: '泡泡網', icon: '🫧', weight: 50, island: 'water' }, { id: 'lavaShoes', name: '熔岩跳鞋', icon: '🌋', weight: 50, island: 'fire' },
    { id: 'lemoBasket', name: '萊莫的購物籃', icon: '🧺', weight: 50, island: 'earth' },   // 2026-12-20 家長：土島開放後才會開出
    { id: 'railLever', name: '彩色轉轍桿', icon: '🎛️', weight: 50, island: 'gold' },
    { id: 'gemPouch', name: '寶石小布袋', icon: '💎', weight: 50, island: 'gold' },
    { id: 'birdWhistle', name: '啄木鳥哨子', icon: '🐦', weight: 50, island: 'wood' },
    { id: 'chorusBaton', name: '小精靈指揮棒', icon: '🎵', weight: 50, island: 'wood' },
    { id: 'woodKit', name: '樹屋積木箱', icon: '🪵', weight: 50, island: 'wood' },
    { id: 'trainTicket', name: '隧道快車車票', icon: '🎫', weight: 50, island: 'fire' },
    { id: 'wings', name: '飛行翼', icon: '🪽', weight: 70 }, { id: 'door', name: '傳送門', icon: '🚪', weight: 30 },
    { id: 'airplane', name: '呼叫專機', icon: '✈️', weight: 40 }
  ];
  /** 小遊戲道具合起來的權重：每座島都開放時 250，土島還沒開放時 200（和 2026-12-25 以前一樣） */
  var MYSTERY_GAME_WEIGHT = earthOn ? 250 : 200;
  function isGameItem(id) { return id === 'starCall' || id === 'pineHide' || id === 'lemoBasket' || !!EXTRA_GAMES[id]; }
  /** 這個小遊戲道具，孩子現在用得到嗎（島開放了、遊戲也解鎖了） */
  Store.prototype.gameItemReady = function (childId, id) {
    if (!isGameItem(id)) return false;
    if ((id === 'bubbleNet' && !waterOn) || (id === 'lavaShoes' && !fireOn) || (id === 'trainTicket' && !fireOn)) return false;
    if (id === 'lemoBasket') return earthOn && this.basketGames(childId).length > 0;
    return !this.extraGameLock(childId, id);
  };
  Store.prototype._rollMysteryChest = function (childId) {
    this.getPlayer(childId).stats.mystery++;
    // 呼叫專機：飛行學院訓練三完成才會開出（2026-11-09 家長決定：用不到的不給；12-15 五島全通規格 3-3）；其餘依原本權重比例分配
    var AIRPLANE_READY = this.airplaneReady(childId);
    // 還沒開放的島，它的小遊戲道具不會開出（機率自動依比例分給其他寶物）
    // 2026-12-25 家長：小遊戲道具只開出這個孩子用得到的；合起來的權重固定（MYSTERY_GAME_WEIGHT），由用得到的平分，道具變多也不會稀釋其他寶物
    var self = this, games = MYSTERY_POOL.filter(function (x) { return self.gameItemReady(childId, x.id); }).length;
    var item = pickWeighted(this.random, MYSTERY_POOL.filter(function (x) { return (AIRPLANE_READY || x.id !== 'airplane') && !(x.island === 'water' && !waterOn) && !(x.island === 'fire' && !fireOn) && !(x.island === 'earth' && !earthOn) && (!isGameItem(x.id) || self.gameItemReady(childId, x.id)); })
      .map(function (x) { return isGameItem(x.id) ? Object.assign({}, x, { weight: MYSTERY_GAME_WEIGHT / games }) : x; }));
    this.getPlayer(childId).bag[item.id]++;
    var items = {}; items[item.id] = 1;
    return { stars: 0, items: items, item: item.id, text: '得到 ' + item.icon + ' ' + item.name + '！' };
  };
  Store.prototype._logItem = function (childId, action, item, qty, source, result) {
    this.data.adventure.itemLog.push({ id: uid(), childId: childId, action: action, item: item, qty: qty || 1, source: source || '',
      result: result || '', date: this.today(), ts: this.now().getTime() });
  };
  /**
   * 開背包裡的寶箱：kind = 'chest'（一般寶箱）或 'giftMysteryChest'（神諭祝福的神祕寶箱，免鑰匙）
   * 不需要當天出發冒險；內容沿用既有獎勵池。
   */
  Store.prototype.openChest = function (childId, kind) {
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    if (kind !== 'chest' && kind !== 'giftMysteryChest' && kind !== 'mysteryChest') throw new Error('沒有這種寶箱');
    var p = this.getPlayer(childId);
    if (!(p.bag[kind] > 0)) throw new Error('背包裡沒有這種寶箱');
    if (kind === 'mysteryChest') {
      if (!(p.bag.goldenKey > 0)) throw new Error('需要 1 把 🔑 黃金鑰匙才能打開（星星商店有賣）');
      p.bag.goldenKey--;
      this._logItem(childId, 'use', 'goldenKey', 1, '背包', '打開神祕寶箱');
    }
    p.bag[kind]--;
    var res = kind === 'chest' ? this._rollRegularChest(childId, '一般寶箱') : this._rollMysteryChest(childId);
    res.kind = kind;
    this._logItem(childId, 'open', kind, 1, '背包', res.text);
    this.save();
    return res;
  };

  // ---------- 地圖上的神祕寶箱 ----------
  // 2026-11-09 家長調整：次數用完轉換的神祕寶箱「總共只留 2 個」（還沒撿走的，含等待出現與已在地圖上），撿走一個才能再轉
  var OVERFLOW_CHEST_DAILY = 2, MILESTONE_KEY = 500, MILESTONE_CHEST = 1000, MAGNET_RANGE = 5;
  /** 新增一個還沒出現的神祕寶箱；source：overflow（次數用完轉換，還沒撿走的最多 2 個）、milestone、island */
  Store.prototype._addMapChest = function (childId, source) {
    var today = this.today();
    if (source === 'overflow' && this.data.adventure.mapChests.filter(function (x) {
      return x.childId === childId && x.source === 'overflow';
    }).length >= OVERFLOW_CHEST_DAILY) return null;
    var c = { id: uid(), childId: childId, island: this.getPlayer(childId).island, source: source, createdDate: today, tileId: '', n: 0, hinted: false, ts: this.now().getTime() };
    this.data.adventure.mapChests.push(c);
    this._logItem(childId, 'grant', 'mapChest', 1, source === 'overflow' ? '次數用完轉換' : source === 'milestone' ? '點數里程碑' : '新島嶼', '下次冒險時出現在地圖上');
    return c;
  };
  /**
   * 讓等待中的神祕寶箱出現在這座島上、角色還沒走到的格子：前方第 2 格到終點前一格之間隨機一格（2026-11-09 家長調整，原本前方 2～8 格），
   * 兩個寶箱不放同一格。
   * 次數用完轉換的寶箱要等到之後的日子才出現；里程碑的下次進入地圖就出現。
   * @returns 這次新出現的寶箱數
   */
  var WATER_NO_CHEST = [8, 16, 34, 48, 49, 56, 100];   // 水島：關卡格與鯊魚過關後的第 49 格不放神祕寶箱
  Store.prototype.placeMapChests = function (childId) {
    var p = this.getPlayer(childId), today = this.today(), self = this;
    var tiles = this.getBoard(childId).tiles, last = tiles.length - 2;
    var placed = 0;
    // 2026-11-28 家長：換島時，還沒撿的神祕寶箱跟著孩子到現在這座島（原本會留在舊島，還佔住「最多 2 個」的名額）
    this.data.adventure.mapChests.forEach(function (c) {
      if (c.childId === childId && c.island !== p.island) { c.island = p.island; c.tileId = ''; c.n = 0; c.hinted = false; placed++; }
    });
    this.data.adventure.mapChests.forEach(function (c) {
      if (c.childId !== childId || c.tileId || c.island !== p.island) return;
      if (c.source === 'overflow' && !(today > c.createdDate)) return;
      if (p.pos + 2 > last) return;                          // 前方沒有位置：等下一區開放
      var used = self.data.adventure.mapChests.filter(function (x) { return x.childId === childId && x.tileId && x.island === p.island; }).map(function (x) { return x.n; });
      var free = [];
      for (var t = p.pos + 2; t <= last; t++) if (used.indexOf(t) < 0 && !(p.island === 'water' && WATER_NO_CHEST.indexOf(t) >= 0)) free.push(t);
      if (!free.length) return;
      var n = free[rint(self.random, 0, free.length - 1)];
      c.n = n; c.tileId = tiles[n].id; c.hinted = false;
      placed++;
    });
    if (placed) this.save();
    return placed;
  };
  /** 地圖上已出現、還沒撿的神祕寶箱 */
  Store.prototype.getMapChests = function (childId) {
    var p = this.getPlayer(childId);
    return this.data.adventure.mapChests.filter(function (c) { return c.childId === childId && c.tileId && c.island === p.island; });
  };
  /** 進入地圖時的提示「附近似乎藏著神祕寶物……」只顯示一次 */
  Store.prototype.takeChestHint = function (childId) {
    var list = this.getMapChests(childId).filter(function (c) { return !c.hinted; });
    list.forEach(function (c) { c.hinted = true; });
    if (list.length) this.save();
    return list.length;
  };
  /** 經過或停在有神祕寶箱的格子：撿起來放進背包（未開啟，要鑰匙） */
  Store.prototype._collectAt = function (childId, positions) {
    var p = this.getPlayer(childId), got = 0, self = this;
    this.data.adventure.mapChests = this.data.adventure.mapChests.filter(function (c) {
      if (c.childId === childId && c.tileId && c.island === p.island && positions.indexOf(c.n) >= 0) {
        p.bag.mysteryChest++; got++;
        self._logItem(childId, 'grant', 'mysteryChest', 1, '地圖第 ' + c.n + ' 格', '撿到神祕寶箱');
        return false;
      }
      return true;
    });
    return got;
  };

  // ---------- 寶物磁鐵 ----------
  /** 前後 5 格內可以吸的寶物：地圖上的神祕寶箱、還沒被吸走的一般寶箱格 */
  Store.prototype.getMagnetTargets = function (childId) {
    var p = this.getPlayer(childId), tiles = this.getBoard(childId).tiles, out = [];
    this.getMapChests(childId).forEach(function (c) {
      if (Math.abs(c.n - p.pos) <= MAGNET_RANGE) out.push({ type: 'mystery', id: c.id, n: c.n, name: '神祕寶箱' });
    });
    tiles.forEach(function (t) {
      if (t.type === 'chest' && t.n !== p.pos && Math.abs(t.n - p.pos) <= MAGNET_RANGE && p.looted.indexOf(t.id) < 0) out.push({ type: 'tile', id: t.id, n: t.n, name: '一般寶箱' });
    });
    return out.sort(function (a, b) { return a.n - b.n; });
  };
  /** 使用寶物磁鐵吸取一個目標（{ type, id }） */
  Store.prototype.useMagnet = function (childId, type, id) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (!(p.bag.magnet > 0)) throw new Error('背包裡沒有寶物磁鐵');
    var target = this.getMagnetTargets(childId).find(function (t) { return t.type === type && t.id === id; });
    if (!target) throw new Error('這個寶物不在磁鐵範圍內（前後 ' + MAGNET_RANGE + ' 格）');
    p.bag.magnet--;
    var res = { type: type, n: target.n, stars: 0, items: {}, text: '' };
    if (type === 'mystery') {
      this.data.adventure.mapChests = this.data.adventure.mapChests.filter(function (c) { return c.id !== id; });
      p.bag.mysteryChest++;
      res.items.mysteryChest = 1;
      res.text = '吸到第 ' + target.n + ' 格的 🎁 神祕寶箱！（用黃金鑰匙打開）';
    } else {
      var cr = this._rollRegularChest(childId, '寶物磁鐵');
      p.looted.push(id);
      res.stars = cr.stars; res.items = cr.items;
      res.text = '吸到第 ' + target.n + ' 格的寶箱：' + cr.text;
    }
    this._logItem(childId, 'use', 'magnet', 1, '背包', res.text);
    this.save();
    return res;
  };

  // ---------- 累計得分里程碑：每 +500 黃金鑰匙、每 +1000 神祕寶箱（不補發、不重複） ----------
  /** 還沒有里程碑紀錄的孩子，從目前的累計得分開始算 */
  Store.prototype._initMilestones = function () {
    var self = this, ms = this.data.milestones, changed = false;
    this.data.children.forEach(function (c) {
      if (!ms[c.id]) { ms[c.id] = { base: self.getEarned(c.id), keys: 0, chests: 0 }; changed = true; }
    });
    return changed;
  };
  /** 加紀錄後呼叫：跨過新的門檻就發獎（同一門檻只發一次） @returns {{ keys, chests }} 這次新發的數量 */
  Store.prototype._checkMilestones = function (childId) {
    var ms = this.data.milestones[childId];
    if (!ms) { this._initMilestones(); return { keys: 0, chests: 0 }; }
    var gain = this.getEarned(childId) - ms.base, out = { keys: 0, chests: 0 };
    var p = this.getPlayer(childId);
    var mKey = this.scalePoints(MILESTONE_KEY), mChest = this.scalePoints(MILESTONE_CHEST);   // 2026-11-24：門檻跟著家庭點數尺度
    while (ms.keys < Math.floor(gain / mKey)) {
      ms.keys++; out.keys++; p.bag.goldenKey++;
      this._logItem(childId, 'grant', 'goldenKey', 1, '點數里程碑', '累計得分 +' + (ms.keys * mKey));
    }
    while (ms.chests < Math.floor(gain / mChest)) {
      ms.chests++; out.chests++;
      this._addMapChest(childId, 'milestone');
    }
    return out;
  };

  // ---------- 神諭祝福（媽媽加碼） ----------
  var BLESSINGS = [
    { id: 'chest', name: '一般寶箱', icon: '📦', img: 'images/tiles/chest.webp', desc: '加入寶箱庫存，打開可得星星或道具' },
    { id: 'mysteryChest', name: '神祕寶箱', icon: '🎁', img: 'images/items/mystery_chest.webp', desc: '加入寶箱庫存，不用鑰匙，打開可得特殊道具' },
    { id: 'rerollTicket', name: '命運重骰券', icon: '🎲', img: 'images/items/reroll_ticket.webp', desc: '對剛擲出的結果重新擲一次（不占每日次數）' },
    { id: 'bonusPlay', name: '再來 3 次', icon: '🎮', img: 'images/items/bonus_play.webp', desc: '啟用當天額外 +3 次擲骰、+3 次小遊戲' },
    { id: 'luckyStar', name: '幸運星', icon: '🌟', img: 'images/minigame/star.webp', desc: '立即獲得 10 顆能量星星' }
  ];
  var BLESSING_MAX_QTY = 5, LUCKY_STAR = 10;
  /**
   * 家長發送神諭祝福：只有輸入家長密碼解鎖後才能寫入；不消耗點數與星星；不算寶物商店每週件數
   * @returns 發送紀錄
   */
  Store.prototype.sendBlessing = function (childId, kind, qty, message) {
    this._requireParent();
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    var b = BLESSINGS.find(function (x) { return x.id === kind; });
    if (!b) throw new Error('沒有這種祝福');
    var n = qty == null || qty === '' ? 1 : Math.floor(Number(qty));   // 預設 1 份
    if (!(n >= 1 && n <= BLESSING_MAX_QTY)) throw new Error('數量請選 1～' + BLESSING_MAX_QTY);
    var p = this.getPlayer(childId);
    if (kind === 'luckyStar') this._ledger(childId, LUCKY_STAR * n, '神諭祝福：幸運星');
    else p.bag[kind === 'mysteryChest' ? 'giftMysteryChest' : kind] += n;
    var rec = { id: uid(), childId: childId, kind: kind, qty: n, message: String(message || '').trim().slice(0, 100),
      date: this.today(), ts: this.now().getTime(), seen: false };
    this.data.adventure.blessings.push(rec);
    this._logItem(childId, 'grant', kind, n, '神諭祝福', kind === 'luckyStar' ? '+' + (LUCKY_STAR * n) + ' 能量星星' : '');
    this.save();
    return rec;
  };
  /**
   * 家長收回當天送出的神諭祝福：只收回孩子還沒用掉的部分（背包裡還在的道具、還在的星星；星星不會變負數），孩子那邊不另外提示
   * @returns {{taken:number, used:number, stars:boolean}} taken＝收回幾份（幸運星為星星數），used＝已用掉幾份
   */
  Store.prototype.revokeBlessing = function (id) {
    this._requireParent();
    var rec = this.data.adventure.blessings.find(function (x) { return x.id === id; });
    if (!rec) throw new Error('找不到這筆神諭祝福');
    if (rec.revoked) throw new Error('這筆已經收回了');
    if (rec.date !== this.today()) throw new Error('只能收回今天送出的神諭祝福');
    var childId = rec.childId, p = this.getPlayer(childId), total, taken;
    if (rec.kind === 'luckyStar') {
      total = LUCKY_STAR * rec.qty;
      taken = Math.min(total, Math.max(0, this.getStarBalance(childId)));
      if (taken) this._ledger(childId, -taken, '收回神諭祝福：幸運星');
    } else {
      var key = rec.kind === 'mysteryChest' ? 'giftMysteryChest' : rec.kind;
      total = rec.qty;
      taken = Math.min(total, Math.max(0, p.bag[key] || 0));
      p.bag[key] -= taken;
    }
    rec.revoked = { ts: this.now().getTime(), taken: taken, total: total };
    rec.seen = true;   // 還沒打開的領取畫面不再出現
    // 道具紀錄：把當初那筆「取得」改成實際留下的份數（全部收回就刪掉），每日摘要才不會多算
    var log = this.data.adventure.itemLog, keep = rec.kind === 'luckyStar' ? (taken === total ? 0 : rec.qty) : rec.qty - taken;
    var gi = -1, best = Infinity;
    log.forEach(function (x, i) {
      var d = Math.abs(x.ts - rec.ts);
      if (x.childId === childId && x.action === 'grant' && x.item === rec.kind && x.source === '神諭祝福' && d < 2000 && d < best) { gi = i; best = d; }
    });
    if (gi >= 0) { if (keep > 0) log[gi].qty = keep; else log.splice(gi, 1); }
    this.save();
    return { taken: taken, used: total - taken, stars: rec.kind === 'luckyStar' };
  };
  Store.prototype.getBlessings = function (childId) {
    // 新的在前；同一時間時依發送順序（後送的在前）
    return this.data.adventure.blessings.filter(function (x) { return !childId || x.childId === childId; })
      .slice().reverse().sort(function (a, b) { return b.ts - a.ts; });
  };
  Store.prototype.getUnseenBlessings = function (childId) {
    return this.data.adventure.blessings.filter(function (x) { return x.childId === childId && !x.seen; });
  };
  Store.prototype.markBlessingsSeen = function (childId) {
    this.data.adventure.blessings.forEach(function (x) { if (x.childId === childId) x.seen = true; });
    this.save();
  };

  // ---------- 冒險寶物商店（生活點數） ----------
  /** 本週（週一開始）已在寶物商店買了幾件 */
  Store.prototype.getTreasureBoughtThisWeek = function (childId) {
    var ws = CGP.weekStartKey(this.now()), today = this.today();
    return this.data.records.filter(function (r) {
      return r.childId === childId && r.type === 'reward' && /^treasure:/.test(r.refId || '') && r.date >= ws && r.date <= today;
    }).length;
  };
  /** @returns {{ ok, reason }} 是否可以兌換（停用時附原因） */
  Store.prototype.canBuyTreasure = function (childId, itemId) {
    var item = TREASURES.find(function (x) { return x.id === itemId; });
    if (!item) return { ok: false, reason: '沒有這個寶物' };
    var lock = this.extraGameLock(childId, itemId);   // 2026-12-25 小遊戲還沒解鎖：先不賣
    if (lock) return { ok: false, locked: true, reason: lock + '才能買' };
    if (this.getTreasureBoughtThisWeek(childId) >= TREASURE_WEEKLY_LIMIT) return { ok: false, reason: '本週已兌換 ' + TREASURE_WEEKLY_LIMIT + ' 件' };
    if ((this.getPlayer(childId).bag[itemId] || 0) >= treasureHold(itemId)) return { ok: false, reason: '已持有 ' + treasureHold(itemId) + ' 件' };
    var lack = this.treasurePrice(itemId) - this.getTotal(childId);
    if (lack > 0) return { ok: false, reason: '還差 ' + lack + ' 點' };
    return { ok: true, reason: '' };
  };
  /** 用生活點數兌換寶物：記一筆兌換紀錄（扣點）＋背包 +1，同一次存檔完成 */
  Store.prototype.buyTreasure = function (childId, itemId) {
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    var item = TREASURES.find(function (x) { return x.id === itemId; });
    if (!item) throw new Error('沒有這個寶物');
    var chk = this.canBuyTreasure(childId, itemId);
    if (!chk.ok) throw new Error(chk.reason.indexOf('還差') === 0 ? '點數不足（' + chk.reason + '）' : chk.reason);
    this.getPlayer(childId).bag[itemId]++;
    return this._addRecord(childId, 'reward', 'treasure:' + itemId, '寶物：' + item.name, -this.treasurePrice(itemId)); // _addRecord 會一併存檔
  };

  // ---------- 移動與事件 ----------
  /** 從目前位置前進 steps 格（不超過終點），回傳經過的格子編號 */
  Store.prototype._advance = function (childId, steps, replay) {
    var p = this.getPlayer(childId);
    var end = this.getBoard(childId).tiles.length - 1;
    var path = [], gate = this.waterGate(childId);
    if (this.waterTaskHere(childId)) steps = 0;   // 2026-12-06 土島第 0 格是關卡：換島（或新的一輪）到起點時先停在起點，完成才能往前
    // 抵達目前開放區域的最後一格（第 30 格木門）即停止，多餘步數捨棄
    // 水島：走到還沒完成的必要關卡也停下，剩下的步數作廢（2026-11-16 家長決定）
    // 2026-12-15 逐格重玩（五島全通第 3 批）：replay＝走路移動（擲骰、道具），經過已完成、今天還沒問過的任務格就停下，剩下步數記在 p.replayHold
    // 2026-12-16 3c 土島第 0 格（前進基地）：停在起點、要出發時先問重玩（剩下步數＝全部）
    var r0 = replay && steps > 0 && p.pos === 0 ? this.replayAt(childId, 0) : null;
    if (r0) { p.replayHold = { group: r0.group, tile: 0, left: steps }; return path; }
    for (var i = 0; i < steps && p.pos < end && p.pos !== gate; i++) {
      p.pos++; path.push(p.pos);
      if (!replay) continue;
      p.tileId = this.getBoard(childId).tiles[p.pos].id;   // getPlayer 會用 tileId 對回格號，先同步
      var rg = this.replayAt(childId, p.pos);
      if (rg) { p.replayHold = { group: rg.group, tile: p.pos, left: steps - i - 1 }; break; }
    }
    p.tileId = this.getBoard(childId).tiles[p.pos].id;
    if (p.pos > p.maxReached) p.maxReached = p.pos;
    this._found = (this._found || 0) + this._collectAt(childId, path);   // 經過或停在神祕寶箱的格子就撿起來
    return path;
  };

  /** 停格事件；depth 防止機會卡連鎖無限前進 */
  Store.prototype._resolveTile = function (childId, depth) {
    var p = this.getPlayer(childId);
    var tile = this.getBoard(childId).tiles[p.pos];
    var rand = this.random;
    var ev = { tile: tile.n, type: tile.type, title: '', text: '', stars: 0, items: {}, extraPath: [], backPath: [] };
    var T = cardText(p.island);   // 卡片文字依所在島嶼換主題（效果相同）
    // 好運金牌（2026-11-24 家長改版）：下一次停在寶箱 → 升級成神祕寶箱（免鑰匙、直接打開）；停在機會格 → 效果發生 2 次
    var looted = tile.type === 'chest' && p.looted.indexOf(tile.id) >= 0;
    var medal = !!(p.medalArmed && ((tile.type === 'chest' && !looted) || tile.type === 'chance'));
    if (medal) { p.medalArmed = false; ev.medal = true; }
    if (looted) {
      ev.title = '🎁 寶箱'; ev.text = '這個寶箱已經被寶物磁鐵吸走了，裡面空空的。';
    } else if (tile.type === 'chest') {
      ev.title = (medal ? '🥇 好運金牌！' : '') + '🎁 寶箱！';
      var cr = medal ? this._rollMysteryChest(childId) : this._rollRegularChest(childId, '寶箱');
      if (medal) { cr.text = '寶箱升級成 🎁 神祕寶箱！' + cr.text; ev.mysteryUpgrade = true; this._logItem(childId, 'open', 'mysteryChest', 1, '好運金牌', cr.text); }
      ev.stars += cr.stars || 0;
      Object.keys(cr.items).forEach(function (k) { ev.items[k] = (ev.items[k] || 0) + cr.items[k]; });
      ev.text = cr.text;
    } else if (tile.type === 'chance') {
      ev.title = (medal ? '🥇 好運金牌！' : '') + '❓ 機會';
      var lines = [], cart = false;
      for (var k = 0; k < (medal ? 2 : 1); k++) {
        // 機會卡（全部正向）：0 礦車前進 2 格、1 發光礦石 +2 星、2 撿到 6 面骰、3 小寶箱 +1～3 星、4 撿到溜冰鞋
        var c = rint(rand, 0, 4);
        if (c === 0 && depth < 1) {
          lines.push(T.cart);
          ev.extraPath = ev.extraPath.concat(this._advance(childId, 2));
          cart = true;
          // 2026-12-03 家長：前進 2 格剛好落在危險格（火島第 57→59 格）會又被退 2 格，前後矛盾
          // 2026-12-04 家長：改成一句話「抓住無人機飛過危險區，額外前進 3 格」（不再寫 2＋1）
          var landT = this.getBoard(childId).tiles[p.pos];
          if (landT.type === 'hazard') {
            var over = this._advance(childId, 1);
            if (over.length) {
              ev.extraPath = ev.extraPath.concat(over); ev.flyOver = true;
              var zone = HAZARD_ZONE[landT.hazard] || '危險區';
              ev.cartLine = lines[lines.length - 1] = (T.cartOver || '{zone}就在前面！有人拉你一把，額外前進 {n} 格！').split('{zone}').join(zone).replace('{n}', ev.extraPath.length);   // 2026-12-07 一句可能有兩個 {zone}（土島駱駝商隊）
            }
          }
        } else if (c === 1 || (c === 0 && depth >= 1)) {
          ev.stars += 2; this._ledger(childId, 2, T.oreLedger); lines.push(T.ore);
        } else if (c === 2) {
          p.bag.d6++; ev.items.d6 = (ev.items.d6 || 0) + 1; lines.push(T.d6);
          this._logItem(childId, 'grant', 'd6', 1, '機會卡', '撿到 6 面骰');
        } else if (c === 3) {
          var sm = rint(rand, 1, 3);
          ev.stars += sm; this._ledger(childId, sm, '機會：小寶箱'); lines.push(T.chest + sm);
        } else {
          p.bag.skates++; ev.items.skates = (ev.items.skates || 0) + 1; lines.push(T.skates);
          this._logItem(childId, 'grant', 'skates', 1, '機會卡', '撿到溜冰鞋');
        }
      }
      ev.text = lines.join('\n');
      if (cart && ev.extraPath.length) {
        ev.cart = true;   // 介面：先問「上車！」再前進
        var next = this._resolveTile(childId, depth + 1);
        if (next.type !== 'normal' && next.type !== 'start') ev.then = next;
      }
    } else if (tile.type === 'hazard') {
      ev.hazard = tile.hazard || 'lava-stream';
      ev.title = { rockfall: '🪨 落石區！', 'steam-valve': '♨️ 蒸氣閥！', sandstorm: '🌪️ 沙塵暴！' }[ev.hazard] || '🌋 熔岩危險！';   // 2026-12-06 依危險種類
      var hz = HAZARD_TEXT[ev.hazard] || '前面有危險！';
      if (p.bag.shield > 0) {
        p.bag.shield--;
        ev.shielded = true;
        ev.text = hz + '\n🛡️ 防護罩擋住了！（用掉 1 個防護罩）';
        this._logItem(childId, 'use', 'shield', 1, '背包', ev.hazard === 'sandstorm' ? '擋住沙塵暴' : '擋住熔岩危險格');
      } else {
        for (var hb = 0; hb < HAZARD_BACK && p.pos > 0; hb++) { p.pos--; ev.backPath.push(p.pos); }
        p.tileId = this.getBoard(childId).tiles[p.pos].id;
        this._found = (this._found || 0) + this._collectAt(childId, ev.backPath);
        ev.text = hz + (ev.hazard === 'sandstorm' ? '\n被風吹回 ' + ev.backPath.length + ' 格，等風停了再前進。' : '\n先往後退 ' + ev.backPath.length + ' 格，等安全了再前進。');
      }
    } else if (tile.type === 'fate') {
      ev.title = '🔮 命運卡';
      var card = pickWeighted(rand, FATE_CARDS);
      ev.card = card.id;
      if (card.id === 'back' && p.bag.shield > 0) {
        // 防護罩自動抵擋後退
        p.bag.shield--;
        ev.shielded = true;
        ev.text = T.backShield;
        this._logItem(childId, 'use', 'shield', 1, '背包', '擋住命運卡後退');
      } else if (card.id === 'back') {
        var n = rint(rand, 1, 2);
        // 後退：不退到起點之前；落點不觸發事件
        for (var b = 0; b < n && p.pos > 0; b++) { p.pos--; ev.backPath.push(p.pos); }
        p.tileId = this.getBoard(childId).tiles[p.pos].id;
        this._found = (this._found || 0) + this._collectAt(childId, ev.backPath);
        ev.text = T.back.replace('{n}', ev.backPath.length);
      } else if (card.id === 'roadblock' && p.bag.shield > 0 && p.pos < this.getBoard(childId).tiles.length - 1 && p.pos !== this.waterGate(childId)) {
        // 防護罩推開路障：前進 1 格（落點不觸發事件，和往回退一樣）
        var rb = T.roadblocks[Math.floor(rand() * T.roadblocks.length)];
        p.bag.shield--;
        ev.shielded = true;
        p.pos++; p.tileId = this.getBoard(childId).tiles[p.pos].id;
        if (p.pos > p.maxReached) p.maxReached = p.pos;
        ev.extraPath.push(p.pos);
        this._found = (this._found || 0) + this._collectAt(childId, ev.extraPath);
        ev.text = '🛡️ 防護罩推開了路障，往前走 1 格！\n（路障：' + rb + '）';
        this._logItem(childId, 'use', 'shield', 1, '背包', '推開路障前進 1 格');
      } else if (card.id === 'roadblock') {
        ev.text = '路障：' + T.roadblocks[Math.floor(rand() * T.roadblocks.length)] + '（這次沒有影響，下次繼續前進）';
      } else {
        var sp = this.addSpecialTask(childId, card.id);
        ev.special = { id: sp.task.id, kind: card.id, name: sp.task.name, duplicate: sp.duplicate };
        ev.text = sp.duplicate
          ? '特殊任務「' + sp.task.name + '」還在進行中喔！先把它完成吧。'
          : '得到特殊任務：「' + sp.task.name + '」\n已加到任務頁，3 天內完成可得 +' + sp.task.points + ' 點！';
      }
    } else if (tile.type === 'minigame') {
      var island = this.getPlayer(childId).island, self = this;
      function pickGame() {   // 開新的一場時才決定玩哪一種（stars／leaf／fish／lava／tunnel）
        var g = minigameOf(island, self.random);
        if (g === 'stars' && island === 'gold') {   // 2026-12-19 家長：金島解鎖的小遊戲平分（抓住星星、礦車轉軌道、分類寶石）
          var gl = ['stars'].concat(self.goldGames(childId)), gf = typeof window !== 'undefined' && window.__cgpGoldGame;   // __cgpGoldGame：自動測試用
          g = gl.indexOf(gf) >= 0 ? gf : gl[Math.min(gl.length - 1, Math.floor(self.random() * gl.length))];
        }
        if (g === 'stars' && island === 'earth') {   // 2026-12-19 家長：土島完成飛行學院後拿掉抓住星星，只輪流已開放的（飛行學院；超市、餐廳之後加）
          var el = self.earthGames(childId), ef = typeof window !== 'undefined' && window.__cgpEarthGame;   // __cgpEarthGame：自動測試用
          if (el.length && ef !== 'stars') g = el.indexOf(ef) >= 0 ? ef : el[Math.min(el.length - 1, Math.floor(self.random() * el.length))];   // 自動測試可以固定 'stars'（其他流程不開 3D）
        }
        if (g === 'leaf' && island === 'wood') {   // 2026-12-19 家長：完成第 20 格後，木島小遊戲格落葉找松果、啄木鳥幫樹抓蟲平分
          var wl = ['leaf'].concat(self.woodGames(childId)), wf = typeof window !== 'undefined' && window.__cgpWoodGame;   // __cgpWoodGame：自動測試用
          g = wl.indexOf(wf) >= 0 ? wf : wl[Math.min(wl.length - 1, Math.floor(self.random() * wl.length))];
        }
        if (g === 'lava' && self.tunnelUnlocked(childId)) {   // 2026-12-03 家長：快車解鎖後，火島小遊戲格一半熔岩跳跳路、一半火山隧道快車
          var force = typeof window !== 'undefined' && window.__cgpFireGame;   // 自動測試用
          g = force || (self.random() < 0.5 ? 'tunnel' : 'lava');
        }
        return g;
      }
      var leaf = false, game = 'stars';
      ev.title = '🎮 小遊戲';
      var todays = this.getMinigamesToday(childId), lim = this.getLimits(childId).minigame;   // 2026-11-09：每日小遊戲次數依家長設定
      var mg = todays.filter(function (m) { return m.status === 'pending'; })[0] || (todays.length >= lim ? todays[0] || { status: 'done' } : null);
      if (!mg) {
        game = pickGame(); leaf = game === 'leaf';
        mg = { id: uid(), childId: childId, date: this.today(), tile: tile.n, status: 'pending', caught: 0, stars: 0, ts: this.now().getTime() };
        if (game !== 'stars') mg.game = game;
        this.data.adventure.minigames.push(mg);
        ev.minigame = { id: mg.id };
        ev.text = game === 'treehouse' ? '幫森林的朋友蓋樹屋！照角落的設計圖把木頭疊上平台，蓋得越像越好。' : game === 'chorus' ? '森林合唱團在排練！仔細聽大家唱歌的順序，再照順序點回去。' : game === 'woodpecker' ? '蟲在咬大樹！蟲探出頭的時候點牠，啄木鳥就會飛過去啄掉。' : game === 'market' ? '客人一位接一位來！照客人的單子，到貨架把東西拿進籃子。' : game === 'resto' ? '中午客人好多！看點餐卡，把蔬菜湯、湯匙、餐巾送到客人面前。' : game === 'flight' ? '開飛機穿過金環！選一般挑戰版或王者挑戰版，穿過越多金環星星越多。' : game === 'rail' ? '點轉轍器換方向，把每台礦車送到同顏色的車站！' : game === 'gem' ? '把輸送帶上的寶石分進對的礦車！' : game === 'tunnel' ? '開著火山隧道快車穿過火山！閃過障礙、收集星星，安全抵達村莊。' : game === 'lava' ? '看準落石的空隙，跳過熔岩跳跳路！' : game === 'fish' ? '按住拖曳泡泡網，放開就能撈魚！' + FISH_GAME.seconds + ' 秒、' + FISH_GAME.nets + ' 個網子。' : leaf ? '記住松果藏在哪幾堆落葉下，再把它們翻出來！共 3 回合。' : '點星星收集能量星星！第 1 顆在正中央，點到後開始 ' + MINIGAME_SECONDS + ' 秒計時。';
      } else if (mg.status === 'pending') {
        leaf = mg.game === 'leaf'; game = mg.game || 'stars';
        ev.minigame = { id: mg.id };
        ev.text = '今天的小遊戲還沒玩完，現在開始吧！';
      } else if (this._useBonus(childId, 'games')) {
        // 再來 3 次：額外的小遊戲（不轉神祕寶箱）
        game = pickGame(); leaf = game === 'leaf';
        mg = { id: uid(), childId: childId, date: this.today(), tile: tile.n, status: 'pending', bonus: true, caught: 0, stars: 0, ts: this.now().getTime() };
        if (game !== 'stars') mg.game = game;
        this.data.adventure.minigames.push(mg);
        ev.minigame = { id: mg.id, bonus: true };
        ev.text = '🎮 再來 3 次：額外的小遊戲！' + (game === 'fish' ? '按住拖曳泡泡網，放開就能撈魚。' : leaf ? '記住松果的位置再翻出來。' : '點星星收集能量星星。');
      } else {
        // 今天的小遊戲次數用完 → 這次機會轉成神祕寶箱（下次冒險時出現在前方還沒走到的格子；還沒撿走的最多 2 個）
        ev.minigameOverflow = true;
        if (this._addMapChest(childId, 'overflow')) {
          ev.overflowChest = true;
          ev.text = '今天的小遊戲已經玩完了（每天 ' + lim + ' 次）。\n這次的機會變成了一個 🎁 神祕寶箱，下次冒險時會藏在你前方還沒走到的地方！';
        } else ev.text = '今天的小遊戲已經玩完了（每天 ' + lim + ' 次），明天再來挑戰！\n（還有 2 個 🎁 神祕寶箱等你去撿，撿到後才會再變出新的）';
      }
      if (ev.minigame) ev.title = GOLD_GAMES[game] ? '🎮 小遊戲：' + GOLD_GAMES[game].name : EARTH_GAMES[game] ? '🎮 小遊戲：' + EARTH_GAMES[game].name : game === 'tunnel' ? '🎮 小遊戲：火山隧道快車' : game === 'lava' ? '🎮 小遊戲：熔岩跳跳路' : game === 'fish' ? '🎮 小遊戲：珊瑚灣撈魚趣' : leaf ? '🎮 小遊戲：落葉找松果' : '🎮 小遊戲：抓住星星';
    } else if (tile.type === 'boundary') {
      var ri = REGIONS.findIndex(function (r) { return r.id === tile.regionId; });
      var lastR = REGIONS[ri], nextR = REGIONS[ri + 1];
      ev.title = '🚪 抵達' + lastR.name + '的終點！';
      ev.text = '你走完金島第 1～' + lastR.to + ' 格了！' + (nextR ? '前方的「' + nextR.name + '」即將開放。' : '') + '\n下次出發會從起點開始新的一輪，寶箱也會重新放滿！';
    } else if (tile.type === 'end') {
      if (p.island === 'water' && !p.story.blanket) {   // 水島：第 100 格先幫萊莫找到寶貝，才算通關（finishWaterBoss）
        ev.waterBoss = true; ev.title = '🚪 萊莫的家'; ev.text = '門裡好像有人在翻箱倒櫃……「我的寶貝跑去哪裡了？」';
      } else if (p.island === 'fire' && !p.story.launch) {   // 2026-12-04 火島：第 100 格先安全發射火箭，才算通關（finishFireLaunch）
        ev.fireLaunch = true; ev.title = '🚀 火箭發射台'; ev.text = '火箭修好了，大家都在發射台前等你！';
      } else if (p.island === 'earth' && !p.story.opening) {   // 2026-12-15 土島：第 100 格演完正式開幕，才算通關（finishEarthOpening）
        ev.earthOpening = true; ev.title = '🍳 綠洲餐廳'; ev.text = '今天是綠洲餐廳正式開幕的日子！';
      } else this._clearIsland(childId, ev);
    }
    return ev;
  };

  /**
   * 島嶼通關：第一次＝神祕寶箱（免鑰匙；每座島 1 個，2026-12-09 家長：水島原本 3 個改成 1 個）（金島另得「金島通關」成就）；之後＝ +10 能量星星；
   * 下一次移動前往下一座已開放的島（沒有就從起點開始新的一輪）
   */
  Store.prototype._clearIsland = function (childId, ev) {
    var p = this.getPlayer(childId), bd = this.getBoard(childId), isGold = p.island === 'gold';
    var count = isGold ? ++p.goldClears : (p.islandClears[p.island] = (p.islandClears[p.island] || 0) + 1);
    var first = count === 1, nx = nextIsland(p.island), gift = 1;
    ev.title = '🏁 恭喜通關' + bd.name + '！';
    ev.clear = { count: count, first: first, island: p.island, name: bd.name, goal: bd.goalName || '', next: nx ? BOARDS[nx].name : '' };
    if (first) {
      p.bag.giftMysteryChest += gift; ev.items.giftMysteryChest = gift;
      this._logItem(childId, 'grant', 'giftMysteryChest', gift, bd.name + '通關', '第一次通關');
      ev.text = '你走完' + bd.name + ' ' + (bd.tiles.length - 1) + ' 格' + (bd.goalName ? '，抵達' + bd.goalName : '') + '了！\n通關獎勵：🎁 神祕寶箱 ×' + gift + '（不用鑰匙）' + (isGold ? '＋ 🏅 成就「金島通關」' : '');
    } else {
      ev.stars = GOLD_CLEAR_STARS; this._ledger(childId, GOLD_CLEAR_STARS, bd.name + '通關（第 ' + count + ' 次）');
      ev.text = '第 ' + count + ' 次通關' + bd.name + '！通關獎勵：⭐' + GOLD_CLEAR_STARS + ' 能量星星';
    }
    ev.text += nx ? '\n下次出發會前往「' + BOARDS[nx].name + '」！' : '\n下次出發會從起點開始新的一輪。';
    return ev;
  };

  // ---------- 結束今日冒險與今日小結 ----------
  /** 每天第一次移動前記下起點（今日小結用） */
  Store.prototype._markDayStart = function (childId) {
    var p = this.getPlayer(childId), today = this.today();
    if (!p.dayStart || p.dayStart.date !== today) p.dayStart = { date: today, pos: p.pos };
  };
  /** 今日小結：走了幾格、擲骰次數、能量星星、道具、小遊戲、特殊任務、神祕寶箱提示 */
  Store.prototype.getDaySummary = function (childId, date) {
    date = date || this.today();
    var adv = this.data.adventure, p = this.getPlayer(childId);
    var mine = function (x) { return x.childId === childId && x.date === date; };
    var settle = adv.settlements.filter(mine).reduce(function (s, x) { return s + x.stars; }, 0);
    var led = adv.ledger.filter(mine);
    var gained = led.filter(function (x) { return x.delta > 0; }).reduce(function (s, x) { return s + x.delta; }, 0);
    var spent = led.filter(function (x) { return x.delta < 0; }).reduce(function (s, x) { return s - x.delta; }, 0);
    function group(action) {
      var o = {};
      adv.itemLog.filter(function (x) { return mine(x) && x.action === action && x.item !== 'mapChest'; }).forEach(function (x) { o[x.item] = (o[x.item] || 0) + (x.qty || 1); });
      return o;
    }
    var games = adv.minigames.filter(function (m) { return mine(m) && m.status === 'done'; });
    var start = p.dayStart && p.dayStart.date === date ? p.dayStart.pos : p.pos;
    var waiting = adv.mapChests.filter(function (c) { return c.childId === childId; });
    return {
      date: date, startPos: start, endPos: p.pos, moved: p.pos - start,
      rolls: adv.rolls.filter(mine).length,
      stars: { settle: settle, gained: gained, spent: spent },
      itemsGained: group('grant'), itemsUsed: group('use'),
      minigames: games.map(function (m) { return { caught: m.caught, stars: m.stars }; }),
      specialTasks: this.data.specialTasks.filter(function (t) { return t.childId === childId && t.createdDate === date; }).map(function (t) { return t.name; }),
      chests: { onMap: waiting.filter(function (c) { return c.tileId; }).length, coming: waiting.filter(function (c) { return !c.tileId; }).length },
      ended: adv.dayEnds.some(mine)
    };
  };
  /**
   * 結束今日冒險：當天鎖住（不能再擲骰、玩小遊戲、用道具、星星商店購買）；
   * 沒用完的擲骰次數與「再來 3 次」作廢，背包道具保留。
   */
  Store.prototype.endAdventure = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成這一次擲骰再結束');
    var today = this.today();
    this.data.adventure.dayEnds.push({ id: uid(), childId: childId, date: today, ts: this.now().getTime() });
    this.data.adventure.bonusQuota.forEach(function (q) { if (q.childId === childId && q.date === today) { q.rolls = 0; q.games = 0; } });
    this.data.adventure.minigames.forEach(function (m) { if (m.childId === childId && m.date === today && m.status === 'pending') m.status = 'expired'; });
    this.save();
    return this.getDaySummary(childId);
  };

  /** 家長解除今天的結束（需家長密碼解鎖） */
  Store.prototype.reopenAdventure = function (childId) {
    this._requireParent();
    var today = this.today(), before = this.data.adventure.dayEnds.length;
    this.data.adventure.dayEnds = this.data.adventure.dayEnds.filter(function (x) { return !(x.childId === childId && x.date === today); });
    if (this.data.adventure.dayEnds.length === before) throw new Error('今天的冒險沒有結束');
    this.save();
  };

  // ---------- 成就 ----------
  var GOLD_CLEAR_STARS = 10;
  /** 連續出發冒險的最長天數 */
  function longestStreak(dates) {
    var ds = dates.slice().sort(), best = 0, run = 0, prev = null;
    ds.forEach(function (k) {
      var d = CGP.parseDateKey(k);
      if (prev && Math.round((d - prev) / 86400000) === 1) run++; else if (!prev || +d !== +prev) run = 1;
      prev = d; if (run > best) best = run;
    });
    return best;
  }
  /** 成就清單：cat＝adventure（冒險）／collect（收集）／life（生活）；check 回傳是否達成 */
  // 成就清單（2026-11-07 家長定稿：docs/art/achievement_badges.csv）；冒險＝綠框、收集＝紫框、生活＝金框
  var ACHIEVEMENTS = [
    { id: 'advStart', cat: 'adventure', icon: '🧭', name: '冒險開始', desc: '第一次進入今日冒險', check: function (s, c) {
      return s.data.adventure.settlements.some(function (x) { return x.childId === c; }) || !!((s.data.carry || {})[c] || {}).settled; } },   // 含封存結轉
    { id: 'goldClear1', cat: 'adventure', icon: '🏅', name: '金島通關', desc: '走完金島 100 格，抵達金冠城堡', check: function (s, c) { return s.getPlayer(c).goldClears >= 1; } },
    { id: 'reachR2', cat: 'adventure', icon: '💎', name: '抵達水晶礦谷', desc: '走到第 31 格以後', check: function (s, c) { return goldMax(s.getPlayer(c)) >= 31; } },
    { id: 'reachR3', cat: 'adventure', icon: '⚙️', name: '抵達齒輪工坊', desc: '走到第 56 格以後', check: function (s, c) { return goldMax(s.getPlayer(c)) >= 56; } },
    { id: 'goldHero', cat: 'adventure', icon: '🦸', name: '金島小英雄', desc: '完成金島的 4 個任務：撿回礦石、接通礦車軌道、陪小齒吃飯、點亮能源塔', check: function (s, c) {
      var p = s.getPlayer(c);   // 2026-11-19 家長：加上齒輪小屋（陪小齒吃飯）共 4 個；已經拿到的成就照樣保留
      return !!(p.story.ore && p.story.rail && p.story.meal && (p.story.tower || goldMax(p) >= 80)); } },   // 更新前就點亮能源塔的也算
    { id: 'reachR4', cat: 'adventure', icon: '👑', name: '抵達金冠城堡', desc: '走到第 81 格以後', check: function (s, c) { return goldMax(s.getPlayer(c)) >= 81; } },
    { id: 'woodClear1', cat: 'adventure', icon: '🌳', name: '木島通關', desc: '走完木島 100 格，滑進精靈巨樹的神祕樹洞', check: function (s, c) { return (s.getPlayer(c).islandClears.wood || 0) >= 1; } },   // 2026-11-12 新增
    { id: 'woodHero', cat: 'adventure', icon: '🧚', name: '木島小英雄', desc: '幫森林小精靈準備森林派對：撿回松果、採花摘莓果、做邀請卡、布置派對', check: function (s, c) {
      var p = s.getPlayer(c);
      return ['pinecone', 'flowers', 'invite', 'party'].every(function (k) { return !!p.story[k]; }); } },   // 2026-12-19 第 20 格啄木鳥不算進來（成就說明不變）
    { id: 'chest1', cat: 'collect', icon: '🧰', name: '第一個寶箱', desc: '開過第一個一般寶箱', check: function (s, c) { return s.getPlayer(c).stats.chests >= 1; } },
    { id: 'chests10', cat: 'collect', icon: '📦', name: '寶箱獵人', desc: '開過 10 個一般寶箱', check: function (s, c) { return s.getPlayer(c).stats.chests >= 10; } },
    { id: 'mystery1', cat: 'collect', icon: '🎁', name: '一個大秘寶', desc: '打開第一個神祕寶箱', check: function (s, c) { return s.getPlayer(c).stats.mystery >= 1; } },
    { id: 'catch5', cat: 'collect', icon: '⭐', name: '星星捕手', desc: '「抓住星星」單局抓到 5 顆以上', check: function (s, c) { return bestCatch(s, c) >= 5; } },
    { id: 'catch10', cat: 'collect', icon: '🌟', name: '星海傳說', desc: '「抓住星星」單局抓到 20 顆以上', check: function (s, c) { return bestCatch(s, c) >= 20; } },   // 2026-11-08 由 10 顆改為 20 顆（代號沿用 catch10，保留既有紀錄）
    // 2026-11-08 家長新增：落葉找松果（小遊戲與松果躲躲，第 8 格劇情不算），徽章用遊戲裡的松果圖、松鼠圖
    { id: 'pine10', cat: 'collect', icon: '🌰', name: '松果躲貓貓', desc: '「落葉找松果」單局找到 10 顆以上松果', check: function (s, c) { return bestLeaf(s, c, 'caught') >= 10; } },
    { id: 'squirrel5', cat: 'collect', icon: '🐿️', name: '怎麼都是松鼠', desc: '「落葉找松果」單局翻到 5 隻松鼠', check: function (s, c) { return bestLeaf(s, c, 'squirrels') >= 5; } }
  ].concat([1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000].map(function (n) {
    // 2026-11-24：門檻跟著家庭點數尺度（代號維持 earn1000 等，避免舊存檔對不上）；名稱與徽章數字由 earnLabel 換算
    return { id: 'earn' + n, earn: n, cat: 'life', icon: '🥇', name: '獲得 ' + n + ' 分', desc: '起始點數＋累計得分達到 ' + n, revocable: true, check: function (s, c) {
      var mine = (s.data.achievements[c] || {})['earn' + n];
      return (mine && mine.keep) || s.getEarned(c) >= s.scalePoints(n); } };
  })).concat([
    { id: 'special1', cat: 'life', icon: '🔮', name: '第一個特殊任務', desc: '完成 1 個特殊任務', revocable: true, check: function (s, c) { return specialDone(s, c) >= 1; } },
    { id: 'special5', cat: 'life', icon: '💠', name: '特殊任務達人', desc: '完成 5 個特殊任務', revocable: true, check: function (s, c) { return specialDone(s, c) >= 5; } },
    { id: 'streak7', cat: 'life', icon: '📅', name: '連續 7 天冒險', desc: '連續 7 天出發冒險', check: function (s, c) {
      return longestStreak(s.data.adventure.settlements.filter(function (x) { return x.childId === c; }).map(function (x) { return x.date; })) >= 7; } }
  ]);
  // 水島開放後才出現的成就（2026-11-17）
  if (waterOn) ACHIEVEMENTS.splice(ACHIEVEMENTS.findIndex(function (a) { return a.id === 'woodClear1'; }) + 1, 0,
  { id: 'waterClear1', cat: 'adventure', icon: '🌊', name: '水島通關', desc: '幫萊莫找回小被被，完成水島冒險', check: function (s, c) { return (s.getPlayer(c).islandClears.water || 0) >= 1; } },
  { id: 'waterHero', cat: 'adventure', icon: '🐳', name: '水島小英雄', desc: '完成水島的 6 個任務：拼藏寶圖、喝潛水藥水、餵小白鯨、通過鯊魚惡霸、幫燈籠魚找東西、找回萊莫的小被被', check: function (s, c) {   // 2026-11-19 家長
    var p = s.getPlayer(c);
    return storiesOf('water').every(function (k) { return !!p.story[k]; }); } });
  // 2026-11-19 家長：珊瑚灣撈魚趣兩個成就（單局撈到幾條；只算日常小遊戲，劇情撈魚不算）
  if (waterOn) ACHIEVEMENTS.splice(ACHIEVEMENTS.findIndex(function (a) { return a.id === 'squirrel5'; }) + 1, 0,
    { id: 'fish20', cat: 'collect', icon: '🐟', name: '晚上就吃魚', desc: '「珊瑚灣撈魚趣」單局撈到 20 條以上', check: function (s, c) { return bestFish(s, c) >= 20; } },
    { id: 'fish90', cat: 'collect', icon: '🐠', name: '都能開水族館了', desc: '「珊瑚灣撈魚趣」單局撈到 90 條以上', check: function (s, c) { return bestFish(s, c) >= 90; } });
  // 2026-11-24 家長：熔岩跳跳路三關各一個徽章（第一次正常過關；救援不算）。火島開放後才放進成就清單
  var LAVA_ACH = [
    { id: 'lavaEasy', cat: 'collect', icon: '🪨', name: '落石閃避高手', desc: '「熔岩跳跳路」第一次正常通過簡易版', check: function (s, c) { return !!(s.getPlayer(c).lavaBest || {}).easy; } },
    { id: 'lavaHard', cat: 'collect', icon: '🌋', name: '熔岩小勇士', desc: '「熔岩跳跳路」第一次正常通過困難版', check: function (s, c) { return !!(s.getPlayer(c).lavaBest || {}).hard; } },
    { id: 'lavaKing', cat: 'collect', icon: '👑', name: '熔岩王者', desc: '「熔岩跳跳路」第一次正常通過熔岩王者路', check: function (s, c) { return !!(s.getPlayer(c).lavaBest || {}).king; } }
  ];
  if (BOARDS.fire || flagRoot.__cgpFireOpen) ACHIEVEMENTS.push.apply(ACHIEVEMENTS, LAVA_ACH);
  // 2026-11-30 火島第 3 批：第 55 格向岩石巨怪道歉、取名「咚咚」（火島開放後才出現）
  // 2026-12-04 火島第 6 批：火島通關、火島小英雄、火箭搶修隊（放在金島／水島通關那一排之後）
  if (BOARDS.fire || flagRoot.__cgpFireOpen) ACHIEVEMENTS.splice(ACHIEVEMENTS.findIndex(function (a) { return a.id === (waterOn ? 'waterHero' : 'woodHero'); }) + 1, 0,
    { id: 'fireClear1', cat: 'adventure', icon: '🌋', name: '火島通關', desc: '走完火島 100 格，看到火箭升空', check: function (s, c) { return (s.getPlayer(c).islandClears.fire || 0) >= 1; } },
    { id: 'fireHero', cat: 'adventure', icon: '🔥', name: '火島小英雄', desc: '完成火島全部主線：奧提斯的門縫、受損的農田、石頭村莊、伊格尼和火箭三天、火箭搶修隊、安全發射', check: function (s, c) {
      var p = s.getPlayer(c);
      return storiesOf('fire').every(function (k) { return !!p.story[k]; }); } },
    { id: 'rocketCrew', cat: 'adventure', icon: '🛠️', name: '火箭搶修隊', desc: '第 90 格火箭搶修隊：每件事都一次就交給對的人', check: function (s, c) { return !!s.getPlayer(c).fire.crew; } });
  // 2026-12-07 土島第 1 批：飛行學員（拿到飛行學員證；看背包，重置任務也不會收回）
  // 2026-12-15 土島第 100 格：土島通關、土島小英雄（全部主線）、五島全通（已經拿到的成就保留）
  if (earthOn) ACHIEVEMENTS.push(
    { id: 'earthClear1', cat: 'adventure', icon: '⛰️', name: '土島通關', desc: '走完土島 100 格，綠洲餐廳正式開幕', check: function (s, c) { return (s.getPlayer(c).islandClears.earth || 0) >= 1; } },
    { id: 'earthHero', cat: 'adventure', icon: '🍳', name: '土島小英雄', desc: '完成飛行學院入門訓練、萊莫的超市、小莉的料理教室、餐廳開幕準備和試營運、四島之旅找開幕食材', check: function (s, c) {
      var p = s.getPlayer(c);
      return storiesOf('earth').every(function (k) { return !!p.story[k]; }); } },
    { id: 'fiveClear', cat: 'adventure', icon: '🏆', name: '五島全通', desc: '金島、木島、水島、火島、土島都通關', check: function (s, c) {
      var p = s.getPlayer(c), ic = p.islandClears || {};
      return p.goldClears > 0 && ['wood', 'water', 'fire', 'earth'].every(function (k) { return (ic[k] || 0) >= 1; }); } });
  // 2026-12-20 家長（docs/earth/EARTH_BADGES_ART_PROMPTS.md 第三節）：土島新成就 8 個。火星奇遇看 story.earthBase（第 0 格整段演完、遇到尼尼；舊存檔直接算），
  // 其他看 p.earthBest（舊紀錄不補算）；小遊戲的分類用 collect（紫框，和 fish20、lavaKing 一樣）
  function earthBest(k) { return function (s, c) { return !!s.getPlayer(c).earthBest[k]; }; }
  if (earthOn) ACHIEVEMENTS.push(
    { id: 'marsMeet', cat: 'adventure', icon: '👽', name: '火星奇遇', desc: '完成第 0 格火星前進基地，並遇到火星生物（尼尼）', check: function (s, c) { return !!s.getPlayer(c).story.earthBase; } },
    { id: 'flightFocus', cat: 'adventure', icon: '🎯', name: '專注飛行', desc: '飛行訓練最後一關（第 40 格綜合飛行）穿過所有金環、抵達終點，過程沒有阿翔幫忙', check: earthBest('flightFocus') },
    { id: 'flightEasy', cat: 'collect', icon: '✈️', name: '金環小飛手', desc: '「飛行學院」一般挑戰，3 個金環全過', check: earthBest('flightEasy') },
    { id: 'flightKing', cat: 'collect', icon: '🛩️', name: '王牌飛行員', desc: '「飛行學院」王者挑戰，3 個金環全過', check: earthBest('flightKing') },
    { id: 'marketEasy', cat: 'collect', icon: '🧺', name: '補貨小幫手', desc: '「萊莫的快手補貨」一般挑戰，3 關全過', check: earthBest('marketEasy') },
    { id: 'marketKing', cat: 'collect', icon: '⚡', name: '快手店長', desc: '「萊莫的快手補貨」王者挑戰，單局拿對 12 樣以上', check: earthBest('marketKing') },
    { id: 'restoEasy', cat: 'collect', icon: '🍽️', name: '午餐小幫手', desc: '「小莉的忙碌午餐」一般挑戰，3 關全過', check: earthBest('restoEasy') },
    { id: 'restoKing', cat: 'collect', icon: '👩‍🍳', name: '午餐救星', desc: '「小莉的忙碌午餐」王者挑戰，單局 12 份以上', check: earthBest('restoKing') });
  // 2026-12-24 家長（docs/earth/EARTH_NEW_BADGES_PLAN.md）：土島新玩法成就 8 個（尋寶書、小小職人、我的餐廳）。
  // 美食之旅、叫醒小齒、第一天上工、小老闆開張可以從舊存檔補算；客滿啦、米其林餐廳、生意興隆從現在開始記
  var NEW_EARTH_ACH = [
    { id: 'foodTrip', cat: 'adventure', icon: '📖', name: '美食之旅', desc: '開幕大餐尋寶書 4 頁（火、水、木、金）全部走完', check: function (s, c) {
      var p = s.getPlayer(c);
      return !!p.story.opening || !!p.allClear || BOOK.PAGES.every(function (P) { return !!p.story[P.story]; }); } },
    { id: 'wakeGear', cat: 'adventure', icon: '⏰', name: '叫醒小齒', desc: '尋寶書金島頁幫小齒起床、出門上學', check: function (s, c) {
      var p = s.getPlayer(c);
      return !!p.earth.wakeBest || !!p.story.trip4; } },   // 金島頁要先叫醒小齒才走得完
    { id: 'proFirst', cat: 'collect', icon: '🧑‍🍳', name: '第一天上工', desc: '第一次完成小小職人打工，拿到薪水', check: function (s, c) {
      return Object.keys(s.getPlayer(c).stats.jobKinds).length >= 1; } },
    { id: 'proAll', cat: 'collect', icon: '🎒', name: '全能小職人', desc: '做過 5 種不同的小小職人職業', check: function (s, c) {
      return Object.keys(s.getPlayer(c).stats.jobKinds).length >= 5; } },
    { id: 'restoOpen', cat: 'collect', icon: '🍽️', name: '小老闆開張', desc: '第一次完成「開餐廳日」營業', check: function (s, c) {
      var p = s.getPlayer(c);
      return !!p.bizLast || !!(p.biz && p.biz.done); } },
    { id: 'restoFull', cat: 'collect', icon: '🎉', name: '客滿啦！', desc: '同一天營業招待 5 位客人，每位都有出餐', check: function (s, c) {
      var b = s.getPlayer(c).biz;
      return !!(b && b.done && b.result && b.result.buyers >= 5); } },
    { id: 'michelin', cat: 'collect', icon: '⭐', name: '米其林餐廳', desc: '火燒石板烤肉、森林榛果蛋糕、深海章魚燒、黃金珍珠奶茶、土島田園蔬菜湯都賣出過（可以分好幾天）', check: function (s, c) {
      var sold = s.getPlayer(c).stats.restoSold;
      return BIZ.ORDER.every(function (d) { return !!sold[d]; }); } },
    { id: 'restoRich', cat: 'collect', icon: '💰', name: '生意興隆', desc: '餐廳營業累計賺 300 島嶼幣（收入扣掉水電瓦斯）', check: function (s, c) {
      return s.getPlayer(c).stats.restoProfit >= 300; } }
  ];
  if (earthOn) Array.prototype.push.apply(ACHIEVEMENTS, NEW_EARTH_ACH);
  if (earthOn) ACHIEVEMENTS.push({ id: 'flightCadet', cat: 'adventure', icon: '🪪', name: '飛行學員', desc: '在土島飛行學院完成三項入門訓練，拿到飛行學員證', check: function (s, c) { return (s.getPlayer(c).bag.flightPass || 0) > 0; } });
  if (BOARDS.fire || flagRoot.__cgpFireOpen) ACHIEVEMENTS.push({ id: 'dongdongFriend', cat: 'adventure', icon: '🪨', name: '咚咚的朋友', desc: '在火山峭壁向岩石巨怪道歉，幫牠取名「咚咚」', check: function (s, c) { return !!s.getPlayer(c).fire.friend; } });
  /** 「抓住星星」單局最多抓到幾顆 */
  /** 落葉找松果單局最佳成績：key＝caught（找到的松果）或 squirrels（翻到的松鼠）；含封存結轉 */
  function bestLeaf(s, c, key) {
    var carry = ((s.data.carry || {})[c] || {})[key === 'caught' ? 'bestLeaf' : 'bestSquirrel'] || 0;
    return s.data.adventure.minigames.reduce(function (m, g) { return g.childId === c && g.status === 'done' && g.game === 'leaf' && (g[key] || 0) > m ? g[key] : m; }, carry);
  }
  /** 撈魚單局最多撈到幾條（含封存結轉） */
  function bestFish(s, c) {
    return s.data.adventure.minigames.reduce(function (m, g) { return g.childId === c && g.status === 'done' && g.game === 'fish' && g.caught > m ? g.caught : m; }, ((s.data.carry || {})[c] || {}).bestFish || 0);
  }
  function bestCatch(s, c) {   // 只算「抓住星星」（2026-11-19 修正：撈魚不算）
    return s.data.adventure.minigames.reduce(function (m, g) { return g.childId === c && g.status === 'done' && (!g.game || g.game === 'stars') && g.caught > m ? g.caught : m; }, ((s.data.carry || {})[c] || {}).bestCatch || 0);   // 含封存結轉
  }
  /** 完成的特殊任務數 */
  function specialDone(s, c) {
    var carry = (s.data.carry || {})[c];
    return s.data.records.filter(function (r) { return r.childId === c && /^special:/.test(r.refId || ''); }).length + (carry ? carry.special : 0);   // 含封存結轉
  }
  /** 檢查並記錄新達成的成就（已達成的不會消失）@returns 這次新達成的成就 */
  /**
   * 收回條件已不成立的成就（只限 revocable：依生活紀錄計算的分數與特殊任務成就；冒險、收集類拿到就不會消失）
   * 撤銷、刪除、修改紀錄後呼叫 @returns 這次收回的成就
   */
  Store.prototype.revokeAchievements = function (childId) {
    var self = this, mine = this.data.achievements[childId];
    if (!mine || !this.getChild(childId)) return [];
    var lost = ACHIEVEMENTS.filter(function (a) { return a.revocable && mine[a.id] && !a.check(self, childId); });
    lost.forEach(function (a) { delete mine[a.id]; });
    if (lost.length) this.save();
    return lost.map(function (a) { return self._achView(a); });
  };
  /** 預覽：如果刪掉這筆紀錄（或改成 patch 的點數／孩子），會收回哪些成就（不改資料） */
  Store.prototype.achievementLossIfChanged = function (recordId, patch) {
    var rec = this.data.records.find(function (r) { return r.id === recordId; });
    if (!rec) return [];
    var self = this, mine = this.data.achievements[rec.childId] || {}, orig = this.data.records;
    this.data.records = orig.filter(function (r) { return r.id !== recordId; });
    if (patch) {
      var copy = Object.assign({}, rec);
      if (patch.childId != null) copy.childId = String(patch.childId);
      if (patch.points != null && patch.points !== '') copy.points = (rec.points < 0 ? -1 : 1) * Math.abs(Number(patch.points) || 0);
      this.data.records = this.data.records.concat([copy]);
    }
    try {
      return ACHIEVEMENTS.filter(function (a) { return a.revocable && mine[a.id] && !a.check(self, rec.childId); }).map(function (a) { return self._achView(a); });
    } finally { this.data.records = orig; }
  };
  Store.prototype.checkAchievements = function (childId) {
    if (!this.getChild(childId)) return [];
    this.revokeAchievements(childId);   // 先收回條件不成立的（例如家長在別處修改了紀錄）
    var self = this, mine = this.data.achievements[childId] || (this.data.achievements[childId] = {});
    var fresh = ACHIEVEMENTS.filter(function (a) { return !mine[a.id] && a.check(self, childId); });
    fresh.forEach(function (a) { mine[a.id] = { date: self.today(), ts: self.now().getTime() }; });
    if (fresh.length) this.save();
    return fresh.map(function (a) { return self._achView(a); });
  };
  /** 成就列表（含是否達成、達成日期） */
  /** 分數成就換算後的顯示（2026-11-24 家庭點數尺度）@returns {{ n, name, desc }} */
  Store.prototype.earnLabel = function (a) { var n = this.scalePoints(a.earn); return { n: n, name: '獲得 ' + n + ' 分', desc: '起始點數＋累計得分達到 ' + n }; };
  /**
   * 改了家庭點數尺度：當下已達成的分數成就一併標記、不跳劇場；已拿到的分數成就標記 keep，不因門檻變高而收回
   */
  /** 給畫面用的成就（分數成就換成依尺度換算後的名稱與數字） */
  Store.prototype._achView = function (a) {
    if (!a.earn) return a;
    var lb = this.earnLabel(a), o = {};
    Object.keys(a).forEach(function (k) { o[k] = a[k]; });
    o.name = lb.name; o.desc = lb.desc; o.earnN = lb.n;
    return o;
  };
  Store.prototype._onScaleChange = function () {
    var self = this;
    this.data.children.forEach(function (c) {
      var mine = self.data.achievements[c.id] || (self.data.achievements[c.id] = {});
      ACHIEVEMENTS.forEach(function (a) { if (a.earn && mine[a.id]) mine[a.id].keep = true; });
      ACHIEVEMENTS.forEach(function (a) { if (a.earn && !mine[a.id] && a.check(self, c.id)) mine[a.id] = { date: self.today(), ts: self.now().getTime(), keep: true }; });
    });
  };
  Store.prototype.getAchievements = function (childId) {
    var mine = this.data.achievements[childId] || {}, self = this;
    return ACHIEVEMENTS.map(function (a) { var lb = a.earn ? self.earnLabel(a) : null; return { id: a.id, earn: a.earn ? lb.n : undefined, cat: a.cat, icon: a.icon, name: lb ? lb.name : a.name, desc: lb ? lb.desc : a.desc, done: !!mine[a.id], date: mine[a.id] ? mine[a.id].date : '', ts: mine[a.id] ? mine[a.id].ts || 0 : 0 }; });
  };

  // ---------- 小遊戲「抓住星星」 ----------
  /** 今天的小遊戲紀錄（pending＝已停在小遊戲格但還沒玩完；done＝已領取） */
  Store.prototype.getMinigameToday = function (childId) {
    return this.getMinigamesToday(childId)[0] || null;
  };
  /** 今天停在小遊戲格的基本場次（不含再來 3 次、星星呼喚等額外場次；重置過的不算） */
  Store.prototype.getMinigamesToday = function (childId) {
    var today = this.today();
    return this.data.adventure.minigames.filter(function (m) { return m.childId === childId && m.date === today && !m.bonus && !m.limitReset; });
  };
  /**
   * 家長重置今天的次數上限（需家長密碼）：骰子 3 次、小遊戲 1 次、前進道具 5 次、傳送門 1 次、神奇骰子 1 顆、星星呼喚 1 個都重新計算。
   * 只影響今天；已用掉的道具不退回；舊紀錄保留（只是不再計入今天的上限）
   */
  Store.prototype.resetDailyLimits = function (childId) {
    if (this._requireParent) this._requireParent();
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    var today = this.today(), adv = this.data.adventure;
    function mine(x) { return x.childId === childId && x.date === today; }
    // 今天已計入上限的紀錄標記為「已重置」，之後計算次數時跳過（紀錄本身保留）
    adv.rolls.forEach(function (r) { if (mine(r)) r.limitReset = true; });
    adv.itemLog.forEach(function (x) { if (mine(x) && x.action === 'use') x.limitReset = true; });
    adv.minigames.forEach(function (m) { if (mine(m) && !m.bonus && m.status !== 'pending') m.limitReset = true; });
    adv.limitResets.push({ id: uid(), childId: childId, date: today, ts: this.now().getTime() });   // 重置紀錄
    this.save();
  };
  /** 今天還有沒玩完的小遊戲（重新整理後可繼續） */
  Store.prototype.getPendingMinigame = function (childId) {
    var today = this.today();
    return this.data.adventure.minigames.find(function (m) { return m.childId === childId && m.date === today && m.status === 'pending'; }) || null;
  };
  /**
   * 小遊戲結束：每抓 1 顆得 1 顆能量星星（最多 15 顆），只能領取一次；caught 記實際抓到數
   * @returns 更新後的紀錄 { caught, stars }
   */
  Store.prototype.finishMinigame = function (childId, caught, squirrels) {   // squirrels：落葉找松果這局翻到幾隻松鼠（成就「怎麼都是松鼠」）
    this._requirePlay(childId);
    var m = this.getPendingMinigame(childId);
    if (!m) throw new Error('今天沒有可以玩的小遊戲');
    var leaf = m.game === 'leaf', fish = m.game === 'fish';
    var got = Math.max(0, Math.floor(Number(caught) || 0));
    if (leaf) got = Math.min(LEAF_MAX_FOUND, got);
    if (fish) got = Math.min(FISH_GAME.maxCaught, got);
    var n = fish ? fishStars(got) : leaf ? leafStars(got) : minigameStars(got);
    m.status = 'done'; m.caught = got; m.stars = n; m.doneTs = this.now().getTime();
    if (leaf) m.squirrels = Math.max(0, Math.min(LEAF_GAME.decoys * LEAF_GAME.rounds.length, Math.floor(Number(squirrels) || 0)));
    if (n > 0) this._ledger(childId, n, fish ? '小遊戲：珊瑚灣撈魚趣' : leaf ? '小遊戲：落葉找松果' : '小遊戲：抓住星星');
    if (fish && got > 0) { var bf = this.getPlayer(childId).belugaFeed; bf.stock = Math.min(99, bf.stock + got); }   // 2026-12-02：撈到的魚存進魚桶，可以餵小白鯨
    this.save();
    return m;
  };

  // ---------- 火島《熔岩跳跳路》（2026-11-22 家長草稿；兩關合計一次小遊戲，整場結束才一次給星） ----------
  // 2026-11-24 家長：加第 3 關「熔岩王者路」，星星重分 8／12／15（上限不變）；救援保留前一關（簡易版救援 4）
  // 土島「飛行學院」小遊戲版（2026-12-05 草案；2026-12-19 接上土島小遊戲格，完成訓練三後開放）：依難度與穿過的金環數給星
  // 名稱比照火山隧道快車（2026-12-05 家長定）：王者挑戰版（大人難度）0／1／2／3 環 → 1／3／5／8 星＋空中神祕寶箱 1 個；
  // 一般挑戰版（小孩難度）→ 1／2／4／6 星＋空中一般寶箱 1 個（寶箱要飛過去碰到才拿得到）
  // 主線任務版是主線關卡（照劇情給星、不放寶箱），這裡當一般挑戰版算
  var FLIGHT_STARS = { king: [1, 3, 5, 8], challenge: [1, 2, 4, 6] };
  function flightStars(passed, mode) { var n = Math.max(0, Math.min(3, Math.floor(Number(passed) || 0))); return FLIGHT_STARS[mode === 'king' ? 'king' : 'challenge'][n]; }
  var LAVA_STARS = { easyRescue: 3, easyClear: 5, hardRescue: 5, hardClear: 7, kingRescue: 7, kingClear: 8 };   // 2026-11-25 家長：原 4／8／8／12／12／15
  var LAVA_STAGES = ['easy', 'hard', 'king'];
  /**
   * 一關結束先記下成績（不給星）：stage＝easy／hard，result＝clear（3 次內過關）或 rescue（洛洛救援）。
   * 中途關掉 App 回來時用（家長決定保留成績）；下一關要先正常過前一關。
   */
  Store.prototype.saveLavaStage = function (childId, stage, result) {
    this._requirePlay(childId);
    var m = this.getPendingMinigame(childId);
    if (!m || m.game !== 'lava') throw new Error('今天沒有可以玩的熔岩跳跳路');
    if (result !== 'clear' && result !== 'rescue') throw new Error('結果不正確');
    var k = LAVA_STAGES.indexOf(stage);
    if (k < 0 || k > 1) throw new Error('沒有這一關');
    var lv = m.lava || {};
    if (k === 1 && lv.easy !== 'clear') throw new Error('簡易版還沒過關');
    m.lava = k === 0 ? { easy: result } : { easy: 'clear', hard: result };
    this.save();
    return m;
  };
  /**
   * 火山隧道快車（2026-12-03 整合）：解鎖＝家長設定先解鎖，或第 80 格第 2 天主線搭過（p.tunnelUnlocked，第 5 批）。
   * 結算 res：{ mode: 'challenge'|'king', result: 'arrive'|'rescue', stars: 0～8, chest: 0|1 }；只結算一次。
   * 一般挑戰版：寶箱＝一般寶箱；王者挑戰版：神祕寶箱（免鑰匙）。救援抵達保底 ⭐1。
   */
  var TUNNEL_MAX_STARS = 8;
  Store.prototype.tunnelUnlocked = function (childId) {
    var p = this.getPlayer(childId);
    return !!((this.data.settings && this.data.settings.tunnelUnlock) || p.tunnelUnlocked);
  };
  Store.prototype.finishTunnel = function (childId, res) {
    this._requirePlay(childId);
    var m = this.getPendingMinigame(childId);
    if (!m || m.game !== 'tunnel') throw new Error('今天沒有可以玩的火山隧道快車');
    res = res || {};
    var mode = res.mode === 'king' ? 'king' : 'challenge', rescue = res.result === 'rescue';
    var n = Math.max(0, Math.min(TUNNEL_MAX_STARS, Math.floor(Number(res.stars) || 0)));
    if (rescue && n < 1) n = 1;
    var chest = res.chest ? 1 : 0, kind = mode === 'king' ? 'giftMysteryChest' : 'chest';
    var p = this.getPlayer(childId);
    m.status = 'done'; m.caught = n; m.stars = n; m.doneTs = this.now().getTime();
    m.tunnel = { mode: mode, result: rescue ? 'rescue' : 'arrive', chest: chest };
    this._ledger(childId, n, '小遊戲：火山隧道快車' + (mode === 'king' ? '（王者）' : ''));
    if (chest) { p.bag[kind]++; this._logItem(childId, 'grant', kind, 1, '火山隧道快車', mode === 'king' ? '王者挑戰版的神祕寶箱' : '一般挑戰版的一般寶箱'); }
    this.save();
    return { stars: n, chest: chest, chestKind: kind, mode: mode, result: m.tunnel.result };
  };
  /**
   * 金島小遊戲（2026-12-19 家長，比照火山隧道快車）：礦車轉軌道 rail（完成第 30 格解鎖）、分類寶石 gem（完成第 48 格解鎖）。
   * 一般挑戰版過 0／1／2／3 關 → ⭐1／2／4／6；王者挑戰版 → ⭐1／3／5／8；3 關全過才有寶箱（一般寶箱／神祕寶箱）。
   * 王者挑戰寶石碎光、中途結束：照已過關數給星（至少 ⭐1）。
   */
  var GOLD_GAME_STARS = { challenge: [1, 2, 4, 6], king: [1, 3, 5, 8] };
  var GOLD_GAMES = { rail: { name: '礦車轉軌道', story: 'rail' }, gem: { name: '分類寶石', story: 'gemsort' } };
  function goldGameStars(levels, mode) { var n = Math.max(0, Math.min(3, Math.floor(Number(levels) || 0))); return GOLD_GAME_STARS[mode === 'king' ? 'king' : 'challenge'][n]; }
  /** 這個孩子已經解鎖的金島新小遊戲（依序） */
  Store.prototype.goldGames = function (childId) {
    var p = this.getPlayer(childId);
    return Object.keys(GOLD_GAMES).filter(function (g) { return !!p.story[GOLD_GAMES[g].story]; });
  };
  /** 結算（只一次）：res＝{ mode: 'challenge'|'king', levels: 0～3 }；回傳 { stars, chest, chestKind, mode, levels, name } */
  Store.prototype.finishGoldGame = function (childId, game, res) {
    this._requirePlay(childId);
    var G = GOLD_GAMES[game], m = this.getPendingMinigame(childId);
    if (!G || !m || m.game !== game) throw new Error('今天沒有可以玩的' + (G ? G.name : '小遊戲'));
    res = res || {};
    var mode = res.mode === 'king' ? 'king' : 'challenge', levels = Math.max(0, Math.min(3, Math.floor(Number(res.levels) || 0)));
    var n = goldGameStars(levels, mode), chest = levels >= 3 ? 1 : 0, kind = mode === 'king' ? 'giftMysteryChest' : 'chest';
    var p = this.getPlayer(childId);
    m.status = 'done'; m.caught = n; m.stars = n; m.doneTs = this.now().getTime();
    m.gold = { mode: mode, levels: levels, chest: chest };
    this._ledger(childId, n, '小遊戲：' + G.name + (mode === 'king' ? '（王者）' : ''));
    if (chest) { p.bag[kind]++; this._logItem(childId, 'grant', kind, 1, G.name, mode === 'king' ? '王者挑戰版的神祕寶箱' : '一般挑戰版的一般寶箱'); }
    this.save();
    return { stars: n, chest: chest, chestKind: kind, mode: mode, levels: levels, name: G.name };
  };
  /**
   * 木島小遊戲（2026-12-19 家長，比照金島）：啄木鳥幫樹抓蟲 woodpecker（完成第 20 格解鎖）、森林合唱團 chorus（完成第 50 格解鎖），和落葉找松果平分。
   * 一般挑戰版 3 關（抓到幾隻就過關、不限時）過 0～3 關 → ⭐1／2／4／6，全過一般寶箱；
   * 王者挑戰版（king：[至少幾, 星星]；第一列以上＝神祕寶箱，暫定，等家長手機試玩再調）：
   *   啄木鳥限時 1 分鐘算抓幾隻：0～9 ⭐1、10～19 ⭐3、20～29 ⭐5、30 以上 ⭐8；
   *   合唱團一直加長、錯 3 次結束，算最長記到幾個音：0～3 ⭐1、4～5 ⭐3、6～7 ⭐5、8 以上 ⭐8；
   *   疊木頭蓋樹屋（完成第 59 格解鎖）照最難的設計圖蓋 2 分鐘，時間到（或按蓋好了）和設計圖的相似度（%）：0～49 ⭐1、50～74 ⭐3、75～89 ⭐5、90 以上 ⭐8
   */
  var WOOD_GAMES = {
    woodpecker: { name: '啄木鳥幫樹抓蟲', story: 'woodpecker', king: [[30, 8], [20, 5], [10, 3], [0, 1]] },
    chorus: { name: '森林合唱團', story: 'chorus', king: [[8, 8], [6, 5], [4, 3], [0, 1]] },
    treehouse: { name: '疊木頭蓋樹屋', story: 'treehouse', king: [[90, 8], [75, 5], [50, 3], [0, 1]],   // 王者：2 分鐘照設計圖蓋，相似度（%）
      tiers: [[80, 3], [60, 2], [0, 1]] }   // 2026-12-20 家長：一般挑戰 3 關各 3 分鐘，每關照相似度給星（60% 以下 ⭐1、60～79% ⭐2、80% 以上 ⭐3），不再有 70% 過關門檻
  };
  var WOOD_KING = WOOD_GAMES.woodpecker.king;
  function woodKingStars(got, game) { var g = Math.max(0, Math.floor(Number(got) || 0)), K = (WOOD_GAMES[game] || WOOD_GAMES.woodpecker).king; return K.filter(function (r) { return g >= r[0]; })[0][1]; }
  Store.prototype.woodGames = function (childId) {
    var p = this.getPlayer(childId);
    return Object.keys(WOOD_GAMES).filter(function (g) { return !!p.story[WOOD_GAMES[g].story]; });
  };
  /** 結算（只一次）：res＝{ mode: 'challenge'|'king', levels: 0～3（一般）, got: 王者成績（啄木鳥抓到幾隻、合唱團最長幾個音） }；回傳 { stars, chest, chestKind, mode, levels, got, name } */
  /** 疊木頭蓋樹屋一般挑戰：一關的相似度（%）→ 星星 */
  function treehouseTier(n) { n = Math.max(0, Math.min(100, Math.floor(Number(n) || 0))); return WOOD_GAMES.treehouse.tiers.filter(function (r) { return n >= r[0]; })[0][1]; }
  /** 三關相似度 → 星星合計（最多 ⭐9） */
  function treehouseStars(scores) { return (Array.isArray(scores) ? scores.slice(0, 3) : []).reduce(function (a, n) { return a + treehouseTier(n); }, 0); }
  Store.prototype.finishWoodGame = function (childId, game, res) {
    this._requirePlay(childId);
    var G = WOOD_GAMES[game], m = this.getPendingMinigame(childId);
    if (!G || !m || m.game !== game) throw new Error('今天沒有可以玩的' + (G ? G.name : '小遊戲'));
    res = res || {};
    var king = res.mode === 'king', levels = Math.max(0, Math.min(3, Math.floor(Number(res.levels) || 0))), got = Math.max(0, Math.min(999, Math.floor(Number(res.got) || 0)));
    var n = king ? woodKingStars(got, game) : goldGameStars(levels, 'challenge'), chest = (king ? got >= G.king[0][0] : levels >= 3) ? 1 : 0, kind = king ? 'giftMysteryChest' : 'chest';
    if (game === 'treehouse' && !king) {   // 2026-12-20 樹屋一般挑戰：照每關相似度給星；3 關都 80% 以上才有一般寶箱
      var sc = (Array.isArray(res.scores) ? res.scores : []).slice(0, 3).map(function (x) { return Math.max(0, Math.min(100, Math.floor(Number(x) || 0))); });
      levels = sc.length; n = treehouseStars(sc); chest = sc.length >= 3 && sc.every(function (x) { return x >= G.tiers[0][0]; }) ? 1 : 0;
    }
    var p = this.getPlayer(childId);
    m.status = 'done'; m.caught = n; m.stars = n; m.doneTs = this.now().getTime();
    this._ledger(childId, n, '小遊戲：' + G.name + (king ? '（王者）' : ''));
    if (chest) { p.bag[kind]++; this._logItem(childId, 'grant', kind, 1, G.name, king ? '王者挑戰版的神祕寶箱' : '一般挑戰版的一般寶箱'); }
    this.save();
    return { stars: n, chest: chest, chestKind: kind, mode: king ? 'king' : 'challenge', levels: levels, got: got, name: G.name };
  };
  /** 2026-12-20 土島成就用的紀錄（p.earthBest 的鍵）：專注飛行＋三種小遊戲的一般／王者 */
  var EARTH_BEST = ['flightFocus', 'flightEasy', 'flightKing', 'marketEasy', 'marketKing', 'restoEasy', 'restoKing'];
  Store.prototype._earthBest = function (childId, key) {
    var p = this.getPlayer(childId);
    if (EARTH_BEST.indexOf(key) < 0 || p.earthBest[key]) return false;
    p.earthBest[key] = this.today(); return true;
  };
  /**
   * 專注飛行（第 40 格訓練三）：r＝飛行結果 { won, rescued, assists, passed, gates }；阿翔沒幫忙、金環全過、自己抵達才算。
   * 第一次完成和逐格重玩（預覽模式不寫存檔，這裡另外記）都會呼叫。@returns {boolean} 這次第一次達成
   */
  Store.prototype.recordFlightFocus = function (childId, r) {
    if (!this.getChild(childId) || !r || !r.won || r.rescued || (r.assists || 0) !== 0 || !(r.gates > 0) || (r.passed || 0) < r.gates) return false;   // 試玩的假孩子不記
    var first = this._earthBest(childId, 'flightFocus');
    if (first) this.save();
    return first;
  };
  /** 2026-12-19 家長：土島小遊戲格（完成飛行學院後只輪流已開放的；還沒完成前是抓住星星） */
  var EARTH_GAMES = { flight: { name: '飛行學院', story: 'flight3' }, market: { name: '萊莫的快手補貨', story: 'list65' }, resto: { name: '小莉的忙碌午餐', story: 'resto3' } };
  /** 王者挑戰（限時 2 分鐘，家長 12-19）：拿對 0～3 樣 ⭐1、4～7 ⭐3、8～11 ⭐5、12 以上 ⭐8＋神祕寶箱 */
  var QUICK_KING = [[12, 8], [8, 5], [4, 3], [0, 1]];
  function quickKingStars(got) { var g = Math.max(0, Math.floor(Number(got) || 0)); return QUICK_KING.filter(function (r) { return g >= r[0]; })[0][1]; }
  /**
   * 超市、餐廳小遊戲結算（只一次）：res＝{ mode: 'challenge'|'king', levels: 0～3（一般）, got: 拿對幾樣（王者） }
   * 一般 ⭐1／2／4／6、3 關全過一般寶箱；王者照拿對幾樣、12 樣以上神祕寶箱。回傳 { stars, chest, chestKind, mode, levels, got, name }
   */
  Store.prototype.finishEarthGame = function (childId, game, res) {
    this._requirePlay(childId);
    var G = EARTH_GAMES[game], m = this.getPendingMinigame(childId);
    if (!G || game === 'flight' || !m || m.game !== game) throw new Error('今天沒有可以玩的' + (G ? G.name : '小遊戲'));
    res = res || {};
    var king = res.mode === 'king', levels = Math.max(0, Math.min(3, Math.floor(Number(res.levels) || 0))), got = Math.max(0, Math.min(99, Math.floor(Number(res.got) || 0)));
    var n = king ? quickKingStars(got) : goldGameStars(levels, 'challenge'), chest = (king ? got >= 12 : levels >= 3) ? 1 : 0, kind = king ? 'giftMysteryChest' : 'chest';
    var p = this.getPlayer(childId);
    m.status = 'done'; m.caught = n; m.stars = n; m.doneTs = this.now().getTime();
    this._ledger(childId, n, '小遊戲：' + G.name + (king ? '（王者）' : ''));
    if (chest) { p.bag[kind]++; this._logItem(childId, 'grant', kind, 1, G.name, king ? '王者挑戰版的神祕寶箱' : '一般挑戰版的一般寶箱'); }
    if (king ? got >= 12 : levels >= 3) this._earthBest(childId, game + (king ? 'King' : 'Easy'));   // 2026-12-20 成就：一般 3 關全過、王者單局 12 以上
    this.save();
    return { stars: n, chest: chest, chestKind: kind, mode: king ? 'king' : 'challenge', levels: levels, got: got, name: G.name };
  };
  Store.prototype.earthGames = function (childId) {
    var p = this.getPlayer(childId);
    return Object.keys(EARTH_GAMES).filter(function (g) { return !!p.story[EARTH_GAMES[g].story]; });
  };
  /** 飛行學院小遊戲結算（只一次）：res＝{ mode: 'challenge'|'king', passed: 0～3 金環, chest: 1＝飛過去碰到寶箱 }；回傳 { stars, chest, chestKind, mode, passed, name } */
  Store.prototype.finishFlightGame = function (childId, res) {
    this._requirePlay(childId);
    var m = this.getPendingMinigame(childId);
    if (!m || m.game !== 'flight') throw new Error('今天沒有可以玩的飛行學院');
    res = res || {};
    var mode = res.mode === 'king' ? 'king' : 'challenge', passed = Math.max(0, Math.min(3, Math.floor(Number(res.passed) || 0)));
    var n = flightStars(passed, mode), chest = res.chest ? 1 : 0, kind = mode === 'king' ? 'giftMysteryChest' : 'chest';
    var p = this.getPlayer(childId);
    m.status = 'done'; m.caught = n; m.stars = n; m.doneTs = this.now().getTime();
    m.flight = { mode: mode, passed: passed, chest: chest };
    this._ledger(childId, n, '小遊戲：飛行學院' + (mode === 'king' ? '（王者）' : ''));
    if (chest) { p.bag[kind]++; this._logItem(childId, 'grant', kind, 1, '飛行學院', mode === 'king' ? '王者挑戰版的空中神祕寶箱' : '一般挑戰版的空中一般寶箱'); }
    if (passed >= 3) this._earthBest(childId, mode === 'king' ? 'flightKing' : 'flightEasy');   // 2026-12-20 成就：3 個金環全過
    this.save();
    return { stars: n, chest: chest, chestKind: kind, mode: mode, passed: passed, name: '飛行學院' };
  };
  /** 飛行學院打不開（手機不支援 3D）：今天的小遊戲改成抓住星星 */
  Store.prototype.flightGameFallback = function (childId) {
    var m = this.getPendingMinigame(childId);
    if (!m || m.game !== 'flight') return false;
    delete m.game; this.save(); return true;
  };
  Store.prototype.saveLavaEasy = function (childId, result) { return this.saveLavaStage(childId, 'easy', result); };   // 相容舊呼叫
  /** 洛洛示範看過了沒（2026-11-23：每個孩子第一次自動播放） */
  Store.prototype.lavaDemoSeen = function (childId) { return !!this.getPlayer(childId).lavaDemo; };
  /** 2026-12-22 AI 短影片看過了（播完或略過都算；docs/VIDEO_PLAN.md 2-6、2-7） */
  Store.prototype.videoSeen = function (childId, id) { var v = this.getPlayer(childId).videosSeen; return !!(v && v[id]); };
  Store.prototype.markVideoSeen = function (childId, id) { var p = this.getPlayer(childId); if (!p.videosSeen) p.videosSeen = {}; if (!p.videosSeen[id]) { p.videosSeen[id] = true; this.save(); } };
  /** 2026-12-23 點點：骰子和前進道具都用完的晚安提醒，每天只自動跳一次 */
  Store.prototype.ddNightSeen = function (childId) { return this.getPlayer(childId).ddNight === this.today(); };
  Store.prototype.markDdNight = function (childId) { var p = this.getPlayer(childId); if (p.ddNight !== this.today()) { p.ddNight = this.today(); this.save(); } };

  // ---------- 2026-12-23 聖誕節特別活動（docs/XMAS_EVENT_PLAN.md）：聖誕老公公從看得到的最後一格往回走，碰到送神秘禮物盒 ----------
  /** 活動期間 12-24～1-1（明年改日期只改這裡）；date＝'YYYY-MM-DD' */
  function xmasActive(date) { var md = String(date || '').slice(5); return /^\d\d-\d\d$/.test(md) && (md >= '12-24' || md <= '01-01'); }
  /** 12-25～12-30 送神祕寶箱（大禮日） */
  function xmasBigDay(date) { var md = String(date || '').slice(5); return md >= '12-25' && md <= '12-30'; }
  /** 神秘禮物盒的 7 種（平均抽 1） */
  var XMAS_GIFTS = [{ kind: 'stars', qty: 10 }, { kind: 'd6', qty: 1 }, { kind: 'd12', qty: 1 }, { kind: 'skates', qty: 1 }, { kind: 'magnet', qty: 1 }, { kind: 'luckyMedal', qty: 1 }, { kind: 'shield', qty: 1 }];
  /**
   * 碰到判定（純函式，方便測試）：s＝聖誕老公公所在格；from／to＝孩子移動前後；far＝這次往前走到最遠的格子；forward＝這次是不是往前走
   * 停在同格、經過（from < s ≤ far）都算；後退不算。
   */
  function xmasHit(s, from, far, forward) { return !!forward && s != null && from < s && far >= s; }
  var XMAS_RULES = {};
  /** 今天算哪一天：測試開關 __cgpXmasDate（#xmas-test）優先，否則手機日期 */
  Store.prototype.xmasDate = function () {
    var g = typeof globalThis !== 'undefined' ? globalThis : {};
    return typeof g.__cgpXmasDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.__cgpXmasDate) ? g.__cgpXmasDate : this.today();
  };
  Store.prototype.xmasOn = function () {
    var g = typeof globalThis !== 'undefined' ? globalThis : {};
    return !g.__cgpNoXmas && xmasActive(this.xmasDate());
  };
  function xmasYesterday(d) { var t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() - 1); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  /** 今天已經碰到、收過禮物：今天不再出現；隔天照常出現（2026-12-27 家長：取消休息日，每天最多 1 次） */
  function xmasResting(st, d) { return !!st && !st.gift && !!st.metDate && st.metDate === d; }
  XMAS_RULES.yesterday = xmasYesterday; XMAS_RULES.resting = xmasResting;
  /**
   * 2026-12-23 家長改版：今天的聖誕老公公（活動期間外、今天已經收過禮物回傳 null）。
   * 存檔 player.xmas = { pos, island, metDate, count, gift }（gift＝碰到了、禮物盒還沒打開）。
   * 還沒放、換島、換區域（場景）、跑到孩子後面 → 重新放在孩子前方 10～14 格（不超過孩子目前區域的最後一格）；
   * 孩子已經在區域最後一格 → 站在孩子旁邊（beside: 'end'）。位置跨天保留。
   * o.hold：孩子正在移動、還沒判斷碰到 → 先不重新放（不然走過他的那一步會被當成「跑到他後面」）。
   * 回傳 { pos, island, metDate, count, gift, beside }
   */
  Store.prototype.xmasState = function (childId, o) {
    if (!this.xmasOn()) return null;
    var p = this.getPlayer(childId), d = this.xmasDate(), st = p.xmas, board = this.getBoard(childId);
    if (xmasResting(st, d)) return null;
    if (!st) st = p.xmas = { pos: null, island: p.island, metDate: '', count: 0, gift: false };
    var end = board.tiles.length - 1, me = Math.min(p.pos, end), reg = board.tiles[me].regionId;
    var regEnd = (board.regions.filter(function (r) { return r.id === reg; })[0] || { to: end }).to;
    var beside = '';
    if (st.gift) beside = 'met';
    else if (o && o.hold && st.pos != null) { /* 孩子正在移動（還沒判斷碰到）：先不重新放 */ }
    else {
      var stale = st.pos == null || st.island !== p.island || !board.tiles[st.pos] || board.tiles[st.pos].regionId !== reg || st.pos <= me;
      if (stale) {
        st.island = p.island;
        st.pos = me >= regEnd ? null : Math.min(regEnd, me + 10 + Math.min(4, Math.floor(this.random() * 5)));
        this.save();
      }
      if (st.pos == null) beside = 'end';
    }
    return { pos: st.pos, island: st.island, metDate: st.metDate, count: st.count, gift: st.gift, beside: beside };
  };
  /**
   * 孩子移動完：先看有沒有碰到，沒碰到聖誕老公公往回走 1～3 格（走到孩子那格或走過頭＝擦身而過，也算碰到；後退的那一次只走到孩子前一格）。
   * 碰到 → metDate＝今天、gift＝true（等格子事件跑完再跳禮物盒）。m＝{ from, to, far, forward }；回傳 { hit, from, pos, steps }
   */
  Store.prototype.xmasAfterMove = function (childId, m) {
    if (!this.xmasOn()) return null;
    var p = this.getPlayer(childId), st = p.xmas, d = this.xmasDate();
    if (!st || st.gift || st.pos == null || st.island !== p.island || xmasResting(st, d)) return null;
    var was = st.pos, res = { hit: false, from: was, pos: was, steps: 0 };
    if (xmasHit(was, m.from, m.far != null ? m.far : m.to, m.forward)) { res.hit = true; res.pos = m.to; }
    else if (was > m.to) {
      var k = 1 + Math.min(2, Math.floor(this.random() * 3)), np = was - k;
      if (np <= m.to) { if (m.forward) { res.hit = true; np = m.to; } else np = Math.min(was, m.to + 1); }
      res.pos = np; res.steps = was - np;
    }
    st.pos = res.pos;
    if (res.hit) { st.gift = true; st.metDate = d; }
    this.save();
    return res;
  };
  /** 12-25 聖誕節保證：當天骰子和前進道具都用完還沒碰到 → 聖誕老公公走到孩子身邊送禮（回傳 { from, pos }，不是 12-25 回傳 null） */
  Store.prototype.xmasWalkToKid = function (childId) {
    var d = this.xmasDate();
    if (!this.xmasOn() || d.slice(5) !== '12-25') return null;
    var p = this.getPlayer(childId), st = p.xmas;
    if (!st || st.gift || xmasResting(st, d)) return null;
    var from = st.pos;
    st.pos = p.pos; st.island = p.island; st.gift = true; st.metDate = d;
    this.save();
    return { from: from, pos: p.pos };
  };
  /**
   * 收下神秘禮物盒：12-25～12-30 神祕寶箱，其他天 7 種平均抽 1。碰到了（gift）或孩子沒辦法走、站在旁邊時才能收。
   * 收完 count＋1、位置清掉（隔天重新放）。不算寶物商店件數、不受同款持有上限。回傳 { kind, qty, big }
   */
  Store.prototype.xmasGive = function (childId) {
    if (!this.xmasOn()) throw new Error('聖誕活動還沒開始');
    var p = this.getPlayer(childId), d = this.xmasDate();
    if (!p.xmas) this.xmasState(childId);
    if (!p.xmas || xmasResting(p.xmas, d)) throw new Error('今天已經收過聖誕老公公的禮物了');
    var g = xmasBigDay(d) ? { kind: 'giftMysteryChest', qty: 1 } : XMAS_GIFTS[Math.min(XMAS_GIFTS.length - 1, Math.floor(this.random() * XMAS_GIFTS.length))];
    if (g.kind === 'stars') this._ledger(childId, g.qty, '聖誕老公公的禮物');
    else { p.bag[g.kind] = (p.bag[g.kind] || 0) + g.qty; this._logItem(childId, 'grant', g.kind, g.qty, '聖誕老公公的禮物', '神秘禮物盒'); }
    var st = p.xmas;
    // 站在旁邊直接點他拿：今天也算碰到；之前碰到、隔了幾天才打開禮物盒：改算今天碰到，不然今天會再出現、一天拿到兩次（2026-12-24 修正）
    if (!st.gift || !xmasResting({ metDate: st.metDate }, d)) st.metDate = d;
    st.gift = false; st.count = (st.count || 0) + 1; st.pos = null;
    this._xmasMakeCard(childId, g.kind);   // 今年第一次碰到：賀卡一起放進存檔（看過才算 seen）
    this.save();
    return { kind: g.kind, qty: g.qty, big: g.kind === 'giftMysteryChest' };
  };

  // ---------- 2026-12-24 聖誕賀卡（docs/XMAS_EVENT_PLAN.md 第 7 節） ----------
  var XMAS_CARD = {
    msg: '呵呵呵！聖誕快樂！我在北極一直看著你喔。這一年你好努力，有好多很棒的事，我都知道：',
    end: '明年也要繼續加油，我會再來看你的！', max: 150,
    fill: ['你已經開始收集好習慣了，聖誕老公公好期待你明年的表現！', '你每天都在長大、學會新的事情，聖誕老公公都看在眼裡！', '你是獨一無二的你，聖誕老公公好喜歡你！']
  };
  /** 賀卡算哪一年：1-1 收到算前一年 */
  function xmasYear(d) { var y = Number(String(d).slice(0, 4)); return String(d).slice(5) <= '01-01' ? y - 1 : y; }
  /**
   * 今年最棒的 3 件事（7-3）：只看生活紀錄，照優先順序有達成才寫，湊不滿用鼓勵的話補。
   * 挑戰獎勵另外算一項，不算「連續做到」「最常做的好事」「好事總數」。
   */
  Store.prototype.xmasBestLines = function (childId, year) {
    var self = this, from = year + '-01-01', to = year + '-12-31', out = [];
    var good = [], claims = 0, net = {}, by = {};
    this.data.records.forEach(function (r) {
      if (r.childId !== childId || r.date < from || r.date > to || ['bonus', 'penalty', 'task'].indexOf(r.type) < 0) return;
      net[r.date] = (net[r.date] || 0) + r.points;
      if (r.type === 'penalty') return;
      if (self.getChallenge(r.refId) || (!self.getItem(r.refId) && /^🏆 /.test(r.name))) { claims++; return; }   // 挑戰刪掉了也認得出來
      good.push(r);
      if (/^special:/.test(r.refId || '')) return;   // 特殊任務每次都不同，不算「同一個項目」
      var it = by[r.refId] || (by[r.refId] = { name: '', count: 0, days: {} });
      it.count++; it.days[r.date] = true; it.name = (self.getItem(r.refId) || r).name;
    });
    var badges = this.getHabitBadges ? this.getHabitBadges(childId).filter(function (b) { return b.date >= from && b.date <= to; }) : [];
    if (badges.length === 1) out.push('你把「' + badges[0].itemName + '」練成高手，好習慣畢業了！');
    else if (badges.length) out.push('你有 ' + badges.length + ' 個好習慣畢業了：' + badges.slice(0, 3).map(function (b) { return b.itemName; }).join('、') + (badges.length > 3 ? '……' : '') + '！');
    var best = Object.keys(net).sort().reduce(function (m, d) { return !m || net[d] >= net[m] ? d : m; }, '');   // 同分取比較近的那天
    if (best && net[best] >= this.scalePoints(100)) out.push(Number(best.slice(5, 7)) + ' 月 ' + Number(best.slice(8)) + ' 日那天，你一天就得了 ' + net[best] + ' 分！');
    var streak = { n: 0, name: '' }, most = { n: 0, name: '' };
    Object.keys(by).forEach(function (k) {
      var it = by[k], run = 0, prev = '';
      Object.keys(it.days).sort().forEach(function (d) {
        run = prev && xmasYesterday(d) === prev ? run + 1 : 1; prev = d;
        if (run > streak.n) streak = { n: run, name: it.name };
      });
      if (it.count > most.n) most = { n: it.count, name: it.name };
    });
    if (streak.n >= 5) out.push('你連續 ' + streak.n + ' 天都做到「' + streak.name + '」！');
    if (claims) out.push('你完成了 ' + claims + ' 次每週挑戰！');
    if (most.n) out.push('你最常做的好事是「' + most.name + '」，一共 ' + most.n + ' 次！');
    if (good.length) out.push('你今年一共做了 ' + good.length + ' 件好事！');
    return out.concat(XMAS_CARD.fill).slice(0, 3);
  };
  Store.prototype.getXmasCards = function (childId) { return (this.getPlayer(childId).xmasCards || []).slice().sort(function (a, b) { return a.year - b.year; }); };
  Store.prototype.xmasCard = function (childId, year) { return this.getXmasCards(childId).filter(function (c) { return c.year === year; })[0] || null; };
  /** 今年還沒有就做一張（3 件事這一刻存下來，之後不變）；呼叫的人負責 save */
  Store.prototype._xmasMakeCard = function (childId, gift) {
    var p = this.getPlayer(childId), d = this.xmasDate(), y = xmasYear(d), c = this.xmasCard(childId, y);
    if (c) return c;
    c = { year: y, date: d, lines: this.xmasBestLines(childId, y), gift: gift || '', seen: false };
    (p.xmasCards || (p.xmasCards = [])).push(c);
    return c;
  };
  /**
   * 進地圖要不要跳「聖誕老公公寄來一張賀卡」：今年已經碰過、還沒有賀卡（賀卡上線前就碰過），或有賀卡但還沒打開看就關掉 App。
   * 禮物盒還沒打開的不算（打開禮物盒時一起給）。
   */
  Store.prototype.xmasCardDue = function (childId) {
    if (!this.xmasOn()) return false;
    var st = this.getPlayer(childId).xmas, y = xmasYear(this.xmasDate()), c = this.xmasCard(childId, y);
    if (st && st.gift) return false;
    return c ? !c.seen : !!(st && st.count > 0 && st.metDate && xmasYear(st.metDate) === y);
  };
  /** 打開今年的賀卡（還沒有就現在做），回傳賀卡；還沒碰過聖誕老公公回傳 null */
  Store.prototype.xmasOpenCard = function (childId) {
    var c = this.xmasOn() ? this.xmasCard(childId, xmasYear(this.xmasDate())) : null;
    if (!c && this.xmasCardDue(childId)) { c = this._xmasMakeCard(childId, ''); this.save(); }
    return c;
  };
  Store.prototype.markXmasCardSeen = function (childId, year) { var c = this.xmasCard(childId, year); if (c && !c.seen) { c.seen = true; this.save(); } };
  /** 家長的話（空白＝聖誕老公公的預設話）；改了之後已經收到的賀卡也跟著改 */
  Store.prototype.getXmasCardMsg = function (childId) { return ((this.data.settings || {}).xmasCardMsg || {})[childId] || ''; };
  Store.prototype.setXmasCardMsg = function (childId, text) {
    if (this._requireParent) this._requireParent();
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    if (!this.data.settings) this.data.settings = { limits: {} };
    var m = this.data.settings.xmasCardMsg || (this.data.settings.xmasCardMsg = {}), t = String(text || '').trim().slice(0, XMAS_CARD.max);
    if (t) m[childId] = t; else delete m[childId];
    this.save();
  };
  /** 設定頁預覽：今年已經收到就看那張，活動期間以外看最近一張，都沒有就用目前會挑到的 3 件事 */
  Store.prototype.xmasCardPreview = function (childId) {
    var d = this.xmasDate(), y = xmasYear(d), cards = this.getXmasCards(childId);
    return this.xmasCard(childId, y) || (!this.xmasOn() && cards[cards.length - 1]) || { year: y, date: d, lines: this.xmasBestLines(childId, y), gift: '', seen: false };
  };
  Store.prototype.markLavaDemo = function (childId) { var p = this.getPlayer(childId); if (!p.lavaDemo) { p.lavaDemo = this.today(); this.save(); } };
  /**
   * 熔岩跳跳路結算（只結算一次）：outcome＝easyRescue／easyClear（過關後選擇結束）／hardRescue／hardClear（過關後選擇結束）／kingRescue／kingClear。
   * 困難版要先正常過簡易版、王者路要先正常過困難版；前一關是救援的，一律算成前一關救援。
   * 正常過關的關卡記進 p.lavaBest（成就用，不會被每日紀錄封存影響）。
   */
  Store.prototype.finishLava = function (childId, outcome) {
    this._requirePlay(childId);
    var m = this.getPendingMinigame(childId);
    if (!m || m.game !== 'lava') throw new Error('今天沒有可以玩的熔岩跳跳路');
    if (!LAVA_STARS[outcome]) throw new Error('沒有這種結果');
    var lv = m.lava || {};
    if (/^hard/.test(outcome) && lv.easy !== 'clear') throw new Error('簡易版還沒過關');
    if (/^king/.test(outcome) && lv.hard !== 'clear') throw new Error('困難版還沒過關');
    if (lv.easy === 'rescue') outcome = 'easyRescue';
    else if (lv.hard === 'rescue' && !/^easy/.test(outcome)) outcome = 'hardRescue';
    var n = LAVA_STARS[outcome], stage = outcome.replace(/(Rescue|Clear)$/, ''), res = /Clear$/.test(outcome) ? 'clear' : 'rescue';
    var out = { outcome: outcome };
    LAVA_STAGES.forEach(function (st, i) { var si = LAVA_STAGES.indexOf(stage); if (i < si) out[st] = 'clear'; else if (i === si) out[st] = res; });
    m.status = 'done'; m.caught = 0; m.stars = n; m.doneTs = this.now().getTime(); m.lava = out;
    var p = this.getPlayer(childId), today = this.today();
    if (!p.lavaBest || typeof p.lavaBest !== 'object') p.lavaBest = {};
    LAVA_STAGES.forEach(function (st) { if (out[st] === 'clear' && !p.lavaBest[st]) p.lavaBest[st] = today; });
    this._ledger(childId, n, '小遊戲：熔岩跳跳路');
    this.save();
    return m;
  };

  // ---------- 擲骰（分兩步：擲出點數 → 前進；中間可用命運重骰券） ----------
  /** 今天已用的「基本」擲骰次數（神奇骰子、再來 3 次的額外次數不算） */
  Store.prototype.getRollsToday = function (childId) {
    var today = this.today();
    return this.data.adventure.rolls.filter(function (r) { return r.childId === childId && r.date === today && (!r.kind || r.kind === 'base') && !r.limitReset; }).length;
  };
  /** 再來 3 次：今天剩下的額外擲骰／小遊戲次數 */
  Store.prototype.getBonusQuota = function (childId) {
    var today = this.today();
    return this.data.adventure.bonusQuota.reduce(function (o, q) {
      if (q.childId === childId && q.date === today) { o.rolls += q.rolls; o.games += q.games; }
      return o;
    }, { rolls: 0, games: 0 });
  };
  Store.prototype._useBonus = function (childId, field) {
    var today = this.today();
    var q = this.data.adventure.bonusQuota.find(function (x) { return x.childId === childId && x.date === today && x[field] > 0; });
    if (!q) return false;
    q[field]--;
    return true;
  };
  /** 今天還能擲幾次（基本 3 次剩餘＋額外次數；不含神奇骰子） */
  Store.prototype.getRollsLeft = function (childId) {
    return Math.max(0, this.getLimits(childId).dice - this.getRollsToday(childId)) + this.getBonusQuota(childId).rolls;
  };
  /** 今天的神奇骰子是否已經用到上限（預設每天 1 顆，家長可調） */
  Store.prototype.magicUsedToday = function (childId) {
    var today = this.today();
    return this.data.adventure.rolls.filter(function (r) { return r.childId === childId && r.date === today && r.kind === 'magic' && !r.limitReset; }).length >= this.getLimits(childId).magic;
  };
  /**
   * 第一步：擲出點數（計入次數、消耗骰子），還沒前進。
   * die：'d6'、'd12'、'magic'（神奇骰子：12 面、不占每日 3 次、每天最多 1 顆）
   */
  Store.prototype.prepareRoll = function (childId, die) {
    this._requirePlay(childId);
    if (die !== 'd6' && die !== 'd12' && die !== 'magic') throw new Error('沒有這種骰子');
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    this._requireNoWaterTask(childId);
    this._requireNotPilotOnly(childId);
    var end = this.getBoard(childId).tiles.length - 1;
    var needLap = p.pos >= end;   // 第二區開放前：在木門時這次從起點開始下一輪（檢查都通過才執行）
    var kind = 'base';
    if (die === 'magic') {
      if (!(p.bag.magicDice > 0)) throw new Error('背包裡沒有神奇骰子');
      if (this.magicUsedToday(childId)) throw new Error('神奇骰子每天最多用 ' + this.getLimits(childId).magic + ' 顆，明天再來！');
      kind = 'magic';
    } else {
      var diceLim = this.getLimits(childId).dice;
      if (this.getRollsToday(childId) >= diceLim) {
        if (this.getBonusQuota(childId).rolls > 0) kind = 'bonus';
        else throw new Error(diceLim ? '今天已經擲了 ' + diceLim + ' 次骰子，明天再來！' : '家長設定今天不能擲骰子');
      }
      if (p.bag[die] <= 0) throw new Error('背包裡沒有' + (die === 'd6' ? ' 6 面骰' : ' 12 面骰'));
    }
    this._markDayStart(childId);
    var travel = needLap ? this._startNext(childId) : null;
    var sides = die === 'd6' ? 6 : 12;
    var value = rint(this.random, 1, sides);
    if (kind === 'bonus') this._useBonus(childId, 'rolls');
    if (die === 'magic') { p.bag.magicDice--; this._logItem(childId, 'use', 'magicDice', 1, '背包', '擲出 ' + value); } else p.bag[die]--;
    var roll = { id: uid(), childId: childId, date: this.today(), die: die === 'magic' ? 'd12' : die, kind: kind, value: value, from: p.pos, to: p.pos, ts: this.now().getTime() };
    this.data.adventure.rolls.push(roll);
    p.pendingRoll = { rollId: roll.id, die: die, kind: kind, sides: sides, value: value, from: p.pos, rerolled: false, lap: needLap, travel: travel };
    this.save();
    return Object.assign({}, p.pendingRoll);
  };
  /** 命運重骰券：對剛擲出、還沒前進的結果重擲一次（用原本的骰子），新結果取代舊結果；同一次只能用 1 張 */
  Store.prototype.rerollPending = function (childId) {
    var p = this.getPlayer(childId), pr = p.pendingRoll;
    if (!pr) throw new Error('沒有可以重擲的結果');
    if (pr.rerolled) throw new Error('同一次擲骰只能用 1 張命運重骰券');
    if (!(p.bag.rerollTicket > 0)) throw new Error('背包裡沒有命運重骰券');
    var old = pr.value;
    pr.value = rint(this.random, 1, pr.sides);
    pr.rerolled = true;
    p.bag.rerollTicket--;
    var roll = this.data.adventure.rolls.find(function (r) { return r.id === pr.rollId; });
    if (roll) roll.value = pr.value;
    this._logItem(childId, 'use', 'rerollTicket', 1, '背包', old + ' → ' + pr.value);
    this.save();
    return Object.assign({ old: old }, pr);
  };
  /** 第二步：依點數前進並觸發停格事件 */
  Store.prototype.commitRoll = function (childId) {
    var p = this.getPlayer(childId), pr = p.pendingRoll;
    if (!pr) throw new Error('沒有待前進的擲骰');
    this._found = 0;
    var path = this._advance(childId, pr.value, true);
    var event = this._afterMove(childId);
    var roll = this.data.adventure.rolls.find(function (r) { return r.id === pr.rollId; });
    if (roll) roll.to = p.pos;
    p.pendingRoll = null;
    this.save();
    return { die: pr.die === 'magic' ? 'magic' : pr.die, kind: pr.kind, value: pr.value, from: pr.from, path: path, event: event, rollsLeft: this.getRollsLeft(childId), found: this._found, lap: !!pr.lap, travel: pr.travel || null };
  };
  /**
   * 擲骰並直接前進（沒有重骰券時使用）：每天基本 3 次，用完後可用「再來 3 次」的額外次數
   * @returns {{ die, value, from, path, event, rollsLeft }}
   */
  Store.prototype.rollDice = function (childId, die) {
    this.prepareRoll(childId, die);
    return this.commitRoll(childId);
  };

  /**
   * 暫時規則（第二區開放前）：在第 30 格木門時，下一次移動從起點開始新的一輪。
   * 一般寶箱格重新放滿（磁鐵吸過的也恢復），神祕寶箱與背包不變。
   */
  Store.prototype._newLap = function (childId) {
    var p = this.getPlayer(childId), tiles = this.getBoard(childId).tiles;
    p.pos = 0; p.tileId = tiles[0].id; p.looted = [];
    p.laps = (p.laps || 0) + 1;
  };
  /**
   * 在最後一格時的下一次移動：停在全島終點且有下一座已開放的島 → 前往該島起點；否則從起點開始新的一輪。
   * @returns {{ island: string, name: string }|null} 換島時回傳目的地
   */
  Store.prototype._startNext = function (childId) {
    var p = this.getPlayer(childId), board = this.getBoard(childId);
    var to = board.tiles[p.pos].type === 'end' ? nextIsland(p.island) : null;
    if (!to) { this._newLap(childId); return null; }
    return this._goIsland(childId, to, 'next');
  };
  /**
   * 2026-12-15 換島共用（五島全通規格 3-1）：保存原島進度 → 換到 to 第 0 格 → 記錄 travel。
   * 不再詢問整座島重置（第 1 批拿掉）。how：next（往下一島）、flight（金島專機）、pilot（土島阿翔）、airplane（呼叫專機）
   * @returns {{ island, name }}
   */
  Store.prototype._goIsland = function (childId, to, how) {
    var p = this.getPlayer(childId), board = this.getBoard(childId), nb = BOARDS[to];
    if (!nb || to === p.island) throw new Error('不能去這座島');
    p.islands[p.island] = { laps: p.laps || 0, maxReached: p.maxReached || 0 };   // 保存原島進度（回來時從起點出發）
    var keep = p.islands[to] || {};
    p.island = to; p.pos = 0; p.tileId = nb.tiles[0].id; p.looted = [];
    p.laps = keep.laps || 0; p.maxReached = keep.maxReached || 0;
    var via = { pilot: '（阿翔的專機）', airplane: '（呼叫專機）', flight: '（專機）', sub: '（潛水艇）', climb: '（爬樹洞）', canopy: '（樹冠寶箱）' }[how] || '';
    this._logItem(childId, 'travel', to, 1, board.name, '前往' + nb.name + via);
    return { island: to, name: nb.name };
  };
  /** 2026-12-15 阿翔第 100 格免費專機可以去的島（全通後；土島以外的四島） */
  var PILOT_ISLANDS = ['gold', 'wood', 'water', 'fire'];
  /** 2026-12-20 專機加班（docs/earth/COIN_ECONOMY_PLAN.md 十三，家長 12-16）：同一天第 2 次起，每次付這麼多島嶼幣（加班不改 flyDay、不限次數） */
  var PILOT_OVERTIME = 300;
  /**
   * 2026-12-20 家長（docs/earth/EARTH_BADGES_ART_PROMPTS.md 第二節）：全通後站在土島第 100 格只能搭阿翔的專機
   * （不能擲骰、不能用前進道具；拿掉擲骰從土島自動換回金島）。回土島第 0 格隨時免費。
   */
  Store.prototype.pilotOnly = function (childId) {
    var p = this.getPlayer(childId);
    return p.island === 'earth' && !!p.allClear && !p.pendingRoll && p.pos >= this.getBoard(childId).tiles.length - 1;
  };
  Store.prototype._requireNotPilotOnly = function (childId) {
    if (this.pilotOnly(childId)) throw new Error('在第 100 格要搭阿翔的專機喔！點阿翔選要去哪裡');
  };
  /**
   * 目前這格能走的跨島路線（五島全通規格 3-1）。有待前進的擲骰時沒有。
   * @returns {Array<{ to, name, way, free }>} way：flight（金島專機）、pilot（土島阿翔每日專機）、sub（火島潛水艇）、climb（水島爬樹洞）、canopy（木島樹冠寶箱）
   */
  Store.prototype.crossRoutes = function (childId) {
    var p = this.getPlayer(childId), board = this.getBoard(childId);
    if (p.pendingRoll || p.replayHold) return [];
    var atEnd = board.tiles[p.pos].type === 'end', out = [], today = this.today();
    function add(to, way, free) { if (BOARDS[to] && to !== p.island) out.push({ to: to, name: BOARDS[to].name, way: way, free: free }); }
    if (p.island === 'gold' && atEnd) {
      var nx = nextIsland('gold');
      if (nx) add(nx, 'flight', true);
      if (p.allClear && nx !== 'earth') add('earth', 'flight', true);   // 全通後金島專機多「回土島」
    }
    // 2026-12-20 全通後土島第 100 格：四島（每天第 1 次免費，之後加班 300 島嶼幣）＋回土島第 0 格（隨時免費、不算次數）
    if (p.island === 'earth' && atEnd && p.allClear) {
      if (!this.fireRestToday(childId)) PILOT_ISLANDS.forEach(function (to) { add(to, 'pilot', p.flyDay !== today); if (out.length && out[out.length - 1].to === to) out[out.length - 1].cost = p.flyDay !== today ? 0 : PILOT_OVERTIME; });
      out.push({ to: 'earth', name: '土島第 0 格', way: 'home', free: true, cost: 0 });
    }
    if (!p.allClear || this.fireRestToday(childId)) return out;
    // 第 2 批（規格 3-1、4-3）：火島第 0 格潛水艇 → 水島、水島第 0 格爬樹洞 → 木島、木島第 100 格樹冠寶箱 → 金島
    if (p.island === 'fire' && p.pos === 0) add('water', 'sub', true);
    if (p.island === 'water' && p.pos === 0) add('wood', 'climb', true);
    if (p.island === 'wood' && atEnd) add('gold', 'canopy', true);
    return out;
  };
  /** 爬樹洞每天第一次完成給的星星（家長 12-15 第 3 點） */
  var CLIMB_STARS = 3;
  /**
   * 水島第 0 格爬樹洞到木島：爬完才換島（中途離開還在水島第 0 格），今天第一次爬完給 ⭐3，第 2 次起只當交通。
   * @returns {{ from, island, name, way, stars }}
   */
  Store.prototype.finishClimb = function (childId) {
    var r = this.takeRoute(childId, 'wood', 'climb'), p = this.getPlayer(childId), today = this.today();
    r.stars = 0;
    if (p.climbStarDay !== today) { p.climbStarDay = today; r.stars = CLIMB_STARS; this._ledger(childId, CLIMB_STARS, '爬樹洞去木島'); this.save(); }
    return r;
  };
  /**
   * 走一條跨島路線：阿翔專機每天免費 1 次（記 flyDay）；opt.pay＝免費用完時付 PILOT_OVERTIME 島嶼幣加班（不夠就不扣、丟錯）。
   * way＝'home'：土島第 100 格回第 0 格（隨時免費、不改 flyDay）。@returns {{ from, island, name, way, paid }}
   */
  Store.prototype.takeRoute = function (childId, to, way, opt) {
    this._requirePlay(childId);
    var r = this.crossRoutes(childId).filter(function (x) { return x.to === to && x.way === way; })[0];
    if (!r) throw new Error('現在不能從這裡去那座島');
    var p = this.getPlayer(childId), from = this.getBoard(childId).name, paid = 0;
    if (way === 'home') {
      this._newLap(childId);
      this._logItem(childId, 'travel', 'earth', 1, from, '回到土島第 0 格（阿翔的專機）');
      this.save();
      return { from: from, island: 'earth', name: '土島第 0 格', way: way };
    }
    if (way === 'pilot' && !r.free) {
      if (!(opt && opt.pay)) throw new Error('今天的專機飛過囉，明天再來載你！');
      if (p.coins < PILOT_OVERTIME) throw new Error('島嶼幣不夠，還差 ' + (PILOT_OVERTIME - p.coins) + ' 元');
      if (!this.addCoins(childId, -PILOT_OVERTIME)) throw new Error('島嶼幣不夠');
      paid = PILOT_OVERTIME;
      this._logItem(childId, 'use', 'coins', PILOT_OVERTIME, '島嶼幣', '專機加班：飛去' + r.name);
    } else if (way === 'pilot') p.flyDay = this.today();
    var dest = this._goIsland(childId, to, way);
    this.save();
    var out = { from: from, island: dest.island, name: dest.name, way: way };
    if (paid) out.paid = paid;
    return out;
  };
  /**
   * 金島 → 木島的專機（2026-11-14 家長設計）：通關金島、停在第 100 格時，地圖出現「搭專機前往木島」按鈕。
   * 不算擲骰或道具次數、不用任何道具。其他島之間的移動維持原本做法（下一次移動時出發）。
   * @returns {{ island, name }|null} 現在可以搭專機時回傳目的地
   */
  Store.prototype.flightReady = function (childId) {
    var r = this.crossRoutes(childId).filter(function (x) { return x.way === 'flight'; })[0];   // 第一筆＝下一座島（木島）
    return r ? { island: r.to, name: r.name } : null;
  };
  /**
   * 木島 → 水島（2026-11-28 家長回報修正）：木島結局溜滑梯演完就直接到水島第 0 格，
   * 不再先回到木島第 100 格、等下一次擲骰才出發（原本會看到兩次溜滑梯）。
   * @returns {{ island, name }|null}
   */
  Store.prototype.slideToWater = function (childId) {
    var p = this.getPlayer(childId), board = this.getBoard(childId);
    if (p.island !== 'wood' || p.pendingRoll || board.tiles[p.pos].type !== 'end' || nextIsland('wood') !== 'water') return null;
    var dest = this._startNext(childId);
    this.save();
    return dest;
  };
  /**
   * 水島 → 下一座島（2026-12-02 家長回報修正）：水島結局（漁夫答應划船／小白鯨送回岸）演完就直接出發，
   * 不再先回到水島第 100 格（海底）、等下一次擲骰才出發。
   * @returns {{ island, name }|null}
   */
  Store.prototype.leaveWater = function (childId) {
    var p = this.getPlayer(childId), board = this.getBoard(childId);
    if (p.island !== 'water' || p.pendingRoll || board.tiles[p.pos].type !== 'end' || !nextIsland('water')) return null;
    var dest = this._startNext(childId);
    this.save();
    return dest;
  };
  /** 小白鯨不能載出水島：停在第 100 格、而且有下一座島時（要用骰子出發，由漁夫划船／小白鯨送回岸的演出處理） */
  Store.prototype.belugaAtExit = function (childId) {
    var p = this.getPlayer(childId), board = this.getBoard(childId);
    return p.island === 'water' && p.pos >= board.tiles.length - 1 && !!nextIsland('water');
  };
  /** 搭專機：直接到下一座島的起點（第 0 格），原島進度照舊保存 */
  Store.prototype.takeFlight = function (childId, to) {
    this._requirePlay(childId);
    var ready = this.flightReady(childId);
    if (!ready) throw new Error('現在沒有專機可以搭');
    return this.takeRoute(childId, to || ready.island, 'flight');
  };
  /**
   * 呼叫專機（五島全通規格 3-3，家長 12-15）：飛行學院訓練三完成後才能用；只能飛去過的島、抵達第 0 格、每天最多 1 個。
   * @returns {string[]} 現在可以飛去的島
   */
  Store.prototype.airplaneTargets = function (childId) {
    var p = this.getPlayer(childId);
    return ISLAND_ORDER.filter(function (k) {
      return k !== p.island && !!BOARDS[k] && (k === 'gold' || !!p.islands[k] || !!(p.islandClears || {})[k]);
    });
  };
  Store.prototype.airplaneReady = function (childId) { return !!this.getPlayer(childId).story.flight3; };
  Store.prototype.useAirplane = function (childId, to) {
    this._requirePlay(childId);
    this._requireNoStoryRest(childId);
    var p = this.getPlayer(childId);
    if (!this.airplaneReady(childId)) throw new Error('要先完成飛行學院的三項訓練，才會開專機喔！');
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    if (this.bookPage(childId) >= 0) throw new Error('尋寶書上不能呼叫專機喔！');
    if (!(p.bag.airplane > 0)) throw new Error('背包裡沒有呼叫專機');
    if (this._usesToday(childId, ['airplane']) >= 1) throw new Error('呼叫專機每天只能用 1 個，明天再用！');
    if (this.airplaneTargets(childId).indexOf(to) < 0) throw new Error('只能飛去去過的島喔！');
    var from = this.getBoard(childId).name;
    this._markDayStart(childId);
    p.bag.airplane--;
    this._logItem(childId, 'use', 'airplane', 1, '背包', from + ' → ' + BOARDS[to].name);
    var dest = this._goIsland(childId, to, 'airplane');
    this.save();
    return { from: from, island: dest.island, name: dest.name, way: 'airplane' };
  };
  /** 移動類道具：溜冰鞋 3 格、飛行翼 20 格（不算擲骰次數；到目前開放的最後一格就停） */
  var MOVE_ITEMS = { skates: { steps: 3, name: '溜冰鞋' }, wings: { steps: 20, name: '飛行翼' } };
  /** 每日使用上限（2026-11-07 家長決定）：前進類（溜冰鞋＋飛行翼）合計 5 次、傳送門 1 次 */
  var MOVE_DAILY_LIMIT = 5, DOOR_DAILY_LIMIT = 1;
  /** 今天用了幾次指定道具（依道具紀錄計算） */
  Store.prototype._usesToday = function (childId, items) {
    var today = this.today();
    return this.data.adventure.itemLog.filter(function (x) {
      return x.childId === childId && x.action === 'use' && x.date === today && items.indexOf(x.item) >= 0 && !x.limitReset;
    }).length;
  };
  /** 今天前進類道具與傳送門還能用幾次 */
  Store.prototype.getItemLimitsToday = function (childId) {
    var L = this.getLimits(childId);
    return { move: Math.max(0, L.move - this._usesToday(childId, ['skates', 'wings'])),
      door: Math.max(0, L.door - this._usesToday(childId, ['door'])),
      beluga: Math.max(0, L.beluga - this._usesToday(childId, ['beluga'])),   // 水島：小白鯨載著前進
      sub: Math.max(0, L.sub - this._usesToday(childId, ['submarine'])),
      droneRide: Math.max(0, L.droneRide - this._usesToday(childId, ['droneRide'])) };   // 2026-12-27 家長：無人機載我每天最多 2 次
  };
  Store.prototype._useMoveItem = function (childId, item) {
    this._requirePlay(childId);
    this._requireNoStoryRest(childId);
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    this._requireNotPilotOnly(childId);
    var end = this.getBoard(childId).tiles.length - 1;
    var needLap = p.pos >= end;
    if (p.island === 'water') throw new Error('在水裡不能用' + MOVE_ITEMS[item].name + '喔！');
    if (!(p.bag[item] > 0)) throw new Error('背包裡沒有' + MOVE_ITEMS[item].name);
    if (!this.getItemLimitsToday(childId).move) throw new Error('今天的前進道具（溜冰鞋、飛行翼）已經用了 ' + this.getLimits(childId).move + ' 次，明天再用！');
    this._markDayStart(childId);
    var travel = needLap ? this._startNext(childId) : null;
    var from = p.pos;
    p.bag[item]--;
    this._found = 0;
    var path = this._advance(childId, MOVE_ITEMS[item].steps, true);
    this._logItem(childId, 'use', item, 1, '背包', '第 ' + from + ' → ' + p.pos + ' 格');   // 溜冰鞋也記錄，用來計算每日上限
    var event = this._afterMove(childId);
    this.save();
    return { die: item, value: MOVE_ITEMS[item].steps, from: from, path: path, event: event, found: this._found, lap: needLap, travel: travel };
  };
  /**
   * 魔法鞋（2026-11-25 家長；2026-11-29 改版）：在地圖上點選「往前或往後 3 格內」的任一格（像傳送門一樣選格子）；
   * 不占擲骰、溜冰鞋／飛行翼次數；每天最多用 limits.shoes 個；停下的格子照常觸發事件。
   * 往前：最遠到終點前一格以內、或前方第一個還沒完成的劇情任務格（同傳送門）；往後：最多退到第 1 格。水島不能用（同溜冰鞋）
   * @returns {{ targets: [n], forwardMax, reason }}
   */
  var SHOES_RANGE = 3;
  Store.prototype.magicShoesOptions = function (childId) {
    var p = this.getPlayer(childId), end = this.getBoard(childId).tiles.length - 1, lim = this.doorLimit(childId);
    var fmax = Math.min(SHOES_RANGE, end - p.pos), reason = fmax < SHOES_RANGE ? '最遠到終點' : '';
    if (lim && lim.tile - p.pos < fmax) { fmax = lim.tile - p.pos; reason = '第 ' + lim.tile + ' 格的任務「' + lim.name + '」還沒完成'; }
    var gate = this.waterGate ? this.waterGate(childId) : -1;
    if (gate >= 0 && gate > p.pos && gate - p.pos < fmax) { fmax = gate - p.pos; reason = '前面的關卡還沒完成'; }
    var targets = [];
    for (var k = SHOES_RANGE; k >= 1; k--) if (p.pos - k >= 1) targets.push(p.pos - k);
    for (var f = 1; f <= fmax; f++) targets.push(p.pos + f);
    return { targets: targets, forwardMax: Math.max(0, fmax), reason: reason };
  };
  Store.prototype.useMagicShoes = function (childId, n) {
    this._requirePlay(childId);
    this._requireNoStoryRest(childId);
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    if (p.island === 'water') throw new Error('在水裡不能用魔法鞋喔！');
    if (!(p.bag.magicShoes > 0)) throw new Error('背包裡沒有魔法鞋');
    if (this._usesToday(childId, ['magicShoes']) >= this.getLimits(childId).shoes) throw new Error('魔法鞋每天只能用 ' + this.getLimits(childId).shoes + ' 個，明天再用！');
    n = Math.floor(Number(n));
    var opt = this.magicShoesOptions(childId);
    if (opt.targets.indexOf(n) < 0) {
      if (n > p.pos && n - p.pos <= SHOES_RANGE && opt.reason) throw new Error('這次往前最多 ' + opt.forwardMax + ' 格（' + opt.reason + '）');
      throw new Error('魔法鞋只能走到前後 ' + SHOES_RANGE + ' 格內的格子');
    }
    this._markDayStart(childId);
    var from = p.pos, path;
    p.bag.magicShoes--;
    this._found = 0;
    if (n > from) path = this._advance(childId, n - from, true);
    else {   // 往後：一格一格退回去（不改最遠紀錄）
      path = [];
      while (p.pos > n) { p.pos--; path.push(p.pos); }
      p.tileId = this.getBoard(childId).tiles[p.pos].id;
      this._found = (this._found || 0) + this._collectAt(childId, path);
    }
    this._logItem(childId, 'use', 'magicShoes', 1, '背包', '第 ' + from + ' → ' + p.pos + ' 格（' + (n > from ? '往前 ' + (n - from) : '往後 ' + (from - n)) + ' 格）');
    var event = this._afterMove(childId);
    this.save();
    return { die: 'magicShoes', value: Math.abs(n - from), back: n < from, from: from, path: path, event: event, found: this._found, lap: false, travel: null };
  };
  /** 溜冰鞋：前進 3 格，不算擲骰次數 */
  Store.prototype.useSkates = function (childId) { return this._useMoveItem(childId, 'skates'); };
  /** 飛行翼：前進 20 格（第一區到第 30 格就停） */
  Store.prototype.useWings = function (childId) { return this._useMoveItem(childId, 'wings'); };
  /** 傳送門：傳送到本島已開放的指定格子（不含起點、目前位置與最後一格），落點觸發事件 */
  /**
   * 傳送門不能跳過還沒完成的任務格（2026-11-12 家長決定）：
   * @returns 前方第一個還沒完成的劇情任務 { tile, name }（傳送門最遠只能到這一格；剛好傳到這格會觸發任務），沒有就回傳 null
   */
  Store.prototype.doorLimit = function (childId) {
    var p = this.getPlayer(childId), end = this.getBoard(childId).tiles.length - 1, best = null;
    storiesOf(p.island).forEach(function (id) {
      var st = STORIES[id];
      if (!p.story[id] && st.tile > p.pos && st.tile < end && (!best || st.tile < best.tile)) best = { id: id, tile: st.tile, name: st.name };
    });
    return best;
  };
  Store.prototype.useDoor = function (childId, n) {
    this._requirePlay(childId);
    this._requireNoStoryRest(childId);
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    if (p.island === 'water') throw new Error('在水裡不能用傳送門喔！');
    var tiles = this.getBoard(childId).tiles, end = tiles.length - 1;
    n = Math.floor(Number(n));
    if (!(n >= 1 && n < end)) throw new Error('傳送門不能傳送到這一格');
    if (n === p.pos) throw new Error('你已經在這一格了');
    if (!(p.bag.door > 0)) throw new Error('背包裡沒有傳送門');
    if (!this.getItemLimitsToday(childId).door) throw new Error('傳送門每天只能用 ' + this.getLimits(childId).door + ' 次，明天再用！');
    var lim = this.doorLimit(childId);
    if (lim && n > lim.tile) throw new Error('第 ' + lim.tile + ' 格的任務「' + lim.name + '」還沒完成，傳送門最遠只能到第 ' + lim.tile + ' 格');
    this._markDayStart(childId);
    var from = p.pos;
    p.bag.door--;
    p.pos = n; p.tileId = tiles[n].id;
    if (n > p.maxReached) p.maxReached = n;
    this._logItem(childId, 'use', 'door', 1, '背包', '第 ' + from + ' → ' + n + ' 格');
    this._found = this._collectAt(childId, [n]);
    var event = this._resolveTile(childId, 0);
    this.save();
    return { die: 'door', value: 0, from: from, path: [n], event: event, found: this._found };
  };
  /** 星星呼喚：馬上玩一局「抓住星星」（額外一局，不占每天 1 次；每天最多用 1 個）@returns 小遊戲紀錄 */
  Store.prototype.useStarCall = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (!(p.bag.starCall > 0)) throw new Error('背包裡沒有星星呼喚');
    if (this.getPendingMinigame(childId)) throw new Error('先把還沒玩完的小遊戲玩完');
    if (this._usesToday(childId, ['starCall']) >= this.getLimits(childId).starCall) throw new Error('星星呼喚每天只能用 ' + this.getLimits(childId).starCall + ' 個，明天再用！');
    p.bag.starCall--;
    var mg = { id: uid(), childId: childId, date: this.today(), tile: p.pos, status: 'pending', bonus: true, starCall: true, caught: 0, stars: 0, ts: this.now().getTime() };
    this.data.adventure.minigames.push(mg);
    this._logItem(childId, 'use', 'starCall', 1, '背包', '額外一局抓住星星');
    this.save();
    return mg;
  };
  /** 松果躲躲：馬上玩一局「落葉找松果」（額外一局，不占每天 1 次；每天最多用 1 個，和星星呼喚各自計算）@returns 小遊戲紀錄 */
  Store.prototype.usePineHide = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (!(p.bag.pineHide > 0)) throw new Error('背包裡沒有松果躲躲');
    if (this.getPendingMinigame(childId)) throw new Error('先把還沒玩完的小遊戲玩完');
    if (this._usesToday(childId, ['pineHide']) >= this.getLimits(childId).pineHide) throw new Error('松果躲躲每天只能用 ' + this.getLimits(childId).pineHide + ' 個，明天再用！');
    p.bag.pineHide--;
    var mg = { id: uid(), childId: childId, date: this.today(), tile: p.pos, status: 'pending', bonus: true, starCall: true, game: 'leaf', caught: 0, stars: 0, ts: this.now().getTime() };
    this.data.adventure.minigames.push(mg);
    this._logItem(childId, 'use', 'pineHide', 1, '背包', '額外一局落葉找松果');
    this.save();
    return mg;
  };
  /**
   * 泡泡網、熔岩跳鞋（2026-12-02）：馬上玩一局撈魚／熔岩跳跳路（額外一局，不占每天 1 次；每天各最多用 1 個）。
   * 2026-12-25 家長：金島 2、木島 3、火島 1 個新道具，有 tile 的要先解鎖那個遊戲（完成那一格的劇情）才能買、才會從神祕寶箱開出。
   */
  var EXTRA_GAMES = { bubbleNet: { game: 'fish', name: '泡泡網', icon: '🫧', title: '珊瑚灣撈魚趣', log: '額外一局珊瑚灣撈魚趣' }, lavaShoes: { game: 'lava', name: '熔岩跳鞋', icon: '🌋', title: '熔岩跳跳路', log: '額外一局熔岩跳跳路' },
    railLever: { game: 'rail', name: '彩色轉轍桿', icon: '🎛️', title: '礦車轉軌道', log: '額外一局礦車轉軌道', island: '金島', tile: 30 },
    gemPouch: { game: 'gem', name: '寶石小布袋', icon: '💎', title: '分類寶石', log: '額外一局分類寶石', island: '金島', tile: 48 },
    birdWhistle: { game: 'woodpecker', name: '啄木鳥哨子', icon: '🐦', title: '啄木鳥幫樹抓蟲', log: '額外一局啄木鳥幫樹抓蟲', island: '木島', tile: 20 },
    chorusBaton: { game: 'chorus', name: '小精靈指揮棒', icon: '🎵', title: '森林合唱團', log: '額外一局森林合唱團', island: '木島', tile: 50 },
    woodKit: { game: 'treehouse', name: '樹屋積木箱', icon: '🪵', title: '疊木頭蓋樹屋', log: '額外一局疊木頭蓋樹屋', island: '木島', tile: 59 },
    trainTicket: { game: 'tunnel', name: '隧道快車車票', icon: '🎫', title: '火山隧道快車', log: '額外一局火山隧道快車', island: '火島', tile: 80 } };
  /** 小遊戲道具還沒解鎖的原因（''＝可以用，或不是這類道具） */
  Store.prototype.extraGameLock = function (childId, id) {
    var g = EXTRA_GAMES[id];
    if (!g || !g.tile) return '';
    var ok = g.game === 'tunnel' ? this.tunnelUnlocked(childId) : this.goldGames(childId).concat(this.woodGames(childId)).indexOf(g.game) >= 0;
    return ok ? '' : '完成' + g.island + '第 ' + g.tile + ' 格後';
  };
  Store.prototype.useExtraGame = function (childId, id) {
    var g = EXTRA_GAMES[id];
    if (!g) throw new Error('沒有這個道具');
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (!(p.bag[id] > 0)) throw new Error('背包裡沒有' + g.name);
    if (this.extraGameLock(childId, id)) throw new Error(this.extraGameLock(childId, id) + '才能使用' + g.name);
    if (this.getPendingMinigame(childId)) throw new Error('先把還沒玩完的小遊戲玩完');
    if (this._usesToday(childId, [id]) >= this.getLimits(childId)[id]) throw new Error(g.name + '每天只能用 ' + this.getLimits(childId)[id] + ' 個，明天再用！');
    p.bag[id]--;
    var mg = { id: uid(), childId: childId, date: this.today(), tile: p.pos, status: 'pending', bonus: true, starCall: true, game: g.game, caught: 0, stars: 0, ts: this.now().getTime() };
    if (g.game === 'lava') mg.lava = {};
    this.data.adventure.minigames.push(mg);
    this._logItem(childId, 'use', id, 1, '背包', g.log);
    this.save();
    return mg;
  };
  /**
   * 萊莫的購物籃（2026-12-20 家長）：馬上玩一局「萊莫的快手補貨」或「小莉的忙碌午餐」，孩子自己選；只能選已經解鎖的（list65／resto3）。
   * 額外一局，不占每天 1 次；每天最多用 1 個。@param game 'market'|'resto' @returns 小遊戲紀錄
   */
  Store.prototype.basketGames = function (childId) { return this.earthGames(childId).filter(function (g) { return g !== 'flight'; }); };
  Store.prototype.useLemoBasket = function (childId, game) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (!(p.bag.lemoBasket > 0)) throw new Error('背包裡沒有萊莫的購物籃');
    if (this.basketGames(childId).indexOf(game) < 0) throw new Error(EARTH_GAMES[game] ? '要先在土島解鎖「' + EARTH_GAMES[game].name + '」喔！' : '沒有這個小遊戲');
    if (this.getPendingMinigame(childId)) throw new Error('先把還沒玩完的小遊戲玩完');
    if (this._usesToday(childId, ['lemoBasket']) >= this.getLimits(childId).lemoBasket) throw new Error('萊莫的購物籃每天只能用 ' + this.getLimits(childId).lemoBasket + ' 個，明天再用！');
    p.bag.lemoBasket--;
    var mg = { id: uid(), childId: childId, date: this.today(), tile: p.pos, status: 'pending', bonus: true, starCall: true, game: game, caught: 0, stars: 0, ts: this.now().getTime() };
    this.data.adventure.minigames.push(mg);
    this._logItem(childId, 'use', 'lemoBasket', 1, '背包', '額外一局' + EARTH_GAMES[game].name);
    this.save();
    return mg;
  };
  /**
   * 飛行學員證（2026-12-20 家長）：在土島每天可以多玩 1 次飛行學院。不消耗（背包照樣留著）、不占每天 1 次小遊戲，給星照飛行學院原本規則。
   * @returns {boolean} 現在可以用
   */
  Store.prototype.flightPassReady = function (childId) {
    var p = this.getPlayer(childId);
    return p.island === 'earth' && p.bag.flightPass > 0 && !!p.story.flight3 && this._usesToday(childId, ['flightPass']) < 1 && !this.getPendingMinigame(childId);
  };
  Store.prototype.flightPassUsed = function (childId) { return this._usesToday(childId, ['flightPass']) >= 1; };
  Store.prototype.useFlightPass = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (p.island !== 'earth') throw new Error('飛行學員證要在土島才能用');
    if (!(p.bag.flightPass > 0) || !p.story.flight3) throw new Error('要先拿到飛行學員證喔！');
    if (this.flightPassUsed(childId)) throw new Error('今天已經多飛過 1 次了，明天再來！');
    if (this.getPendingMinigame(childId)) throw new Error('先把還沒玩完的小遊戲玩完');
    var mg = { id: uid(), childId: childId, date: this.today(), tile: p.pos, status: 'pending', bonus: true, starCall: true, game: 'flight', flightPass: true, caught: 0, stars: 0, ts: this.now().getTime() };
    this.data.adventure.minigames.push(mg);
    this._logItem(childId, 'use', 'flightPass', 1, '背包', '多玩一次飛行學院（學員證不會用掉）');
    this.save();
    return mg;
  };
  /**
   * 餵小白鯨（2026-12-02 家長）：撈魚撈到的魚存進魚桶（belugaFeed.stock，最多 99 條），在水島和小白鯨當朋友之後，每天可以餵 1 次。
   * 一次餵 BELUGA_FEED.fish 條（不夠就餵剩下的）；每餵 BELUGA_FEED.gift 次，小白鯨送一個一般寶箱。
   */
  var BELUGA_FEED = { fish: 5, gift: 10 };
  Store.prototype.belugaFeedState = function (childId) {
    var p = this.getPlayer(childId), b = p.belugaFeed;
    return { stock: b.stock, count: b.count, fedToday: b.date === this.today(), can: p.island === 'water' && !!p.story.feed && b.stock > 0 && b.date !== this.today() };
  };
  Store.prototype.feedBeluga = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId), b = p.belugaFeed;
    if (p.island !== 'water' || !p.story.feed) throw new Error('要先在水島和小白鯨當朋友喔！');
    if (b.date === this.today()) throw new Error('小白鯨今天吃飽了，明天再餵牠！');
    if (!(b.stock > 0)) throw new Error('魚桶是空的，先去撈魚吧！');
    var n = Math.min(BELUGA_FEED.fish, b.stock);
    b.stock -= n; b.count++; b.date = this.today();
    var gift = b.count % BELUGA_FEED.gift === 0;
    if (gift) { p.bag.chest++; this._logItem(childId, 'grant', 'chest', 1, '小白鯨', '餵了 ' + b.count + ' 次的謝禮'); }
    this._logItem(childId, 'use', 'fish', n, '魚桶', '餵小白鯨');
    this.save();
    return { fish: n, count: b.count, gift: gift, stock: b.stock };
  };
  /**
   * 金島劇情（2026-11-08 家長決定，技師當導遊）：ore＝第 5 格礦工求助（撿回 5 顆礦石）、rail＝第 30 格礦車轉轍（拉下拉桿）、
   * tower＝第 80 格能源主塔（連點充電）。每個第一次完成給 ⭐STORY_STARS；三個都完成解鎖成就「金島小英雄」
   */
  var STORY_STARS = 3;
  // 木島劇情「森林派對」（2026-11-09 家長決定，森林小精靈當導遊，每區 1 個）：pinecone＝第 8 格落葉找松果、flowers＝第 40 格採花摘莓果、
  // invite＝第 65 格做邀請卡送給森林動物、party＝第 92 格布置派對；四個都完成解鎖成就「木島小英雄」
  // 格號先沿用 WOOD_ISLAND_PLAN 的一般格，木島草圖到貨後可再調；完成紀錄存在 players[id].story（代號各島不重複）
  var STORIES = {
    // 2026-12-19 家長：第 30 格升級成「轉轍器開場＋礦車轉軌道任務版」，改成走到就停（gate）；已經完成的存檔不受影響
    ore: { island: 'gold', tile: 5, name: '礦工求助' }, rail: { island: 'gold', tile: 30, name: '礦車轉軌道', gate: true },
    gemsort: { island: 'gold', tile: 48, name: '分類寶石', gate: true },   // 2026-12-19 家長：第 48 格大石叔叔（技師的同事），走到就停；完成後金島小遊戲加入分類寶石
    meal: { island: 'gold', tile: 53, name: '齒輪小屋' },   // 2026-11-19 家長企劃：陪小齒吃飯（第二區左上的齒輪小屋；計畫 docs/gold/GEAR_HOUSE_PLAN.md）
    tower: { island: 'gold', tile: 80, name: '能源主塔' },
    // 2026-11-09 家長決定：木島劇情改成「森林派對」（木島尚未上線，沒有既有存檔，代號直接換新）
    pinecone: { island: 'wood', tile: 8, name: '撿回松果' },
    // 2026-12-19 家長：第 20 格森林小精靈帶路「啄木鳥幫樹抓蟲」（js/woodpecker.js 任務版 2 關），走到就停；不算進木島小英雄。
    // 更新前已經走過第 20 格（或通關過木島）的存檔不補演，migrate() 直接算完成（不補星星），之後從重玩、小遊戲玩
    woodpecker: { island: 'wood', tile: 20, name: '啄木鳥幫樹抓蟲', gate: true },
    flowers: { island: 'wood', tile: 40, name: '採花摘莓果' },
    chorus: { island: 'wood', tile: 50, name: '森林合唱團', gate: true },   // 2026-12-19 家長：第 50 格森林小精靈指揮（js/chorus.js 任務版 2 關），走到就停；不算木島小英雄；舊存檔不補演（ch50）
    treehouse: { island: 'wood', tile: 59, name: '疊木頭蓋樹屋', gate: true },   // 2026-12-19 家長：第 59 格森林小精靈帶路在空地蓋新樹屋（js/treehouse.js 任務版 1 關），走到就停；不算木島小英雄；舊存檔不補演（th59）
    invite: { island: 'wood', tile: 65, name: '派對邀請卡' }, party: { island: 'wood', tile: 92, name: '森林派對' },
    // 2026-11-16 水島「深海失落的寶藏」：6 個必要關卡（走到就停、剩下步數作廢，完成前不能往前）
    memo: { island: 'water', tile: 8, name: '神祕藏寶圖', gate: true }, potion: { island: 'water', tile: 16, name: '漁夫的潛水藥水', gate: true },
    feed: { island: 'water', tile: 34, name: '餵小白鯨', gate: true }, shark: { island: 'water', tile: 48, name: '大鯊魚攔路', gate: true },
    lantern: { island: 'water', tile: 56, name: '燈籠魚找東西', gate: true }, blanket: { island: 'water', tile: 100, name: '萊莫的小被被', gate: true },
    // 2026-11-29 火島第 1、2 批（docs/fire/BATCH1_2_STORYBOARD.md）：otis＝第 5 格奧提斯只開了一道門縫（經過就觸發）、
    // farm＝第 30 格受損的農田（走到就停、完成才能往前；找出奇怪的黑塊）
    otis: { island: 'fire', tile: 5, name: '奧提斯的門縫' }, farm: { island: 'fire', tile: 30, name: '受損的農田', gate: true },
    // 2026-11-30 火島第 3 批（docs/fire/BATCH3_STORYBOARD.md）：第 55 格岩石巨怪的石頭村莊（四幕，走到就停）
    dongdong: { island: 'fire', tile: 55, name: '岩石巨怪的石頭村莊', gate: true },
    // 2026-12-01 火島第 4 批＋第 1 天（docs/fire/BATCH4_STORYBOARD.md）：第 80 格三日篇章第 1 天（80＋A＋B）。第 2、3 天第 5 批再加（同一格、gate）
    igniDay1: { island: 'fire', tile: 80, name: '伊格尼和火箭（第 1 天）', gate: true },
    // 2026-12-03 火島第 5 批（docs/fire/BATCH5_STORYBOARD.md）：第 2 天（C 火山隧道快車、D 廣場道歉、E 冷卻故障、F 祖傳石門）、第 3 天（G 穿過石門回基地）
    igniDay2: { island: 'fire', tile: 80, name: '伊格尼和火箭（第 2 天）', gate: true },
    igniDay3: { island: 'fire', tile: 80, name: '伊格尼和火箭（第 3 天）', gate: true },
    // 2026-12-04 火島第 6 批（docs/fire/BATCH6_STORYBOARD.md）：第 90 格火箭搶修隊（走到就停、不算劇情日）、第 100 格安全發射（完成才通關）
    rocketCrew: { island: 'fire', tile: 90, name: '火箭搶修隊', gate: true },
    launch: { island: 'fire', tile: 100, name: '安全發射', gate: true },
    // 2026-12-06 土島第 0 批：第 0 格火箭降落＋前進基地＋第二章（基地蓋好、第二章演完才能擲骰往前；⭐3）
    earthBase: { island: 'earth', tile: 0, name: '火星前進基地', gate: true },
    // 2026-12-07 土島第 1 批：飛行學院接上地圖（js/academy.js 的三項訓練）＋第 45 格學院外遇見萊莫（家長：走到就停）
    flight1: { island: 'earth', tile: 20, name: '訓練一：飛機保養', gate: true },
    flight2: { island: 'earth', tile: 30, name: '訓練二：專注飛行', gate: true },
    flight3: { island: 'earth', tile: 40, name: '訓練三：綜合飛行', gate: true },
    lemoMeet: { island: 'earth', tile: 45, name: '學院外遇見萊莫', gate: true },
    // 2026-12-08 土島第 2 批：萊莫的超市（js/market.js，和 #market-test 同一套）。第 50 格找東西＋分類＋標籤、第 55 格貨箱上架＋放錯了＋再找一次（完成拿「萊莫的小板板」（12-08 由成長日記改名，欄位仍是 lemoDiary））
    market50: { island: 'earth', tile: 50, name: '萊莫的超市：找東西大作戰', gate: true },
    market55: { island: 'earth', tile: 55, name: '萊莫的超市：每樣東西都有家', gate: true },
    // 2026-12-08 土島第 3 批：第 65 格萊莫的購物清單（js/market.js part '65'；做清單 → 照清單採買 → 分心事件 → 結帳前檢查；完成拿「萊莫的小板板（二）」）
    // 2026-12-10 家長：長關卡拆天（docs/earth/EARTH_LONG_LEVELS.md，照火島第 80 格）：第 1 天 list65＝做清單＋照清單採買；第 2 天 market65＝陸龜奶奶結帳（完成拿小板板（二））
    // 2026-12-19 家長：第 65 格拆開（不再是同一格兩天）：陸龜奶奶結帳移到第 59 格（market65 代號不變），第 65 格只做清單＋採買，結尾帶食材去找小莉、拿小板板（二）
    market65: { island: 'earth', tile: 59, name: '萊莫的超市：陸龜奶奶來買東西', gate: true },
    list65: { island: 'earth', tile: 65, name: '萊莫的購物清單', gate: true },
    // 2026-12-09 土島第 4 批：第 78 格小莉的料理教室（js/kitchen.js，和 #kitchen-test 同一套；土島田園蔬菜湯 7 步，完成 ⭐3）
    // 2026-12-10 拆天：第 1 天 cookPrep＝確認食材、清洗、切菜；第 2 天 cookClass＝下鍋、煮湯、盛湯、清潔歸位
    cookPrep: { island: 'earth', tile: 78, name: '小莉的料理教室（第 1 天）', gate: true },
    cookClass: { island: 'earth', tile: 78, name: '小莉的料理教室（第 2 天）', gate: true },
    // 2026-12-11 土島第 5 批：第 95 格綠洲餐廳（js/resto.js，和 #resto-test 同一套；docs/earth/EARTH_RESTAURANT_SPEC.md）
    // 拆 3 天：第 1 天開幕準備 1～4 項、第 2 天 5～7 項（＋神奇骰子）、第 3 天試營運；每天 ⭐3，第 1、2 天是劇情日
    resto1: { island: 'earth', tile: 95, name: '綠洲餐廳（第 1 天）', gate: true },
    resto2: { island: 'earth', tile: 95, name: '綠洲餐廳（第 2 天）', gate: true },
    resto3: { island: 'earth', tile: 95, name: '綠洲餐廳（第 3 天）', gate: true },
    // 2026-12-12 第 97 格四島之旅（docs/earth/EARTH_TRIP_FINALE_SPEC.md）：一格 5 天（火 → 水 → 木 → 金 → 回土島做珍珠奶茶），每天 ⭐3、不算劇情日、一個遊玩日只演一天。
    // 第 1 批只有第 1 天（火島火山岩板）；第 2～5 天之後一批一批加（同一格、gate）
    trip1: { island: 'earth', tile: 97, name: '四島之旅（第 1 天）：火山岩板', gate: true },
    trip2: { island: 'earth', tile: 97, name: '四島之旅（第 2 天）：深海章魚', gate: true },
    // 2026-12-13 尋寶書木島頁：開場爬樹洞（js/climb.js）、第 7 格松鼠和榛果、第 15 格樹冠寶箱 → 金色魔法隧道
    trip3: { island: 'earth', tile: 97, name: '四島之旅（第 3 天）：榛果', gate: true },
    // 2026-12-14 尋寶書金島頁：第 0 格走出礦洞遇到小齒爸爸、第 10 格幫小齒起床出門上學（js/wake.js）、第 15 格小機場搭阿翔的專機回土島
    trip4: { island: 'earth', tile: 97, name: '四島之旅（第 4 天）：金礦紅茶包和黃金珍珠', gate: true },
    // 2026-12-14 第 5 天（docs/earth/EARTH_TEA_PLAN.md）：尋寶書走完後，下次點第 97 格和小莉在餐廳廚房做黃金珍珠奶茶（js/tea.js）；
    // 存檔點 tripStep ① 第 2 步泡好茶 ② 第 5 步封好杯。完成拿 🧋、第 97 格放行
    trip5: { island: 'earth', tile: 97, name: '四島之旅（第 5 天）：黃金珍珠奶茶', gate: true },
    // 2026-12-15 第 100 格正式開幕（docs/earth/EARTH_FINALE_STORYBOARD.md；演出在 js/finale.js）：演完才通關（finishEarthOpening）
    opening: { island: 'earth', tile: 100, name: '綠洲餐廳正式開幕', gate: true }
  };
  /** 2026-12-15 第 100 格大合照的排法：{代號: [x×10 (0～1000), y×10 (0～1000), 波浪 0／1]}，最多 40 個；壞掉的丟掉，空的回傳 null */
  function photoClean(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    var out = {}, n = 0;
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (n >= 40 || !/^[A-Za-z]{1,16}$/.test(k) || !Array.isArray(v) || v.length < 2) return;
      var x = Number(v[0]), y = Number(v[1]);
      if (!isFinite(x) || !isFinite(y)) return;
      out[k] = [Math.max(0, Math.min(1000, Math.round(x))), Math.max(0, Math.min(1000, Math.round(y))), v[2] ? 1 : 0]; n++;
    });
    return n ? out : null;
  }
  /** 2026-12-12 第 97 格四島之旅：開幕食材（背包「開幕食材」紀念品；day＝第幾天拿到） */
  var TRIP = {
    FOOD: [{ id: 'slab', icon: '🪨', name: '火山岩板', day: 1 }, { id: 'octo', icon: '🐙', name: '深海章魚', day: 2 }, { id: 'nut', icon: '🌰', name: '榛果', day: 3 },
      { id: 'pearl', icon: '🫖', name: '金礦紅茶包和黃金珍珠', day: 4 }, { id: 'tea', icon: '🧋', name: '黃金珍珠奶茶', day: 5 }],
    SLABS: 3   // 第 1 天娃娃機要夾幾塊平平的火山岩板
  };
  /**
   * 2026-12-13 開幕大餐尋寶書（docs/earth/EARTH_TRIP_BOOK_SPEC.md）：第 97 格的四島之旅改成書上的小地圖。
   * 4 頁（火、水、木、金），每頁 15 格＋起點第 0 格，只能用每天 3 次的 6 面骰；目標食材格（每頁不同，走過一定停）、第 15 格終點（超過就停在終點、換島）。
   * coin＝撿到島嶼幣 3～6 枚（2026-12-20 原本 1～2）、back＝退後 2 格（防護罩擋得住）、mg＝小遊戲（算每天 1 次）；其他格是沿路短句。
   * story＝這一頁的目標食材劇情（STORIES 裡還沒有＝這一頁還沒做好，尋寶書先不打開、第 97 格照舊）；arrive＝翻到這一頁要先演開場（火島：碎片傳送；木島：爬樹洞）。
   */
  var BOOK = {
    END: 15,
    // 2026-12-13 家長：格子沿整條路平均排，目標食材改成最靠近圖上紅圈的那一格（火、金第 10 格，水第 8 格，木第 7 格）
    PAGES: [
      { id: 'fire', story: 'trip1', game: 'lava', target: 10, coin: [2, 8], back: [6, 12], mg: 13, arrive: true },
      { id: 'water', story: 'trip2', game: 'fish', target: 8, coin: [3, 11], back: [5, 12], mg: 14, arrive: false },
      { id: 'wood', story: 'trip3', game: 'leaf', target: 7, coin: [1, 9], back: [4, 13], mg: 12, arrive: true },
      { id: 'gold', story: 'trip4', game: 'stars', target: 10, coin: [2, 12], back: [5, 11], mg: 14, arrive: true }
    ],
    /** 第幾頁的目標食材格 */
    targetOf: function (page) { return BOOK.PAGES[page] ? BOOK.PAGES[page].target : -1; },
    /** 第 n 格是什麼：start／coin／back／mg／target／end／line */
    tileType: function (page, n) {
      var P = BOOK.PAGES[page];
      if (!P) return 'line';
      if (n === 0) return 'start';
      if (n === P.target) return 'target';
      if (n >= BOOK.END) return 'end';
      if (P.coin.indexOf(n) >= 0) return 'coin';
      if (P.back.indexOf(n) >= 0) return 'back';
      if (P.mg === n) return 'mg';
      return 'line';
    }
  };
  /** 幫小齒起床的存檔點狀態（js/wake.js 的 onSave）：時間、被拒絕、拖延次數、用過的方法、媽媽提醒到第幾次 */
  function wakeClean(w) {
    if (!w || typeof w !== 'object') return null;
    var n = function (v, max) { return Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)); }, u = w.used && typeof w.used === 'object' ? w.used : {};
    return { t: n(w.t, 90), refused: n(w.refused, 99), dawdle: n(w.dawdle, 99), said: n(w.said, 2),
      used: { remind: n(u.remind, 99), with: n(u.with, 99), play: n(u.play, 99), timer: n(u.timer, 99) } };
  }
  /** 尋寶書存檔 {page 第幾頁 0～4（4＝四頁都走完）, pos 這一頁走到第幾格, arr 已經演過開場的最後一頁（-1＝還沒拿到書）} */
  function bookClean(b, story) {
    if (!b || typeof b !== 'object') {
      // 舊存檔（尋寶書之前）：已經完成的第 1、2 天直接算翻過去的頁，從下一頁的第 0 格開始
      var pg = 0;
      while (pg < BOOK.PAGES.length && story && story[BOOK.PAGES[pg].story]) pg++;
      return { page: pg, pos: 0, arr: pg > 0 ? (BOOK.PAGES[pg] && BOOK.PAGES[pg].arrive ? pg - 1 : pg) : -1 };
    }
    var page = Math.max(0, Math.min(BOOK.PAGES.length, Math.floor(Number(b.page)) || 0));
    var arr = Math.floor(Number(b.arr));
    if (!isFinite(arr)) arr = -1;
    // 原物件就地清理（getPlayer 每次都會跑 migrate，換成新物件的話，手上拿著舊物件的程式會改不到存檔）
    b.page = page; b.pos = Math.max(0, Math.min(BOOK.END, Math.floor(Number(b.pos)) || 0)); b.arr = Math.max(-1, Math.min(page, arr));
    Object.keys(b).forEach(function (k) { if (k !== 'page' && k !== 'pos' && k !== 'arr') delete b[k]; });
    return b;
  }
  /**
   * 第 65 格購物清單（2026-12-08 第 3 批，原稿十一）：小莉要的 5 樣食材和數量（第一版暫定任務資料），做清單時從 8 樣食材裡挑。
   * 清單狀態 st＝{ list: [{id, need}], basket: {id: 個數}, checked: {id: true} }；下面的函式都只改 st、回傳結果，給 market.js 和單元測試共用。
   */
  var SHOP_ORDER = [{ id: 'carrot', need: 2 }, { id: 'potato', need: 3 }, { id: 'tomato', need: 2 }, { id: 'egg', need: 4 }, { id: 'milk', need: 1 }];
  var SHOP_CHOICES = ['carrot', 'chicken', 'potato', 'broccoli', 'tomato', 'egg', 'apple', 'milk'];
  var SHOP_MAX = 9;   // 一樣最多拿 9 個（＋／－ 和購物籃都一樣）
  function shopNew() { return { list: [], basket: {}, checked: {} }; }
  function shopRow(st, id) { return st.list.filter(function (r) { return r.id === id; })[0] || null; }
  /** 拿一個放進購物籃：數量改變，原本打的勾自動取消（unchecked＝true 要提示「再確認一次」） */
  function shopTake(st, id) {
    var n = st.basket[id] || 0; if (n >= SHOP_MAX) return { ok: false, unchecked: false };
    st.basket[id] = n + 1;
    var u = !!st.checked[id]; delete st.checked[id];
    return { ok: true, unchecked: u };
  }
  /** 從購物籃放回一個（放回原位） */
  function shopPut(st, id) {
    var n = st.basket[id] || 0; if (n <= 0) return { ok: false, unchecked: false };
    if (n === 1) delete st.basket[id]; else st.basket[id] = n - 1;
    var u = !!st.checked[id]; delete st.checked[id];
    return { ok: true, unchecked: u };
  }
  /** 打勾：清單上的東西、數量剛好才能勾 @returns {{ok, why: 'not-list'|'less'|'more'|''}} */
  function shopCheck(st, id) {
    var r = shopRow(st, id), n = st.basket[id] || 0;
    if (!r) return { ok: false, why: 'not-list' };
    if (n < r.need) return { ok: false, why: 'less' };
    if (n > r.need) return { ok: false, why: 'more' };
    st.checked[id] = true; return { ok: true, why: '' };
  }
  /** 採買進度：done＝打勾的、left＝還沒勾的（照清單順序）、extra＝購物籃裡清單沒有的 */
  function shopProgress(st) {
    var done = [], left = [];
    st.list.forEach(function (r) { (st.checked[r.id] ? done : left).push(r.id); });
    var extra = Object.keys(st.basket).filter(function (id) { return !shopRow(st, id); });
    return { done: done, left: left, extra: extra, all: st.list.length > 0 && !left.length && !extra.length };
  }
  /** 做好的清單和小莉說的比一比：missing 少寫的、wrong 不用買的、qty 數量不對的（都是商品代號） */
  function shopCompare(list, order) {
    order = order || SHOP_ORDER;
    var want = {}; order.forEach(function (o) { want[o.id] = o.need; });
    var has = {}; list.forEach(function (r) { has[r.id] = r.need; });
    return {
      missing: order.filter(function (o) { return !(o.id in has); }).map(function (o) { return o.id; }),
      wrong: list.filter(function (r) { return !(r.id in want); }).map(function (r) { return r.id; }),
      qty: list.filter(function (r) { return (r.id in want) && want[r.id] !== r.need; }).map(function (r) { return r.id; }),
      ok: list.length === order.length && list.every(function (r) { return want[r.id] === r.need; })
    };
  }
  /** 存檔裡的清單進度清乾淨（壞掉的就當作沒有） */
  function shopClean(v) {
    if (!v || typeof v !== 'object' || !Array.isArray(v.list)) return null;
    var ok = {}; SHOP_CHOICES.forEach(function (id) { ok[id] = true; });
    var st = { phase: ['make', 'shop', 'check'].indexOf(v.phase) >= 0 ? v.phase : 'make', list: [], basket: {}, checked: {}, distracted: !!v.distracted };
    v.list.forEach(function (r) { if (r && ok[r.id] && !shopRow(st, r.id)) st.list.push({ id: r.id, need: Math.max(1, Math.min(SHOP_MAX, Math.round(r.need) || 1)) }); });
    Object.keys(v.basket || {}).forEach(function (id) { var n = Math.round(v.basket[id]); if (ok[id] && n > 0) st.basket[id] = Math.min(SHOP_MAX, n); });
    Object.keys(v.checked || {}).forEach(function (id) { var r = shopRow(st, id); if (v.checked[id] && r && st.basket[id] === r.need) st.checked[id] = true; });
    if (st.phase !== 'make' && !shopCompare(st.list).ok) st.phase = 'make';
    return st;
  }
  /** 2026-12-09 第 78 格料理教室：蔬菜湯 7 步的代號（確認食材、清洗、切菜、下鍋、煮湯、盛湯、清潔歸位）；存檔只記「已打勾幾步」 */
  var COOK_STEPS = ['pick', 'wash', 'cut', 'pot', 'boil', 'serve', 'clean'];
  /** 存檔裡的料理進度清乾淨：{done: 0～6}（7 步都做完就是完成，不用存）；0 步或壞掉的就當作沒有 */
  function cookClean(v) {
    if (!v || typeof v !== 'object') return null;
    var d = Math.floor(Number(v.done));
    if (!(d >= 1)) return null;
    return { done: Math.min(d, COOK_STEPS.length - 1) };
  }
  var COOK = { STEPS: COOK_STEPS, clean: cookClean };
  /**
   * 2026-12-11 第 95 格餐廳：開幕準備清單 7 項（擺桌椅、準備餐具、整理廚房、備料、設定開幕菜單、掛招牌、最後檢查）；
   * 第 1 天做 1～4 項、第 2 天做 5～7 項（DAY＝每天做到第幾項為止）。試營運（第 3 天）分 3 段：TRIAL＝點餐、做湯、送餐吃飯（最後收拾做完就完成）。
   * 存檔 earth.resto＝{done: 已打勾幾項（0～7）, t: 試營運做完幾段（0～3）}；都是 0 或壞掉的就當作沒有。
   */
  var RESTO_ITEMS = ['table', 'tableware', 'hang', 'prep', 'menu', 'sign', 'check'];
  var RESTO_TRIAL = ['order', 'cook', 'serve'];
  function restoClean(v) {
    if (!v || typeof v !== 'object') return null;
    var d = Math.max(0, Math.min(RESTO_ITEMS.length, Math.floor(Number(v.done)) || 0)), t = Math.max(0, Math.min(RESTO_TRIAL.length, Math.floor(Number(v.t)) || 0));
    return d || t ? { done: d, t: t } : null;
  }
  var RESTO = { ITEMS: RESTO_ITEMS, DAY: [4, 7], TRIAL: RESTO_TRIAL, clean: restoClean };
  /**
   * 2026-12-12 島嶼幣（家長）：土島超市、餐廳用的錢，記在 p.coins（整數，不會小於 0）。
   * 跟能量星星分開、不能互換；1：2 只是定價和獎勵大小的參考（能量星星 3 顆 ≈ 島幣 6 元）。之後超市、餐廳打工和解任務會給島幣（還沒做）。
   * 餐廳裝飾（家長 12-12）：3 個位置 × 3 款，每樣 DECO.PRICE 元；第 95 格試營運成功送 1 樣。
   * 存檔 p.restoDeco＝{on: {plant, wall, garland}（擺出來的款式 id，沒擺＝null）, own: [買過或送的款式 id], gift: 送的那 1 樣領過了沒}。
   * 紀念品性質：重置任務不清掉（同小板板創作）。
   */
  var DECO_SLOTS = { plant: ['monstera', 'sunflower', 'cactus'], wall: ['wreath', 'painting', 'clock'], garland: ['flags', 'lights', 'leaves'] };
  var COIN_RATE = 2;   // 能量星星 1 顆 ≈ 島幣 2 元（只是參考比例）
  function decoSlot(id) { for (var k in DECO_SLOTS) if (DECO_SLOTS[k].indexOf(id) >= 0) return k; return null; }
  function decoClean(v) {
    v = v && typeof v === 'object' ? v : {};
    var own = (Array.isArray(v.own) ? v.own : []).filter(function (id, i, a) { return decoSlot(id) && a.indexOf(id) === i; });
    var on = {};
    Object.keys(DECO_SLOTS).forEach(function (k) { var id = v.on && v.on[k]; on[k] = id && decoSlot(id) === k && own.indexOf(id) >= 0 ? id : null; });
    return { on: on, own: own, gift: !!v.gift };
  }
  var DECO = { SLOTS: DECO_SLOTS, PRICE: 200, slot: decoSlot, clean: decoClean };   // 家長 12-12 原本 24 元；2026-12-20 金流定案 C＝200（COIN_ECONOMY_PLAN 第八節；買過的、試營運送的都保留）
  /**
   * 2026-12-12 家長：小小職人（打工賺島嶼幣，docs/earth/LITTLE_PRO_PLAN.md）。
   * 先做萊莫超市：第 65 格做完後，停在超市格（第 50、55、65 格）問要不要打工；所有職業合起來每天 1 次、做完固定 6 元。
   * 今天做哪一種工作由萊莫隨機指派（當天第一次打開就決定並存起來，重開 App 不會換）。
   * kinds（家長 12-12 定成 2 種）：shelf 整理貨架（補貨上架＋整理放錯的商品，連著做）、clerk 小店員（接 2 位客人：拿貨＋結帳找錢；原本道具列的「超市小店員」併進來）。
   */
  // 薪水（家長 12-12）：做 1 天買得起一鍋蔬菜湯的材料（紅蘿蔔 2＋馬鈴薯 2＋番茄 3＝7 元）、做 3 天買得起一樣裝飾；超市 8 元，餐廳打工 10 元
  // 綠洲餐廳打工（家長 12-12；docs/earth/LITTLE_PRO_PLAN.md 第 8 節）：外場服務生、廚房幫手（第 2 批）、收拾清潔
  // 2026-12-20 小小職人第 2a 批（LITTLE_PRO_PLAN.md 第 9 節）：超市薪水 8 → 10（COIN_ECONOMY_PLAN.md 第九節第 1 項；其他價格等我的餐廳那批）；
  // 五島全通後冒險大廳「小小職人」入口（lobby: true 的職業，tiles 空＝只能從大廳進）；所有打工合起來每天 1 次
  var JOB = { PAY: 10, PAY_RESTO: 10, PLACES: {
    market: { name: '萊莫超市', job: '小小超市店員', icon: '🛒', pay: 10, island: 'earth', tiles: [50, 55, 59, 65], after: 'list65', lobby: true, kinds: ['shelf', 'clerk'] },
    resto: { name: '綠洲餐廳', pay: 10, island: 'earth', tiles: [95], after: 'resto3', kinds: ['waiter', 'kitchen', 'clean'] },
    train: { name: '火山隧道快車', job: '火島小小駕駛', icon: '🚂', pay: 10, island: 'fire', tiles: [], lobby: true, kinds: ['train'] },
    fish: { name: '珊瑚灣', job: '小小漁夫', icon: '🎣', pay: 10, island: 'water', tiles: [], lobby: true, kinds: ['fish'] },
    gearmom: { name: '齒輪小屋', job: '小齒媽媽幫手', icon: '👩‍🍳', pay: 10, island: 'gold', tiles: [], lobby: true, kinds: ['meal', 'wake'] },
    // 2026-12-20 第 2b 批：要先在職業選單買工具（tool，每樣 TOOL_PRICE 元）；need＝還要做過那格任務（家長 12-20：全通就能買，做過任務才能打工）
    pilot: { name: '飛行學院', job: '小小飛行員', icon: '✈️', pay: 10, island: 'earth', tiles: [], lobby: true, tool: 'flightCap', kinds: ['flight1', 'flight2', 'flight3'] },
    diver: { name: '深海', job: '小小海底尋寶家', icon: '🤿', pay: 10, island: 'water', tiles: [], lobby: true, tool: 'diveSuit', kinds: ['octo'] },
    miner: { name: '金島礦場', job: '小小礦工', icon: '⛏️', pay: 10, island: 'gold', tiles: [], lobby: true, tool: 'mineLamp', need: 'rail', needTxt: '先到金島第 30 格幫忙轉軌道', kinds: ['rail'] },
    gemcut: { name: '金島礦場', job: '小小寶石工', icon: '💎', pay: 10, island: 'gold', tiles: [], lobby: true, tool: 'gemLens', need: 'gemsort', needTxt: '先到金島第 48 格幫大石叔叔分類寶石', kinds: ['gem'] },
    builder: { name: '森林空地', job: '小小樹屋工', icon: '🪵', pay: 10, island: 'wood', tiles: [], lobby: true, tool: 'toolBelt', need: 'treehouse', needTxt: '先到木島第 59 格蓋樹屋', kinds: ['build'] }
  },
    // 2026-12-20 工具（docs/earth/LITTLE_PRO_TOOLS_ART_PROMPTS.md）：買一樣解鎖一種職業；圖在 images/pro/tool_<id>.webp（不放 SHELL）。打工時不穿戴（家長 12-20）
    TOOL_PRICE: 50,
    TOOLS: { flightCap: { name: '飛行帽', icon: '✈️', job: 'pilot' }, diveSuit: { name: '潛水裝', icon: '🤿', job: 'diver' }, mineLamp: { name: '礦燈', icon: '🔦', job: 'miner' },
      gemLens: { name: '寶石放大鏡', icon: '🔍', job: 'gemcut' }, toolBelt: { name: '工具腰帶', icon: '🔨', job: 'builder' } },
    KIND_NAME: { shelf: '整理貨架', clerk: '超市小店員', waiter: '外場服務生', kitchen: '廚房幫手', clean: '收拾清潔', train: '開火山隧道快車', fish: '撈魚', meal: '陪小齒吃飯', wake: '幫小齒起床出門',
      flight1: '飛機保養', flight2: '專注飛行', flight3: '最後的飛行', octo: '深海找章魚', rail: '礦車轉軌道', gem: '分類寶石', build: '疊木頭蓋樹屋' },
    // 大廳職業選單（照島分組）
    MENU: [
      { island: 'earth', name: '土島', jobs: ['market', 'pilot'] },
      { island: 'fire', name: '火島', jobs: ['train'] },
      { island: 'water', name: '水島', jobs: ['fish', 'diver'] },
      { island: 'gold', name: '金島', jobs: ['gearmom', 'miner', 'gemcut'] },
      { island: 'wood', name: '木島', jobs: ['builder'] }
    ] };
  function toolsClean(v) { return Array.isArray(v) ? v.filter(function (id, i) { return JOB.TOOLS[id] && v.indexOf(id) === i; }) : []; }
  function jobClean(v) {
    v = v && typeof v === 'object' ? v : {};
    var place = JOB.PLACES[v.place] ? v.place : '';
    var k0 = v.kind === 'stock' || v.kind === 'tidy' ? 'shelf' : v.kind;   // 版本 432 的補貨上架、整理放錯 → 整理貨架
    var kind = place && JOB.PLACES[place].kinds.indexOf(k0) >= 0 ? k0 : '';
    if (!place || !kind || !/^\d{4}-\d{2}-\d{2}$/.test(v.date || '')) return null;
    return { date: v.date, place: place, kind: kind, paid: !!v.paid };
  }
  /** 日期＋孩子 → 0～n-1（同一天同一個孩子固定） */
  function jobPick(seed, n) { var x = 0; for (var i = 0; i < seed.length; i++) x = (x * 31 + seed.charCodeAt(i)) >>> 0; return x % n; }
  /**
   * 2026-12-09 萊莫的小板板創作（家長：讓孩子有「自己做的」感覺，可以下載）：板子下方「我的提醒」自己畫＋在板子上貼貼紙。
   * 存在 p.boardArt[1]（第 55 格的小板板）、p.boardArt[2]（第 65 格的小板板（二））：{d: 手繪 PNG（dataURL，沒畫＝''）, s: [[貼紙編號, x%, y%], …]}。
   * 紀念品性質：重置任務不清掉。貼紙 8 種（編號 0～7，畫面在 js/market.js 的 STICKERS），最多貼 BOARD_ART.MAX 張；手繪圖太大（壞掉）就不存。
   */
  /**
   * 2026-12-09 家長：板子加長，第 4 格右邊放一位角色（c）。遇過的角色才能選，順序土島在前（畫面、圖片在 js/market.js 的 CHARS）。
   * [代號, 什麼時候算遇過]：null＝一定有（萊莫：拿到小板板時一定見過）；劇情代號＝那段劇情完成過，或那座島通關過；'fire'＝到過火島（洛洛在第 0 格迎接）。
   */
  var BOARD_CHARS = [['lemo', null], ['lemo2', null], ['nini', 'earthBase'], ['axiang', 'flight1'], ['xiaoli', 'list65'], ['beluga', 'feed'],
    ['lolo', 'fire'], ['otis', 'otis'], ['mis', 'farm'], ['rumo', 'farm'], ['dongdong', 'dongdong'], ['igni', 'igniDay1']];
  var BOARD_ART = { KINDS: 8, MAX: 8, DLEN: 150000, CHARS: BOARD_CHARS.map(function (c) { return c[0]; }), clean: boardArtClean };
  function boardArtClean(v) {
    if (!v || typeof v !== 'object') return null;
    var d = typeof v.d === 'string' && v.d.indexOf('data:image/png;base64,') === 0 && v.d.length <= BOARD_ART.DLEN ? v.d : '';
    var s = (Array.isArray(v.s) ? v.s : []).filter(function (a) {
      return Array.isArray(a) && a.length >= 3 && Math.floor(a[0]) === Number(a[0]) && a[0] >= 0 && a[0] < BOARD_ART.KINDS && isFinite(a[1]) && isFinite(a[2]);
    }).map(function (a) {
      function pc(x) { return Math.round(Math.max(0, Math.min(100, Number(x))) * 10) / 10; }
      return [Number(a[0]), pc(a[1]), pc(a[2])];
    }).slice(0, BOARD_ART.MAX);
    var c = typeof v.c === 'string' && BOARD_ART.CHARS.indexOf(v.c) >= 0 ? v.c : '';
    if (!d && !s.length && !c) return null;
    return c ? { d: d, s: s, c: c } : { d: d, s: s };
  }
  var SHOPLIST = { ORDER: SHOP_ORDER, CHOICES: SHOP_CHOICES, MAX: SHOP_MAX, create: shopNew, row: shopRow, take: shopTake, put: shopPut, check: shopCheck, progress: shopProgress, compare: shopCompare, clean: shopClean };
  /** 某座島的劇情代號（依 STORIES 的順序） */
  function storiesOf(island) { return Object.keys(STORIES).filter(function (k) { return STORIES[k].island === island; }); }
  // ---------- 2026-12-15 逐格重玩（五島全通第 3 批；docs/REPLAY_PLAN.md、FIVE_ISLAND_CLEAR_SPEC 3-6） ----------
  // 任務組：同一格的任務合成一組（多天任務重玩一次演完、獎勵算一次）。p.replay[組] = { day: 今天問過／玩過, paid: 今天領過獎勵 }
  var REPLAY_STARS = 3, REPLAY_COINS = 6;
  var REPLAY_ISLANDS = ['gold', 'wood', 'water', 'fire', 'earth'];   // 3a 金島、木島；3b 水島、火島（12-16）；3c 土島（接好重玩演出再加進來）
  var REPLAY_NAMES = { igniDay1: '伊格尼和火箭', list65: '萊莫的購物清單', cookPrep: '小莉的料理教室', resto1: '綠洲餐廳開幕準備', trip1: '四島之旅' };
  var REPLAY = (function () {
    var out = {};
    Object.keys(STORIES).forEach(function (id) {
      var st = STORIES[id], g = Object.keys(out).filter(function (k) { return out[k].island === st.island && out[k].tile === st.tile; })[0];
      if (g) { out[g].ids.push(id); out[g].long = true; return; }
      out[id] = { group: id, island: st.island, tile: st.tile, ids: [id], name: REPLAY_NAMES[id] || st.name, long: false };
    });
    out.trip1.long = false; out.trip1.pick = true;   // 2026-12-16 家長（COIN_ECONOMY_PLAN 第七、十一節）：第 97 格改成選一頁重做，不再一次演完 5 天
    return out;
  })();
  /* ---------- 2026-12-20 我的餐廳經營模式 3a（docs/earth/MY_RESTAURANT_PLAN.md、COIN_ECONOMY_PLAN.md） ----------
   * 家長 12-20：進入今日冒險時選 🎲 冒險日 或 🍽️ 餐廳日（第 100 格正式開幕後才能選；當天不能改）。
   * 餐廳日：星星 1 顆換 2 元島嶼幣，整天最多 20 元（用掉 10 星），多的照常是能量星星；不擲骰、不走步數、不打工。
   * 冰箱：超市買的材料照份數存；生鮮保存 3 個「開餐廳日」（冒險日不算），乾貨不會壞。
   * RESTO_DAY_OPEN：營業（3b）做好才打開；之前只有自動測試（window.__cgpRestoOpen）能選餐廳日、採購。
   * 2026-12-22 家長：開放餐廳日（RESTO_DAY_OPEN = true）。自動測試要「還沒開放」時設 __cgpRestoClosed。 */
  var RESTO_DAY_OPEN = true;
  var RESTO_DAY = { STAR_COIN: 2, MAX_COINS: 20, KEEP: 3, SPECIAL_KEEP: 6 };
  function restoOn() { if ((typeof window !== 'undefined' && window.__cgpRestoClosed) || (typeof globalThis !== 'undefined' && globalThis.__cgpRestoClosed)) return false; return RESTO_DAY_OPEN || (typeof window !== 'undefined' && !!window.__cgpRestoOpen) || (typeof globalThis !== 'undefined' && !!globalThis.__cgpRestoOpen); }
  /**
   * 超市食材（價格＝js/market.js 的 ITEMS ×3 後的價格；portions＝買一樣有幾份；fresh＝生鮮會壞）。
   * 特產（spice、octo、nut、teabag、pearl）存在 p.specials（每種最多 SPECIAL_MAX 份），不進冰箱；
   * 家長 12-21：特產也會壞，放 SPECIAL_KEEP（6）個開餐廳日，每批天數記在 p.specialLots（份數總和永遠＝p.specials）。
   */
  var FOOD = {
    milk: { name: '牛奶', icon: '🥛', p: 9, portions: 3, fresh: true, unit: '瓶' },
    egg: { name: '雞蛋', icon: '🥚', p: 18, portions: 6, fresh: true, unit: '盒' },
    chicken: { name: '雞肉', icon: '🍗', p: 21, portions: 3, fresh: true, unit: '塊' },
    carrot: { name: '紅蘿蔔', icon: '🥕', p: 6, portions: 1, fresh: true, unit: '根' },
    potato: { name: '馬鈴薯', icon: '🥔', p: 6, portions: 1, fresh: true, unit: '顆' },
    tomato: { name: '番茄', icon: '🍅', p: 9, portions: 1, fresh: true, unit: '顆' },
    mushroom: { name: '蘑菇', icon: '🍄', p: 9, portions: 4, fresh: true, unit: '盒' },
    broccoli: { name: '花椰菜', icon: '🥦', p: 12, portions: 4, fresh: true, unit: '顆' },
    apple: { name: '蘋果', icon: '🍎', p: 9, portions: 1, fresh: true, unit: '顆' },
    banana: { name: '香蕉', icon: '🍌', p: 12, portions: 1, fresh: true, unit: '根' },
    orange: { name: '橘子', icon: '🍊', p: 12, portions: 1, fresh: true, unit: '顆' },
    toast: { name: '吐司', icon: '🍞', p: 15, portions: 1, fresh: true, unit: '條' },
    rice: { name: '白米', icon: '🍚', p: 21, portions: 6, fresh: false, unit: '包' },
    flour: { name: '麵粉', icon: '🌾', p: 12, portions: 6, fresh: false, unit: '包', isNew: true },
    ice: { name: '冰塊', icon: '🧊', p: 6, portions: 6, fresh: true, unit: '袋', isNew: true },
    spice: { name: '火山香料', icon: '🌶️', p: 6, portions: 1, special: true, unit: '份' },
    octo: { name: '章魚', icon: '🐙', p: 9, portions: 1, special: true, unit: '份' },
    nut: { name: '榛果', icon: '🌰', p: 9, portions: 1, special: true, unit: '份' },
    teabag: { name: '紅茶包', icon: '🫖', p: 6, portions: 1, special: true, unit: '份' },
    pearl: { name: '黃金珍珠', icon: '🟡', p: 9, portions: 1, special: true, unit: '份' }
  };
  function fridgeClean(v) {
    var out = [];
    (Array.isArray(v) ? v : []).forEach(function (x) {
      if (!x || !FOOD[x.id] || FOOD[x.id].special) return;
      var n = Math.floor(Number(x.n)) || 0, d = FOOD[x.id].fresh ? Math.max(0, Math.floor(Number(x.d)) || 0) : -1;
      if (n > 0) out.push({ id: x.id, n: Math.min(999, n), d: d });
    });
    return out;
  }
  /** p.specialLots＝{ 特產: [{ n, d }] }，和 p.specials 對齊：多出來的當新的一批（d＝0），少掉的從放最久的扣 */
  function syncSpecialLots(p) {
    var old = p.specialLots && typeof p.specialLots === 'object' ? p.specialLots : {}, out = {};
    Object.keys(FOOD).forEach(function (id) {
      if (!FOOD[id].special) return;
      var lots = (Array.isArray(old[id]) ? old[id] : []).map(function (x) { return { n: Math.max(0, Math.floor(Number(x && x.n)) || 0), d: Math.max(0, Math.floor(Number(x && x.d)) || 0) }; })
        .filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.d - a.d; });
      var want = p.specials[id] || 0, sum = lots.reduce(function (t, x) { return t + x.n; }, 0);
      while (sum > want && lots.length) { var k = Math.min(lots[0].n, sum - want); lots[0].n -= k; sum -= k; if (!lots[0].n) lots.shift(); }
      if (sum < want) { var z = lots.filter(function (x) { return x.d === 0; })[0]; if (z) z.n += want - sum; else lots.push({ n: want - sum, d: 0 }); }
      out[id] = lots;
    });
    p.specialLots = out;
  }
  Store.prototype.isRestoDay = function (childId) {
    var p = this.getPlayer(childId);
    return !!(p.restoDay && p.restoDay.date === this.today());
  };
  /** 進入今日冒險時給畫面用：can＝能選餐廳日；coins＝今天換得到幾元（照可得星星）；have＝現在有幾元 */
  Store.prototype.restoDayInfo = function (childId) {
    var p = this.getPlayer(childId), st = this.getAdventureStatus(childId), stars = st.settled ? st.settlement.stars : st.previewStars;
    return { can: !!(restoOn() && p.earth && p.earth.opened), today: this.isRestoDay(childId), stars: stars,
      coins: Math.min(RESTO_DAY.MAX_COINS, stars * RESTO_DAY.STAR_COIN), have: p.coins, conv: p.restoDay && p.restoDay.date === this.today() ? p.restoDay : null };
  };
  /** 選餐廳日（要先 settleToday；當天還沒擲骰、還沒打工）：生鮮多放一天、星星換島嶼幣 @returns {{ stars, coins, total, waste }} */
  Store.prototype.chooseRestoDay = function (childId) {
    var p = this.getPlayer(childId), today = this.today(), info = this.restoDayInfo(childId);
    if (!info.can) throw new Error('第 100 格正式開幕之後才能開餐廳喔！');
    if (!this.getSettlement(childId)) throw new Error('先進入今日冒險');
    if (this.isRestoDay(childId)) throw new Error('今天已經是餐廳日了');
    if (this.data.adventure.rolls.some(function (r) { return r.childId === childId && r.date === today; }) || (p.job && p.job.date === today)) throw new Error('今天已經去冒險了，明天再開餐廳！');
    p.restoDay = { date: today, stars: 0, coins: 0 };
    var waste = this._ageFridge(childId);
    var r = this._restoConvert(childId);
    this.save();
    return { stars: r.stars, coins: r.coins, total: p.coins, waste: waste };
  };
  /** 換星星（整天最多 MAX_COINS 元；家長之後再結算補到上限為止） */
  Store.prototype._restoConvert = function (childId) {
    var p = this.getPlayer(childId), rd = p.restoDay, x = this.getSettlement(childId);
    if (!rd || rd.date !== this.today() || !x) return { stars: 0, coins: 0 };
    var cap = RESTO_DAY.MAX_COINS / RESTO_DAY.STAR_COIN;
    var n = Math.max(0, Math.min(cap - rd.stars, x.stars - rd.stars, this.getStarBalance(childId)));
    if (n > 0) { this._ledger(childId, -n, '餐廳日：能量星星換島嶼幣'); rd.stars += n; rd.coins += n * RESTO_DAY.STAR_COIN; p.coins += n * RESTO_DAY.STAR_COIN; }
    return { stars: n, coins: n * RESTO_DAY.STAR_COIN };
  };
  /** store.js 家長再結算後呼叫：餐廳日補換到上限 */
  Store.prototype._afterResettle = function (childId) {
    if (this.isRestoDay(childId)) { this._restoConvert(childId); this.save(); }
  };
  /** 開餐廳日開始：生鮮多經過 1 天，超過 KEEP 天的丟掉（記在 fridgeWaste，結算時給孩子看） */
  Store.prototype._ageFridge = function (childId) {
    var p = this.getPlayer(childId), waste = {};
    p.fridge = p.fridge.filter(function (x) {
      if (x.d < 0) return true;
      x.d++;
      if (x.d > RESTO_DAY.KEEP) { waste[x.id] = (waste[x.id] || 0) + x.n; return false; }
      return true;
    });
    syncSpecialLots(p);
    Object.keys(p.specialLots).forEach(function (id) {
      p.specialLots[id] = p.specialLots[id].filter(function (x) {
        x.d++;
        if (x.d > RESTO_DAY.SPECIAL_KEEP) { waste[id] = (waste[id] || 0) + x.n; p.specials[id] -= x.n; return false; }
        return true;
      });
    });
    var items = Object.keys(waste).map(function (id) { return { id: id, n: waste[id] }; });
    p.fridgeWaste = items.length ? { date: this.today(), items: items } : null;
    return items;
  };
  /** 冰箱裡每樣東西：n＝份數、left＝最快壞的那批還能用幾個開餐廳日（乾貨 null；今天是餐廳日的話含今天） */
  Store.prototype.fridgeView = function (childId) {
    var p = this.getPlayer(childId), rdToday = this.isRestoDay(childId), by = {};
    p.fridge.forEach(function (x) {
      var o = by[x.id] || (by[x.id] = { id: x.id, name: FOOD[x.id].name, icon: FOOD[x.id].icon, n: 0, left: null });
      o.n += x.n;
      if (x.d >= 0) { var l = RESTO_DAY.KEEP - x.d + (rdToday ? 1 : 0); o.left = o.left == null ? l : Math.min(o.left, l); }
    });
    syncSpecialLots(p);
    Object.keys(FOOD).forEach(function (id) {
      if (!FOOD[id].special || !p.specials[id]) return;
      var maxD = Math.max.apply(null, p.specialLots[id].map(function (x) { return x.d; }).concat([0]));
      by[id] = { id: id, name: FOOD[id].name, icon: FOOD[id].icon, n: p.specials[id], left: RESTO_DAY.SPECIAL_KEEP - maxD + (rdToday ? 1 : 0), special: true };
    });
    return Object.keys(FOOD).filter(function (id) { return by[id]; }).map(function (id) { return by[id]; });
  };
  /**
   * 採購：cart＝{ 食材代號: 買幾樣 }。正式開幕後才能買；錢不夠就不買。特產放 p.specials（每種最多 SPECIAL_MAX 份）。
   * @returns {{ ok: true, total, coins } | { ok: false, why: 'locked'|'empty'|'coins'|'full', id? }}
   */
  Store.prototype.buyFood = function (childId, cart) {
    var p = this.getPlayer(childId);
    if (!(restoOn() && p.earth && p.earth.opened)) return { ok: false, why: 'locked' };
    var ids = Object.keys(cart || {}).filter(function (id) { return FOOD[id] && Math.floor(Number(cart[id])) > 0; });
    if (!ids.length) return { ok: false, why: 'empty' };
    var full = ids.filter(function (id) { return FOOD[id].special && (p.specials[id] || 0) + Math.floor(cart[id]) * FOOD[id].portions > SPECIAL_MAX; })[0];
    if (full) return { ok: false, why: 'full', id: full };
    var total = ids.reduce(function (s, id) { return s + FOOD[id].p * Math.min(20, Math.floor(cart[id])); }, 0);
    if (total > p.coins) return { ok: false, why: 'coins', total: total };
    p.coins -= total;
    var d0 = this.isRestoDay(childId) ? 1 : 0, self = this;
    ids.forEach(function (id) {
      var q = Math.min(20, Math.floor(cart[id])), F = FOOD[id], n = q * F.portions;
      if (F.special) {
        syncSpecialLots(p); p.specials[id] = (p.specials[id] || 0) + n;
        var sl = p.specialLots[id].filter(function (x) { return x.d === d0; })[0];
        if (sl) sl.n += n; else p.specialLots[id].push({ n: n, d: d0 });
      }
      else {
        var d = F.fresh ? d0 : -1, lot = p.fridge.filter(function (x) { return x.id === id && x.d === d; })[0];
        if (lot) lot.n += n; else p.fridge.push({ id: id, n: n, d: d });
      }
      self._logItem(childId, 'grant', 'food:' + id, q, '超市採購', String(F.p * q));
    });
    this.save();
    return { ok: true, total: total, coins: p.coins };
  };

  /* ---------- 2026-12-21 我的餐廳 3b：營業（docs/earth/MY_RESTAURANT_PLAN.md、COIN_ECONOMY_PLAN.md 第四、六節） ----------
   * 家長 12-21：開店前一次做好（選每道菜做幾份 → 扣材料 → 玩做菜遊戲），營業時只要帶位、點餐、送餐、結帳。
   * 客人一開始營業就用「日期＋孩子」定好（同一天重開一樣，不能重抽）；水電瓦斯 5 元結算時從收入扣，島嶼幣不會變負的。
   * ready＝做菜遊戲做好了：蔬菜湯（kitchen.js）、珍珠奶茶（tea.js）；烤肉、蛋糕、章魚燒（cook.js，2026-12-21 美術到齊）。
   * batch＝做一鍋（壺）固定用的材料；per＝每一份用的材料；max＝一次最多做幾份。 */
  var BIZ = {
    FEE: 5, BASE: 3, MAX_GUESTS: 5, PRICEY_MAX: 4, LV: ['便宜', '普通', '貴'],
    // 3c：客人小狀況（沿用餐廳打工的狀況；營業的菜不一定是湯，只用每道菜都會發生的 3 種）、剩菜跟萊莫換的便宜材料
    // 家長 12-21 加 2 種：toilet 問廁所在哪裡（選一句回答）、more 吃完要再多點 1 份（有剩：點餐卡加 1 份、再送、結帳算 2 份；賣完：跟客人說對不起）
    EV_RATE: 0.8, EVENTS: ['spill', 'napkin', 'forgot', 'toilet', 'more'], SWAP: ['milk', 'carrot', 'potato', 'tomato', 'mushroom', 'apple'],
    GUESTS: ['tortoise', 'marmot', 'armadillo', 'meerkat'],
    TYPES: { thrift: { icon: '🪙', name: '節省型', max: 0 }, normal: { icon: '🙂', name: '一般型', max: 1 }, rich: { icon: '💎', name: '大方型', max: 2 } },
    DISHES: {
      bbq: { name: '火燒石板烤肉', icon: '🔥', price: [35, 40, 45], batch: {}, per: { chicken: 2, spice: 1, broccoli: 1, mushroom: 1 }, max: 6, ready: true },
      cake: { name: '森林榛果蛋糕', icon: '🌰', price: [30, 35, 40], batch: {}, per: { nut: 1, flour: 1, egg: 2, milk: 1 }, max: 6, ready: true },
      tako: { name: '深海章魚燒', icon: '🐙', price: [25, 30, 35], batch: {}, per: { octo: 1, flour: 1, egg: 1 }, max: 6, ready: true },
      tea: { name: '黃金珍珠奶茶', icon: '🧋', price: [20, 25, 30], batch: { teabag: 1, pearl: 1 }, per: { milk: 2, ice: 1 }, max: 6, ready: true },
      soup: { name: '土島田園蔬菜湯', icon: '🥣', price: [15, 20, 25], batch: { carrot: 1, potato: 1, tomato: 1 }, per: {}, max: 6, ready: true }
    }
  };
  BIZ.ORDER = Object.keys(BIZ.DISHES);
  function seeded(str) {
    var x = 0; for (var i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) >>> 0;
    return function () { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 8) / 16777216; };
  }
  function foodHave(p, id) {
    if (FOOD[id].special) return p.specials[id] || 0;
    return p.fridge.reduce(function (t, x) { return t + (x.id === id ? x.n : 0); }, 0);
  }
  /** 扣材料：先用放最久的（生鮮 d 大的先、乾貨最後） */
  function foodTake(p, id, n) {
    if (FOOD[id].special) { p.specials[id] = Math.max(0, (p.specials[id] || 0) - n); syncSpecialLots(p); return; }
    p.fridge.filter(function (x) { return x.id === id; }).sort(function (a, b) { return b.d - a.d; }).forEach(function (x) { var k = Math.min(x.n, n); x.n -= k; n -= k; });
    p.fridge = p.fridge.filter(function (x) { return x.n > 0; });
  }
  function bizUnitCost(id) { return FOOD[id].p / FOOD[id].portions; }
  /** 這道菜做 n 份的材料錢（約；只給結算顯示，錢在超市買的時候就付了） */
  function bizCost(dish, n) {
    var D = BIZ.DISHES[dish], c = 0;
    Object.keys(D.batch).forEach(function (id) { c += bizUnitCost(id) * D.batch[id]; });
    Object.keys(D.per).forEach(function (id) { c += bizUnitCost(id) * D.per[id] * n; });
    return c;
  }
  /** 開店準備畫面：每道菜最多做得出幾份、缺什麼 */
  Store.prototype.bizMenuInfo = function (childId) {
    var p = this.getPlayer(childId);
    return BIZ.ORDER.map(function (dish) {
      var D = BIZ.DISHES[dish], miss = [], can = D.max;
      Object.keys(D.batch).forEach(function (id) { if (foodHave(p, id) < D.batch[id]) { miss.push(id); can = 0; } });
      Object.keys(D.per).forEach(function (id) { var k = Math.floor(foodHave(p, id) / D.per[id]); if (k < 1) miss.push(id); can = Math.min(can, k); });
      return { id: dish, name: D.name, icon: D.icon, price: D.price.slice(), ready: D.ready, can: D.ready ? can : 0, miss: miss,
        cost1: Math.round(bizCost(dish, 1)), need: Object.assign({}, D.batch, D.per) };
    });
  };
  /** 今天的營業狀態：can＝可以開店（今天是餐廳日、還沒營業過）；biz＝今天的營業（進行中或做完） */
  Store.prototype.bizState = function (childId) {
    var p = this.getPlayer(childId), today = this.today(), biz = p.biz && p.biz.date === today ? p.biz : null;
    return { can: this.isRestoDay(childId) && !biz, today: this.isRestoDay(childId), biz: biz, last: p.bizLast,
      decoFull: ['plant', 'wall', 'garland'].every(function (k) { return !!p.restoDeco.on[k]; }) };
  };
  /**
   * 開店：plan＝{ 菜: { lv: 0～2（便宜／普通／貴）, n: 做幾份 } }。扣材料、定好今天的客人（日期＋孩子當種子），存檔。
   * @returns {{ ok: true, biz } | { ok: false, why: 'day'|'done'|'empty'|'stock', dish? }}
   */
  Store.prototype.bizStart = function (childId, plan) {
    var p = this.getPlayer(childId), st = this.bizState(childId), info = {}, self = this;
    if (!st.today) return { ok: false, why: 'day' };
    if (st.biz) return { ok: false, why: 'done' };
    this.bizMenuInfo(childId).forEach(function (m) { info[m.id] = m; });
    var dishes = BIZ.ORDER.filter(function (d) { return plan && plan[d] && Math.floor(Number(plan[d].n)) > 0; });
    if (!dishes.length) return { ok: false, why: 'empty' };
    var bad = dishes.filter(function (d) { return !info[d].ready || Math.floor(plan[d].n) > info[d].can; })[0];
    if (bad) return { ok: false, why: 'stock', dish: bad };
    var menu = {};
    dishes.forEach(function (d) {
      var D = BIZ.DISHES[d], n = Math.floor(plan[d].n), lv = Math.max(0, Math.min(2, Math.floor(Number(plan[d].lv)) || 0));
      Object.keys(D.batch).forEach(function (id) { foodTake(p, id, D.batch[id]); });
      Object.keys(D.per).forEach(function (id) { foodTake(p, id, D.per[id] * n); });
      menu[d] = { lv: lv, price: D.price[lv], n: n, cost: Math.round(bizCost(d, n)), cooked: false };
      self._logItem(childId, 'use', 'dish:' + d, n, '餐廳開店做菜', '');
    });
    // 客人（COIN_ECONOMY_PLAN 第六節）：基本 3～5 位，裝飾擺滿、口碑、菜單 3 道以上各 +1，最多 5 位
    var rand = seeded('biz|' + this.today() + '|' + childId);
    var bonus = (st.decoFull ? 1 : 0) + (p.bizRep ? 1 : 0) + (dishes.length >= 3 ? 1 : 0);
    var count = Math.min(BIZ.MAX_GUESTS, BIZ.BASE + Math.floor(rand() * 3) + bonus);
    var left = {}, pricey = 0, guests = [], prev = null;
    dishes.forEach(function (d) { left[d] = menu[d].n; });
    for (var i = 0; i < count; i++) {
      var r = rand(), type = bonus >= 2 ? (r < 3 / 7 ? 'thrift' : r < 6 / 7 ? 'normal' : 'rich') : (r < 0.5 ? 'thrift' : 'normal');
      var pool = BIZ.GUESTS.filter(function (g) { return g !== prev; }), g = pool[Math.floor(rand() * pool.length)]; prev = g;
      var want = dishes[Math.floor(rand() * dishes.length)];
      var okFor = function (d) { return menu[d].lv <= BIZ.TYPES[type].max && (menu[d].lv < 2 || pricey < BIZ.PRICEY_MAX); };
      var pick = left[want] > 0 && okFor(want) ? want : dishes.filter(function (d) { return d !== want && left[d] > 0 && okFor(d); })[0] || null;
      var why = pick === want ? 'want' : pick ? 'other' : dishes.some(function (d) { return okFor(d); }) ? 'soldout' : 'pricey';
      guests.push({ g: g, type: type, want: want, dish: pick, why: why, r: rand() });
      if (why === 'other') guests[i].wwhy = left[want] > 0 ? 'pricey' : 'soldout';   // 想吃的那道為什麼沒買
      if (pick) { left[pick]--; if (menu[pick].lv === 2) pricey++; }
    }
    // 保底：有材料的話，至少 1 位會買（第一位改買最便宜、還有的那道）
    if (!guests.some(function (x) { return x.dish; })) {
      var cheap = dishes.slice().sort(function (a, b) { return menu[a].price - menu[b].price; })[0];
      guests[0].dish = cheap; guests[0].why = guests[0].want === cheap ? 'want' : 'other'; left[cheap]--;
    }
    // 3c 客人小狀況：另一個種子（不影響客人），80% 有一件，發生在有買菜的客人身上
    var er = seeded('bizev|' + this.today() + '|' + childId), eaters = [];
    guests.forEach(function (x, k) { if (x.dish) eaters.push(k); });
    var ev = er() < BIZ.EV_RATE && eaters.length ? { kind: BIZ.EVENTS[Math.floor(er() * BIZ.EVENTS.length)], i: eaters[Math.floor(er() * eaters.length)] } : null;
    if (ev && ev.kind === 'more') {   // 再多點 1 份：出餐台還有剩（所有客人買完後）→ 這位客人吃 2 份；賣完 → 跟客人說對不起
      var mx = guests[ev.i];
      ev.extra = left[mx.dish] > 0;
      if (ev.extra) { left[mx.dish]--; mx.n = 2; }
    }
    guests.forEach(function (x) {
      if (!x.dish) { x.price = 0; x.paid = 0; return; }
      x.price = menu[x.dish].price;
      var tot = x.price * (x.n || 1);
      x.paid = tot < 20 ? (x.r < 0.5 ? 20 : 50) : tot === 20 ? (x.r < 0.5 ? 20 : 50) : tot <= 50 ? 50 : 100;
      delete x.r;
    });
    guests.forEach(function (x) { delete x.r; });
    p.biz = { date: this.today(), menu: menu, guests: guests, at: 0, income: 0, bonus: bonus, rep: !!p.bizRep, deco: !!st.decoFull, ev: ev, done: false };   // rep／deco：客人進門會誇（家長 12-21）
    this.save();
    return { ok: true, biz: p.biz };
  };
  /** 做菜遊戲做完了（中途離開下次接著做；材料已經扣了） */
  Store.prototype.bizCooked = function (childId, dish) {
    var b = this.bizState(childId).biz;
    if (!b || !b.menu[dish]) return false;
    b.menu[dish].cooked = true; this.save(); return true;
  };
  /** 招待完第 i 位客人（照順序；買了就收錢） */
  Store.prototype.bizServe = function (childId, i) {
    var b = this.bizState(childId).biz;
    if (!b || b.done || i !== b.at || !b.guests[i]) return false;
    var x = b.guests[i];
    if (x.dish) { b.income += x.price * (x.n || 1); x.served = true; }
    b.at++; this.save(); return true;
  };
  /** 客人小狀況處理完：ok＝第一次就做對（只記第一次） */
  Store.prototype.bizEvent = function (childId, ok) {
    var b = this.bizState(childId).biz;
    if (!b || b.done || !b.ev || b.ev.ok != null) return false;
    b.ev.ok = !!ok; this.save(); return true;
  };
  /** 結算：收入－水電瓦斯（不夠就扣到 0）＝放進島嶼幣；做太多賣不完的、沒吃到的客人、萊莫的建議 */
  Store.prototype.bizSettle = function (childId) {
    var p = this.getPlayer(childId), b = this.bizState(childId).biz;
    if (!b) return null;
    if (b.done) return b.result;
    var fee = Math.min(BIZ.FEE, b.income), profit = b.income - fee, sold = {}, unsold = {}, cost = 0, last = p.bizLast;
    Object.keys(b.menu).forEach(function (d) { sold[d] = 0; cost += b.menu[d].cost; });
    b.guests.forEach(function (x) { if (x.served) sold[x.dish] += x.n || 1; });
    Object.keys(b.menu).forEach(function (d) { var u = b.menu[d].n - sold[d]; if (u > 0) unsold[d] = u; });
    var soldout = b.guests.filter(function (x) { return x.why === 'soldout'; }).length, pricey = b.guests.filter(function (x) { return x.why === 'pricey'; }).length;
    var nUnsold = Object.keys(unsold).reduce(function (t, d) { return t + unsold[d]; }, 0);
    var tip = pricey ? 'pricey' : soldout ? 'soldout' : nUnsold >= 2 ? 'unsold' : 'good';
    p.coins += profit;
    // 3c 口碑：小狀況第一次就做對 → 下次營業客人 +1；做不好 → 沒有加分；今天沒狀況 → 維持
    if (b.ev && b.ev.ok != null) p.bizRep = b.ev.ok ? 1 : 0;
    // 3c 賣不完的菜：跟萊莫換 1 樣便宜材料（日期＋孩子決定，放進冰箱）
    var swap = null;
    if (nUnsold > 0) {
      var sid = BIZ.SWAP[Math.floor(seeded('bizswap|' + b.date + '|' + childId)() * BIZ.SWAP.length)], F = FOOD[sid], sn = F.portions, d0 = F.fresh ? 1 : -1;
      var lot = p.fridge.filter(function (x) { return x.id === sid && x.d === d0; })[0];
      if (lot) lot.n += sn; else p.fridge.push({ id: sid, n: sn, d: d0 });
      swap = { id: sid, name: F.name, icon: F.icon, n: sn, unit: F.unit };
      this._logItem(childId, 'grant', 'food:' + sid, 1, '剩菜換材料', '萊莫');
    }
    var res = { rep: p.bizRep, ev: b.ev ? { kind: b.ev.kind, ok: b.ev.ok } : null, swap: swap, income: b.income, fee: fee, profit: profit, cost: cost, earn: profit - cost, sold: sold, unsold: unsold, guests: b.guests.length,
      buyers: b.guests.filter(function (x) { return x.served; }).length, soldout: soldout, pricey: pricey, tip: tip, coins: p.coins,
      vsLast: last ? profit - last.profit : null };
    b.done = true; b.result = res;
    // 2026-12-24 米其林餐廳、生意興隆：賣出過的料理、營業 profit 累計
    Object.keys(sold).forEach(function (d) { if (sold[d] > 0) p.stats.restoSold[d] = true; });
    p.stats.restoProfit += profit;
    p.bizLast = { date: b.date, profit: profit, income: b.income, guests: b.guests.length };
    this._logItem(childId, 'grant', 'coins', profit, '餐廳營業', '收入 ' + b.income + '－水電瓦斯 ' + fee);
    this.save();
    return res;
  };

  /**
   * 2026-12-16 外島特產（docs/earth/COIN_ECONOMY_PLAN.md 第七、十一節）：第 97 格尋寶書選一頁重做 → 那座島的特產各 ×3，
   * 每種最多存 9 份（多的不加，提示冰箱放不下）；重做的頁不給島嶼幣。之後我的餐廳做菜用。
   */
  var SPECIALS = [
    { id: 'spice', icon: '🌶️', name: '火山香料', page: 0 },
    { id: 'octo', icon: '🐙', name: '章魚', page: 1 },
    { id: 'nut', icon: '🌰', name: '榛果', page: 2 },
    { id: 'teabag', icon: '🫖', name: '紅茶包', page: 3 },
    { id: 'pearl', icon: '🟡', name: '黃金珍珠', page: 3 }
  ];
  var SPECIAL_GIVE = 3, SPECIAL_MAX = 9;
  /** 這一頁今天還能不能重做（第 97 格重玩選頁用） */
  Store.prototype.tripRedoOpen = function (childId, page) {
    var p = this.getPlayer(childId);
    return !!BOOK.PAGES[page] && p.tripRedo[page] !== this.today();
  };
  /**
   * 第 97 格重玩：選的那一頁走完 → 特產各 +3（最多 9 份）。要先 startReplay('trip1')；每頁每天 1 次、整組今天的重玩獎勵算領過。
   * @returns {{ page, items: Array<{ id, icon, name, add, have, full }> }}
   */
  Store.prototype.finishTripRedo = function (childId, page) {
    var p = this.getPlayer(childId), r = p.replay.trip1, today = this.today(), self = this;
    if (!BOOK.PAGES[page]) throw new Error('沒有這一頁');
    if (!r || r.day !== today) throw new Error('今天還沒重玩這個任務');
    if (p.tripRedo[page] === today) throw new Error('這一頁今天已經重做過了');
    p.tripRedo[page] = today; r.paid = true;
    var items = SPECIALS.filter(function (s) { return s.page === page; }).map(function (s) {
      var have = p.specials[s.id] || 0, add = Math.max(0, Math.min(SPECIAL_GIVE, SPECIAL_MAX - have));
      p.specials[s.id] = have + add;
      if (add) self._logItem(childId, 'grant', 'special:' + s.id, add, '重做尋寶書', BOOK.PAGES[page].id);
      return { id: s.id, icon: s.icon, name: s.name, add: add, have: have + add, full: add < SPECIAL_GIVE };
    });
    this.save();
    return { page: page, items: items };
  };
  /** 這一格（目前所在島）有沒有可以問的重玩：這座島通關過、任務組全部完成過、今天還沒問過 → 回傳 { group, tile, name, long } */
  Store.prototype.replayAt = function (childId, tile) {
    var p = this.getPlayer(childId), today = this.today();
    if (REPLAY_ISLANDS.indexOf(p.island) < 0) return null;
    if (!(p.island === 'gold' ? p.goldClears > 0 : (p.islandClears[p.island] || 0) > 0)) return null;   // 家長 12-18：整座島通關過才問（剛做完的任務不要馬上問要不要重玩）
    var g = Object.keys(REPLAY).filter(function (k) { var r = REPLAY[k]; return r.island === p.island && r.tile === tile; })[0];
    if (!g || !REPLAY[g].ids.every(function (id) { return p.story[id]; })) return null;
    if (p.replay[g] && p.replay[g].day === today) return null;
    var r = REPLAY[g];
    return { group: g, tile: r.tile, name: r.name, long: r.long, pick: !!r.pick };
  };
  /** 走路途中停在重玩格：先問的那一組（沒有回傳 null） */
  Store.prototype.replayHold = function (childId) {
    var h = this.getPlayer(childId).replayHold;
    if (!h || !REPLAY[h.group]) return null;
    var r = REPLAY[h.group];
    return { group: h.group, tile: h.tile, left: h.left, name: r.name, long: r.long, pick: !!r.pick };
  };
  /** 移動後：停在重玩格先不觸發格子事件（等回答完、走完剩下步數才觸發） */
  Store.prototype._afterMove = function (childId) {
    var h = this.replayHold(childId);
    if (h) return { tile: h.tile, type: 'replay', replay: h, title: '', text: '', stars: 0, items: {}, extraPath: [], backPath: [] };
    return this._resolveTile(childId, 0);
  };
  Store.prototype._replayMark = function (childId, group) {
    var p = this.getPlayer(childId), today = this.today();
    if (!REPLAY[group]) throw new Error('沒有這個任務');
    if (!(p.replay[group] && p.replay[group].day === today)) p.replay[group] = { day: today, paid: false };
  };
  /** 選「跳過」：今天不再問（之後由 resumeMove 走完剩下步數） */
  Store.prototype.skipReplay = function (childId, group) { this._replayMark(childId, group); this.save(); };
  /** 選「重玩」：今天不再問（中途離開不給獎勵，明天再問） */
  Store.prototype.startReplay = function (childId, group) {
    var p = this.getPlayer(childId);
    if (!REPLAY[group] || !REPLAY[group].ids.every(function (id) { return p.story[id]; })) throw new Error('這個任務還沒完成過，不能重玩');
    this._replayMark(childId, group); this.save();
  };
  /**
   * 重玩演完：二選一 ⭐3（寫帳本）或 島嶼幣 6。每個任務每天 1 次（startReplay 之後才能領）。
   * @returns {{ kind: 'star'|'coin', amount: number }|null} 今天已經領過回傳 null
   */
  Store.prototype.finishReplay = function (childId, group, kind) {
    var p = this.getPlayer(childId), r = p.replay[group], today = this.today();
    if (kind !== 'star' && kind !== 'coin') throw new Error('獎勵只能選星星或島嶼幣');
    if (REPLAY[group] && REPLAY[group].pick) throw new Error('第 97 格重做尋寶書的獎勵是特產（finishTripRedo）');
    if (!r || r.day !== today) throw new Error('今天還沒重玩這個任務');
    if (r.paid) return null;
    r.paid = true;
    var name = '重玩：' + REPLAY[group].name;
    if (kind === 'star') this._ledger(childId, REPLAY_STARS, name);
    else { p.coins = (p.coins || 0) + REPLAY_COINS; this._logItem(childId, 'grant', 'coins', REPLAY_COINS, '重玩任務', name); }
    this.save();
    return { kind: kind, amount: kind === 'star' ? REPLAY_STARS : REPLAY_COINS };
  };
  /**
   * 回答完重玩（跳過或演完）：走完剩下的步數；可能又停在下一個重玩格。
   * @returns {{ path, event, found, hold }} 和擲骰結果一樣的格式（event 已觸發停下那格的事件）
   */
  Store.prototype.resumeMove = function (childId) {
    var p = this.getPlayer(childId), h = this.replayHold(childId);
    if (!h) throw new Error('現在沒有停下來的移動');
    this._replayMark(childId, h.group);   // 沒選就關掉（重新整理後再回答）也算今天問過
    p.replayHold = null;
    this._found = 0;
    var path = this._advance(childId, h.left, true);
    var event = this._afterMove(childId);
    var roll = (this.data.adventure.rolls || []).filter(function (x) { return x.childId === childId; }).slice(-1)[0];
    if (roll && roll.date === this.today() && roll.to === h.tile) roll.to = p.pos;
    this.save();
    return { path: path, event: event, found: this._found, hold: this.replayHold(childId) };
  };
  /** 五島全通後第一次完成主線任務：可以選 ⭐3 或 🪙6（2026-12-21 我的餐廳 3c，COIN_ECONOMY_PLAN 第五節；全通前只給 ⭐3） */
  Store.prototype.storyCoinPick = function (childId, id) {
    var p = this.getPlayer(childId);
    return !!(STORIES[id] && p.allClear && !p.story[id]);
  };
  /**
   * kind＝'coin'：五島全通後選島嶼幣（REPLAY_COINS）；其他＝⭐STORY_STARS。
   * @returns {boolean} 這次是第一次完成（有給獎勵）
   */
  Store.prototype.completeStory = function (childId, id, kind) {
    if (!STORIES[id]) throw new Error('沒有這個劇情');
    var p = this.getPlayer(childId);
    if (p.story[id]) return false;
    p.story[id] = this.today();
    if (kind === 'coin' && p.allClear) { p.coins = (p.coins || 0) + REPLAY_COINS; this._logItem(childId, 'grant', 'coins', REPLAY_COINS, '完成任務', STORIES[id].name); }
    else this._ledger(childId, STORY_STARS, '劇情：' + STORIES[id].name);
    this.save();
    return true;
  };
  /**
   * 任務重置（2026-11-16 家長決定）：重新回到一座島的起點時，如果這座島有做過的任務，先記下「要問孩子」；
   * 畫面詢問「這次要不要把任務重新來一次」。選要：這座島的任務全部重置，再完成一樣給 ⭐STORY_STARS；選不要：維持已完成。
   */
  // 2026-12-15 五島全通第 1 批：整座島重置拿掉（換島變頻繁，每到第 0 格都問太煩；之後改逐格重玩，docs/REPLAY_PLAN.md）。
  // _offerStoryReset 不再被呼叫、storyResetOffer 一律回傳 null；函式留著讓舊畫面程式不出錯。
  Store.prototype._offerStoryReset = function (childId) { this.getPlayer(childId).storyAsk = null; };
  /** @returns {null} 已停用（原本回傳 { island, name, count }） */
  Store.prototype.storyResetOffer = function () { return null; };
  /**
   * 重置這座島的任務（金島的能源塔也回到沒電）。2026-12-15 起畫面不再詢問、不會被觸發；
   * 程式留著（測試用來把任務恢復成沒做過）。yes＝重置。
   */
  Store.prototype.answerStoryReset = function (childId, yes) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId), n = storiesOf(p.island).filter(function (id) { return p.story[id]; }).length;
    var offer = n ? { island: p.island, name: this.getBoard(childId).name, count: n } : null;
    p.storyAsk = null;
    var droneOpen = p.fire && p.fire.droneOpen;   // 無人機小遊戲開著還沒結算：任務重置也保留
    if (offer && yes) {
      storiesOf(p.island).forEach(function (id) { delete p.story[id]; });
      if (p.island === 'gold') { p.maxReached = p.pos || 0; p.towerIntro = false; }   // 能源塔看「走到過第幾格」，一起歸零才會再沒電
      if (p.island === 'water') p.water = { welcomed: !!p.water.welcomed, rulesSeen: !!p.water.rulesSeen };   // 魚桶、牛奶瓶、沿路對話都重來
      if (p.island === 'fire') p.fire = { intro: !!p.fire.intro, friend: !!p.fire.friend, seen: {}, block: false, d1: 0, d2: 0, d3: 0, done80: !!p.fire.done80, crew: !!p.fire.crew, launched: !!p.fire.launched };   // crew／launched：火箭搶修隊成就、看過發射（重玩可略過對話）
      if (p.island === 'fire' && droneOpen) p.fire.droneOpen = droneOpen;
      if (p.island === 'earth') p.earth = { intro: !!p.earth.intro, base: false, seen: {}, market: {}, list: null, cook: null, resto: null, clerk: p.earth.clerk || { n: 0, day: '' }, oneDay: p.earth.oneDay || {}, split: true, s59: true, tripDate: '', tripStep: 0, food: p.earth.food || {}, book: { page: 0, pos: 0, arr: -1 }, wake: null, wakeBest: p.earth.wakeBest || null, opened: !!p.earth.opened, photo: p.earth.photo || null };   // oneDay：拆天的關卡演完過，重玩時連著演   // 土島：基地、沿路短句重來（降落過場只播一次）   // done80：第 80 格演完過，重玩時三天一天演完   // 火島：沿路短句、奇怪的黑塊重來（洛洛登場只播一次）
      this._logItem(childId, 'story-reset', p.island, 1, offer.name, '任務重新開始');
    }
    this.save();
    return !!(offer && yes);
  };
  // ---------- 金島第 53 格：齒輪小屋「吃飯好行為大挑戰」（2026-11-19 家長企劃；計畫 docs/gold/GEAR_HOUSE_PLAN.md） ----------
  /**
   * 六項吃飯好行為（沿用家庭規則，不另外發明）。畫面文字都在這裡，調整情境只改這張表。
   * cue＝問題行為（小齒的台詞／旁白）、hint＝選錯時的溫和引導、after＝12 秒沒提醒的後果（每題只播一次）、fixed＝改正後小齒說的話
   * ico＝後果疊在畫面上的小圖示（圖到之前也用來暫代問題行為）
   */
  var MEAL_RULES = [   // 2026-11-19 家長：每題只違反一條（其他都做得好），孩子才不會覺得好幾個答案都對
    { id: 'time', label: '30分鐘吃完', icon: '🕒', pose: '🐢', cue: '小齒坐得好好的，也用湯匙看著飯吃，可是一口要吃好久好久……時鐘的長針快走到 30 分了，碗裡還有一大半。', hint: '小齒吃飯的速度怎麼樣？看看時鐘。',
      after: '天色變黃昏了，湯也涼掉了，飯還沒吃完……', ico: '🌇', fixed: '我要專心吃，30 分鐘內吃完！' },
    { id: 'eyes', label: '眼睛看', icon: '👀', pose: '🐦', cue: '小齒一邊用湯匙吃飯，一邊轉頭看窗外的小鳥……', hint: '小齒的眼睛在看哪裡呢？',
      after: '沒看著碗，湯匙舀歪了，飯掉到桌上！', ico: '🍚', fixed: '眼睛看著飯，就不會舀歪了！' },
    { id: 'mouth', label: '嘴巴吃', icon: '👄', pose: '💬', cue: '小齒拿著湯匙、看著飯，可是嘴巴一直講話：「你知道嗎？今天我看到……還有……」', hint: '小齒的嘴巴在做什麼？',
      after: '一邊講話一邊吃，飯粒從嘴巴掉出來，掉到衣服上了！', ico: '😮', fixed: '嘴巴先吃飯，吞下去再說話！' },
    { id: 'tool', label: '用餐具', icon: '🥄', pose: '✋', cue: '小齒坐得好好的、看著飯，可是把湯匙放下，直接用手抓飯……', hint: '小齒用什麼拿飯呢？',
      after: '雙手和桌子都沾滿黏黏的飯粒了！', ico: '🫳', fixed: '用湯匙吃，手和桌子都乾乾淨淨！' },
    { id: 'sit', label: '屁股坐', icon: '🪑', pose: '🚶', cue: '小齒：「我站著吃也可以吧！」他拿著飯站起來，在餐桌旁邊走來走去邊吃……', hint: '小齒現在坐在椅子上嗎？',
      after: '小齒邊走邊吃，被食物嗆到了！', ico: '😣', fixed: '原來邊走邊吃會有危險！我要坐好再吃！', safety: true },
    { id: 'feet', label: '腳放地上', icon: '🦶', pose: '🦵', cue: '小齒用湯匙好好吃飯，可是把雙腳縮到椅子上，椅子搖來搖去……', hint: '小齒的腳放在哪裡呢？',
      after: '椅子晃了一下，碰倒桌上的水杯了！', ico: '🥤', fixed: '腳放地上坐得穩，椅子就不會晃了！' }
  ];
  // 2026-11-20 家長：每局 5 題；「30分鐘吃完」只會在第 5 題（約一半機率）；「屁股坐」每局剛好 1 次（位置隨機）；其他 4 種隨機、可重複但不連續
  var MEAL_GAME = { rounds: 5, waitSec: 12, timeChance: 0.5 };   // 12 秒沒提醒播後果（不顯示倒數）
  /**
   * 抽一局的題目（5 題）。
   * @returns {string[]} 規則代號
   */
  function pickMealRounds(rand) {
    rand = rand || Math.random;
    var n = MEAL_GAME.rounds, out = new Array(n), last = n - 1;
    var free = ['eyes', 'mouth', 'tool', 'feet'];
    if (rand() < MEAL_GAME.timeChance) out[last] = 'time';
    var sitAt = Math.floor(rand() * (out[last] ? last : n));   // 第 5 題已經是「30分鐘吃完」時，屁股坐放在第 1～4 題
    out[sitAt] = 'sit';
    for (var i = 0; i < n; i++) {
      if (out[i]) continue;
      var pool = free.filter(function (id) { return id !== out[i - 1] && id !== out[i + 1]; });   // 不跟前後一題一樣
      out[i] = pool[Math.floor(rand() * pool.length)];
    }
    return out;
  }
  /**
   * 開始一局齒輪小屋（只記「玩過幾局」；獎勵在 finishMealGame）。
   * @returns {string[]} 這局的 5 個規則代號
   */
  Store.prototype.startMealGame = function (childId) {
    var g = this.getPlayer(childId).gearHouse;
    var ids = pickMealRounds(this.random);
    g.plays = (g.plays || 0) + 1;
    this.save();
    return ids;
  };
  /**
   * 完成一局齒輪小屋的獎勵（2026-11-20 家長決定）：
   * - 任務還沒完成：完成任務 ⭐STORY_STARS（重置任務後再完成也一樣給）
   * - 神祕寶箱（免鑰匙）：每個孩子只給一次（第一次完成；舊存檔在更新前就完成的，下一次完成時補給）
   * - 之後再完成（重玩、重置後再完成）：一般寶箱，每天最多 1 個
   * @returns {{ stars: number, gift: boolean, chest: boolean }}
   */
  Store.prototype.finishMealGame = function (childId) {
    var p = this.getPlayer(childId), g = p.gearHouse, today = this.today(), out = { stars: 0, gift: false, chest: false };
    if (!p.story.meal && this.completeStory(childId, 'meal')) out.stars = STORY_STARS;
    if (!g.giftDone) {
      g.giftDone = today; p.bag.giftMysteryChest++; out.gift = true;
      this._logItem(childId, 'grant', 'giftMysteryChest', 1, '齒輪小屋', '第一次陪小齒吃飯');
    } else if (g.chestDate !== today) {
      g.chestDate = today; p.bag.chest++; out.chest = true;
      this._logItem(childId, 'grant', 'chest', 1, '齒輪小屋', '再陪小齒吃飯');
    }
    this.save();
    return out;
  };
  // ---------- 水島（2026-11-16 家長決定的規則；計畫 docs/water/WATER_ISLAND_PLAN.md） ----------
  /** 前方（不含目前這格）第一個還沒完成的水島關卡格號；不是水島或都完成了回傳 -1 */
  /** 走到就停的關卡（gate）：水島 6 關、火島第 30 格（2026-11-29 起各島通用） */
  function gatesOf(island) { return storiesOf(island).filter(function (k) { return STORIES[k].gate; }); }
  Store.prototype.waterGate = function (childId) {
    var p = this.getPlayer(childId);
    var best = -1;
    gatesOf(p.island).forEach(function (id) {
      var t = STORIES[id].tile;
      if (!p.story[id] && t > p.pos && (best < 0 || t < best)) best = t;
    });
    return best;
  };
  /** 停在還沒完成的水島關卡上：回傳劇情代號（要先完成才能前進），否則 null */
  Store.prototype.waterTaskHere = function (childId) {
    var p = this.getPlayer(childId);
    var bp = this.bookPage(childId);   // 2026-12-13 尋寶書還在這一頁：目標食材做完了也還在第 97 格的關卡裡
    if (bp >= 0) return BOOK.PAGES[bp].story;
    var id = gatesOf(p.island).filter(function (k) { return STORIES[k].tile === p.pos && !p.story[k]; })[0];
    return id || null;
  };
  Store.prototype._requireNoWaterTask = function (childId) {
    this._requireNoStoryRest(childId);
    if (this.bookPage(childId) >= 0) throw new Error('尋寶書上只能用 6 面骰喔！');
    var id = this.waterTaskHere(childId);
    if (id) throw new Error('先完成「' + STORIES[id].name + '」才能繼續前進喔！');
  };
  /**
   * 劇情日（2026-11-24 家長決定）：第 80 格三日篇章的劇情就是當天的冒險，看完當天剩下的擲骰、前進道具作廢；小遊戲、商店照常。
   * @returns {boolean} 今天是不是已經演完火島劇情日
   */
  Store.prototype.fireRestToday = function (childId) {
    var p = this.getPlayer(childId), t = this.today();
    if (this.isTester(childId)) return false;   // 2026-12-03 家長：測試孩子不用等隔天，演完可以直接接下一天
    if (p.island === 'earth') return !!p.earth && p.earth.restDate === t;   // 2026-12-10 土島拆天的關卡（第 65、78 格第 1 天）也照這個規則
    return p.island === 'fire' && !!p.fire && p.fire.restDate === t;
  };
  /** 2026-12-10 土島拆天的關卡：第二次以上（任務重置後）幾天連著演、不算劇情日；kind＝'list'（第 65 格）／'cook'（第 78 格）／'resto'（第 95 格） */
  Store.prototype.earthOneDay = function (childId, kind) { var o = this.getPlayer(childId).earth.oneDay; return !!(o && o[kind]); };
  Store.prototype._requireNoStoryRest = function (childId) {
    if (this.fireRestToday(childId)) throw new Error('今天的劇情冒險已經完成了，下次出發再繼續喔！');
    var hold = this.getPlayer(childId).replayHold;
    if (hold) throw new Error('先回答要不要重玩「' + (REPLAY[hold.group] || { name: '任務' }).name + '」喔！');
  };
  /** 水島故事進度（沿路對話、魚桶、牛奶瓶、萊莫進行到第幾階段） */
  Store.prototype.waterState = function (childId) { return this.getPlayer(childId).water; };
  Store.prototype.setWaterFlag = function (childId, key, val) {
    if (['bucket', 'bottle', 'welcomed', 'bossStage', 'rulesSeen', 'folkMet'].indexOf(key) < 0) throw new Error('沒有這個水島紀錄');
    this.getPlayer(childId).water[key] = val;
    this.save();
  };
  /** 沿路短對話（A 類）看過了：同一輪不再播（重置任務後會再播） */
  Store.prototype.markWaterNote = function (childId, id) {
    var w = this.getPlayer(childId).water;
    if (!w.seen || typeof w.seen !== 'object') w.seen = {};
    if (w.seen[id]) return false;
    w.seen[id] = true;
    this.save();
    return true;
  };
  // ---------- 火島故事進度（2026-11-29）：intro＝第 0 格洛洛登場看過、seen＝沿路短句、block＝背包裡的故事物品「奇怪的黑塊」 ----------
  Store.prototype.setFireFlag = function (childId, key, val) {
    if (['intro', 'block', 'friend', 'd1', 'd2', 'd3'].indexOf(key) < 0) throw new Error('沒有這個火島紀錄');   // friend＝第 55 格和咚咚當朋友（成就用，任務重置也保留）
    var STEP_MAX = { d1: 3, d2: 3, d3: 1 };   // d2＝第 2 天演到哪（1 快車到村莊、2 收下遙控器、3 冷卻故障）；d3＝第 3 天（1 穿過石門、道歉完）
    this.getPlayer(childId).fire[key] = STEP_MAX[key] ? Math.max(0, Math.min(STEP_MAX[key], Number(val) || 0)) : !!val;   // d1＝第 1 天演到哪（1 停止測試、2 夾爪回收完、3 冷卻讀值完），中斷後從這裡接
    this.save();
  };
  /** 第 80 格第 1 天演完：⭐3（completeStory）、今天剩下的擲骰作廢（劇情日） */
  Store.prototype.finishFireDay1 = function (childId) {
    var p = this.getPlayer(childId);
    var first = this.completeStory(childId, 'igniDay1');
    p.fire.d1 = 0;
    if (!p.fire.done80) p.fire.restDate = this.today();   // 2026-12-03 第二次以上走火島：第 80 格一天演完，不算劇情日
    this.save();
    return first;
  };
  /** 第 80 格三天是不是一天演完（第二次以上走火島，家長 2026-12-02 定） */
  Store.prototype.fire80OneDay = function (childId) { return !!this.getPlayer(childId).fire.done80; };
  /**
   * 第 2 天 C：主線任務版的火山隧道快車跑完（只有星星、沒有寶箱、不占每天的小遊戲次數）。
   * 星星最多 8 顆；同一輪只算一次（d2 已經 ≥1 就不再給）；記下搭過的日期 → 小遊戲格開始會出現快車。
   * @returns {number} 這次入帳的星星
   */
  Store.prototype.finishStoryTunnel = function (childId, stars) {
    var p = this.getPlayer(childId);
    if (this.waterTaskHere(childId) !== 'igniDay2') throw new Error('現在不在第 2 天的劇情');
    if (!p.tunnelUnlocked) p.tunnelUnlocked = this.today();
    if (p.fire.d2 >= 1) { this.save(); return 0; }
    var n = Math.max(0, Math.min(TUNNEL_MAX_STARS, Math.floor(Number(stars) || 0)));
    if (n) this._ledger(childId, n, '劇情：火山隧道快車（主線任務版）');
    p.fire.d2 = 1;
    this.save();
    return n;
  };
  /** 第 2 天 D：收下無人機遙控器（已經有了就不再給第二個） @returns {boolean} 這次有給 */
  Store.prototype.giveDroneRemote = function (childId) {
    var p = this.getPlayer(childId);
    if (this.waterTaskHere(childId) !== 'igniDay2') throw new Error('現在不在第 2 天的劇情');
    var got = !(p.bag.droneRemote > 0);
    if (got) { p.bag.droneRemote = 1; this._logItem(childId, 'grant', 'droneRemote', 1, '劇情', '第 80 格第 2 天：伊格尼送的無人機遙控器'); }
    if (p.fire.d2 < 2) p.fire.d2 = 2;
    this.save();
    return got;
  };
  /** 第 2 天演完：⭐3、神奇骰子 ×1（第一次完成才給；任務重置後再給）、劇情日（一天演完的重玩不算） */
  Store.prototype.finishFireDay2 = function (childId) {
    var p = this.getPlayer(childId);
    var first = this.completeStory(childId, 'igniDay2');
    if (first) { p.bag.magicDice++; this._logItem(childId, 'grant', 'magicDice', 1, '劇情', '第 80 格第 2 天完成'); }
    if (!(p.bag.droneRemote > 0)) p.bag.droneRemote = 1;   // 保險：中斷時沒拿到也補給
    p.fire.d2 = 0;
    if (!p.fire.done80) p.fire.restDate = this.today();
    this.save();
    return first;
  };
  /** 第 3 天演完：⭐3、第 80 格的劇情鎖解除（可以照常擲骰，不是劇情日）、記下三天演完過 */
  Store.prototype.finishFireDay3 = function (childId) {
    var p = this.getPlayer(childId);
    var first = this.completeStory(childId, 'igniDay3');
    p.fire.d3 = 0; p.fire.done80 = true;
    this.save();
    return first;
  };
  /** 2026-12-12 家長：超市小店員併進「小小職人」超市打工（不再給 ⭐5；earth.clerk.n 還是記接過幾位客人，前 4 位依序） */
  /**
   * 無人機遙控器（2026-12-03 第 5 批，docs/fire/DRONE_GAME_PLAN.md）：只能在火島用、每天 limits.remote 次；和地圖小遊戲格分開算；劇情日照常可以玩。
   * 開始時就算用過（記在道具紀錄）；結算只算一次。
   */
  var DRONE = { pass: 30, passStars: 5, rides: 2, failStars: 1, block: 10, crop: -20 };
  Store.prototype.droneState = function (childId) {
    var p = this.getPlayer(childId), L = this.getLimits(childId);
    var used = this._usesToday(childId, ['droneRemote']);
    return { has: p.bag.droneRemote > 0, onFire: p.island === 'fire', left: Math.max(0, L.remote - used), open: p.fire.droneOpen === this.today() };
  };
  Store.prototype.startDrone = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId), st = this.droneState(childId);
    if (!st.has) throw new Error('背包裡沒有無人機遙控器');
    if (!st.onFire) throw new Error('無人機遙控器只能在火島用喔！');
    if (st.open) return true;   // 開了還沒結算（例如重新整理）：可以接著玩
    if (!st.left) throw new Error('遙控器充電中，明天再來！');
    p.fire.droneOpen = this.today();
    this._logItem(childId, 'use', 'droneRemote', 1, '背包', '無人機回收垃圾');
    this.save();
    return true;
  };
  /** 結算：30 分以上 ⭐5＋無人機載我 ×2；10～20 分 ⭐1；0 分沒有 @returns {{score, stars, rides, pass}} */
  Store.prototype.finishDrone = function (childId, score) {
    var p = this.getPlayer(childId);
    if (p.fire.droneOpen !== this.today()) throw new Error('今天沒有可以結算的無人機小遊戲');
    score = Math.max(0, Math.min(100, Math.floor(Number(score) || 0)));
    var pass = score >= DRONE.pass, stars = pass ? DRONE.passStars : score > 0 ? DRONE.failStars : 0, rides = pass ? DRONE.rides : 0;
    p.fire.droneOpen = undefined;
    if (stars) this._ledger(childId, stars, '小遊戲：無人機回收垃圾（' + score + ' 分）');
    if (rides) { p.bag.droneRide += rides; this._logItem(childId, 'grant', 'droneRide', rides, '無人機回收垃圾', score + ' 分過關'); }
    this.save();
    return { score: score, stars: stars, rides: rides, pass: pass };
  };
  /**
   * 無人機載我：往前 1～3 格（像魔法鞋選格子，只能往前；任務格擋住）；只能在火島用；每天 limits.droneRide 次（2026-12-27 家長，預設 2），不占擲骰、溜冰鞋／飛行翼、魔法鞋的次數。
   */
  Store.prototype.droneRideOptions = function (childId) {
    var o = this.magicShoesOptions(childId), p = this.getPlayer(childId);
    return { targets: o.targets.filter(function (n) { return n > p.pos; }), forwardMax: o.forwardMax, reason: o.reason };
  };
  Store.prototype.useDroneRide = function (childId, n) {
    this._requirePlay(childId);
    this._requireNoStoryRest(childId);
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    if (p.island !== 'fire') throw new Error('無人機載我只能在火島用喔！');
    if (!(p.bag.droneRide > 0)) throw new Error('背包裡沒有無人機載我');
    if (!this.getItemLimitsToday(childId).droneRide) throw new Error('無人機載我每天只能用 ' + this.getLimits(childId).droneRide + ' 次，明天再用！');
    n = Math.floor(Number(n));
    var opt = this.droneRideOptions(childId);
    if (opt.targets.indexOf(n) < 0) throw new Error(opt.forwardMax ? '無人機只能往前載 1～' + opt.forwardMax + ' 格' + (opt.reason ? '（' + opt.reason + '）' : '') : '前面' + (opt.reason || '沒有可以去的格子') + '，現在不能飛');
    this._markDayStart(childId);
    var from = p.pos;
    p.bag.droneRide--;
    this._found = 0;
    var path = this._advance(childId, n - from, true);
    this._logItem(childId, 'use', 'droneRide', 1, '背包', '第 ' + from + ' → ' + p.pos + ' 格');
    var event = this._afterMove(childId);
    this.save();
    return { die: 'droneRide', value: n - from, back: false, from: from, path: path, event: event, found: this._found, lap: false, travel: null };
  };
  // ---------- 土島故事進度（2026-12-06 第 0 批）----------
  Store.prototype.setEarthFlag = function (childId, key, val) {
    if (['intro', 'base'].indexOf(key) < 0) throw new Error('沒有這個土島紀錄');
    this.getPlayer(childId).earth[key] = !!val;
    this.save();
  };
  /** 土島沿路短句看過了：同一輪不再播（重置任務後會再播） */
  Store.prototype.markEarthNote = function (childId, id) {
    var e = this.getPlayer(childId).earth;
    if (e.seen[id]) return false;
    e.seen[id] = true;
    this.save();
    return true;
  };
  /** 第 0 格：前進基地＋第二章演完 → 完成關卡（⭐3），可以擲骰往前 @returns {boolean} 第一次完成 */
  Store.prototype.finishEarthBase = function (childId) {
    if (this.waterTaskHere(childId) !== 'earthBase') throw new Error('現在不在火星前進基地');
    var p = this.getPlayer(childId);
    p.earth.intro = true; p.earth.base = true;
    return this.completeStory(childId, 'earthBase');
  };
  /**
   * 土島第 1 批：飛行學院三項訓練、遇見萊莫完成（⭐3，completeStory）。
   * 訓練三完成時背包放一張「飛行學員證」（紀念品，沒有使用功能；已經有了就不再給，重置任務也不收回）。
   * 第 2 批超市：第 50、55 格完成（⭐3）；opt.find＝這次找東西的紀錄 {sec, opens}（第 50 格存 find1、第 55 格存 find2）；
   * 第 55 格完成時背包放一份「萊莫的小板板」（紀念品，同學員證：只給一次、重置不收回）。
   * @returns {{first: boolean, pass: boolean, diary: boolean}} first＝第一次完成（有給星）；pass＝這次拿到學員證；diary＝這次拿到日記
   */
  Store.prototype.finishEarthStory = function (childId, id, opt) {
    if (['flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65', 'cookPrep', 'cookClass', 'resto1', 'resto2', 'resto3'].indexOf(id) < 0 && !/^trip[1-5]$/.test(id)) throw new Error('沒有這個土島任務');
    if (this.waterTaskHere(childId) !== id) throw new Error('現在不在這一關');
    var p = this.getPlayer(childId), pass = false, diary = false, board2 = false, rest = false;
    if (!p.earth.oneDay || typeof p.earth.oneDay !== 'object') p.earth.oneDay = {};
    // 2026-12-10 拆天：第 1 天演完當天算劇情日（第二次以上連著演、不算）
    if (id === 'cookPrep' && !p.earth.oneDay.cook) { p.earth.restDate = this.today(); rest = !this.isTester(childId); }
    // 2026-12-19 家長：第 65 格拆開，清單＋採買（list65）做完就拿小板板（二）；陸龜奶奶（market65）在第 59 格，不算劇情日
    if (id === 'list65') {
      p.earth.list = null;   // 做完了：清單進度清掉
      p.earth.oneDay.list = true;
      if (!(p.bag.lemoBoard2 > 0)) { p.bag.lemoBoard2 = 1; board2 = true; this._logItem(childId, 'grant', 'lemoBoard2', 1, '劇情', '第 65 格：萊莫的小板板（二）'); }
    }
    if (id === 'cookClass') { p.earth.cook = null; p.earth.oneDay.cook = true; }   // 2026-12-09 第 78 格做完了：料理進度清掉
    // 2026-12-11 第 95 格：第 1、2 天演完當天算劇情日；第 2 天給神奇骰子 ×1（同火島第 80 格第 2 天，第一次完成才給）
    var dice = false;
    if (id === 'resto1' || id === 'resto2') {
      var rd = id === 'resto1' ? RESTO.DAY[0] : RESTO.DAY[1];
      p.earth.resto = { done: Math.max(rd, p.earth.resto ? p.earth.resto.done : 0), t: 0 };
      if (!p.earth.oneDay.resto) { p.earth.restDate = this.today(); rest = !this.isTester(childId); }
    }
    if (id === 'resto3') { p.earth.resto = null; p.earth.oneDay.resto = true; }
    // 2026-12-12 第 97 格四島之旅：拿到那天的開幕食材、記下今天演過（不算劇情日；第二次以上、測試孩子不用等隔天）
    var tm = /^trip([1-5])$/.exec(id), food = null;
    if (tm) {
      var dn = Number(tm[1]);
      TRIP.FOOD.forEach(function (f) { if (f.day === dn && !p.earth.food[f.id]) { p.earth.food[f.id] = 1; food = f.id; } });
      p.earth.tripStep = 0;
      if (dn === 4) p.earth.wake = null;
      if (!p.earth.oneDay.trip) p.earth.tripDate = this.today();
      if (dn === 5) p.earth.oneDay.trip = true;
    }
    if (id === 'flight3' && !(p.bag.flightPass > 0)) {
      p.bag.flightPass = 1; pass = true;
      this._logItem(childId, 'grant', 'flightPass', 1, '劇情', '第 40 格：土島飛行學院的飛行學員證');
    }
    var f = opt && opt.find;
    if ((id === 'market50' || id === 'market55') && f && f.sec >= 0 && f.opens >= 0) {
      if (!p.earth.market || typeof p.earth.market !== 'object') p.earth.market = {};
      p.earth.market[id === 'market50' ? 'find1' : 'find2'] = { sec: Math.round(f.sec), opens: Math.round(f.opens) };
    }
    if (id === 'market55' && !(p.bag.lemoDiary > 0)) {
      p.bag.lemoDiary = 1; diary = true;
      this._logItem(childId, 'grant', 'lemoDiary', 1, '劇情', '第 55 格：萊莫的小板板');
    }
    var first = this.completeStory(childId, id);
    if (id === 'resto2' && first) { p.bag.magicDice = (p.bag.magicDice || 0) + 1; dice = true; this._logItem(childId, 'grant', 'magicDice', 1, '劇情', '第 95 格第 2 天完成'); this.save(); }
    var r = { first: first, pass: pass, diary: diary, board2: board2 };
    if (dice) r.dice = true;
    if (food) r.food = food;
    if (rest) r.rest = true;
    return r;
  };
  /**
   * 2026-12-12 第 97 格四島之旅：今天還能不能出發。一個遊玩日只演一天（tripDate＝今天就等明天）；
   * 測試孩子、第二次以上（任務重置後，oneDay.trip）不用等。 @returns {boolean} true＝今天已經演過一天，要等明天
   */
  Store.prototype.tripWait = function (childId) {
    var p = this.getPlayer(childId);
    return !this.isTester(childId) && !p.earth.oneDay.trip && p.earth.tripDate === this.today();
  };
  /** 第 97 格：存今天這一天做到第幾個存檔點（中途離開下次接著玩）；只在停在第 97 格時存 */
  Store.prototype.setTripStep = function (childId, n) {
    var w = this.waterTaskHere(childId);
    if (!w || !/^trip[1-5]$/.test(w)) return false;
    this.getPlayer(childId).earth.tripStep = Math.max(0, Math.min(9, Math.floor(Number(n)) || 0));
    this.save();
    return true;
  };
  /** 2026-12-14 金島頁第 10 格幫小齒起床：存檔點（step 1 看完開場、2 刷完牙、3 穿好鞋）和那時的狀態 */
  Store.prototype.setWake = function (childId, step, st) {
    if (this.waterTaskHere(childId) !== 'trip4' || this.getPlayer(childId).story.trip4) return false;
    var p = this.getPlayer(childId);
    p.earth.tripStep = Math.max(0, Math.min(9, Math.floor(Number(step)) || 0));
    p.earth.wake = wakeClean(st);
    this.save();
    return true;
  };
  /**
   * 幫小齒起床演完（拿食材之前）：記最早出門、存檔點設成 4（中途離開不用再玩一次）。
   * 家長 12-14：孩子整局都沒拖延、只因為小齒抗拒才嚴重遲到（r.perfect），額外 ⭐3「耐心獎勵」，每次發生都給。
   * @returns {{bonus: number, best: boolean}}
   */
  Store.prototype.finishWake = function (childId, r) {
    if (this.waterTaskHere(childId) !== 'trip4' || this.getPlayer(childId).story.trip4) throw new Error('現在不在金島頁');
    var p = this.getPlayer(childId), t = Math.max(0, Math.floor(Number(r && r.t)) || 0), out = { bonus: 0, best: false };
    if (!p.earth.wakeBest || t < p.earth.wakeBest.t) { p.earth.wakeBest = { t: t, refused: Math.max(0, Math.floor(Number(r && r.refused)) || 0) }; out.best = true; }
    if (r && r.perfect && r.end === 'severe' && !r.dawdle) { out.bonus = 3; this._ledger(childId, 3, '四島之旅第 4 天：耐心獎勵（幫小齒起床）'); }
    p.earth.wake = null;
    p.earth.tripStep = 4;
    this.save();
    return out;
  };
  /**
   * 2026-12-16 金島第 53 格齒輪小屋：小齒起床的重玩入口（docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md 第二節第 3 項）。
   * 第 97 格尋寶書金島頁（trip4）做過才開放。家長 12-16：獎勵比照小齒吃飯＝一般寶箱每天最多 1 個（和吃飯各算各的）；
   * 小小職人開放後改成比照小小職人的獎勵（有小齒媽媽當幫手，見 docs/earth/LITTLE_PRO_PLAN.md）。耐心獎勵只在第一次（金島頁）給。
   */
  Store.prototype.wakeOpen = function (childId) { return !!this.getPlayer(childId).story.trip4; };
  /** @returns {{ chest: boolean, best: boolean }} best＝刷新最早出門紀錄 */
  Store.prototype.finishWakeReplay = function (childId, r) {
    if (!this.wakeOpen(childId)) throw new Error('先在第 97 格尋寶書的金島頁幫小齒起床，才能在這裡再玩');
    var p = this.getPlayer(childId), g = p.gearHouse, today = this.today(), out = { chest: false, best: false };
    var t = Math.max(0, Math.floor(Number(r && r.t)) || 0);
    if (!p.earth.wakeBest || t < p.earth.wakeBest.t) { p.earth.wakeBest = { t: t, refused: Math.max(0, Math.floor(Number(r && r.refused)) || 0) }; out.best = true; }
    if (g.wakeChestDate !== today) {
      g.wakeChestDate = today; p.bag.chest++; out.chest = true;
      this._logItem(childId, 'grant', 'chest', 1, '齒輪小屋', '再幫小齒起床');
    }
    this.save();
    return out;
  };
  // ---------- 2026-12-13 開幕大餐尋寶書（第 97 格；docs/earth/EARTH_TRIP_BOOK_SPEC.md） ----------
  /** 現在用不用尋寶書：停在土島第 97 格、還有沒走完的頁、而且這一頁的劇情做好了 @returns {number} 第幾頁，-1＝不用 */
  Store.prototype.bookPage = function (childId) {
    var p = this.getPlayer(childId);
    if (p.island !== 'earth' || p.pos !== STORIES.trip1.tile || !p.earth || !p.earth.book) return -1;
    var P = BOOK.PAGES[p.earth.book.page];
    return P && STORIES[P.story] ? p.earth.book.page : -1;
  };
  /** 尋寶書的狀態（給畫面用） */
  Store.prototype.bookState = function (childId) {
    var p = this.getPlayer(childId), b = p.earth.book, P = BOOK.PAGES[b.page];
    return { page: b.page, pos: b.pos, arr: b.arr, active: this.bookPage(childId) >= 0, target: !!(P && p.story[P.story]),
      done: BOOK.PAGES.map(function (q) { return !!p.story[q.story]; }) };
  };
  /** 演完這一頁的開場（火島：碎片傳送；木島：爬樹洞） */
  Store.prototype.bookArrive = function (childId) {
    var bp = this.bookPage(childId);
    if (bp < 0) throw new Error('現在不能用尋寶書');
    this.getPlayer(childId).earth.book.arr = bp;
    this.save();
    return true;
  };
  /**
   * 尋寶書擲骰：只用每天 3 次的 6 面骰（額外次數也可以；12 面骰、神奇骰子、前進道具、傳送門都不行）。
   * 走過目標食材格（還沒拿到）一定停在那一格；超過第 15 格停在終點。
   * @returns {{ value, from, to, path, event, rollsLeft }}
   */
  Store.prototype.bookRoll = function (childId) {
    this._requirePlay(childId);
    var bp = this.bookPage(childId);
    if (bp < 0) throw new Error('現在不能用尋寶書');
    var p = this.getPlayer(childId), b = p.earth.book, P = BOOK.PAGES[bp];
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    this._requireNoStoryRest(childId);
    if (b.arr < bp) throw new Error('先看完這一頁的開場喔！');
    if (b.pos >= BOOK.END) throw new Error('這一頁走完了，翻到下一頁吧！');
    if (b.pos === P.target && !p.story[P.story]) throw new Error('先完成這一格的目標食材喔！');
    var kind = 'base', diceLim = this.getLimits(childId).dice;
    if (this.getRollsToday(childId) >= diceLim) {
      if (this.getBonusQuota(childId).rolls > 0) kind = 'bonus';
      else throw new Error(diceLim ? '今天已經擲了 ' + diceLim + ' 次骰子，明天再來！' : '家長設定今天不能擲骰子');
    }
    if (!(p.bag.d6 > 0)) throw new Error('背包裡沒有 6 面骰');
    this._markDayStart(childId);
    var value = rint(this.random, 1, 6);
    if (kind === 'bonus') this._useBonus(childId, 'rolls');
    p.bag.d6--;
    var from = b.pos, to = Math.min(BOOK.END, from + value);
    if (!p.story[P.story] && from < P.target && to > P.target) to = P.target;   // 目標食材格：走過一定停
    var path = [];
    for (var i = from + 1; i <= to; i++) path.push(i);
    b.pos = to;
    var ev = this._bookTile(childId, bp, to);
    this.data.adventure.rolls.push({ id: uid(), childId: childId, date: this.today(), die: 'd6', kind: kind, value: value, from: p.pos, to: p.pos, ts: this.now().getTime(), book: bp, bookFrom: from, bookTo: b.pos });
    this.save();
    return { value: value, from: from, to: to, path: path, event: ev, rollsLeft: this.getRollsLeft(childId) };
  };
  /** 停在尋寶書第 n 格的事件 */
  Store.prototype._bookTile = function (childId, page, n) {
    var p = this.getPlayer(childId), b = p.earth.book, P = BOOK.PAGES[page], type = BOOK.tileType(page, n);
    var ev = { type: type, n: n };
    if (type === 'target' && p.story[P.story]) ev.type = 'line';
    else if (type === 'coin') { ev.coins = rint(this.random, 3, 6); p.coins += ev.coins; }   // 2026-12-20 金流定案第七節：1～2 → 3～6 元
    else if (type === 'back') {
      if (p.bag.shield > 0) {
        p.bag.shield--; ev.shield = true;
        this._logItem(childId, 'use', 'shield', 1, '背包', '尋寶書：擋住退後 2 格');
      } else { b.pos = Math.max(0, n - 2); ev.to = b.pos; }   // 退後不觸發落腳的格子
    } else if (type === 'mg') {
      var todays = this.getMinigamesToday(childId), lim = this.getLimits(childId).minigame;
      var mg = todays.filter(function (m) { return m.status === 'pending'; })[0];
      if (!mg && todays.length < lim) {
        mg = { id: uid(), childId: childId, date: this.today(), tile: n, status: 'pending', caught: 0, stars: 0, ts: this.now().getTime(), book: page };
        if (P.game !== 'stars') mg.game = P.game;
        this.data.adventure.minigames.push(mg);
      }
      if (mg) { ev.minigame = { id: mg.id, game: mg.game || 'stars' }; } else ev.type = 'mgDone';   // 今天的小遊戲玩過了：只說一句話
    }
    return ev;
  };
  /** 走到第 15 格、演完換島：翻到下一頁的第 0 格 @returns {{ page, done }} done＝四頁都走完了 */
  Store.prototype.bookEnd = function (childId) {
    var bp = this.bookPage(childId);
    if (bp < 0) throw new Error('現在不能用尋寶書');
    var p = this.getPlayer(childId), b = p.earth.book;
    if (b.pos < BOOK.END || !p.story[BOOK.PAGES[bp].story]) throw new Error('這一頁還沒走完喔！');
    b.page = bp + 1; b.pos = 0;
    var N = BOOK.PAGES[b.page];
    b.arr = N && N.arrive ? bp : b.page;   // 下一頁有開場（木島爬樹洞、金島）要先演；水島的開場就是火島的終點
    this.save();
    return { page: b.page, done: b.page >= BOOK.PAGES.length };
  };
  /** 第 65 格：存購物清單進度（中途離開，下次接著做）；只在停在第 65 格時存 */
  Store.prototype.setEarthList = function (childId, st) {
    if (this.waterTaskHere(childId) !== 'list65') return false;   // 清單、採買在第 65 格
    this.getPlayer(childId).earth.list = st ? SHOPLIST.clean(st) : null;
    this.save();
    return true;
  };
  /** 2026-12-09 小板板第 4 格可以選的角色（遇過的，照 BOARD_CHARS 的順序） @returns {string[]} */
  Store.prototype.boardChars = function (childId) {
    var p = this.getPlayer(childId);
    function cleared(isl) { return isl === 'gold' ? p.goldClears > 0 : (p.islandClears[isl] || 0) > 0; }
    return BOARD_CHARS.filter(function (c) {
      var k = c[1];
      if (!k) return true;
      if (k === 'fire') return !!(p.fire && p.fire.intro) || p.island === 'fire' || cleared('fire') || !!p.story.otis;
      return !!p.story[k] || cleared(STORIES[k].island);
    }).map(function (c) { return c[0]; });
  };
  /** 2026-12-09 存萊莫的小板板創作（n＝1 第一塊、2 第二塊）；空的就清掉 @returns {boolean} */
  Store.prototype.setBoardArt = function (childId, n, art) {
    if (n !== 1 && n !== 2) throw new Error('沒有這塊小板板');
    var p = this.getPlayer(childId), c = boardArtClean(art);
    if (c) p.boardArt[n] = c; else delete p.boardArt[n];
    this.save();
    return true;
  };
  /** 第 78 格：存料理教室做到第幾步（中途離開，下次接著做）；只在停在第 78 格時存 */
  Store.prototype.setEarthCook = function (childId, st) {
    var w = this.waterTaskHere(childId);
    if (w !== 'cookPrep' && w !== 'cookClass') return false;
    this.getPlayer(childId).earth.cook = COOK.clean(st);
    this.save();
    return true;
  };
  /** 第 95 格：存餐廳做到哪裡（{done: 準備清單打勾幾項, t: 試營運做完幾段}）；只在停在第 95 格時存 */
  Store.prototype.setEarthResto = function (childId, st) {
    var w = this.waterTaskHere(childId);
    if (w !== 'resto1' && w !== 'resto2' && w !== 'resto3') return false;
    this.getPlayer(childId).earth.resto = restoClean(st);
    this.save();
    return true;
  };
  /** 2026-12-12 島嶼幣：加（n>0）或扣（n<0）；不夠扣就不扣、回傳 false。之後打工、解任務用 */
  /**
   * 小小職人：place 的打工狀態。open＝那一關劇情做完、人在那座島；here＝停在那個職業的格子上；
   * done＝今天打過工了（所有職業合起來算）；kind＝今天指派的工作（今天還沒打開過＝null）
   */
  Store.prototype.jobState = function (childId, place) {
    var P = JOB.PLACES[place], p = this.getPlayer(childId), j = p.job && p.job.date === this.today() ? p.job : null;
    return { open: !!(P && P.after && p.story[P.after] && p.island === P.island), here: !!(P && P.tiles.indexOf(p.pos) >= 0),
      lobby: !!(P && P.lobby && p.allClear && (!P.tool || p.tools.indexOf(P.tool) >= 0) && (!P.need || p.story[P.need])),   // 五島全通後可以從冒險大廳進（不用在那座島）；2b 職業還要有工具、做過那格任務
      own: !!(P && (!P.tool || p.tools.indexOf(P.tool) >= 0)), ready: !!(P && (!P.need || p.story[P.need])),
      lv: jobPick(this.today() + '|' + childId + '|' + place + '|lv', 3),   // 礦工／寶石工／樹屋工：今天玩一般挑戰的第幾關（0～2，家長 12-20 只玩 1 關）
      done: !!(j && j.paid), kind: j && j.place === place ? j.kind : null, pay: P ? P.pay : JOB.PAY, coins: p.coins };
  };
  /** 冒險大廳小小職人入口：show＝五島全通；can＝今天能打工；why＝不能的原因；paidPlace＝今天打過哪一個 */
  Store.prototype.proState = function (childId) {
    var p = this.getPlayer(childId), j = p.job && p.job.date === this.today() ? p.job : null;
    var why = !p.allClear ? '五島全通後開放' : j && j.paid ? '今天打過工了，明天再來' : this.isRestoDay(childId) ? '今天是餐廳日，明天再打工' : this.isAdventureEnded(childId) ? '今天的冒險已經結束了' : !this.canPlayToday(childId) ? '先進入今日冒險' : '';
    return { show: !!p.allClear, can: !why, why: why, paidPlace: j && j.paid ? j.place : null, coins: p.coins };
  };
  /** 開始打工：今天第一次打開就隨機指派一種（存起來）；打過了不能再打 @returns {string} kind */
  Store.prototype.startJob = function (childId, place, lobby) {
    this._requirePlay(childId);
    var st = this.jobState(childId, place), P = JOB.PLACES[place];
    if (!(lobby ? st.lobby : st.open)) throw new Error('還不能在' + (P ? P.name : '這裡') + '打工喔！');
    if (st.done) throw new Error('今天打過工了，明天再來！');
    if (st.kind) return st.kind;
    var kinds = place === 'gearmom' && !this.wakeOpen(childId) ? ['meal'] : P.kinds;   // 尋寶書金島頁幫小齒起床做過才會抽到起床
    var kind = kinds[jobPick(this.today() + '|' + childId + '|' + place, kinds.length)];
    this.getPlayer(childId).job = { date: this.today(), place: place, kind: kind, paid: false };
    this.save();
    return kind;
  };
  /** 打工做完：發薪水（所有職業 10 元島嶼幣；超市 12-20 從 8 元調高），只發一次 @returns {{pay, coins, kind}} */
  Store.prototype.payJob = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId), j = p.job;
    if (!j || j.date !== this.today()) throw new Error('今天還沒開始打工喔！');
    if (j.paid) throw new Error('今天的薪水已經領過了！');
    var pay = JOB.PLACES[j.place].pay || JOB.PAY;
    j.paid = true; p.coins += pay; p.jobCount[j.place] = (p.jobCount[j.place] || 0) + 1;
    p.stats.jobKinds[j.place] = true;   // 2026-12-24 全能小職人：做過的職業
    if (j.kind === 'clerk') p.earth.clerk.n += 2;   // 小店員：前 4 位客人依序
    this.save();
    return { pay: pay, coins: p.coins, kind: j.kind };
  };
  /**
   * 2026-12-20 小小職人第 2b 批：在職業選單買工具（每樣 JOB.TOOL_PRICE 元），買了那個職業就能打工（永久）。
   * 回傳 {ok:true, coins} 或 {ok:false, why:'locked'|'own'|'coins'}
   */
  Store.prototype.buyTool = function (childId, id) {
    var p = this.getPlayer(childId), T = JOB.TOOLS[id];
    if (!T || !p.allClear) return { ok: false, why: 'locked' };
    if (p.tools.indexOf(id) >= 0) return { ok: false, why: 'own' };
    if (p.coins < JOB.TOOL_PRICE) return { ok: false, why: 'coins' };
    p.coins -= JOB.TOOL_PRICE; p.tools.push(id);
    this._logItem(childId, 'grant', 'tool:' + id, 1, '島嶼幣 ' + JOB.TOOL_PRICE + ' 元買工具', JOB.TOOLS[id].job);
    this.save();
    return { ok: true, coins: p.coins };
  };
  Store.prototype.addCoins = function (childId, n) {
    var p = this.getPlayer(childId); n = Math.floor(Number(n)) || 0;
    if (!n || p.coins + n < 0) return false;
    p.coins += n; this.save(); return true;
  };
  /** 第 95 格試營運成功送 1 樣裝飾：第 3 天完成過、還沒領過才能領；領了直接擺上去 */
  Store.prototype.giftDeco = function (childId, id) {
    var p = this.getPlayer(childId), k = decoSlot(id);
    if (!k || !p.story.resto3 || p.restoDeco.gift) return false;
    p.restoDeco.gift = true;
    if (p.restoDeco.own.indexOf(id) < 0) p.restoDeco.own.push(id);
    p.restoDeco.on[k] = id; this.save(); return true;
  };
  /** 用島幣買裝飾（每樣 DECO.PRICE 元），買了直接擺上去。回傳 {ok} 或 {ok:false, why:'own'|'coins'|'locked'} */
  Store.prototype.buyDeco = function (childId, id) {
    var p = this.getPlayer(childId), k = decoSlot(id);
    if (!k || !p.story.resto3) return { ok: false, why: 'locked' };
    if (p.restoDeco.own.indexOf(id) >= 0) return { ok: false, why: 'own' };
    if (p.coins < DECO.PRICE) return { ok: false, why: 'coins' };
    p.coins -= DECO.PRICE; p.restoDeco.own.push(id); p.restoDeco.on[k] = id;
    this.save(); return { ok: true };
  };
  /** 換裝飾：擺上有的款式，或 id＝null 拿下來 */
  Store.prototype.setDeco = function (childId, slot, id) {
    var p = this.getPlayer(childId);
    if (!DECO_SLOTS[slot]) return false;
    if (id !== null && (decoSlot(id) !== slot || p.restoDeco.own.indexOf(id) < 0)) return false;
    p.restoDeco.on[slot] = id; this.save(); return true;
  };
  /** 火島沿路短句看過了：同一輪不再播（重置任務後會再播） */
  Store.prototype.markFireNote = function (childId, id) {
    var f = this.getPlayer(childId).fire;
    if (f.seen[id]) return false;
    f.seen[id] = true;
    this.save();
    return true;
  };
  var SHARK_PASS = 11, SHARK_SHIELD_STARS = 10;
  /** 鯊魚把關後：完成關卡、移到第 49 格（不走點數步數） */
  Store.prototype._passShark = function (childId) {
    var p = this.getPlayer(childId), tiles = this.getBoard(childId).tiles;
    var first = this.completeStory(childId, 'shark');
    p.pos = STORIES.shark.tile + 1; p.tileId = tiles[p.pos].id;
    if (p.pos > p.maxReached) p.maxReached = p.pos;
    this._found = this._collectAt(childId, [p.pos]);
    return first;
  };
  /** 鯊魚：免費的關卡專用 12 面骰（不進背包、不算每日次數，可以無限重擲），11 或 12 過關，只移到第 49 格 */
  Store.prototype.sharkTry = function (childId) {
    this._requirePlay(childId);
    if (this.waterTaskHere(childId) !== 'shark') throw new Error('現在不在鯊魚關卡');
    var value = rint(this.random, 1, 12), pass = value >= SHARK_PASS, first = false;
    this._logItem(childId, 'shark', 'd12', 1, '鯊魚關卡', '擲出 ' + value);
    if (pass) first = this._passShark(childId);
    this.save();
    return { value: value, pass: pass, first: first, pos: this.getPlayer(childId).pos, found: pass ? this._found : 0 };
  };
  /** 鯊魚：自願用 1 個防護罩過關，移到第 49 格並補 10 顆能量星星 */
  Store.prototype.sharkShield = function (childId) {
    this._requirePlay(childId);
    if (this.waterTaskHere(childId) !== 'shark') throw new Error('現在不在鯊魚關卡');
    var p = this.getPlayer(childId);
    if (!(p.bag.shield > 0)) throw new Error('背包裡沒有防護罩');
    p.bag.shield--;
    this._logItem(childId, 'use', 'shield', 1, '背包', '鯊魚關卡');
    this._ledger(childId, SHARK_SHIELD_STARS, '鯊魚關卡：用防護罩過關補償');
    var first = this._passShark(childId);
    this.save();
    return { pass: true, shield: true, stars: SHARK_SHIELD_STARS, first: first, pos: p.pos, found: this._found };
  };
  /** 撈魚把魚桶裝滿（2026-11-19：漁夫給魚桶時就開始撈，第 34 格沒撈滿再接著撈）：累積最多 storyGoal、存檔；不給能量星星、不算每日小遊戲 */
  Store.prototype.addFeedFish = function (childId, n) {
    this._requirePlay(childId);
    var p0 = this.getPlayer(childId);
    if (p0.island !== 'water' || p0.story.feed) throw new Error('現在不需要撈魚餵小白鯨');
    var w = p0.water;
    w.fishCaught = Math.min(FISH_GAME.storyGoal, (w.fishCaught || 0) + Math.max(0, Math.floor(Number(n) || 0)));
    if (w.fishCaught >= FISH_GAME.storyGoal) w.bucket = true;   // 魚桶裝滿了
    this.save();
    return w.fishCaught;
  };
  /** 鯊魚關卡：沒有防護罩時，花 ⭐5 直接過關（2026-11-18 家長；不像防護罩有 ⭐10 回補） */
  var SHARK_PAY_STARS = 5;
  Store.prototype.sharkPay = function (childId) {
    this._requirePlay(childId);
    if (this.waterTaskHere(childId) !== 'shark') throw new Error('現在不在鯊魚關卡');
    if (this.getStarBalance(childId) < SHARK_PAY_STARS) throw new Error('能量星星不夠 ' + SHARK_PAY_STARS + ' 顆');
    this._ledger(childId, -SHARK_PAY_STARS, '鯊魚關卡：花星星過關');
    var first = this._passShark(childId);
    this.save();
    return { pass: true, paid: true, stars: SHARK_PAY_STARS, first: first, pos: this.getPlayer(childId).pos, found: this._found };
  };
  /** 第 100 格：幫萊莫找到小被被 → 完成關卡（⭐3）並通關（第一次 1 個神祕寶箱，之後 10 星） */
  Store.prototype.finishWaterBoss = function (childId) {
    this._requirePlay(childId);
    if (this.waterTaskHere(childId) !== 'blanket') throw new Error('現在不在萊莫的家');
    var p = this.getPlayer(childId);
    this.completeStory(childId, 'blanket');
    p.water.bossStage = 0;
    var ev = { tile: p.pos, type: 'end', title: '', text: '', stars: 0, items: {}, extraPath: [], backPath: [] };
    this._clearIsland(childId, ev);
    this.save();
    return ev;
  };
  /**
   * 2026-12-04 火島第 6 批：第 90 格火箭搶修隊完成（⭐3；第 2～8 回合都一次選對 → 成就「火箭搶修隊」）。
   * @param {boolean} perfect 第 2～8 回合都一次就選對
   * @returns {boolean} 第一次完成（有給星星）
   */
  Store.prototype.finishRocketCrew = function (childId, perfect) {
    this._requirePlay(childId);
    if (this.waterTaskHere(childId) !== 'rocketCrew') throw new Error('現在不在火箭搶修隊');
    var p = this.getPlayer(childId);
    if (perfect) p.fire.crew = true;
    var first = this.completeStory(childId, 'rocketCrew');
    this.save();
    return first;
  };
  /** 第 100 格奧提斯送的古老石門碎片（紀念品，沒有使用功能；已經有了就不再給）@returns {boolean} 這次有給 */
  Store.prototype.fireGetShard = function (childId) {
    var p = this.getPlayer(childId);
    if (p.island !== 'fire' || p.bag.stoneShard > 0) return false;
    p.bag.stoneShard = 1;
    this._logItem(childId, 'grant', 'stoneShard', 1, '劇情', '第 100 格：奧提斯爺爺送的古老石門碎片');
    this.save();
    return true;
  };
  /** 第 100 格：火箭升空 → 完成關卡（⭐3）並通關（第一次 1 個神祕寶箱，之後 10 星；下一擲回金島） */
  Store.prototype.finishFireLaunch = function (childId) {
    this._requirePlay(childId);
    if (this.waterTaskHere(childId) !== 'launch') throw new Error('現在不在火箭發射台');
    var p = this.getPlayer(childId);
    this.fireGetShard(childId);   // 保險：中途離開沒拿到也補給
    p.fire.launched = true;
    this.completeStory(childId, 'launch');
    var ev = { tile: p.pos, type: 'end', title: '', text: '', stars: 0, items: {}, extraPath: [], backPath: [] };
    this._clearIsland(childId, ev);
    this.save();
    return ev;
  };
  /**
   * 2026-12-15 土島第 100 格：正式開幕演完 → 完成關卡（⭐3）並通關（第一次 1 個神祕寶箱，之後 10 星）。
   * earth.opened＝看過開幕（重玩可以略過劇情、任務重置也保留）
   */
  Store.prototype.finishEarthOpening = function (childId, photo) {
    this._requirePlay(childId);
    if (this.waterTaskHere(childId) !== 'opening') throw new Error('現在不在綠洲餐廳正式開幕');
    var p = this.getPlayer(childId);
    p.earth.opened = true;
    if (!p.allClear) { p.allClear = true; p.title = FIVE_TITLE; }   // 五島全通（成就沿用 fiveClear，不另給星星）
    var ph = photoClean(photo); if (ph) p.earth.photo = ph;   // 孩子排的大合照（結束卡片、重玩用）
    this.completeStory(childId, 'opening');
    var ev = { tile: p.pos, type: 'end', title: '', text: '', stars: 0, items: {}, extraPath: [], backPath: [] };
    this._clearIsland(childId, ev);
    this.save();
    return ev;
  };
  /** 小白鯨今天還能載幾次（水島、已經餵過小白鯨才有） */
  Store.prototype.belugaRidesLeft = function (childId) {
    var p = this.getPlayer(childId);
    if (p.island !== 'water' || !p.story.feed) return 0;
    return this.getItemLimitsToday(childId).beluga;
  };
  /** 小白鯨載著前進：1～6 步由小白鯨決定（和 6 面骰相同機率），不用骰子、不算擲骰次數，每天另外計算 */
  Store.prototype.belugaRide = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    if (p.island !== 'water' || !p.story.feed) throw new Error('要先和小白鯨當朋友喔！');
    this._requireNoWaterTask(childId);
    if (this.belugaAtExit(childId)) throw new Error('小白鯨只能在海裡游，要擲骰出發去下一座島喔！');
    if (!this.belugaRidesLeft(childId)) throw new Error('小白鯨今天游累了，明天再載你！');
    var end = this.getBoard(childId).tiles.length - 1, needLap = p.pos >= end;
    this._markDayStart(childId);
    var travel = needLap ? this._startNext(childId) : null;
    var from = p.pos, value = rint(this.random, 1, 6);
    this._found = 0;
    var path = this._advance(childId, value, true);
    this._logItem(childId, 'use', 'beluga', 1, '小白鯨', '第 ' + from + ' → ' + p.pos + ' 格');
    var event = this._afterMove(childId);
    this.save();
    return { die: 'beluga', value: value, from: from, path: path, event: event, found: this._found, lap: needLap, travel: travel, ridesLeft: this.belugaRidesLeft(childId) };
  };
  /** 潛水艇（寶物）：只能在水島、已經下潛（第 25 格以後）時用，開到第 25～99 格；不能跳過還沒完成的關卡；每天次數依家長設定 */
  var SUB_FROM = 25;
  Store.prototype.useSubmarine = function (childId, n) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (p.pendingRoll) throw new Error('先完成上一次擲骰');
    if (p.island !== 'water') throw new Error('潛水艇只能在水島使用');
    this._requireNoWaterTask(childId);
    var tiles = this.getBoard(childId).tiles, end = tiles.length - 1;
    if (p.pos < SUB_FROM) throw new Error('要先潛到海裡（第 ' + SUB_FROM + ' 格以後）才能開潛水艇');
    n = Math.floor(Number(n));
    if (!(n >= SUB_FROM && n < end)) throw new Error('潛水艇只能開到第 ' + SUB_FROM + '～' + (end - 1) + ' 格');
    if (n === p.pos) throw new Error('你已經在這一格了');
    if (!(p.bag.submarine > 0)) throw new Error('背包裡沒有潛水艇');
    if (!this.getItemLimitsToday(childId).sub) throw new Error('潛水艇每天只能用 ' + this.getLimits(childId).sub + ' 次，明天再用！');
    var gate = this.waterGate(childId);
    if (gate > 0 && n > gate) throw new Error('第 ' + gate + ' 格的關卡還沒完成，潛水艇最遠只能到第 ' + gate + ' 格');
    this._markDayStart(childId);
    var from = p.pos;
    p.bag.submarine--;
    p.pos = n; p.tileId = tiles[n].id;
    if (n > p.maxReached) p.maxReached = n;
    this._logItem(childId, 'use', 'submarine', 1, '背包', '第 ' + from + ' → ' + n + ' 格');
    this._found = this._collectAt(childId, [n]);
    var event = this._resolveTile(childId, 0);
    this.save();
    return { die: 'submarine', value: 0, from: from, path: [n], event: event, found: this._found };
  };
  /** 能源主塔：技師已經主動求助過（只出現一次） */
  Store.prototype.markTowerIntro = function (childId) {
    var p = this.getPlayer(childId);
    if (p.towerIntro) return;
    p.towerIntro = true;
    this.save();
  };
  /** 好運金牌：啟用後，下一次停在寶箱格或機會格時效果發生 2 次 */
  Store.prototype.activateMedal = function (childId) {
    if (!this.getChild(childId)) throw new Error('找不到孩子');
    var p = this.getPlayer(childId);
    if (p.medalArmed) throw new Error('好運金牌已經啟用了');
    if (!(p.bag.luckyMedal > 0)) throw new Error('背包裡沒有好運金牌');
    p.bag.luckyMedal--;
    p.medalArmed = true;
    this._logItem(childId, 'use', 'luckyMedal', 1, '背包', '已啟用');
    this.save();
  };
  /** 再來 3 次：今天額外 +3 次擲骰、+3 次小遊戲（今天沒用完就失效，不跨日、不轉神祕寶箱） */
  Store.prototype.activateBonusPlay = function (childId) {
    this._requirePlay(childId);
    var p = this.getPlayer(childId);
    if (!(p.bag.bonusPlay > 0)) throw new Error('背包裡沒有「再來 3 次」');
    p.bag.bonusPlay--;
    this.data.adventure.bonusQuota.push({ id: uid(), childId: childId, date: this.today(), rolls: 3, games: 3, ts: this.now().getTime() });
    this._logItem(childId, 'use', 'bonusPlay', 1, '背包', '今天 +3 擲骰、+3 小遊戲');
    this.save();
    return this.getBonusQuota(childId);
  };

  var api = { XMAS_CARD: XMAS_CARD, xmasYear: xmasYear, XMAS_RULES: XMAS_RULES, xmasActive: xmasActive, xmasBigDay: xmasBigDay, XMAS_GIFTS: XMAS_GIFTS, xmasHit: xmasHit, BIZ: BIZ, FOOD: FOOD, RESTO_DAY: RESTO_DAY, restoOn: restoOn, CLIMB_STARS: CLIMB_STARS, REPLAY: REPLAY, REPLAY_STARS: REPLAY_STARS, REPLAY_COINS: REPLAY_COINS, SPECIALS: SPECIALS, SPECIAL_GIVE: SPECIAL_GIVE, SPECIAL_MAX: SPECIAL_MAX, FIVE_TITLE: FIVE_TITLE, PILOT_ISLANDS: PILOT_ISLANDS, PILOT_OVERTIME: PILOT_OVERTIME, EARTH_BEST: EARTH_BEST, BOOK: BOOK, TRIP: TRIP, JOB: JOB, BOARD_ART: BOARD_ART, COOK: COOK, RESTO: RESTO, DECO: DECO, COIN_RATE: COIN_RATE, SHOP_LIST: SHOPLIST, CARD_TEXT: CARD_TEXT, LEAF_GAME: LEAF_GAME, LEAF_MAX_FOUND: LEAF_MAX_FOUND, leafStars: leafStars, minigameOf: minigameOf, STORIES: STORIES, storiesOf: storiesOf, FLIGHT_STARS: FLIGHT_STARS, flightStars: flightStars, EARTH_GAMES: EARTH_GAMES, quickKingStars: quickKingStars, GOLD_GAME_STARS: GOLD_GAME_STARS, GOLD_GAMES: GOLD_GAMES, goldGameStars: goldGameStars, WOOD_GAMES: WOOD_GAMES, WOOD_KING: WOOD_KING, woodKingStars: woodKingStars, treehouseTier: treehouseTier, treehouseStars: treehouseStars, LAVA_STARS: LAVA_STARS, LAVA_ACH: LAVA_ACH, MEAL_RULES: MEAL_RULES, MEAL_GAME: MEAL_GAME, pickMealRounds: pickMealRounds, STORY_STARS: STORY_STARS, ISLAND_ORDER: ISLAND_ORDER, registerBoard: registerBoard, buildWood: buildWood, WOOD_OPEN: WOOD_OPEN, buildWater: buildWater, WATER_OPEN: WATER_OPEN, WATER_TRIAL: waterTrial, waterOn: waterOn, WATER_TYPES: WATER_TYPES, FIRE_TYPES: FIRE_TYPES, FIRE_OPEN: FIRE_OPEN, fireOn: fireOn, FIRE_TRIAL: fireTrial, buildFire: buildFire, EARTH_OPEN: EARTH_OPEN, earthOn: earthOn, EARTH_TRIAL: earthTrial, EARTH_TYPES: EARTH_TYPES, buildEarth: buildEarth, HAZARD_BACK: HAZARD_BACK, SHARK_PASS: SHARK_PASS, SHARK_SHIELD_STARS: SHARK_SHIELD_STARS, SHARK_PAY_STARS: SHARK_PAY_STARS, FISH_GAME: FISH_GAME, fishStars: fishStars, nextIsland: nextIsland, ACHIEVEMENTS: ACHIEVEMENTS, GOLD_CLEAR_STARS: GOLD_CLEAR_STARS, buildGold: buildGold, WORLD: WORLD, OPEN_REGIONS: OPEN_REGIONS, REGION02_TILES: REGION02.tiles, REGION03_TILES: REGION03.tiles, REGION04_TILES: REGION04.tiles, MAGNET_RANGE: MAGNET_RANGE, MOVE_DAILY_LIMIT: MOVE_DAILY_LIMIT, DOOR_DAILY_LIMIT: DOOR_DAILY_LIMIT, OVERFLOW_CHEST_DAILY: OVERFLOW_CHEST_DAILY, MILESTONE_KEY: MILESTONE_KEY, MILESTONE_CHEST: MILESTONE_CHEST, BLESSINGS: BLESSINGS, BLESSING_MAX_QTY: BLESSING_MAX_QTY, LUCKY_STAR: LUCKY_STAR, MYSTERY_POOL: MYSTERY_POOL, BELUGA_FEED: BELUGA_FEED, EXTRA_GAMES: EXTRA_GAMES, TREASURES: TREASURES, TREASURE_WEEKLY_LIMIT: TREASURE_WEEKLY_LIMIT, TREASURE_HOLD_LIMIT: TREASURE_HOLD_LIMIT, MINIGAME_MAX_STARS: MINIGAME_MAX_STARS, MINIGAME_RATE: MINIGAME_RATE, minigameStars: minigameStars, MINIGAME_SECONDS: MINIGAME_SECONDS, DAILY_MINIGAME_LIMIT: DAILY_MINIGAME_LIMIT, REGIONS: REGIONS, SHOP: SHOP, FATE_CARDS: FATE_CARDS, CHARACTERS: CHARACTERS, DEFAULT_CHARACTER: DEFAULT_CHARACTER, BOARDS: BOARDS, DAILY_DICE_LIMIT: DAILY_DICE_LIMIT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CGPGame = api;
})(typeof self !== 'undefined' ? self : this);
