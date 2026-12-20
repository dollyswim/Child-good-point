/* 親子集點 — 土島萊莫的超市（第 50、55 格；2026-12-07 家長規格，先做試玩 #market-test，不寫存檔）
 * 第 50 格：開場（陸龜奶奶問雞蛋）→ 1 亂糟糟找東西（記真實秒數、翻了幾次貨架）→ 2 分類放進 5 區 → 3 掛區域標籤＋貼商品小標籤 → 結尾 ⭐3
 * 第 55 格：4 貨箱上架（10 樣）→ 5 狐獴小弟放錯（牛奶、肥皂），拖回原本的家 → 6 再找一次，兩次真實數字並排 → 結尾、得到「萊莫的小板板」
 * 不設生命值、倒數、扣星；放錯只給提示、可以重來。拖曳或「點商品、再點位置」都可以（家長 12-07）。
 * 區域標籤是平貼在木牌上的標籤卡（圖案＋文字＋顏色，不只靠顏色）。背景、商品、客人都是家長 12-07 交件的正式圖（images/earth/market/，不放 SHELL）。
 * app.js 呼叫 CGPMarket(A) 時把共用工具傳進來（A）。 */
(function () {
  'use strict';

  window.CGPMarket = function (A) {
    var toast = A.toast, h = A.h, talkSeq = A.talkSeq;
    var M = 'images/earth/market/';
    // box 抱貨物箱／wave 揮手／surprised 驚訝／list 看清單／confused 困惑（拿著麵包）／awkward 尷尬（2026-12-08 補）
    var LEMO_HAS = { box: 1, wave: 1, surprised: 1, list: 1, confused: 1, awkward: 1 };
    function lemoImg(k) { return 'images/earth/npc/lemo_' + (LEMO_HAS[k] ? k : 'list') + '.webp'; }
    function lemo(k) { return { who: '萊莫', img: lemoImg(k) }; }
    function lemoS(k) { return { who: '萊莫', img: lemoImg(k) }; }   // 小頭像：要看貨架時用（大圖會擋住場景）
    var TORT = { who: '陸龜奶奶', img: M + 'guest_tortoise_ask.webp' }, TORT_OK = { who: '陸龜奶奶', img: M + 'guest_tortoise_thanks.webp' };
    var MEER = { who: '狐獴小弟', img: M + 'guest_meerkat_ask.webp' }, MEER_OK = { who: '狐獴小弟', img: M + 'guest_meerkat_thanks.webp' };
    var NINI = { who: '尼尼', img: 'images/earth/npc/nini_happy.webp' }, NAR = { who: '', img: '' };
    function me(child) { return { who: child ? child.name : '我', img: child && A.kidImg ? A.kidImg(child) : '', me: true }; }
    function L(w, text, extra) { return Object.assign({}, w, { text: text }, extra || {}); }

    /** 5 區：box＝可以點／放的範圍（場景百分比 x,y,w,h）；sign＝木牌中心（平貼標籤卡）；place＝整理前的家具名稱；rep＝標籤卡上的圖案 */
    var ZONES = [
      { id: 'cold', name: '冷藏區', place: '冰箱', color: '#3d9be0', rep: 'milk', box: [10, 13, 28, 31], sign: [25, 15.5],
        hint: function (n) { return n + '要放冰冰的地方喔！'; } },
      { id: 'grain', name: '穀物麵包區', place: '右上的木架', color: '#d08a1e', rep: 'toast', box: [62, 16, 30, 31], sign: [78, 17],
        hint: function (n) { return n + '是穀物和麵包，要放在麵包架上喔！'; } },
      { id: 'veg', name: '蔬菜區', place: '木箱', color: '#4aa83a', rep: 'carrot', box: [11, 38, 40, 24], sign: [31, 41],
        hint: function (n) { return n + '是蔬菜，要放進蔬菜木箱喔！'; } },
      { id: 'fruit', name: '水果區', place: '籃子', color: '#e8622c', rep: 'apple', box: [53, 44, 38, 25], sign: [73, 47],
        hint: function (n) { return n + '是水果，找找水果籃！'; } },
      { id: 'home', name: '生活用品區', place: '左下的木架', color: '#8a5cc9', rep: 'tissue', box: [12, 61, 38, 28], sign: [33, 66],
        hint: function (n) { return n + '不是吃的，是生活用品喔！'; } }
    ];
    /** 16 樣商品（p＝價格，元（家長 12-12 定價；2026-12-20 金流定案 ×3，COIN_ECONOMY_PLAN 第三節）；結帳、之後餐廳買菜共用）：s＝總覽上的寬度（場景寬 %）；slot＝固定的家（那區的第幾格：2 層 × 3 格，0～2 上層、3～5 下層；總覽位置查 OVER） */
    var QUICK = { need: null };   // 2026-12-19 快手補貨：自動測試讀現在客人要的東西
    var ITEMS = [
      { id: 'milk', name: '牛奶', zone: 'cold', s: 7, slot: 0, p: 9 },
      { id: 'egg', name: '雞蛋', zone: 'cold', s: 4.5, slot: 1, p: 18 },
      { id: 'chicken', name: '雞肉', zone: 'cold', s: 8, slot: 3, p: 21 },
      { id: 'carrot', name: '紅蘿蔔', zone: 'veg', s: 9, slot: 0, p: 6 },
      { id: 'potato', name: '馬鈴薯', zone: 'veg', s: 8, slot: 1, p: 6 },
      { id: 'tomato', name: '番茄', zone: 'veg', s: 8, slot: 2, p: 9 },
      { id: 'broccoli', name: '花椰菜', zone: 'veg', s: 9, slot: 3, p: 12 },
      { id: 'mushroom', name: '蘑菇', zone: 'veg', s: 8, slot: 4, p: 9 },
      { id: 'apple', name: '蘋果', zone: 'fruit', s: 8, slot: 0, p: 9 },
      { id: 'banana', name: '香蕉', zone: 'fruit', s: 9, slot: 1, p: 12 },
      { id: 'orange', name: '橘子', zone: 'fruit', s: 8, slot: 2, p: 12 },
      { id: 'rice', name: '白米', zone: 'grain', s: 9, slot: 0, p: 21 },
      { id: 'toast', name: '吐司', zone: 'grain', s: 10, slot: 1, p: 15 },
      { id: 'tissue', name: '衛生紙', zone: 'home', s: 10, slot: 0, p: 18 },
      { id: 'soap', name: '肥皂', zone: 'home', s: 8, slot: 1, p: 12 },
      { id: 'toothpaste', name: '牙膏', zone: 'home', s: 9, slot: 2, p: 15 }
    ];
    /**
     * 正面特寫正式圖（家長 12-07 交件，1080×1340，不放 SHELL）：sign＝木牌中心；cols＝3 格的 x；rows＝兩層商品底部的 y；lab＝兩層小標籤的 y；w＝商品寬（%）
     * 冷藏櫃用中間、下面兩格（上面那格太矮）；圖沒有的區用程式畫的貨架
     */
    var ZOOM = {
      cold: { sign: [50, 13], cols: [29, 50.5, 72], rows: [60.5, 77.2], lab: [63, 79.6], w: 17 },
      veg: { sign: [50, 25.2], cols: [24.6, 50, 75.4], rows: [56, 78.5], lab: [61.5, 84], w: 19 },
      fruit: { sign: [50, 17], cols: [24.6, 50, 75.4], rows: [52.5, 76.5], lab: [57.5, 81.5], w: 19 },
      grain: { sign: [50, 17], cols: [25, 50, 75], rows: [64, 81.5], lab: [66.5, 84.2], w: 18 },
      home: { sign: [50, 20.5], cols: [26, 50, 74], rows: [64.5, 82.5], lab: [67, 85], w: 18 }
    };
    /** 總覽上每區 6 格的位置：[x, y, 縮放]（底部中心，場景百分比；格號同特寫貨架）。12-07 依背景圖的層板、木箱、籃子逐格量過（冷藏櫃 12-07 換成家長的三層新圖 market_bg2，對位用家長手畫的紅線（下面櫃板上緣：底部盡量在內側，右邊超出不超過商品寬 1/5）和藍線（上面櫃板下緣：頂端完全不能超過），依商品圖實際外框算位置與縮放；上層雞蛋、中層牛奶、下層雞肉（家長畫的黃圈），看起來放進去、不會掉出來）：東西底部坐在板面上，層板間距小的區（冷藏櫃、麵包架、用品架）縮小，不懸空、不超出板子；蔬菜、水果家長 12-07 選縮 0.75（跟其他區比例一致）；用品架家長 12-07 選「商品放最上層」（中下層看起來會浮在半空），6 格都在最上層，左邊 3 格不會被區域標籤蓋住 */
    var OVER = {
      cold: [[22.15, 30.04, 0.51], [21.6, 25.81, 0.51], [31.5, 25.6, 0.48], [22.5, 35.3, 0.73], [26, 33.65, 0.73], [31.5, 31.28, 0.63]],
      veg: [[25, 53.3, 0.75], [32.5, 49.5, 0.75], [40, 46.5, 0.75], [31, 59, 0.75], [38, 55, 0.75], [45, 51.5, 0.75]],
      fruit: [[64.5, 56, 0.75], [70.5, 58.5, 0.75], [76.5, 61, 0.75], [60, 61, 0.75], [65.5, 64, 0.75], [71, 66.5, 0.75]],
      grain: [[67, 26.2, 0.8], [73.5, 28.8, 0.8], [80, 31.4, 0.8], [67, 31.2, 0.8], [73.5, 33.8, 0.8], [80, 36.4, 0.8]],
      home: [[21.5, 76.5, 0.7], [27, 74.6, 0.7], [32.5, 72.7, 0.7], [23.5, 77.4, 0.7], [29, 75.5, 0.7], [34.5, 73.6, 0.7]]
    };
    var FIND = ['carrot', 'milk', 'toothpaste'];   // 第 1、6 階段要找的 3 樣
    var FIRST = ['carrot', 'apple', 'milk', 'egg', 'toast', 'toothpaste'];   // 第 50 格：整理前亂放、分類、貼標籤的 6 樣
    var BOX = ['potato', 'tomato', 'broccoli', 'mushroom', 'banana', 'orange', 'chicken', 'rice', 'tissue', 'soap'];   // 第 55 格貨箱 10 樣
    /**
     * 整理前：16 樣全部亂放在別區（家長 12-07 選 B，再要求「更亂」：東倒西歪、卡在兩格中間、掉在地上、一格疊 2～3 樣）。
     * zone／slot＝算在哪一區（找東西時點哪一區看得到）；r＝歪斜角度（±90 是躺平）；
     * at＝總覽上另外指定的位置 [x, y, 縮放]（沒有就用 OVER 那一格）；cu＝特寫裡另外指定的位置 [x, y]（地上 y≈98）；z＝5 疊在別的商品上面。
     * 雞蛋和牙膏擠在同一個籃子（開場「在牙膏旁邊找到雞蛋」）。
     */
    var MESS = {
      toast: { zone: 'cold', slot: 3, r: 18, at: [23.8, 35.3, 0.5], cu: [34, 77.2] },   // 吐司歪倒在冰箱下層
      banana: { zone: 'cold', slot: 2, r: -24, at: [31.6, 25.7, 0.45], cu: [70, 60.5], z: 5 },   // 香蕉歪靠在右門中層
      soap: { zone: 'cold', slot: 3, r: 18, at: [19.5, 44.8, 0.7], cu: [40, 98], z: 5 },   // 肥皂掉在冰箱前面的地上
      tissue: { zone: 'veg', slot: 0, r: -24, at: [25, 53.3, 0.7] },
      rice: { zone: 'veg', slot: 0, r: 22, at: [26.6, 50.8, 0.65], cu: [30, 47], z: 5 },   // 白米疊在衛生紙上
      apple: { zone: 'veg', slot: 1, r: 0, at: [35.3, 50.8, 0.7], cu: [62.7, 56] },   // 蘋果卡在兩個木箱中間
      orange: { zone: 'veg', slot: 3, r: 0, at: [20, 61.5, 0.7], cu: [22, 98], z: 5 },   // 橘子滾到地上
      egg: { zone: 'fruit', slot: 0, r: 25 },
      toothpaste: { zone: 'fruit', slot: 0, r: -70, at: [66.6, 54.4, 0.7], cu: [46, 50], z: 5 },   // 牙膏疊在雞蛋旁邊
      potato: { zone: 'fruit', slot: 3, r: 15, at: [62.8, 62.6, 0.75], cu: [37.3, 76.5] },   // 馬鈴薯卡在兩個籃子中間
      carrot: { zone: 'grain', slot: 3, r: 85, at: [76, 41.4, 0.75], cu: [44, 85], z: 5 },   // 紅蘿蔔躺在麵包架最下層的角落
      broccoli: { zone: 'grain', slot: 1, r: -75 },   // 花椰菜倒在上層
      chicken: { zone: 'grain', slot: 5, r: 28, at: [80.5, 37.8, 0.8] },   // 雞肉快滑出中層
      milk: { zone: 'home', slot: 0, r: 88 },   // 牛奶倒在最上層
      mushroom: { zone: 'home', slot: 0, r: 30, at: [23.6, 74.6, 0.65], cu: [31, 55], z: 5 },   // 蘑菇疊在牛奶上
      tomato: { zone: 'home', slot: 2, r: 0, at: [46, 86, 0.75], cu: [42, 98], z: 5 }   // 番茄滾到地上
    };
    /** 狐獴小弟放錯的地方 */
    var WRONG = { milk: { zone: 'fruit', slot: 3, r: 8 }, soap: { zone: 'grain', slot: 4, r: -6 } };
    function zoneOf(id) { return ZONES.filter(function (z) { return z.id === id; })[0]; }
    function itemOf(id) { return ITEMS.filter(function (it) { return it.id === id; })[0]; }
    function img(id) { return M + 'item_' + id + '.webp'; }
    function pic(id) { return '<img src="' + h(img(id)) + '" alt="" draggable="false">'; }
    function card(z) { return '<span class="mk-card" style="--c:' + z.color + '">' + pic(z.rep) + '<b>' + z.name + '</b></span>'; }
    function chip(it, price) { return '<span class="mk-chip" style="--c:' + zoneOf(it.zone).color + '">' + pic(it.id) + '<i>' + it.name + '</i>' + (price ? '<b class="mk-price">' + it.p + '元</b>' : '') + '</span>'; }   // price：貨架上的小標籤加價格（家長 12-12）

    // 萊莫的小板板（2026-12-08 家長提供正式圖 lemo_board：左邊手繪小圖、右邊空白，3 句話由程式寫在右邊）
    var BOARD = ['發現自己分心時，<br>想想原本要做的事。', '東西都有<br>自己的家。', '使用圖案和<br>文字標籤。'], BOARD_Y = [30.1, 47.4, 63.8];   // <br> 讓斷行在詞中間不會怪怪的；2026-12-09 換加長板子後重新對齊
    // 2026-12-08 第 3 批：第 65 格給第二塊小板板（家長選：沿用同一張圖，寫原稿日記第 4～6 頁）
    var BOARD2 = ['製作<br>提醒清單。', '記錄已經<br>完成的進度。', '最後再<br>檢查一次。'];
    /**
     * 2026-12-08 家長：小板板改成「萊莫和玩家一起完成」——萊莫一格一格把圖畫出來，玩家把字卡拼到對應的格子（用原圖 lemo_board 改）。
     * DOODLE＝每格手繪圖在原圖上的範圍（左、上、寬、高，%）；SLOT＝字卡要放的空白處（上、下 %，左右同 .mk-board span）。
     * 小板板（二）用配合第 4～6 頁的新圖 lemo_board2（2026-12-09 到圖；木框、虛線、三格位置和第一塊疊起來一樣，DOODLE／SLOT 共用）。
     */
    // 2026-12-09 家長：換成往下加長的板子 lemo_board_long／lemo_board2_long（720×1280，兩塊版面一樣）：上面 3 格＋第 4 格（左邊「我的提醒」畫畫、右邊放孩子選的角色）
    var DOODLE = [[10, 22, 25.5, 16], [10.5, 40.2, 25.5, 14.2], [10.5, 57, 24.5, 13.2]], SLOT = [[22, 38.4], [40.4, 54.6], [56.9, 71]];
    var NOTE = [10, 73, 55, 16.5], CBOX = [66, 72, 24, 18];   // 第 4 格：畫畫區、角色區（左、上、寬、高 %）
    function boardSrc(n) { return M + (n === 2 ? 'lemo_board2_long' : 'lemo_board_long') + '.webp'; }
    var BOARD_HINT = ['這格畫的是蝴蝶讓人分心，再想起原本要做的事喔！', '這格畫的是東西放回自己的家喔！', '這格畫的是貼了圖案的標籤喔！'];
    var BOARD2_HINT = ['這格畫的是想到要先寫一張清單喔！', '這格畫的是做好的打勾、還沒做的空著喔！', '這格畫的是用放大鏡，對著清單再看一次喔！'];
    var BOARD2_PUZZLE = true;   // 2026-12-09 lemo_board2 到圖，第 65 格也改成拼字卡
    function boardHtml(n) {
      var lines = n === 2 ? BOARD2 : BOARD, name = n === 2 ? '萊莫的小板板（二）' : '萊莫的小板板';
      return '<div class="mk-board" role="img" aria-label="' + name + '：' + lines.join('').replace(/<br>/g, '') + '"><img src="' + h(boardSrc(n)) + '" alt="" draggable="false">' +
        lines.map(function (t, i) { return '<span style="top:' + BOARD_Y[i] + '%">' + t + '</span>'; }).join('') + '</div>';
    }
    /** 第 65 格購物清單：小莉、量詞、清單規則（規則在 game.js 的 SHOP_LIST，和單元測試同一套） */
    var SL = A.SHOP_LIST;
    var XIAOLI = { who: '小莉（電話）', img: 'images/earth/npc/xiaoli_talk.webp' };
    var UNIT = { carrot: '根', potato: '顆', tomato: '顆', egg: '顆', milk: '盒', chicken: '盒', broccoli: '顆', apple: '顆', toast: '條', soap: '塊', banana: '根', orange: '顆', mushroom: '朵', rice: '包', tissue: '包', toothpaste: '條' };
    var NUM = ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九'];
    function orderText() {
      var o = SL.ORDER.map(function (r) { return NUM[r.need] + UNIT[r.id] + itemOf(r.id).name; });
      return '我需要' + o.slice(0, -1).join('、') + '，還有' + o[o.length - 1] + '。';
    }
    var CSS = [
      '#market{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#5a3424;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none;touch-action:none}',
      '#market .mk-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px;color:#ffe9cf}',
      '#market .mk-top h2{flex:1;margin:0;font-size:19px}',
      '#market .mk-top .mk-step{font-size:13px;padding:3px 10px;border-radius:12px;background:#ffffff22}',
      '#market .mk-top .mk-exit{padding:4px 12px;font-size:14px}',
      // 背景 1080×1340：場景固定這個比例，百分比座標才會對準貨架；字和標籤用 --u（場景寬 1%）跟著縮放
      '#market .mk-stage{position:relative;flex:none;align-self:center;aspect-ratio:1080/1340;width:min(calc(100% - 16px),calc((100dvh - 320px) * .806));border-radius:18px;overflow:hidden;background:#e9c9a0 url(images/earth/market/market_bg2.webp) center/100% 100% no-repeat}',
      '#market .mk-zone{position:absolute;z-index:2;border:none;background:none;padding:0;border-radius:12px;font:inherit}',
      '#market.drop .mk-zone{outline:2px dashed #ffffffb0;outline-offset:-2px;background:#ffffff14}',
      '#market .mk-zone.hot{background:#ffd23f44;outline:3px solid #ffd23f}',
      '#market .mk-zone.pickme{animation:mkWant 1s ease-in-out infinite alternate}',
      /* 前景圖層（家長 12-07 選方案 3）：從背景裁出的木箱、層板前緣和冰箱玻璃門，透明 webp。
         疊放順序：區域按鈕 2 → 後排商品 3 → 後排前緣 4 → 前排商品 5 → 前排前緣＋冰箱門 6 → 區域標籤 7 → 放錯的商品、狐獴 8 → 特寫 9 */
      '#market .mk-fg{position:absolute;inset:0;pointer-events:none;background:center/100% 100% no-repeat}',
      '#market .mk-fg.back{z-index:4;background-image:url(' + M + 'market_fg3_back.webp)}#market .mk-fg.front{z-index:6;background-image:url(' + M + 'market_fg3_front.webp)}',
      '#market .mk-it{position:absolute;z-index:var(--z,3);transform:translate(-50%,-88%) rotate(var(--r,0deg));pointer-events:none;transition:left .7s ease-in-out,top .7s ease-in-out,width .7s ease-in-out,transform .4s}',
      '#market .mk-it img,#market .mk-tray img,.mk-float img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}',
      '#market .mk-it img{filter:drop-shadow(0 2px 2px #0005)}',
      '#market .mk-it.new{animation:mkPop .45s ease-out}',
      '#market .mk-it.found{filter:drop-shadow(0 0 6px #fff36b) drop-shadow(0 0 3px #fff)}',
      '#market .mk-it[data-drag]{pointer-events:auto;touch-action:none}',
      '#market .mk-it.wrong{z-index:8}',   /* 放錯的商品浮在小標籤上面，孩子才看得到、拖得到 */
      '#market .mk-it.pick{outline:3px solid #ffd23f;border-radius:10px}',
      '#market .mk-it.placed{animation:mkPlace .4s ease-out}',
      '#market .mk-it.hint{outline:3px solid #ffd23f;outline-offset:2px;border-radius:10px;background:#ffd23f55;animation:mkBlink .5s ease-in-out infinite alternate}',
      // 第 55 格放錯了：商品都能點來放大看（手上拿著商品時不擋住點貨架）
      '#market.peek .mk-it{pointer-events:auto}#market.peek:has(.mk-it.pick) .mk-it:not([data-drag]){pointer-events:none}',
      '#market .mk-peek{position:absolute;z-index:9;left:0;right:0;margin:0 auto;top:3%;display:flex;align-items:center;gap:10px;width:max-content;max-width:88%;padding:8px 14px 8px 8px;border-radius:16px;background:#fffdf6;border:3px solid #7bb35a;box-shadow:0 4px 12px #0006;pointer-events:none;animation:mkPop .3s ease-out}',
      '#market .mk-peek.no{border-color:#e8862f}#market .mk-peek img{width:76px;height:76px;object-fit:contain}',
      '#market .mk-peek b{display:block;font-size:18px}#market .mk-peek span{font-size:14px}#market .mk-peek.ok span{color:#3c6a26}#market .mk-peek.no span{color:#9a3a22}',
      '#market .mk-hintbar{display:flex;justify-content:center;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px)}',
      // 標籤只在貼標籤的時候能點，平常不擋住點貨架、放商品
      '#market .mk-sign,#market .mk-lslot{pointer-events:none}#market.signs .mk-sign:not(.done),#market.chips .mk-lslot:not(.done){pointer-events:auto}',
      '#market .mk-sign{position:absolute;z-index:7;transform:translate(-50%,-50%);width:calc(var(--u) * 19);height:calc(var(--u) * 9);border:2px dashed transparent;border-radius:8px;display:flex;align-items:center;justify-content:center;padding:0}',
      '#market.signs .mk-sign:not(.done){border-color:#fff;background:#ffffff40;animation:mkWant 1s ease-in-out infinite alternate}',
      '#market .mk-sign.hot{background:#ffd23f66 !important}',
      '#market .mk-card{display:inline-flex;align-items:center;gap:calc(var(--u) * 1);padding:calc(var(--u) * .8) calc(var(--u) * 1.4);border-radius:calc(var(--u) * 2);background:#fffdf6;border:calc(var(--u) * .8) solid var(--c);color:var(--c);box-shadow:0 1px 3px #0005;white-space:nowrap}',
      '#market .mk-card img{width:calc(var(--u) * 5);height:calc(var(--u) * 5);object-fit:contain}',
      '#market .mk-card b{font-size:calc(var(--u) * 3);line-height:1.1;color:#3a2a1e;border-bottom:calc(var(--u) * .7) solid var(--c)}',
      '#market .mk-sign .mk-card{animation:mkPop .45s ease-out}',
      // 2026-12-07 家長選「先 D 再 C」：點一區切到正面特寫貨架（先由程式畫木板、格子；正式圖 zoom_*.webp 來了再換）
      '#market .mk-cu{position:absolute;inset:0;z-index:9;background:linear-gradient(#cf8058 0 82%,#b8673f 82% 83%,#e8c391 83%);animation:mkZoom .25s ease-out}',
      '#market .cu-sign{position:absolute;top:4%;left:50%;transform:translateX(-50%);width:64%;height:11%;border-radius:calc(var(--u) * 2);background:#d6a06a;border:calc(var(--u) * .9) solid #8f5a32;box-shadow:0 3px 0 #0003;display:flex;align-items:center;justify-content:center}',
      '#market .cu-sign::before,#market .cu-sign::after{content:"";position:absolute;bottom:100%;width:calc(var(--u) * .8);height:calc(var(--u) * 5);background:#e9d9c0}#market .cu-sign::before{left:18%}#market .cu-sign::after{right:18%}',
      '#market .cu-sign .mk-card{transform:scale(1.55)}',
      '#market .cu-shelf{position:absolute;left:5%;right:5%;top:19%;bottom:19%;display:flex;flex-direction:column;gap:calc(var(--u) * 6);padding:calc(var(--u) * 2) calc(var(--u) * 2) calc(var(--u) * 5);border-radius:calc(var(--u) * 2.5);background:#c98d55;border:calc(var(--u) * 1.6) solid #9a6236;box-shadow:0 4px 0 #0003}',
      '#market .cu-row{flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:calc(var(--u) * 2);padding:0 calc(var(--u) * 1.5);background:#e5b884;border-bottom:calc(var(--u) * 2.6) solid #9a6236;border-radius:calc(var(--u) * 1) calc(var(--u) * 1) 0 0}',
      '#market .cu-slot{position:relative;display:flex;align-items:flex-end;justify-content:center}',
      '#market .cu-it{position:relative;z-index:1;width:84%;aspect-ratio:1;margin-bottom:calc(var(--u) * 2);border:none;background:none;padding:0;font:inherit}',
      '#market .cu-it img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 3px 3px #0005);pointer-events:none}',
      '#market .cu-it.got img{filter:drop-shadow(0 0 7px #fff36b) drop-shadow(0 0 3px #fff)}',
      // 2026-12-12 家長：找東西時找到的商品從貨架上消失（亮一下、變大、淡掉），比較清楚還剩哪些
      '#market .cu-it.got{pointer-events:none;animation:mkGone .7s ease-in forwards}#market .cu-it.gone{visibility:hidden;pointer-events:none}',
      '@keyframes mkGone{0%{transform:scale(1);opacity:1}35%{transform:scale(1.18);opacity:1}100%{transform:scale(.6) translateY(-30%);opacity:0}}',
      '#market .mk-it.gone{opacity:0;transition:opacity .6s}',
      '#market .cu-it.enough img{opacity:.35;filter:grayscale(.5)}',
      '#market .mk-fly{position:fixed;z-index:90;pointer-events:none;transition:left .55s cubic-bezier(.4,-.3,.6,1),top .55s cubic-bezier(.4,-.4,.7,1),width .55s,opacity .2s .5s}',
      '#market .mk-fly img{width:100%;display:block;filter:drop-shadow(0 3px 3px #0005)}',
      '#market .cu-lab{position:absolute;z-index:3;left:50%;bottom:0;transform:translate(-50%,72%)}',
      '#market .mk-cu .mk-chip{animation:mkPop .4s ease-out;border-width:calc(var(--u) * .7)}',
      '#market .mk-cu .mk-chip i{font-size:calc(var(--u) * 4.4)}#market .mk-cu .mk-chip img{width:calc(var(--u) * 5.5);height:calc(var(--u) * 5.5)}',
      '#market .mk-cu .mk-lslot{display:block;width:calc(var(--u) * 19);height:calc(var(--u) * 7.5);border:2px dashed #fff;border-radius:calc(var(--u) * 2);background:#ffffff66;animation:mkWant 1s ease-in-out infinite alternate;pointer-events:auto}',
      '#market .mk-cu .mk-lslot.hot{background:#ffd23f99}',
      '#market .mk-cu.pic{background:#cf8058 center/100% 100% no-repeat}',
      '#market .mk-cu.pic .cu-it{position:absolute;margin:0;transform:translate(-50%,-100%)}',
      '#market .mk-cu.pic .cu-lab{position:absolute;bottom:auto;transform:translate(-50%,-50%)}',
      '#market .cu-sign2{position:absolute;z-index:2;transform:translate(-50%,-50%)}#market .cu-sign2 .mk-card{transform:scale(1.55)}',
      '#market .cu-back{position:absolute;right:3%;bottom:2%;min-height:0;padding:6px 14px;font-size:15px;box-shadow:0 2px 6px #0004}',
      /* 冷藏櫃：白色櫃子、淡藍冷光、玻璃層板 */
      '#market .cu-cold .cu-shelf{background:#f4f7f8;border-color:#fff;box-shadow:0 0 0 calc(var(--u) * .7) #b9c3c8,0 4px 0 #0003}',
      '#market .cu-cold .cu-row{background:linear-gradient(#e9fbff,#c9eef9);border-bottom-color:#a9dcef;box-shadow:inset 0 0 calc(var(--u) * 4) #8fd6f0}',
      /* 蔬菜木箱、水果籃：商品放進箱子／籃子裡，前板蓋住商品下半 */
      '#market .cu-veg .cu-row,#market .cu-fruit .cu-row{background:none;border-bottom-color:#8a5530}',
      '#market .cu-veg .cu-slot::after,#market .cu-fruit .cu-slot::after{content:"";position:absolute;z-index:2;left:2%;right:2%;bottom:0;height:34%;pointer-events:none}',
      '#market .cu-veg .cu-slot::after{background:repeating-linear-gradient(#c48a52 0 calc(var(--u) * 2.4),#a8713f calc(var(--u) * 2.4) calc(var(--u) * 2.9));border-radius:calc(var(--u) * 1);box-shadow:inset 0 0 0 calc(var(--u) * .6) #8a5530}',
      '#market .cu-fruit .cu-slot::after{background:repeating-linear-gradient(90deg,#d99d5b 0 calc(var(--u) * 1.3),#c3834a calc(var(--u) * 1.3) calc(var(--u) * 2.6));border-radius:calc(var(--u) * 1) calc(var(--u) * 1) 50% 50% / calc(var(--u) * 1) calc(var(--u) * 1) 70% 70%;box-shadow:inset 0 calc(var(--u) * .8) 0 #e8b57a}',
      '#market .cu-veg .cu-it,#market .cu-fruit .cu-it{margin-bottom:calc(var(--u) * 1)}',
      /* 生活用品架：側板帶一點淡紫色 */
      '#market .cu-home .cu-shelf{box-shadow:inset 0 0 0 calc(var(--u) * .9) #c9b2ea,0 4px 0 #0003}',
      '#market .mk-lslot.hot{background:#ffd23f88 !important}',
      '#market .mk-chip{display:inline-flex;align-items:center;gap:calc(var(--u) * .5);padding:calc(var(--u) * .3) calc(var(--u) * 1) calc(var(--u) * .3) calc(var(--u) * .4);border-radius:calc(var(--u) * 1.6);background:#fffdf6;border:calc(var(--u) * .5) solid var(--c);box-shadow:0 1px 2px #0005;white-space:nowrap}',
      '#market .mk-chip img{width:calc(var(--u) * 3.6);height:calc(var(--u) * 3.6);object-fit:contain}',
      '#market .mk-chip{position:relative}#market .mk-chip .mk-price{position:absolute;right:calc(var(--u) * -1.2);top:calc(var(--u) * -2.6);padding:calc(var(--u) * .2) calc(var(--u) * .8);border-radius:calc(var(--u) * 1.2);background:#ffd23f;color:#5a2f14;font-size:calc(var(--u) * 2.4);line-height:1.1;box-shadow:0 1px 2px #0005}',
      '#market .mk-chip i{font-style:normal;font-size:calc(var(--u) * 3);line-height:1;color:#3a2a1e}',
      '#market .mk-lslot .mk-chip{animation:mkPop .4s ease-out}',
      '#market .mk-guest{position:absolute;z-index:8;left:50%;top:70%;width:30%;transform:translate(-50%,-50%) scaleX(var(--fx,1));transition:left .9s ease-in-out,top .9s ease-in-out;pointer-events:none}',
      '#market .mk-guest.walk>img,#market .mk-guest.walk .held{animation:mkStep .3s ease-in-out infinite alternate}',
      '#market .mk-guest.bow{transform:translate(-50%,-50%) scaleX(var(--fx,1)) rotate(8deg) translateY(4%);transition:left .9s,top .9s,transform .3s}',
      '#market .mk-guest>img{width:100%;display:block}',
      '#market .mk-say{position:absolute;z-index:12;left:4%;right:4%;top:3%;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:16px;background:#fffdf6;box-shadow:0 4px 12px #0004;font-size:calc(var(--u) * 3.8);line-height:1.35;color:#4a2d1c;pointer-events:none;animation:mkSayIn .3s ease-out}',
      '#market .mk-say.low{top:auto;bottom:4%;left:30%;right:30%}',
      '#market .mk-say img{flex:none;width:calc(var(--u) * 13);height:calc(var(--u) * 13);object-fit:contain}',
      '#market .mk-say b{display:block;font-size:.85em;color:#b0582a}',
      '#market .mk-say.bye{opacity:0;transform:translateY(-8px);transition:opacity .35s,transform .35s}',
      '@keyframes mkSayIn{from{opacity:0;transform:translateY(-8px) scale(.95)}to{opacity:1;transform:none}}',
      '#market .mk-guest .held{position:absolute;left:73%;top:50%;width:26%;transform:translate(-50%,-80%)}',   /* 2026-12-08 放在狐獴的雙手上 */
      '#market .mk-guest .held.look img{animation:mkLook .7s ease-in-out}',
      '#market .mk-guest .held img{width:100%}',
      '#market .mk-tip{margin:6px 10px 0;padding:8px 12px;border-radius:14px;background:#fff8ec;min-height:42px;font-size:16px;line-height:1.35}',
      '#market .mk-tip.warn{background:#ffe2d6;color:#9a3a22}',
      '#market .mk-tray{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:8px;border-radius:16px;background:#8a5a3a;box-shadow:inset 0 3px 0 #ffffff33}',
      '#market .mk-tray>p{grid-column:1/-1;margin:0;color:#fff3df;font-size:13px;display:flex;align-items:center;gap:8px}',
      '#market .mk-tray>p img{width:44px;height:40px;flex:none}',
      '#market .mk-tray .ti{height:64px;border:none;border-radius:12px;background:#fff8ec;font:inherit;padding:3px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:#4a2d1c;touch-action:none;min-width:0}',
      '#market .mk-tray .ti img{height:42px}',
      '#market .mk-tray .ti small{font-size:11px;line-height:1.1}',
      '#market .mk-tray .ti.pick{outline:4px solid #ffd23f}',
      '#market .mk-tray .ti.used{visibility:hidden}',
      '#market .mk-tray.cards{grid-template-columns:repeat(3,1fr)}',
      '#market .mk-tray .ti .mk-chip i{font-size:16px}#market .mk-tray .ti .mk-chip img{width:24px;height:24px}#market .mk-tray .ti .mk-chip{padding:3px 8px 3px 4px;border-width:3px}',
      '#market .mk-tray.cards .ti{height:auto;padding:6px 2px;background:none}',
            '#market .mk-tray .box{grid-column:1/-1;height:110px;border:none;border-radius:14px;background:#fff8ec;font:inherit;display:flex;align-items:center;justify-content:center;gap:10px}',
      '#market .mk-tray .box img{width:96px;height:96px}',
      '#market .mk-list{display:flex;gap:8px;justify-content:center;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:8px;border-radius:16px;background:#fff8ec}',
      '#market .mk-list span{display:flex;flex-direction:column;align-items:center;font-size:13px;width:72px;position:relative}',
      '#market .mk-list span img{width:46px;height:46px;object-fit:contain}',
      '#market .mk-list span.got::after{content:"✔";position:absolute;top:-4px;right:6px;font-size:22px;color:#2e9d3a}',
      '#market .mk-list span.got img{opacity:.45}',
      '#market .mk-cmp{margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:10px;border-radius:16px;background:#fff8ec;font-size:15px}',
      '#market .mk-cmp table{width:100%;border-collapse:collapse;text-align:center}',
      '#market .mk-cmp th,#market .mk-cmp td{padding:5px 4px;border-bottom:1px solid #e8d6bd}',
      '#market .mk-cmp td b{font-size:20px}',
      '#market .mk-cmp .btn{display:block;width:100%;margin-top:8px}',
      '#market .mk-boardwrap{position:absolute;inset:0;z-index:9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:#0007}#market .mk-boardwrap .mk-board{animation:mkPop .4s ease-out}',
      '#market .mk-boardt{margin:0;padding:2px 12px;border-radius:12px;background:#fffaf0;color:#a2551f;font-size:17px}',
      '.mk-board{position:relative;width:70%;container-type:inline-size;color:#4a2d1c;font-weight:800}#market .mk-boardwrap .mk-board{width:min(62%,calc((100dvh - 210px) * .5625))}',
      '.mk-board img{display:block;width:100%;filter:drop-shadow(0 6px 14px #0008)}',
      '.mk-board span{position:absolute;left:37.5%;right:7%;transform:translateY(-50%);font-size:5.6cqw;line-height:1.4;white-space:nowrap}',
      '.mk-board .mk-mask{position:absolute;background:#faecd5;box-shadow:0 0 3px 2px #faecd5;border-radius:6px;transition:width .9s linear;pointer-events:none}',   /* 還沒畫出來的圖先用紙色蓋住，從左往右露出來 */
      '.mk-board .mk-pen{position:absolute;font-size:9cqw;transform:translate(-30%,-80%);transition:left .9s linear;pointer-events:none}',
      '.mk-board .mk-bslot{position:absolute;left:36.5%;right:9%;border:3px dashed #d9a066;border-radius:3cqw;background:#fff8e780;display:flex;align-items:center;padding-left:2cqw}',
      '.mk-board .mk-bslot.hot{background:#ffd23f66;border-color:#ffb000}',
      '.mk-board .mk-bslot.done{border-color:transparent;background:none}',
      '.mk-board .mk-bslot b{font-size:5.6cqw;line-height:1.4;white-space:nowrap;animation:mkPop .35s ease-out}',
      '#market .mk-tray.words{grid-template-columns:1fr}',
      '#market .mk-tray .ti.word,.mk-float .word{height:auto;padding:8px 12px;font-size:17px;line-height:1.3;background:#fffaf0;border:2px solid #d9a066;border-radius:12px;color:#4a2d1c;font-weight:800;white-space:nowrap}',
      '.mk-float .word{display:inline-block;font:inherit;font-weight:800}',
      '.mk-float{position:fixed;z-index:61;pointer-events:none;width:70px;height:70px;transform:translate(-50%,-80%);filter:drop-shadow(0 4px 4px #0006)}',
      '.mk-float.card{width:auto;height:auto}',
      '@keyframes mkPop{0%{transform:scale(.3)}70%{transform:scale(1.15)}100%{transform:scale(1)}}',
      '@keyframes mkStep{from{transform:translateY(0)}to{transform:translateY(-4%)}}',
      '@keyframes mkLook{0%,100%{transform:rotate(0)}30%{transform:rotate(-14deg) scale(1.1)}65%{transform:rotate(12deg) scale(1.1)}}',
      '@keyframes mkPlace{from{margin-top:-5%;opacity:.6}to{margin-top:0;opacity:1}}',
      '@keyframes mkBlink{from{filter:brightness(1)}to{filter:brightness(1.35) drop-shadow(0 0 6px #ffd23f)}}',
      '@keyframes mkZoom{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}',
      '@keyframes mkWant{from{box-shadow:0 0 0 2px #ffd23f88}to{box-shadow:0 0 0 5px #ffd23f,0 0 16px 6px #ffe46baa}}',
      // 2026-12-08 第 3 批：第 65 格做清單（蓋在場景上的清單紙）、採買時下方的清單＋購物籃
      '#market .mk-make{position:absolute;inset:0;z-index:9;display:flex;flex-direction:column;gap:6px;padding:8px;background:#f3dfc0f2;animation:mkZoom .25s ease-out;overflow:auto}',
      '#market .mk-make>p{margin:0;font-size:15px}',
      '#market .mk-picks{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}',
      '#market .mk-picks button{position:relative;border:none;border-radius:12px;background:#fffaf0;font:inherit;font-size:12px;padding:3px 2px;display:flex;flex-direction:column;align-items:center;color:#4a2d1c;box-shadow:0 2px 0 #c9a77a}',
      '#market .mk-picks button img{width:44px;height:44px;object-fit:contain}',
      '#market .mk-picks button.on{background:#e5f6d8;box-shadow:0 0 0 3px #6fb24a}',
      '#market .mk-picks button.on::after{content:"✔";position:absolute;top:0;right:5px;color:#2e9d3a;font-size:18px}',
      '#market .mk-paper{flex:1;margin:0;padding:6px 10px;border-radius:12px;background:#fffdf6 repeating-linear-gradient(#0000 0 33px,#e3d3bb 33px 34px);box-shadow:0 2px 6px #0003;min-height:120px}',
      '#market .mk-paper h3{margin:0 0 2px;font-size:16px}',
      '#market .mk-paper .row{display:flex;align-items:center;gap:6px;height:34px;font-size:16px}',
      '#market .mk-paper .row img{width:30px;height:30px;object-fit:contain}',
      '#market .mk-paper .row b{flex:1}',
      '#market .mk-paper .row button{width:34px;height:30px;border:none;border-radius:10px;background:#f0dcc0;font:inherit;font-size:18px;line-height:1;color:#4a2d1c}',
      '#market .mk-paper .row .n{min-width:44px;text-align:center}',
      '#market .mk-paper .row button[data-mk=del]{background:none;font-size:15px;color:#9a3a22}',
      '#market .mk-paper .empty{margin:6px 0;color:#9a7a5a;font-size:14px}',
      '#market .mk-acts{display:flex;gap:8px;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px)}#market .mk-acts .btn{flex:1;min-height:0;padding:10px 6px}',
      '#market .mk-shop{margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);display:flex;flex-direction:column;gap:5px}',
      '#market .mk-rows{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;padding:5px;border-radius:14px;background:#fffdf6}',
      '#market .mk-rows .r{position:relative;display:flex;flex-direction:column;align-items:center;font-size:12px;line-height:1.15;padding:2px 0;border-radius:10px}',
      '#market .mk-rows .r img{width:34px;height:34px;object-fit:contain}',
      '#market .mk-rows .r .c{font-size:14px}#market .mk-rows .r .c.ok{color:#2e7d32}',
      '#market .mk-rows .r button{margin-top:2px;min-width:48px;height:28px;border:2px solid #b98d5e;border-radius:8px;background:#fff;font:inherit;font-size:16px;line-height:1;color:#4a2d1c;padding:0 4px}',
      '#market .mk-rows .r.done button{background:#e5f6d8;border-color:#5aa53a;color:#2e7d32}',
      '#market .mk-rows .r.seen{background:#fff3c4}',
      '#market .mk-bk{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-height:46px;padding:4px 6px;border-radius:14px;background:#8a5a3a}',
      '#market .mk-bk>img{width:36px;height:36px;flex:none}',
      '#market .mk-bk>span{color:#fff3df;font-size:13px}',
      '#market .mk-bk button{flex:none;display:flex;align-items:center;gap:1px;height:36px;border:none;border-radius:10px;background:#fff8ec;font:inherit;font-size:13px;padding:0 5px;color:#4a2d1c}',
      '#market .mk-bk button img{width:24px;height:24px;object-fit:contain}',
      '#market .mk-bk button.x{box-shadow:0 0 0 3px #e8862f}#market .mk-bk button.pop{animation:mkPop .35s ease-out}#market .mk-bk button.look{box-shadow:0 0 0 3px #ffd23f}',
      // 2026-12-09 結帳櫃台（checkout_bg 1080×1350，跟超市場景差不多比例；位置都用 %）
      '#market .mk-co{position:absolute;inset:0;z-index:10;background:#e9c9a0 url(images/earth/market/checkout_bg.webp) center/100% 100% no-repeat;animation:mkZoom .25s ease-out;touch-action:none}',
      '#market .co-gwrap{position:absolute;left:6%;top:0;width:52%;height:61.5%;overflow:hidden;pointer-events:none}#market .co-guest{position:absolute;left:0;width:100%}',
      '#market .co-wait{position:absolute;top:66%;width:10%;transform:translate(-50%,-100%);transition:opacity .3s,transform .3s;pointer-events:none}#market .co-wait img{width:100%;display:block;filter:drop-shadow(0 2px 2px #0004)}#market .co-wait.gone{opacity:0;transform:translate(-50%,-140%)}',
      '#market .co-scr{position:absolute;left:62%;top:47%;width:17%;height:5%;display:flex;align-items:center;justify-content:center;gap:.3em;font-size:calc(var(--u) * 2.3);color:#1d4a3a;white-space:nowrap;overflow:hidden;line-height:1}#market .co-scr b{font-size:1.15em}',
      '#market .co-bag{position:absolute;left:81%;top:47%;width:17%;pointer-events:none}',
      '#market .co-item{position:absolute;left:47.5%;top:64%;width:26%;transform:translate(-50%,-100%);transition:left .5s,top .5s,transform .5s,opacity .5s}#market .co-item>img{width:100%;display:block;filter:drop-shadow(0 3px 4px #0005);pointer-events:none}',
      '#market .co-item.in{animation:coIn .35s ease-out}#market .co-item.out{left:89%;top:60%;transform:translate(-50%,-100%) scale(.3);opacity:0}',
      '@keyframes coIn{from{opacity:0;transform:translate(-80%,-60%) scale(.5)}}',
      '#market .co-bar{position:absolute;width:46%;height:24%;transform:translate(-50%,-50%) rotate(-4deg);padding:3px 4px 1px;border:none;border-radius:4px;background:#fff;box-shadow:0 1px 3px #0006;display:flex;flex-direction:column;gap:1px}',
      '#market .co-bar i{flex:1;background:repeating-linear-gradient(90deg,#111 0 2px,#fff 2px 3px,#111 3px 4px,#fff 4px 6px,#111 6px 9px,#fff 9px 10px,#111 10px 11px,#fff 11px 13px)}',
      '#market .co-bar b{font:400 calc(var(--u) * 1.5)/1 monospace;color:#111;text-align:center}',
      '#market .co-gun{position:absolute;left:68%;top:58%;width:17%;aspect-ratio:338/506;border:none;background:none;padding:0;touch-action:none;cursor:grab;z-index:3;transition:left .3s,top .3s}',
      '#market .co-gun.drag{transition:none;cursor:grabbing}#market .co-gun.pick,#market .co-gun.drag{filter:drop-shadow(0 0 5px #ffd23f) drop-shadow(0 0 3px #ffd23f)}',
      '#market .co-gun>img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 3px 3px #0005)}',
      '#market .co-gun .g-back{opacity:0}#market .co-gun:is(.pick,.drag,.beep) .g-back{opacity:1}#market .co-gun:is(.pick,.drag,.beep) .g-front{opacity:0}',
      '#market .co-gun .g-beam{position:absolute;left:-5%;top:16%;width:26%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;opacity:0;background:radial-gradient(#fff 0 15%,#ff2020 35%,#ff202000 70%);pointer-events:none;transition:opacity .15s}#market .co-gun:is(.pick,.drag) .g-beam{opacity:.85}#market .co-gun.beep .g-beam{opacity:1;width:36%}',
      '#market .co-coin{--s:1;position:relative;display:inline-block;flex:none;width:calc(var(--cb,40px) * var(--s))}#market .co-coin.c1{--s:.72}#market .co-coin.c5{--s:.86}',
      '#market .co-coin.c50{--s:1.12}#market .co-c50{display:block;width:100%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff6c8,#f0c24a 45%,#c98a1c);box-shadow:inset 0 0 0 3px #b47a12,0 2px 3px rgba(0,0,0,.25)}',   /* 2026-12-20 50 元硬幣（圖到之前） */
      '#market .co-coin img{width:166%;max-width:none;margin:-33%;display:block;pointer-events:none}#market .co-coin b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:calc(var(--cb,40px) * var(--s) * .4);color:#5a3a12;text-shadow:0 1px 0 #fff9;pointer-events:none}',
      '#market .co-pay{--cb:calc(var(--u) * 11);position:absolute;left:12%;top:57%;display:flex;gap:4px;animation:coIn .35s ease-out}',
      '#market .co-panel{position:absolute;left:4%;right:4%;top:4%;z-index:5;padding:10px;border-radius:18px;background:#fff8ec;box-shadow:0 6px 18px #0005;animation:mkZoom .25s ease-out}',
      '#market .co-calc{display:flex;gap:8px;align-items:flex-start}',
      '#market .co-rcpt{list-style:none;margin:0;padding:0;flex:1;font-size:calc(var(--u) * 3.6)}#market .co-rcpt li{display:flex;align-items:center;gap:4px;border-bottom:1px dashed #c9a77c;padding:2px 0}',
      '#market .co-rcpt img{width:calc(var(--u) * 7);height:calc(var(--u) * 7);object-fit:contain}#market .co-rcpt b{margin-left:auto}#market .co-q{flex:1;margin:0;font-size:calc(var(--u) * 4.2);line-height:1.45}',
      '#market .cc{flex:none;width:52%;padding:8px;border-radius:14px;background:#4d5a63;box-shadow:inset 0 -4px 0 #0003}',
      '#market .cc-scr{height:calc(var(--u) * 11);border-radius:8px;background:#cfe3c4;color:#22331c;font-family:monospace;font-size:calc(var(--u) * 5.5);line-height:1;display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-end;padding:4px 8px;overflow:hidden;white-space:nowrap}#market .cc-scr small{font-size:.5em;opacity:.75}',
      '#market .cc-keys{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:6px}',
      '#market .cc-keys button{aspect-ratio:1.15;border:none;border-radius:8px;background:#eef1f3;font-family:inherit;font-weight:700;font-size:calc(var(--u) * 4.4);line-height:1;color:#2d3a42;box-shadow:0 2px 0 #0004;padding:0}',
      '#market .cc-keys button.next{background:#ffd23f;box-shadow:0 0 0 3px #fff,0 0 10px 4px #ffd23f}',
      '#market .co-drawer{text-align:center}#market .co-need{margin:0 0 4px;font-size:calc(var(--u) * 4.4)}#market .co-need b{color:#c0392b;font-size:1.3em}',
      '#market .co-tray{--cb:calc(var(--u) * 10);display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px;min-height:calc(var(--u) * 13);padding:4px 10px;border-radius:999px;background:#e9d3ae;box-shadow:inset 0 2px 4px #0003;font-size:calc(var(--u) * 3.4)}',
      '#market .co-tray>span{color:#8a6a48}#market .co-tray em{font-style:normal;margin-left:auto;padding-left:6px;color:#7a4a22;font-size:1.2em}#market .co-tray .co-coin{cursor:pointer}',
      '#market .co-dbox{position:relative;width:100%;aspect-ratio:4/3;margin-top:4px;background:url(images/earth/market/cash_drawer.webp) 27.5% 51.4%/180% auto no-repeat}',
      '#market .co-bowl{--cb:calc(var(--u) * 12);position:absolute;transform:translate(-50%,-62%);border:none;background:none;padding:0;display:flex}#market .co-bowl .co-coin+.co-coin{margin-left:calc(var(--cb) * var(--s) * -.8);margin-top:-6%}',
      // 2026-12-10 超市小店員：客人的清單（劃掉的刪除線）、狐獴小弟選一樣放回
      '#market .gm-list{display:flex;flex-wrap:wrap;align-items:center;gap:3px 10px;padding:5px 10px;border-radius:12px;background:#fffdf3;box-shadow:inset 0 0 0 2px #e0c79a;font-size:14px}',
      '#market .qk-order .qk-face{width:30px;height:30px;border-radius:50%;background:#fff;object-fit:contain}#market .qk-order b.ok{color:#2f8a4b}#market .qk-got{display:flex;align-items:center;gap:1px;height:36px;border-radius:10px;background:#fff8ec;font-size:14px;font-weight:800;padding:0 6px;color:#4a2d1c!important}#market .qk-got img{width:24px;height:24px;object-fit:contain}#market .qk-got.pop{animation:qkPop .35s}@keyframes qkPop{50%{transform:scale(1.25)}}',
      '#market .gm-list b{display:inline-flex;align-items:center;gap:2px}#market .gm-list img{width:22px;height:22px;object-fit:contain}#market .gm-list s{color:#b5453a;opacity:.8}',
      '#market .co-q b{color:#c0392b}#market .co-picks{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:8px}',
      '#market .co-picks button{display:flex;flex-direction:column;align-items:center;gap:2px;width:29%;padding:6px 4px;border:none;border-radius:14px;background:#fff;box-shadow:0 2px 6px #0003;font:inherit;font-size:calc(var(--u) * 3.6);color:#4a2d1c}',
      '#market .co-picks img{width:70%;aspect-ratio:1;object-fit:contain}',
      // 2026-12-12 小小職人：工作卡、發薪水
      '#market .mk-job{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:#0006}',
      '#market .mk-job>div{display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px 26px;border-radius:22px;background:#fff8ec;box-shadow:0 8px 24px #0006;animation:mkJob .5s ease-out}',
      '#market .mk-job i{font-style:normal;font-size:56px;line-height:1}#market .mk-job b{font-size:22px;color:#7a4a22}#market .mk-job small{color:#8a6a48}',
      '@keyframes mkJob{0%{transform:rotateY(90deg) scale(.7)}100%{transform:none}}',
      '#market .mk-pay{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:10px;border-radius:16px;background:#fff8ec;--cb:46px}',
      '#market .mk-pay>b{font-size:20px;color:#7a4a22}',
      '#market .mk-it.tilt{pointer-events:auto;cursor:pointer;animation:mkWobble 1.1s ease-in-out infinite}',
      '@keyframes mkWobble{0%,100%{transform:translate(-50%,-88%) rotate(var(--r))}50%{transform:translate(-50%,-88%) rotate(calc(var(--r) * .8))}}',
      '#market-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#market-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;max-height:100%;overflow:auto;color:#4a2d1c}',
      '#market-menu h2{margin:0 0 4px}#market-menu p{margin:0 0 12px;font-size:14px}#market-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}'
    ].join('\n');
    function style() { if (document.getElementById('market-css')) return; var s = document.createElement('style'); s.id = 'market-css'; s.textContent = CSS; document.head.appendChild(s); }

    // ================= 2026-12-09 萊莫的小板板創作（家長：讓孩子有「自己做的」感覺，做好可以下載） =================
    // 板子下方加一格「我的提醒」自己畫（4 色＋橡皮擦）＋在板子上貼貼紙（拖曳或點一下）；存檔格式見 game.js 的 BOARD_ART。
    // 卡片＝板子（720×960）＋提醒格（720×240），貼紙位置是卡片的 %（中心點）；下載圖用同一套比例畫成 720×1200 的 PNG。
    var STICKERS = [{ e: '⭐' }, { e: '❤️' }, { e: '✅' }, { e: '🌸' }, { i: 'apple' }, { i: 'carrot' }, { i: 'milk' }, { i: 'egg' }];
    var PENS = [['#2b2b2b', '黑色'], ['#e0453a', '紅色'], ['#2f7fd8', '藍色'], ['#3a9b4a', '綠色']];
    // 2026-12-09 家長：第 4 格右邊放一位角色（遇過的才能選；名單順序：土島在前，條件在 game.js 的 BOARD_ART.CHARS／store.boardChars）
    var CHARS = { lemo: ['萊莫', 'images/earth/npc/lemo_wave.webp'], lemo2: ['萊莫', 'images/earth/npc/lemo_surprised.webp'], nini: ['尼尼', 'images/earth/npc/nini_happy.webp'],
      axiang: ['阿翔', 'images/gold/pilot2.webp'], xiaoli: ['小莉', 'images/earth/npc/xiaoli_smile.webp'], beluga: ['小白鯨', 'images/water/npc/beluga.webp'],
      lolo: ['洛洛', 'images/fire/npc/lolo_happy.webp'], otis: ['奧提斯', 'images/fire/npc/otis_smile.webp'], mis: ['米斯', 'images/fire/npc/mis_happy.webp'],
      rumo: ['魯莫', 'images/fire/npc/rumo_unsure.webp'], dongdong: ['咚咚', 'images/fire/npc/dongdong_nod.webp'], igni: ['伊格尼', 'images/fire/npc/igni_calm2.webp'] };
    /** 2026-12-09 家長：角色盡量塞滿第 4 格（等比例放到最大、超出就不再放大）→ 先裁掉角色圖四周的透明邊（每張只算一次） */
    var TRIM = {};
    function trimChar(src) {
      if (!TRIM[src]) TRIM[src] = loadImg(src).then(function (im) {
        if (!im) return null;
        var whole = { im: im, r: [0, 0, im.width, im.height], url: src };
        try {
          var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var g = c.getContext('2d'); g.drawImage(im, 0, 0);
          var d = g.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
          for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 < 0) return whole;
          var r = [x0, y0, x1 - x0 + 1, y1 - y0 + 1], o = document.createElement('canvas'); o.width = r[2]; o.height = r[3];
          o.getContext('2d').drawImage(im, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
          return { im: im, r: r, url: o.toDataURL('image/png') };
        } catch (e) { return whole; }
      });
      return TRIM[src];
    }
    var ST_MAX = 8, ST_W = 15;   // 最多 8 張；貼紙寬＝卡片寬的 15%
    var BD_CSS = [
      '.bd-wrap{position:fixed;inset:0;z-index:2000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:calc(env(safe-area-inset-top,0px) + 8px) 8px calc(env(safe-area-inset-bottom,0px) + 8px);background:#3b2417f2;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none}',
      '.bd-wrap h3{margin:0;color:#ffe9cf;font-size:18px}',
      '.bd-card{position:relative;width:min(92vw,330px,calc((100dvh - 300px) * .5625));flex:none;container-type:inline-size}',
      '.bd-card .mk-board{width:100%}',
      '.bd-note{position:absolute;left:' + NOTE[0] + '%;top:' + NOTE[1] + '%;width:' + NOTE[2] + '%;height:' + NOTE[3] + '%;touch-action:none}',
      '.bd-note b{position:absolute;left:2%;top:0;font-size:4.6cqw;color:#a0784d;pointer-events:none}',
      '.bd-note canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;border-radius:8px;box-shadow:inset 0 0 0 1px #d9b98a55}',
      '.bd-char{position:absolute;left:' + CBOX[0] + '%;top:' + CBOX[1] + '%;width:' + CBOX[2] + '%;height:' + CBOX[3] + '%;display:flex;align-items:flex-end;justify-content:center;pointer-events:none}',
      '.bd-char img{width:100%;height:100%;object-fit:contain;object-position:50% 50%;filter:drop-shadow(0 2px 2px #0005)}',
      '.bd-char.empty{border:2px dashed #d9a06699;border-radius:12px;align-items:center;color:#b08a5f;font-size:3.6cqw;text-align:center}',
      '.bd-chars{display:flex;gap:5px;overflow-x:auto;max-width:min(96vw,420px);padding:2px}',
      '.bd-chars button{flex:none;width:44px;height:44px;border:none;border-radius:50%;background:#fff8ec;padding:2px;font-size:18px}.bd-chars button.on{box-shadow:0 0 0 3px #ffd23f}.bd-chars img{width:100%;height:100%;object-fit:contain;pointer-events:none}',
      '.bd-st{position:absolute;width:' + ST_W + '%;aspect-ratio:1;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;touch-action:none;cursor:grab;filter:drop-shadow(0 2px 2px #0006)}',
      '.bd-st img{width:100%;height:100%;object-fit:contain;pointer-events:none}.bd-st i{font-style:normal;font-size:min(9vw,40px);line-height:1;pointer-events:none}',
      '.bd-st.bad{border-radius:50%;background:#ff3b3040;box-shadow:0 0 0 3px #e53935;filter:sepia(1) saturate(5) hue-rotate(-45deg) drop-shadow(0 2px 2px #0006)}',
      '.bd-st.new{animation:mkPop .35s ease-out}.bd-ghost{position:fixed;z-index:2001;width:56px;height:56px;margin:-28px 0 0 -28px;pointer-events:none}',
      '.bd-tools,.bd-tray{display:flex;gap:5px;flex-wrap:wrap;justify-content:center;max-width:420px}',
      '.bd-tools button{width:40px;height:40px;border-radius:50%;border:3px solid #fff8ec;background:var(--c,#fff8ec);font-size:18px;padding:0}',
      '.bd-tools button.on{box-shadow:0 0 0 3px #ffd23f}.bd-tools .wide{width:auto;border-radius:20px;padding:0 10px;font:inherit;font-size:14px;color:#4a2d1c}',
      '.bd-tray button{width:40px;height:40px;border:none;border-radius:10px;background:#fff8ec;padding:3px;touch-action:none;font-size:24px}.bd-tray img{width:100%;height:100%;object-fit:contain;pointer-events:none}',
      '.bd-tip{margin:0;min-height:1.3em;color:#ffe9cf;font-size:14px;text-align:center}',
      '.bd-view .bd-pic{display:block;width:min(86vw,330px,calc((100dvh - 290px) * .5625));border-radius:12px;box-shadow:0 6px 16px #0008}',
      '.bd-view .bd-info{max-width:400px;margin:0;color:#ffe9cf;font-size:14px;line-height:1.5}',
      '.bd-btns{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}'
    ].join('\n');
    function bdStyle() { style(); if (document.getElementById('bd-css')) return;   // 板子的樣式（.mk-board）在超市的 CSS 裡：背包打開時也要有
      var s = document.createElement('style'); s.id = 'bd-css'; s.textContent = BD_CSS; document.head.appendChild(s); }
    function stHtml(k) { var t = STICKERS[k]; return t.i ? '<img src="' + h(img(t.i)) + '" alt="" draggable="false">' : '<i>' + t.e + '</i>'; }
    function loadImg(src) { return new Promise(function (r) { var im = new Image(); im.onload = function () { r(im); }; im.onerror = function () { r(null); }; im.src = src; }); }

    /**
     * 裝飾小板板：n＝1／2，art＝之前存的 {d, s, c}（可以是 null），chars＝可以選的角色（遇過的；沒給＝全部，試玩用）。按「完成」回傳新的 {d, s, c}（什麼都沒做＝null）。
     * 提醒格：選顏色畫、🧽 擦掉、「重畫」全部清掉。貼紙：從下面拖到板子上（或點一下貼到提醒格上方）；貼好的可以拖著移動，點一下或拖出板子就拿掉。
     */
    function decorate(n, art, chars) {
      bdStyle();
      return new Promise(function (resolve) {
        var cl = (chars || Object.keys(CHARS)).filter(function (id) { return CHARS[id]; }), ch = art && art.c && CHARS[art.c] ? art.c : '';
        var w = document.createElement('div'); w.className = 'bd-wrap'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', '裝飾小板板');
        w.innerHTML = '<h3>🎨 做一塊我自己的小板板</h3><div class="bd-card">' + boardHtml(n) + '<div class="bd-note"><canvas width="420" height="224" aria-label="我的提醒：在這裡畫畫"></canvas><b>我的提醒</b></div><div class="bd-char"></div></div>' +
          '<div class="bd-tools">' + PENS.map(function (p, i) { return '<button type="button" data-pen="' + i + '" style="--c:' + p[0] + '" aria-label="' + p[1] + '筆"' + (i ? '' : ' class="on"') + '></button>'; }).join('') +
          '<button type="button" data-pen="x" aria-label="橡皮擦">🧽</button><button type="button" class="wide" data-clear>🔄 重畫</button></div>' +
          '<div class="bd-tray" aria-label="貼紙">' + STICKERS.map(function (t, k) { return '<button type="button" data-st="' + k + '" aria-label="貼紙">' + stHtml(k) + '</button>'; }).join('') + '</div>' +
          '<div class="bd-chars" aria-label="選一位角色">' + cl.map(function (id) { return '<button type="button" data-ch="' + id + '" aria-label="' + CHARS[id][0] + '"><img src="' + h(CHARS[id][1]) + '" alt="" draggable="false"></button>'; }).join('') + '<button type="button" data-ch="" aria-label="不要角色">✖</button></div>' +
          '<p class="bd-tip" aria-live="polite">在「我的提醒」畫上你自己的提醒，再貼貼紙！</p>' +
          '<div class="bd-btns"><button type="button" class="btn primary" data-done>✅ 完成</button></div>';
        document.body.appendChild(w);
        var card = w.querySelector('.bd-card'), cv = w.querySelector('canvas'), ctx = cv.getContext('2d'), tipEl = w.querySelector('.bd-tip');
        var pen = 0, sts = [];
        function say(t) { tipEl.textContent = t; }
        if (art && art.d) loadImg(art.d).then(function (im) {   // 之前畫的等比例放進來（舊版畫布是 450×150）
          if (!im) return; var k = Math.min(cv.width / im.width, cv.height / im.height); ctx.drawImage(im, (cv.width - im.width * k) / 2, (cv.height - im.height * k) / 2, im.width * k, im.height * k);
        });
        // ---- 角色（第 4 格右邊，選 1 位） ----
        var cbox = w.querySelector('.bd-char');
        function setChar(id) {
          ch = id; cbox.classList.toggle('empty', !id);
          cbox.innerHTML = id ? '<img src="' + h(CHARS[id][1]) + '" alt="' + CHARS[id][0] + '" draggable="false">' : '選一位<br>角色';
          [].forEach.call(w.querySelectorAll('[data-ch]'), function (b) { b.classList.toggle('on', b.getAttribute('data-ch') === id); });
          if (id) trimChar(CHARS[id][1]).then(function (t) { var im = cbox.querySelector('img'); if (t && im && ch === id) im.src = t.url; });   // 裁掉透明邊，塞滿格子
        }
        setChar(ch);
        w.querySelector('.bd-chars').addEventListener('click', function (e) {
          var b = e.target.closest('[data-ch]'); if (!b) return;
          var id = b.getAttribute('data-ch'); setChar(id);
          say(id ? CHARS[id][0] + '來陪你一起提醒！' : '不放角色也可以。');
        });
        // ---- 畫畫 ----
        var last = null;
        function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }
        function line(a, b) {
          ctx.globalCompositeOperation = pen === 'x' ? 'destination-out' : 'source-over';
          ctx.strokeStyle = pen === 'x' ? '#000' : PENS[pen][0]; ctx.lineWidth = pen === 'x' ? 22 : 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] + .01, b[1]); ctx.stroke();
        }
        cv.addEventListener('pointerdown', function (e) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} last = pt(e); line(last, last); });
        cv.addEventListener('pointermove', function (e) { if (!last) return; var p = pt(e); line(last, p); last = p; });
        function up() { last = null; }
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
        w.querySelector('.bd-tools').addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          if (b.hasAttribute('data-clear')) { ctx.clearRect(0, 0, cv.width, cv.height); say('提醒格清乾淨了，重新畫吧！'); return; }
          var v = b.getAttribute('data-pen'); pen = v === 'x' ? 'x' : +v;
          [].forEach.call(w.querySelectorAll('[data-pen]'), function (x) { x.classList.toggle('on', x === b); });
          say(pen === 'x' ? '用橡皮擦擦掉畫錯的地方。' : '用' + PENS[pen][1] + '畫畫。');
        });
        // ---- 貼紙 ----
        function inCard(x, y) { var r = card.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? [(x - r.left) / r.width * 100, (y - r.top) / r.height * 100] : null; }
        // 拖到不能貼的地方貼紙變紅、放開也貼不上（新的就不貼、移動中的回到原來的位置）；舊存檔若在範圍外，打開時悄悄移到最近的空位。
        // 2026-12-09 家長定案：貼紙只能貼在「我的提醒」框，和第 1～3 格字右邊的空白（ZONE＝可以貼的範圍，卡片 %：左上右下；字的寬度照字數算）。
        // 角色那格（CBOX）不給貼。判斷用貼紙中間 60% 的範圍要整個在可以貼的範圍裡。
        var ROW = [[19.9, 39.1], [39.1, 55.5], [55.5, 71.9]], PAPER_R = 90;
        var ZONE = [[NOTE[0], NOTE[1], NOTE[0] + NOTE[2], NOTE[1] + NOTE[3]]].concat((n === 2 ? BOARD2 : BOARD).map(function (t, i) {
          var len = Math.max.apply(null, t.split('<br>').map(function (x) { return x.length; }));
          return [37.5 + len * 5.6 + 1, ROW[i][0], PAPER_R, ROW[i][1]];
        }));
        var HW = ST_W / 2 * 0.6, HH = ST_W / 2 * 0.5625 * 0.6;
        function ok(x, y) { return ZONE.some(function (z) { return x - HW >= z[0] && x + HW <= z[2] && y - HH >= z[1] && y + HH <= z[3]; }); }
        function hit(x, y) { return !ok(x, y); }   // 不能貼的地方
        var CAND = [];   // 點一下貼紙的位置：先字右邊的空白，再「我的提醒」框
        ZONE.slice(1).concat(ZONE.slice(0, 1)).forEach(function (z) {
          for (var y = z[1] + HH + 1; y <= z[3] - HH; y += 8) for (var x = z[0] + HW + 1; x <= z[2] - HW; x += 12.5) CAND.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
        });
        function taken(c, self) { return sts.some(function (o) { return o !== self && Math.abs(o.x - c[0]) < 7 && Math.abs(o.y - c[1]) < 5; }); }
        function nearest(at, self) {   // 最近、沒被別張貼紙占走的空位（都占滿就用最近的）
          var best = null, bd = 1e9, any = null, ad = 1e9;
          CAND.forEach(function (c) { var d = Math.pow(c[0] - at[0], 2) + Math.pow((c[1] - at[1]) * 1.78, 2); if (d < ad) { ad = d; any = c; } if (d < bd && !taken(c, self)) { bd = d; best = c; } });
          return (best || any).slice();
        }
        function fit(at, self) { return hit(at[0], at[1]) ? nearest(at, self) : at; }
        function place(k, at, quiet) {
          if (sts.length >= ST_MAX) { say('最多貼 ' + ST_MAX + ' 張貼紙喔！點一下貼好的貼紙可以拿掉。'); return; }
          var to = quiet ? fit(at, null) : at;
          var el = document.createElement('span'); el.className = 'bd-st new'; el.setAttribute('data-placed', k); el.innerHTML = stHtml(k);
          var s = { k: k, x: to[0], y: to[1], el: el }; sts.push(s); move(s); card.appendChild(el); hook(s);
          if (!quiet) say('貼好了！拖著可以移動，點一下就拿掉。');
        }
        function move(s) { s.x = Math.max(0, Math.min(100, s.x)); s.y = Math.max(0, Math.min(100, s.y)); s.el.style.left = s.x + '%'; s.el.style.top = s.y + '%'; }
        function drop(s) { s.el.remove(); sts.splice(sts.indexOf(s), 1); say('拿掉了。'); }
        function hook(s) {
          var st0 = null;
          s.el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); try { s.el.setPointerCapture(e.pointerId); } catch (x) {} st0 = [e.clientX, e.clientY, false, s.x, s.y]; s.el.classList.remove('new'); });
          s.el.addEventListener('pointermove', function (e) {
            if (!st0) return;
            if (!st0[2] && Math.abs(e.clientX - st0[0]) + Math.abs(e.clientY - st0[1]) < 8) return;
            st0[2] = true; var r = card.getBoundingClientRect(); s.x = (e.clientX - r.left) / r.width * 100; s.y = (e.clientY - r.top) / r.height * 100;
            s.el.style.left = s.x + '%'; s.el.style.top = s.y + '%';
            s.el.classList.toggle('bad', hit(s.x, s.y));
          });
          function end(e) {
            if (!st0) return; var moved = st0[2], from = st0; st0 = null; s.el.classList.remove('bad');
            if (!moved) return drop(s);
            if (!inCard(e.clientX, e.clientY)) return drop(s);
            if (hit(s.x, s.y)) { s.x = from[3]; s.y = from[4]; say('這裡有字或圖，不能貼喔！'); }   // 回到原來的位置
            move(s);
          }
          s.el.addEventListener('pointerup', end); s.el.addEventListener('pointercancel', function () { if (st0) { s.x = st0[3]; s.y = st0[4]; } st0 = null; s.el.classList.remove('bad'); move(s); });
        }
        w.querySelector('.bd-tray').addEventListener('pointerdown', function (e) {
          var b = e.target.closest('[data-st]'); if (!b) return;
          e.preventDefault();
          var k = +b.getAttribute('data-st'), x0 = e.clientX, y0 = e.clientY, gh = null;
          function mv(ev) {
            if (!gh && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 8) return;
            if (!gh) { gh = document.createElement('span'); gh.className = 'bd-st bd-ghost'; gh.innerHTML = stHtml(k); gh.style.transform = 'none'; document.body.appendChild(gh); }
            gh.style.left = ev.clientX + 'px'; gh.style.top = ev.clientY + 'px';
            var at = inCard(ev.clientX, ev.clientY); gh.classList.toggle('bad', !!at && hit(at[0], at[1]));
          }
          function fin(ev) {
            window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', fin); window.removeEventListener('pointercancel', fin);
            if (!gh) { var c = CAND.filter(function (x) { return !taken(x, null); })[0] || CAND[0]; place(k, c.slice()); return; }   // 點一下：照順序貼到下一個空位
            gh.remove(); var at = ev.type === 'pointerup' && inCard(ev.clientX, ev.clientY);
            if (at && hit(at[0], at[1])) say('這裡有字或圖，不能貼喔！');
            else if (at) place(k, at); else say('把貼紙拖到板子上喔！');
          }
          window.addEventListener('pointermove', mv); window.addEventListener('pointerup', fin); window.addEventListener('pointercancel', fin);
        });
        if (art && art.s) art.s.forEach(function (a) { place(a[0], [a[1], a[2]], true); });
        say(art ? '可以繼續畫、繼續貼喔！' : '在「我的提醒」畫上你自己的提醒，再貼貼紙！');
        // ---- 完成 ----
        w.querySelector('[data-done]').addEventListener('click', function () {
          var px = ctx.getImageData(0, 0, cv.width, cv.height).data, ink = false;
          for (var i = 3; i < px.length; i += 4) if (px[i]) { ink = true; break; }
          var out = { d: ink ? cv.toDataURL('image/png') : '', s: sts.map(function (s) { return [s.k, Math.round(s.x * 10) / 10, Math.round(s.y * 10) / 10]; }) };
          if (ch) out.c = ch;
          w.remove();
          resolve(out.d || out.s.length || out.c ? out : null);
        });
      });
    }

    /** 小板板做成一張 720×1200 的 PNG（dataURL）：板子圖＋3 句話＋「我的提醒」格＋手繪＋貼紙 */
    function boardPng(n, art) {
      var W = 720, H = 1280, cid = art && art.c && CHARS[art.c] ? art.c : '';
      var srcs = [boardSrc(n), art && art.d ? art.d : '', cid ? CHARS[cid][1] : ''].concat(STICKERS.map(function (t) { return t.i ? img(t.i) : ''; }));
      var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      return Promise.all([fonts].concat(srcs.map(function (s, i) { return !s ? null : i === 2 ? trimChar(s) : loadImg(s); }))).then(function (ims) {
        ims.shift();
        var tc = ims[2]; ims[2] = tc && tc.im;   // 角色：只畫裁掉透明邊的那一塊
        var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
        var fam = getComputedStyle(document.body).fontFamily || 'sans-serif';
        g.fillStyle = '#f3e6cf'; g.fillRect(0, 0, W, H);
        if (ims[0]) g.drawImage(ims[0], 0, 0, W, H);
        var fs = W * 0.056; g.fillStyle = '#4a2d1c'; g.font = '800 ' + fs + 'px ' + fam; g.textBaseline = 'middle'; g.textAlign = 'left';
        (n === 2 ? BOARD2 : BOARD).forEach(function (t, i) {
          var ls = t.split('<br>'), top = H * BOARD_Y[i] / 100 - ls.length * 1.4 * fs / 2;
          ls.forEach(function (s, j) { g.fillText(s, W * 0.375, top + (j + 0.5) * 1.4 * fs); });
        });
        // 第 4 格：「我的提醒」＋手繪、右邊角色
        var nx = W * NOTE[0] / 100, ny = H * NOTE[1] / 100, nw = W * NOTE[2] / 100, nh = H * NOTE[3] / 100;
        if (ims[1]) { var q = Math.min(nw / ims[1].width, nh / ims[1].height); g.drawImage(ims[1], nx + (nw - ims[1].width * q) / 2, ny + (nh - ims[1].height * q) / 2, ims[1].width * q, ims[1].height * q); }
        g.fillStyle = '#a0784d'; g.font = '700 ' + (W * 0.046) + 'px ' + fam; g.textBaseline = 'top'; g.fillText('我的提醒', nx + nw * 0.02, ny);
        if (ims[2]) {
          var bx = W * CBOX[0] / 100, by = H * CBOX[1] / 100, bw = W * CBOX[2] / 100, bh = H * CBOX[3] / 100, cr = tc.r, r = Math.min(bw / cr[2], bh / cr[3]);
          g.drawImage(ims[2], cr[0], cr[1], cr[2], cr[3], bx + (bw - cr[2] * r) / 2, by + (bh - cr[3] * r) / 2, cr[2] * r, cr[3] * r);   // 置中（高度不夠的角色上下置中）
        }
        var sw = W * ST_W / 100;
        ((art && art.s) || []).forEach(function (a) {
          var t = STICKERS[a[0]], x = W * a[1] / 100, y = H * a[2] / 100, im = ims[3 + a[0]];
          if (!t) return;
          if (t.i && im) { var k = Math.min(sw / im.width, sw / im.height); g.drawImage(im, x - im.width * k / 2, y - im.height * k / 2, im.width * k, im.height * k); }
          else if (t.e) { g.font = (sw * 0.8) + 'px ' + fam; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.e, x, y); g.textAlign = 'left'; }
        });
        return c.toDataURL('image/png');
      });
    }

    /** 下載（手機優先用分享選單「儲存影像」，不行就用下載連結） */
    function saveImage(url, name) {
      var bin = atob(url.split(',')[1]), u8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var blob = new Blob([u8], { type: 'image/png' });
      var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      if (coarse && navigator.canShare && window.File) {
        try {
          var f = new File([blob], name + '.png', { type: 'image/png' });
          if (navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: name }).catch(function () {});
        } catch (x) {}
      }
      var href = URL.createObjectURL(blob), a = document.createElement('a'); a.href = href; a.download = name + '.png';   // blob 網址：檔名才會照 download 的設定
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(href); }, 10000);
      return Promise.resolve();
    }

    /**
     * 背包點小板板：看自己做的那塊（合成圖）＋說明＋「⬇️ 下載圖片」「🎨 再裝飾」。
     * o.art＝存檔的 {d, s, c}；o.info＝道具說明；o.chars＝可以選的角色；o.onSave(art)＝再裝飾完存檔。
     */
    function showBoard(n, o) {
      bdStyle();
      var art = o.art || null, name = n === 2 ? '萊莫的小板板（二）' : '萊莫的小板板';
      var w = document.createElement('div'); w.className = 'bd-wrap bd-view'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', name);
      w.innerHTML = '<h3>📋 ' + name + '</h3><img class="bd-pic" alt="' + name + '"><p class="bd-info">' + h(o.info || '') + '</p>' +
        '<div class="bd-btns"><button type="button" class="btn" data-bd="dl">⬇️ 下載圖片</button><button type="button" class="btn" data-bd="deco">🎨 再裝飾</button><button type="button" class="btn primary" data-bd="ok">知道了</button></div>';
      document.body.appendChild(w);
      var pic = w.querySelector('.bd-pic');
      function paint() { return boardPng(n, art).then(function (u) { pic.src = u; }); }
      paint();
      w.addEventListener('click', function (e) {
        var b = e.target.closest('[data-bd]'); if (!b) return;
        var a = b.getAttribute('data-bd');
        if (a === 'ok') w.remove();
        else if (a === 'dl') { (pic.src ? Promise.resolve() : paint()).then(function () { return saveImage(pic.src, 'lemo-board-' + n); }); }   // 檔名用英文：有些瀏覽器不接受中文檔名（會變成 download）
        else if (a === 'deco') {
          w.style.display = 'none';
          decorate(n, art, o.chars).then(function (x) { art = x; if (o.onSave) o.onSave(x); w.style.display = ''; pic.removeAttribute('src'); paint(); });
        }
      });
    }

    /**
     * 主程式：回傳 Promise<{done:true, findLog, findLog2}>（試玩不寫存檔；接地圖時由呼叫端發星、存 findLog）
     * opt.part：'all'（第 50＋55 格）／'50'／'55'／'65'（購物清單；opt.list＝存檔裡的清單進度、opt.onSave(st)＝每次改變時存）；opt.findLog：第 50 格的紀錄 {sec, opens}（第 55 格並排用）
     * opt.test：試玩（結尾跳「試玩，不會存檔」）；opt.exit：右上角有「離開」（主線用，中途離開回傳 {done:false}，不算完成）
     */
    function play(child, opt) {
      opt = opt || {};
      style();
      var part = opt.part || 'all';
      var el = document.createElement('div');
      el.id = 'market'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '萊莫的超市');
      el.innerHTML = '<div class="mk-top"><h2>🛒 萊莫的超市</h2><span class="mk-step" data-a="step"></span>' +
        (opt.exit ? '<button type="button" class="btn mk-exit" data-a="exit">離開</button>' : '') + '</div>' +
        '<div class="mk-stage" data-a="stage">' +
        ZONES.map(function (z) {
          var b = z.box;
          return '<button type="button" class="mk-zone" data-zone="' + z.id + '" style="left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + '%;height:' + b[3] + '%" aria-label="' + z.place + '"></button>' +
            '<div class="mk-sign" data-sign="' + z.id + '" style="left:' + z.sign[0] + '%;top:' + z.sign[1] + '%"></div>';
        }).join('') +
        '<div class="mk-fg back"></div><div class="mk-fg front"></div>' +   // 方案 3：木箱、層板前緣和冰箱門蓋在商品前面
        '</div>' +
        '<p class="mk-tip" data-a="tip"></p><div data-a="bottom"></div>';
      document.body.appendChild(el);
      var $ = function (s) { return el.querySelector(s); };
      var stage = $('[data-a=stage]'), bottom = $('[data-a=bottom]');
      var where = {}, slotOf = {}, labeled = {}, tilt = {}, cuAt = {};   // 商品現在在哪一區、特寫貨架的哪一格；小標籤貼好了沒
      var cu = null;   // 正在看的正面特寫 {zid, mode, got, el}
      var M1 = me(child);
      // 標籤、字的大小跟著場景寬度縮放（--u＝場景寬的 1%）；托盤裡的標籤卡和貼上去的一樣大
      function setU() { el.style.setProperty('--u', (stage.clientWidth / 100) + 'px'); }
      setU(); window.addEventListener('resize', setU);
      Object.keys(ZOOM).forEach(function (zid) { new Image().src = M + 'zoom_' + zid + '.webp'; });   // 特寫圖先下載（不在 SHELL），點進去才不會空白一下
      function tip(t, warn) { var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn); }
      function step(t) { $('[data-a=step]').textContent = t; }
      function itemEl(id) { return stage.querySelector('.mk-it[data-it="' + id + '"]'); }
      /** 把商品擺到場景上（已在場上就移過去） */
      function put(id, p, anim) {
        var it = itemOf(id), e = itemEl(id);
        if (!e) {
          e = document.createElement('div'); e.className = 'mk-it'; e.setAttribute('data-it', id); e.innerHTML = pic(id);
          e.style.aspectRatio = '1'; stage.appendChild(e);
          if (anim) e.classList.add('new');
        }
        var xy = p.at || OVER[p.zone][p.slot];
        e.style.left = xy[0] + '%'; e.style.top = xy[1] + '%'; e.style.width = (it.s * (xy[2] || 1)) + '%';
        e.style.setProperty('--r', (p.r || 0) + 'deg');
        e.style.setProperty('--z', p.z || (p.slot >= 3 ? 5 : 3));   // 後排在「後排前緣」圖層下面、前排在上面
        where[id] = p.zone; slotOf[id] = p.slot; tilt[id] = p.r || 0; cuAt[id] = p.cu || null;
        return e;
      }
      function home(id, anim) { var it = itemOf(id); return put(id, { zone: it.zone, slot: it.slot }, anim); }
      function clearItems() { stage.querySelectorAll('.mk-it').forEach(function (e) { e.remove(); }); where = {}; }
      function hang(zid) { var s = stage.querySelector('[data-sign="' + zid + '"]'); s.innerHTML = card(zoneOf(zid)); s.classList.add('done'); }
      /** 商品小標籤貼好（只在特寫貨架上看得到；總覽不放小標籤，才不會擠） */
      function labelSlot(id) { labeled[id] = true; drawCu(); }
      /**
       * 正面特寫貨架（家長 12-07「先 D 再 C」）：點一區就切到這一區的正面貨架，2 層 × 3 格。
       * mode：'find' 找東西（商品可以點）／'chips' 貼小標籤（沒貼的商品下面有虛線格）；got＝找東西時已找到的
       */
      function cuHtml() {
        var z = zoneOf(cu.zid), hung = stage.querySelector('[data-sign="' + cu.zid + '"]').classList.contains('done'), Z = ZOOM[cu.zid];
        function itBtn(id, style) {
          if (tilt[id]) {   // 整理前亂放：東倒西歪（小角度以底部為軸；躺平的以中心轉、往下補，才不會浮在半空）
            var r = tilt[id], big = Math.abs(r) > 30, dy = big ? -100 + 24 * Math.abs(Math.sin(r * Math.PI / 180)) : -100;
            style = (style ? style + ';' : '') + 'transform-origin:' + (big ? '50% 50%' : '50% 100%') + ';transform:translate(' + (Z ? -50 : 0) + '%,' + (Z ? dy : 0) + '%) rotate(' + r + 'deg)';
          }
          var row = cu.mode === 'shop' && st && SL.row(st, id), enough = row && (st.basket[id] || 0) >= row.need;   // 2026-12-09 家長：拿夠了，架上變淡（放回去就恢復）
          return '<button type="button" class="cu-it' + (cu.got && cu.got[id] ? ' gone' : '') + (enough ? ' enough' : '') + '" data-zi="' + id + '" aria-label="' + itemOf(id).name + '"' + (style ? ' style="' + style + '"' : '') + '>' + pic(id) + '</button>';
        }
        function labHtml(id, style) {
          var st = style ? ' style="' + style + '"' : '';
          if (labeled[id]) return '<span class="cu-lab"' + st + '>' + chip(itemOf(id), true) + '</span>';
          if (cu.mode === 'chips' && FIRST.indexOf(id) >= 0) return '<span class="cu-lab mk-lslot" data-lslot="' + id + '" aria-label="' + itemOf(id).name + '的標籤位置"' + st + '></span>';
          return '';
        }
        if (Z) {   // 正式圖：商品、標籤照圖上的格子擺
          var out = '<div class="cu-sign2" style="left:' + Z.sign[0] + '%;top:' + Z.sign[1] + '%">' + (hung ? card(z) : '') + '</div>';
          // 這一區的商品（整理前可能一格疊好幾樣、卡在中間、掉在地上：cuAt 另外指定位置），由上往下畫，下面的蓋在上面
          Object.keys(where).filter(function (x) { return where[x] === cu.zid; }).map(function (id) {
            var i = slotOf[id], r = i < 3 ? 0 : 1, c = cuAt[id];
            return { id: id, r: r, x: c ? c[0] : Z.cols[i % 3], y: c ? c[1] : Z.rows[r], free: !!c };
          }).sort(function (a, b) { return a.y - b.y; }).forEach(function (o) {
            var zi = cu.mode === 'find' && FIND.indexOf(o.id) >= 0 ? 3 : o.free ? 2 : 0;   // 找東西時，要找的 3 樣在最上層，被疊住也點得到
            out += itBtn(o.id, 'left:' + o.x + '%;top:' + o.y + '%;width:' + Z.w + '%' + (zi ? ';z-index:' + zi : '')) + (o.free ? '' : labHtml(o.id, 'left:' + o.x + '%;top:' + Z.lab[o.r] + '%'));
          });
          return out + '<button type="button" class="btn cu-back" data-zi="close">回到超市</button>';
        }
        function cell(i) {
          var id = Object.keys(where).filter(function (x) { return where[x] === cu.zid && slotOf[x] === i; })[0], inner = '';
          if (id) {
            inner = itBtn(id, '');
            if (labeled[id]) inner += '<span class="cu-lab">' + chip(itemOf(id), true) + '</span>';
            else if (cu.mode === 'chips' && FIRST.indexOf(id) >= 0) inner += '<span class="cu-lab mk-lslot" data-lslot="' + id + '" aria-label="' + itemOf(id).name + '的標籤位置"></span>';
          }
          return '<div class="cu-slot" data-cs="' + i + '">' + inner + '</div>';
        }
        return '<div class="cu-sign">' + (hung ? card(z) : '') + '</div><div class="cu-shelf">' +
          [0, 3].map(function (r) { return '<div class="cu-row">' + cell(r) + cell(r + 1) + cell(r + 2) + '</div>'; }).join('') + '</div>' +
          '<button type="button" class="btn cu-back" data-zi="close">回到超市</button>';
      }
      function openCu(zid, mode, got) {
        closeCu();
        var d = document.createElement('div'); d.className = 'mk-cu cu-' + zid + (ZOOM[zid] ? ' pic' : ''); d.setAttribute('role', 'dialog');
        if (ZOOM[zid]) d.style.backgroundImage = 'url(' + M + 'zoom_' + zid + '.webp)';
        d.setAttribute('aria-label', '靠近看' + zoneOf(zid).place);
        stage.appendChild(d);
        cu = { zid: zid, mode: mode, got: got, el: d }; drawCu();
      }
      function drawCu() { if (cu) cu.el.innerHTML = cuHtml(); }
      function closeCu() { if (cu) { cu.el.remove(); cu = null; } }
      function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
      /** 不擋畫面的對話泡泡：自己出現、ms 後自己消失（low＝放在下面，和上一個泡泡錯開） */
      function say(w, text, ms, low) {
        var b = document.createElement('div'); b.className = 'mk-say' + (low ? ' low' : ''); b.setAttribute('role', 'status');
        b.innerHTML = (w.img ? '<img src="' + h(w.img) + '" alt="">' : '') + '<div><b>' + h(w.who) + '</b>' + h(text) + '</div>';
        stage.appendChild(b);
        setTimeout(function () { b.classList.add('bye'); setTimeout(function () { b.remove(); }, 400); }, A.reduceMotion ? Math.min(ms, 1500) : ms);
      }

      /**
       * 共用拖放：拖曳到目標，或點一下、再點目標（家長 12-07：兩種都可以）
       * o.root：可拖東西所在的容器；o.targets()：目標元素陣列；o.ghost(id)：拖曳時手指下的圖；o.drop(id, 目標)；o.pickTip(id)：點選後的提示
       */
      function dnd(o) {
        var drag = null, pick = null;
        function setPick(id) {
          pick = id;
          el.querySelectorAll('[data-drag]').forEach(function (b) { b.classList.toggle('pick', b.getAttribute('data-drag') === id); });
        }
        function hit(x, y) {
          var best = null, bd = Infinity;
          o.targets().forEach(function (t) {
            var r = t.getBoundingClientRect(), mx = Math.max(r.width * 0.2, 14), my = Math.max(r.height * 0.2, 14);
            if (x < r.left - mx || x > r.right + mx || y < r.top - my || y > r.bottom + my) return;
            var d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
            if (d < bd) { bd = d; best = t; }
          });
          return best;
        }
        function hot(t) { o.targets().forEach(function (s) { s.classList.toggle('hot', s === t); }); }
        function down(e) {
          var b = e.target.closest('[data-drag]'); if (!b || !o.root.contains(b) || b.classList.contains('used')) return;
          drag = { id: b.getAttribute('data-drag'), x: e.clientX, y: e.clientY, moved: false, float: null };
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* 不支援就算了 */ }
        }
        function move(e) {
          if (!drag) return;
          if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
          if (!drag.moved) {
            drag.moved = true; setPick(null);
            drag.float = document.createElement('div'); drag.float.className = 'mk-float' + (o.cardGhost ? ' card' : ''); drag.float.innerHTML = o.ghost(drag.id);
            el.appendChild(drag.float);
          }
          drag.float.style.left = e.clientX + 'px'; drag.float.style.top = e.clientY + 'px';
          hot(hit(e.clientX, e.clientY));
        }
        function up(e) {
          if (!drag) return;
          var d = drag; drag = null; hot(null);
          if (d.float) d.float.remove();
          if (!d.moved) { setPick(pick === d.id ? null : d.id); if (pick && o.pickTip) tip(o.pickTip(d.id)); return; }
          if (e.type === 'pointercancel') return;
          o.drop(d.id, hit(e.clientX, e.clientY));
        }
        function click(e) {
          if (!pick || e.target.closest('[data-drag]')) return;
          var t = null, list = o.targets();
          for (var n = e.target; n && n !== el; n = n.parentNode) if (list.indexOf(n) >= 0) { t = n; break; }
          if (!t) return;
          var id = pick; setPick(null); o.drop(id, t);
        }
        o.root.addEventListener('pointerdown', down); o.root.addEventListener('pointermove', move);
        o.root.addEventListener('pointerup', up); o.root.addEventListener('pointercancel', up);
        el.addEventListener('click', click);
        return {
          off: function () {
            o.root.removeEventListener('pointerdown', down); o.root.removeEventListener('pointermove', move);
            o.root.removeEventListener('pointerup', up); o.root.removeEventListener('pointercancel', up);
            el.removeEventListener('click', click); setPick(null);
          }
        };
      }
      function zoneEls() { return [].slice.call(stage.querySelectorAll('.mk-zone')); }
      function shake(t) { if (t && t.animate) t.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 300 }); }

      // ---------- 階段一、六：找紅蘿蔔、牛奶、牙膏（點貨架放大；記真實秒數和翻了幾次貨架，不排名、不限時） ----------
      function stageFind(labels) {
        return new Promise(function (resolve) {
          var got = {}, opens = 0, t0 = Date.now();
          bottom.innerHTML = '<div class="mk-list" aria-label="要找的東西">' + FIND.map(function (id) { return '<span data-find="' + id + '">' + pic(id) + itemOf(id).name + '</span>'; }).join('') + '</div>';
          tip('點一個貨架，靠近看看裡面有什麼。');
          zoneEls().forEach(function (z) { z.classList.add('pickme'); });
          function open(zid) {
            opens++;
            openCu(zid, 'find', got);
            var ids = Object.keys(where).filter(function (id) { return where[id] === zid; });
            tip(!ids.length ? '這裡空空的。' : ids.some(function (id) { return FIND.indexOf(id) >= 0 && !got[id]; }) ? '有要找的東西嗎？找到就點它！' : '這裡好像沒有要找的東西……');
          }
          function close() { closeCu(); }
          function onClick(e) {
            var zi = e.target.closest('[data-zi]');
            if (zi && cu) {
              var id = zi.getAttribute('data-zi');
              if (id === 'close') { close(); tip('再點一個貨架看看。'); return; }
              if (FIND.indexOf(id) < 0) { tip('這是' + itemOf(id).name + '，不是要找的東西。', true); shake(zi); return; }
              if (got[id]) return;
              got[id] = true; zi.classList.add('got');
              $('[data-find="' + id + '"]').classList.add('got'); itemEl(id).classList.add('gone');
              var n = Object.keys(got).length;
              if (n < FIND.length) { tip('找到' + itemOf(id).name + '了！（' + n + '／3）'); return; }
              var sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
              stage.removeEventListener('click', onClick);
              zoneEls().forEach(function (z) { z.classList.remove('pickme'); });
              tip('3 樣都找到了！'); setTimeout(function () { close(); bottom.innerHTML = ''; resolve({ sec: sec, opens: opens }); }, 900);
              return;
            }
            var z = e.target.closest('.mk-zone');
            if (z && !cu) open(z.getAttribute('data-zone'));
          }
          stage.addEventListener('click', onClick);
        });
      }

      // ---------- 2026-12-08 家長：分類時還沒有標籤。萊莫一次只介紹一區（那一區亮黃框），說完孩子從托盤選這一區的東西放進去，放完再到下一區 ----------
      var TOUR = {
        cold: '這個冰箱，我打算放要冰起來的東西。',
        veg: '這些木箱，我打算放蔬菜。',
        fruit: '這些籃子，我打算放水果。',
        grain: '右上的木架，我打算放麵包和穀物。',
        home: '左下的木架，我打算放生活用品。'
      };
      function zoneTour(ids) {
        var order = ['cold', 'veg', 'fruit', 'grain', 'home'].filter(function (z) { return ids.some(function (id) { return itemOf(id).zone === z; }); });
        var left = ids.slice();
        function one(i) {
          var zid = order[i];
          want(zid);
          tip('萊莫：' + zoneOf(zid).name + '要放什麼呢？');
          return talkSeq([L(lemoS('list'), TOUR[zid] + '哪些東西要放這裡呢？')])
            .then(function () { return stageSort(left, { only: zid, head: '<p>哪些要放「' + zoneOf(zid).name + '」？拖過去，或點商品、再點亮黃框那一區：</p>' }); })
            .then(function () {
              left = left.filter(function (id) { return itemOf(id).zone !== zid; });
              return i + 1 < order.length ? one(i + 1) : null;
            });
        }
        return talkSeq([L(lemo('list'), '還沒有標籤……我們一區一區來，我先說這一區打算放什麼！')]).then(function () { return one(0); })
          .then(function () { want(null); });
      }
      function want(zid) { zoneEls().forEach(function (z) { z.classList.toggle('pickme', z.getAttribute('data-zone') === zid); }); }

      // ---------- 把商品放進對的區（階段二、四共用）；放錯彈回＋提示（對的那一區亮黃框），不扣分 ----------
      function stageSort(ids, opt2) {
        return new Promise(function (resolve) {
          var only = opt2.only, total = only ? ids.filter(function (id) { return itemOf(id).zone === only; }).length : ids.length, left = total;
          bottom.innerHTML = '<div class="mk-tray"' + (only ? ' data-z="' + only + '"' : '') + '>' + (opt2.head || '') + ids.map(function (id) { return '<button type="button" class="ti" data-drag="' + id + '">' + pic(id) + '<small>' + itemOf(id).name + '</small></button>'; }).join('') + '</div>';
          el.classList.add('drop');
          var k = dnd({
            root: bottom, targets: zoneEls, ghost: pic,
            pickTip: function (id) { if (only) return '好，點亮黃框的' + zoneOf(only).name + '，把「' + itemOf(id).name + '」放進去。'; want(null); return '好，現在點「' + itemOf(id).name + '」要放的區。'; },
            drop: function (id, t) {
              var it = itemOf(id);
              if (!t) { tip('要放到貨架上喔！', true); return; }
              if (only && it.zone !== only) { tip(it.name + '不是放' + zoneOf(only).name + '的喔，等一下再放！', true); shake(t); want(only); return; }
              if (t.getAttribute('data-zone') !== it.zone) { tip(zoneOf(it.zone).hint(it.name), true); shake(t); want(it.zone); return; }
              want(only || null); home(id, true); if (opt2.chip) labelSlot(id);
              bottom.querySelector('[data-drag="' + id + '"]').classList.add('used');
              left--;
              tip('放好了！' + it.name + '在' + zoneOf(it.zone).name + '。（' + (total - left) + '／' + total + '）');
              if (!left) { k.off(); el.classList.remove('drop'); setTimeout(function () { bottom.innerHTML = ''; resolve(); }, 800); }
            }
          });
        });
      }

      // ---------- 階段三：掛區域標籤（平貼在木牌上）＋貼商品小標籤 ----------
      function stageLabels() {
        return new Promise(function (resolve) {
          var left = ZONES.length;
          bottom.innerHTML = '<div class="mk-tray cards">' + ZONES.map(function (z) { return '<button type="button" class="ti" data-drag="' + z.id + '" aria-label="' + z.name + '標籤">' + card(z) + '</button>'; }).join('') + '</div>';
          el.classList.add('signs');
          tip('把區域標籤貼到木牌上：看看那一區放的是什麼！');
          function signs() { return [].slice.call(stage.querySelectorAll('.mk-sign:not(.done)')); }
          var k = dnd({
            root: bottom, targets: signs, ghost: function (id) { return card(zoneOf(id)); }, cardGhost: true,
            pickTip: function (id) { return '好，現在點「' + zoneOf(id).name + '」要貼的木牌。'; },
            drop: function (id, t) {
              if (!t) { tip('要貼到發亮的木牌上喔！', true); return; }
              var zid = t.getAttribute('data-sign');
              if (zid !== id) {
                var ids = Object.keys(where).filter(function (x) { return where[x] === zid; });
                tip('這塊木牌下面放的是' + ids.map(function (x) { return itemOf(x).name; }).join('、') + '，要貼哪一張呢？', true); shake(t); return;
              }
              hang(id); bottom.querySelector('[data-drag="' + id + '"]').classList.add('used'); left--;
              tip(zoneOf(id).name + '的標籤貼好了！（' + (ZONES.length - left) + '／5）');
              if (!left) { k.off(); el.classList.remove('signs'); setTimeout(chips, 800); }
            }
          });
          function chips() {
            var ids = FIRST.slice(), n = ids.length;
            bottom.innerHTML = '<div class="mk-tray cards">' + ids.map(function (id) { return '<button type="button" class="ti" data-drag="' + id + '" aria-label="' + itemOf(id).name + '小標籤">' + chip(itemOf(id)) + '</button>'; }).join('') + '</div>';
            el.classList.add('chips');
            function need(zid) { return ids.some(function (id) { return where[id] === zid && !labeled[id]; }); }
            function mark() { zoneEls().forEach(function (z) { z.classList.toggle('pickme', !cu && need(z.getAttribute('data-zone'))); }); }
            mark();
            tip('再貼商品小標籤：點一區貨架靠近看，把小標籤貼在商品下面的虛線格！');
            function onZone(e) {
              if (cu) { if (e.target.closest('.cu-back')) { closeCu(); mark(); tip('再點一區貨架。'); } return; }
              var z = e.target.closest('.mk-zone'); if (!z) return;
              var zid = z.getAttribute('data-zone');
              openCu(zid, 'chips'); mark();
              tip(need(zid) ? '把小標籤拖到商品下面的虛線格（也可以點標籤、再點虛線格）。' : '這一區的標籤都貼好了，回到超市看別區。');
            }
            stage.addEventListener('click', onZone);
            function slots() { return cu ? [].slice.call(cu.el.querySelectorAll('.mk-lslot')) : []; }
            var k2 = dnd({
              root: bottom, targets: slots, ghost: function (id) { return chip(itemOf(id)); }, cardGhost: true,
              pickTip: function (id) { return cu ? '好，現在點' + itemOf(id).name + '下面的虛線格。' : '好，先點' + itemOf(id).name + '所在的貨架。'; },
              drop: function (id, t) {
                if (!t) { tip(cu ? '要貼到商品下面的虛線格喔！' : '先點一區貨架，靠近看！', true); return; }
                var at = t.getAttribute('data-lslot');
                if (at !== id) { tip('這格上面是' + itemOf(at).name + '，' + itemOf(id).name + '的標籤要貼在' + itemOf(id).name + '下面喔！', true); shake(t); return; }
                var zid = cu.zid;
                labelSlot(id); bottom.querySelector('[data-drag="' + id + '"]').classList.add('used'); n--;
                tip(itemOf(id).name + '的標籤貼好了！（' + (ids.length - n) + '／' + ids.length + '）');
                if (!n) {
                  k2.off(); stage.removeEventListener('click', onZone); el.classList.remove('chips');
                  setTimeout(function () { closeCu(); mark(); bottom.innerHTML = ''; resolve(); }, 900);
                  return;
                }
                if (!need(zid)) setTimeout(function () { if (cu && cu.zid === zid) { closeCu(); mark(); tip('這一區貼好了！再點下一區。'); } }, 800);
              }
            });
          }
        });
      }

      // ---------- 階段五：狐獴小弟把牛奶放進水果區、肥皂放進麵包區；要拖回原本的家（只點一下不算） ----------
      // 2026-12-08 家長：亂放要自然——狐獴走到商品旁、拿起來看一看（商品在牠手上）、走到別區、彎腰放下；不再讓商品自己飛過去
      function stageMistake() {
        var g = document.createElement('div'); g.className = 'mk-guest'; g.style.left = '112%';
        g.innerHTML = '<img src="' + h(M + 'guest_meerkat_hold.webp') + '" alt="狐獴小弟"><span class="held"></span>';
        stage.appendChild(g);
        var fx = -1;   // 狐獴的圖面向右；-1 = 翻過來面向左
        function face(d) { fx = d; g.style.setProperty('--fx', d); }
        function hold(id) { var e = g.querySelector('.held'); e.innerHTML = id ? pic(id) : ''; e.classList.toggle('look', !!id); }
        // 2026-12-09 家長：狐獴沿著超市走道跑（不穿過貨架）；每一段照距離算時間，跑得比走路快
        function walk(x, y) {
          var x0 = parseFloat(g.style.left), y0 = parseFloat(g.style.top) || 70, ms = A.reduceMotion ? 100 : Math.max(260, Math.round(Math.hypot(x - x0, y - y0) * 13));
          if (x0 !== x) face(x < x0 ? -1 : 1);
          g.classList.add('walk'); g.style.transitionDuration = ms + 'ms'; g.style.left = x + '%'; g.style.top = y + '%';
          return wait(ms).then(function () { g.classList.remove('walk'); });
        }
        function run(pts) { return pts.reduce(function (pr, q) { return pr.then(function () { return walk(q[0], q[1]); }); }, Promise.resolve()); }
        function xy(e) { return [parseFloat(e.style.left), parseFloat(e.style.top)]; }
        // 走到某個位置旁邊：雙手（圖寬約 23% 處）剛好碰到那裡
        function walkBeside(p, dir) { face(dir); return walk(p[0] - dir * 7, p[1] + 1); }
        // 走道上的轉角（狐獴圖的中心）：右邊入口、下面走道、中間（蔬菜箱和水果籃之間）、上面走道（冰箱和麵包架之間）
        var AISLE = { door: [96, 66], low: [57, 79], mid: [51, 62], up: [49, 40] };
        function pickUp(id, via) {
          var e = itemEl(id), p = xy(e);
          return run(via || []).then(function () { return walkBeside(p, p[0] < parseFloat(g.style.left) ? -1 : 1); }).then(function () {
            e.style.visibility = 'hidden'; hold(id); return wait(A.reduceMotion ? 100 : 700);
          });
        }
        function putDown(id, wrongAt, via) {
          var p = OVER[wrongAt.zone][wrongAt.slot];
          return run(via || []).then(function () { return walkBeside(p, p[0] < parseFloat(g.style.left) ? -1 : 1); }).then(function () {
            g.classList.add('bow'); return wait(A.reduceMotion ? 50 : 350);
          }).then(function () {
            hold(null);
            var e = itemEl(id); e.style.transition = 'none';   // 瞬間換位置（藏著的時候），不要飛過去
            put(id, wrongAt); void e.offsetWidth; e.style.transition = '';
            e.style.visibility = ''; e.classList.add('wrong', 'placed');
            return wait(A.reduceMotion ? 50 : 400);
          }).then(function () { g.classList.remove('bow'); });
        }
        face(-1);
        g.style.top = '66%';
        return wait(50).then(function () { return run([AISLE.door, AISLE.low]); }).then(function () {
          return talkSeq([L(MEER, '哇，好整齊的超市！我要買好多東西！')]);
        }).then(function () { return pickUp('milk', [AISLE.mid, AISLE.up]); }).then(function () {
          return talkSeq([L(NAR, '（狐獴小弟拿起牛奶看了看……）')]);
        }).then(function () {
          // 2026-12-09 家長：萊莫提醒用擔心的表情；這兩句用泡泡自己跳出、自己消失，不用按「繼續」，狐獴照樣跑走
          say(lemoS('surprised'), '小弟弟！在超市裡跑來跑去很危險喔！會撞到人、也可能滑倒！', 3600);
          return wait(A.reduceMotion ? 100 : 1400).then(function () { say(MEER, '嘿嘿！', 1600, true); });
        }).then(function () { return putDown('milk', WRONG.milk, [AISLE.up, AISLE.mid]); }).then(function () {
          return talkSeq([L(NAR, '（……隨手把牛奶放進了水果籃）')]);
        }).then(function () { return pickUp('soap', [AISLE.low]); }).then(function () { return putDown('soap', WRONG.soap, [AISLE.low, AISLE.mid, AISLE.up]); }).then(function () {
          return run([AISLE.up, AISLE.mid, AISLE.low, AISLE.door, [112, 68]]);
        }).then(function () {
          g.remove();
          return talkSeq([L(NAR, '（接著又把肥皂放到了麵包架上，就一溜煙跑走了）'), L(lemo('awkward'), '唉，他都沒聽……'), L(lemo('surprised'), '咦？好像有東西跑錯家了！'), L(lemo('list'), '你能找出來，把它們拖回原本的家嗎？')]);
        }).then(function () { return stageFix(['milk', 'soap']); });
      }

      // ---------- 放錯的商品拖回原本的家（第 55 格階段五、打工「整理放錯的商品」共用；只點一下不算） ----------
      function stageFix(ids) {
        return new Promise(function (resolve) {
            var n = ids.length, left = n;
            ids.forEach(function (id) { itemEl(id).setAttribute('data-drag', id); itemEl(id).classList.remove('placed'); });
            el.classList.add('drop', 'peek');
            tip('看看標籤，哪' + (n === 2 ? '兩' : ' ' + n + ' ') + '樣東西不在自己的家？點商品可以放大看；找到就把它拖回去！');
            // 2026-12-08 家長：商品太小，點了放大給孩子看（說放對、放錯，不直接說答案）；提示鈕讓放錯的商品閃爍＋黃框
            bottom.innerHTML = '<div class="mk-hintbar"><button type="button" class="btn" data-a="hint">💡 提示：哪裡放錯了？</button></div>';
            bottom.querySelector('[data-a=hint]').addEventListener('click', function () {
              stage.querySelectorAll('.mk-it.wrong').forEach(function (e) { e.classList.add('hint'); });
              tip('閃閃的就是放錯的東西！把它拖回原本的家。');
            });
            function onPeek(e) {
              var t = e.target.closest('.mk-it'); if (!t || t.hasAttribute('data-drag')) return;
              peek(t.getAttribute('data-it'), true);
            }
            stage.addEventListener('click', onPeek);
            var k = dnd({
              root: stage, targets: zoneEls, ghost: pic,
              pickTip: function (id) { peek(id, false); return '拿起' + itemOf(id).name + '了！現在把它拖回去，或點它原本的區。'; },
              drop: function (id, t) {
                var it = itemOf(id);
                if (!t || t.getAttribute('data-zone') === where[id]) { tip('要把' + it.name + '移到它原本的家喔！', true); return; }
                if (t.getAttribute('data-zone') !== it.zone) { tip(zoneOf(it.zone).hint(it.name), true); shake(t); return; }
                var e = home(id); e.removeAttribute('data-drag'); e.classList.remove('pick', 'wrong', 'hint');
                left--;
                tip(it.name + '回家了！（' + (n - left) + '／' + n + '）');
                if (!left) { k.off(); stage.removeEventListener('click', onPeek); el.classList.remove('drop', 'peek'); bottom.innerHTML = ''; peek(null); setTimeout(resolve, 800); }
              }
            });
        });
      }

      // 商品放大卡（第 55 格放錯了階段）：ok＝在自己的家
      var peekT = 0;
      function peek(id, ok) {
        var c = stage.querySelector('.mk-peek'); clearTimeout(peekT);
        if (!id) { if (c) c.remove(); return; }
        if (!c) { c = document.createElement('div'); c.className = 'mk-peek'; c.setAttribute('aria-live', 'polite'); stage.appendChild(c); }
        var n = itemOf(id).name;
        c.className = 'mk-peek ' + (ok ? 'ok' : 'no');
        c.innerHTML = pic(id) + '<div><b>' + n + '</b><span>' + (ok ? '這個商品位置是對的 ✓' : '它好像不在自己的家，看看標籤！') + '</span></div>';
        peekT = setTimeout(function () { c.remove(); }, 2600);
      }

      // ---------- 兩次紀錄並排（真實數字，不改；這次比較慢也只說「這次每樣都知道在哪一區」） ----------
      function compare(a, b) {
        var slower = a && b.sec > a.sec;
        bottom.innerHTML = '<div class="mk-cmp" aria-label="兩次找東西的紀錄"><table><tr><th></th><th>整理前</th><th>整理後</th></tr>' +
          '<tr><td>花了</td><td>' + (a ? '<b>' + a.sec + '</b> 秒' : '—') + '</td><td><b>' + b.sec + '</b> 秒</td></tr>' +
          '<tr><td>翻了貨架</td><td>' + (a ? '<b>' + a.opens + '</b> 次' : '—') + '</td><td><b>' + b.opens + '</b> 次</td></tr></table>' +
          '<button type="button" class="btn primary" data-a="seen">看完了</button></div>';
        tip(a ? '這次每樣都知道在哪一區' + (slower ? '。' : '，一下子就找到了！') : '這次每樣都知道在哪一區！');
        return new Promise(function (r) { bottom.querySelector('[data-a=seen]').addEventListener('click', function () { bottom.innerHTML = ''; r(slower); }); });
      }

      // ---------- 得到「萊莫的小板板」（2026-12-08 家長：日記改成提醒板；萊莫寫下今天學到的事，也印一份給玩家） ----------
      /** 萊莫一格一格畫圖 → 玩家把字卡拼到對的格子（放錯彈回去＋萊莫提示，可以一直試）→ 收進背包 */
      function boardPuzzle(n) {
        var lines = (n === 2 ? BOARD2 : BOARD).map(function (t) { return t.replace(/<br>/g, ''); }), name = n === 2 ? '萊莫的小板板（二）' : '萊莫的小板板';
        var w = document.createElement('div'); w.className = 'mk-boardwrap';
        w.innerHTML = '<h3 class="mk-boardt">📌 ' + name + '</h3><div class="mk-board" role="img" aria-label="' + name + '"><img src="' + h(boardSrc(n)) + '" alt="" draggable="false">' +
          DOODLE.map(function (d, i) { return '<span class="mk-mask" data-mask="' + i + '" style="left:' + d[0] + '%;top:' + d[1] + '%;width:' + d[2] + '%;height:' + d[3] + '%;right:auto;transform:none"></span>'; }).join('') +
          '<span class="mk-pen" style="display:none;right:auto">✏️</span>' +
          SLOT.map(function (y, i) { return '<div class="mk-bslot" data-bslot="' + i + '" style="top:' + y[0] + '%;height:' + (y[1] - y[0]) + '%" aria-label="第 ' + (i + 1) + ' 格的空白處"></div>'; }).join('') + '</div>';
        stage.appendChild(w);
        var pen = w.querySelector('.mk-pen'), slow = A.reduceMotion ? 60 : 1000;
        function draw(i) {   // 一格一格畫：紙色的蓋子從左往右縮掉，鉛筆跟著走
          var m = w.querySelector('[data-mask="' + i + '"]'), d = DOODLE[i];
          m.style.left = 'auto'; m.style.right = (100 - d[0] - d[2]) + '%'; m.style.width = d[2] + '%';
          pen.style.display = ''; pen.style.transition = 'none'; pen.style.left = d[0] + '%'; pen.style.top = (d[1] + d[3] / 2) + '%';
          void m.offsetWidth; pen.style.transition = '';
          m.style.width = '0%'; pen.style.left = (d[0] + d[2]) + '%';
          return wait(slow);
        }
        tip('萊莫在畫圖……');
        return talkSeq([L(lemoS('list'), n === 2 ? '今天學到的事，我也來畫在小板板上！' : '我想把今天學到的事，畫在我的小板板上！')])
          .then(function () { return draw(0); }).then(function () { return draw(1); }).then(function () { return draw(2); })
          .then(function () { pen.style.display = 'none'; return talkSeq([L(lemoS('wave'), '圖畫好了！你可以幫我把字卡，貼到對的格子嗎？')]); })
          .then(function () {
            return new Promise(function (resolve) {
              var order = [0, 1, 2].sort(function () { return Math.random() - 0.5; }), left = 3;
              if (order.join() === '0,1,2') order = [1, 2, 0];   // 不要剛好照順序排
              bottom.innerHTML = '<div class="mk-tray words" aria-label="字卡">' + order.map(function (i) { return '<button type="button" class="ti word" data-drag="w' + i + '">' + h(lines[i]) + '</button>'; }).join('') + '</div>';
              tip('看圖，把字卡拖到對的格子（或點字卡、再點格子）。');
              function slots() { return [].slice.call(w.querySelectorAll('.mk-bslot:not(.done)')); }
              var k = dnd({
                root: bottom, targets: slots, ghost: function (id) { return '<span class="word">' + h(lines[+id.slice(1)]) + '</span>'; }, cardGhost: true,
                pickTip: function (id) { return '好，現在點「' + lines[+id.slice(1)] + '」要貼的格子。'; },
                drop: function (id, t) {
                  if (!t) return;
                  var i = +id.slice(1), at = +t.getAttribute('data-bslot');
                  if (i !== at) { tip('萊莫：' + (n === 2 ? BOARD2_HINT : BOARD_HINT)[at], true); shake(t); return; }
                  t.classList.add('done'); t.innerHTML = '<b>' + (n === 2 ? BOARD2 : BOARD)[i] + '</b>';
                  var b = bottom.querySelector('[data-drag="' + id + '"]'); if (b) b.classList.add('used');
                  left--;
                  tip(left ? '貼對了！（' + (3 - left) + '／3）' : '3 張都貼好了！');
                  if (!left) { k.off(); setTimeout(resolve, 700); }
                }
              });
            });
          })
          .then(function () { return talkSeq([L(lemoS('surprised'), '我們一起完成了！'), L(lemoS('wave'), '也印一份給你！' + (n === 2 ? '以後要做事，就可以照著做喔！' : '以後要整理東西，就可以照著做喔！')),
            L(lemoS('list'), '你那份下面還有一格「我的提醒」，畫上你自己的提醒，再貼貼紙吧！')]); })
          .then(function () { return decorate(n, opt.boardArt ? opt.boardArt[n] : null, opt.boardChars); })   // 2026-12-09 孩子自己畫、貼貼紙（主線存檔；試玩不存）
          .then(function (art) { if (opt.onArt) opt.onArt(n, art); })
          .then(function () {
            return new Promise(function (resolve) {
              bottom.innerHTML = '<div class="mk-hintbar"><button type="button" class="btn primary" data-a="ok">📋 收進背包</button></div>';
              tip('得到「' + name + '」！');
              bottom.querySelector('[data-a=ok]').addEventListener('click', function () { bottom.innerHTML = ''; w.remove(); resolve(); });
            });
          });
      }
      function board() { return boardPuzzle(1); }

      // ================= 2026-12-08 第 3 批：第 65 格萊莫的購物清單（原稿十一；分鏡 6-1） =================
      // st＝清單狀態（game.js SHOP_LIST）＋ phase（make 做清單／shop 採買／check 結帳前檢查）＋ distracted（分心事件演過了）
      var st = null;
      function save65() { if (opt.onSave && st) opt.onSave(JSON.parse(JSON.stringify(st))); }
      function setup65() {
        clearItems();
        ITEMS.forEach(function (it) { home(it.id); labelSlot(it.id); });
        ZONES.forEach(function (z) { hang(z.id); });
      }
      function unit(id) { return UNIT[id] || '個'; }
      function nm(ids) { return ids.map(function (id) { return itemOf(id).name; }).join('、'); }
      /** 開場：小莉打電話 → 萊莫忘記 → 選怎麼辦（選錯不扣分，回到選項） */
      function opening65() {
        var CH = [
          { label: '隨便猜一猜', val: 'guess' },
          { label: '一直努力回想', val: 'think' },
          { label: '再問一次小莉，寫成清單', val: 'ask' }
        ];
        var RE = { guess: L(lemo('awkward'), '猜錯的話，小莉的晚餐就不夠了……'), think: L(lemo('confused'), '嗯……嗯……越想越想不起來！') };
        function ask() {
          return talkSeq([L(NAR, '萊莫該怎麼辦呢？', { choices: CH })]).then(function (v) {
            if (v === 'ask') return talkSeq([L(lemo('surprised'), '對！問清楚，再寫下來，就不怕忘記！')]);
            return talkSeq([RE[v]]).then(ask);
          });
        }
        return talkSeq([L(NAR, '（鈴鈴鈴！萊莫的電話響了，是小莉打來的）'), L(XIAOLI, '萊莫，可以幫我準備晚餐的食材嗎？' + orderText()),
          L(lemo('wave'), '沒問題！交給我吧！'), L(NAR, '（萊莫掛掉電話，拿起購物籃）'), L(lemo('list'), '紅蘿蔔、馬鈴薯……還有……'),
          L(lemo('confused'), '奇怪，雞蛋是要幾顆來著？'), L(lemo('awkward'), '糟糕！我又忘記了！')]).then(ask);
      }
      /** 階段二：自己做清單（從 8 樣食材挑、＋／－ 設數量；可以不限次數再問小莉；做好才比對，不直接給答案） */
      function stageMake() {
        return new Promise(function (resolve) {
          var list = st.list;   // 接著做：清單留著
          var w = document.createElement('div'); w.className = 'mk-make'; w.setAttribute('aria-label', '做購物清單');
          stage.appendChild(w);
          function row(id) { return list.filter(function (r) { return r.id === id; })[0]; }
          function draw() {
            w.innerHTML = '<p>點小莉要買的東西，寫進清單；再按 ＋／－ 改數量：</p><div class="mk-picks">' +
              SL.CHOICES.map(function (id) { return '<button type="button" data-mk="pick" data-id="' + id + '" class="' + (row(id) ? 'on' : '') + '" aria-pressed="' + !!row(id) + '">' + pic(id) + itemOf(id).name + '</button>'; }).join('') +
              '</div><div class="mk-paper"><h3>📝 萊莫的購物清單</h3>' +
              (list.length ? list.map(function (r) {
                return '<div class="row" data-row="' + r.id + '">' + pic(r.id) + '<b>' + itemOf(r.id).name + '</b>' +
                  '<button type="button" data-mk="minus" data-id="' + r.id + '" aria-label="少一個">－</button><span class="n">' + r.need + ' ' + unit(r.id) + '</span>' +
                  '<button type="button" data-mk="plus" data-id="' + r.id + '" aria-label="多一個">＋</button>' +
                  '<button type="button" data-mk="del" data-id="' + r.id + '" aria-label="從清單拿掉">✕</button></div>';
              }).join('') : '<p class="empty">還沒寫東西。點上面的食材，寫進清單！</p>') + '</div>';
          }
          draw();
          bottom.innerHTML = '<div class="mk-acts"><button type="button" class="btn" data-a="again">📞 再問一次小莉</button><button type="button" class="btn primary" data-a="done">✅ 清單寫好了</button></div>';
          tip('小莉要買什麼呢？忘記了就再問一次！');
          w.addEventListener('click', function (e) {
            var b = e.target.closest('[data-mk]'); if (!b) return;
            var id = b.getAttribute('data-id'), k = b.getAttribute('data-mk'), r = row(id);
            if (k === 'pick') { if (r) { tip(itemOf(id).name + '已經寫在清單上了，要改數量就按 ＋／－。'); return; } list.push({ id: id, need: 1 }); tip('寫上「' + itemOf(id).name + '」了！要買幾' + unit(id) + '呢？'); }
            if (k === 'plus' && r) r.need = Math.min(SL.MAX, r.need + 1);
            if (k === 'minus' && r) r.need = Math.max(1, r.need - 1);
            if (k === 'del' && r) { list.splice(list.indexOf(r), 1); tip('把「' + itemOf(id).name + '」從清單拿掉了。'); }
            draw(); save65();
          });
          bottom.querySelector('[data-a=again]').addEventListener('click', function () {
            talkSeq([L(XIAOLI, '好喔，我再說一次：' + orderText()), L(lemo('list'), '這次要好好寫下來！')]);
          });
          bottom.querySelector('[data-a=done]').addEventListener('click', function () {
            var c = SL.compare(list);
            if (c.ok) { w.remove(); bottom.innerHTML = ''; resolve(); return; }
            if (!list.length) tip('清單還是空的喔！點上面的食材寫上去。', true);
            else if (c.wrong.length) tip('「' + itemOf(c.wrong[0]).name + '」小莉有說要買嗎？再問一次小莉聽聽看！', true);
            else if (c.qty.length) tip('「' + itemOf(c.qty[0]).name + '」的數量，跟小莉說的一樣嗎？', true);
            else tip('小莉說的東西，好像還有沒寫到的喔！再問一次小莉聽聽看？', true);
          });
        });
      }
      /** 下方的清單（圖案、名稱、已經拿了幾個／要買幾個、勾勾）＋購物籃（點一下放回原位） */
      function drawShop(seen, look) {
        var pg = SL.progress(st), check = st.phase === 'check';
        var rows = st.list.map(function (r) {
          var n = st.basket[r.id] || 0, done = !!st.checked[r.id], ok = n === r.need;
          var btn = check ? (seen[r.id] ? '👍' : '🔍') : (done ? '✔' : '☐');
          return '<div class="r' + (done ? ' done' : '') + (check && seen[r.id] ? ' seen' : '') + '">' + pic(r.id) + itemOf(r.id).name +
            '<span class="c' + (ok ? ' ok' : '') + '">' + n + '／' + r.need + ' ' + unit(r.id) + '</span>' +
            '<button type="button" data-ck="' + r.id + '" aria-label="' + itemOf(r.id).name + (check ? '對一對' : '打勾') + '">' + btn + '</button></div>';
        }).join('');
        var bk = Object.keys(st.basket).map(function (id) {
          return '<button type="button" data-back="' + id + '" class="' + (pg.extra.indexOf(id) >= 0 ? 'x' : '') + (look === id ? ' look' : '') + '" aria-label="把一個' + itemOf(id).name + '放回去">' + pic(id) + '×' + st.basket[id] + '</button>';
        }).join('');
        bottom.innerHTML = '<div class="mk-shop"><div class="mk-rows" aria-label="購物清單">' + rows + '</div>' +
          '<div class="mk-bk" aria-label="購物籃"><img src="' + h(M + 'basket.webp') + '" alt="購物籃">' + (bk || '<span>購物籃還是空的</span>') + '</div></div>';
      }
      /** 2026-12-09 家長：拿到的商品從貨架飛進下面的購物籃 */
      function fly(id, from) {
        var to = bottom.querySelector('.mk-bk img'); if (!to || A.reduceMotion) return;
        var t = to.getBoundingClientRect(), f = document.createElement('div'); f.className = 'mk-fly';
        f.style.left = from.left + 'px'; f.style.top = from.top + 'px'; f.style.width = from.width + 'px'; f.innerHTML = pic(id);
        el.appendChild(f); void f.offsetWidth;
        f.style.left = (t.left + t.width * 0.25) + 'px'; f.style.top = (t.top + t.height * 0.1) + 'px'; f.style.width = (t.width * 0.5) + 'px'; f.style.opacity = '0';
        setTimeout(function () { f.remove(); }, 700);
      }
      /** 階段三～五：照清單採買（中間發生一次分心事件）→ 結帳前檢查 */
      function stageShop() {
        return new Promise(function (resolve) {
          var seen = {}, busy = false, look = null;
          zoneEls().forEach(function (z) { z.classList.add('pickme'); });
          function redraw() { drawShop(seen, look); }
          function after(r, verb, id) {
            var u = unit(id), n = st.basket[id] || 0;
            if (r.unchecked) { delete seen[id]; tip('數量變了！' + itemOf(id).name + '的勾勾先拿掉，再確認一次。', true); }
            else tip(verb + '1 ' + u + itemOf(id).name + '（購物籃裡有 ' + n + ' ' + u + '）');
            if (st.phase === 'check' && r.unchecked) { st.phase = 'shop'; seen = {}; }
            redraw(); save65();
          }
          function maybeDistract() {
            if (st.distracted || SL.progress(st).done.length < 2) return Promise.resolve();
            busy = true; closeCu();
            st.distracted = true; save65();
            return distraction().then(function () { busy = false; redraw(); tip('看清單：還沒打勾的，就是還要買的！'); });
          }
          function maybeCheckout() {
            if (st.phase !== 'shop' || SL.progress(st).left.length) return Promise.resolve();
            busy = true; closeCu();
            return talkSeq([L(lemo('list'), '清單上的都打勾了！'), L(lemo('wave'), '去結帳之前，我們照著清單，最後再檢查一次購物籃吧！')]).then(function () {
              st.phase = 'check'; seen = {}; busy = false; save65(); redraw();
              tip('一樣一樣按 🔍，對一對購物籃裡的東西和數量。');
            });
          }
          function finishCheck() {
            var pg = SL.progress(st);
            if (st.phase !== 'check' || st.list.some(function (r) { return !seen[r.id]; })) return;
            if (pg.extra.length) { tip('購物籃裡還有「' + nm(pg.extra) + '」，清單上沒有喔！點它放回去。', true); return; }
            busy = true; zoneEls().forEach(function (z) { z.classList.remove('pickme'); });
            tip('全部對了！');
            stage.removeEventListener('click', onStage); bottom.removeEventListener('click', onBottom);
            setTimeout(function () { bottom.innerHTML = ''; resolve(); }, 800);
          }
          function onStage(e) {
            if (busy) return;
            var zi = e.target.closest('[data-zi]');
            if (zi && cu) {
              var id = zi.getAttribute('data-zi');
              if (id === 'close') { closeCu(); if (!$('[data-a=tip]').classList.contains('warn')) tip('再點一個貨架，看看清單上的東西在哪裡。'); return; }   // 「勾勾先拿掉」這類提醒留著
              var r = SL.take(st, id);
              if (!r.ok) { tip(itemOf(id).name + '已經拿很多了，不能再拿囉！', true); return; }
              var from = zi.getBoundingClientRect();
              look = id; after(r, '拿了', id); drawCu(); fly(id, from);
              var b = bottom.querySelector('[data-back="' + id + '"]'); if (b) b.classList.add('pop');
              return;
            }
            var z = e.target.closest('.mk-zone');
            if (z && !cu) { openCu(z.getAttribute('data-zone'), 'shop', {}); tip('要拿什麼？點商品，就會放進購物籃。'); }
          }
          function onBottom(e) {
            if (busy) return;
            var b = e.target.closest('[data-back]');
            if (b) {
              var id = b.getAttribute('data-back'), r = SL.put(st, id);
              if (r.ok) { look = null; after(r, '放回了', id); if (cu) drawCu(); finishCheck(); }
              return;
            }
            var c = e.target.closest('[data-ck]'); if (!c) return;
            var cid = c.getAttribute('data-ck'), row = SL.row(st, cid), n = st.basket[cid] || 0;
            if (st.phase === 'check') {
              seen[cid] = true; look = cid; redraw();
              tip(itemOf(cid).name + '：清單要 ' + row.need + ' ' + unit(cid) + '，購物籃有 ' + n + ' ' + unit(cid) + '，對了！');
              finishCheck(); return;
            }
            if (st.checked[cid]) { tip(itemOf(cid).name + '已經打勾了！'); return; }
            var k = SL.check(st, cid);
            if (!k.ok) {
              tip(k.why === 'less' ? itemOf(cid).name + '還不夠喔！清單上要 ' + row.need + ' ' + unit(cid) + '，購物籃裡有 ' + n + ' ' + unit(cid) + '。' :
                itemOf(cid).name + '拿太多了！點購物籃裡的' + itemOf(cid).name + '，放回去一些。', true);
              shake(c); return;
            }
            tip(itemOf(cid).name + '買好了，打勾！'); redraw(); save65();
            maybeDistract().then(maybeCheckout);
          }
          stage.addEventListener('click', onStage); bottom.addEventListener('click', onBottom);
          redraw();
          if (st.phase === 'check') tip('一樣一樣按 🔍，對一對購物籃裡的東西和數量。');
          else tip('點貨架拿清單上的東西。數量對了，按 ☐ 打勾！');
          maybeDistract().then(maybeCheckout);
        });
      }
      /** 階段四：分心事件（固定一次；萊莫自己拿出清單，第 8 句照實際進度產生） */
      function distraction() {
        return talkSeq([L(TORT, '不好意思，請問衛生紙放在哪裡？'), L(lemo('wave'), '在生活用品區！我帶你去！')]).then(function () {
          want('home'); var t = itemEl('tissue'); if (t) t.classList.add('found');
          return talkSeq([L(NAR, '（萊莫帶陸龜奶奶到生活用品區，找到了衛生紙）'), L(TORT_OK, '找到了！謝謝你喔。')]);
        }).then(function () {
          want(null); var t = itemEl('tissue'); if (t) t.classList.remove('found');
          zoneEls().forEach(function (z) { z.classList.add('pickme'); });
          var pg = SL.progress(st);
          return talkSeq([L(lemo('confused'), '咦？我剛才本來要做什麼？'), L(lemo('surprised'), '啊！對了，我正在幫小莉準備食材！'),
            L(lemo('awkward'), '可是……我買到哪裡了呢？'), L(NAR, '（萊莫自己拿出了購物清單）'),
            L(lemoS('list'), '打勾的是' + nm(pg.done) + '，' + (pg.left.length ? '還差' + nm(pg.left) + '！' : '全部都買好了！')),
            L(lemo('wave'), '太好了！有購物清單，就算我忘記做到哪裡，也可以繼續完成任務！')]);
        });
      }
      function board2() {
        if (BOARD2_PUZZLE) return boardPuzzle(2);
        return talkSeq([L(lemo('list'), '今天學到的事，我也寫在第二塊小板板上了！'), L(lemo('wave'), '這塊也送給你！')]).then(function () {
          return new Promise(function (resolve) {
            var w = document.createElement('div'); w.className = 'mk-boardwrap'; w.innerHTML = '<h3 class="mk-boardt">📌 萊莫的小板板（二）</h3>' + boardHtml(2); stage.appendChild(w);
            bottom.innerHTML = '<div class="mk-hintbar"><button type="button" class="btn primary" data-a="ok">📋 收進背包</button></div>';
            tip('得到「萊莫的小板板（二）」！');
            bottom.querySelector('[data-a=ok]').addEventListener('click', function () { bottom.innerHTML = ''; w.remove(); resolve(); });
          });
        });
      }
      // ================= 2026-12-09 第 65 格結尾：陸龜奶奶來買東西（聽清楚、拿貨）→ 結帳（嗶條碼、計算機加總、收錢、算找零、打開抽屜找錢） =================
      // checkout(客人, 商品, 付的錢) 之後「超市小店員」也要用：items＝[{id, n, p}]（p＝單價），pay＝客人給的硬幣 [10, 10]
      var GRANNY = { who: '陸龜奶奶', ask: M + 'guest_tortoise_ask.webp', ok: M + 'guest_tortoise_thanks.webp' };
      var GRANNY_BUY = [{ id: 'toast', n: 1, p: 15 }, { id: 'apple', n: 2, p: 9 }, { id: 'soap', n: 1, p: 12 }];
      function sayOrder(items) { return items.map(function (r) { return NUM[r.n] + unit(r.id) + itemOf(r.id).name; }).join('、'); }
      /** 客人用說的（沒有寫下來的清單）：孩子點貨架拿進客人的籃子；記不得就按「再說一次」；拿好了才比對（只提示，不給答案） */
      /**
       * 客人要的東西拿進客人的籃子（點貨架特寫拿、點籃子放回）；「拿好了」才比對，拿錯只提示，不給答案。
       * o.list：客人有寫清單（下面顯示，劃掉的用刪除線；沒有＝用說的，有「再說一次」）；o.pre：籃子裡本來就有的；
       * o.onTake(id)：拿了一樣之後（土撥鼠爸爸改主意用；回傳 Promise 時先演完）；o.done：完成按鈕的字
       */
      function stageFetch(g, items, o) {
        o = o || {};
        return new Promise(function (resolve) {
          var bk = Object.assign({}, o.pre || {}), busy = false, GW = { who: g.who, img: g.ask };
          zoneEls().forEach(function (z) { z.classList.add('pickme'); });
          function listHtml() {
            return '<div class="gm-list" aria-label="' + g.who + '的清單">📝 ' + (o.crossed || []).map(function (r) { return '<s>' + itemOf(r.id).name + ' ' + r.n + ' ' + unit(r.id) + '</s>'; })
              .concat(items.map(function (r) { return '<b>' + pic(r.id) + itemOf(r.id).name + ' ' + r.n + ' ' + unit(r.id) + '</b>'; })).join('') + '</div>';
          }
          function draw(look) {
            var b = Object.keys(bk).map(function (id) {
              return '<button type="button" data-gb="' + id + '"' + (look === id ? ' class="pop"' : '') + ' aria-label="把一個' + itemOf(id).name + '放回去">' + pic(id) + '×' + bk[id] + '</button>';
            }).join('');
            bottom.innerHTML = '<div class="mk-shop">' + (o.list ? listHtml() : '') + '<div class="mk-bk" aria-label="' + g.who + '的籃子"><img src="' + h(M + 'basket.webp') + '" alt="籃子">' + (b || '<span>' + g.who + '的籃子還是空的</span>') + '</div>' +
              '<div class="mk-acts" style="margin:0">' + (o.list ? '' : '<button type="button" class="btn" data-a="again">🔊 再說一次</button>') + '<button type="button" class="btn primary" data-a="done">✅ ' + (o.done || '拿好了') + '</button></div></div>';
          }
          function onStage(e) {
            if (busy) return;
            var zi = e.target.closest('[data-zi]');
            if (zi && cu) {
              var id = zi.getAttribute('data-zi');
              if (id === 'close') { closeCu(); tip('再點一個貨架，拿' + g.who + '要的東西。'); return; }
              if ((bk[id] || 0) >= 5) { tip(itemOf(id).name + '已經拿很多了！', true); return; }
              bk[id] = (bk[id] || 0) + 1; draw(id); fly(id, zi.getBoundingClientRect());
              tip('拿了 1 ' + unit(id) + itemOf(id).name + '（籃子裡有 ' + bk[id] + ' ' + unit(id) + '）。拿錯了就點下面籃子裡的東西放回去。');
              var w = o.onTake && o.onTake(id, bk);
              if (w && w.then) { busy = true; closeCu(); w.then(function () { busy = false; draw(); }); }
              return;
            }
            var z = e.target.closest('.mk-zone');
            if (z && !cu) { openCu(z.getAttribute('data-zone'), 'gm', {}); tip('要拿什麼？點商品，就會放進' + g.who + '的籃子。'); }
          }
          function onBottom(e) {
            if (busy) return;
            var b = e.target.closest('[data-gb]'), a = e.target.closest('[data-a]');
            if (b) {
              var id = b.getAttribute('data-gb');
              if (--bk[id] <= 0) delete bk[id];
              draw(); tip('放回了 1 ' + unit(id) + itemOf(id).name + '。'); return;
            }
            if (!a) return;
            if (a.getAttribute('data-a') === 'again') {
              busy = true; closeCu();
              talkSeq([L(GW, '好喔，我再說一次：我要買' + sayOrder(items) + '。')]).then(function () { busy = false; });
              return;
            }
            var want = {}; items.forEach(function (r) { want[r.id] = r.n; });
            var ids = Object.keys(bk), extra = ids.filter(function (id) { return !want[id]; }),
              qty = items.filter(function (r) { return bk[r.id] && bk[r.id] !== r.n; }), miss = items.filter(function (r) { return !bk[r.id]; });
            if (!ids.length) tip('籃子還是空的！點貨架，拿' + g.who + '要的東西。', true);
            else if (o.list) {   // 有清單：照清單對一對
              if (extra.length) tip('「' + itemOf(extra[0]).name + '」清單上沒有喔！點籃子裡的' + itemOf(extra[0]).name + '放回去。', true);
              else if (qty.length) tip('「' + itemOf(qty[0].id).name + '」清單上要 ' + qty[0].n + ' ' + unit(qty[0].id) + '，籃子裡有 ' + bk[qty[0].id] + ' ' + unit(qty[0].id) + '。', true);
              else if (miss.length) tip('清單上的「' + itemOf(miss[0].id).name + '」還沒拿喔！', true);
            }
            else if (extra.length) tip('「' + itemOf(extra[0]).name + '」' + g.who + '有說要買嗎？按「再說一次」聽聽看！', true);
            else if (qty.length) tip('「' + itemOf(qty[0].id).name + '」' + g.who + '要幾' + unit(qty[0].id) + '呢？按「再說一次」聽聽看！', true);
            else if (miss.length) tip(g.who + '說的東西，好像還少一樣喔！按「再說一次」聽聽看？', true);
            if (ids.length && !extra.length && !qty.length && !miss.length) {
              busy = true; closeCu(); zoneEls().forEach(function (z) { z.classList.remove('pickme'); });
              stage.removeEventListener('click', onStage); bottom.removeEventListener('click', onBottom);
              tip('全部對了！'); setTimeout(function () { bottom.innerHTML = ''; resolve(); }, 700);
              return;
            }
            shake(a);
          }
          stage.addEventListener('click', onStage); bottom.addEventListener('click', onBottom);
          draw(); tip(o.tip || '點貨架，拿' + g.who + '要的東西。記不得就按「再說一次」！');
        });
      }
      // 條碼貼在每樣商品的哪裡（商品圖的 %）
      var BAR = { toast: [62, 64], apple: [38, 62], soap: [55, 52], banana: [50, 55], orange: [42, 60], milk: [50, 70], egg: [50, 72], tissue: [55, 70], toothpaste: [52, 58], rice: [50, 70] };
      // 2026-12-09 家長的條碼槍圖：放在櫃台上是正面（看得到紅色掃描窗）；拿起來換成背對螢幕（掃描窗朝畫面裡面，實際拿的時候就是這樣）
      var GUN_ART = M + 'barcode_scanner.webp', GUN_BACK = M + 'barcode_scanner_back.webp';
      var GUN_TIP = [-0.05, 0.16];   // 對準點＝雷射紅點：在槍頭左側（條碼槍框的比例；負的＝框外左邊）。家長 12-09：對準點以紅點為準
      var actx = null;
      /** 嗶！（Web Audio 合成，跟著成就音效開關；失敗就安靜） */
      function beep() {
        if (A.soundOn && !A.soundOn()) return;
        try {
          var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
          actx = actx || new AC(); if (actx.state === 'suspended') actx.resume();
          var t0 = actx.currentTime, o = actx.createOscillator(), gn = actx.createGain();
          o.type = 'square'; o.frequency.setValueAtTime(1800, t0);
          gn.gain.setValueAtTime(0.07, t0); gn.gain.setValueAtTime(0.07, t0 + 0.1); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
          o.connect(gn); gn.connect(actx.destination); o.start(t0); o.stop(t0 + 0.13);
        } catch (e) { /* 音效失敗不影響遊戲 */ }
      }
      function coinHtml(v, attr) { return '<span class="co-coin c' + v + '"' + (attr || '') + '>' + (v === 50 ? '<i class="co-c50" aria-hidden="true"></i>' : '<img src="' + h(M + 'coin_' + v + '.webp') + '" alt="" draggable="false">') + '<b>' + v + '</b></span>'; }   // 2026-12-20 50 元硬幣：圖到之前程式畫
      /** o.brief：小店員第 2 次以後不再講條碼怎麼嗶；o.budget：狐獴小弟只有這麼多錢（超過要放回一樣）；pay 可以是 function(總價) → 硬幣 */
      function checkout(g, items, pay, o) {
        o = o || {};
        var units = [];
        items.forEach(function (r) { for (var i = 0; i < r.n; i++) units.push({ id: r.id, p: r.p }); });
        var total = units.reduce(function (s, u) { return s + u.p; }, 0), paid = 0, change = 0;
        function setPay() { if (typeof pay === 'function') pay = pay(total); paid = pay.reduce(function (s, v) { return s + v; }, 0); change = paid - total; }
        var co = document.createElement('div'); co.className = 'mk-co'; co.setAttribute('aria-label', '結帳櫃台');
        // 2026-12-09 家長：客人半身站在櫃台後面（櫃台後緣以下切掉；左右都在櫃台範圍內；商品蓋在客人前面）。g.cut＝圖的下面幾成藏在櫃台後
        var GW_ = 52, cut = (g.cut || 0.36) * GW_ * 1080 / 1340 / 61.5 * 100;
        co.innerHTML = '<div class="co-gwrap"><img class="co-guest" data-co="guest" src="' + h(g.ask) + '" alt="' + h(g.who) + '" style="bottom:-' + cut.toFixed(1) + '%"></div>' +
          units.map(function (u, i) { return '<span class="co-wait" data-wait="' + i + '" style="left:' + (12 + i * 22 / Math.max(1, units.length - 1)) + '%">' + pic(u.id) + '</span>'; }).join('') +
          '<div class="co-scr" data-co="scr"></div>' +
          '<img class="co-bag" src="' + h(M + 'paper_bag.webp') + '" alt="紙袋">' +
          '<div class="co-item" data-co="item"></div><div class="co-pay" data-co="pay"></div>' +
          '<button type="button" class="co-gun" data-co="gun" aria-label="條碼槍">' + '<img class="g-front" src="' + h(GUN_ART) + '" alt="" draggable="false"><img class="g-back" src="' + h(GUN_BACK) + '" alt="" draggable="false"><i class="g-beam"></i></button>' +
          '<div class="co-panel" data-co="panel" hidden></div>';
        stage.appendChild(co);
        var q = function (s) { return co.querySelector(s); };
        var gun = q('[data-co=gun]'), itemBox = q('[data-co=item]'), scr = q('[data-co=scr]'), panel = q('[data-co=panel]');
        function screen(t) { scr.innerHTML = t; }
        screen('歡迎光臨');
        // ---- 1. 嗶條碼：拖條碼槍，槍頭對準條碼；或點條碼槍、再點條碼 ----
        function scanAll() {
          return new Promise(function (resolve) {
            var k = 0, busy = false, armed = false, drag = null, sum = 0;
            function show() {
              var u = units[k], w = q('[data-wait="' + k + '"]'); if (w) w.classList.add('gone');
              var b = BAR[u.id] || [50, 60];
              itemBox.innerHTML = pic(u.id) + '<button type="button" class="co-bar" data-co="bar" aria-label="' + itemOf(u.id).name + '的條碼" style="left:' + b[0] + '%;top:' + b[1] + '%"><i></i><b>' + (4710000 + k * 37 + u.p) + '</b></button>';
              itemBox.style.transition = 'none'; itemBox.classList.remove('out', 'in'); void itemBox.offsetWidth; itemBox.style.transition = ''; itemBox.classList.add('in');
              tip((k ? '下一個！' : '') + '拿起條碼槍，紅點對準' + itemOf(u.id).name + '上的條碼「嗶」一下！（也可以點條碼槍，再點條碼）');
            }
            function home() { gun.style.left = ''; gun.style.top = ''; gun.classList.remove('pick', 'drag'); }
            function tipPt() { var r = gun.getBoundingClientRect(); return [r.left + r.width * GUN_TIP[0], r.top + r.height * GUN_TIP[1]]; }   // 對準點
            function onBar(x, y) { var bar = q('[data-co=bar]'); if (!bar) return false; var r = bar.getBoundingClientRect(), m = Math.max(8, gun.getBoundingClientRect().width * 0.13); /* 紅點的圓圈碰到條碼就算（家長：紅點大一點比較好對） */ return x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m; }
            function scan() {
              busy = true; armed = false; beep(); gun.classList.add('beep');
              var u = units[k]; sum += u.p;
              screen('<b>' + itemOf(u.id).name + '</b> ' + u.p + ' 元');
              tip('嗶！' + itemOf(u.id).name + ' ' + u.p + ' 元。');
              setTimeout(function () {
                gun.classList.remove('beep'); home();
                itemBox.classList.remove('in'); itemBox.classList.add('out');   // 放進紙袋
                setTimeout(function () {
                  k++; busy = false;
                  if (k < units.length) show();
                  else { itemBox.innerHTML = ''; gun.removeEventListener('pointerdown', down); co.removeEventListener('click', onClick); resolve(); }
                }, 550);
              }, 650);
            }
            function stagePt(x, y) { var r = co.getBoundingClientRect(); return [(x - r.left) / r.width * 100, (y - r.top) / r.height * 100]; }
            function down(e) {
              if (busy) return;
              e.preventDefault(); try { gun.setPointerCapture(e.pointerId); } catch (x) {}
              var r = gun.getBoundingClientRect(); drag = { x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
            }
            function move(e) {
              if (!drag) return;
              if (!drag.moved && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 8) return;
              drag.moved = true; armed = false; gun.classList.add('drag'); gun.classList.remove('pick');
              var p = stagePt(e.clientX - drag.dx, e.clientY - drag.dy); gun.style.left = p[0] + '%'; gun.style.top = p[1] + '%';
              var t = tipPt(); if (onBar(t[0], t[1])) { drag = null; scan(); }
            }
            function up() {
              if (!drag) return;
              var d = drag; drag = null;
              if (!d.moved) { armed = !armed; gun.classList.toggle('pick', armed); tip(armed ? '再點商品上的條碼！' : '拿起條碼槍，紅點對準條碼「嗶」一下！'); return; }
              home(); tip('找找看條碼在哪裡？紅點要對準黑白線的條碼喔！', true);
            }
            function onClick(e) {
              if (busy || e.target.closest('[data-co=gun]')) return;
              if (e.target.closest('[data-co=bar]')) {
                if (!armed) { tip('先拿條碼槍：點條碼槍，或把它拖到條碼上。', true); shake(gun); return; }
                var br = q('[data-co=bar]').getBoundingClientRect(), cr = co.getBoundingClientRect(), gr = gun.getBoundingClientRect();   // 槍頭移到條碼上
                gun.style.left = ((br.left + br.width / 2 - gr.width * GUN_TIP[0] - cr.left) / cr.width * 100) + '%';
                gun.style.top = ((br.top + br.height / 2 - gr.height * GUN_TIP[1] - cr.top) / cr.height * 100) + '%';
                scan(); return;
              }
              if (e.target.closest('[data-co=item]')) tip('找找看條碼在哪裡？要對準黑白線的條碼喔！', true);
            }
            gun.addEventListener('pointerdown', down); gun.addEventListener('pointermove', move);
            gun.addEventListener('pointerup', up); gun.addEventListener('pointercancel', function () { drag = null; home(); });
            co.addEventListener('click', onClick);
            show();
          });
        }
        // ---- 計算機：照著亮起來的鍵按（按錯只提示） ----
        function calc(keys, head, ans) {
          return new Promise(function (resolve) {
            var i = 0, shown = '';
            var KEYS = ['7', '8', '9', 'C', '4', '5', '6', '−', '1', '2', '3', '+', '0', '00', '.', '='];
            panel.hidden = false;
            panel.innerHTML = '<div class="co-calc">' + head + '<div class="cc"><div class="cc-scr" data-cc="scr">0</div><div class="cc-keys">' +
              KEYS.map(function (x) { return '<button type="button" data-k="' + x + '">' + x + '</button>'; }).join('') + '</div></div></div>';
            var sc = panel.querySelector('[data-cc=scr]');
            function lit() {
              [].forEach.call(panel.querySelectorAll('[data-k]'), function (b) { b.classList.toggle('next', b.getAttribute('data-k') === keys[i]); });
              if (i < keys.length) tip('按亮亮的「' + keys[i] + '」' + (i ? '' : '開始') + '！');
            }
            panel.querySelector('.cc-keys').onclick = function (e) {
              var b = e.target.closest('[data-k]'); if (!b || i >= keys.length) return;
              var key = b.getAttribute('data-k');
              if (key !== keys[i]) { shake(b); tip('不是這個鍵喔！按亮亮的「' + keys[i] + '」。', true); return; }
              i++;
              if (key === '=') { sc.innerHTML = '<small>' + shown + '＝</small>' + ans; lit(); tip('答案是 ' + ans + '！'); setTimeout(function () { resolve(); }, 1100); return; }
              shown += key === '+' ? '＋' : key === '−' ? '－' : key; sc.textContent = shown; lit();
            };
            lit();
          });
        }
        function keysOf(nums, op) { var out = []; nums.forEach(function (n, j) { if (j) out.push(op[j - 1] || op[0]); out = out.concat(String(n).split('')); }); return out.concat('='); }
        // ---- 找零：打開抽屜，點零錢放到上面的盤子；點盤子裡的拿回來 ----
        function giveChange() {
          return new Promise(function (resolve) {
            var tray = [];
            var BOWL = [[1, 28, 52], [5, 54, 60], [10, 82.4, 69.6]];   // 抽屜圖上三個木碗（放大後的位置）
            panel.hidden = false;
            panel.innerHTML = '<div class="co-drawer"><p class="co-need">要找 <b>' + change + '</b> 元</p><div class="co-tray" data-co="tray" aria-label="要找給客人的錢"></div>' +
              '<div class="co-dbox" role="img" aria-label="收銀機的抽屜">' +
              BOWL.map(function (b) { return '<button type="button" class="co-bowl" data-coin="' + b[0] + '" style="left:' + b[1] + '%;top:' + b[2] + '%" aria-label="拿一個 ' + b[0] + ' 元">' + coinHtml(b[0]) + coinHtml(b[0]) + '</button>'; }).join('') +
              '</div><div class="mk-acts" style="margin:6px 0 0"><button type="button" class="btn primary" data-a="give">🪙 找好了</button></div></div>';
            var trayEl = panel.querySelector('[data-co=tray]');
            function draw() {
              var s = tray.reduce(function (a, v) { return a + v; }, 0);
              trayEl.innerHTML = (tray.length ? tray.map(function (v, j) { return coinHtml(v, ' data-back="' + j + '" role="button" aria-label="拿回 ' + v + ' 元"'); }).join('') : '<span>點抽屜裡的零錢，放到這裡</span>') + '<em>' + s + ' 元</em>';
              return s;
            }
            draw();
            tip('打開抽屜了！點零錢，找 ' + change + ' 元給' + g.who + '。');
            panel.querySelector('.co-drawer').onclick = function (e) {
              var c = e.target.closest('[data-coin]'), bk = e.target.closest('[data-back]'), give = e.target.closest('[data-a=give]');
              if (c) { if (tray.length >= 12) return; tray.push(+c.getAttribute('data-coin')); tip('現在有 ' + draw() + ' 元。'); return; }
              if (bk) { tray.splice(+bk.getAttribute('data-back'), 1); tip('拿回來了，現在有 ' + draw() + ' 元。'); return; }
              if (!give) return;
              var s = draw();
              if (s === change) { panel.querySelector('.co-drawer').onclick = null; resolve(tray.slice()); return; }
              shake(give);
              tip(!s ? '盤子還是空的！點抽屜裡的零錢。' : s < change ? '現在是 ' + s + ' 元，還不夠喔！要找 ' + change + ' 元。' : '現在是 ' + s + ' 元，太多了！點盤子裡的零錢拿回來。', true);
            };
          });
        }
        // ---- 狐獴小弟：錢不夠，選一樣放回去（放回後不超過預算都對） ----
        function dropOne() {
          return new Promise(function (resolve) {
            panel.hidden = false;
            panel.innerHTML = '<div class="co-drop"><p class="co-q">' + g.who + '只有 <b>' + o.budget + '</b> 元，總共 <b>' + total + '</b> 元。要放回哪一樣？</p><div class="co-picks">' +
              units.map(function (u, i) { return '<button type="button" data-drop="' + i + '">' + pic(u.id) + itemOf(u.id).name + '<b>' + u.p + ' 元</b></button>'; }).join('') + '</div></div>';
            tip('選一樣放回去，剩下的不能超過 ' + o.budget + ' 元。');
            panel.querySelector('.co-picks').onclick = function (e) {
              var b = e.target.closest('[data-drop]'); if (!b) return;
              var u = units[+b.getAttribute('data-drop')];
              if (total - u.p > o.budget) { shake(b); tip('放回' + itemOf(u.id).name + '，還要 ' + (total - u.p) + ' 元，還是超過 ' + o.budget + ' 元喔！換一樣試試。', true); return; }
              panel.querySelector('.co-picks').onclick = null; resolve(+b.getAttribute('data-drop'));
            };
          });
        }
        function budgetStep() {
          if (!o.budget || total <= o.budget) return null;
          q('[data-co=guest]').src = g.think || g.ask;
          var out = null;
          return talkSeq([L({ who: g.who, img: g.think || g.ask }, '咦？' + total + ' 元？我只有 ' + o.budget + ' 元……'), L(lemoS('list'), '錢不夠的時候，就選一樣放回去吧！')])
            .then(dropOne)
            .then(function (i) {
              out = units.splice(i, 1)[0];
              return calc(keysOf([total, out.p], ['−']), '<p class="co-q">' + total + ' 元，放回' + itemOf(out.id).name + '（' + out.p + ' 元），還要多少？</p>', total - out.p);
            })
            .then(function () {
              total -= out.p; panel.hidden = true; q('[data-co=guest]').src = g.ask; screen('合計 <b>' + total + '</b> 元');
              return talkSeq([L({ who: g.who, img: g.hold || g.ask }, itemOf(out.id).name + '下次再買！這樣 ' + total + ' 元，我的錢夠了！')]);
            });
        }
        var GW = { who: g.who, img: g.ask }, GOK = { who: g.who, img: g.ok };
        var nums = units.map(function (u) { return u.p; });
        return (o.brief ? talkSeq([L(lemoS('wave'), '來結帳吧！用條碼槍的紅點對準條碼「嗶」！')]) :
          talkSeq([L(lemoS('wave'), '結帳要先用條碼槍「嗶」條碼。條碼就是黑白線那一小塊！'), L(lemoS('list'), '拿起條碼槍，讓紅點對準條碼，收銀機就知道是什麼東西、多少錢。')]))
          .then(scanAll)
          .then(function () {
            screen('共 ' + units.length + ' 件');
            return talkSeq([L(lemoS('list'), '全部嗶好了！我們用計算機加起來，看看總共多少錢。')]);
          })
          .then(function () {
            return calc(keysOf(nums, ['+']), '<ul class="co-rcpt">' + units.map(function (u) { return '<li>' + pic(u.id) + itemOf(u.id).name + '<b>' + u.p + ' 元</b></li>'; }).join('') + '</ul>', total);
          })
          .then(function () { panel.hidden = true; screen('合計 <b>' + total + '</b> 元'); return budgetStep(); })
          .then(function () {
            setPay();
            return talkSeq([L(lemoS('wave'), '總共 ' + total + ' 元！'), L({ who: g.who, img: g.coins || g.ask }, total + ' 元喔？給你 ' + paid + ' 元。')]);
          })
          .then(function () {
            q('[data-co=pay]').innerHTML = pay.map(function (v) { return coinHtml(v); }).join('');
            screen('收 <b>' + paid + '</b> 元');
            return talkSeq([L(lemoS('list'), g.who + '給了 ' + paid + ' 元，東西是 ' + total + ' 元。'), L(lemoS('list'), '要找多少錢呢？用計算機算算看！')]);
          })
          .then(function () { return calc(keysOf([paid, total], ['−']), '<p class="co-q">收 ' + paid + ' 元，東西 ' + total + ' 元，要找多少？</p>', change); })
          .then(function () {
            panel.hidden = true; screen('找 <b>' + change + '</b> 元'); q('[data-co=pay]').innerHTML = '';
            return change > 0 ? talkSeq([L(lemoS('surprised'), '要找 ' + change + ' 元！打開抽屜，拿零錢吧！')]).then(giveChange) : null;
          })
          .then(function () {
            panel.hidden = true; q('[data-co=guest]').src = g.ok; screen('謝謝光臨');
            return talkSeq([L(GOK, change > 0 ? '找我 ' + change + ' 元，剛剛好！算得好清楚，謝謝你喔。' : '剛剛好！謝謝你喔。'), o.brief ? L(lemoS('wave'), '結帳完成！') : L(lemo('wave'), '嗶條碼、加一加、算找零，結帳完成！')]);
          })
          .then(function () { co.remove(); });
      }
      /** 第 65 格結尾：陸龜奶奶來買東西（用說的，沒有清單）→ 結帳 */
      function granny() {
        step('第 65 格｜陸龜奶奶來買東西');
        return talkSeq([L(TORT, '萊莫，我又來了！今天想買一點東西。'), L(TORT, '我要買' + sayOrder(GRANNY_BUY) + '。'),
          L(lemo('awkward'), '好的！……咦？奶奶剛剛說要買什麼？'), L(M1, '我來幫忙拿！記不清楚的話，就請奶奶再說一次。')])
          .then(function () { return stageFetch(GRANNY, GRANNY_BUY); })
          .then(function () { return talkSeq([L(TORT_OK, '對對對，就是這些！'), L(lemoS('wave'), '我們到櫃台結帳吧！')]); })
          .then(function () { step('第 65 格｜結帳'); return checkout(GRANNY, GRANNY_BUY, [50]); });
      }
      // ================= 2026-12-10 超市小店員（家長 12-09 規格、12-10：一次 2 位客人、每天第 1 次 ⭐5；2026-12-12 併進小小職人超市打工，不再給星） =================
      // 前 4 位客人依序、內容固定（第一次好教）；之後隨機客人、隨機商品和價格（18～57 元）。
      var GUESTS = {
        tortoise: { who: '陸龜奶奶', ask: M + 'guest_tortoise_ask.webp', ok: M + 'guest_tortoise_thanks.webp' },
        marmot: { who: '土撥鼠爸爸', ask: M + 'guest_marmot_ask.webp', ok: M + 'guest_marmot_thanks.webp', oops: M + 'guest_marmot_oops.webp' },
        armadillo: { who: '犰狳阿姨', ask: M + 'guest_armadillo_ask.webp', ok: M + 'guest_armadillo_thanks.webp', forgot: M + 'guest_armadillo_forgot.webp' },
        meerkat: { who: '狐獴小弟', ask: M + 'guest_meerkat_ask.webp', ok: M + 'guest_meerkat_thanks.webp', coins: M + 'guest_meerkat_coins.webp', think: M + 'guest_meerkat_think.webp', hold: M + 'guest_meerkat_hold.webp' }
      };
      var CLERK_ORDER = ['tortoise', 'marmot', 'armadillo', 'meerkat'];
      var FIXED = {   // 第一次來的固定內容
        tortoise: [{ id: 'banana', n: 1, p: 12 }, { id: 'milk', n: 2, p: 9 }, { id: 'tissue', n: 1, p: 18 }],
        marmot: { list: [{ id: 'apple', n: 2, p: 9 }, { id: 'egg', n: 1, p: 18 }], from: 'apple', to: { id: 'banana', n: 2, p: 12 } },   // 家長：籃子有蘋果後才說換成香蕉
        armadillo: { list: [{ id: 'carrot', n: 2, p: 6 }, { id: 'rice', n: 1, p: 21 }, { id: 'soap', n: 1, p: 12 }], pre: { carrot: 1, rice: 1, orange: 1 } },   // 數量錯、多拿、少拿
        meerkat: [{ id: 'orange', n: 1, p: 12 }, { id: 'toast', n: 1, p: 15 }, { id: 'milk', n: 1, p: 9 }]   // 36 元 > 30 元，放回哪一樣都夠（2026-12-20 ×3）
      };
      function rnd(n) { return Math.floor(Math.random() * n); }
      function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
      function sum(rows) { return rows.reduce(function (s, r) { return s + r.n * r.p; }, 0); }
      function clone(rows) { return rows.map(function (r) { return { id: r.id, n: r.n, p: r.p }; }); }
      /** 隨機：kinds 樣、每樣最多 maxN 個、照價格表；總價 18～57 元（不要剛好整十元；2026-12-20 價格 ×3） */
      function genRows(kinds, maxN, not) {
        for (var t = 0; t < 200; t++) {
          var rows = shuffle(ITEMS.map(function (it) { return it.id; }).filter(function (id) { return (not || []).indexOf(id) < 0; })).slice(0, kinds)
            .map(function (id) { return { id: id, n: 1 + rnd(maxN), p: itemOf(id).p }; });
          var T = sum(rows);
          if (T >= 18 && T <= 57 && T % 10) return rows;
        }
        return clone(FIXED.tortoise);
      }
      /** 客人給的錢（2026-12-20：30 元以下給 10 元硬幣湊到整十、31～50 給一個 50 元、超過 50 給 50＋10） */
      function payFor(total) { return total > 50 ? [50, 10] : total > 30 ? [50] : Array(Math.ceil(total / 10)).fill(10); }
      function scenario(kind, fixed) {
        if (kind === 'tortoise') return { rows: fixed ? clone(FIXED.tortoise) : genRows(2 + rnd(2), 2) };
        if (kind === 'marmot') {
          if (fixed) return { rows: clone(FIXED.marmot.list), from: FIXED.marmot.from, to: Object.assign({}, FIXED.marmot.to) };
          for (var t = 0; t < 200; t++) {
            var rows = genRows(2, 2), x = rows[rnd(rows.length)], y = genRows(1, 1, rows.map(function (r) { return r.id; }))[0];
            y = { id: y.id, n: x.n, p: y.p };
            var T = sum(rows) - x.n * x.p + y.n * y.p;
            if (T >= 18 && T <= 57 && T % 10) return { rows: rows, from: x.id, to: y };
          }
          return { rows: clone(FIXED.marmot.list), from: FIXED.marmot.from, to: Object.assign({}, FIXED.marmot.to) };
        }
        if (kind === 'armadillo') {
          if (fixed) return { rows: clone(FIXED.armadillo.list), pre: Object.assign({}, FIXED.armadillo.pre) };
          var L3 = genRows(3, 2), pre = {}; L3.forEach(function (r) { pre[r.id] = r.n; });
          shuffle(['miss', 'extra', 'qty']).slice(0, 1 + rnd(2)).forEach(function (k, i) {   // 1～2 個錯
            var r = L3[i];
            if (k === 'miss') delete pre[r.id];
            if (k === 'qty') pre[r.id] = r.n === 1 ? 2 : r.n - 1;
            if (k === 'extra') { var x = genRows(1, 1, L3.map(function (q) { return q.id; }))[0]; pre[x.id] = 1; }
          });
          return { rows: L3, pre: pre };
        }
        // 狐獴小弟：3 樣各 1 個，總共 33～45 元（超過 30 元零用錢，2026-12-20 ×3）
        if (fixed) return { rows: clone(FIXED.meerkat) };
        for (var u = 0; u < 200; u++) {
          var m = shuffle(ITEMS.map(function (it) { return it.id; })).slice(0, 3).map(function (id) { return { id: id, n: 1, p: itemOf(id).p }; }), S = sum(m);
          if (S >= 33 && S <= 45 && m.every(function (r) { return S - r.p <= 30; })) return { rows: m };
        }
        return { rows: clone(FIXED.meerkat) };
      }
      function oneGuest(kind, i, fixed) {
        var g = GUESTS[kind], sc = scenario(kind, fixed), rows = sc.rows, GA = { who: g.who, img: g.ask };
        step('小店員｜' + (i + 1) + '／2 ' + g.who);
        var go;
        if (kind === 'tortoise') {
          go = talkSeq([L(GA, '你好！我要買' + sayOrder(rows) + '。'), L(lemoS('list'), '奶奶用說的，要仔細聽喔！記不得就請奶奶再說一次。')])
            .then(function () { return stageFetch(g, rows); });
        } else if (kind === 'marmot') {
          var changed = false, crossed = [];
          go = talkSeq([L(GA, '你好！這是我的購物清單，可以幫我拿嗎？'), L(lemoS('list'), '照著清單拿就對了！')])
            .then(function () {
              return stageFetch(g, rows, { list: true, crossed: crossed, tip: '照著下面的清單，到貨架拿東西。',
                onTake: function (id) {
                  if (changed || id !== sc.from) return null;
                  changed = true;
                  var x = rows.filter(function (r) { return r.id === sc.from; })[0];
                  return talkSeq([L({ who: g.who, img: g.oops }, '啊！不好意思……我改變主意了！' + itemOf(x.id).name + '不要了，改成' + NUM[sc.to.n] + unit(sc.to.id) + itemOf(sc.to.id).name + '！'),
                    L(lemoS('list'), '沒關係！清單上把' + itemOf(x.id).name + '劃掉，加上' + itemOf(sc.to.id).name + '。'), L(lemoS('wave'), '已經拿的' + itemOf(x.id).name + '，要放回去喔！')])
                    .then(function () { crossed.push(x); rows.splice(rows.indexOf(x), 1, sc.to); setTimeout(function () { tip('清單改了！把' + itemOf(x.id).name + '放回去，再去拿' + NUM[sc.to.n] + unit(sc.to.id) + itemOf(sc.to.id).name + '。'); }, 0); });
                } });
            });
        } else if (kind === 'armadillo') {
          go = talkSeq([L(GA, '我照著清單，自己拿好了！'), L({ who: g.who, img: g.forgot }, '可是……好像怪怪的？可以幫我對一對嗎？'),
            L(lemoS('list'), '我們一樣一樣對：清單上有沒有、數量對不對！多的放回去，少的去貨架拿。')])
            .then(function () { return stageFetch(g, rows, { list: true, pre: sc.pre, done: '檢查好了', tip: '一樣一樣對清單和籃子：多的點它放回去，少的去貨架拿。' }); });
        } else {
          go = talkSeq([L({ who: g.who, img: g.coins }, '我有 30 元零用錢！'), L({ who: g.who, img: g.hold }, '我要買' + sayOrder(rows) + '！'), L(lemoS('list'), '好！我們去櫃台結帳。')]);
        }
        return go
          .then(function () { if (kind !== 'meerkat') return talkSeq([L({ who: g.who, img: g.ok }, '對，就是這些！'), L(lemoS('wave'), '我們到櫃台結帳吧！')]); })
          .then(function () { return checkout(g, rows, kind === 'meerkat' ? [10, 10, 10] : payFor, { brief: true, budget: kind === 'meerkat' ? 30 : 0 }); });
      }
      /** 一次 2 位客人；opt.clerkN＝之前接過幾位（前 4 位依序、內容固定），opt.guests 可以指定（試玩用） */
      function clerk(inJob) {
        setup65();
        var n0 = opt.clerkN || 0, ks = opt.guests || [0, 1].map(function (i) { return n0 + i < 4 ? CLERK_ORDER[n0 + i] : null; });
        if (!ks[0]) ks[0] = CLERK_ORDER[rnd(4)];
        if (!ks[1]) { var rest = CLERK_ORDER.filter(function (k) { return k !== ks[0]; }); ks[1] = rest[rnd(rest.length)]; }
        var fx = function (i) { return opt.guests ? true : n0 + i < 4; };
        return (inJob ? Promise.resolve() : talkSeq([L(lemo('wave'), '今天你來當超市小店員！'), L(lemo('list'), '客人要買東西，我們幫忙拿、幫忙結帳！')]))
          .then(function () { return oneGuest(ks[0], 0, fx(0)); })
          .then(function () { return oneGuest(ks[1], 1, fx(1)); })
          .then(function () { return talkSeq([L(lemo('wave'), '兩位客人都買到東西了！謝謝你，小店員！')]); })
          .then(function () { if (opt.test && !inJob) toast('🧑‍💼 超市小店員完成（試玩，不會存檔）', 'pos'); });
      }

      // ---------- 2026-12-12 小小職人：萊莫超市打工（docs/earth/LITTLE_PRO_PLAN.md）----------
      // opt.job＝今天的工作（store.startJob 指派）、opt.seed＝日期＋孩子（同一天重來內容一樣）、opt.pay＝薪水
      var JOBS = {
        shelf: { icon: '📦', name: '整理貨架', say: '倉庫送來一箱新貨，先幫我上架；剛剛客人多，有些商品被放錯地方了，等一下也要放回去！' },
        clerk: { icon: '🧑‍💼', name: '超市小店員', say: '今天客人很多，幫我招呼客人：拿東西、結帳找錢！' }
      };
      function seeded(str) {
        var x = 0; for (var i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) >>> 0;
        return function () { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 8) / 16777216; };
      }
      function shuffleR(a, R) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
      function jobCard(J) {
        return new Promise(function (resolve) {
          var c = document.createElement('div'); c.className = 'mk-job'; c.setAttribute('data-testid', 'job-card');
          c.innerHTML = '<div><small>今天的工作</small><i>' + J.icon + '</i><b>' + J.name + '</b><button type="button" class="btn primary" data-a="go">開始工作！</button></div>';
          stage.appendChild(c);
          c.querySelector('[data-a=go]').addEventListener('click', function () { c.remove(); resolve(); });
        });
      }
      /** 補貨上架：n 樣商品不在貨架上，打開貨箱一樣一樣放回對的區 */
      function jobStock(R, ids) {
        ids.forEach(function (id) { var e = itemEl(id); if (e) e.remove(); delete where[id]; });
        return new Promise(function (resolve) {
          bottom.innerHTML = '<div class="mk-tray"><button type="button" class="box" data-a="box"><img src="' + h(M + 'cargo_box_closed.webp') + '" alt="">點一下，打開貨箱！</button></div>';
          tip('倉庫送來一箱新貨。');
          bottom.querySelector('[data-a=box]').addEventListener('click', resolve);
        }).then(function () {
          tip('看區域標籤，把貨箱裡的東西放進對的區。');
          return stageSort(ids, { chip: true, head: '<p><img src="' + h(M + 'cargo_box_open.webp') + '" alt="">貨箱打開了！把 ' + ids.length + ' 樣東西放進對的區：</p>' });
        }).then(function () { return talkSeq([L(lemo('wave'), '全部上架了！貨架又滿滿的了！')]); });
      }
      /** 整理放錯的商品：n 樣商品被放到別區的空格，找出來拖回原本的家 */
      function jobTidy(R, ids) {
        var used = {};
        ITEMS.forEach(function (it) { used[it.zone + it.slot] = true; });
        ids.forEach(function (id) {
          var own = itemOf(id).zone, opts = [];
          ZONES.forEach(function (z) { if (z.id === own) return; for (var sl = 0; sl < 6; sl++) if (!used[z.id + sl]) opts.push({ zone: z.id, slot: sl }); });
          var w = opts[Math.floor(R() * opts.length)]; used[w.zone + w.slot] = true;
          put(id, { zone: w.zone, slot: w.slot, r: Math.round(R() * 16 - 8) }); itemEl(id).classList.add('wrong');
        });
        step('小小職人｜整理放錯的商品');
        return talkSeq([L(lemoS('surprised'), '咦？剛剛客人多，有幾樣東西跑錯家了！'), L(lemoS('list'), '幫我找出來，放回原本的家！')])
          .then(function () { return stageFix(ids); })
          .then(function () { return talkSeq([L(lemo('wave'), '每樣東西都回家了！客人一下子就找得到！')]); });
      }
      /** 發薪水：萊莫遞上島嶼幣（真的加錢在 earth.js 的 store.payJob） */
      function payDay() {
        var pay = opt.pay || 10;
        return talkSeq([L(lemo('wave'), '辛苦了！工作完成！這是今天的薪水：島嶼幣 ' + pay + ' 元！')]).then(function () {
          return new Promise(function (resolve) {
            var coins = []; for (var v = pay; v > 0;) { var c = v >= 10 ? 10 : v >= 5 ? 5 : 1; coins.push(c); v -= c; }
            bottom.innerHTML = '<div class="mk-pay" data-testid="job-pay">' + coins.map(function (c) { return coinHtml(c); }).join('') + '<b>🪙 島嶼幣 +' + pay + ' 元</b>' +
              '<button type="button" class="btn primary" data-a="take">收下薪水</button></div>';
            tip('收下薪水吧！');
            bottom.querySelector('[data-a=take]').addEventListener('click', function () { bottom.innerHTML = ''; resolve(); });
          });
        }).then(function () {
          return talkSeq([L(lemo('list'), '明天也歡迎再來幫忙喔！')]);
        }).then(function () { if (opt.test) toast('🧑‍🍳 小小職人完成：主線會得到島嶼幣 ' + pay + ' 元（試玩，不會存檔）', 'pos'); });
      }
      // ---------- 2026-12-12 家長：整理貨架每次不同——補貨後隨機一個小狀況（都用現有的圖；opt.event 可以指定，試玩用） ----------
      var EVENTS = ['blanket', 'sign', 'tilt', 'ask'];
      /** 箱底有萊莫的小被被（家長 12-12：從水島帶來的那條，圖沿用 images/water/items/blanket.webp）：不是商品的東西，要先問問看是誰的 */
      function evBlanket() {
        step('小小職人｜箱底還有東西？');
        var BB = { who: '', img: 'images/water/items/blanket.webp' };
        return talkSeq([L(BB, '（貨箱底下，還有一條軟軟的、有黃色星星的小被被……）'),
          L(BB, '這不是超市的商品耶，要怎麼辦呢？', { choices: [{ label: '放到貨架上賣', val: 'sell' }, { label: '交給萊莫問問看', val: 'ask' }] })])
          .then(function (v) {
            return talkSeq((v === 'sell' ? [L(lemoS('surprised'), '等一下！這不是商品，不能賣！')] : [])
              .concat([L(lemo('surprised'), '天啊……我的小被被！你怎麼在這裡？'),
                L(lemo('wave'), '謝謝你，' + (child ? child.name : '小幫手') + '！不知道是誰的東西，先問問看就對了。')]));
          });
      }
      /** 一塊區域標籤掉了：看那一區放什麼，從 3 張標籤選對的貼回去 */
      function evSign(R) {
        var z = ZONES[Math.floor(R() * ZONES.length)], s = stage.querySelector('[data-sign="' + z.id + '"]');
        s.innerHTML = ''; s.classList.remove('done');
        var opts = shuffleR(shuffleR(ZONES.filter(function (x) { return x.id !== z.id; }), R).slice(0, 2).concat([z]), R);
        step('小小職人｜標籤掉了');
        return talkSeq([L(lemoS('surprised'), '哎呀！有一塊區域標籤掉下來了！'), L(lemoS('list'), '看看那一區放的是什麼，把對的標籤貼回去！')]).then(function () {
          return new Promise(function (resolve) {
            bottom.innerHTML = '<div class="mk-tray cards">' + opts.map(function (x) { return '<button type="button" class="ti" data-drag="' + x.id + '" aria-label="' + x.name + '標籤">' + card(x) + '</button>'; }).join('') + '</div>';
            el.classList.add('signs');
            tip('哪一塊木牌空空的？把對的標籤貼上去！');
            function signs() { return [].slice.call(stage.querySelectorAll('.mk-sign:not(.done)')); }
            var k = dnd({
              root: bottom, targets: signs, ghost: function (id) { return card(zoneOf(id)); }, cardGhost: true,
              pickTip: function () { return '好，現在點空空的木牌。'; },
              drop: function (id, t) {
                if (!t) { tip('要貼到空空的木牌上喔！', true); return; }
                if (id !== z.id) {
                  var ids = Object.keys(where).filter(function (x) { return where[x] === z.id; });
                  tip('這塊木牌下面放的是' + ids.map(function (x) { return itemOf(x).name; }).join('、') + '，是「' + zoneOf(id).name + '」嗎？再看看！', true); shake(t); return;
                }
                hang(z.id); k.off(); el.classList.remove('signs'); bottom.innerHTML = ''; tip(z.name + '的標籤貼回去了！');
                setTimeout(resolve, 700);
              }
            });
          });
        }).then(function () { return talkSeq([L(lemo('wave'), '標籤回來了！客人又看得懂了！')]); });
      }
      /** 3 樣商品倒了：點一下扶正（skip＝等一下要放錯的，不選） */
      function evTilt(R, skip) {
        var ids = shuffleR(ITEMS.map(function (it) { return it.id; }).filter(function (id) { return skip.indexOf(id) < 0; }), R).slice(0, 3);
        ids.forEach(function (id) { var it = itemOf(id); put(id, { zone: it.zone, slot: it.slot, r: R() < 0.5 ? -82 : 82 }); itemEl(id).classList.add('tilt'); });
        step('小小職人｜商品倒了');
        return talkSeq([L(lemoS('surprised'), '哎呀，剛剛有人撞到貨架，有 3 樣東西倒了！'), L(lemoS('list'), '找到倒下來的東西，點一下把它扶正！')]).then(function () {
          return new Promise(function (resolve) {
            var left = ids.length;
            tip('哪些東西倒下來了？點一下把它扶正！');
            bottom.innerHTML = '<div class="mk-hintbar"><button type="button" class="btn" data-a="hint">💡 提示：哪些倒了？</button></div>';
            bottom.querySelector('[data-a=hint]').addEventListener('click', function () {
              stage.querySelectorAll('.mk-it.tilt').forEach(function (e) { e.classList.add('hint'); });
              tip('閃閃的就是倒下來的東西！');
            });
            function onTap(e) {
              var t = e.target.closest('.mk-it.tilt'); if (!t) return;
              var id = t.getAttribute('data-it'); t.classList.remove('tilt', 'hint'); home(id); left--;
              tip(itemOf(id).name + '扶好了！（' + (ids.length - left) + '／' + ids.length + '）');
              if (!left) { stage.removeEventListener('click', onTap); bottom.innerHTML = ''; setTimeout(resolve, 700); }
            }
            stage.addEventListener('click', onTap);
          });
        }).then(function () { return talkSeq([L(lemo('wave'), '都站好了！排得整整齊齊！')]); });
      }
      /** 客人問路：問 2 樣東西在哪一區，點對的區 */
      function evAsk(R) {
        var gk = ['tortoise', 'armadillo', 'marmot'][Math.floor(R() * 3)], g = GUESTS[gk];
        var ids = shuffleR(ITEMS.map(function (it) { return it.id; }), R).slice(0, 2);
        step('小小職人｜客人問路');
        function one(i) {
          var it = itemOf(ids[i]), miss = 0;
          return talkSeq([L({ who: g.who, img: g.ask }, (i ? '還有，' : '不好意思，請問') + it.name + '放在哪一區呢？')]).then(function () {
            return new Promise(function (resolve) {
              stage.setAttribute('data-ask', it.zone);   // 自動測試看答案用
              zoneEls().forEach(function (z) { z.classList.add('pickme'); });
              tip(it.name + '在哪一區？看看標籤，點那一區！');
              function onZone(e) {
                var z = e.target.closest('.mk-zone'); if (!z) return;
                if (z.getAttribute('data-zone') !== it.zone) {
                  miss++; shake(z);
                  if (miss > 1) { want(it.zone); tip(zoneOf(it.zone).hint(it.name), true); } else tip('那一區沒有' + it.name + '喔，看看標籤再找找！', true);
                  return;
                }
                stage.removeEventListener('click', onZone); stage.removeAttribute('data-ask'); want(null);
                zoneEls().forEach(function (x) { x.classList.remove('pickme'); });
                tip(it.name + '在' + zoneOf(it.zone).name + '！'); setTimeout(resolve, 500);
              }
              stage.addEventListener('click', onZone);
            });
          });
        }
        return one(0).then(function () { return one(1); })
          .then(function () { return talkSeq([L({ who: g.who, img: g.ok }, '有標籤真好找！謝謝你喔！'), L(lemo('wave'), '你回答得好清楚！')]); });
      }
      function jobEvent(R, ev, skip) { return ev === 'blanket' ? evBlanket() : ev === 'sign' ? evSign(R) : ev === 'tilt' ? evTilt(R, skip) : evAsk(R); }
      function job() {
        var kind = JOBS[opt.job] ? opt.job : 'shelf', J = JOBS[kind], R = seeded(String(opt.seed || Date.now()));
        // 整理貨架：補貨 5 樣＋放錯 3 樣（不重複），長度和小店員差不多
        var all = shuffleR(ITEMS.map(function (it) { return it.id; }), R), box = all.slice(0, 5), wrong = all.slice(5, 8);
        var ev = EVENTS.indexOf(opt.event) >= 0 ? opt.event : EVENTS[Math.floor(R() * EVENTS.length)];
        setup65();
        step('小小職人｜' + J.name);
        return talkSeq([L(lemo('wave'), (child ? child.name + '，' : '') + '今天來超市幫忙吧！'), L(lemo('list'), '今天的工作是──')])
          .then(function () { return jobCard(J); })
          .then(function () { return talkSeq([L(lemo('list'), J.say)]); })
          .then(function () { return kind === 'shelf' ? jobStock(R, box).then(function () { return jobEvent(R, ev, wrong); }).then(function () { return jobTidy(R, wrong); }) : clerk(true); })
          .then(function () { step('小小職人｜發薪水'); return payDay(); });
      }
      function tile65() {
        setup65();
        var saved = SL.clean(opt.list);
        st = saved || { phase: 'make', list: [], basket: {}, checked: {}, distracted: false };
        var resume = !!(saved && (saved.phase !== 'make' || saved.list.length));
        var go = resume ? talkSeq([L(lemo('list'), '我們的購物清單還在！接著做吧！')]) : opening65();
        return go
          .then(function () {
            if (st.phase !== 'make') return;
            step('第 65 格｜做清單');
            return stageMake().then(function () {
              st.phase = 'shop'; save65();
              return talkSeq([L(lemo('surprised'), '清單寫好了！'), L(lemo('list'), '現在照著清單去拿東西。拿對數量，就在清單上打勾！')]);
            });
          })
          .then(function () { step('第 65 格｜照清單採買'); return stageShop(); })
          .then(function () {
            return talkSeq([L(lemo('wave'), '每一樣都對了！'), L(lemo('list'), '我的腦袋還是常常忘記事情，但是現在的我，已經慢慢知道忘記的時候該怎麼辦了！')]);
          })
          // 2026-12-19 家長：第 65 格拆開（陸龜奶奶移到第 59 格）：清單＋採買做完 → 小板板（二）→ 帶食材去找小莉（接下一張地圖）
          .then(board2)
          .then(function () { return talkSeq([L(lemo('box'), '走吧！我們把食材送去給小莉！')]); })
          .then(function () { if (opt.test) toast('🛒 第 65 格完成：主線會得到 ⭐3 和「萊莫的小板板（二）」（試玩，不會存檔）', 'pos'); });
      }
      function tile65b() {
        setup65();
        return talkSeq([L(lemo('wave'), (child ? child.name + '，' : '') + '你來了！陸龜奶奶剛好要來買東西喔！')])
          .then(granny)   // 2026-12-09 家長：陸龜奶奶買東西＋結帳（嗶條碼、計算機、找零）；2026-12-19 移到第 59 格
          .then(function () { return talkSeq([L(lemo('list'), '謝謝你幫忙！對了，小莉請我準備晚餐的食材……'), L(lemo('wave'), '走到第 65 格，我們一起做購物清單吧！')]); })
          .then(function () { if (opt.test) toast('🛒 第 59 格完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos'); });
      }

      var log1 = opt.findLog || null, log2 = null;
      function tile50() {
        step('第 50 格｜開場');
        // 開場：亂放的 6 樣先擺好
        Object.keys(MESS).forEach(function (id) { put(id, MESS[id]); });
        tip('萊莫的超市……東西好像有點亂？');
        return talkSeq([L(TORT, '請問，雞蛋放在哪裡呢？'), L(lemo('wave'), '雞蛋在……那邊！'), L(lemo('confused'), '咦？怎麼是麵包？'),
          L(NAR, '（萊莫翻了三個貨架，才在牙膏旁邊找到雞蛋）'), L(TORT_OK, '找到了就好，謝謝你喔。'),
          L(lemo('awkward'), '唉……超市的東西實在太多了，我常常忘記自己把商品放在哪裡。'), L(lemo('box'), '每天光是找東西，就要花好多時間。'),
          L(M1, '我們一起想辦法，讓找東西變簡單吧！'), L(lemo('list'), '我要找紅蘿蔔、牛奶和牙膏，可以先幫我找找看嗎？')])
          .then(function () { step('第 50 格｜1／3 找東西'); return stageFind(false); })
          .then(function (r) {
            log1 = r;
            if (opt.onFind) opt.onFind(r);
            tip('花了 ' + r.sec + ' 秒，翻了 ' + r.opens + ' 次貨架。');
            return talkSeq([L(lemo('list'), '我們記下來：這次花了 ' + r.sec + ' 秒，翻了 ' + r.opens + ' 次貨架。'), L(lemo('box'), '東西太多了！我們先把這 6 樣放回去，其他的先收進倉庫的貨箱。'), L(lemo('wave'), '先把同一類的東西放在一起吧！')]);
          })
          .then(function () {
            step('第 50 格｜2／3 分類'); clearItems();
            return zoneTour(FIRST);
          })
          .then(function () { return talkSeq([L(lemo('surprised'), '同一類放在一起，看起來清楚多了！'), L(lemo('list'), '再做幾張標籤，大家一看就知道吧！')]); })
          .then(function () { step('第 50 格｜3／3 標籤'); return stageLabels(); })
          .then(function () {
            return talkSeq([L(lemo('wave'), '分類讓我們知道要去哪裡找，固定位置讓我們知道放在哪一格！'),
              L(lemo('wave'), '哇，貨架變得好整齊！'), L(lemo('box'), '可是……倉庫裡還有一箱貨等著上架。')]);
          })
          .then(function () { if (opt.test) toast('🛒 第 50 格完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos'); });
      }
      function setup55() {
        // 只玩第 55 格：第 50 格整理好的樣子
        clearItems();
        FIRST.forEach(function (id) { home(id); labelSlot(id); });
        ZONES.forEach(function (z) { hang(z.id); });
      }
      function tile55() {
        step('第 55 格｜4／6 貨箱上架');
        stage.querySelectorAll('.mk-it.found').forEach(function (e) { e.classList.remove('found'); });
        return talkSeq([L(lemo('box'), '倉庫裡那箱貨，這次也一起把它們上架吧！')])
          .then(function () {
            return new Promise(function (resolve) {
              bottom.innerHTML = '<div class="mk-tray"><button type="button" class="box" data-a="box"><img src="' + h(M + 'cargo_box_closed.webp') + '" alt="">點一下，打開貨箱！</button></div>';
              tip('倉庫裡搬來那一箱貨。');
              bottom.querySelector('[data-a=box]').addEventListener('click', resolve);
            });
          })
          .then(function () {
            tip('看區域標籤，把貨箱裡的東西放進對的區。放好會自動貼上小標籤（點貨架靠近看就看得到）。');
            return stageSort(BOX, { chip: true, head: '<p><img src="' + h(M + 'cargo_box_open.webp') + '" alt="">貨箱打開了！把 10 樣東西放進對的區：</p>' });
          })
          .then(function () { return talkSeq([L(lemo('wave'), '全部上架了！每樣東西都有自己的家。')]); })
          .then(function () { step('第 55 格｜5／6 放錯了'); return stageMistake(); })
          .then(function () { return talkSeq([L(lemo('list'), '有標籤，一眼就看出哪裡放錯了！'), L(lemo('list'), '再找一次紅蘿蔔、牛奶和牙膏，看看這次怎麼樣？')]); })
          .then(function () { step('第 55 格｜6／6 再找一次'); return stageFind(true); })
          .then(function (r) {
            log2 = r;
            return compare(log1, r);
          })
          .then(function (slower) {
            return talkSeq([L(lemo('surprised'), slower ? '這次每樣都知道在哪一區！' : '哇！這次一下子就找到了！'),
              L(lemo('wave'), '原來不需要努力記住所有商品的位置，只要讓它們有固定的家，忘記的時候就可以看看標籤！'),
              L(lemo('list'), '我想，我也可以在自己的房間試試這個方法！')]);
          })
          .then(board)
          .then(function () { if (opt.test) toast('🛒 第 55 格完成：主線會得到星星和「萊莫的小板板」（試玩，不會存檔）', 'pos'); });
      }

      // ================= 2026-12-19 土島小遊戲「萊莫的快手補貨」（docs/earth/EARTH_MINIGAMES_PLAN.md） =================
      // 客人說要買什麼（上面有單子：圖＋字），孩子到對的貨架拿進籃子；拿錯只提示、彈回去，不扣分；要的都拿對才換下一位。
      // opt.mode：'challenge'＝一般挑戰（3 關 × 3 位客人：1 樣、2 樣、3 樣含數量，不限時）／'king'＝王者挑戰（限時 2 分鐘，客人一位接一位，算拿對幾樣）
      var qres = null;
      var QUICK_LV = [{ kinds: 1, maxN: 1 }, { kinds: 2, maxN: 1 }, { kinds: 3, maxN: 2 }], QUICK_GUESTS = ['tortoise', 'marmot', 'armadillo', 'meerkat'];
      function quickRows(lv) {
        return shuffle(ITEMS.map(function (it) { return it.id; })).slice(0, lv.kinds).map(function (id) { return { id: id, n: 1 + rnd(lv.maxN) }; });
      }
      /** 一位客人：拿齊了 resolve(true)；o.stop() 回傳 true（時間到）就 resolve(false)。o.onRow()：每拿對一樣（數量剛好）呼叫一次 */
      function quickFetch(g, rows, o) {
        return new Promise(function (resolve) {
          var bk = {}, want = {}, over = false;
          rows.forEach(function (r) { want[r.id] = r.n; });
          zoneEls().forEach(function (z) { z.classList.add('pickme'); });
          QUICK.need = function () { return rows.map(function (r) { return { id: r.id, n: r.n, have: bk[r.id] || 0, zone: itemOf(r.id).zone }; }); };
          function draw(look) {
            var list = rows.map(function (r) { var ok = (bk[r.id] || 0) >= r.n; return '<b data-want="' + r.id + '" data-zone="' + itemOf(r.id).zone + '" data-left="' + (r.n - (bk[r.id] || 0)) + '"' + (ok ? ' class="ok"' : '') + '>' + pic(r.id) + itemOf(r.id).name + ' ' + r.n + ' ' + unit(r.id) + (ok ? ' ✔' : '') + '</b>'; }).join('');
            var b = Object.keys(bk).map(function (id) { return '<span class="qk-got' + (look === id ? ' pop' : '') + '">' + pic(id) + '×' + bk[id] + '</span>'; }).join('');
            bottom.innerHTML = '<div class="mk-shop"><div class="gm-list qk-order" data-testid="qk-order" aria-label="' + g.who + '要買的東西"><img src="' + h(g.ask) + '" alt="" class="qk-face">' + g.who + '要：' + list + '</div>' +
              '<div class="mk-bk" aria-label="' + g.who + '的籃子"><img src="' + h(M + 'basket.webp') + '" alt="籃子">' + (b || '<span>' + g.who + '的籃子還是空的</span>') + '</div></div>';
          }
          function end(v) {
            if (over) return; over = true; clearInterval(chk);
            closeCu(); zoneEls().forEach(function (z) { z.classList.remove('pickme'); });
            stage.removeEventListener('click', onStage); QUICK.need = null; resolve(v);
          }
          var chk = setInterval(function () { if (o.stop && o.stop()) end(false); }, 200);
          function onStage(e) {
            if (over) return;
            var zi = e.target.closest('[data-zi]');
            if (zi && cu) {
              var id = zi.getAttribute('data-zi');
              if (id === 'close') { closeCu(); tip('再點一個貨架，拿' + g.who + '要的東西。'); return; }
              if (!want[id]) { shake(zi); tip('「' + itemOf(id).name + '」' + g.who + '沒有要買喔！看看下面的單子。', true); return; }   // 拿錯：彈回去，只提示
              if ((bk[id] || 0) >= want[id]) { shake(zi); tip(itemOf(id).name + '已經拿夠 ' + want[id] + ' ' + unit(id) + '了！', true); return; }
              bk[id] = (bk[id] || 0) + 1; fly(id, zi.getBoundingClientRect()); draw(id);
              if (bk[id] === want[id]) {
                if (o.onRow) o.onRow();
                var left = rows.filter(function (r) { return (bk[r.id] || 0) < r.n; });
                if (!left.length) { tip('全部拿齊了！'); setTimeout(function () { end(true); }, 450); return; }
                if (!left.some(function (r) { return itemOf(r.id).zone === cu.zid; })) closeCu();   // 這一區要的都拿了：自動關掉特寫
                tip('拿好了' + itemOf(id).name + '！還要' + left.map(function (r) { return itemOf(r.id).name; }).join('、') + '。');
              } else tip('拿了 1 ' + unit(id) + itemOf(id).name + '，還要 ' + (want[id] - bk[id]) + ' ' + unit(id) + '。');
              return;
            }
            var z = e.target.closest('.mk-zone');
            if (z && !cu) { openCu(z.getAttribute('data-zone'), 'gm', {}); tip('點商品，放進' + g.who + '的籃子。'); }
          }
          stage.addEventListener('click', onStage);
          draw(); tip(o.tip || '點貨架，拿' + g.who + '要的東西！');
        });
      }
      function quick() {
        setup65();
        var king = opt.mode === 'king', got = 0, cnt = 0;
        qres = { mode: king ? 'king' : 'challenge', levels: 0, got: 0 };
        function guest() { var k = QUICK_GUESTS[cnt++ % QUICK_GUESTS.length]; return GUESTS[k]; }
        if (!king) {
          var lv = 0, i = 0;
          var lvLoop = function () {
            if (lv >= QUICK_LV.length) return talkSeq([L(lemo('wave'), '3 關都完成了！你是最厲害的快手小幫手！')]);
            return talkSeq([L(lemo('list'), '第 ' + (lv + 1) + ' 關：每位客人要買 ' + QUICK_LV[lv].kinds + ' 樣' + (QUICK_LV[lv].maxN > 1 ? '，還要看清楚數量' : '') + '！')]).then(function () {
              i = 0;
              var one = function () {
                if (i >= 3) { lv++; qres.levels = lv; return lvLoop(); }
                step('🛒 快手補貨｜第 ' + (lv + 1) + ' 關 ' + (i + 1) + '／3');
                var g = guest(), rows = quickRows(QUICK_LV[lv]);
                say({ who: g.who, img: g.ask }, '我要買' + sayOrder(rows) + '！', 2200);
                return quickFetch(g, rows, {}).then(function () { say({ who: g.who, img: g.ok }, '謝謝你！', 900); i++; return wait(500).then(one); });
              };
              return one();
            });
          };
          return talkSeq([L(lemo('wave'), (child ? child.name + '，' : '') + '今天客人好多！'), L(lemo('list'), '照客人的單子，到貨架把東西拿進籃子！拿錯會彈回去，再找找看就好。')]).then(lvLoop);
        }
        var SEC = Math.max(5, Number(opt.seconds) || 120), t0 = 0, timer = null, done = false;
        function hud() { if (!el.isConnected) { clearInterval(timer); done = true; return; } var left = Math.max(0, SEC - Math.floor((Date.now() - t0) / 1000)); step('👑 快手補貨｜⏱ ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) + '｜拿對 ' + got + ' 樣'); if (!left) done = true; }
        return talkSeq([L(lemo('wave'), '王者挑戰！2 分鐘內，客人一位接一位來。'), L(lemo('list'), '看你能拿對幾樣！拿錯會彈回去，不扣分，但是會浪費時間喔！')]).then(function () {
          t0 = Date.now(); hud(); timer = setInterval(hud, 250);
          var one = function () {
            if (done) return;
            var g = guest(), rows = quickRows({ kinds: 1 + rnd(3), maxN: 2 });
            return quickFetch(g, rows, { stop: function () { return done; }, onRow: function () { got++; qres.got = got; hud(); }, tip: '⏱ 快！拿' + g.who + '要的東西！' })
              .then(function (ok) { if (ok && !done) { say({ who: g.who, img: g.ok }, '謝謝！', 700); return one(); } });
          };
          return one();
        }).then(function () {
          clearInterval(timer); qres.got = got; step('👑 快手補貨｜時間到！');
          bottom.innerHTML = '';
          return talkSeq([L(lemo('wave'), '時間到！你拿對了 ' + got + ' 樣東西！')]);
        });
      }
      // part 'board'：只玩小板板拼字卡（自動測試、家長檢查用；opt.board＝1 或 2）
      var flow = part === 'quick' ? quick() : part === 'board' ? boardPuzzle(opt.board || 1) : part === '65' ? tile65() : part === '65b' ? tile65b() : part === '59+65' ? tile65b().then(tile65) : part === 'clerk' ? clerk() : part === 'job' ? job() : part === 'granny' ? (setup65(), granny().then(function () { if (opt.test) toast('🛒 結帳完成（試玩，不會存檔）', 'pos'); })) : part === '55' ? (setup55(), tile55()) : part === '50' ? tile50() : tile50().then(tile55);
      // 主線：右上角「離開」→ 收掉畫面（對話框一起收），回傳 {done:false}；中途離開不算完成
      var quit = new Promise(function (r) {
        var b = $('[data-a=exit]');
        if (b) b.addEventListener('click', function () { var t = document.getElementById('water-talk'); if (t) t.remove(); r({ done: false }); });
      });
      return Promise.race([flow.then(function () { return { done: true, findLog: log1, findLog2: log2, quick: qres }; }), quit])
        .then(function (r) { window.removeEventListener('resize', setU); closeCu(); el.remove(); return r; });
    }

    // ---------------- 試玩選單 #market-test（不寫存檔） ----------------
    function testMenu() {
      style();
      var last = null;   // 這次試玩第 50 格的紀錄（只玩第 55 格時拿來並排）
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'market-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '萊莫的超市試玩');
        el.innerHTML = '<div class="card"><h2>🛒 萊莫的超市（試玩）</h2><p>不會存檔、不給星星。第 50 格：找東西、分類、標籤；第 55 格：貨箱上架、放錯了、再找一次；第 59 格：陸龜奶奶買東西（嗶條碼、計算機、找零）；第 65 格：做清單、照清單採買、結帳前檢查、小板板（二）。背景、商品、客人都是正式圖。</p>' +
          '<button type="button" class="btn" data-part="all">🛒 完整版：第 50＋55 格（6 個階段）</button>' +
          '<button type="button" class="btn" data-part="50">1️⃣ 只玩第 50 格</button>' +
          '<button type="button" class="btn" data-part="55">2️⃣ 只玩第 55 格（第 50 格已整理好）</button>' +
          '<button type="button" class="btn" data-part="65b">3️⃣ 第 59 格：陸龜奶奶來買東西＋結帳</button>' +
          '<button type="button" class="btn" data-part="65">4️⃣ 第 65 格：萊莫的購物清單（做清單、採買、小板板（二））</button>' +
          '<button type="button" class="btn" data-part="granny">🐢 只玩結帳：陸龜奶奶</button>' +
          '<p style="margin:4px 0 0">🎮 土島小遊戲（第 65 格完成後，小遊戲格會出現）：</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 6px">' +
          '<button type="button" class="btn" data-part="quick" data-mode="challenge" data-testid="mk-quick-challenge">🛒 快手補貨・一般挑戰</button>' +
          '<button type="button" class="btn" data-part="quick" data-mode="king" data-testid="mk-quick-king">👑 快手補貨・王者挑戰</button></div>' +
          '<button type="button" class="btn" data-part="job" data-job="shelf">🧑‍🍳 小小職人打工：📦 整理貨架（補貨＋隨機小狀況＋整理放錯）</button>' +
          '<p style="margin:4px 0 0">整理貨架指定小狀況：</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 6px">' +
          '<button type="button" class="btn" data-part="job" data-job="shelf" data-ev="blanket">🧸 箱底的小被被</button>' +
          '<button type="button" class="btn" data-part="job" data-job="shelf" data-ev="sign">🪧 標籤掉了</button>' +
          '<button type="button" class="btn" data-part="job" data-job="shelf" data-ev="tilt">🥫 商品倒了</button>' +
          '<button type="button" class="btn" data-part="job" data-job="shelf" data-ev="ask">🐢 客人問路</button></div>' +
          '<button type="button" class="btn" data-part="job" data-job="clerk">🧑‍🍳 小小職人打工：🧑‍💼 超市小店員（隨機 2 位客人）</button>' +
          '<button type="button" class="btn" data-part="clerk" data-g="tortoise,marmot">🧑‍💼 小店員：陸龜奶奶＋土撥鼠爸爸</button>' +
          '<button type="button" class="btn" data-part="clerk" data-g="armadillo,meerkat">🧑‍💼 小店員：犰狳阿姨＋狐獴小弟</button>' +
          '<button type="button" class="btn primary" data-part="exit" style="text-align:center">離開</button></div>';
        el.addEventListener('click', async function (e) {
          var b = e.target.closest('[data-part]'); if (!b) return;
          var part = b.getAttribute('data-part');
          if (part === 'exit') { el.remove(); resolve(); return; }
          el.hidden = true;
          var gs = b.getAttribute('data-g');
          var r = await play(null, { part: part, mode: b.getAttribute('data-mode'), seconds: window.__cgpQuickSec, exit: part === 'quick', findLog: last, test: true, guests: gs ? gs.split(',') : null, clerkN: gs ? 0 : 4, job: b.getAttribute('data-job'), event: b.getAttribute('data-ev') });
          if (r && r.findLog) last = r.findLog;
          if (r && r.quick) toast(r.quick.mode === 'king' ? '👑 快手補貨：拿對 ' + r.quick.got + ' 樣，小遊戲會得到 ⭐' + ([[12, 8], [8, 5], [4, 3], [0, 1]].filter(function (x) { return r.quick.got >= x[0]; })[0][1]) + (r.quick.got >= 12 ? '＋神祕寶箱' : '') + '（試玩，不會存檔）' : '🛒 快手補貨：過了 ' + r.quick.levels + ' 關，小遊戲會得到 ⭐6＋一般寶箱（試玩，不會存檔）', 'pos');
          el.hidden = false;
        });
        document.body.appendChild(el);
      });
    }

    /** 主線第 50、55 格要用的圖（不在 SHELL；走近時先下載） */
    function assets() {
      return ['market_bg2', 'market_fg3_back', 'market_fg3_front', 'lemo_board_long', 'lemo_board2_long', 'basket', 'cargo_box_closed', 'cargo_box_open', 'guest_tortoise_ask', 'guest_tortoise_thanks', 'guest_meerkat_ask', 'guest_meerkat_hold', 'guest_meerkat_thanks', 'guest_meerkat_coins', 'guest_meerkat_think', 'guest_marmot_ask', 'guest_marmot_oops', 'guest_marmot_thanks', 'guest_armadillo_ask', 'guest_armadillo_forgot', 'guest_armadillo_thanks', 'checkout_bg', 'barcode_scanner', 'barcode_scanner_back', 'paper_bag', 'cash_drawer', 'coin_1', 'coin_5', 'coin_10']
        .concat(ITEMS.map(function (it) { return 'item_' + it.id; }), Object.keys(ZOOM).map(function (z) { return 'zoom_' + z; }))
        .map(function (n) { return M + n + '.webp'; }).concat(['images/earth/npc/xiaoli_talk.webp', 'images/water/items/blanket.webp']);   // 小被被：打工小狀況
    }

    return { quickNeed: function () { return QUICK.need ? QUICK.need() : null; }, boardHtml: boardHtml, decorate: decorate, boardPng: boardPng, showBoard: showBoard, STICKERS: STICKERS, CHARS: CHARS, play: play, testMenu: testMenu, assets: assets, ZONES: ZONES, ITEMS: ITEMS };
  };
})();
