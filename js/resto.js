/* 親子集點 — 土島第 95 格：綠洲餐廳（2026-12-11 土島第 5 批；規格 docs/earth/EARTH_RESTAURANT_SPEC.md）
 * 拆 3 天（家長 12-10，照火島第 80 格）：
 *   第 1 天：開場 → 開幕準備清單 1～4 項（擺桌椅、準備餐具、整理廚房、備料）
 *   第 2 天：5～7 項（設定開幕菜單、掛招牌、最後檢查）
 *   第 3 天：中場 → 試營運（尼尼、阿翔點蔬菜湯 → 到廚房下鍋、煮湯、盛兩碗 → 送到點餐的客人面前 → 吃飯 → 收拾）→ 結尾
 * 清單放在畫面下方（跟料理教室的食譜卡一樣）：做完才能自己打勾，不能跳著做。做錯只給提示，客人不會生氣、沒有等待時間。
 * 第 3、4 項和試營運做湯沿用 js/kitchen.js（opt.mode、opt.show、opt.bowls）。拖曳或「點東西、再點位置」都可以。
 * 圖在 images/earth/resto/（家長 12-11 交件；不放 SHELL）；碗、果皮沿用料理教室的圖；擦桌子用抹布 rag.webp（家長 12-13 交件：菜瓜布是洗鍋子用的）。
 * app.js 呼叫 CGPResto(A) 時把共用工具傳進來（A.KITCHEN、A.RESTO＝game.js 的規則）。
 * 2026-12-12 小小職人：綠洲餐廳打工（opt.job＝'waiter'／'clean'；docs/earth/LITTLE_PRO_PLAN.md 第 8 節）：
 *   客人是超市的 4 位客人（坐姿圖 images/earth/resto/{名}_sit.webp），每次最後隨機 1 個小狀況（opt.event 可指定）。 */
(function () {
  'use strict';

  window.CGPResto = function (A) {
    var toast = A.toast, h = A.h, talkSeq = A.talkSeq;
    var R = 'images/earth/resto/', K = 'images/earth/kitchen/', NPC = 'images/earth/npc/';
    var ITEMS = [
      { icon: '🪑', name: '擺桌椅' }, { icon: '🥄', name: '準備餐具' }, { icon: '🔪', name: '整理廚房' }, { icon: '🥕', name: '備料' },
      { icon: '📋', name: '設定菜單' }, { icon: '🪧', name: '掛招牌' }, { icon: '🔍', name: '最後檢查' }
    ];
    var DAY = A.RESTO.DAY;   // [4, 7]：第 1 天做到第 4 項、第 2 天做到第 7 項
    var SIGN_NAME = '綠洲餐廳';   // 家長 12-10：只用預設名字；12-12 店名改成綠洲餐廳
    /** 5 張菜卡（家長 12-10）：只有蔬菜湯做得出來；另外 4 道缺第 97 格四島之旅要找的特殊食材 */
    var LUNCH = { need: null };   // 2026-12-19 小遊戲「忙碌午餐」：自動測試讀現在客人還要什麼
    var DISHES = [
      { id: 'soup', name: '土島田園蔬菜湯', src: K + 'bowl_soup.webp', ok: true },
      { id: 'bbq', name: '火燒石板烤肉', src: R + 'dish_stone_bbq.webp', miss: '火山岩板' },
      { id: 'tako', name: '深海章魚燒', src: R + 'dish_takoyaki.webp', miss: '章魚' },
      { id: 'cake', name: '森林榛果蛋糕', src: R + 'dish_hazelnut_cake.webp', miss: '榛果' },
      { id: 'tea', name: '黃金珍珠奶茶', src: R + 'dish_bubble_tea.webp', miss: '紅茶包和黃金珍珠' }
    ];
    /** 2026-12-12 餐廳裝飾（家長）：3 個位置 × 3 款；規則（價錢、存檔）在 game.js 的 DECO。at＝[中心 x, 底部 y, 寬]（%） */
    var DECO_INFO = {
      plant: { name: '門邊盆栽', icon: '🪴', at: [86, 71, 15], items: { monstera: '龜背芋', sunflower: '向日葵', cactus: '開花仙人掌' } },
      wall: { name: '牆上掛飾', icon: '🖼️', at: [11, 51, 12], items: { wreath: '乾燥花圈', painting: '綠洲小掛畫', clock: '太陽掛鐘' } },
      garland: { name: '天花板彩旗', icon: '🎏', at: [50, 17, 76], items: { flags: '三角彩旗', lights: '小燈泡串', leaves: '綠葉花環' } }
    };
    function decoSrc(slot, id) { return R + 'deco_' + slot + '_' + id + '.webp'; }
    function decoHtml(on) {
      return Object.keys(DECO_INFO).map(function (k) {
        var id = on && on[k], p = DECO_INFO[k].at;
        return id ? '<div class="rs-deco" data-deco="' + k + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%">' + im(decoSrc(k, id)) + '</div>' : '';
      }).join('');
    }
    /** 背景 resto_bg（1080×1350）上的位置：[中心 x, 中心 y, 寬]（%）；量過背景圖的櫃子、黑板、門口、吊燈 */
    var P = {
      table: [50, 82, 30], chairL: [29, 83, 15], chairR: [71, 83, 15],
      niniSit: [26.5, 78.5, 21],   // 往左移（家長 12-12：臉頰、耳朵碰到桌緣）
      axSit: [71.5, 78.5, 19],
      bowlL: [42, 74, 10], bowlR: [58, 74, 10], spoonL: [44, 78, 7], spoonR: [56, 78, 7],   // 湯匙放在碗前面的桌上（家長 12-12：原本被客人擋住看不到）
      bowlL2: [46, 70.5, 8.5], bowlR2: [54, 70.5, 8.5],   // 打工：點兩碗的客人，第二碗放桌子中間後排（家長 12-12：原本放桌邊蓋到客人的臉）
      board: [37.1, 46.8, 25.6, 14.3], menu: [37.1, 47, 11], sign: [66.3, 38.4, 18], lamp: [50, 19, 14, 9], peel: [40, 93, 9],
      sink: [85, 90, 24], rag: [12, 93, 11],   // 水槽放大（家長 12-12）
      // 櫃子（左牆）：上層檯面放 2 個碗、中層 2 支湯匙、下層 2 條餐巾
      shelf: { bowl: [[5.6, 57.8, 5.8], [11.4, 56.3, 5.8]], spoon: [[10, 63.4, 3.8], [14.8, 61.2, 3.8]], napkin: [[10, 69.4, 3.6], [14.3, 66.9, 3.6]] }   // 沿層板前緣的斜度擺（右邊比較高）：上緣不超過上一層板子的下緣、下緣不超過這層板子的前緣（家長 2026-12-11 畫線）
    };
    var WARE = { bowl: { name: '碗', src: K + 'bowl_empty.webp' }, spoon: { name: '湯匙', src: R + 'resto_spoon.webp' }, napkin: { name: '餐巾', src: R + 'resto_napkin.webp' } };
    var M = 'images/earth/market/';
    /**
     * 客人：坐姿圖、對話頭像。超市 4 位（家長 12-12 交件，椅子和 resto_chair 一樣）：全部面向右，坐右邊時左右翻；
     * px＝圖寬（高 640）、wd＝顯示寬（%；椅子和空椅子一樣高）、leg＝前腳在圖裡的位置（比例；對齊空椅子的前腳）
     */
    var GUESTS = {
      nini: { name: '尼尼', sit: R + 'nini_sit.webp', face: NPC + 'nini_happy.webp', at: P.niniSit },
      axiang: { name: '阿翔', sit: R + 'axiang_sit.webp', face: 'images/gold/pilot2.webp', at: P.axSit },
      tortoise: { name: '陸龜奶奶', px: 459, wd: 22.2, leg: 0.448 },
      marmot: { name: '土撥鼠爸爸', px: 443, wd: 22.1, leg: 0.45 },
      armadillo: { name: '犰狳阿姨', px: 441, wd: 22, leg: 0.452 },
      meerkat: { name: '狐獴小弟', px: 426, wd: 21.9, leg: 0.456 }
    };
    var JOB_GUESTS = ['tortoise', 'marmot', 'armadillo', 'meerkat'];
    /** 2026-12-21 營業：菜的成品圖、營業的步驟 */
    var DSRC = { soup: K + 'bowl_soup.webp', tea: R + 'dish_bubble_tea.webp', bbq: R + 'dish_stone_bbq.webp', cake: R + 'dish_hazelnut_cake.webp', tako: R + 'dish_takoyaki.webp' };
    var BIZ_J = { icon: '🍽️', name: '今天營業', steps: [['🪑', '帶位'], ['📝', '點餐'], ['🍽️', '送餐'], ['🪙', '結帳'], ['🧽', '收拾']] };
    JOB_GUESTS.forEach(function (g) { var o = GUESTS[g]; o.sit = R + g + '_sit.webp'; o.face = M + 'guest_' + g + '_ask.webp'; o.thanks = M + 'guest_' + g + '_thanks.webp'; });
    GUESTS.armadillo.face = R + 'armadillo_talk.webp'; GUESTS.armadillo.thanks = R + 'armadillo_thanks.webp';   // 超市的圖拿著購物清單，餐廳另畫不拿紙的（家長 12-12）
    /** 坐在 side（'L'／'R'）的位置 [中心 x, 中心 y, 寬]：空椅子前腳底 (31.24, 90.93)、右邊 (68.76, 90.93)；背景 1080×1350（高＝寬×1.25） */
    var SEAT_OUT = 4.5;   // 再往外移（跟尼尼／阿翔一樣坐在桌子旁邊，身體不被桌面擋住；家長 12-12）
    function seatPos(id, side) {
      var g = GUESTS[id]; if (g.at) return g.at;
      var hh = g.wd * 640 / g.px / 1.25, off = (g.leg - 0.5) * g.wd;
      return [side === 'L' ? 31.24 - off - SEAT_OUT : 68.76 + off + SEAT_OUT, 90.93 - hh / 2, g.wd];
    }
    function gname(id) { return GUESTS[id] ? GUESTS[id].name : ''; }
    function gwho(id, thanks) { var g = GUESTS[id]; return { who: g.name, img: thanks && g.thanks || g.face }; }
    /** 打工的工作（第 1 批：外場服務生、收拾清潔；第 2 批：廚房幫手） */
    var JOB_INFO = {
      waiter: { icon: '🍽️', name: '外場服務生', say: '今天幫我招呼客人：帶位、點餐、送餐，最後結帳找錢！', steps: [['🪑', '帶位'], ['📝', '點餐'], ['🍲', '送餐'], ['🪙', '結帳']] },
      kitchen: { icon: '🍲', name: '廚房幫手', say: '今天在廚房幫我煮蔬菜湯：洗菜、切菜、煮湯，再照客人點的碗數盛湯、端出去！', steps: [['💧', '洗菜'], ['🔪', '切菜'], ['🔥', '煮湯'], ['🥣', '盛湯'], ['🍽️', '送餐']] },
      clean: { icon: '🧽', name: '收拾清潔', say: '客人吃完以後，幫我收碗、擦桌子，再把洗好的餐具放回櫃子！', steps: [['🥣', '收碗'], ['🧽', '擦桌子'], ['🗄️', '放回櫃子']] }
    };
    /** 5 種小狀況（家長 12-12）：湯撒了要擦、客人忘了東西、少給了湯匙、客人要再來一碗、客人要紙巾 */
    var JOB_EVENTS = ['spill', 'forgot', 'spoon', 'more', 'napkin'];
    var EVENT_TEST = { spill: 'kitchen', forgot: 'clean', spoon: 'waiter', more: 'waiter', napkin: 'kitchen' };   // 試玩選單：每個小狀況配一種工作
    var EVENT_NAME = { spill: '🥣 湯撒了要擦', forgot: '🎒 客人忘了東西', spoon: '🥄 少給了湯匙', more: '🍲 客人要再來一碗', napkin: '🧻 客人要紙巾' };
    var DOOR = [66.3, 55, 21, 24];   // 門口（背景圖的木門）
    var XL = function (k) { return { who: '小莉', img: NPC + 'xiaoli_' + (k === 'cook' ? 'cook2' : k) + '.webp' }; };
    // 家長 12-21：餐廳裡是小莉說話（萊莫是超市店員），第 95 格原本萊莫的 3 句改小莉
    var NINI = { who: '尼尼', img: NPC + 'nini_happy.webp' }, AX = { who: '阿翔', img: 'images/gold/pilot2.webp' };
    function L(w, text, extra) { return Object.assign({}, w, { text: text }, extra || {}); }
    function hi(child, t) { return child ? child.name + '，' + t : t; }   // 開頭叫名字；試玩沒有孩子就不叫（避免「你，你來了」）
    function im(src, cls, st) { return '<img src="' + h(src) + '" alt=""' + (cls ? ' class="' + cls + '"' : '') + (st ? ' style="' + st + '"' : '') + ' draggable="false">'; }
    function at(p) { return 'left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%'; }

    var CSS = [
      '#resto{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#5a3424;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none;touch-action:none}',
      '#resto .rs-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px;color:#ffe9cf}',
      '#resto .rs-pantry{display:flex;gap:8px;padding:0 12px 6px}#resto .rs-pantry .btn{flex:1}',
      '#resto .rs-top h2{flex:1;margin:0;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#resto .rs-step{flex:none;font-size:13px;padding:3px 10px;border-radius:12px;background:#ffffff22;white-space:nowrap}',
      '#resto .rs-exit{padding:4px 12px;font-size:14px}',
      '#resto .rs-stage{position:relative;flex:none;align-self:center;aspect-ratio:1080/1350;width:min(calc(100% - 16px),calc((100dvh - 266px) * .8));border-radius:18px;overflow:hidden;background:#d98a5c}',
      '#resto .rs-cam{position:absolute;inset:0;background:url(' + R + 'resto_bg.webp) center/100% 100% no-repeat;transform-origin:0 0;transition:transform .45s ease-in-out}',
      '#resto .rs-ui{position:absolute;inset:0;z-index:7;pointer-events:none}#resto .rs-ui>*{pointer-events:auto}',
      '#resto .rs-o{position:absolute;transform:translate(-50%,-50%);pointer-events:none}',
      '#resto .rs-deco{position:absolute;z-index:1;transform:translate(-50%,-100%);pointer-events:none}',
      '#resto .rs-deco[data-deco=wall]{transform-origin:0 85%;transform:translate(-50%,-100%) perspective(140px) rotateY(42deg)}',   // 家長 12-12：掛在左邊斜的牆上，右邊（往裡面）要比較小
      '#resto .rs-deco.pv>img{animation:rsPv 1.2s ease-in-out infinite alternate}#resto .rs-deco.pv::after{content:"預覽";position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:2px;padding:1px 8px;border-radius:9px;background:#fff8ec;color:#4a2d1c;font-size:12px;font-weight:900;white-space:nowrap;box-shadow:0 2px 4px #0004}@keyframes rsPv{from{opacity:.6}to{opacity:1}}',
      '#resto .rs-deco>img{display:block;width:100%;filter:drop-shadow(0 3px 3px #0004)}#resto .rs-deco.new>img{animation:rsPop2 .45s ease-out;transform-origin:50% 100%}',
      '#resto .rs-shop{margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:8px;border-radius:16px;background:#fffdf6;box-shadow:0 2px 6px #0004}',
      '#resto .rs-tabs{display:flex;gap:6px;margin-bottom:6px}#resto .rs-tabs button{flex:1;border:2px solid #e8d6bd;border-radius:12px;background:#fff8ec;font:inherit;font-size:13px;padding:5px 2px;color:#4a2d1c}#resto .rs-tabs button.on{border-color:#e9a23b;background:#ffe9b8}',
      '#resto .rs-goods{display:flex;gap:6px}#resto .rs-good{flex:1;position:relative;border:2px solid #e8d6bd;border-radius:14px;background:#fff;font:inherit;font-size:12px;padding:4px 2px 6px;color:#4a2d1c;display:flex;flex-direction:column;align-items:center;gap:2px}',
      '#resto .rs-good img{width:100%;height:58px;object-fit:contain;pointer-events:none}#resto .rs-good small{font-size:11px;color:#9a6a3a}#resto .rs-good.on{border-color:#5aa84a;background:#effae9}#resto .rs-good.on small{color:#3e8a30}',
      '#resto .rs-good.gift{border-color:#e9a23b;animation:rsPulse 1.1s ease-in-out infinite}',
      '#resto .rs-coin{flex:none;padding:4px 10px;border-radius:999px;background:#ffe9b8;color:#7a4a12;font-size:14px}',
      '#resto .rs-ask{display:flex;gap:6px;padding:0 10px}#resto .rs-ask:not(:empty){padding-bottom:8px}#resto .rs-ask .btn{flex:1}',
      '#resto.rs-room .rs-stage{width:min(calc(100% - 16px),calc((100dvh - 360px) * .8))}',
      '#resto .rs-o>img{display:block;width:100%;filter:drop-shadow(0 3px 3px #0005)}',
      '#resto .rs-o.new{animation:rsPop .4s ease-out}',
      '#resto .rs-o.flip>img{transform:scaleX(-1)}',
      '#resto .rs-o.tilt{rotate:18deg}',
      // 2026-12-11：家具站在地上——腳下加一圈影子
      '#resto .rs-o.floor::after{content:"";position:absolute;left:12%;right:12%;bottom:-2%;height:9%;border-radius:50%;background:#3a1e0e55;filter:blur(3px);z-index:-1}',
      '#resto .rs-shadow{filter:brightness(0) invert(1) drop-shadow(0 0 3px #fff) !important;animation:rsGhost 1.6s ease-in-out infinite}',   // 家長 12-12：深色影子和櫃子的陰影混在一起 → 改淡色剪影、慢慢閃
      '@keyframes rsGhost{0%,100%{opacity:.45}50%{opacity:.8}}',
      '#resto .rs-t{position:absolute;z-index:4;transform:translate(-50%,-50%);border:3px dashed #ffffffcc;border-radius:14px;background:#ffffff1a;padding:0;font:inherit}',
      '#resto .rs-t.ghost{border-color:transparent;background:none}',
      '#resto .rs-t.ghost.pulse{border-color:#fff;border-radius:50%;animation:rsPulse 1.1s ease-in-out infinite}',
      '@keyframes rsPulse{0%,100%{box-shadow:0 0 0 0 #fff0}50%{box-shadow:0 0 0 6px #fff8}}',
      '#resto .rs-t.can{border-color:#fff;background:#ffffff40}',
      '#resto .rs-t.hot{border-color:#ffd23f;background:#ffd23f55}',
      '#resto .rs-t.want{animation:rsWant 1s ease-in-out infinite alternate}',
      '#resto .rs-t.round{border-radius:50%}',
      '#resto .rs-sign{position:absolute;transform:translate(-50%,-50%);pointer-events:none}#resto .rs-sign>img{display:block;width:100%;filter:drop-shadow(0 4px 4px #0006)}',
      // 招牌上的店名（程式寫上去；家長 12-11：木紋上加淺色描邊才看得清楚）
      '#resto .rs-sign b{position:absolute;left:12%;right:12%;top:56%;transform:translateY(-50%);text-align:center;font-size:calc(var(--u) * 3.4);line-height:1.15;color:#5a2f14;text-shadow:0 0 3px #fff4d6,0 0 6px #fff4d6}',
      '#resto .rs-sign.new{animation:rsSwing .8s ease-out}',
      '#resto .rs-card{position:absolute;transform:translate(-50%,-50%);border-radius:calc(var(--u) * 1.6);background:#fffdf6;padding:calc(var(--u) * .6);box-shadow:0 2px 4px #0006;pointer-events:none;text-align:center;font-size:calc(var(--u) * 1.7);line-height:1.1}',
      '#resto .rs-card img{display:block;width:100%;aspect-ratio:1;object-fit:contain}',
      '#resto .rs-dark{position:absolute;inset:0;z-index:5;background:#1a0f2a88;pointer-events:none;transition:opacity .5s}',
      '#resto .rs-glow{position:absolute;left:50%;top:25%;width:60%;height:40%;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(ellipse,#fff3c455,#fff3c400 70%);pointer-events:none}',
      '#resto .rs-fix{position:absolute;transform:translate(-50%,-50%);font-size:calc(var(--u) * 6);pointer-events:none;animation:rsPop .5s ease-out}',
      '#resto .rs-bub{position:absolute;z-index:6;transform:translate(-50%,-100%);border:none;border-radius:50%;width:calc(var(--u) * 11);height:calc(var(--u) * 9);background:#fff;box-shadow:0 3px 6px #0005;font-size:calc(var(--u) * 5);padding:0;animation:rsWant 1s ease-in-out infinite alternate}',
      '#resto .rs-stain{position:absolute;z-index:3;transform:translate(-50%,-50%);width:9%;height:3.4%;border-radius:50%;background:radial-gradient(ellipse,#c9783f,#c9783f99 55%,#c9783f00 72%);pointer-events:none;transition:opacity .2s}',
      '#resto .rs-sinkb{position:absolute;z-index:4;transform:translate(-50%,-50%);aspect-ratio:1;border-radius:22%;border:3px solid #fff;background:url(' + K + 'zoom_sink.webp) 50% 45%/260% no-repeat;box-shadow:0 3px 8px #0006;padding:0;font:inherit;color:#fff;font-size:calc(var(--u) * 2.6)}',
      '#resto .rs-sinkb span{position:absolute;left:0;right:0;bottom:-2%;background:#0008;border-radius:0 0 18% 18%;padding:2% 0}',
      '#resto .rs-hold{position:absolute;z-index:8;pointer-events:none;transform:translate(-50%,-50%);filter:drop-shadow(0 6px 6px #0006)}#resto .rs-hold>img{display:block;width:100%}',
      '#resto .rs-bubs{position:absolute;z-index:6;width:calc(var(--u) * 3.5);height:calc(var(--u) * 3.5);border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#d6f2ff 60%,#9fd8f5);opacity:.9;pointer-events:none;animation:rsBubble .9s ease-out forwards}',
      // 試營運的訂單卡（畫面上方，隨時看得到）
      '#resto .rs-orders{position:absolute;left:3%;right:3%;top:2%;display:flex;gap:3%;justify-content:center}',
      '#resto .rs-ord{display:flex;align-items:center;gap:calc(var(--u) * 1.2);padding:calc(var(--u) * 1) calc(var(--u) * 1.8);border-radius:calc(var(--u) * 3);background:#fffdf6;box-shadow:0 2px 6px #0006;font-size:calc(var(--u) * 3.2);border:none;font-family:inherit;color:#4a2d1c;font-weight:700}',
      '#resto .rs-ord img{width:calc(var(--u) * 7);height:calc(var(--u) * 7);object-fit:contain;border-radius:50%;background:#fff3df}',
      '#resto .rs-ord small{display:block;font-size:calc(var(--u) * 2.6);color:#c66d0e}#resto .rs-ord.done small{color:#2e7d32}',
      '#resto .rs-ord.new{animation:rsPop2 .35s ease-out}',
      '#resto .rs-ord.lunch b{display:inline-flex;align-items:center;margin-right:calc(var(--u) * 1);color:#4a2d1c;font-size:calc(var(--u) * 3)}#resto .rs-ord.lunch b img{width:calc(var(--u) * 5);height:calc(var(--u) * 5);background:none;border-radius:0}#resto .rs-ord.lunch b.ok{color:#2e7d32}#resto .rs-ord.lunch.done{opacity:.75}',
      '#resto .rs-ord.want{animation:rsWant 1s ease-in-out infinite alternate}',
      // 下方：檯面（拿得到的東西）＋準備清單
      '#resto .rs-bench{position:relative;margin:6px 10px 0;border-radius:16px;background:#8a5a3a;box-shadow:inset 0 3px 0 #ffffff33}',
      '#resto .rs-tray{display:flex;align-items:center;gap:6px;min-height:74px;padding:6px 8px;overflow-x:auto}',
      '#resto .rs-tray>span{display:none}',
      '#resto .rs-tip{position:absolute;inset:0;display:flex;align-items:center;margin:0;padding:4px 14px;color:#fff8ec;font-size:17px;line-height:1.35;pointer-events:none}',
      '#resto .rs-tip.warn{color:#ffe08a}',
      '#resto.rs-room .rs-tip{position:static;min-height:52px;padding:8px 14px;font-size:15px}',
      '#resto .rs-bench.has .rs-tip{display:none}',
      '#resto .rs-bench.has .rs-tip.pop{display:block;inset:auto 6px calc(100% + 8px) 6px;z-index:9;padding:8px 12px;border-radius:14px;background:#fff8ec;color:#4a2d1c;font-size:15px;box-shadow:0 4px 12px #0006;animation:rsTipIn .25s ease-out}',
      '#resto .rs-bench.has .rs-tip.pop.warn{background:#ffe2d6;color:#9a3a22}',
      '#resto .rs-ti{position:relative;flex:none;width:64px;height:62px;border:none;border-radius:12px;background:#fff8ec;font:inherit;font-size:11px;padding:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#4a2d1c;touch-action:none}',
      '#resto .rs-ti img{width:42px;height:42px;object-fit:contain;pointer-events:none}',
      '#resto .rs-ti.pick{outline:4px solid #ffd23f}',
      '#resto .rs-ti b{position:absolute;top:-2px;right:4px;font-size:13px;color:#c66d0e}',
      '#resto .rs-ti.card{width:70px;font-size:10px;line-height:1.1}',
      '#resto .rs-list{margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:5px 6px;border-radius:16px;background:#fffdf6;box-shadow:0 2px 6px #0004}',
      '#resto .rs-list>p{margin:0 0 3px;font-size:13px;color:#8a5a3a;display:flex;align-items:center;gap:6px}',
      '#resto .rs-list>p>span{flex:1;min-width:0}',
      '#resto .rs-hint{flex:none;border:none;border-radius:999px;background:#5aa5d8;color:#fff;font:inherit;font-size:13px;padding:4px 10px;box-shadow:0 2px 0 #2f6f99}',
      '#resto .rs-items{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}',
      '#resto .rs-ck{position:relative;border:2px solid #e3d3bb;border-radius:10px;background:#fff;font:inherit;font-size:11px;line-height:1.15;padding:3px 1px;color:#4a2d1c;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0}',
      '#resto .rs-ck i{font-style:normal;font-size:17px}',
      '#resto .rs-ck u{text-decoration:none;width:18px;height:18px;border:2px solid #b98d5e;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:14px;color:#2e7d32}',
      '#resto .rs-ck.now{border-color:#ffb000;background:#fff6d6}',
      '#resto .rs-ck.ready{animation:rsWant 1s ease-in-out infinite alternate}',
      '#resto .rs-ck.done{background:#e5f6d8;border-color:#7bb35a}#resto .rs-ck.done u{border-color:#5aa53a;background:#fff}',
      '#resto .rs-ck.later{opacity:.5}',
      '.rs-float{position:fixed;z-index:61;pointer-events:none;width:70px;height:70px;transform:translate(-50%,-80%);filter:drop-shadow(0 4px 4px #0006)}.rs-float img{width:100%;height:100%;object-fit:contain}',
      '@keyframes rsPop{0%{transform:translate(-50%,-50%) scale(.3)}70%{transform:translate(-50%,-50%) scale(1.12)}100%{transform:translate(-50%,-50%) scale(1)}}',
      '@keyframes rsPop2{0%{transform:scale(.4)}70%{transform:scale(1.1)}100%{transform:none}}',
      '@keyframes rsSwing{0%{transform:translate(-50%,-50%) rotate(-8deg)}40%{transform:translate(-50%,-50%) rotate(5deg)}70%{transform:translate(-50%,-50%) rotate(-2deg)}100%{transform:translate(-50%,-50%)}}',
      '@keyframes rsWant{from{box-shadow:0 0 0 2px #ffd23f88}to{box-shadow:0 0 0 5px #ffd23f,0 0 16px 6px #ffe46baa}}',
      '@keyframes rsBubble{from{transform:translate(-50%,-50%) scale(.4);opacity:.95}to{transform:translate(-50%,-260%) scale(1.2);opacity:0}}',
      '@keyframes rsTipIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
      '@keyframes rsWalk{from{opacity:0;translate:0 -6%}to{opacity:1;translate:0 0}}',
      '#resto .rs-o.walk{animation:rsWalk .8s ease-out}',
      // 2026-12-12 小小職人打工：今天的工作卡、點餐板、結帳、發薪水
      '#resto .rs-jobc{position:absolute;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;background:#0006}',
      '#resto .rs-jobc>div{background:#fffdf6;border-radius:20px;padding:16px 26px;text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center;box-shadow:0 6px 16px #0008}',
      '#resto .rs-jobc i{font-style:normal;font-size:52px;line-height:1.1}#resto .rs-jobc b{font-size:22px}#resto .rs-jobc small{color:#9a6a3a;font-size:14px}',
      '#resto .rs-pane{display:flex;align-items:center;gap:6px;flex-wrap:wrap;width:100%;color:#fff8ec;font-size:14px}',
      '#resto .rs-pane .q{flex:1 1 100%;font-size:15px}#resto .rs-pane .btn{padding:6px 12px;font-size:15px}#resto .rs-pane .btn:not(.primary){flex:1;color:#4a2d1c;background:#fff8ec;font-size:17px}',
      '#resto .rs-pane .co{display:inline-flex;align-items:center;justify-content:center;position:relative;width:40px;height:40px;border:none;border-radius:50%;background:none;padding:0;font:inherit}',
      '#resto .rs-pane .co img{width:100%;height:100%;object-fit:contain;pointer-events:none}#resto .rs-pane .co b{position:absolute;inset:auto 0 -2px;font-size:11px;color:#fff;text-shadow:0 1px 2px #000}',
      '#resto .rs-pane .cx{display:inline-flex;align-items:center;gap:1px}#resto .rs-pane .cx em{font-style:normal;font-size:16px;font-weight:900;color:#fff8ec;margin-right:4px}',
      '#resto .rs-pane .chg{display:inline-flex;align-items:center;gap:2px;min-width:90px;min-height:44px;padding:0 6px;border:2px dashed #fff9;border-radius:12px;background:#ffffff14}',
      '#resto .rs-pane .pad .pdi{width:40px;height:40px;object-fit:contain}',
      '#resto .rs-pane .pad{flex:1;display:flex;flex-direction:column;align-items:center;border:none;border-radius:12px;background:#fff8ec;color:#4a2d1c;font:inherit;font-size:14px;padding:4px}#resto .rs-pane .pad i{font-style:normal;font-size:18px;letter-spacing:-4px}',
      '#resto .rs-cab{flex:none;align-self:stretch;display:flex;align-items:center;padding:0 4px;color:#ffe9cf;font-style:normal;font-size:12px;writing-mode:vertical-rl}',
      '#resto .rs-items span.rs-ck{cursor:default}',
      '#resto-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#resto-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;color:#4a2d1c;max-height:100%;overflow:auto}',
      '#resto-menu h2{margin:0 0 4px}#resto-menu p{margin:0 0 12px;font-size:14px}#resto-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}'
    ].join('\n');
    function style() { if (document.getElementById('resto-css')) return; var s = document.createElement('style'); s.id = 'resto-css'; s.textContent = CSS; document.head.appendChild(s); }

    /**
     * 主程式：回傳 Promise<{done:true}>；中途按「離開」回傳 {done:false}
     * opt.day：1～3（第幾天）；opt.to：試玩時連著玩到第幾天（沒給＝只玩這一天）
     * opt.resto：存檔裡的進度 {done, t}；opt.onSave(st)：每打一個勾、試營運每做完一段就存；opt.test：試玩；opt.exit：右上角有「離開」
     */
    function play(child, opt) {
      opt = opt || {};
      style();
      var sv = A.RESTO.clean(opt.resto) || { done: 0, t: 0 };
      var day = opt.day || 1, lastDay = opt.to || day;
      var cur = Math.max(sv.done, day === 1 ? 0 : day === 2 ? DAY[0] : DAY[1]), trial = day === 3 ? sv.t : 0, ready = false;
      var JOBK = opt.job ? (JOB_INFO[opt.job] ? opt.job : 'waiter') : null, J = JOBK ? JOB_INFO[JOBK] : null;   // 小小職人打工（準備清單都做完的餐廳）
      if (opt.biz) { JOBK = 'biz'; J = BIZ_J; }   // 2026-12-21 我的餐廳 3b：自己的餐廳營業（沿用打工的帶位、點餐、送餐、結帳、收拾）
      if (JOBK) { cur = 7; day = 3; }
      var el = document.createElement('div');
      el.id = 'resto'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', SIGN_NAME);
      el.innerHTML = '<div class="rs-top"><h2>🍽️ ' + SIGN_NAME + '</h2><span class="rs-step" data-a="step"></span>' +
        (opt.exit ? '<button type="button" class="btn rs-exit" data-a="exit">離開</button>' : '') + '</div>' +
        '<div class="rs-stage" data-a="stage"><div class="rs-cam"></div><div class="rs-ui"></div></div>' +
        '<div class="rs-bench" data-a="bench"><div class="rs-tray" data-a="tray" aria-label="檯面"></div><p class="rs-tip" data-a="tip" aria-live="polite"></p></div>' +
        '<div class="rs-list" aria-label="' + (JOBK ? '今天的工作' : '開幕準備清單') + '"><p><span data-a="listT">📋 開幕準備清單：做完一項，自己打勾</span><button type="button" class="rs-hint" data-a="hint">💡 提示</button></p><div class="rs-items" data-a="items"></div></div>';
      document.body.appendChild(el);
      var $ = function (s) { return el.querySelector(s); };
      var stage = $('[data-a=stage]'), cam = stage.firstChild, ui = stage.lastChild, tray = $('[data-a=tray]'), items = $('[data-a=items]');
      var timers = [], onCheck = null, kit = null, hold = null, closed = false;
      // 場景狀態
      var S = {
        placed: {}, ware: {}, menu: false, sign: false, problems: null, fixed: {},
        guests: false, orders: [], bowls: {}, eaten: false, picked: {}, sunk: {}, stains: null, zoom: null, newSign: false,
        seat: {}, nb: {}, noSpoon: {}, napkin: {}, dish: {}, door: [], doorG: null, bag: null, left: {}, jstep: 0   // seat＝坐在左／右邊的客人；nb＝桌上幾碗
      };
      function setU() { el.style.setProperty('--u', (stage.clientWidth / 100) + 'px'); }
      setU(); window.addEventListener('resize', setU);
      var popT = null;
      function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
      function tip(t, warn) {
        var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn);
        p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
        clearTimeout(popT); popT = later(function () { p.classList.remove('pop'); }, warn ? 3000 : 2500);
      }
      function step(t) { $('[data-a=step]').textContent = t; }
      function shake(t) { if (t && t.animate) t.animate([{ marginLeft: '-6px' }, { marginLeft: '6px' }, { marginLeft: '0' }], { duration: 300 }); }
      function save() { if (opt.onSave) opt.onSave({ done: cur, t: trial }); }
      $('[data-a=hint]').addEventListener('click', function () { var p = $('[data-a=tip]'); tip(p.textContent, p.classList.contains('warn')); });

      // ---------- 開幕準備清單（下方 7 格；做完才能勾，不能跳著做） ----------
      var NOT_READY = [
        function () { return '桌子和 2 張椅子還沒擺到虛線的位置喔！'; },
        function () { return '碗、湯匙、餐巾都要放到櫃子上的影子位置喔！'; },
        function () { return '要先去廚房，把菜刀、湯杓、砧板掛回掛勾喔！'; },
        function () { return '要先去廚房把蔬菜洗好、切好喔！'; },
        function () { return '菜單板上還沒有貼今天做得出來的菜喔！'; },
        function () { return '招牌還沒掛到門口上方喔！'; },
        function () { var n = Object.keys(S.fixed).length; return '還有 ' + (3 - n) + ' 個地方沒弄好，仔細找一找！'; }
      ];
      function drawList() {
        if (JOBK) {   // 打工：下方是今天的工作步驟（自動打勾）
          $('[data-a=listT]').textContent = (JOBK === 'biz' ? '🍽️ ' : '🧑‍🍳 小小職人｜') + J.name;
          items.style.gridTemplateColumns = 'repeat(' + J.steps.length + ',1fr)';
          items.innerHTML = J.steps.map(function (r, i) {
            var c = i < S.jstep ? ' done' : i === S.jstep ? ' now' : '';
            return '<span class="rs-ck' + c + '"><i>' + r[0] + '</i>' + r[1] + '<u>' + (i < S.jstep ? '✔' : '') + '</u></span>';
          }).join('');
          return;
        }
        var trialNow = day === 3;
        $('[data-a=listT]').textContent = trialNow ? '🍽️ 試營運：兩張訂單都完成就成功了！' : '📋 開幕準備清單：做完一項，自己打勾';
        items.innerHTML = ITEMS.map(function (r, i) {
          var c = i < cur ? ' done' : i === cur && !trialNow ? ' now' + (ready ? ' ready' : '') : (day === 1 && i >= DAY[0] ? ' later' : '');
          return '<button type="button" class="rs-ck' + c + '" data-ck="' + i + '" aria-label="第 ' + (i + 1) + ' 項 ' + r.name + (i < cur ? '（已打勾）' : '') + '"><i>' + r.icon + '</i>' + r.name + '<u>' + (i < cur ? '✔' : '') + '</u></button>';
        }).join('');
      }
      items.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ck]'); if (!b || JOBK) return;
        var i = +b.getAttribute('data-ck');
        if (i < cur) { tip('「' + ITEMS[i].name + '」已經打勾了。'); return; }
        if (day === 3) { tip('準備清單都完成了！現在是試營運。'); return; }
        if (i > cur) { tip(day === 1 && i >= DAY[0] ? '「' + ITEMS[i].name + '」下次再做喔！' : '先做第 ' + (cur + 1) + ' 項「' + ITEMS[cur].name + '」喔！', true); shake(b); return; }
        if (!ready || !onCheck) { tip(NOT_READY[i](), true); shake(b); return; }
        var f = onCheck; onCheck = null; f();
      });
      function waitCheck() {
        ready = true; drawList();
        tip('做好了！替「' + ITEMS[cur].name + '」打勾！');
        return new Promise(function (r) {
          onCheck = function () { ready = false; cur++; drawList(); save(); tip('打勾了！（' + cur + '／7）'); r(); };
        });
      }

      // ---------- 畫面 ----------
      function o(src, p, cls, extra) { return '<div class="rs-o' + (cls ? ' ' + cls : '') + '" style="' + at(p) + (extra || '') + '">' + im(src) + '</div>'; }
      function camAt() { return S.zoom || [50, 50, 1]; }
      function draw() {
        var s = decoHtml(opt.deco), u = '', pr = S.problems;   // 孩子布置的裝飾（第 95 格第 3 天完成後才有）
        // 第 1 項：桌椅（擺好前在地上畫虛線）
        var seated = S.guests;
        ['L', 'R'].forEach(function (sd) {   // 有客人坐就畫坐姿圖（椅子在圖裡），沒有就畫空椅子
          var gid = seated && S.seat[sd], wk = S.walk === true || S.walk === sd ? ' walk' : '';
          if (gid) s += o(GUESTS[gid].sit, seatPos(gid, sd), 'floor' + (sd === 'R' && !GUESTS[gid].at ? ' flip' : '') + wk);
          else if (S.placed['chair' + sd]) s += o(R + 'resto_chair.webp', P['chair' + sd], 'floor' + (sd === 'R' ? ' flip' + (pr && !S.fixed.chair ? ' tilt' : '') : ''));
        });
        S.walk = false;
        // 打工：門口等帶位的客人、追出去還東西的客人、椅子上忘了的紙袋
        S.door.forEach(function (gid, k) {
          var q = [59 + k * 14, 64, 21];   // 腳踩在門口前面的地板上（家長 12-12：原本 58 浮在牆上）
          s += o(GUESTS[gid].face, q, 'floor', ';z-index:2');
          if (S.want === 'seat') s += '<button type="button" class="rs-t ghost pulse" data-drag="g:' + gid + '" data-src="' + GUESTS[gid].face + '" style="left:' + q[0] + '%;top:' + q[1] + '%;width:14%;height:15%;z-index:5" aria-label="' + GUESTS[gid].name + '"></button>';
        });
        if (S.want === 'seat') ['L', 'R'].forEach(function (sd) { if (!S.seat[sd]) s += '<button type="button" class="rs-t round" data-seat="' + sd + '" style="left:' + P['chair' + sd][0] + '%;top:' + P['chair' + sd][1] + '%;width:17%;height:18%" aria-label="' + (sd === 'L' ? '左邊' : '右邊') + '的椅子"></button>'; });
        if (S.doorG) s += o(GUESTS[S.doorG].thanks || GUESTS[S.doorG].face, [DOOR[0], 64, 21], 'floor walk', ';z-index:2');
        if (S.bag) {
          var bq = [P['chair' + S.bag][0], 80, 9];
          s += o(M + 'paper_bag.webp', bq, '', ';z-index:4');
          if (S.want === 'bag') s += '<button type="button" class="rs-t ghost pulse" data-drag="bag" data-src="' + M + 'paper_bag.webp" style="left:' + bq[0] + '%;top:' + bq[1] + '%;width:11%;height:9%;z-index:5" aria-label="紙袋"></button>';
        }
        if (S.want === 'bag') s += '<button type="button" class="rs-t" data-t="door2" style="left:' + DOOR[0] + '%;top:' + DOOR[1] + '%;width:' + DOOR[2] + '%;height:' + DOOR[3] + '%" aria-label="門口"></button>';
        if (S.placed.table) s += o(R + 'resto_table.webp', P.table, 'floor', ';z-index:3');
        if (S.want === 'table') {
          [['table', P.table, 0.62], ['chairL', P.chairL, 1.1], ['chairR', P.chairR, 1.1]].forEach(function (t) {
            if (S.placed[t[0]]) return;
            var p = t[1];
            s += '<button type="button" class="rs-t round" data-slot="' + t[0] + '" style="left:' + p[0] + '%;top:' + (p[1] + 2) + '%;width:' + p[2] + '%;height:' + (p[2] * t[2] * 0.8) + '%" aria-label="' + (t[0] === 'table' ? '桌子' : '椅子') + '的位置"></button>';
          });
        }
        // 第 2 項：櫃子上的影子（放好就變成真的）
        if (S.want === 'ware' || cur > 1 || Object.keys(S.ware).length) {
          Object.keys(P.shelf).forEach(function (kind) {
            P.shelf[kind].forEach(function (p, k) {
              var key = kind + k, done = S.ware[key] === false ? false : S.ware[key] || cur > 1;   // false＝打工時拿去用了
              if (!done && S.want !== 'ware') return;
              s += '<div class="rs-o' + (done && S.ware[key] === 'new' ? ' new' : '') + '" style="' + at(p) + ';z-index:2">' + im(WARE[kind].src, done ? '' : 'rs-shadow') + '</div>';
              if (!done) s += '<button type="button" class="rs-t ghost" data-ware="' + kind + '" data-k="' + k + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + (p[2] + 1) + '%;height:' + (p[2] * 0.9) + '%" aria-label="' + WARE[kind].name + '的影子"></button>';
            });
          });
          Object.keys(S.ware).forEach(function (k) { if (S.ware[k] === 'new') S.ware[k] = true; });
        }
        // 第 5 項：菜單板
        if (S.menu) s += '<div class="rs-card" style="' + at(P.menu) + ';z-index:2">' + im(DISHES[0].src) + DISHES[0].name + '</div>';
        if (S.want === 'menu') s += '<button type="button" class="rs-t" data-t="board" style="left:' + P.board[0] + '%;top:' + P.board[1] + '%;width:' + P.board[2] + '%;height:' + P.board[3] + '%" aria-label="菜單板"></button>';
        // 第 6 項：招牌
        if (S.sign) s += '<div class="rs-sign' + (S.newSign ? ' new' : '') + '" style="' + at(P.sign) + ';z-index:2">' + im(R + 'resto_sign.webp') + '<b>' + SIGN_NAME + '</b></div>';
        S.newSign = false;
        if (S.want === 'sign') s += '<button type="button" class="rs-t" data-t="door" style="left:' + P.sign[0] + '%;top:' + P.sign[1] + '%;width:' + (P.sign[2] + 2) + '%;height:11%" aria-label="門口上方"></button>';
        // 第 7 項：3 個沒弄好的地方（椅子歪了、地上有果皮、燈沒開）
        if (pr) {
          if (!S.fixed.peel) s += o(K + 'carrot_peel.webp', P.peel, '', ';z-index:2');
          s += '<button type="button" class="rs-t ghost" data-fix="chair" style="left:' + P.chairR[0] + '%;top:' + P.chairR[1] + '%;width:16%;height:18%" aria-label="右邊的椅子"></button>';
          s += '<button type="button" class="rs-t ghost" data-fix="peel" style="left:' + P.peel[0] + '%;top:' + P.peel[1] + '%;width:12%;height:7%" aria-label="地上"></button>';
          s += '<button type="button" class="rs-t ghost" data-fix="lamp" style="left:' + P.lamp[0] + '%;top:' + P.lamp[1] + '%;width:' + P.lamp[2] + '%;height:' + P.lamp[3] + '%" aria-label="吊燈"></button>';
          s += '<button type="button" class="rs-t ghost" data-fix="none" style="left:50%;top:50%;width:100%;height:100%;z-index:1" aria-label="餐廳"></button>';
          Object.keys(S.fixed).forEach(function (k) { if (S.fixed[k] === 'new') { S.fixed[k] = true; var q = k === 'chair' ? P.chairR : k === 'peel' ? P.peel : P.lamp; s += '<b class="rs-fix" style="left:' + q[0] + '%;top:' + q[1] + '%">✨</b>'; } });
        }
        if (pr && !S.fixed.lamp) s += '<i class="rs-dark"></i>'; else s += '<i class="rs-glow"></i>';
        // 試營運：點餐泡泡、桌上的湯碗、湯漬、廚房水槽
        if (seated) {
          S.orders.forEach(function (od) {
            var p = seatPos(od.who, od.side);
            if (od.st === 0 && S.seat[od.side] && S.asking !== od.side) s += '<button type="button" class="rs-bub" data-bub="' + od.side + '" style="left:' + (p[0] + (od.side === 'L' ? 3 : -3)) + '%;top:' + (p[1] - 14) + '%" aria-label="' + gname(od.who) + '的對話泡泡">💬</button>';
          });
          ['L', 'R'].forEach(function (side) {
            var b = S.bowls[side], nm = S.seat[side] ? gname(S.seat[side]) : side === 'L' ? '左邊' : '右邊';
            var grab = b === 'empty' && (!JOBK || S.want === 'sink');   // 髒碗、湯匙一閃一閃可以拿（打工：收碗時才閃）
            var dk = S.dish[side];   // 2026-12-21 營業：桌上放客人點的菜（沒有＝蔬菜湯）
            function bowl(k, p) {   // 送上去是一碗湯，吃完才是髒碗（家長 12-12）
              if (S.sunk[k]) return '';
              if (dk && dk !== 'soup') p = dk === 'tea' ? [p[0], p[1] - 3.5, 6] : [p[0], p[1] - 1, 13];
              return (b === 'empty' ? o(R + 'bowl_used.webp', p, '', ';z-index:4') : o(dk ? DSRC[dk] : K + 'bowl_soup.webp', p, b === 'new' ? 'new' : '', ';z-index:4')) +
                (grab ? '<button type="button" class="rs-t ghost pulse" data-drag="' + k + '" data-src="' + R + 'bowl_used.webp" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + (p[2] + 2) + '%;height:8%;z-index:5" aria-label="' + nm + '的髒碗"></button>' : '');
            }
            if (b) s += bowl('bowl' + side, P['bowl' + side]) + (S.nb[side] > 1 ? bowl('bowl' + side + '2', P['bowl' + side + '2']) : '');
            if (b && (!dk || dk === 'soup') && !S.sunk['spoon' + side] && !S.noSpoon[side]) s += o(R + 'resto_spoon.webp', P['spoon' + side], '', ';z-index:4;rotate:' + (side === 'L' ? '-25deg;scale:-1 1' : '25deg')) +   // 左邊＝右邊的鏡像（家長 12-12：原本勺子垂到桌外）
              (grab ? '<button type="button" class="rs-t ghost pulse" data-drag="spoon' + side + '" data-src="' + R + 'resto_spoon.webp" style="left:' + P['spoon' + side][0] + '%;top:' + P['spoon' + side][1] + '%;width:9%;height:6%;z-index:6" aria-label="' + nm + '的湯匙"></button>' : '');
            if (S.napkin[side]) s += o(R + 'resto_napkin.webp', [P['bowl' + side][0] + (side === 'L' ? -7 : 7), P['bowl' + side][1] + 4, 6], 'new', ';z-index:4');
            if (b === 'new') S.bowls[side] = 'full';
          });
          if (S.want === 'serve' || S.want === 'give') ['L', 'R'].forEach(function (sd) {
            var gid = S.seat[sd]; if (!gid) return;
            var p = seatPos(gid, sd);
            s += '<button type="button" class="rs-t round" data-guest="' + sd + '" style="left:' + p[0] + '%;top:' + (p[1] - 4) + '%;width:20%;height:22%" aria-label="' + gname(gid) + '"></button>';
          });
          if (S.stains) S.stains.forEach(function (n, k) { if (n > 0) s += '<i class="rs-stain" data-stain="' + k + '" style="left:' + (k ? P.bowlR[0] : P.bowlL[0]) + '%;top:' + (P.bowlL[1] + 1) + '%;opacity:' + (n / 4) + '"></i>'; });
          if (S.want === 'sink') s += '<button type="button" class="rs-sinkb" data-t="sink" style="' + at(P.sink) + '" aria-label="廚房水槽"><span>🚰 廚房水槽</span></button>';
          if (S.want === 'wipe') s += '<button type="button" class="rs-t ghost" data-t="tabletop" style="left:50%;top:75%;width:28%;height:8%;z-index:5" aria-label="桌面"></button>';
        }
        if (S.orders.length) u += '<div class="rs-orders">' + S.orders.map(function (od) {
          var st = ordName(od.st);
          return '<button type="button" class="rs-ord' + (od.st >= 6 ? ' done' : '') + (od.fresh ? ' new' : '') + (S.want === 'addord' ? ' want' : '') + '" data-ord="' + od.side + '">' + im(GUESTS[od.who].face) + '<span>' + gname(od.who) + '：' + (od.dn || '蔬菜湯') + (od.n > 1 && od.st >= 1 ? ' ×' + od.n : '') + '<small>' + (od.st >= 6 ? '✔ ' : '') + st + '</small></span></button>';
        }).join('') + '</div>';
        S.orders.forEach(function (od) { od.fresh = false; });
        if (S.lunch) { u += lunchCards(); Object.keys(S.lunch).forEach(function (k) { S.lunch[k].fresh = false; }); }   // 小遊戲「忙碌午餐」的點餐卡
        cam.innerHTML = s; ui.innerHTML = u;
        if (hold) cam.appendChild(hold.el);
        var c = camAt(), z = c[2], Lx = Math.min(Math.max(c[0] - 50 / z, 0), 100 - 100 / z), Ty = Math.min(Math.max(c[1] - 50 / z, 0), 100 - 100 / z);
        cam.style.transform = z === 1 ? '' : 'translate(' + (-Lx * z).toFixed(2) + '%,' + (-Ty * z).toFixed(2) + '%) scale(' + z + ')';
      }
      function ti(id, src, label, n, cls) {
        return '<button type="button" class="rs-ti' + (cls ? ' ' + cls : '') + '" data-drag="' + id + '" data-src="' + h(src) + '" aria-label="' + label + '">' + im(src) + label + (n > 1 ? '<b>×' + n + '</b>' : '') + '</button>';
      }
      var trayFn = null;
      function drawTray() {
        var s = trayFn ? trayFn() : '';
        tray.innerHTML = s;
        $('[data-a=bench]').classList.toggle('has', !!tray.querySelector('.rs-ti,.rs-pane'));
      }
      /** 訂單狀態：試營運最後是「待收拾」；打工外場服務生最後是「待結帳」 */
      function ordName(st) { return ['點餐中', '待製作', '製作中', '待送餐', '已送餐', JOBK === 'waiter' || JOBK === 'biz' ? '待結帳' : '待收拾', '完成'][st]; }
      function order(side) { return S.orders.filter(function (x) { return x.side === side; })[0]; }
      var ordHook = null;   // 打工「再來一碗」：點點餐卡加一碗
      // 訂單卡點開：看那張訂單
      ui.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ord]'); if (!b) return;
        var od = order(b.getAttribute('data-ord'));
        if (ordHook) { ordHook(od.side); return; }
        tip(gname(od.who) + '點了「' + (od.dn || '土島田園蔬菜湯') + '」' + (od.n > 1 ? od.n + ' 碗' : '') + '，現在：' + ordName(od.st) + '。');
      });

      /** 共用拖放：檯面上的東西（或場景裡標了 data-drag 的東西）拖到目標，或點一下、再點目標（和料理教室一樣） */
      var picked = null;
      function dnd(o2) {
        var drag = null;
        function can(on) { o2.targets().forEach(function (t) { t.classList.toggle('can', on); }); }
        function setPick(id) { picked = id; el.querySelectorAll('[data-drag]').forEach(function (b) { b.classList.toggle('pick', b.getAttribute('data-drag') === id); }); can(!!id); }
        function hit(x, y) {
          var best = null, bd = Infinity;
          o2.targets().forEach(function (t) {
            var r = t.getBoundingClientRect(), mx = Math.max(r.width * 0.2, 14), my = Math.max(r.height * 0.2, 14);
            if (x < r.left - mx || x > r.right + mx || y < r.top - my || y > r.bottom + my) return;
            var d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
            if (d < bd) { bd = d; best = t; }
          });
          return best;
        }
        function hot(t) { o2.targets().forEach(function (s) { s.classList.toggle('hot', s === t); }); }
        function down(e) {
          var b = e.target.closest('[data-drag]'); if (!b || !el.contains(b) || hold || drag) return;   // 已經在拖一樣了（第二根手指）就不理
          drag = { pid: e.pointerId, id: b.getAttribute('data-drag'), x: e.clientX, y: e.clientY, moved: false, float: null, src: b.getAttribute('data-src') };
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* 不支援就算了 */ }
        }
        function move(e) {
          if (!drag || (drag.pid != null && e.pointerId !== drag.pid)) return;
          if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
          if (!drag.moved) { drag.moved = true; setPick(null); can(true); drag.float = document.createElement('div'); drag.float.className = 'rs-float'; drag.float.innerHTML = im(drag.src); el.appendChild(drag.float); }
          drag.float.style.left = e.clientX + 'px'; drag.float.style.top = e.clientY + 'px';
          hot(hit(e.clientX, e.clientY));
        }
        function up(e) {
          if (!drag || (drag.pid != null && e.pointerId !== drag.pid)) return;
          var d = drag; drag = null; hot(null); can(false);
          if (d.float) d.float.remove();
          if (!d.moved) { var was = picked; setPick(was === d.id ? null : d.id); if (picked && o2.pickTip) tip(o2.pickTip(d.id)); return; }
          if (e.type === 'pointercancel') return;
          o2.drop(d.id, hit(e.clientX, e.clientY));
        }
        function click(e) {
          if (!picked || e.target.closest('[data-drag]')) return;
          var t = null, list = o2.targets();
          for (var n = e.target; n && n !== el; n = n.parentNode) if (list.indexOf(n) >= 0) { t = n; break; }
          if (!t) return;
          var id = picked; setPick(null); o2.drop(id, t);
        }
        el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
        el.addEventListener('click', click);
        return { off: function () { if (drag && drag.float) drag.float.remove(); drag = null; el.querySelectorAll('.rs-float').forEach(function (f) { f.remove(); }); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('click', click); setPick(null); } };
      }
      function tg(sel) { return function () { return [].slice.call(stage.querySelectorAll(sel)); }; }
      /** 用 dnd 做一件事：全部放好就 resolve */
      function task(o2) {
        return new Promise(function (resolve) {
          var k = dnd({ targets: o2.targets, pickTip: o2.pickTip, drop: function (id, t) { if (!t) return; if (o2.drop(id, t)) { k.off(); kit = null; resolve(); } } });
          kit = k;
        });
      }

      // ================= 開幕準備 7 項 =================
      // 1 擺桌椅：1 張桌子、2 張椅子拖到地上的虛線位置（吸附）
      function itemTable() {
        S.want = 'table'; draw();
        trayFn = function () {
          var s = '';
          if (!S.placed.table) s += ti('table', R + 'resto_table.webp', '桌子');
          var n = (S.placed.chairL ? 0 : 1) + (S.placed.chairR ? 0 : 1);
          if (n) s += ti('chair', R + 'resto_chair.webp', '椅子', n);
          return s || '<span>桌椅都擺好了！</span>';
        };
        drawTray(); tip('把桌子和 2 張椅子拖到地上的虛線位置。');
        return task({
          targets: tg('[data-slot]'), pickTip: function (id) { return id === 'table' ? '好，現在點中間的虛線。' : '好，現在點椅子的虛線。'; },
          drop: function (id, t) {
            var slot = t.getAttribute('data-slot');
            if ((id === 'table') !== (slot === 'table')) { tip(id === 'table' ? '桌子要放在中間的大虛線喔！' : '這是放桌子的位置，椅子放在兩邊！', true); shake(t); return false; }
            S.placed[slot] = true; draw(); drawTray();
            var n = Object.keys(S.placed).length;
            if (n < 3) { tip((id === 'table' ? '桌子' : '椅子') + '擺好了！（' + n + '／3）'); return false; }
            S.want = null; draw(); return true;
          }
        });
      }
      // 2 準備餐具：碗、湯匙、餐巾拖到櫃子上的影子位置（各 2 份）
      function itemWare() {
        S.want = 'ware'; S.zoom = [11, 62, 2.6]; draw();
        trayFn = function () {
          return Object.keys(WARE).map(function (kind) {
            var n = [0, 1].filter(function (k) { return !S.ware[kind + k]; }).length;
            return n ? ti(kind, WARE[kind].src, WARE[kind].name, n) : '';
          }).join('') || '<span>餐具都放好了！</span>';
        };
        drawTray(); tip('看櫃子上的影子，把碗、湯匙、餐巾放回去。');
        return task({
          targets: tg('[data-ware]'), pickTip: function (id) { return '好，現在點' + WARE[id].name + '的影子。'; },
          drop: function (id, t) {
            var kind = t.getAttribute('data-ware');
            if (kind !== id) { tip('這裡不是放' + WARE[id].name + '的地方，看看影子的形狀！', true); shake(t); return false; }
            S.ware[kind + t.getAttribute('data-k')] = 'new'; draw(); drawTray();
            var n = Object.keys(S.ware).length;
            if (n < 6) { tip(WARE[id].name + '放好了！（' + n + '／6）'); return false; }
            S.want = null; S.zoom = null; draw(); return true;
          }
        });
      }
      /** 到廚房（沿用 js/kitchen.js）：做完回到餐廳；中途按「離開」→ 整個餐廳一起離開 */
      function kitchen(o2) {
        el.style.visibility = 'hidden';
        return A.KITCHEN.play(child, Object.assign({ exit: opt.exit, test: false, title: '🍽️ 餐廳的廚房' }, o2)).then(function (r) {
          el.style.visibility = '';
          if (!r || !r.done) { closed = true; quitNow(); return Promise.reject('quit'); }
          return r;
        });
      }
      // 3 整理廚房：菜刀、湯杓、砧板掛回掛勾（沿用第 78 格）
      function itemHang() {
        trayFn = null; drawTray();
        return talkSeq([L(XL('talk'), '廚房的工具亂亂的。去廚房把菜刀、湯杓、砧板掛回掛勾吧！')])
          .then(function () {
            return kitchen({ mode: 'hang', openLines: [L(XL('cook'), '看掛勾上的影子，把每樣工具掛回它的家！')], endLines: [L(XL('smile'), '工具都回家了！回餐廳打勾吧！')] });
          });
      }
      // 4 備料：拿食材、清洗、切菜（沿用第 78 格前 3 步；切好的菜放進備料盤）
      function itemPrep() {
        return talkSeq([L(XL('cook'), '開幕前先備料：拿食材、清洗、切菜。開幕後就能馬上下鍋！')])
          .then(function () {
            return kitchen({ until: 3, show: [0, 3], openLines: [L(XL('talk'), '食譜在下面，做完一步就打勾！')], endLines: [L(XL('smile'), '切好的紅蘿蔔、馬鈴薯、番茄都放進備料盤了！'), L(XL('talk'), '回餐廳替「備料」打勾吧！')] });
          });
      }
      // 5 設定開幕菜單：5 張菜卡，只有蔬菜湯的食材都有；點其他菜，小莉說缺什麼
      function itemMenu() {
        S.want = 'menu'; draw();
        trayFn = function () { return S.menu ? '<span>菜單設定好了！</span>' : DISHES.filter(function (d) { return d.ok; }).map(function (d) { return ti(d.id, d.src, d.name, 0, 'card'); }).join(''); };   // 家長 12-12：做不出來的菜不顯示
        drawTray(); tip('今天的食材做得出蔬菜湯！把它貼到菜單板上。');
        return task({
          targets: tg('[data-t=board]'), pickTip: function (id) { var d = DISHES.filter(function (x) { return x.id === id; })[0]; return d.ok ? '好，現在點菜單板。' : '「' + d.name + '」？點菜單板試試看。'; },
          drop: function (id) {
            var d = DISHES.filter(function (x) { return x.id === id; })[0];
            if (!d.ok) { talkSeq([L(XL('talk'), '「' + d.name + '」要用' + d.miss + '，可是我們的廚房沒有' + d.miss + '……'), L(XL('cook'), '今天先放食材都有的菜吧！')]); tip('缺' + d.miss + '，今天做不出來。', true); return false; }
            S.menu = true; S.want = null; draw(); drawTray(); tip('蔬菜湯的食材都有！菜單設定好了。'); return true;
          }
        });
      }
      // 6 掛招牌：「綠洲餐廳」招牌拖到門口上方
      function itemSign() {
        S.want = 'sign'; draw();
        trayFn = function () { return S.sign ? '<span>招牌掛好了！</span>' : ti('sign', R + 'resto_sign.webp', '招牌'); };
        drawTray(); tip('把招牌拖到門口上方掛好。');
        return task({
          targets: tg('[data-t=door]'), pickTip: function () { return '好，現在點門口上方。'; },
          drop: function () { S.sign = true; S.newSign = true; S.want = null; draw(); drawTray(); tip('招牌掛好了！「' + SIGN_NAME + '」'); return true; }
        });
      }
      // 7 最後檢查：找出 3 個沒弄好的地方（家長 12-10：椅子歪了、地上有果皮、燈沒開），點到就修好
      function itemCheck() {
        S.problems = true; S.fixed = {}; trayFn = null; draw(); drawTray();
        return talkSeq([L(XL('cook'), '開幕前最後檢查一次！餐廳裡有 3 個地方沒弄好，你找得到嗎？')])
          .then(function () {
            tip('找一找：哪裡沒弄好？點它修好！（0／3）');
            return new Promise(function (resolve) {
              function onFix(e) {
                var b = e.target.closest('[data-fix]'); if (!b) return;
                var k = b.getAttribute('data-fix');
                if (k === 'none') { tip('這裡看起來沒問題，再找找看！', true); return; }
                if (S.fixed[k]) return;
                S.fixed[k] = 'new'; draw();
                var n = Object.keys(S.fixed).length;
                tip(({ chair: '椅子擺正了！', peel: '果皮撿起來了！', lamp: '燈打開了！' })[k] + '（' + n + '／3）');
                if (n < 3) return;
                stage.removeEventListener('click', onFix);
                later(function () { S.problems = null; draw(); resolve(); }, 700);
              }
              stage.addEventListener('click', onFix);
            });
          });
      }
      var RUN = [itemTable, itemWare, itemHang, itemPrep, itemMenu, itemSign, itemCheck];

      /** 已經做完的項目：畫面直接是做好的樣子（中途離開再回來、第 2 天開始） */
      function restore() {
        if (cur >= 1) S.placed = { table: true, chairL: true, chairR: true };
        if (cur >= 2) [0, 1].forEach(function (k) { Object.keys(WARE).forEach(function (kind) { S.ware[kind + k] = true; }); });
        if (cur >= 5) S.menu = true;
        if (cur >= 6) S.sign = true;
      }
      function loop(end) {
        if (cur >= end) return Promise.resolve();
        step((cur + 1) + '／7 ' + ITEMS[cur].name);
        drawList();
        return RUN[cur]().then(function () { trayFn = null; drawTray(); return waitCheck(); }).then(function () { return loop(end); });
      }

      // ================= 第 3 天：試營運 =================
      function guestsIn() {
        S.guests = true; S.walk = true; S.seat = { L: 'nini', R: 'axiang' }; S.nb = { L: 1, R: 1 };
        S.orders = [{ who: 'nini', side: 'L', st: 0, n: 1, fresh: true }, { who: 'axiang', side: 'R', st: 0, n: 1, fresh: true }];
      }
      function setOrd(st) { S.orders.forEach(function (od) { if (od.st < st) { od.st = st; od.fresh = true; } }); }
      function trialOrder() {
        step('試營運：點餐');
        guestsIn(); draw();
        tip('點客人頭上的對話泡泡，聽他們點什麼！');
        return new Promise(function (resolve) {
          function onBub(e) {
            var b = e.target.closest('[data-bub]'); if (!b) return;
            var od = order(b.getAttribute('data-bub')), w = od.who;
            stage.removeEventListener('click', onBub);
            talkSeq([L(w === 'nini' ? NINI : AX, w === 'nini' ? '我要一碗土島田園蔬菜湯！' : '我也要一碗蔬菜湯，謝謝！')]).then(function () {
              od.st = 1; od.fresh = true; draw();
              var n = S.orders.filter(function (x) { return x.st >= 1; }).length;
              if (n < 2) { tip('訂單卡在上面，隨時可以點開看。再問問另一位客人！'); stage.addEventListener('click', onBub); return; }
              trial = 1; save(); resolve();
            });
          }
          stage.addEventListener('click', onBub);
        });
      }
      function trialCook() {
        step('試營運：做湯');
        return talkSeq([L(XL('talk'), '兩位都點蔬菜湯！備料盤的菜已經切好了，我們去廚房下鍋吧！')])
          .then(function () {
            setOrd(2); draw();
            return kitchen({ cook: { done: 3 }, until: 6, show: [3, 6], bowls: 2, openLines: [L(XL('cook'), '開幕後只要 3 步：下鍋、煮湯、盛湯。煮一鍋，盛兩碗！')], endLines: [L(XL('smile'), '兩碗蔬菜湯好了！端去給客人吧！')] });
          })
          .then(function () { setOrd(3); trial = 2; save(); });
      }
      function trialServe() {
        step('試營運：送餐');
        S.want = 'serve'; draw();
        var left = { L: true, R: true };
        trayFn = function () { var n = Object.keys(left).length; return n ? ti('soup', K + 'bowl_soup.webp', '蔬菜湯', n) : '<span>湯都送到了！</span>'; };
        drawTray(); tip('把蔬菜湯送到點餐的客人面前。');
        return task({
          targets: tg('[data-guest]'), pickTip: function () { return '好，現在點要送給哪位客人。'; },
          drop: function (id, t) {
            var w = t.getAttribute('data-guest');
            if (!left[w]) { tip(gname(S.seat[w]) + '已經有湯了，送給另一位客人！', true); return false; }
            delete left[w]; S.bowls[w] = 'new';
            S.orders.forEach(function (od) { if (od.side === w) { od.st = 4; od.fresh = true; } });
            draw(); drawTray();
            if (Object.keys(left).length) { tip('送到了！再送一碗。'); return false; }
            S.want = null; draw(); return true;
          }
        }).then(function () {
          return talkSeq([L(NINI, '好好喝！'), L(AX, '跟金島的味道不一樣，好特別！')]);
        }).then(function () {
          S.bowls = { L: 'empty', R: 'empty' }; S.stains = [4, 4]; setOrd(5); draw();
          trial = 3; save();
        });
      }
      function trialClean() {
        step('試營運：收拾');
        if (!S.guests) guestsIn();
        S.bowls = { L: 'empty', R: 'empty' }; if (!S.stains) S.stains = [4, 4];
        S.orders.forEach(function (od) { od.st = 5; }); S.want = 'sink'; trayFn = null; draw(); drawTray();
        return talkSeq([L(XL('talk'), '客人吃飽了！把髒碗和湯匙拿回廚房水槽，再把桌子擦乾淨。')])
          .then(sinkTask)
          .then(wipeTask)
          .then(function () { setOrd(6); draw(); });
      }
      /** 髒碗、湯匙拖到廚房水槽（試營運、打工收拾清潔） */
      function sinkTask() {
        var need = [];
        ['L', 'R'].forEach(function (sd) { if (!S.bowls[sd]) return; need.push('bowl' + sd); if (S.nb[sd] > 1) need.push('bowl' + sd + '2'); if (!S.noSpoon[sd]) need.push('spoon' + sd); });
        S.want = 'sink'; draw();
        tip('把桌上一閃一閃的髒碗、湯匙，拖到右下角的廚房水槽。');
        return task({
          targets: tg('[data-t=sink]'), pickTip: function () { return '好，現在點廚房水槽。'; },
          drop: function (id) {
            S.sunk[id] = true; draw();
            var n = need.filter(function (k) { return S.sunk[k]; }).length;
            if (n < need.length) { tip('拿回水槽了！還有 ' + (need.length - n) + ' 樣（' + n + '／' + need.length + '）'); return false; }
            return true;
          }
        });
      }
      /** 拿抹布擦桌上的湯漬（S.stains＝[左, 右]，每塊 4 下） */
      function wipeTask() {
        var total = S.stains.reduce(function (a, n) { return a + Math.max(0, n); }, 0);
        S.want = 'wipe'; draw();
        trayFn = function () { return hold ? '<span>拿著抹布，在桌上的湯漬擦一擦！</span>' : ti('rag', R + 'rag.webp', '抹布'); };
        drawTray(); tip('桌上有湯漬！點下面的抹布拿起來，在湯漬上擦一擦。');
        return new Promise(function (resolve) {
          function pick(e) {
            if (hold || !e.target.closest('[data-drag=rag]')) return;
            var d = document.createElement('div'); d.className = 'rs-hold'; d.setAttribute('data-hold', 'rag'); d.style.width = '12%'; d.innerHTML = im(R + 'rag.webp');
            hold = { el: d, down: true, px: null, acc: 0 }; d.style.left = P.rag[0] + '%'; d.style.top = P.rag[1] + '%';
            cam.appendChild(d); drawTray(); tip('拿起抹布了！在湯漬上擦一擦！');
            try { el.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
          }
          function move(e, first) {
            if (!hold || !hold.down) return;
            var r = cam.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 100, py = (e.clientY - r.top) / r.height * 100;
            hold.el.style.left = px + '%'; hold.el.style.top = py + '%';
            var k = -1;
            stage.querySelectorAll('[data-stain]').forEach(function (s) { var q = s.getBoundingClientRect(); if (e.clientX >= q.left - q.width * .3 && e.clientX <= q.right + q.width * .3 && e.clientY >= q.top - q.height && e.clientY <= q.bottom + q.height) k = +s.getAttribute('data-stain'); });
            if (k < 0) { hold.px = null; return; }
            var sw = stage.querySelector('[data-stain="' + k + '"]').getBoundingClientRect().width;
            if (first || !hold.px) { hold.px = [e.clientX, e.clientY]; if (first) wipe(k, e); return; }
            hold.acc += Math.hypot(e.clientX - hold.px[0], e.clientY - hold.px[1]); hold.px = [e.clientX, e.clientY];
            if (hold.acc > sw * 0.45) { hold.acc = 0; wipe(k, e); }
          }
          function wipe(k, e) {
            S.stains[k]--;
            var r = stage.getBoundingClientRect(), b = document.createElement('i'); b.className = 'rs-bubs';
            b.style.left = ((e.clientX - r.left) / r.width * 100) + '%'; b.style.top = ((e.clientY - r.top) / r.height * 100) + '%';
            stage.appendChild(b); later(function () { b.remove(); }, 950);
            var s = stage.querySelector('[data-stain="' + k + '"]'); if (s) s.style.opacity = Math.max(0, S.stains[k]) / 4;
            var left = S.stains.reduce(function (a, n) { return a + Math.max(0, n); }, 0);
            if (left > 0) { tip('擦擦擦……（' + (total - left) + '／' + total + '）'); return; }
            el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); tray.removeEventListener('pointerdown', pick);
            hold.el.remove(); hold = null; S.want = null; trayFn = null; draw(); drawTray();
            resolve();
          }
          function down(e) { if (!hold || e.target.closest('.rs-tray') || e.target.isConnected && !stage.contains(e.target) && !e.target.closest('[data-drag=rag]')) return; hold.down = true; move(e, true); try { el.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ } }
          function mv(e) { move(e, false); }
          function up() { if (hold) hold.down = false; }
          tray.addEventListener('pointerdown', pick);
          el.addEventListener('pointerdown', down); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
        });
      }

      // ================= 2026-12-12 小小職人：綠洲餐廳打工（docs/earth/LITTLE_PRO_PLAN.md 第 8 節） =================
      // opt.seed＝日期＋孩子（同一天重來內容一樣）；JG＝今天的 2 位客人；JN＝左右座位各點幾碗；JPAY＝點一碗的客人付 20 或 50 元；EVS＝小狀況發生在哪個座位
      var JG = [], JN = { L: 1, R: 1 }, JPAY = { L: 50, R: 50 }, JOBEV = null, EVS = 'L', SOUP_P = 20;   // 2026-12-20 一碗 20 元；點一碗的客人付 20（剛好）或 50 元
      function seeded(str) {
        var x = 0; for (var i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) >>> 0;
        return function () { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return (x >>> 8) / 16777216; };
      }
      function jobSteps(i) { S.jstep = i; drawList(); }
      function coinImg(v, attr) { return '<button type="button" class="co"' + (attr || '') + ' aria-label="' + v + ' 元">' + im(M + 'coin_' + v + '.webp') + '<b>' + v + '</b></button>'; }
      function coinsOf(v) { var c = []; while (v > 0) { var k = v >= 10 ? 10 : v >= 5 ? 5 : 1; c.push(k); v -= k; } return c; }
      function jobCard() {
        return new Promise(function (resolve) {
          var c = document.createElement('div'); c.className = 'rs-jobc'; c.setAttribute('data-testid', 'job-card');
          c.innerHTML = '<div><small>今天的工作</small><i>' + J.icon + '</i><b>' + J.name + '</b><button type="button" class="btn primary" data-a="go">開始工作！</button></div>';
          ui.appendChild(c);
          c.querySelector('[data-a=go]').addEventListener('click', function () { c.remove(); resolve(); });
        });
      }
      /** 送 1 碗湯給 side 的客人（打翻後補一碗、再來一碗） */
      function serveOne(sd, say) {
        return talkSeq([L(XL('cook'), say)]).then(function () {
          S.want = 'serve'; draw();
          var done = false;
          trayFn = function () { return done ? '<span>送到了！</span>' : ti('soup', K + 'bowl_soup.webp', '蔬菜湯'); };
          drawTray(); tip('把蔬菜湯送到' + gname(S.seat[sd]) + '面前。');
          return task({
            targets: tg('[data-guest]'), pickTip: function () { return '好，現在點' + gname(S.seat[sd]) + '。'; },
            drop: function (id, t) {
              if (t.getAttribute('data-guest') !== sd) { tip('這碗是' + gname(S.seat[sd]) + '的喔！', true); shake(t); return false; }
              done = true; S.bowls[sd] = 'new'; S.want = null; trayFn = null;
              var od = order(sd); if (od) { od.st = 4; od.fresh = true; }
              draw(); drawTray(); return true;
            }
          });
        });
      }
      /** 從餐具櫃拿 want（湯匙／餐巾）給 side 的客人；拿錯、給錯人都有提示 */
      var wareMiss = 0;   // 拿錯餐具的次數（3c 營業小狀況：第一次就做對）
      function giveWare(sd, want) {
        S.want = 'give'; draw();
        trayFn = function () { return '<em class="rs-cab">🗄️ 餐具櫃</em>' + Object.keys(WARE).map(function (k) { return ti(k, WARE[k].src, WARE[k].name); }).join(''); };
        drawTray(); tip('從餐具櫃拿' + WARE[want].name + '，送到' + gname(S.seat[sd]) + '面前。');
        return task({
          targets: tg('[data-guest]'), pickTip: function (id) { return '好，拿了' + WARE[id].name + '。現在點要給的客人。'; },
          drop: function (id, t) {
            if (t.getAttribute('data-guest') !== sd) { wareMiss++; tip('是' + gname(S.seat[sd]) + '需要喔！', true); shake(t); return false; }
            if (id !== want) { wareMiss++; tip(gname(S.seat[sd]) + '要的不是' + WARE[id].name + '喔！再聽聽看。', true); shake(t); return false; }
            S.want = null; trayFn = null; draw(); drawTray(); return true;
          }
        });
      }
      /** 客人吃湯（only＝只有那一位） */
      function eat(only) {
        var sides = only ? [only] : ['L', 'R'];
        return talkSeq(sides.map(function (sd, i) { return L(gwho(S.seat[sd]), only ? '真好喝！' : i ? '蔬菜好甜！' : '好好喝！'); })).then(function () {
          sides.forEach(function (sd) { S.bowls[sd] = 'empty'; S.napkin[sd] = false; });
          S.orders.forEach(function (od) { if (sides.indexOf(od.side) >= 0 && od.st < 5) { od.st = 5; od.fresh = true; } });
          draw();
        });
      }
      function leave() {
        return talkSeq([L(gwho(S.seat.L, true), '謝謝招待！'), L(gwho(S.seat.R, true), '下次還要再來！')]).then(function () {
          S.left = S.seat; S.seat = {}; S.orders = []; S.napkin = {}; draw();
        });
      }

      // ---------- 5 種小狀況 ----------
      function evSpill() {
        var sd = EVS, gid = S.seat[sd];
        S.bowls[sd] = null; S.stains = sd === 'L' ? [4, 0] : [0, 4]; draw();
        step('小小職人｜湯打翻了！');
        return talkSeq([L(gwho(gid), '哎呀！我不小心把湯打翻了……'),
          L(XL('talk'), '要跟' + gname(gid) + '說什麼呢？', { choices: [{ label: '有沒有燙到？', val: 'care', primary: true }, { label: '怎麼這麼不小心！', val: 'mad' }] })])
          .then(function (v) {
            return talkSeq((v === 'mad' ? [L(XL('hope'), gname(gid) + '不是故意的。先問問有沒有燙到，比較貼心喔！')] : [])
              .concat([L(gwho(gid, true), '我沒有燙到，謝謝你關心我！'), L(XL('cook'), '先把桌子擦乾淨，我再盛一碗新的！')]));
          })
          .then(wipeTask)
          .then(function () { S.stains = null; return serveOne(sd, '新的蔬菜湯好了！送給' + gname(gid) + '吧！'); })
          .then(function () { return talkSeq([L(gwho(gid, true), '謝謝你！')]); });
      }
      function evForgot() {
        var sd = EVS, gid = S.left[sd];
        S.bag = sd; draw();
        step('小小職人｜椅子上有東西？');
        return talkSeq([L(XL('talk'), '咦？' + gname(gid) + '坐的椅子上，有一個超市紙袋……'),
          L(XL('talk'), '這不是我們餐廳的東西，要怎麼辦呢？', { choices: [{ label: '自己留著', val: 'keep' }, { label: '追出去還給他', val: 'give', primary: true }] })])
          .then(function (v) {
            return talkSeq((v === 'keep' ? [L(XL('hope'), '這不是我們的東西喔！' + gname(gid) + '發現不見了，一定很著急。')] : [])
              .concat([L(XL('cook'), '快！拿著紙袋，追到門口還給' + gname(gid) + '！')]));
          })
          .then(function () {
            S.want = 'bag'; draw(); tip('把椅子上的紙袋拖到門口（或點紙袋，再點門口）。');
            return task({ targets: tg('[data-t=door2]'), pickTip: function () { return '好，現在點門口。'; }, drop: function () { S.bag = null; S.want = null; S.doorG = gid; draw(); return true; } });
          })
          .then(function () { return talkSeq([L(gwho(gid, true), '我的紙袋！謝謝你追出來還給我！'), L(XL('smile'), '做得好！撿到東西，要還給主人。')]); })
          .then(function () { S.doorG = null; draw(); });
      }
      function evSpoon() {
        var sd = EVS, gid = S.seat[sd];
        step('小小職人｜少了湯匙');
        return talkSeq([L(gwho(gid), '咦？沒有湯匙，要怎麼喝湯呢？'), L(XL('hope'), '哎呀，忘了給湯匙！去餐具櫃拿一支給' + gname(gid) + '！')])
          .then(function () { return giveWare(sd, 'spoon'); })
          .then(function () { S.noSpoon[sd] = false; draw(); return talkSeq([L(gwho(gid, true), '有湯匙了，謝謝你！')]); });
      }
      function evNapkin() {
        var sd = EVS, gid = S.seat[sd];
        step('小小職人｜客人要紙巾');
        return talkSeq([L(gwho(gid), '哎呀，嘴巴沾到湯了……有紙巾嗎？'), L(XL('talk'), '去餐具櫃拿餐巾紙給' + gname(gid) + '！')])
          .then(function () { return giveWare(sd, 'napkin'); })
          .then(function () { S.napkin[sd] = true; draw(); return talkSeq([L(gwho(gid, true), '擦乾淨了，謝謝你！')]); });
      }
      function evMore() {
        var sd = EVS, gid = S.seat[sd];
        step('小小職人｜再來一碗！');
        return talkSeq([L(gwho(gid), '太好喝了！可以再來一碗嗎？'), L(XL('smile'), JOBK === 'waiter' ? '好的！先在點餐卡上幫' + gname(gid) + '加一碗。' : '好的！我馬上盛一碗！')])
          .then(function () {
            if (JOBK !== 'waiter') return null;
            var od = order(sd);
            return new Promise(function (resolve) {
              S.want = 'addord'; draw(); tip('點上面「' + gname(gid) + '」的點餐卡，加一碗！');
              ordHook = function (side) {
                if (side !== sd) { tip('是' + gname(gid) + '要再來一碗喔！', true); return; }
                ordHook = null; od.n++; od.st = 3; od.fresh = true; S.want = null; draw();
                tip(gname(gid) + '的點餐卡：蔬菜湯 ×' + od.n); resolve();
              };
            });
          })
          .then(function () { return serveOne(sd, '再來一碗好了！送過去吧！'); })
          .then(function () { return eat(sd); });
      }
      function midEvent() { return JOBEV === 'spill' ? evSpill() : JOBEV === 'spoon' ? evSpoon() : JOBEV === 'napkin' ? evNapkin() : null; }

      // ---------- 🍽️ 外場服務生：帶位 → 點餐 → 送餐 →（小狀況）→ 吃 → 結帳找錢 ----------
      function wSeat() {
        jobSteps(0); step('小小職人｜帶位');
        S.door = JG.slice(); S.want = 'seat'; trayFn = null; draw(); drawTray();
        return talkSeq([L(XL('smile'), '有客人來了！'), L(gwho(JG[0]), '你好！我們兩個人。')]).then(function () {
          tip('帶客人到座位：把門口的客人拖到椅子上（或點客人，再點椅子）。');
          return task({
            targets: tg('[data-seat]'), pickTip: function () { return '好，現在點一張空椅子。'; },
            drop: function (id, t) {
              var gid = id.slice(2), sd = t.getAttribute('data-seat');
              S.seat[sd] = gid; S.door = S.door.filter(function (x) { return x !== gid; }); S.walk = sd; draw();
              if (S.door.length) { tip('請坐！再帶另一位客人。'); return false; }
              S.want = null; draw(); return true;
            }
          });
        });
      }
      function wOrder() {
        jobSteps(1); step('小小職人｜點餐');
        S.orders = ['L', 'R'].map(function (sd) { return { who: S.seat[sd], side: sd, st: 0, n: JN[sd], fresh: true }; }); draw();
        tip('點客人頭上的對話泡泡，聽聽要幾碗湯！');
        return new Promise(function (resolve) {
          function ask(od) {
            stage.removeEventListener('click', onBub);
            S.asking = od.side; draw();   // 正在問的客人：泡泡先收起來
            talkSeq([L(gwho(od.who), od.n === 1 ? '我要一碗土島田園蔬菜湯！' : '我好餓喔，要兩碗蔬菜湯！')]).then(function () {
              trayFn = function () {
                return '<div class="rs-pane" data-testid="order-pad"><span class="q">📝 ' + gname(od.who) + '要幾碗？在點餐卡上記下來：</span>' +
                  [1, 2, 3].map(function (n) { return '<button type="button" class="pad" data-pad="' + n + '"><i>' + new Array(n + 1).join('🥣') + '</i>' + n + ' 碗</button>'; }).join('') + '</div>';
              };
              drawTray(); tip(gname(od.who) + '要幾碗湯？'); el.setAttribute('data-ask', od.n);   // 給測試看
              tray.onclick = function (e) {
                var b = e.target.closest('[data-pad]'); if (!b) return;
                if (+b.getAttribute('data-pad') !== od.n) { tip('咦？' + gname(od.who) + '不是這樣說的，再聽一次！', true); tray.onclick = null; ask(od); return; }
                tray.onclick = null; trayFn = null; drawTray();
                od.st = 1; od.fresh = true; S.asking = null; draw();
                if (S.orders.some(function (x) { return x.st < 1; })) { tip('記好了！再問問另一位客人。'); stage.addEventListener('click', onBub); return; }
                resolve();
              };
            });
          }
          function onBub(e) { var b = e.target.closest('[data-bub]'); if (b) ask(order(b.getAttribute('data-bub'))); }
          stage.addEventListener('click', onBub);
        });
      }
      function wServe(si, say) {
        jobSteps(si); step('小小職人｜送餐');
        S.orders.forEach(function (od) { od.st = 2; od.fresh = true; }); draw();
        return talkSeq([L(XL('cook'), say || '點餐卡收到了！' + (JN.L + JN.R) + ' 碗蔬菜湯……盛好了！照點餐卡，送到客人面前！')]).then(function () {
          if (JOBEV === 'spoon') S.noSpoon[EVS] = true;   // 小狀況：這位客人少給了湯匙
          S.orders.forEach(function (od) { od.st = 3; od.fresh = true; }); S.want = 'serve'; draw();
          var got = { L: 0, R: 0 }, all = JN.L + JN.R;
          trayFn = function () { var n = all - got.L - got.R; return n ? ti('soup', K + 'bowl_soup.webp', '蔬菜湯', n) : '<span>湯都送到了！</span>'; };
          drawTray(); tip('把蔬菜湯送到客人面前。看點餐卡：每位要幾碗？');
          return task({
            targets: tg('[data-guest]'), pickTip: function () { return '好，現在點要送給哪位客人。'; },
            drop: function (id, t) {
              var sd = t.getAttribute('data-guest');
              if (got[sd] >= JN[sd]) { tip(gname(S.seat[sd]) + '點了 ' + JN[sd] + ' 碗，已經送齊了！看看點餐卡。', true); shake(t); return false; }
              got[sd]++; S.nb[sd] = got[sd]; S.bowls[sd] = 'new';
              if (got[sd] === JN[sd]) { var od = order(sd); od.st = 4; od.fresh = true; }
              draw(); drawTray();
              if (got.L + got.R < all) { tip('送到了！（' + (got.L + got.R) + '／' + all + '）'); return false; }
              S.want = null; draw(); return true;
            }
          });
        });
      }
      /** 結帳：一碗 SOUP_P 元 × 幾碗 → 客人付錢 → 從錢盒拿硬幣找錢。2026-12-20 金流定案（COIN_ECONOMY_PLAN 第四節）：蔬菜湯一碗 5 → 20 元；1 碗付 20／50、2 碗付 50、3 碗付 100 */
      function payOne(sd) {
        var od = order(sd), n = od.n, total = n * SOUP_P, paid = n === 1 ? JPAY[sd] : n === 2 ? 50 : 100, change = paid - total;
        el.setAttribute('data-bill', total + ',' + change);   // 給測試看
        return talkSeq([L(gwho(od.who), '我吃飽了，要結帳！')]).then(function () {
          return new Promise(function (resolve) {   // 1. 算錢
            var opts = [total, total + 10, total > SOUP_P ? total - 10 : total + 20].sort(function (a, b) { return a - b; });
            trayFn = function () { return '<div class="rs-pane" data-testid="bill"><span class="q">🧾 蔬菜湯一碗 ' + SOUP_P + ' 元，' + gname(od.who) + '吃了 ' + n + ' 碗，要多少錢？</span>' + opts.map(function (v) { return '<button type="button" class="btn" data-sum="' + v + '">' + v + ' 元</button>'; }).join('') + '</div>'; };
            drawTray(); tip(n === 1 ? '一碗 ' + SOUP_P + ' 元，要多少錢？' : n + ' 碗，每碗 ' + SOUP_P + ' 元，要多少錢？');
            tray.onclick = function (e) {
              var b = e.target.closest('[data-sum]'); if (!b) return;
              if (+b.getAttribute('data-sum') !== total) { tip(n === 1 ? '一碗就是 ' + SOUP_P + ' 元喔！' : n === 2 ? '兩碗：20 元＋20 元，是多少？' : '三碗：20＋20＋20，是多少？', true); shake(b); return; }
              tray.onclick = null; trayFn = null; drawTray(); resolve();   // 2026-12-22 剛好不用找錢時也收起結帳面板
            };
          });
        }).then(function () {
          return talkSeq([L(gwho(od.who), total + ' 元，好的！給你 ' + paid + ' 元。')]);
        }).then(function () {
          if (!change) return talkSeq([L(gwho(od.who, true), '剛剛好，不用找錢！')]);
          return new Promise(function (resolve) {   // 2. 找錢
            var back = [];
            function sum() { return back.reduce(function (a, v) { return a + v; }, 0); }
            trayFn = function () {
              return '<div class="rs-pane" data-testid="change"><span class="q">💰 客人給 ' + paid + ' 元，蔬菜湯 ' + total + ' 元，要找多少？從錢盒拿硬幣：</span>' +
                '<em class="rs-cab">錢盒</em>' + [1, 5, 10].map(function (v) { return coinImg(v, ' data-coin="' + v + '"'); }).join('') +
                '<span class="chg" data-a="chg" aria-label="找給客人的錢">' + (back.length ? [10, 5, 1].map(function (v) {   // 同一種硬幣疊成一個＋「×幾」（家長 12-12：5 個 1 元排一排會換行）
                  var n = back.filter(function (x) { return x === v; }).length;
                  return n ? '<span class="cx">' + coinImg(v, ' data-back="' + v + '"') + (n > 1 ? '<em>×' + n + '</em>' : '') + '</span>' : '';
                }).join('') : '找的錢放這裡') + '</span>' +
                '<button type="button" class="btn primary" data-a="chgok">找好了（' + sum() + ' 元）</button></div>';
            };
            drawTray(); tip('客人給 ' + paid + ' 元，蔬菜湯 ' + total + ' 元。點錢盒的硬幣，把要找的錢放好，再按「找好了」。');
            tray.onclick = function (e) {
              var c = e.target.closest('[data-coin]'), bk = e.target.closest('[data-back]'), ok = e.target.closest('[data-a=chgok]');
              if (c) { back.push(+c.getAttribute('data-coin')); drawTray(); return; }
              if (bk) { back.splice(back.indexOf(+bk.getAttribute('data-back')), 1); drawTray(); return; }   // 點一下放回錢盒一個
              if (!ok) return;
              var v = sum();
              if (v !== change) { tip(v < change ? '還不夠喔！' + paid + ' 元－' + total + ' 元，要找幾元？' : '找太多了！點下面的硬幣可以放回錢盒。', true); shake(ok); return; }
              tray.onclick = null; trayFn = null; drawTray(); resolve();
            };
          }).then(function () { return talkSeq([L(gwho(od.who, true), '找我 ' + change + ' 元，對了！謝謝！')]); });
        }).then(function () { od.st = 6; od.fresh = true; draw(); });
      }
      function wCheckout() {
        jobSteps(3); step('小小職人｜結帳');
        return payOne('L').then(function () { return payOne('R'); });
      }
      function waiterFlow() {
        return wSeat().then(wOrder).then(function () { return wServe(2); }).then(midEvent).then(function () { return eat(); })
          .then(function () { return JOBEV === 'more' ? evMore() : null; })
          .then(wCheckout).then(leave)
          .then(function () { return JOBEV === 'forgot' ? evForgot() : null; });
      }

      // ---------- 🍲 廚房幫手：客人點好餐 → 到廚房洗菜、切菜、下鍋煮、盛湯（4 個碗只盛點的碗數）→ 端出去 →（小狀況）→ 吃完走了 ----------
      function kitchenFlow() {
        var all = JN.L + JN.R;
        S.seat = { L: JG[0], R: JG[1] }; S.walk = true;
        S.orders = ['L', 'R'].map(function (sd) { return { who: S.seat[sd], side: sd, st: 1, n: JN[sd], fresh: true }; });
        draw(); drawList();
        return talkSeq([L(XL('talk'), gname(JG[0]) + '和' + gname(JG[1]) + '點好餐了！看上面的點餐卡：一共 ' + all + ' 碗蔬菜湯。'), L(XL('cook'), '食材我從冰箱拿出來了，我們去廚房，從洗菜開始！')])
          .then(function () {
            jobSteps(0); step('小小職人｜在廚房');
            S.orders.forEach(function (od) { od.st = 2; od.fresh = true; }); draw();
            // 沿用料理教室第 2～6 步（清洗、切菜、下鍋、煮湯、盛湯）；做完一步打勾，同時更新打工清單
            var MAP = { 2: 1, 3: 2, 5: 3, 6: 4 };
            return kitchen({ cook: { done: 1 }, until: 6, show: [1, 6], bowls: all, spare: 4, onSave: function (st) { if (MAP[st.done]) jobSteps(MAP[st.done]); },
              openLines: [L(XL('cook'), '客人點了 ' + all + ' 碗。食譜在下面，做完一步就打勾！')], endLines: [L(XL('smile'), all + ' 碗蔬菜湯盛好了！端出去給客人吧！')] });
          })
          .then(function () { return wServe(4, '照點餐卡，把蔬菜湯送到客人面前！'); })
          .then(midEvent).then(function () { return eat(); })
          .then(function () { return JOBEV === 'more' ? evMore() : null; })
          .then(leave);
      }

      // ---------- 🧽 收拾清潔：客人在吃 →（小狀況）→ 走了 → 收碗到水槽 → 擦桌子 → 洗好的碗、湯匙放回櫃子 ----------
      function cleanFlow() {
        S.seat = { L: JG[0], R: JG[1] }; S.walk = true; S.bowls = { L: 'full', R: 'full' }; S.nb = { L: 1, R: 1 };
        ['bowl', 'spoon'].forEach(function (k) { S.ware[k + 0] = false; S.ware[k + 1] = false; });   // 碗、湯匙拿去給客人用了
        if (JOBEV === 'spoon') S.noSpoon[EVS] = true;
        draw(); drawList();
        return talkSeq([L(XL('talk'), gname(JG[0]) + '和' + gname(JG[1]) + '正在喝蔬菜湯。等他們吃完，就輪到我們收拾了！')])
          .then(midEvent).then(function () { return eat(); })
          .then(function () { return JOBEV === 'more' ? evMore() : null; })
          .then(leave)
          .then(function () { return JOBEV === 'forgot' ? evForgot() : null; })
          .then(function () {
            jobSteps(0); step('小小職人｜收碗'); S.stains = [4, 4]; draw();
            return talkSeq([L(XL('talk'), '客人吃飽走了！把桌上的髒碗和湯匙，拿回廚房水槽。')]);
          })
          .then(sinkTask)
          .then(function () { jobSteps(1); step('小小職人｜擦桌子'); return talkSeq([L(XL('cook'), '碗我來洗！你幫我把桌子擦乾淨。')]); })
          .then(wipeTask)
          .then(function () {
            jobSteps(2); step('小小職人｜放回櫃子');
            return talkSeq([L(XL('smile'), '桌子乾淨了！碗和湯匙也洗好了，放回櫃子吧！')]);
          })
          .then(function () {
            S.want = 'ware'; S.zoom = [11, 62, 2.6]; draw();
            function left() { return Object.keys(S.ware).filter(function (k) { return S.ware[k] === false; }); }
            trayFn = function () {
              return ['bowl', 'spoon'].map(function (kind) { var n = [0, 1].filter(function (k) { return S.ware[kind + k] === false; }).length; return n ? ti(kind, WARE[kind].src, WARE[kind].name, n) : ''; }).join('') || '<span>都放好了！</span>';
            };
            drawTray(); tip('看櫃子上的影子，把洗好的碗和湯匙放回去。');
            return task({
              targets: tg('[data-ware]'), pickTip: function (id) { return '好，現在點' + WARE[id].name + '的影子。'; },
              drop: function (id, t) {
                var kind = t.getAttribute('data-ware');
                if (kind !== id) { tip('這裡不是放' + WARE[id].name + '的地方，看看影子的形狀！', true); shake(t); return false; }
                S.ware[kind + t.getAttribute('data-k')] = 'new'; draw(); drawTray();
                if (left().length) { tip(WARE[id].name + '放好了！（' + (4 - left().length) + '／4）'); return false; }
                S.want = null; S.zoom = null; trayFn = null; draw(); drawTray(); return true;
              }
            });
          })
          .then(function () { return talkSeq([L(XL('smile'), '桌子乾乾淨淨，餐具也都回家了！')]); });
      }

      /** 發薪水：小莉遞上島嶼幣（真的加錢在 earth.js 的 store.payJob） */
      function jobPay() {
        var pay = opt.pay || 10;
        jobSteps(J.steps.length); step('小小職人｜發薪水');
        return talkSeq([L(XL('smile'), '辛苦了！工作完成！這是今天的薪水：島嶼幣 ' + pay + ' 元！')]).then(function () {
          return new Promise(function (resolve) {
            trayFn = function () { return '<div class="rs-pane" data-testid="job-pay">' + coinsOf(pay).map(function (v) { return coinImg(v); }).join('') + '<b>🪙 島嶼幣 +' + pay + ' 元</b><button type="button" class="btn primary" data-a="take">收下薪水</button></div>'; };
            drawTray(); tip('收下薪水吧！');
            tray.querySelector('[data-a=take]').addEventListener('click', function () { trayFn = null; drawTray(); resolve(); });
          });
        }).then(function () { return talkSeq([L(XL('talk'), '明天也歡迎再來幫忙喔！')]); })
          .then(function () { if (opt.test) toast('🧑‍🍳 小小職人完成：主線會得到島嶼幣 ' + pay + ' 元（試玩，不會存檔）', 'pos'); });
      }
      function runJob() {
        var Rn = seeded(String(opt.seed || Date.now()));
        var a = Math.floor(Rn() * 4), b = (a + 1 + Math.floor(Rn() * 3)) % 4;
        JG = [JOB_GUESTS[a], JOB_GUESTS[b]];
        var POOL = JOBK === 'kitchen' ? JOB_EVENTS.filter(function (e) { return e !== 'forgot'; }) : JOB_EVENTS;   // 廚房幫手不收拾，沒有「客人忘了東西」
        JOBEV = POOL.indexOf(opt.event) >= 0 ? opt.event : POOL[Math.floor(Rn() * POOL.length)];
        var two = Rn() < 0.5 ? 'L' : 'R';
        if (JOBK === 'waiter' && Rn() < 0.6) JN[two] = 2;   // 有時候一位客人點兩碗
        if (JOBK === 'kitchen' && Rn() < 0.5) JN[two] = 2;   // 廚房幫手：一共 2～3 碗
        EVS = JN.L === JN.R ? (Rn() < 0.5 ? 'L' : 'R') : JN.L === 1 ? 'L' : 'R';   // 小狀況發生在點一碗的客人
        JPAY = { L: Rn() < 0.5 ? 20 : 50, R: Rn() < 0.5 ? 20 : 50 };
        el.setAttribute('data-job', JOBK + ',' + JOBEV + ',' + JN.L + ',' + JN.R);   // 給測試看
        restore(); S.guests = true; S.seat = {}; draw(); drawTray(); drawList();
        step('小小職人｜' + J.name);
        return talkSeq([L(XL('smile'), hi(child, '今天來餐廳幫忙吧！')), L(XL('talk'), '今天的工作是──')])
          .then(jobCard)
          .then(function () { return talkSeq([L(XL('cook'), J.say)]); })
          .then(JOBK === 'waiter' ? waiterFlow : JOBK === 'kitchen' ? kitchenFlow : cleanFlow)
          .then(jobPay);
      }

      // ================= 2026-12-21 我的餐廳 3b：營業（docs/earth/MY_RESTAURANT_PLAN.md） =================
      // opt.biz＝{ guests: [{ g, type, want, dish, why, price, paid }], at: 從第幾位開始, menu: { 菜: { n, price } }, names: { 菜: 名字 }, onServe(i) }
      // 客人兩位兩位進來：帶位 → 點泡泡聽客人要什麼、在點餐卡記下來（太貴或賣完的客人說完就走）→ 從出餐台送菜 → 吃 → 結帳找錢 → 收拾。
      var BZ = opt.biz || null;
      function bzName(d) { return BZ.names && BZ.names[d] || d; }
      function bzLeft() {   // 出餐台還有幾份（開店做好的份數－已經賣掉的）
        var left = {};
        Object.keys(BZ.menu).forEach(function (d) { left[d] = BZ.menu[d].n; });
        BZ.guests.forEach(function (x, i) { if (x.dish && (i < BZ.at || x.out)) left[x.dish] -= x.n || 1; });
        return left;
      }
      function bzSay(x) {
        var w = bzName(x.want), d = x.dish && bzName(x.dish), pw = BZ.menu[x.want].price;
        if (x.why === 'want') return '我要一份「' + w + '」！';
        if (x.why === 'other') return (x.wwhy === 'pricey' ? '「' + w + '」要 ' + pw + ' 元……有點貴。' : '「' + w + '」賣完了啊……') + '那我要一份「' + d + '」！';
        if (x.why === 'pricey') return '「' + w + '」要 ' + pw + ' 元……太貴了，我下次再來。';
        return '想吃的都賣完了……下次早一點來！';
      }
      function bzSeat(round) {
        jobSteps(0); step('營業｜帶位');
        S.door = round.map(function (r) { return r.x.g; }); S.want = 'seat'; trayFn = null; draw(); drawTray();
        // 家長 12-21：今天第一批客人進門時，口碑好 →「聽說這家店服務不錯！」；裝飾擺滿 →「這家店好漂亮呀！」
        var praise = [];
        if (round[0].i === 0) {
          if (BZ.rep) praise.push('聽說這家店服務不錯！');
          if (BZ.deco) praise.push('哇，這家店好漂亮呀！');
        }
        var lines = [L(XL('smile'), round.length > 1 ? '有 2 位客人來了！' : '有客人來了！'), L(gwho(round[0].x.g), round.length > 1 ? '你好！我們兩個人。' : '你好！我一個人。')]
          .concat(praise.map(function (t, k) { return L(gwho((round[k] || round[0]).x.g, true), t); }))
          .concat(praise.length ? [L(XL('smile'), '謝謝誇獎！歡迎光臨！')] : []);
        if (praise.length) el.setAttribute('data-praise', praise.length);   // 給測試看
        return talkSeq(lines).then(function () {
          tip('帶客人到座位：把門口的客人拖到椅子上（或點客人，再點椅子）。');
          return task({
            targets: tg('[data-seat]'), pickTip: function () { return '好，現在點一張空椅子。'; },
            drop: function (id, t) {
              var gid = id.slice(2), sd = t.getAttribute('data-seat'), r = round.filter(function (q) { return q.x.g === gid && !q.sd; })[0];
              S.seat[sd] = gid; r.sd = sd; S.door.splice(S.door.indexOf(gid), 1); S.walk = sd; draw();
              if (S.door.length) { tip('請坐！再帶另一位客人。'); return false; }
              S.want = null; draw(); return true;
            }
          });
        });
      }
      function bzOrder(round) {
        jobSteps(1); step('營業｜點餐');
        S.orders = round.map(function (r) { return { who: r.x.g, side: r.sd, st: 0, n: 1, dn: '？', fresh: true }; }); draw();
        tip('點客人頭上的對話泡泡，聽聽要點什麼！');
        var dishes = Object.keys(BZ.menu);
        return new Promise(function (resolve) {
          function next() {
            if (round.every(function (r) { return r.heard; })) { stage.removeEventListener('click', onBub); resolve(); return; }
            tip('記好了！再問問另一位客人。');
          }
          function ask(od) {
            var r = round.filter(function (q) { return q.sd === od.side; })[0], x = r.x;
            stage.removeEventListener('click', onBub);
            S.asking = od.side; draw();
            talkSeq([L(gwho(x.g), bzSay(x))]).then(function () {
              if (!x.dish) {   // 太貴、賣完：客人走了
                r.heard = true; r.gone = true; S.seat[od.side] = null; S.asking = null;
                S.orders = S.orders.filter(function (q) { return q !== od; }); draw();
                if (BZ.onServe) BZ.onServe(r.i);
                return talkSeq([L(XL('hope'), x.why === 'pricey' ? '客人覺得太貴了……結算時想想價格吧。' : '賣完了……下次可以多做幾份。')]).then(function () { stage.addEventListener('click', onBub); next(); });
              }
              trayFn = function () {
                return '<div class="rs-pane" data-testid="order-pad"><span class="q">📝 ' + gname(x.g) + '要什麼？在點餐卡上記下來：</span>' +
                  dishes.map(function (d) { return '<button type="button" class="pad" data-pad="' + d + '">' + im(DSRC[d], 'pdi') + bzName(d) + '</button>'; }).join('') + '</div>';
              };
              drawTray(); tip(gname(x.g) + '點了什麼？'); el.setAttribute('data-ask', x.dish);   // 給測試看
              tray.onclick = function (e) {
                var b = e.target.closest('[data-pad]'); if (!b) return;
                if (b.getAttribute('data-pad') !== x.dish) { tip('咦？' + gname(x.g) + '不是點這個，再聽一次！', true); tray.onclick = null; ask(od); return; }
                tray.onclick = null; trayFn = null; drawTray();
                od.dn = bzName(x.dish); od.st = 1; od.fresh = true; r.heard = true; S.asking = null; draw();
                stage.addEventListener('click', onBub); next();
              };
            });
          }
          function onBub(e) { var b = e.target.closest('[data-bub]'); if (b) ask(order(b.getAttribute('data-bub'))); }
          stage.addEventListener('click', onBub);
        });
      }
      function bzServe(round) {
        var eaters = round.filter(function (r) { return !r.gone; });
        jobSteps(2); step('營業｜送餐');
        S.orders.forEach(function (od) { od.st = 3; od.fresh = true; }); S.want = 'serve'; draw();
        var got = {};
        trayFn = function () {
          var left = bzLeft();
          eaters.forEach(function (r) { if (got[r.sd]) left[r.x.dish]--; });
          var s2 = '<em class="rs-cab">🍽️ 出餐台</em>' + Object.keys(left).filter(function (d) { return left[d] > 0; }).map(function (d) { return ti('dish:' + d, DSRC[d], bzName(d), left[d]); }).join('');
          return s2;
        };
        drawTray(); tip('從出餐台把客人點的菜送到客人面前。看上面的點餐卡！');
        return task({
          targets: tg('[data-guest]'), pickTip: function (id) { return '好，拿了「' + bzName(id.slice(5)) + '」。現在點要送給哪位客人。'; },
          drop: function (id, t) {
            var sd = t.getAttribute('data-guest'), r = eaters.filter(function (q) { return q.sd === sd; })[0], d = id.slice(5);
            if (!r) return false;
            if (got[sd]) { tip(gname(r.x.g) + '的菜已經送到了！', true); shake(t); return false; }
            if (d !== r.x.dish) { tip(gname(r.x.g) + '點的是「' + bzName(r.x.dish) + '」喔！看看點餐卡。', true); shake(t); return false; }
            got[sd] = true; S.dish[sd] = d; S.nb[sd] = 1; S.bowls[sd] = 'new';
            var od = order(sd); od.st = 4; od.fresh = true; draw(); drawTray();
            if (eaters.some(function (q) { return !got[q.sd]; })) { tip('送到了！再送另一位客人的菜。'); return false; }
            S.want = null; trayFn = null; draw(); drawTray(); return true;
          }
        });
      }
      function bzEat(round) {
        var eaters = round.filter(function (r) { return !r.gone; });
        return talkSeq(eaters.map(function (r, k) { return L(gwho(r.x.g), k ? '好好吃！' : '真好吃！'); })).then(function () {
          eaters.forEach(function (r) { S.bowls[r.sd] = r.x.dish === 'soup' ? 'empty' : null; });
          S.orders.forEach(function (od) { od.st = 5; od.fresh = true; }); draw();
        });
      }
      /** 結帳：算錢（價錢就是菜單上的價錢）→ 客人付錢 → 找錢 */
      function bzPay(r) {
        var x = r.x, od = order(r.sd), nn = x.n || 1, total = x.price * nn, paid = x.paid, change = paid - total;
        el.setAttribute('data-bill', total + ',' + change);   // 給測試看
        return talkSeq([L(gwho(x.g), '我吃飽了，要結帳！')]).then(function () {
          return new Promise(function (resolve) {
            var opts = (nn > 1 ? [total, x.price, total + 5] : [total, total + 5, total - 5]).sort(function (a, b) { return a - b; });   // 多點 1 份：算成 1 份的錢是錯的
            trayFn = function () { return '<div class="rs-pane" data-testid="bill"><span class="q">🧾 ' + gname(x.g) + '吃了' + (nn > 1 ? ' ' + nn + ' 份' : '一份') + '「' + bzName(x.dish) + '」，看菜單，要多少錢？</span>' + opts.map(function (v) { return '<button type="button" class="pad" data-sum="' + v + '">' + v + ' 元</button>'; }).join('') + '</div>'; };
            drawTray(); tip(nn > 1 ? '「' + bzName(x.dish) + '」一份 ' + x.price + ' 元，' + nn + ' 份要多少錢？' : '「' + bzName(x.dish) + '」今天賣多少錢？');
            tray.onclick = function (e) {
              var b = e.target.closest('[data-sum]'); if (!b) return;
              if (+b.getAttribute('data-sum') !== total) { tip(nn > 1 ? '「' + bzName(x.dish) + '」一份 ' + x.price + ' 元，' + gname(x.g) + '吃了 ' + nn + ' 份，' + x.price + '＋' + x.price + '＝' + total + ' 元喔！' : '今天的菜單上，「' + bzName(x.dish) + '」一份 ' + total + ' 元喔！', true); shake(b); return; }
              tray.onclick = null; trayFn = null; drawTray(); resolve();   // 2026-12-22 剛好不用找錢時，結帳面板要收起來（原本留到收拾）
            };
          });
        }).then(function () { return talkSeq([L(gwho(x.g), total + ' 元，好的！給你 ' + paid + ' 元。')]); })
          .then(function () {
            if (!change) return talkSeq([L(gwho(x.g, true), '剛剛好，不用找錢！')]);
            return new Promise(function (resolve) {
              var back = [];
              function sum() { return back.reduce(function (a, v) { return a + v; }, 0); }
              trayFn = function () {
                return '<div class="rs-pane" data-testid="change"><span class="q">💰 客人給 ' + paid + ' 元，' + total + ' 元的菜，要找多少？從錢盒拿硬幣：</span>' +
                  '<em class="rs-cab">錢盒</em>' + [1, 5, 10].map(function (v) { return coinImg(v, ' data-coin="' + v + '"'); }).join('') +
                  '<span class="chg" data-a="chg" aria-label="找給客人的錢">' + (back.length ? [10, 5, 1].map(function (v) {
                    var n = back.filter(function (q) { return q === v; }).length;
                    return n ? '<span class="cx">' + coinImg(v, ' data-back="' + v + '"') + (n > 1 ? '<em>×' + n + '</em>' : '') + '</span>' : '';
                  }).join('') : '找的錢放這裡') + '</span>' +
                  '<button type="button" class="btn primary" data-a="chgok">找好了（' + sum() + ' 元）</button></div>';
              };
              drawTray(); tip('客人給 ' + paid + ' 元，菜 ' + total + ' 元。點錢盒的硬幣，把要找的錢放好，再按「找好了」。');
              tray.onclick = function (e) {
                var c = e.target.closest('[data-coin]'), bk = e.target.closest('[data-back]'), ok = e.target.closest('[data-a=chgok]');
                if (c) { back.push(+c.getAttribute('data-coin')); drawTray(); return; }
                if (bk) { back.splice(back.indexOf(+bk.getAttribute('data-back')), 1); drawTray(); return; }
                if (!ok) return;
                var v = sum();
                if (v !== change) { tip(v < change ? '還不夠喔！' + paid + ' 元－' + total + ' 元，要找幾元？' : '找太多了！點下面的硬幣可以放回錢盒。', true); shake(ok); return; }
                tray.onclick = null; trayFn = null; drawTray(); resolve();
              };
            }).then(function () { return talkSeq([L(gwho(x.g, true), '找我 ' + change + ' 元，對了！謝謝！')]); });
          })
          .then(function () { od.st = 6; od.fresh = true; x.out = true; draw(); if (BZ.onServe) BZ.onServe(r.i); });
      }
      // ---------- 2026-12-21 我的餐廳 3c：客人小狀況（BZ.ev＝{ kind: spill／napkin／forgot, i: 第幾位客人 }；第一次就做對 → 口碑 +1） ----------
      var bzEvDone = false;
      function bzEvOf(round) { return BZ.ev && !bzEvDone ? round.filter(function (r) { return r.i === BZ.ev.i && !r.gone; })[0] || null : null; }
      function bzEvEnd(ok) { bzEvDone = true; el.setAttribute('data-bizev', BZ.ev.kind + ',' + (ok ? 1 : 0)); if (BZ.onEvent) BZ.onEvent(ok); }
      function bzMid(round) {   // 送完菜、還沒吃：打翻水、要紙巾
        var r = bzEvOf(round); if (!r || BZ.ev.kind === 'forgot') return null;
        var sd = r.sd, gid = r.x.g, sauce = r.x.dish === 'soup' ? '湯' : r.x.dish === 'tea' ? '奶茶' : '醬汁';
        el.setAttribute('data-bizev', BZ.ev.kind);   // 給測試看
        if (BZ.ev.kind === 'spill') {
          S.stains = sd === 'L' ? [4, 0] : [0, 4]; draw();
          step('營業｜水打翻了！');
          var good = true;
          return talkSeq([L(gwho(gid), '哎呀！我不小心把水打翻了……'),
            L(XL('talk'), '要跟' + gname(gid) + '說什麼呢？', { choices: [{ label: '有沒有弄濕？', val: 'care', primary: true }, { label: '怎麼這麼不小心！', val: 'mad' }] })])
            .then(function (v) {
              good = v === 'care';
              return talkSeq((good ? [] : [L(XL('hope'), gname(gid) + '不是故意的。先問問有沒有弄濕，比較貼心喔！')])
                .concat([L(gwho(gid, true), '我沒有弄濕，謝謝你關心我！'), L(XL('cook'), '拿抹布把桌子擦乾淨吧！')]));
            })
            .then(wipeTask)
            .then(function () { S.stains = null; draw(); bzEvEnd(good); return talkSeq([L(gwho(gid, true), '桌子乾淨了，謝謝你！')]); });
        }
        if (BZ.ev.kind === 'toilet') {   // 家長 12-21：問廁所在哪裡，選一句回答
          step('營業｜廁所在哪裡？');
          return talkSeq([L(gwho(gid), '不好意思，請問廁所在哪裡？'),
            L(XL('talk'), '要怎麼回答' + gname(gid) + '呢？', { choices: [{ label: '在後面，我帶你去！', val: 'show', primary: true }, { label: '我不知道', val: 'idk' }] })])
            .then(function (v) {
              var ok = v === 'show';
              return talkSeq((ok ? [] : [L(XL('hope'), '我們是餐廳的人，要知道廁所在哪裡喔！廁所在後面，帶客人過去吧！')])
                .concat([L(gwho(gid, true), '原來在後面，謝謝你帶我去！')])).then(function () { bzEvEnd(ok); });
            });
        }
        if (BZ.ev.kind === 'more') return null;   // 再多點 1 份：吃完才發生（bzMore）
        step('營業｜客人要紙巾');
        var miss0 = wareMiss;
        return talkSeq([L(gwho(gid), '哎呀，嘴巴沾到' + sauce + '了……有紙巾嗎？'), L(XL('talk'), '去餐具櫃拿餐巾紙給' + gname(gid) + '！')])
          .then(function () { return giveWare(sd, 'napkin'); })
          .then(function () { S.napkin[sd] = true; draw(); bzEvEnd(wareMiss === miss0); return talkSeq([L(gwho(gid, true), '擦乾淨了，謝謝你！')]); });
      }
      function bzMore(round) {   // 家長 12-21：吃完要再多點 1 份（有剩：點餐卡加 1 份 → 送 → 結帳算 2 份；賣完：跟客人說對不起）
        var r = bzEvOf(round); if (!r || BZ.ev.kind !== 'more') return null;
        var sd = r.sd, gid = r.x.g, d = r.x.dish, od = order(sd);
        el.setAttribute('data-bizev', 'more');
        step('營業｜再多點 1 份');
        if (!BZ.ev.extra) {
          return talkSeq([L(gwho(gid), '太好吃了！我要再多點 1 份「' + bzName(d) + '」！'),
            L(XL('hope'), '哎呀，「' + bzName(d) + '」已經賣完了……要怎麼跟' + gname(gid) + '說呢？', { choices: [{ label: '對不起，今天已經賣完了，歡迎明天早點來喔！', val: 'sorry', primary: true }, { label: '沒有了啦！', val: 'rude' }] })])
            .then(function (v) {
              var ok = v === 'sorry';
              return talkSeq((ok ? [] : [L(XL('hope'), gname(gid) + '很喜歡我們的菜，要好好說喔！跟客人說對不起，歡迎明天早點來。')])
                .concat([L(gwho(gid, true), '好，那我明天早點來！')])).then(function () { bzEvEnd(ok); });
            });
        }
        var miss = 0;
        return talkSeq([L(gwho(gid), '太好吃了！我要再多點 1 份「' + bzName(d) + '」！'), L(XL('smile'), '好的！先在點餐卡上幫' + gname(gid) + '加 1 份。')])
          .then(function () {
            return new Promise(function (resolve) {
              S.want = 'addord'; draw(); tip('點上面「' + gname(gid) + '」的點餐卡，加 1 份！');
              ordHook = function (side) {
                if (side !== sd) { miss++; tip('是' + gname(gid) + '要再多點 1 份喔！', true); return; }
                ordHook = null; od.n = 2; od.st = 3; od.fresh = true; S.want = null; draw();
                tip(gname(gid) + '的點餐卡：' + bzName(d) + ' ×2'); resolve();
              };
            });
          })
          .then(function () { return talkSeq([L(XL('cook'), '從出餐台再拿 1 份「' + bzName(d) + '」送過去吧！')]); })
          .then(function () {
            S.want = 'serve'; draw();
            trayFn = function () {
              var left = bzLeft();
              round.forEach(function (q) { if (!q.gone) left[q.x.dish]--; });
              return '<em class="rs-cab">🍽️ 出餐台</em>' + Object.keys(left).filter(function (k) { return left[k] > 0; }).map(function (k) { return ti('dish:' + k, DSRC[k], bzName(k), left[k]); }).join('');
            };
            drawTray(); tip('從出餐台把「' + bzName(d) + '」送到' + gname(gid) + '面前。');
            return task({
              targets: tg('[data-guest]'), pickTip: function (id) { return '好，拿了「' + bzName(id.slice(5)) + '」。現在點' + gname(gid) + '。'; },
              drop: function (id, t) {
                if (t.getAttribute('data-guest') !== sd) { miss++; tip('是' + gname(gid) + '要再多點 1 份喔！', true); shake(t); return false; }
                if (id.slice(5) !== d) { miss++; tip(gname(gid) + '要的是「' + bzName(d) + '」喔！看看點餐卡。', true); shake(t); return false; }
                S.dish[sd] = d; S.nb[sd] = 1; S.bowls[sd] = 'new'; od.st = 4; od.fresh = true; S.want = null; trayFn = null; draw(); drawTray(); return true;
              }
            });
          })
          .then(function () { return talkSeq([L(gwho(gid, true), '還是一樣好吃！')]); })
          .then(function () { S.bowls[sd] = d === 'soup' ? 'empty' : null; od.st = 5; od.fresh = true; draw(); bzEvEnd(!miss); });
      }
      function bzForgot(round) {   // 客人走了：椅子上有紙袋
        var r = bzEvOf(round); if (!r || BZ.ev.kind !== 'forgot') return null;
        var sd = r.sd, gid = r.x.g, good = true;
        S.left = {}; S.left[sd] = gid; S.bag = sd; draw();
        el.setAttribute('data-bizev', 'forgot');
        step('營業｜椅子上有東西？');
        return talkSeq([L(XL('talk'), '咦？' + gname(gid) + '坐的椅子上，有一個超市紙袋……'),
          L(XL('talk'), '這不是我們餐廳的東西，要怎麼辦呢？', { choices: [{ label: '自己留著', val: 'keep' }, { label: '追出去還給他', val: 'give', primary: true }] })])
          .then(function (v) {
            good = v === 'give';
            return talkSeq((good ? [] : [L(XL('hope'), '這不是我們的東西喔！' + gname(gid) + '發現不見了，一定很著急。')])
              .concat([L(XL('cook'), '快！拿著紙袋，追到門口還給' + gname(gid) + '！')]));
          })
          .then(function () {
            S.want = 'bag'; draw(); tip('把椅子上的紙袋拖到門口（或點紙袋，再點門口）。');
            return task({ targets: tg('[data-t=door2]'), pickTip: function () { return '好，現在點門口。'; }, drop: function () { S.bag = null; S.want = null; S.doorG = gid; draw(); return true; } });
          })
          .then(function () { return talkSeq([L(gwho(gid, true), '我的紙袋！謝謝你追出來還給我！'), L(XL('smile'), '做得好！撿到東西，要還給主人。')]); })
          .then(function () { S.doorG = null; S.left = {}; draw(); bzEvEnd(good); });
      }
      function bzRound(round) {
        S.seat = {}; S.orders = []; S.dish = {}; S.bowls = {}; S.nb = {}; S.sunk = {}; draw();
        return bzSeat(round).then(function () { return bzOrder(round); }).then(function () {
          var eaters = round.filter(function (r) { return !r.gone; });
          if (!eaters.length) return null;
          return bzServe(round).then(function () { return bzMid(round); }).then(function () { return bzEat(round); }).then(function () { return bzMore(round); })
            .then(function () { jobSteps(3); step('營業｜結帳'); return eaters.reduce(function (pr, r) { return pr.then(function () { return bzPay(r); }); }, Promise.resolve()); })
            .then(function () {
              return talkSeq(eaters.map(function (r, k) { return L(gwho(r.x.g, true), k ? '下次還要再來！' : '謝謝招待！'); }));
            })
            .then(function () {
              eaters.forEach(function (r) { S.seat[r.sd] = null; }); S.orders = []; draw();
              return bzForgot(round);
            })
            .then(function () {
              if (!eaters.some(function (r) { return r.x.dish === 'soup'; })) { S.bowls = {}; draw(); return null; }
              jobSteps(4); step('營業｜收拾');
              return talkSeq([L(XL('talk'), '把髒碗和湯匙拿回廚房水槽！')]).then(sinkTask).then(function () { S.bowls = {}; S.sunk = {}; S.want = null; draw(); });
            });
        });
      }
      function runBiz() {
        restore(); S.guests = true; S.seat = {}; draw(); drawTray(); drawList();
        var todo = BZ.guests.map(function (x, i) { return { x: x, i: i }; }).filter(function (r) { return r.i >= (BZ.at || 0); }), rounds = [];
        for (var i = 0; i < todo.length; i += 2) rounds.push(todo.slice(i, i + 2));
        el.setAttribute('data-biz', BZ.guests.length + ',' + (BZ.at || 0));   // 給測試看
        step('營業中');
        return talkSeq([L(XL('smile'), hi(child, (BZ.at ? '我們接著營業吧！' : '開店囉！今天的菜都做好了，放在出餐台上。'))), L(XL('cook'), '客人來了就帶位、點餐、送餐，吃完再結帳找錢！')])
          .then(function () { return rounds.reduce(function (pr, rd) { return pr.then(function () { return bzRound(rd); }); }, Promise.resolve()); })
          .then(function () { jobSteps(5); step('營業｜打烊'); return talkSeq([L(XL('smile'), '今天的客人都招待完了！我們來結算吧！')]); });
      }

      // ================= 2026-12-19 土島小遊戲「小莉的忙碌午餐」（docs/earth/EARTH_MINIGAMES_PLAN.md） =================
      // 客人坐下就點餐（上面的點餐卡）；從出餐台把蔬菜湯、湯匙、餐巾送到對的客人面前。送錯只提示、彈回去。
      // 一般挑戰：3 關（2 位、3 位、4 位客人；一位吃飽走了下一位馬上坐下），第 3 關最後要收碗、擦桌子；不限時。
      // 王者挑戰：2 分鐘，客人一位接一位，算送對幾樣（一樣＝點餐卡上的一行）。
      var LUNCHM = opt.lunch === 'king' || opt.lunch === 'challenge' ? opt.lunch : null, lres = null;
      if (LUNCHM) { cur = 7; day = 3; }
      var LUNCH_LV = [{ guests: 2, max: 1 }, { guests: 3, max: 2 }, { guests: 4, max: 3, clean: true }];
      function lunchRows(max) {   // max＝最多幾樣：1＝只有湯；2＝湯（1～2 碗）＋有時一樣餐具；3＝湯＋1～2 樣餐具
        var rows = [{ id: 'soup', n: max > 1 && Math.random() < 0.5 ? 2 : 1, have: 0 }];
        var w = Math.random() < 0.5 ? ['spoon', 'napkin'] : ['napkin', 'spoon'];
        var k = max === 1 ? 0 : max === 2 ? (Math.random() < 0.6 ? 1 : 0) : 1 + (Math.random() < 0.4 ? 1 : 0);
        w.slice(0, k).forEach(function (id) { rows.push({ id: id, n: 1, have: 0 }); });
        return rows;
      }
      function lunchName(id) { return id === 'soup' ? '蔬菜湯' : WARE[id].name; }
      function lunchUnit(id) { return id === 'soup' ? '碗' : id === 'spoon' ? '支' : '條'; }
      function lunchSay(rows) { return rows.map(function (r) { return (r.n === 2 ? '兩' : '一') + lunchUnit(r.id) + lunchName(r.id); }).join('和'); }
      function lunchSrc(id) { return id === 'soup' ? K + 'bowl_soup.webp' : WARE[id].src; }
      /** 上面的點餐卡（左邊座位、右邊座位各一張） */
      function lunchCards() {
        return '<div class="rs-orders" data-testid="lunch-orders">' + ['L', 'R'].map(function (sd) {
          var od = S.lunch[sd]; if (!od) return '';
          return '<div class="rs-ord lunch' + (od.done ? ' done' : '') + (od.fresh ? ' new' : '') + '" data-lside="' + sd + '">' + im(GUESTS[od.gid].face) + '<span>' + gname(od.gid) +
            '<small>' + od.rows.map(function (r) { var ok = r.have >= r.n; return '<b data-want="' + r.id + '" data-left="' + (r.n - r.have) + '"' + (ok ? ' class="ok"' : '') + '>' + im(lunchSrc(r.id)) + '×' + r.n + (ok ? '✔' : '') + '</b>'; }).join('') + '</small></span></div>';
        }).join('') + '</div>';
      }
      var lunchCnt = 0;
      function lunchGuest(sd) {   // 換一位跟另一邊不一樣、也不是剛走的客人
        var other = S.seat[sd === 'L' ? 'R' : 'L'], prev = S.seat[sd], pool = JOB_GUESTS.filter(function (g) { return g !== other && g !== prev; });
        return pool[(lunchCnt++) % pool.length];
      }
      /** 客人坐到 sd：桌上清空、點餐 */
      function lunchSit(sd, max) {
        var gid = lunchGuest(sd), rows = lunchRows(max);
        S.seat[sd] = gid; S.walk = sd; S.bowls[sd] = null; S.nb[sd] = 0; S.napkin[sd] = false; S.noSpoon[sd] = true;
        S.lunch[sd] = { gid: gid, rows: rows, done: false, fresh: true };
        return gname(gid);
      }
      /** 送餐：o.onRow() 每送齊一行；o.onDone(sd) 回傳 true＝這一輪結束；o.stop() 回傳 true（時間到）就結束 */
      function lunchServe(o) {
        return new Promise(function (resolve) {
          var over = false, k = null;
          S.want = 'give'; draw();
          trayFn = function () { return '<em class="rs-cab">🍽️ 出餐台</em>' + ['soup', 'spoon', 'napkin'].map(function (id) { return ti(id, lunchSrc(id), lunchName(id)); }).join(''); };
          drawTray();
          LUNCH.need = function () { return ['L', 'R'].filter(function (sd) { return S.lunch[sd] && !S.lunch[sd].done; }).map(function (sd) { return { side: sd, rows: S.lunch[sd].rows.map(function (r) { return { id: r.id, n: r.n, have: r.have }; }) }; }); };
          function end(v) {
            if (over) return; over = true; clearInterval(chk);
            if (k) k.off(); kit = null; LUNCH.need = null; S.want = null; trayFn = null; draw(); drawTray(); resolve(v);
          }
          var chk = setInterval(function () { if (!el.isConnected || (o.stop && o.stop())) end(false); }, 200);
          k = dnd({
            targets: tg('[data-guest]'), pickTip: function (id) { return '好，拿了' + lunchName(id) + '。現在點要送的客人。'; },
            drop: function (id, t) {
              if (!t || over) return;
              var sd = t.getAttribute('data-guest'), od = S.lunch[sd]; if (!od) return;
              var nm = gname(od.gid), r = od.rows.filter(function (x) { return x.id === id; })[0];
              if (od.done) { tip(nm + '的都送齊了！送給另一位客人。', true); shake(t); return; }
              if (!r) { tip('「' + lunchName(id) + '」' + nm + '沒有點喔！看看上面的點餐卡。', true); shake(t); return; }
              if (r.have >= r.n) { tip(lunchName(id) + '已經送夠 ' + r.n + ' ' + lunchUnit(id) + '了！', true); shake(t); return; }
              r.have++;
              if (id === 'soup') { S.nb[sd] = r.have; S.bowls[sd] = 'new'; } else if (id === 'spoon') S.noSpoon[sd] = false; else S.napkin[sd] = true;
              if (r.have === r.n && o.onRow) o.onRow();
              var left = od.rows.filter(function (x) { return x.have < x.n; });
              if (!left.length) { od.done = true; od.fresh = true; tip(nm + '：「謝謝！」'); if (o.onDone(sd)) { draw(); later(function () { end(true); }, 400); return; } draw(); return; }
              tip('送到了！' + nm + '還要' + left.map(function (x) { return lunchName(x.id); }).join('、') + '。'); draw();
            }
          });
          kit = k;
        });
      }
      function lunchReset() { S.seat = {}; S.lunch = {}; S.bowls = {}; S.nb = {}; S.napkin = {}; S.noSpoon = { L: true, R: true }; S.sunk = {}; S.stains = null; S.left = {}; }
      function runLunch() {
        var king = LUNCHM === 'king', got = 0;
        lres = { mode: king ? 'king' : 'challenge', levels: 0, got: 0 };
        el.querySelector('.rs-list').style.display = 'none';
        restore(); S.guests = true; lunchReset(); draw(); drawTray();
        if (!king) {
          var lv = 0;
          var lvLoop = function () {
            if (lv >= LUNCH_LV.length) return talkSeq([L(XL('smile'), '3 關都完成了！你是最厲害的餐廳小幫手！')]);
            var LV = LUNCH_LV[lv], queue = LV.guests - 2;
            step('🍽️ 忙碌午餐｜第 ' + (lv + 1) + ' 關（' + LV.guests + ' 位客人）');
            lunchReset(); draw();
            return talkSeq([L(XL('cook'), ['第 1 關：2 位客人，每位點一碗蔬菜湯！', '第 2 關：3 位客人！有人點兩碗，有人還要湯匙或餐巾。一位吃飽走了，下一位馬上坐下。', '第 3 關：4 位客人！最後要收碗、擦桌子喔！'][lv])]).then(function () {
              var a = lunchSit('L', LV.max), b = lunchSit('R', LV.max); draw(); tip(a + '和' + b + '點好餐了！看上面的點餐卡。');
              return lunchServe({
                onDone: function (sd) {
                  if (queue > 0) { queue--; var s = lunchSit(sd, LV.max); later(function () { if (!el.isConnected) return; draw(); tip(s + '坐下了：「我要' + lunchSay(S.lunch[sd].rows) + '！」'); }, 500); return false; }
                  return S.lunch.L.done && S.lunch.R.done;
                }
              });
            }).then(function () {
              if (!LV.clean) return null;
              return eat().then(leave).then(function () {
                step('🍽️ 忙碌午餐｜第 3 關：收拾'); S.stains = [2, 2]; S.lunch = {}; draw();
                return talkSeq([L(XL('talk'), '客人都吃飽了！把髒碗和湯匙拿回廚房水槽，再把桌子擦乾淨。')]);
              }).then(sinkTask).then(wipeTask);
            }).then(function () { lv++; lres.levels = lv; return lvLoop(); });
          };
          return talkSeq([L(XL('smile'), hi(child, '中午客人好多，來幫我忙吧！')), L(XL('cook'), '看上面的點餐卡，把出餐台的蔬菜湯、湯匙、餐巾送到客人面前！送錯會彈回來，再看看點餐卡就好。')]).then(lvLoop);
        }
        var SEC = Math.max(5, Number(opt.seconds) || 120), t0 = 0, timer = null, done = false;
        function hud() { if (!el.isConnected) { clearInterval(timer); done = true; return; } var left = Math.max(0, SEC - Math.floor((Date.now() - t0) / 1000)); step('👑 忙碌午餐｜⏱ ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) + '｜送對 ' + got + ' 樣'); if (!left) done = true; }
        return talkSeq([L(XL('smile'), '王者挑戰！2 分鐘內，客人一位接一位來。'), L(XL('cook'), '看你能送對幾樣！送錯會彈回來，不扣分，但是會浪費時間喔！')]).then(function () {
          t0 = Date.now(); hud(); timer = setInterval(hud, 250);
          lunchSit('L', 3); lunchSit('R', 3); draw(); tip('⏱ 快！看上面的點餐卡送餐！');
          return lunchServe({
            stop: function () { return done; },
            onRow: function () { got++; lres.got = got; hud(); },
            onDone: function (sd) { var s = lunchSit(sd, 3); later(function () { if (!el.isConnected || done) return; draw(); tip('下一位：' + s + '！'); }, 400); return false; }
          });
        }).then(function () {
          clearInterval(timer); lres.got = got; step('👑 忙碌午餐｜時間到！');
          return talkSeq([L(XL('smile'), '時間到！你送對了 ' + got + ' 樣！')]);
        });
      }

      // ================= 劇情 =================
      function dayStart() {
        if (day === 1 && cur === 0) return talkSeq([L(XL('smile'), hi(child, '餐廳終於蓋好了！')), L(XL('talk'), '開幕要做的事好多，我們先寫一張準備清單吧！'), L(XL('cook'), '每做完一件事，就自己打一個勾。')]);
        if (day === 2 && cur === DAY[0]) return talkSeq([L(XL('smile'), hi(child, '你來了！準備清單做了一半囉。')), L(XL('cook'), '今天來設定開幕菜單、掛招牌，最後再檢查一次！')]);
        if (day === 3 && trial === 0) return talkSeq([L(XL('smile'), '都準備好了！開始試營運吧。'), L(NINI, '我是第一位客人！'), L(AX, '我也來了，聽說這裡的蔬菜湯很好喝！')]);
        if (day === 3) return talkSeq([L(XL('talk'), '試營運接著做吧！')]);
        return talkSeq([L(XL('talk'), '準備清單做到「' + ITEMS[cur - 1].name + '」了！我們接著做吧！')]);
      }
      function dayEnd() {
        if (day === 1) return talkSeq([L(XL('smile'), '桌椅、餐具、廚房和備料都準備好了！'), L(XL('talk'), '下次再來設定菜單、掛招牌！')]).then(function () { if (opt.test) toast('🍽️ 第 95 格第 1 天完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos'); });
        if (day === 2) return talkSeq([L(XL('smile'), '準備清單 7 項全部打勾了！'), L(XL('cook'), '下次就來試營運吧！我去找客人！')]).then(function () { if (opt.test) toast('🍽️ 第 95 格第 2 天完成：主線會得到 ⭐3＋神奇骰子 ×1（試玩，不會存檔）', 'pos'); });
        return talkSeq([
          L(XL('smile'), '試營運成功！謝謝你' + (child ? '，' + child.name + '。' : '！')),
          L(XL('cook'), '正式開幕那天，一定會有好多客人！'),
          L(XL('talk'), '正式開幕要準備一桌開幕大餐……可是有些特殊食材，土島沒有。'),
          L(XL('hope'), '我們再想想辦法吧！')
        ]).then(function () { if (opt.test) toast('🍽️ 第 95 格第 3 天完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos'); });
      }
      function runDay() {
        drawList(); restore(); draw(); drawTray();
        var body;
        if (day < 3) body = dayStart().then(function () { return loop(DAY[day - 1]); });
        else {
          if (trial >= 1) { guestsIn(); S.walk = false; S.orders.forEach(function (od) { od.st = trial >= 3 ? 5 : trial >= 2 ? 3 : 1; }); if (trial >= 2 && trial < 3) S.orders.forEach(function (od) { od.st = 3; }); draw(); }
          body = dayStart()
            .then(function () { return trial < 1 ? trialOrder() : null; })
            .then(function () { return trial < 2 ? trialCook() : null; })
            .then(function () { return trial < 3 ? trialServe() : null; })
            .then(trialClean);
        }
        return body.then(function () { step('第 ' + day + ' 天完成！'); trayFn = null; drawTray(); return dayEnd(); }).then(function () {
          if (day >= lastDay) return null;
          day++; S.want = null;
          if (day === 3) trial = 0;
          return runDay();
        });
      }

      var quitNow = function () {};
      var quit = new Promise(function (r) {
        quitNow = function () { r({ done: false }); };
        var b = $('[data-a=exit]');
        if (b) b.addEventListener('click', function () { var t = document.getElementById('water-talk'); if (t) t.remove(); r({ done: false }); });
      });
      var flow = (LUNCHM ? runLunch() : JOBK === 'biz' ? runBiz() : JOBK ? runJob() : runDay()).then(function () { return { done: true, lunch: lres }; }, function (e) { if (e === 'quit') return { done: false }; throw e; });
      return Promise.race([flow, quit]).then(function (r) {
        timers.forEach(function (t) { clearTimeout(t); });
        if (kit) kit.off();
        window.removeEventListener('resize', setU); el.remove(); return r;
      });
    }

    /**
     * 2026-12-12「我的餐廳」（家長）：看自己的餐廳、換裝飾、用島嶼幣買裝飾（每樣 DECO.PRICE 元）。
     * opt.deco：存檔的 restoDeco {on, own, gift}；opt.coins：島幣；opt.canGift：可以領試營運送的 1 樣；
     * opt.onGift(id)／opt.onBuy(id)→{ok, why}／opt.onSet(slot, id) 寫存檔（回傳 false＝沒成功）；opt.test：試玩（不寫存檔）。
     * 回傳 Promise（按「離開」才結束）。
     */
    function room(child, opt) {
      opt = opt || {};
      style();
      var D = A.DECO, price = D.PRICE;
      var dv = D.clean(opt.deco), coins = opt.coins || 0, gift = !!opt.canGift && !dv.gift, newK = null;
      var tab = gift ? 'plant' : Object.keys(DECO_INFO).filter(function (k) { return dv.on[k]; })[0] || 'plant', ask = null, pv = null;   // pv＝預覽中（還沒買的先擺上去看，家長 12-12）
      var el = document.createElement('div');
      el.id = 'resto'; el.className = 'rs-room'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '我的餐廳');
      el.innerHTML = '<div class="rs-top"><h2>🍽️ 我的餐廳</h2><span class="rs-coin" data-a="coin"></span><button type="button" class="btn rs-exit" data-a="exit">離開</button></div>' +
        (opt.biz ? '<div class="rs-pantry"><button type="button" class="btn primary" data-go="biz" data-testid="rs-go-biz">' + h(opt.biz) + '</button></div>' : '') +   // 2026-12-21 3b 營業
        (opt.pantry ? '<div class="rs-pantry"><button type="button" class="btn" data-go="shop" data-testid="rs-go-shop">🛒 去萊莫超市採購</button><button type="button" class="btn" data-go="fridge" data-testid="rs-go-fridge">🧊 看冰箱</button></div>' : '') +   // 2026-12-20 我的餐廳 3a

        '<div class="rs-stage" data-a="stage"><div class="rs-cam"></div></div>' +
        '<div class="rs-bench"><p class="rs-tip" data-a="tip" aria-live="polite"></p><div class="rs-ask" data-a="ask"></div></div>' +
        '<div class="rs-shop" data-a="shop"></div>';
      document.body.appendChild(el);
      var $ = function (q) { return el.querySelector(q); }, stage = $('[data-a=stage]'), cam = stage.firstChild;
      function setU() { el.style.setProperty('--u', (stage.clientWidth / 100) + 'px'); }
      setU(); window.addEventListener('resize', setU);
      function o(src, p, cls, extra) { return '<div class="rs-o' + (cls ? ' ' + cls : '') + '" style="' + at(p) + (extra || '') + '">' + im(src) + '</div>'; }
      function tip(t, warn) { var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn); }
      function scene() {
        var on = Object.assign({}, dv.on); if (pv) on[tab] = pv;
        var s = decoHtml(on);
        if (pv) s = s.replace('class="rs-deco" data-deco="' + tab + '"', 'class="rs-deco pv" data-deco="' + tab + '"');
        if (newK) s = s.replace('class="rs-deco" data-deco="' + newK + '"', 'class="rs-deco new" data-deco="' + newK + '"');
        newK = null;
        s += o(R + 'resto_chair.webp', P.chairL, 'floor') + o(R + 'resto_chair.webp', P.chairR, 'floor flip') + o(R + 'resto_table.webp', P.table, 'floor', ';z-index:3');
        s += '<div class="rs-card" style="' + at(P.menu) + ';z-index:2">' + im(DISHES[0].src) + DISHES[0].name + '</div>';
        s += '<div class="rs-sign" style="' + at(P.sign) + ';z-index:2">' + im(R + 'resto_sign.webp') + '<b>' + SIGN_NAME + '</b></div><i class="rs-glow"></i>';
        cam.innerHTML = s;
      }
      function shop() {
        $('[data-a=coin]').textContent = '🪙 島幣 ' + coins + ' 元';
        var info = DECO_INFO[tab];
        var h2 = '<div class="rs-tabs">' + Object.keys(DECO_INFO).map(function (k) { return '<button type="button" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + DECO_INFO[k].icon + ' ' + DECO_INFO[k].name + '</button>'; }).join('') + '</div>';
        h2 += '<div class="rs-goods">' + D.SLOTS[tab].map(function (id) {
          var own = dv.own.indexOf(id) >= 0, on = dv.on[tab] === id;
          var st = gift ? '🎁 免費' : on ? '✔ 擺著' : own ? '擺上去' : '🪙 ' + price + ' 元';
          return '<button type="button" class="rs-good' + (on ? ' on' : '') + (gift ? ' gift' : '') + '" data-good="' + id + '">' + im(decoSrc(tab, id)) + info.items[id] + '<small>' + st + '</small></button>';
        }).join('') + '</div>';
        $('[data-a=shop]').innerHTML = h2;
        $('[data-a=ask]').innerHTML = ask && gift ? '<button type="button" class="btn primary" data-buy="' + ask + '" data-testid="rs-gift-ok">🎁 就選這個！</button><button type="button" class="btn" data-buy="">再看看</button>' : ask ? '<button type="button" class="btn primary" data-buy="' + ask + '">買（' + price + ' 元）</button><button type="button" class="btn" data-buy="">先不要</button>' : '';
      }
      function hello() {
        if (gift) tip('試營運成功的謝禮！小莉送你一樣裝飾：上面 3 個位置，挑一個最喜歡的！');
        else tip('點裝飾可以擺上去或拿下來；還沒有的，可以用島嶼幣買（每樣 ' + price + ' 元）。');
      }
      scene(); shop(); hello();
      return new Promise(function (resolve) {
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-tab],[data-good],[data-buy],[data-a=exit],[data-go]'); if (!b) return;
          if (b.hasAttribute('data-go')) { window.removeEventListener('resize', setU); el.remove(); resolve(b.getAttribute('data-go')); return; }
          if (pv) { pv = null; scene(); }   // 按任何按鈕，預覽先拿掉（要看別的再擺）
          if (b.getAttribute('data-a') === 'exit') { window.removeEventListener('resize', setU); el.remove(); resolve(); return; }
          if (b.hasAttribute('data-tab')) { tab = b.getAttribute('data-tab'); ask = null; shop(); hello(); return; }
          var name;
          if (b.hasAttribute('data-buy')) {
            var bid = b.getAttribute('data-buy'); ask = null;
            if (!bid) { shop(); hello(); return; }
            if (gift) {   // 2026-12-19 家長：免費謝禮先預覽，按「就選這個！」才真的送
              if (!opt.test && opt.onGift && !opt.onGift(bid)) { shop(); return; }
              name = DECO_INFO[tab].items[bid];
              gift = false; dv.gift = true; dv.own.push(bid); dv.on[tab] = bid; newK = tab; scene(); shop();
              tip('「' + name + '」已經擺進你的餐廳了！以後在主畫面「我的餐廳」可以換擺別的；其他裝飾可以用島嶼幣買。');
              return;
            }
            var r = opt.test ? (coins >= price ? { ok: true } : { ok: false, why: 'coins' }) : opt.onBuy(bid);
            name = DECO_INFO[tab].items[bid];
            if (r && r.ok) { coins -= price; dv.own.push(bid); dv.on[tab] = bid; newK = tab; scene(); shop(); tip('買到「' + name + '」了！已經擺上去囉。'); }
            else { shop(); tip('島幣不夠喔（還差 ' + (price - coins) + ' 元）。去小小職人打工、開餐廳就能賺島幣！', true); }
            return;
          }
          var id = b.getAttribute('data-good'); name = DECO_INFO[tab].items[id];
          if (gift) {   // 先擺上去預覽，按「就選這個！」才送
            pv = id; scene(); ask = id; shop();
            tip('先擺上去給你看看。要選「' + name + '」當謝禮嗎？選了就不能換成別的免費款喔（其他的以後可以用島嶼幣買）。');
            return;
          }
          if (dv.own.indexOf(id) >= 0) {
            var next = dv.on[tab] === id ? null : id;
            if (!opt.test && opt.onSet && !opt.onSet(tab, next)) return;
            dv.on[tab] = next; newK = next ? tab : null; scene(); shop();
            tip(next ? '換上「' + name + '」了！' : '把「' + name + '」拿下來了。');
            return;
          }
          pv = id; scene();   // 還沒買的：先擺上去預覽
          if (coins < price) { ask = null; shop(); tip('「' + name + '」要 ' + price + ' 元，島幣還差 ' + (price - coins) + ' 元。去小小職人打工、開餐廳就能賺島幣！', true); return; }
          ask = id; shop(); tip('先擺上去給你看。要花 ' + price + ' 元島幣買「' + name + '」嗎？（買了會剩 ' + (coins - price) + ' 元）');
        });
      });
    }

    // ---------------- 試玩選單 #resto-test（不寫存檔） ----------------
    var BIZ_EVN = [['spill', '🥤 小狀況：客人把水打翻了'], ['napkin', '🧻 小狀況：客人要紙巾'], ['forgot', '🛍️ 小狀況：客人忘了紙袋'], ['toilet', '🚻 小狀況：客人問廁所在哪裡'], ['more', '🍽️ 小狀況：客人要再多點 1 份']];
    /** bizTest(kind)：app.js 給的「我的餐廳營業」試玩（不存檔；kind 見 app.js bizTest） */
    function testMenu(bizTest) {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'resto-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '綠洲餐廳試玩');
        el.innerHTML = '<div class="card"><h2>🍽️ 綠洲餐廳（試玩）</h2><p>不會存檔、不給星星。第 95 格分 3 天：第 1 天準備清單 1～4 項、第 2 天 5～7 項、第 3 天試營運。也可以從任何一項開始。</p>' +
          '<button type="button" class="btn" data-go="1,0,3">🍽️ 完整版（3 天連著玩）</button>' +
          '<button type="button" class="btn" data-go="1,0">1️⃣ 第 1 天：擺桌椅、餐具、整理廚房、備料</button>' +
          '<button type="button" class="btn" data-go="2,4">2️⃣ 第 2 天：設定菜單、掛招牌、最後檢查</button>' +
          '<button type="button" class="btn" data-go="3,7">3️⃣ 第 3 天：試營運</button>' +
          ITEMS.map(function (r, i) { return i === 0 || i === 4 ? '' : '<button type="button" class="btn" data-go="' + (i < 4 ? 1 : 2) + ',' + i + '">' + r.icon + ' 從第 ' + (i + 1) + ' 項「' + r.name + '」開始</button>'; }).join('') +
          '<button type="button" class="btn" data-go="3,7,0,2">🍲 從試營運「送餐」開始</button>' +
          '<button type="button" class="btn" data-go="room">🪴 我的餐廳（試玩：有 400 元島幣）</button>' +
          (bizTest ? '<p style="margin:12px 0 0">🍳 我的餐廳營業（餐廳日開放後；冰箱放滿材料，不會存檔）：</p>' +
            '<button type="button" class="btn" data-go="biz," data-testid="rs-biz-full">🍳 營業完整版（開店準備 → 做菜 → 接待客人 → 結算；小狀況隨機）</button>' +
            '<button type="button" class="btn" data-go="biz,praise" data-testid="rs-biz-praise">💬 口碑好＋裝飾擺滿：聽客人誇獎（跳過做菜）</button>' +
            BIZ_EVN.map(function (x) { return '<button type="button" class="btn" data-go="biz,' + x[0] + '" data-testid="rs-biz-' + x[0] + '">' + x[1] + '（跳過做菜）</button>'; }).join('') : '') +
          '<p style="margin:12px 0 0">🎮 土島小遊戲（第 95 格試營運完成後，小遊戲格會輪到）：</p>' +
          '<button type="button" class="btn" data-go="lunch,challenge" data-testid="rs-lunch-challenge">🍽️ 小莉的忙碌午餐・一般挑戰</button>' +
          '<button type="button" class="btn" data-go="lunch,king" data-testid="rs-lunch-king">👑 小莉的忙碌午餐・王者挑戰</button>' +
          '<p style="margin:12px 0 0">🧑‍🍳 小小職人打工（第 95 格三天做完後，停在第 95 格時小莉會問）：</p>' +
          Object.keys(JOB_INFO).map(function (k) { return '<button type="button" class="btn" data-go="job,' + k + '">' + JOB_INFO[k].icon + ' 打工：' + JOB_INFO[k].name + '（小狀況隨機）</button>'; }).join('') +
          JOB_EVENTS.map(function (ev) { var k = EVENT_TEST[ev]; return '<button type="button" class="btn" data-go="job,' + k + ',' + ev + '">' + EVENT_NAME[ev] + '（' + JOB_INFO[k].name + '）</button>'; }).join('') +
          '<button type="button" class="btn primary" data-go="exit" style="text-align:center">離開</button></div>';
        el.addEventListener('click', async function (e) {
          var b = e.target.closest('[data-go]'); if (!b) return;
          var g = b.getAttribute('data-go');
          if (g === 'exit') { el.remove(); resolve(); return; }
          if (g.indexOf('biz,') === 0) { el.hidden = true; try { await bizTest(g.split(',')[1]); } catch (err) { toast(err.message, 'neg'); } el.hidden = false; return; }
          var a = g.split(',').map(Number);
          el.hidden = true;
          if (g.indexOf('job,') === 0) { var jp = g.split(','); await play(null, { job: jp[1], event: jp[2] || null, seed: 'test|' + Date.now(), pay: 10, test: true, exit: true }); el.hidden = false; return; }
          if (g.indexOf('lunch,') === 0) {
            var lr = await play(null, { lunch: g.split(',')[1], seconds: window.__cgpQuickSec, test: true, exit: true });
            if (lr && lr.lunch) toast(lr.lunch.mode === 'king' ? '👑 忙碌午餐：送對 ' + lr.lunch.got + ' 樣，小遊戲會得到 ⭐' + ([[12, 8], [8, 5], [4, 3], [0, 1]].filter(function (x) { return lr.lunch.got >= x[0]; })[0][1]) + (lr.lunch.got >= 12 ? '＋神祕寶箱' : '') + '（試玩，不會存檔）' : '🍽️ 忙碌午餐：過了 ' + lr.lunch.levels + ' 關，小遊戲會得到 ⭐6＋一般寶箱（試玩，不會存檔）', 'pos');
            el.hidden = false; return;
          }
          if (g === 'room') { await room(null, { test: true, coins: 400, deco: null }); el.hidden = false; return; }
          var r = await play(null, { day: a[0], resto: { done: a[1], t: a[3] || 0 }, to: a[2] || a[0], test: true, exit: true });
          if (r && r.done && (a[2] || a[0]) >= 3) await room(null, { test: true, canGift: true, coins: 0, deco: null });   // 試營運成功送 1 樣
          el.hidden = false;
        });
        document.body.appendChild(el);
      });
    }

    /** 9 張裝飾圖（「我的餐廳」和領裝飾時用） */
    function decoAssets() { var o = []; Object.keys(DECO_INFO).forEach(function (k) { Object.keys(DECO_INFO[k].items).forEach(function (id) { o.push(decoSrc(k, id)); }); }); return o; }
    /** 第 95 格要用的圖（不在 SHELL；走近時先下載）＋料理教室的圖 */
    function assets() {
      return ['resto_bg', 'resto_table', 'resto_chair', 'resto_spoon', 'resto_napkin', 'resto_sign', 'bowl_used', 'nini_sit', 'axiang_sit', 'rag']   // 4 張菜卡（dish_*）12-12 起不顯示，留給之後
        .map(function (n) { return R + n + '.webp'; })
        .concat([K + 'bowl_soup.webp', 'images/gold/pilot2.webp', NPC + 'nini_happy.webp'])
        .concat(A.KITCHEN ? A.KITCHEN.assets() : []);
    }

    /** 打工要用的圖：餐廳＋4 位客人（坐姿、站姿、道謝）＋超市硬幣、紙袋 */
    function jobAssets() {
      var o = ['resto_bg', 'resto_table', 'resto_chair', 'resto_spoon', 'resto_napkin', 'resto_sign', 'bowl_used'].map(function (n) { return R + n + '.webp'; })
        .concat([K + 'bowl_soup.webp', K + 'bowl_empty.webp', R + 'rag.webp', K + 'zoom_sink.webp', M + 'paper_bag.webp', M + 'coin_1.webp', M + 'coin_5.webp', M + 'coin_10.webp'])
        .concat(['smile', 'talk', 'cook2', 'hope'].map(function (k) { return NPC + 'xiaoli_' + k + '.webp'; }));
      JOB_GUESTS.forEach(function (g) { o.push(GUESTS[g].sit, GUESTS[g].face, GUESTS[g].thanks); });
      return o;
    }

    return { lunchNeed: function () { return LUNCH.need ? LUNCH.need() : null; }, play: play, room: room, testMenu: testMenu, assets: assets, jobAssets: jobAssets, decoAssets: decoAssets };
  };
})();
