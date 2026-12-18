/* 親子集點 — 土島小莉的料理教室（第 78 格；2026-12-09 土島第 4 批，家長選：試玩 #kitchen-test＋主線一起做）
 * 土島田園蔬菜湯 7 步（原稿十三、（四））：確認食材 → 清洗 → 切菜 → 下鍋 → 煮湯 → 盛湯 → 清潔歸位。
 * 下方的食譜隨時看得到；每一步真的做完，才能自己打勾（沒做完不能勾、也不能跳到後面）。
 * 做錯只給提示（原稿十三、（五））：不扣星、不重來、不會燒焦。
 * 家長 12-09 選：冰箱多放 2 樣用不到的（雞蛋、牛奶）；切菜沿虛線往下滑 3 刀（也可以點虛線）；中途離開記住做到第幾步（存檔 earth.cook）。
 * 拖曳或「點東西、再點位置」都可以（和超市一樣）；洗東西可以左右滑或一直點。
 * 圖都是家長 12-09 交件的正式圖（images/earth/kitchen/，不放 SHELL）；生的食材沿用超市商品圖。
 * app.js 呼叫 CGPKitchen(A) 時把共用工具傳進來（A）。 */
(function () {
  'use strict';

  window.CGPKitchen = function (A) {
    var toast = A.toast, h = A.h, talkSeq = A.talkSeq;
    var K = 'images/earth/kitchen/', MK = 'images/earth/market/', NPC = 'images/earth/npc/';
    var STEPS = A.COOK.STEPS;   // 7 步的代號（規則在 game.js 的 COOK，和單元測試同一套）
    var RECIPE = [
      { icon: '🥕', name: '確認食材' }, { icon: '💧', name: '清洗' }, { icon: '🔪', name: '切菜' }, { icon: '🍲', name: '下鍋', note: '放蔬菜、加高湯' },
      { icon: '🔥', name: '煮湯', note: '煮好加鹽和胡椒，再關火' }, { icon: '🥣', name: '盛湯' }, { icon: '🧽', name: '清潔歸位' }
    ];
    var FOOD = { carrot: { name: '紅蘿蔔', cut: 'carrot_diced', cooked: 'carrot_cooked' }, potato: { name: '馬鈴薯', cut: 'potato_chunks', cooked: 'potato_cooked' }, tomato: { name: '番茄', cut: 'tomato_chunks', cooked: 'tomato_cooked' } };
    var NEED = ['carrot', 'potato', 'tomato'];
    var EXTRA = { egg: '雞蛋', milk: '牛奶' };   // 冰箱裡用不到的 2 樣（家長 12-09 選）
    /** 家長 12-10：下鍋時加高湯；湯煮好加鹽和胡椒（糖是干擾選項），再關火。圖見 docs/earth/EARTH_KITCHEN_ART_PROMPTS.md 第七節 */
    var SEA = { broth: { name: '高湯' }, salt: { name: '鹽' }, pepper: { name: '胡椒' }, sugar: { name: '糖' } };
    Object.keys(SEA).forEach(function (id) { SEA[id].src = K + id + '.webp'; });
    var SEASON = ['salt', 'pepper'];   // 食譜上的調味料
    var SHELF = { fridge: ['carrot', 'egg', 'tomato', 'milk'], pantry: ['potato'] };
    var TOOL = { pot: '湯鍋', board: '砧板', knife: '菜刀', ladle: '湯杓' };
    /** 總覽 kitchen_bg（1080×1350）上可以點的地方：box＝[左, 上, 寬, 高]（%）；備料檯連上面的工具掛架一起算 */
    var ZONES = [
      { id: 'pantry', name: '食材櫃', box: [0, 33, 16.5, 22] },
      { id: 'fridge', name: '冰箱', box: [16.5, 24, 13.5, 29] },
      { id: 'sink', name: '水槽', box: [29, 21, 15.5, 19] },
      { id: 'prep', name: '備料檯', box: [46, 7, 21, 31] },   // 家長 12-10：備料檯只用一個框（檯面＋上面的工具掛架）
      { id: 'stove', name: '瓦斯爐', box: [66, 26, 20, 20] }
    ];
    var ZN = { pantry: '食材櫃', fridge: '冰箱', sink: '水槽', prep: '備料檯', stove: '瓦斯爐' };
    /** 三張正面特寫（1080×1350，和場景同比例）上的位置：[中心 x, 中心 y, 寬]（%）；量過 zoom_*.webp 的水槽、檯面、掛勾、爐口 */
    var P = {
      sinkT: [50, 64, 46, 15], sinkIn: [54, 62, 22], sinkTool: [53, 61, 32], sponge: [13, 61, 15],
      board: [48, 57, 48], onBoard: [47, 55], peelPile: [31, 64, 13], knife: [82, 59, 24],
      // 家長 12-09：湯鍋只放在左邊爐口（背景圖爐口約 41%、58%）；potIn＝食材在鍋子裡的位置（鍋子圖的 %）
      pot: [41.2, 53.8, 26], potIn: [[39, 41], [50, 39.5], [61, 41]], knob: [40, 67.5, 13, 6], bowl: [85, 57, 26],
      // 家長 12-10：工具歸位＝握把那頭（有洞）朝上掛在掛勾上，工具垂直垂下。掛勾在 zoom_prep 約 27.3／42.4／57.7／72.9%、高 16.7%
      // [掛勾 x, 掛勾 y, 圖寬, 掛點在圖上的 x、y 比例（湯杓、砧板＝握把的洞；菜刀＝握把尾端）, 轉幾度（讓重心在掛點正下方）, 垂下長度（場景高 %）, 點擊框寬]
      slot: { knife: [27.3, 16.7, 18, .2, .716, 123.5, 11, 10], ladle: [42.4, 16.7, 22, .781, .219, -43.9, 14.5, 10], board: [57.7, 16.7, 24, .789, .258, -47.6, 14.1, 13] },
      table: [[16.5, 60.5], [26.5, 60], [18, 65.5], [28, 65]]
    };
    /** 爐火（2026-12-10 家長：要像爐火）：沿左邊爐口（湯鍋 12-09 移到左邊）前半圈排 9 個火舌，從鍋底邊緣冒出來；兩側小、正前方大，晃動錯開 */
    var FLAMES = (function () {
      // 2026-12-10 家長：火舌底部沿著鍋子底部的弧度排（量 soup_pot*.webp 的鍋底輪廓：圖寬比例 → 鍋底在圖高的比例；左右對稱）
      var PB = [[0.2, 0.625], [0.25, 0.722], [0.3, 0.77], [0.35, 0.798], [0.4, 0.817], [0.45, 0.827], [0.5, 0.831]];
      function by(f) { f = f > 0.5 ? 1 - f : f; for (var i = 1; i < PB.length; i++) if (f <= PB[i][0]) { var a = PB[i - 1], b = PB[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return PB[PB.length - 1][1]; }
      var W = P.pot[2], H = W * 0.8, top = P.pot[1] - H / 2, o = '';   // 場景 1080×1350：高度% ＝ 寬度% × 0.8
      for (var k = 0; k < 9; k++) {
        var f = 0.25 + 0.5 * k / 8, x = P.pot[0] + (f - 0.5) * W, y = top + by(f) * H + 0.5,
          slope = (by(f + 0.01) - by(f - 0.01)) / 0.02 * 0.8, r = -Math.atan(slope) * 180 / Math.PI * 0.7, sc = 0.7 + 0.3 * (1 - Math.abs(f - 0.5) * 4);
        o += '<i class="kc-fl" style="left:' + x.toFixed(2) + '%;top:' + y.toFixed(2) + '%;--s:' + sc.toFixed(2) + ';--r:' + r.toFixed(1) + 'deg;animation-delay:-' + ((k * 0.37) % 0.44).toFixed(2) + 's"></i>';
      }
      return o;
    })();
    /**
     * 砧板上的處理順序（家長 12-09：照真實做法）。食材轉成橫躺（rot＝順時針轉幾度），座標是轉好後方框裡的比例（0～1）
     * trim：切掉不能吃的部分（紅蘿蔔葉子、番茄蒂頭，都在右邊）；peel：削皮刀沿虛線往旁邊滑（每條一下）；cut：沿虛線往下切
     * y：食材上下範圍（虛線長度）；w：方框寬（場景寬 %）
     */
    var BOARD = {
      carrot: { rot: 57, w: 30, y: [.25, .69], peeled: 'carrot_peeled', peel: 'carrot_peel', acts: [
        { k: 'trim', x: [.625], say: '先把紅蘿蔔的葉子切掉' }, { k: 'peel', n: 4, x: [-.02, .6] }, { k: 'cut', x: [.18, .4] }] },
      potato: { rot: 57, w: 24, y: [.14, .9], peeled: 'potato_peeled', peel: 'potato_peel', acts: [
        { k: 'peel', n: 4, x: [.06, .94] }, { k: 'cut', x: [.3, .5, .7] }] },
      tomato: { rot: 90, w: 24, y: [.04, .96], acts: [
        { k: 'trim', x: [.56], say: '先把番茄的蒂頭切掉' }, { k: 'cut', x: [.2, .38] }] }
    };
    /** 煮熟的食材拆成一塊一塊（*_bits.webp 橫條：[x, 寬, 高]，由 *_cooked.webp 自動切出來，不是新美術） */
    var BITS = {
      carrot: { w: 649, h: 114, r: [[0, 103, 106], [107, 100, 105], [211, 104, 109], [319, 105, 109], [428, 108, 113], [540, 109, 114]], s: 68 },
      potato: { w: 846, h: 124, r: [[0, 112, 99], [116, 119, 110], [239, 121, 124], [364, 103, 114], [471, 118, 118], [593, 121, 122], [718, 128, 111]], s: 58 },
      tomato: { w: 675, h: 152, r: [[0, 160, 130], [164, 168, 144], [336, 172, 138], [512, 163, 152]], s: 54 }
    };
    /** 每盛一杓多 4 塊（紅蘿蔔、馬鈴薯、番茄混在一起）：[食材, 第幾塊, x, y（碗的 %）, 轉幾度] */
    var SOUP = [
      [['carrot', 0, 36, 40, 12], ['potato', 1, 56, 38, -20], ['tomato', 0, 47, 49, 25], ['carrot', 3, 65, 47, -35]],
      [['potato', 4, 29, 47, 15], ['tomato', 2, 59, 52, -15], ['carrot', 1, 45, 36, 40], ['potato', 2, 71, 41, 30]],
      [['tomato', 3, 38, 54, -30], ['carrot', 5, 52, 44, 8], ['potato', 5, 67, 54, -10], ['tomato', 1, 33, 39, 50]]
    ];
    // 家長 12-09：對話頭像一律一般大小（不再用大頭像），XLs 保留給舊呼叫
    var XL = function (k) { return { who: '小莉', img: NPC + 'xiaoli_' + (k === 'cook' ? 'cook2' : k) + '.webp' }; }, XLs = XL;   // cook2：12-12 去掉手、腳、鍋子間的白底（換檔名才不會用到舊快取）
    var LEMO = function (k) { return { who: '萊莫', img: NPC + 'lemo_' + k + '.webp' }; };
    var NINI = { who: '尼尼', img: NPC + 'nini_happy.webp' }, NAR = { who: '', img: '' };
    function me(child) { return { who: child ? child.name : '我', img: child && A.kidImg ? A.kidImg(child) : '', me: true }; }
    function L(w, text) { return Object.assign({}, w, { text: text }); }
    function raw(id) { return MK + 'item_' + id + '.webp'; }
    function im(src, cls, st) { return '<img src="' + h(src) + '" alt=""' + (cls ? ' class="' + cls + '"' : '') + (st ? ' style="' + st + '"' : '') + ' draggable="false">'; }
    function at(p) { return 'left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%'; }

    var CSS = [
      '#kitchen{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#6a3a26;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none;touch-action:none}',
      '#kitchen .kc-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px;color:#ffe9cf}',
      '#kitchen .kc-top h2{flex:1;margin:0;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#kitchen .kc-step{flex:none;font-size:13px;padding:3px 10px;border-radius:12px;background:#ffffff22;white-space:nowrap}',
      '#kitchen .kc-exit{padding:4px 12px;font-size:14px}',
      // 背景 1080×1350：場景固定這個比例，百分比座標才會對準
      '#kitchen .kc-stage{position:relative;flex:none;align-self:center;aspect-ratio:1080/1350;width:min(calc(100% - 16px),calc((100dvh - 266px) * .8));border-radius:18px;overflow:hidden;background:#d98a5c}',
      // 2026-12-10 家長：切菜、煮湯時鏡頭拉近工作區。kc-cam 放背景圖和場景裡的東西（一起放大）；kc-ui 放進度條、冰箱面板（不放大）
      '#kitchen .kc-cam{position:absolute;inset:0;background:center/100% 100% no-repeat;transform-origin:0 0;transition:transform .45s ease-in-out}',
      '#kitchen .kc-ui{position:absolute;inset:0;z-index:7;pointer-events:none}#kitchen .kc-ui>*{pointer-events:auto}',
      '#kitchen .kc-zone{position:absolute;z-index:2;border:none;background:none;padding:0;border-radius:12px;font:inherit}',
      '#kitchen .kc-zone.pickme{animation:kcWant 1s ease-in-out infinite alternate}',
      '#kitchen .kc-o{position:absolute;transform:translate(-50%,-50%);pointer-events:none}',
      '#kitchen .kc-o>img,#kitchen .kc-o img.f{display:block;width:100%;filter:drop-shadow(0 3px 3px #0005)}',
      '#kitchen .kc-o.new{animation:kcPop .4s ease-out}',
      '#kitchen .kc-hang{position:absolute;pointer-events:none}',
      '#kitchen .kc-hang>img{display:block;width:100%;filter:drop-shadow(2px 4px 3px #0005)}',
      '#kitchen .kc-hang.new>img{animation:kcSwing .7s ease-out}',
      '@keyframes kcSwing{0%{transform:rotate(-8deg)}40%{transform:rotate(5deg)}70%{transform:rotate(-2deg)}100%{transform:none}}',
      '#kitchen .kc-o .kc-dirt{position:absolute;left:0;top:0}',
      '#kitchen .kc-shine{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font-size:34px;animation:kcPop .5s ease-out}',
      '#kitchen .kc-t{position:absolute;z-index:4;transform:translate(-50%,-50%);border:3px dashed transparent;border-radius:14px;background:none;padding:0;font:inherit}',
      '#kitchen .kc-t.can{border-color:#fff;background:#ffffff30}',
      '#kitchen .kc-t.hot{border-color:#ffd23f;background:#ffd23f44}',
      '#kitchen .kc-t.want{animation:kcWant 1s ease-in-out infinite alternate}',
      '#kitchen .kc-ok{position:absolute;right:-4%;top:-6%;font-size:calc(var(--u) * 5);animation:kcPop .4s ease-out}',
      '#kitchen .kc-bub{position:absolute;z-index:6;width:calc(var(--u) * 4);height:calc(var(--u) * 4);border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#d6f2ff 60%,#9fd8f5);opacity:.9;pointer-events:none;animation:kcBub .9s ease-out forwards}',
      // 家長 12-09：水柱從水龍頭出水口（背景圖約 56.5%、52%）往下流到食材上
      '#kitchen .kc-water{position:absolute;z-index:3;left:56.4%;top:52.2%;width:calc(var(--u) * 1.6);height:9%;transform:translateX(-50%);border-radius:4px;background:linear-gradient(#bfe9ffcc,#7fcaf0cc);animation:kcFlow .25s linear infinite alternate;pointer-events:none}',
      // 2026-12-10 家長：湯杓、菜瓜布拿起來後跟著手指移動（kc-hold 放在鏡頭層裡，跟場景一起放大）
      '#kitchen .kc-hold{position:absolute;z-index:8;pointer-events:none;filter:drop-shadow(0 6px 6px #0006)}#kitchen .kc-hold>img{display:block;width:100%}',
      '#kitchen .kc-lsoup{position:absolute;left:19%;top:59%;width:26%;height:19%;border-radius:50%;background:radial-gradient(ellipse at 45% 40%,#ffb070,#e0612a 70%);opacity:0;transition:opacity .2s}#kitchen .kc-hold.full .kc-lsoup{opacity:1}',
      '#kitchen .kc-t.sponge{border-radius:50%}',
      '#kitchen .kc-sponge{position:absolute;z-index:6;transform:translate(-50%,-50%);width:15%;pointer-events:none;transition:left .15s,top .15s}',
      '#kitchen .kc-cut{position:absolute;z-index:5;transform:translateX(-50%);width:calc(var(--u) * 7);border:none;background:none;padding:0}',
      '#kitchen .kc-cut::before{content:"";position:absolute;left:50%;top:0;bottom:0;border-left:calc(var(--u) * .9) dashed #fff;transform:translateX(-50%);filter:drop-shadow(0 0 2px #0008);animation:kcBlink .6s ease-in-out infinite alternate}',
      '#kitchen .kc-knife{position:absolute;z-index:6;transform:translate(-50%,-50%) rotate(0deg);width:24%;pointer-events:none;transition:left .2s,top .2s}',
      '#kitchen .kc-knife.chop{animation:kcChop .3s ease-in-out}',
      '#kitchen .kc-knife.swipe{animation:kcSwipe .45s ease-in-out}',
      '#kitchen .kc-hold.chop>img{animation:kcCutDn .3s ease-in-out}#kitchen .kc-hold.swipe>img{animation:kcCutDn .3s ease-in-out}',
      '@keyframes kcCutDn{50%{transform:translateY(6%) rotate(5deg)}}',
      // 砧板上的食材：方框不轉，裡面的圖轉成橫躺；切開的每一段用 clip-path 裁出來再往旁邊挪一點
      '#kitchen .kc-veg{position:absolute;z-index:3;aspect-ratio:1;transform:translate(-50%,-50%);pointer-events:none}',
      '#kitchen .kc-veg>div,#kitchen .kc-veg .kc-band{position:absolute;inset:0}',
      '#kitchen .kc-veg .kc-rot{position:absolute;inset:0}#kitchen .kc-veg .kc-rot img{display:block;width:100%}',
      '#kitchen .kc-veg>.kc-seg{transition:transform .25s;filter:drop-shadow(0 3px 3px #0005)}',
      '#kitchen .kc-veg>.kc-seg.fall{animation:kcFall .9s ease-in forwards}',
      '#kitchen .kc-peel{position:absolute;z-index:5;transform:translateY(-50%);border:none;background:none;padding:0}',
      '#kitchen .kc-peel::before{content:"";position:absolute;left:0;right:0;top:50%;border-top:calc(var(--u) * .9) dashed #fff3a6;transform:translateY(-50%);filter:drop-shadow(0 0 2px #0008);animation:kcBlink .6s ease-in-out infinite alternate}',
      '#kitchen .kc-pile{position:absolute;z-index:2;transform:translate(-50%,-50%);pointer-events:none;transition:opacity .3s}#kitchen .kc-pile img{display:block;width:100%}',
      // 湯碗：湯面裁成橢圓，一塊一塊的料半浮在湯裡
      '#kitchen .kc-soup{position:absolute;inset:0;clip-path:ellipse(26.5% 13% at 50% 45%)}'   /* 家長 12-10：料不要跑出碗（量 bowl_broth.webp 湯面） */,
      '#kitchen .kc-bit{position:absolute;transform:translate(-50%,-50%);background-repeat:no-repeat;filter:drop-shadow(0 1px 1px #0004)}',
      '#kitchen .kc-bit.new{animation:kcDrop .35s ease-out}',
      '#kitchen .kc-pot>img{position:relative;z-index:1}',
      // 鍋口裁成橢圓：食材在鍋子裡面，下半截被前面的鍋緣擋住
      '#kitchen .kc-potin{position:absolute;inset:0;z-index:2;clip-path:ellipse(21.5% 11.5% at 50% 35%)}',
      '#kitchen .kc-pf{position:absolute;width:24%;transform:translate(-50%,-50%)}#kitchen .kc-pf img{display:block;width:100%;filter:drop-shadow(0 2px 2px #0005)}',
      '#kitchen .kc-pf.new{animation:kcPop .4s ease-out}',
      '#kitchen .kc-glow{position:absolute;left:41.2%;top:60%;width:22%;height:5%;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(ellipse,#ffb23acc 0,#ff7a1a66 45%,#ff7a1a00 72%);filter:blur(3px);animation:kcGlow .5s ease-in-out infinite alternate;pointer-events:none}',   /* 2026-12-10 家長：爐火要像爐火 → 鍋底後面一圈暖光＋前面一排火舌 */
      '#kitchen .kc-fire{position:absolute;inset:0;z-index:3;pointer-events:none}',
      '#kitchen .kc-fl{position:absolute;width:calc(var(--u) * 2.3);height:calc(var(--u) * 4.6);transform:translate(-50%,-92%) rotate(var(--r,0deg)) scale(var(--s,1));transform-origin:50% 92%;background:url("data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 20 40\'><defs><linearGradient id=\'a\' x1=\'0\' y1=\'1\' x2=\'0\' y2=\'0\'><stop offset=\'0\' stop-color=\'%234a9bff\'/><stop offset=\'.22\' stop-color=\'%23ff7a1a\'/><stop offset=\'1\' stop-color=\'%23ff4a10\'/></linearGradient><linearGradient id=\'b\' x1=\'0\' y1=\'1\' x2=\'0\' y2=\'0\'><stop offset=\'0\' stop-color=\'%23bfe3ff\'/><stop offset=\'.3\' stop-color=\'%23fff3a0\'/><stop offset=\'1\' stop-color=\'%23ffc22e\'/></linearGradient></defs><path d=\'M10 1C12 9 19 15 19 27a9 9 0 0 1-18 0C1 19 6 15 7 9c1 3 2 5 3 5C10 10 9 5 10 1z\' fill=\'url(%23a)\'/><path d=\'M10 14c1.5 5 5 8 5 14a5 5 0 0 1-10 0c0-5 3.5-8 5-14z\' fill=\'url(%23b)\'/></svg>") no-repeat center/contain;filter:drop-shadow(0 0 3px #ff9a2e);animation:kcFl .24s ease-in-out infinite alternate;pointer-events:none}',   /* 火舌：外層橘紅、內層黃、底部一點藍（瓦斯爐） */
      '#kitchen .kc-steam{position:absolute;z-index:6;width:calc(var(--u) * 7);height:calc(var(--u) * 7);border-radius:50%;background:#ffffffaa;filter:blur(calc(var(--u) * 1.4));pointer-events:none;animation:kcSteam 2.2s ease-out infinite}',
      '#kitchen .kc-boil{position:absolute;z-index:3;width:calc(var(--u) * 2.4);height:calc(var(--u) * 2.4);border-radius:50%;border:2px solid #fff8;pointer-events:none;animation:kcBoil .8s ease-out infinite}',
      '#kitchen .kc-bar{position:absolute;z-index:7;left:20%;right:20%;top:12%;height:calc(var(--u) * 6);border-radius:99px;background:#fff8ec;box-shadow:0 2px 6px #0005;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:calc(var(--u) * 3.6)}',
      '#kitchen .kc-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffb347,#ff7a1a);transition:width .2s linear}',
      '#kitchen .kc-bar span{position:relative}',
      '#kitchen .kc-shadow{filter:brightness(0) opacity(.28) !important}',
      '#kitchen .kc-bowl{position:absolute;transform:translate(-50%,-50%);pointer-events:none}',
      '#kitchen .kc-bowl img{position:absolute;filter:none}#kitchen .kc-bowl>img:first-child{position:relative;display:block;width:100%;filter:drop-shadow(0 3px 3px #0005)}',
      '#kitchen .kc-panel{position:absolute;z-index:8;left:8%;right:8%;top:18%;padding:3%;border-radius:calc(var(--u) * 4);background:#f6fbff;border:calc(var(--u) * 1.4) solid #fff;box-shadow:0 6px 18px #0007;animation:kcPop .3s ease-out}',
      '#kitchen .kc-panel.pantry{background:#e8c08a;border-color:#a8713f}',
      '#kitchen .kc-panel h3{margin:0 0 2%;font-size:calc(var(--u) * 5);text-align:center}',
      '#kitchen .kc-shelf{display:grid;grid-template-columns:repeat(2,1fr);gap:calc(var(--u) * 2.5);padding:calc(var(--u) * 2);border-radius:calc(var(--u) * 2);background:linear-gradient(#e9fbff,#c9eef9)}',
      '#kitchen .kc-panel.pantry .kc-shelf{background:#c98d55}',
      '#kitchen .kc-shelf button{border:none;border-radius:calc(var(--u) * 3);background:#ffffffaa;padding:calc(var(--u) * 1.5);font:inherit;font-size:calc(var(--u) * 4);color:#4a2d1c;display:flex;flex-direction:column;align-items:center}',
      '#kitchen .kc-shelf button img{width:70%;aspect-ratio:1;object-fit:contain}',
      '#kitchen .kc-shelf .gone{visibility:hidden}',
      '#kitchen .kc-panel .btn{display:block;width:100%;margin-top:3%;min-height:0;padding:8px}',
      // 2026-12-10 家長：說明文字直接寫在咖啡色檯面上；檯面放了東西就收起來，提醒（拿錯、還沒好）改成畫面下緣的小泡泡
      '#kitchen .kc-bench{position:relative;margin:6px 10px 0;border-radius:16px;background:#8a5a3a;box-shadow:inset 0 3px 0 #ffffff33}',
      '#kitchen .kc-tray{display:flex;align-items:center;gap:6px;min-height:74px;padding:6px 8px;overflow-x:auto}',
      '#kitchen .kc-tray>span{display:none}',
      '#kitchen .kc-tip{position:absolute;inset:0;display:flex;align-items:center;margin:0;padding:4px 14px;color:#fff8ec;font-size:17px;line-height:1.35;pointer-events:none}',
      '#kitchen .kc-tip.warn{color:#ffe08a}',
      '#kitchen .kc-bench.has .kc-tip{display:none}',
      '#kitchen .kc-bench.has .kc-tip.pop{display:block;inset:auto 6px calc(100% + 8px) 6px;z-index:9;padding:8px 12px;border-radius:14px;background:#fff8ec;color:#4a2d1c;font-size:15px;box-shadow:0 4px 12px #0006;animation:kcTipIn .25s ease-out}',
      '#kitchen .kc-bench.has .kc-tip.pop.warn{background:#ffe2d6;color:#9a3a22}',
      '#kitchen .kc-ti{position:relative;flex:none;width:64px;height:62px;border:none;border-radius:12px;background:#fff8ec;font:inherit;font-size:11px;padding:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#4a2d1c;touch-action:none}',
      '#kitchen .kc-ti img{width:42px;height:42px;object-fit:contain;pointer-events:none}',
      '#kitchen .kc-ti.pick{outline:4px solid #ffd23f}',
      '#kitchen .kc-ti.off{opacity:.55}',
      '#kitchen .kc-ti b{position:absolute;top:-2px;right:2px;font-size:16px}',
      '#kitchen .kc-recipe{margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:5px 6px;border-radius:16px;background:#fffdf6;box-shadow:0 2px 6px #0004}',
      '#kitchen .kc-recipe>p{margin:0 0 3px;font-size:13px;color:#8a5a3a;display:flex;align-items:center;gap:6px}',
      '#kitchen .kc-recipe>p>span{flex:1;min-width:0}',
      // 家長 12-09：「看食譜」按鈕＋完整食譜卡（食材＋步驟），隨時可以回頭看要用哪 3 樣
      '#kitchen .kc-book{flex:none;border:none;border-radius:999px;background:#ff9f2e;color:#fff;font:inherit;font-size:13px;padding:4px 10px;box-shadow:0 2px 0 #c66d0e}',
      '#kitchen .kc-book.hint{background:#5aa5d8;box-shadow:0 2px 0 #2f6f99}',
      '#kitchen .kc-book.want{animation:kcWant 1s ease-in-out infinite alternate}',
      '#kitchen .kc-rb{position:absolute;inset:0;z-index:20;background:#0008;display:flex;align-items:center;justify-content:center;padding:16px;touch-action:auto}',
      '#kitchen .kc-rb>div{width:100%;max-width:380px;max-height:100%;overflow:auto;background:#fffdf6;border-radius:20px;padding:14px 14px 12px;box-shadow:0 8px 24px #0008;animation:kcPanel .25s ease-out}',
      '#kitchen .kc-rb h3{margin:0 0 8px;font-size:18px;text-align:center}',
      '#kitchen .kc-rb h4{margin:8px 0 6px;font-size:15px;color:#8a5a3a}',
      '#kitchen .kc-rb .kc-ing{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
      '#kitchen .kc-rb .kc-ing span{position:relative;display:flex;flex-direction:column;align-items:center;padding:6px 2px;border-radius:14px;background:#fff3df;font-size:15px}',
      '#kitchen .kc-rb .kc-ing img{width:64%;aspect-ratio:1;object-fit:contain}',
      '#kitchen .kc-rb .kc-ing b{position:absolute;top:2px;right:6px;color:#2e7d32}',
      '#kitchen .kc-rb .kc-sea{margin:8px 0 0;font-size:14px;display:flex;align-items:center;gap:2px;flex-wrap:wrap}#kitchen .kc-rb .kc-sea img{width:26px;height:26px}',
      '#kitchen .kc-rb li small{font-size:12px;color:#8a6a4a}',
      '#kitchen .kc-brothin{position:absolute;left:28.5%;top:26%;width:43%;height:22%;border-radius:50%;background:radial-gradient(ellipse at 50% 40%,#f0c27a,#c98a3e 75%);opacity:.9;animation:kcPop .5s ease-out}',
      '#kitchen .kc-salt{position:absolute;z-index:6;width:calc(var(--u) * .9);height:calc(var(--u) * .9);border-radius:50%;pointer-events:none;animation:kcSalt .8s ease-in forwards}',
      '#kitchen .kc-rb ol{margin:0;padding-left:1.6em;font-size:15px;line-height:1.7}',
      '#kitchen .kc-rb li.done{color:#5aa53a}#kitchen .kc-rb li.now{color:#c66d0e}',
      '#kitchen .kc-rb .btn{display:block;width:100%;margin-top:10px}',
      '#kitchen .kc-steps{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}',
      '#kitchen .kc-ck{position:relative;border:2px solid #e3d3bb;border-radius:10px;background:#fff;font:inherit;font-size:11px;line-height:1.15;padding:3px 1px;color:#4a2d1c;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0}',
      '#kitchen .kc-ck i{font-style:normal;font-size:17px}',
      '#kitchen .kc-ck u{text-decoration:none;width:18px;height:18px;border:2px solid #b98d5e;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:14px;color:#2e7d32}',
      '#kitchen .kc-ck.now{border-color:#ffb000;background:#fff6d6}',
      '#kitchen .kc-ck.ready{animation:kcWant 1s ease-in-out infinite alternate}',
      '#kitchen .kc-ck.done{background:#e5f6d8;border-color:#7bb35a}#kitchen .kc-ck.done u{border-color:#5aa53a;background:#fff}',
      '.kc-float{position:fixed;z-index:61;pointer-events:none;width:70px;height:70px;transform:translate(-50%,-80%);filter:drop-shadow(0 4px 4px #0006)}',
      '.kc-float img{width:100%;height:100%;object-fit:contain}',
      '@keyframes kcPop{0%{transform:translate(-50%,-50%) scale(.3)}70%{transform:translate(-50%,-50%) scale(1.12)}100%{transform:translate(-50%,-50%) scale(1)}}',
      '#kitchen .kc-panel{transform:none}@keyframes kcPanel{from{opacity:0}to{opacity:1}}#kitchen .kc-panel{animation:kcPanel .25s ease-out}',
      '@keyframes kcWant{from{box-shadow:0 0 0 2px #ffd23f88}to{box-shadow:0 0 0 5px #ffd23f,0 0 16px 6px #ffe46baa}}',
      '@keyframes kcBub{from{transform:translate(-50%,-50%) scale(.4);opacity:.95}to{transform:translate(-50%,-260%) scale(1.2);opacity:0}}',
      '@keyframes kcFlow{from{opacity:.75}to{opacity:1}}',
      '@keyframes kcBlink{from{opacity:.55}to{opacity:1}}',
      '@keyframes kcSwipe{0%{transform:translate(-80%,-50%) rotate(-10deg)}100%{transform:translate(-20%,-50%) rotate(-10deg)}}',
      '@keyframes kcFall{0%{opacity:1}100%{transform:translate(18%,22%) rotate(25deg);opacity:0}}',
      '@keyframes kcDrop{from{margin-top:-6%;opacity:0}to{margin-top:0;opacity:1}}',
      '@keyframes kcChop{0%{transform:translate(-50%,-50%)}50%{transform:translate(-50%,-25%) rotate(8deg)}100%{transform:translate(-50%,-50%)}}',
      '@keyframes kcTipIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
      '@keyframes kcSalt{from{transform:translateY(0);opacity:1}to{transform:translateY(calc(var(--u) * 9));opacity:0}}',
      '@keyframes kcGlow{from{opacity:.7}to{opacity:1}}',
      '@keyframes kcFl{from{transform:translate(-50%,-92%) rotate(var(--r,0deg)) scale(var(--s,1)) scaleY(.85) skewX(-5deg)}to{transform:translate(-50%,-92%) rotate(var(--r,0deg)) scale(var(--s,1)) scaleY(1.1) skewX(5deg)}}',
      '@keyframes kcSteam{0%{transform:translate(-50%,0) scale(.5);opacity:0}30%{opacity:.85}100%{transform:translate(-50%,-260%) scale(1.5);opacity:0}}',
      '@keyframes kcBoil{0%{transform:scale(.3);opacity:1}100%{transform:scale(1.4);opacity:0}}',
      '#kitchen-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#kitchen-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;color:#4a2d1c}',
      '#kitchen-menu h2{margin:0 0 4px}#kitchen-menu p{margin:0 0 12px;font-size:14px}#kitchen-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}'
    ].join('\n');
    function style() { if (document.getElementById('kitchen-css')) return; var s = document.createElement('style'); s.id = 'kitchen-css'; s.textContent = CSS; document.head.appendChild(s); }

    /** 做到第 d 步（d 步已打勾）時，廚房的樣子（中途離開再回來用） */
    function base(d) {
      var all = function (v) { var o = {}; NEED.forEach(function (id) { o[id] = v; }); return o; };
      return {
        got: d >= 1 ? all(true) : {}, washed: d >= 2 ? all(true) : {}, cut: d >= 3 ? all(true) : {}, inPot: d >= 4 ? all(true) : {},
        boardDirty: d >= 3, broth: d >= 4, salt: d >= 5, pepper: d >= 5, fire: 'off', heat: d >= 5 ? 1 : 0, cooked: d >= 5, scoops: d >= 6 ? 3 : 0, full: false, potDirty: d >= 6,
        clean: {}, toolsOut: false, hung: {}, inSink: null, onBoard: null, act: 0, marks: [], fell: false, bowls: false
      };
    }

    /**
     * 主程式：回傳 Promise<{done:true}>；中途按「離開」回傳 {done:false}
     * opt.cook：存檔裡的進度 {done: 已打勾幾步}；opt.onSave(st)：每打一個勾就存；opt.test：試玩；opt.exit：右上角有「離開」
     */
    function play(child, opt) {
      opt = opt || {};
      style();
      var saved = A.COOK.clean(opt.cook), cur = saved ? saved.done : 0, ready = false, S = base(cur);
      // 2026-12-11 第 95 格試營運：煮一鍋、盛兩碗（opt.bowls＝2；每碗 3 杓）
      // 2026-12-12 小小職人廚房幫手：opt.spare＝檯上放 4 個空碗，只盛客人點的 opt.bowls 碗（2～3，孩子自己數）
      var HANG = opt.mode === 'hang', SPARE = opt.spare > 0, NB = SPARE ? Math.max(1, Math.min(3, opt.bowls | 0)) : opt.bowls > 1 ? 2 : 1,
        BOWLS = SPARE ? [[78.5, 56, 13.5], [92, 56, 13.5], [79.5, 63.5, 15], [93, 63.5, 15]] : NB > 1 ? [[79, 58, 19], [92, 62, 17]] : [P.bowl];
      S.sc = BOWLS.map(function () { return S.scoops; });
      var el = document.createElement('div');
      el.id = 'kitchen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '小莉的料理教室');
      if (SPARE) el.setAttribute('data-need', NB);   // 給測試看：要盛幾碗
      el.innerHTML = '<div class="kc-top"><h2>' + h(opt.title || '🍲 料理教室') + '</h2><span class="kc-step" data-a="step"></span>' +
        (opt.exit ? '<button type="button" class="btn kc-exit" data-a="exit">離開</button>' : '') + '</div>' +
        '<div class="kc-stage" data-a="stage"></div>' +
        '<div class="kc-bench" data-a="bench"><div class="kc-tray" data-a="tray" aria-label="檯面"></div><p class="kc-tip" data-a="tip" aria-live="polite"></p></div>' +
        '<div class="kc-recipe" aria-label="食譜"><p><span>📖 做完一步，自己打勾</span><button type="button" class="kc-book hint" data-a="hint">💡 提示</button><button type="button" class="kc-book" data-a="book">📖 看食譜</button></p><div class="kc-steps" data-a="recipe"></div></div>';
      document.body.appendChild(el);
      var $ = function (s) { return el.querySelector(s); };
      var stage = $('[data-a=stage]'), tray = $('[data-a=tray]'), recipe = $('[data-a=recipe]');
      stage.innerHTML = '<div class="kc-cam"></div><div class="kc-ui"></div>';
      var cam = stage.firstChild, ui = stage.lastChild;
      var sceneName = '', timers = [], waitZone = null, onCheck = null, scrub = null, kit = null, panel = null;
      function setU() { el.style.setProperty('--u', (stage.clientWidth / 100) + 'px'); }
      setU(); window.addEventListener('resize', setU);
      ['zoom_sink', 'zoom_prep', 'zoom_stove'].forEach(function (n) { new Image().src = K + n + '.webp'; });   // 不在 SHELL：先下載，切過去才不會空白一下
      var popT = null;
      function tip(t, warn) {
        var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn);
        // 家長 12-10：檯面空的就寫在檯面上；檯面有東西時跳成畫面下緣的小泡泡（一般說明 2.5 秒、提醒 3 秒），按「💡 提示」再看一次
        p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
        clearTimeout(popT); popT = later(function () { p.classList.remove('pop'); }, warn ? 3000 : 2500);
      }
      function step(t) { $('[data-a=step]').textContent = t; }
      function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
      function shake(t) { if (t && t.animate) t.animate([{ marginLeft: '-6px' }, { marginLeft: '6px' }, { marginLeft: '0' }], { duration: 300 }); }

      // ---------- 食譜（下方 7 格，隨時看得到；做完才能勾） ----------
      var NOT_READY = [
        function () { return '還有食材沒拿出來，點「📖 看食譜」！'; },
        function () { return '還有食材沒洗乾淨，回到水槽洗一洗喔！'; },
        function () { return '還有食材沒切好，回到備料檯切一切！'; },
        function () { var m = NEED.filter(function (id) { return !S.inPot[id]; }).map(function (id) { return FOOD[id].name; }); return m.length ? '鍋子裡還少了' + m.join('、') + '，確認一下補上！' : '還沒加高湯喔！'; },
        function () { return S.heat < 1 ? '湯還沒煮好，耐心等一下下！' : !(S.salt && S.pepper) ? '還沒加鹽和胡椒調味喔！' : '湯煮好了，記得先把爐火關掉，再打勾喔！'; },
        function () { return SPARE ? '要盛 ' + NB + ' 碗，每碗 3 杓喔！' : NB > 1 ? '兩個湯碗都要盛 3 杓喔！' : '湯碗還沒盛好喔！'; },
        function () { return '還有工具沒洗好、沒放回原位喔！'; }
      ];
      // 2026-12-11 第 95 格餐廳：opt.show＝[從第幾步, 到第幾步]，食譜只列這一段（備料 1～3 步、試營運 4～6 步）
      var SHOW = opt.show || [0, RECIPE.length];
      recipe.style.gridTemplateColumns = 'repeat(' + (SHOW[1] - SHOW[0]) + ',1fr)';
      function drawRecipe() {
        recipe.innerHTML = RECIPE.map(function (r, i) {
          if (i < SHOW[0] || i >= SHOW[1]) return '';
          var c = i < cur ? ' done' : i === cur ? ' now' + (ready ? ' ready' : '') : '';
          return '<button type="button" class="kc-ck' + c + '" data-ck="' + i + '" aria-label="第 ' + (i + 1) + ' 步 ' + r.name + (i < cur ? '（已打勾）' : '') + '"><i>' + r.icon + '</i>' + r.name + '<u>' + (i < cur ? '✔' : '') + '</u></button>';
        }).join('');
      }
      recipe.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ck]'); if (!b) return;
        var i = +b.getAttribute('data-ck');
        if (i < cur) { tip('「' + RECIPE[i].name + '」已經打勾了。'); return; }
        if (i > cur) { tip('先做第 ' + (cur + 1) + ' 步「' + RECIPE[cur].name + '」喔！', true); shake(b); return; }
        if (!ready || !onCheck) { tip(NOT_READY[i](), true); shake(b); return; }
        var f = onCheck; onCheck = null; f();
      });
      // 完整食譜卡：食材（拿到的打勾）＋ 7 個步驟（做到哪裡）
      function openBook(onClose) {
        if (el.querySelector('.kc-rb')) return;
        $('[data-a=book]').classList.remove('want');
        var d = document.createElement('div');
        d.className = 'kc-rb'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '食譜');
        d.innerHTML = '<div><h3>📖 土島田園蔬菜湯</h3><h4>要用的食材（3 樣）</h4><div class="kc-ing">' +
          NEED.map(function (id) { return '<span>' + im(raw(id)) + FOOD[id].name + (S.got[id] ? '<b>✔</b>' : '') + '</span>'; }).join('') +
          '</div><p class="kc-sea">調味：' + ['broth', 'salt', 'pepper'].map(function (id) { return im(SEA[id].src) + SEA[id].name; }).join('、') + '</p><h4>做法</h4><ol>' +
          RECIPE.map(function (r, i) { return '<li class="' + (i < cur ? 'done' : i === cur ? 'now' : '') + '">' + r.icon + ' ' + r.name + (r.note ? '<small>（' + r.note + '）</small>' : '') + (i < cur ? ' ✔' : i === cur ? '　← 現在' : '') + '</li>'; }).join('') +
          '</ol><button type="button" class="btn primary" data-a="bookx">看好了</button></div>';
        d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-a=bookx]')) { d.remove(); if (typeof onClose === 'function') onClose(); } });
        el.appendChild(d);
      }
      $('[data-a=book]').addEventListener('click', function () { openBook(); });
      // 💡 提示：把現在的說明再跳一次（檯面空的時候說明本來就在檯面上，就閃一下）
      $('[data-a=hint]').addEventListener('click', function () { var p = $('[data-a=tip]'); tip(p.textContent, p.classList.contains('warn')); if (p.animate) p.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 400 }); });
      function waitCheck() {
        ready = true; drawRecipe();
        tip('做好了！替「' + RECIPE[cur].name + '」打勾！');
        return new Promise(function (r) {
          onCheck = function () {
            ready = false; cur++; drawRecipe();
            if (opt.onSave && cur < STEPS.length) opt.onSave({ done: cur });
            tip('打勾了！（' + (cur - SHOW[0]) + '／' + (SHOW[1] - SHOW[0]) + '）'); r();
          };
        });
      }

      // ---------- 場景：總覽 bg 或三張特寫（sink／prep／stove） ----------
      function scene(n) {
        sceneName = n;
        cam.style.backgroundImage = 'url(' + K + (n === 'bg' ? 'kitchen_bg' : 'zoom_' + n) + '.webp)';
        stage.setAttribute('aria-label', n === 'bg' ? '廚房' : ZN[n]);
        draw();
      }
      function bowlHtml(p, n, fresh) {
        if (!n) return '<div class="kc-bowl" data-t-bowl style="' + at(p) + '">' + im(K + 'bowl_empty.webp') + '</div>';
        n = Math.min(3, n);
        var bits = [];
        SOUP.slice(0, n).forEach(function (g, k) { g.forEach(function (b) { bits.push({ b: b, fresh: k === n - 1 && fresh }); }); });
        bits.sort(function (a, b) { return a.b[3] - b.b[3]; });   // 後面的先畫，前面的疊在上面
        return '<div class="kc-bowl" data-t-bowl style="' + at(p) + '">' + im(K + 'bowl_broth.webp') + '<div class="kc-soup">' +
          bits.map(function (o) { return bitHtml(o.b, o.fresh); }).join('') + '</div></div>';
      }
      function bitHtml(b, fresh) {
        var m = BITS[b[0]], r = m.r[b[1] % m.r.length], wPct = m.s * r[1] / 640;
        return '<i class="kc-bit' + (fresh ? ' new' : '') + '" data-bit="' + b[0] + '" style="left:' + (50 + (b[2] - 50) * 0.8) + '%;top:' + (45 + (b[3] - 45) * 0.8) + '%;width:' + wPct + '%;aspect-ratio:' + r[1] + '/' + r[2] +
          ';background-image:url(' + K + b[0] + '_bits.webp);background-size:' + (m.w / r[1] * 100) + '% ' + (m.h / r[2] * 100) + '%;background-position:' + (m.w > r[1] ? r[0] / (m.w - r[1]) * 100 : 0) + '% 0;rotate:' + b[4] + 'deg"></i>';
      }
      /** 砧板上的食材：照 BOARD 的順序，畫出切掉的部分、削好皮的條紋、切開的段落和目前要做的虛線 */
      function boardHtml(id) {
        var B = BOARD[id], acts = B.acts, cx = P.onBoard[0], cy = P.onBoard[1], w = B.w, hk = w * 1080 / 1350;   // hk：方框高（場景高 %）
        if (S.act >= acts.length) return '<div class="kc-o new" style="' + at([cx, cy, 21]) + '">' + im(K + FOOD[id].cut + '.webp') + '</div>' + pileHtml(B, 1);
        var a = acts[S.act], idx = function (k) { for (var i = 0; i < acts.length; i++) if (acts[i].k === k) return i; return -1; };
        var ti = idx('trim'), pi = idx('peel'), ci = idx('cut');
        var trimmed = ti >= 0 && S.act > ti, trimX = ti >= 0 ? acts[ti].x[0] : 1.5;
        var bands = []; if (pi >= 0) for (var b = 0; b < acts[pi].n; b++) bands.push(S.act > pi || (S.act === pi && S.marks[b]));
        var cutsDone = ci >= 0 && S.act === ci ? acts[ci].x.filter(function (x, i) { return S.marks[i]; }) : [];
        var rot = function (src) { return '<div class="kc-rot" style="transform:rotate(' + B.rot + 'deg)">' + im(src) + '</div>'; };
        var poly = function (l, r, t, b) { return 'clip-path:polygon(' + l + '% ' + t + '%,' + r + '% ' + t + '%,' + r + '% ' + b + '%,' + l + '% ' + b + '%)'; };
        var body = rot(raw(id)) + bands.map(function (on, k) {
          if (!on) return '';
          var n = bands.length, y0 = B.y[0] + (B.y[1] - B.y[0]) * k / n, y1 = B.y[0] + (B.y[1] - B.y[0]) * (k + 1) / n;
          return '<div class="kc-band" style="' + poly(-50, 150, k ? y0 * 100 : -50, k === n - 1 ? 150 : y1 * 100) + '">' + rot(K + B.peeled + '.webp') + '</div>';
        }).join('');
        var edges = [-.5].concat(cutsDone.slice().sort(function (p, q) { return p - q; }), [trimmed ? trimX : 1.5]), segs = edges.length - 1, o = '';
        for (var i = 0; i < segs; i++) o += '<div class="kc-seg" style="' + poly(edges[i] * 100, edges[i + 1] * 100, -50, 150) + ';transform:translateX(' + ((i - (segs - 1) / 2) * 4) + '%)">' + body + '</div>';
        if (trimmed && S.fell) o += '<div class="kc-seg fall" style="' + poly(trimX * 100, 150, -50, 150) + '">' + rot(raw(id)) + '</div>';
        S.fell = false;
        o = '<div class="kc-veg" data-veg="' + id + '" style="left:' + cx + '%;top:' + cy + '%;width:' + w + '%">' + o + '</div>';
        var X = function (x) { return cx + (x - .5) * w; }, Y = function (y) { return cy + (y - .5) * hk; };
        if (a.k === 'peel') {
          var n = a.n;
          for (var k = 0; k < n; k++) if (!S.marks[k]) {
            var yc = B.y[0] + (B.y[1] - B.y[0]) * (k + .5) / n;
            o += '<button type="button" class="kc-peel" data-peel="' + k + '" data-act="' + S.act + '" style="left:' + X(a.x[0]) + '%;width:' + (a.x[1] - a.x[0]) * w + '%;top:' + Y(yc) + '%;height:' + (B.y[1] - B.y[0]) / n * hk + '%" aria-label="削皮第 ' + (k + 1) + ' 條虛線"></button>';
          }
        } else {
          a.x.forEach(function (x, k) {
            if (S.marks[k]) return;
            o += '<button type="button" class="kc-cut" data-cut="' + k + '" data-act="' + S.act + '" style="left:' + X(x) + '%;top:' + Y(B.y[0] - .04) + '%;height:' + (B.y[1] - B.y[0] + .08) * hk + '%" aria-label="' + (a.k === 'trim' ? '切掉' : '第 ' + (k + 1) + ' 刀') + '的虛線"></button>';
          });
        }
        return o + pileHtml(B, pi >= 0 ? bands.filter(Boolean).length / bands.length : 0);
      }
      function pileHtml(B, f) { return B.peel && f ? '<div class="kc-pile" style="' + at(P.peelPile) + ';opacity:' + Math.max(.35, f) + '">' + im(K + B.peel + '.webp') + '</div>' : ''; }
      /** 鏡頭：[中心 x, 中心 y, 放大倍數]（場景 %）。切菜拉近砧板；下鍋、煮湯拉近湯鍋；盛湯往右移讓鍋和碗都看得到；其他維持原本大小 */
      function camAt() {
        if (sceneName === 'prep' && !S.toolsOut) return [57, 57, 1.45];
        if (sceneName === 'prep') return [50, 28, 1.5];   // 工具歸位：拉近掛勾
        if (sceneName === 'stove' && cur < 5) return [42, 54, 1.8];
        if (sceneName === 'stove' && cur === 5) return NB > 1 || SPARE ? [66, 60, 1.25] : [62, 62, 1.35];
        return [50, 50, 1];
      }
      function draw() {
        var o = '', u = '';
        if (sceneName === 'bg') {
          o += ZONES.map(function (z) { var b = z.box; return '<button type="button" class="kc-zone" data-zone="' + z.id + '" style="left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + '%;height:' + b[3] + '%" aria-label="' + z.name + '"></button>'; }).join('');
          if (S.bowls) o += P.table.map(function (p) { return bowlHtml([p[0], p[1], 9], 3).replace('class="kc-bowl"', 'class="kc-bowl kc-o new"'); }).join('');
        } else if (sceneName === 'sink') {
          o += '<button type="button" class="kc-t" data-t="sink" style="left:' + P.sinkT[0] + '%;top:' + P.sinkT[1] + '%;width:' + P.sinkT[2] + '%;height:' + P.sinkT[3] + '%" aria-label="水槽"></button>';
          if (!(hold && hold.kind === 'sponge')) o += im(K + 'sponge.webp', 'kc-sponge', 'left:' + P.sponge[0] + '%;top:' + P.sponge[1] + '%');
          if (S.inSink === 'pot' || S.inSink === 'board') { if (!hold) o += '<button type="button" class="kc-t sponge want" data-t="sponge" style="left:' + P.sponge[0] + '%;top:' + P.sponge[1] + '%;width:17%;height:12%" aria-label="菜瓜布"></button>'; }
          if (S.inSink) {
            var tool = S.inSink === 'pot' || S.inSink === 'board';
            // 家長 12-10：洗鍋子、砧板刷完才換成乾淨的鍋子／砧板（刷的過程保持髒的）
            var cln = S.inSink === 'pot' ? 'soup_pot' : 'cutting_board';
            o += '<div class="kc-o' + (S.toolDone ? '' : ' new') + '" data-in="sink" style="' + at(tool ? P.sinkTool : P.sinkIn) + '">' +
              (tool ? im(K + cln + '.webp') + (S.toolDone ? '<b class="kc-shine">✨</b>' : im(K + cln + '_dirty.webp', 'kc-dirt')) : im(raw(S.inSink))) + '</div><i class="kc-water"></i>';
          }
        } else if (sceneName === 'prep') {
          if (!S.toolsOut) {
            o += '<div class="kc-o" style="' + at(P.board) + '">' + im(K + (S.boardDirty ? 'cutting_board_dirty' : 'cutting_board') + '.webp') + '</div>';
            o += '<button type="button" class="kc-t" data-t="board" style="left:' + P.board[0] + '%;top:' + P.board[1] + '%;width:' + (P.board[2] * 0.8) + '%;height:' + (P.board[2] * 0.5) + '%" aria-label="砧板"></button>';
            if (S.onBoard) o += boardHtml(S.onBoard);
            var nowAct = S.onBoard && BOARD[S.onBoard].acts[S.act];
            var tool = nowAct && nowAct.k === 'peel' ? 'peeler' : 'knife';
            if (!(hold && hold.kind === tool)) {
              o += im(K + tool + '.webp', 'kc-knife', 'left:' + P.knife[0] + '%;top:' + P.knife[1] + '%');
              if (nowAct) o += '<button type="button" class="kc-t sponge want" data-t="knife" style="left:' + P.knife[0] + '%;top:' + P.knife[1] + '%;width:20%;height:13%" aria-label="' + KT[tool] + '"></button>';
            }
          } else {
            Object.keys(P.slot).forEach(function (id) {   // 工具的家：影子（呼應工具影子板），放回去就變成真的
              var p = P.slot[id], src = K + (id === 'board' ? 'cutting_board' : id) + '.webp';
              o += '<div class="kc-hang' + (S.hung[id] ? ' new' : '') + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%;transform-origin:' + (p[3] * 100) + '% ' + (p[4] * 100) + '%;transform:translate(-' + (p[3] * 100) + '%,-' + (p[4] * 100) + '%) rotate(' + p[5] + 'deg)">' + im(src, S.hung[id] ? '' : 'kc-shadow') + '</div>';
              if (!S.hung[id]) o += '<button type="button" class="kc-t" data-t="slot" data-slot="' + id + '" style="left:' + p[0] + '%;top:' + (p[1] + p[6] / 2 - 1) + '%;width:' + p[7] + '%;height:' + (p[6] + 4) + '%" aria-label="' + TOOL[id] + '的影子"></button>';
            });
          }
        } else if (sceneName === 'stove') {
          var potSrc = S.potDirty ? 'soup_pot_dirty' : S.cooked || S.fire === 'on' ? 'soup_pot_cooking' : 'soup_pot';
          if (S.fire === 'on') o += '<i class="kc-glow"></i>';
          var inPot = potSrc === 'soup_pot' ? NEED.filter(function (id) { return S.inPot[id]; }).map(function (id) { var k = NEED.indexOf(id); return '<div class="kc-pf' + (S.newPot === id ? ' new' : '') + '" style="left:' + P.potIn[k][0] + '%;top:' + P.potIn[k][1] + '%">' + im(K + FOOD[id].cut + '.webp') + '</div>'; }).join('') : '';
          S.newPot = null;
          o += '<div class="kc-o kc-pot" style="' + at(P.pot) + '">' + im(K + potSrc + '.webp') + (inPot || S.broth && potSrc === 'soup_pot' ? '<div class="kc-potin">' + (S.broth ? '<i class="kc-brothin"></i>' : '') + inPot + '</div>' : '') + '</div>';
          if (S.fire === 'on') o += '<div class="kc-fire">' + FLAMES + '</div>';
          o += '<button type="button" class="kc-t" data-t="pot" style="left:' + P.pot[0] + '%;top:' + P.pot[1] + '%;width:30%;height:22%" aria-label="湯鍋"></button>';
          o += '<button type="button" class="kc-t' + (cur === 4 && (S.fire === 'off' && S.heat < 1 || S.fire === 'on' && S.heat >= 1 && S.salt && S.pepper) ? ' want' : '') + '" data-t="knob" style="left:' + P.knob[0] + '%;top:' + P.knob[1] + '%;width:' + P.knob[2] + '%;height:' + P.knob[3] + '%" aria-label="爐火旋鈕">' + '</button>';
          if (S.fire === 'on') {
            u += '<div class="kc-bar"><i style="width:' + Math.round(S.heat * 100) + '%"></i><span>' + (S.heat >= 1 ? '煮好了！' : '咕嘟咕嘟…') + '</span></div>';
            o += [36, 41, 46].map(function (x, k) { return '<i class="kc-steam" style="left:' + x + '%;top:42%;animation-delay:' + (k * 0.7) + 's"></i>'; }).join('');
            o += [38, 44, 41].map(function (x, k) { return '<i class="kc-boil" style="left:' + x + '%;top:' + (49.5 + k * .6) + '%;animation-delay:' + (k * 0.25) + 's"></i>'; }).join('');
          }
          if (cur >= 5) BOWLS.forEach(function (bp, k) {
            o += bowlHtml(bp, S.sc[k], S.newScoop === k + 1);
            o += '<button type="button" class="kc-t" data-t="bowl" data-bowl="' + k + '" style="left:' + bp[0] + '%;top:' + bp[1] + '%;width:' + (bp[2] * 0.9) + '%;height:' + (bp[2] * 0.6) + '%" aria-label="湯碗' + (NB > 1 || SPARE ? (k + 1) : '') + '"></button>';
          });
          if (cur >= 5) S.newScoop = false;
        }
        cam.innerHTML = o; ui.innerHTML = u + (panel ? panelHtml() : '');
        if (hold) cam.appendChild(hold.el);
        var c = camAt(), z = c[2], L = Math.min(Math.max(c[0] - 50 / z, 0), 100 - 100 / z), T = Math.min(Math.max(c[1] - 50 / z, 0), 100 - 100 / z);
        // 換場景（背景圖換了）鏡頭直接到位；同一個場景裡才平滑移動
        var jump = cam.getAttribute('data-scene') !== sceneName; cam.setAttribute('data-scene', sceneName);
        if (jump) cam.style.transition = 'none';
        cam.style.transform = z === 1 ? '' : 'translate(' + (-L * z).toFixed(2) + '%,' + (-T * z).toFixed(2) + '%) scale(' + z + ')';
        if (jump) { void cam.offsetWidth; cam.style.transition = ''; }
      }
      function want(ids) { stage.querySelectorAll('.kc-zone').forEach(function (z) { z.classList.toggle('pickme', !!ids && ids.indexOf(z.getAttribute('data-zone')) >= 0); }); }
      /** 先回到總覽，讓孩子自己點那個地方（學會東西在廚房的哪裡）；已經在那裡就不用 */
      function goTo(z, say) {
        if (sceneName === z) return Promise.resolve();
        scene('bg'); want([z]); tip(say);
        return new Promise(function (r) {
          waitZone = function (id) {
            if (id !== z) { tip('這裡是' + ZN[id] + '。現在要去' + ZN[z] + '喔！', true); return; }
            waitZone = null; scene(z); r();
          };
        });
      }
      stage.addEventListener('click', function (e) {
        var z = e.target.closest('.kc-zone');
        if (z && waitZone) waitZone(z.getAttribute('data-zone'));
      });

      // ---------- 檯面（下方托盤）：現在拿得到的食材、工具 ----------
      function ti(id, src, label, can, mark) {
        return '<button type="button" class="kc-ti' + (can ? '' : ' off') + '"' + (can ? ' data-drag="' + id + '"' : '') + ' aria-label="' + label + '">' + im(src) + label + (mark ? '<b>' + mark + '</b>' : '') + '</button>';
      }
      function drawTray() {
        var o = '';
        if (HANG) o = ['board', 'knife', 'ladle'].filter(function (id) { return !S.hung[id]; }).map(function (id) { return ti(id, K + (id === 'board' ? 'cutting_board' : id) + '.webp', TOOL[id], true); }).join('') || '<span>工具都回家了！</span>';
        else if (cur === 0) o = NEED.filter(function (id) { return S.got[id]; }).map(function (id) { return ti(id, raw(id), FOOD[id].name, false); }).join('') || '<span>拿出來的食材會放在檯面上</span>';
        else if (cur === 1) o = NEED.filter(function (id) { return S.inSink !== id; }).map(function (id) { return ti(id, raw(id), FOOD[id].name, !S.washed[id], S.washed[id] ? '✨' : ''); }).join('');
        else if (cur === 2) o = NEED.filter(function (id) { return S.onBoard !== id; }).map(function (id) { return S.cut[id] ? ti(id, K + FOOD[id].cut + '.webp', FOOD[id].name, false, '✔') : ti(id, raw(id), FOOD[id].name, true, '✨'); }).join('');
        else if (cur === 3) o = NEED.filter(function (id) { return !S.inPot[id]; }).map(function (id) { return ti(id, K + FOOD[id].cut + '.webp', FOOD[id].name, true); }).join('') || (S.broth ? '<span>都放進鍋子了！</span>' : ti('broth', SEA.broth.src, '高湯', true));
        else if (cur === 4 && S.heat >= 1 && !(S.salt && S.pepper)) o = ['salt', 'pepper', 'sugar'].map(function (id) { return ti(id, SEA[id].src, SEA[id].name, !S[id], S[id] ? '✔' : ''); }).join('');
        else if (cur === 4) o = '<span>' + (S.fire === 'on' ? (S.heat >= 1 ? '🍲 湯煮好了！' : '🔥 爐火煮湯中，等一下下…') : S.heat >= 1 ? '🍲 湯煮好了，爐火關好了。' : '鍋子裡有紅蘿蔔、馬鈴薯、番茄') + '</span>';
        else if (cur === 5) o = S.scoops < 3 * NB ? ti('ladle', K + 'ladle.webp', S.full ? '湯杓（滿）' : '湯杓', true, S.full ? '🍲' : '') : '<span>湯盛好了！</span>';
        else if (cur === 6 && !S.toolsOut) o = ['pot', 'board'].filter(function (id) { return S.inSink !== id; }).map(function (id) { return ti(id, K + (id === 'pot' ? (S.clean.pot ? 'soup_pot' : 'soup_pot_dirty') : (S.clean.board ? 'cutting_board' : 'cutting_board_dirty')) + '.webp', TOOL[id], !S.clean[id], S.clean[id] ? '✨' : ''); }).join('');
        else if (cur === 6) o = ['board', 'knife', 'ladle'].filter(function (id) { return !S.hung[id]; }).map(function (id) { return ti(id, K + (id === 'board' ? 'cutting_board' : id) + '.webp', TOOL[id], true); }).join('') || '<span>工具都回家了！</span>';
        else o = '<span>🍲 蔬菜湯完成了！</span>';
        tray.innerHTML = o;
        $('[data-a=bench]').classList.toggle('has', !!tray.querySelector('.kc-ti'));
      }

      /**
       * 共用拖放：從檯面拖到場景上的目標，或點一下、再點目標（和超市一樣）
       * o.targets()：目標元素；o.drop(id, 目標)；o.pickTip(id)：點選後的提示
       */
      var picked = null;
      function dnd(o) {
        var drag = null;
        function can(on) { o.targets().forEach(function (t) { t.classList.toggle('can', on); }); }
        function setPick(id) { picked = id; tray.querySelectorAll('[data-drag]').forEach(function (b) { b.classList.toggle('pick', b.getAttribute('data-drag') === id); }); can(!!id); }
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
          var b = e.target.closest('[data-drag]'); if (!b) return;
          drag = { id: b.getAttribute('data-drag'), x: e.clientX, y: e.clientY, moved: false, float: null, src: b.querySelector('img').getAttribute('src') };
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* 不支援就算了 */ }
        }
        function move(e) {
          if (!drag) return;
          if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
          if (!drag.moved) { drag.moved = true; setPick(null); can(true); drag.float = document.createElement('div'); drag.float.className = 'kc-float'; drag.float.innerHTML = im(drag.src); el.appendChild(drag.float); }
          drag.float.style.left = e.clientX + 'px'; drag.float.style.top = e.clientY + 'px';
          hot(hit(e.clientX, e.clientY));
        }
        function up(e) {
          if (!drag) return;
          var d = drag; drag = null; hot(null); can(false);
          if (d.float) d.float.remove();
          if (!d.moved) { setPick(picked === d.id ? null : d.id); if (picked && o.pickTip) tip(o.pickTip(d.id)); return; }
          if (e.type === 'pointercancel') return;
          o.drop(d.id, hit(e.clientX, e.clientY));
        }
        function click(e) {
          if (!picked || e.target.closest('[data-drag]')) return;
          var t = null, list = o.targets();
          for (var n = e.target; n && n !== el; n = n.parentNode) if (list.indexOf(n) >= 0) { t = n; break; }
          if (!t) return;
          var id = picked; setPick(null); o.drop(id, t);
        }
        tray.addEventListener('pointerdown', down); tray.addEventListener('pointermove', move);
        tray.addEventListener('pointerup', up); tray.addEventListener('pointercancel', up);
        el.addEventListener('click', click);
        return { off: function () { tray.removeEventListener('pointerdown', down); tray.removeEventListener('pointermove', move); tray.removeEventListener('pointerup', up); tray.removeEventListener('pointercancel', up); el.removeEventListener('click', click); setPick(null); } };
      }
      function tg(sel) { return function () { return [].slice.call(stage.querySelectorAll(sel)); }; }

      /**
       * 拿在手上的工具（湯杓、菜瓜布）：點一下拿起來，之後在場景上按住移動，它就跟著手指走；放開手就停在原地。
       * kind：ladle／sponge；ax、ay＝手指在圖上的位置（0～1）；hx、hy＝工具作用的點（湯杓的杓子、菜瓜布中間）；w＝圖寬（場景 %）
       * o.at(手指 x, y, 作用點 x, y, 是不是剛按下)：每次移動都會呼叫
       */
      var hold = null;
      function holdStart(kind, o) {
        holdDrop();
        var d = document.createElement('div'); d.className = 'kc-hold ' + kind; d.setAttribute('data-hold', kind);
        d.style.width = o.w + '%'; d.innerHTML = im(K + kind + '.webp') + (kind === 'ladle' ? '<i class="kc-lsoup"></i>' : '');
        hold = Object.assign({ kind: kind, el: d, down: false }, o);
        d.style.left = (o.x0 - o.ax * o.w) + '%'; d.style.top = (o.y0 - o.ay * o.w * 0.8) + '%';
        cam.appendChild(d);
      }
      function holdMove(x, y, first) {
        if (!hold) return;
        var r = cam.getBoundingClientRect(), px = (x - r.left) / r.width * 100, py = (y - r.top) / r.height * 100;
        hold.el.style.left = (px - hold.ax * hold.w) + '%'; hold.el.style.top = (py - hold.ay * hold.w * 0.8) + '%';
        var b = hold.el.getBoundingClientRect();
        hold.at(x, y, b.left + hold.hx * b.width, b.top + hold.hy * b.height, first);
      }
      function holdDrop() { if (hold) { hold.el.remove(); hold = null; } }
      function inRect(t, x, y) { if (!t) return false; var r = t.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
      el.addEventListener('pointerdown', function (e) {
        // 點刀子／菜瓜布時，那個按鈕已經被 draw() 換掉（不在畫面上了），也算按在場景裡
        if (!hold || e.target.isConnected && !stage.contains(e.target)) return;
        hold.down = true; holdMove(e.clientX, e.clientY, true);
        // 家長 12-10：點刀子後同一根手指直接拖也要跟著走（把這根手指抓到外層，按鈕換掉也收得到）
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
      });
      el.addEventListener('pointermove', function (e) { if (hold && hold.down) holdMove(e.clientX, e.clientY, false); });
      el.addEventListener('pointerup', function () { if (hold) hold.down = false; });
      el.addEventListener('pointercancel', function () { if (hold) hold.down = false; });

      /** 搓洗：在目標上左右滑（滑過約半個水槽算一下）或點一下算一下，n 下就洗好；冒泡泡 */
      var SCRUB = 5;
      function bubble(x, y) {
        var r = stage.getBoundingClientRect(), b = document.createElement('i'); b.className = 'kc-bub';
        b.style.left = ((x - r.left) / r.width * 100) + '%'; b.style.top = ((y - r.top) / r.height * 100) + '%';
        stage.appendChild(b); later(function () { b.remove(); }, 950);
      }
      function startScrub(sel, done, tool) {   // tool：要拿菜瓜布刷（洗鍋子、砧板）
        scrub = { sel: sel, n: 0, acc: 0, down: null, done: done, tool: !!tool };
      }
      function scrubAdd(x, y) {
        if (!scrub) return;
        scrub.n++; bubble(x, y); bubble(x + 12, y - 6);
        var sp = stage.querySelector('.kc-sponge');
        if (sp && (S.inSink === 'pot' || S.inSink === 'board')) { var r = stage.getBoundingClientRect(); sp.style.left = ((x - r.left) / r.width * 100) + '%'; sp.style.top = ((y - r.top) / r.height * 100) + '%'; }
        if (scrub.n < SCRUB) { tip('洗洗洗……（' + scrub.n + '／' + SCRUB + '）'); return; }
        var f = scrub.done; scrub = null; f();
      }
      function spongeAt(x, y, hx, hy, first) {
        var t = scrub && stage.querySelector(scrub.sel); if (!t) return;
        var r = t.getBoundingClientRect(), on = hx >= r.left && hx <= r.right && hy >= r.top - r.height * 0.6 && hy <= r.bottom;
        if (!on) { hold.px = null; return; }
        if (first) { hold.px = [x, y]; scrubAdd(hx, hy); return; }
        if (hold.px) { scrub.acc += Math.hypot(x - hold.px[0], y - hold.px[1]); }
        hold.px = [x, y];
        if (scrub && scrub.acc > r.width * 0.45) { scrub.acc = 0; scrubAdd(hx, hy); }
      }
      function inScrub(e) { var t = scrub && stage.querySelector(scrub.sel); if (!t) return false; var r = t.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - r.height * 0.6 && e.clientY <= r.bottom; }
      stage.addEventListener('pointerdown', function (e) {
        if (scrub && scrub.tool) {
          if (!hold && e.target.closest('[data-t=sponge]')) { holdStart('sponge', { w: 15, ax: 0.5, ay: 0.5, hx: 0.5, hy: 0.5, x0: P.sponge[0], y0: P.sponge[1], at: spongeAt }); draw(); tip('拿起菜瓜布了！在' + TOOL[S.inSink] + '上刷一刷！'); }
          else if (!hold && inScrub(e)) tip('先點菜瓜布，拿起來刷！', true);
        } else if (scrub && !picked && inScrub(e)) { scrub.down = { x: e.clientX }; scrub.moved = false; }
        if (!hold && e.target.closest('[data-t=knife]')) { pickKnife(); return; }
        if (!hold && e.target.closest('[data-cut],[data-peel]')) { var t0 = toolFor(); if (t0) tip('先點' + KT[t0] + '，拿起來再沿虛線' + (t0 === 'peeler' ? '削' : '切') + '！', true); }
      });
      stage.addEventListener('pointermove', function (e) {
        if (scrub && scrub.down) {
          var dx = Math.abs(e.clientX - scrub.down.x); scrub.down.x = e.clientX; scrub.acc += dx;
          var t = stage.querySelector(scrub.sel), w = t ? t.getBoundingClientRect().width * 0.45 : 80;
          if (scrub.acc > w) { scrub.acc = 0; scrub.moved = true; scrubAdd(e.clientX, e.clientY); }
        }
      });
      stage.addEventListener('pointerup', function () { if (scrub) scrub.down = null; cutRun = null; });
      stage.addEventListener('click', function (e) {
        if (scrub && scrub.tool) return;
        if (scrub && !picked && inScrub(e)) { if (scrub.moved) { scrub.moved = false; return; } scrubAdd(e.clientX, e.clientY); return; }
      });

      // ================= 7 步 =================
      // 1 確認食材：打開冰箱、食材櫃，點食材拿到檯面；拿到用不到的（雞蛋、牛奶）→ 提示看食譜
      function panelHtml() {
        var ids = SHELF[panel];
        return '<div class="kc-panel ' + panel + '" role="dialog" aria-label="' + ZN[panel] + '"><h3>' + (panel === 'fridge' ? '🧊 冰箱' : '🧺 食材櫃') + '</h3><div class="kc-shelf">' +
          ids.map(function (id) { var nm = FOOD[id] ? FOOD[id].name : EXTRA[id]; return '<button type="button" data-food="' + id + '"' + (S.got[id] ? ' class="gone"' : '') + ' aria-label="' + nm + '">' + im(raw(id)) + nm + '</button>'; }).join('') +
          '</div><button type="button" class="btn" data-a="shut">關上' + ZN[panel] + '</button></div>';
      }
      function stepPick() {
        scene('bg');
        // 家長 12-18：小莉和萊莫說完，先跳出食譜讓孩子看要拿什麼；關掉後提示「📖 看食譜」可以再打開
        return new Promise(function (r) { openBook(r); }).then(function () {
        want(['fridge', 'pantry']);
        var bk = $('[data-a=book]'); bk.classList.add('want'); later(function () { bk.classList.remove('want'); }, 2600);
        tip('食譜忘記了，點下面的「📖 看食譜」可以再看一次！現在打開冰箱和食材櫃，拿出食譜上的 3 樣食材。');
        return new Promise(function (resolve) {
          waitZone = function (z) {
            if (z !== 'fridge' && z !== 'pantry') { tip('這裡是' + ZN[z] + '。食材放在冰箱和食材櫃喔！', true); return; }
            panel = z; draw(); want(['fridge', 'pantry']); tip('點食材，把它拿到檯面上。');
          };
          function onPanel(e) {
            var b = e.target.closest('[data-food]');
            if (b) {
              var id = b.getAttribute('data-food');
              if (EXTRA[id]) { tip('食譜上沒有' + EXTRA[id] + '喔！點「📖 看食譜」看看。', true); shake(b); $('[data-a=book]').classList.add('want'); return; }
              if (S.got[id]) return;
              S.got[id] = true; draw(); drawTray();
              var n = NEED.filter(function (k) { return S.got[k]; }).length;
              if (n < 3) { tip('拿出' + FOOD[id].name + '了！（' + n + '／3）'); return; }
              stage.removeEventListener('click', onPanel); waitZone = null;
              later(function () { panel = null; draw(); want(null); resolve(); }, 600);
              return;
            }
            if (e.target.closest('[data-a=shut]')) { panel = null; draw(); want(['fridge', 'pantry']); tip('還有食材在' + (S.got.potato ? '冰箱' : '食材櫃') + '裡喔！'); }
          }
          stage.addEventListener('click', onPanel);
        });
        });
      }
      // 2 清洗：拖到水槽，左右滑（或一直點）冒泡泡，洗好出現 ✨
      function stepWash() {
        return talkSeq([L(XLs('cook'), '食材要先洗乾淨。去水槽吧！')])
          .then(function () { return goTo('sink', '點一下水槽。'); })
          .then(function () {
            tip('把食材拖進水槽。'); drawTray();
            return new Promise(function (resolve) {
              kit = dnd({
                targets: tg('[data-t=sink]'), pickTip: function (id) { return '好，現在點水槽。'; },
                drop: function (id, t) {
                  if (!t) return;
                  if (S.inSink) { tip('一次洗一樣，先洗好' + FOOD[S.inSink].name + '！', true); return; }
                  S.inSink = id; draw(); drawTray();
                  tip('在' + FOOD[id].name + '上左右滑，用手搓洗！');
                  startScrub('[data-t=sink]', function () {
                    S.washed[id] = true; S.inSink = null; draw(); drawTray();
                    var n = NEED.filter(function (k) { return S.washed[k]; }).length;
                    if (n < 3) { tip(FOOD[id].name + '洗乾淨了！✨（' + n + '／3）'); return; }
                    kit.off(); resolve();
                  });
                }
              });
            });
          });
      }
      // 3 切菜：放上砧板，沿虛線往下滑 3 刀（或點虛線），換成切好的圖
      /** 現在這個動作要說的話 */
      function actTip(id) {
        var a = BOARD[id].acts[S.act];
        var has = hold && hold.kind === (a.k === 'peel' ? 'peeler' : 'knife');
        if (a.k === 'trim') return a.say + (has ? '！刀子沿虛線往下切。' : '！點菜刀拿起來。');
        if (a.k === 'peel') return has ? '削皮刀沿黃色虛線往旁邊滑，削 ' + a.n + ' 條！' : '要削皮了！點削皮刀拿起來。';
        return has ? '刀子沿虛線往下切，切 ' + a.x.length + ' 刀！' : '點菜刀拿起來，切 ' + a.x.length + ' 刀！';
      }
      // 砧板上的一刀（kind：cut＝切／trim＝切掉葉子蒂頭；peel＝削一條皮）；做完一個動作換下一個，全部做完換成切好的圖
      function boardAct(kind, i) {
        var id = S.onBoard; if (!id) return;
        var B = BOARD[id], a = B.acts[S.act];
        if (!a || S.marks[i] || (kind === 'peel') !== (a.k === 'peel')) return;
        S.marks[i] = true;   // 家長 12-09：切菜時砧板保持乾淨，3 樣都切完才變髒（第 7 步再洗）
        var n = S.marks.filter(Boolean).length, all = a.k === 'peel' ? a.n : a.x.length, kn = stage.querySelector('.kc-knife'), w = B.w;
        if (kn) {
          var cls = a.k === 'peel' ? 'swipe' : 'chop';
          kn.style.left = (a.k === 'peel' ? P.onBoard[0] : P.onBoard[0] + (a.x[i] - .5) * w) + '%';
          kn.style.top = (P.onBoard[1] + (a.k === 'peel' ? (B.y[0] + (B.y[1] - B.y[0]) * (i + .5) / a.n - .5) * w * .8 : -2)) + '%';
          kn.classList.remove('chop', 'swipe'); void kn.offsetWidth; kn.classList.add(cls);
        }
        later(function () {
          if (S.onBoard !== id) return;
          if (n < all) { draw(); tip(a.k === 'peel' ? '削皮中……（' + n + '／' + all + '）' : '切！（' + n + '／' + all + '）'); return; }
          if (a.k === 'trim') S.fell = true;
          S.act++; S.marks = [];
          if (hold && hold.kind !== toolFor()) holdDrop();   // 下一個動作換另一把刀：先放回去
          draw();
          if (S.act < B.acts.length) { tip((a.k === 'trim' ? (id === 'carrot' ? '葉子切掉了！' : '蒂頭切掉了！') : a.k === 'peel' ? '皮削好了！' : '') + actTip(id)); return; }
          holdDrop();
          tip(FOOD[id].name + '切好了！');
          later(function () { S.cut[id] = true; S.onBoard = null; S.act = 0; S.marks = []; draw(); drawTray(); if (cutDone) cutDone(); }, 700);
        }, 250);
      }
      function chop(i) { boardAct('cut', i); }
      /**
       * 家長 12-10：菜刀、削皮刀也是點一下拿著（跟著手指），刀口沿虛線移動才算切／削一下
       * 刀口（hx、hy）：菜刀＝刀刃中間，削皮刀＝刀片中間（量 knife.webp、peeler.webp）
       */
      var KT = { knife: '菜刀', peeler: '削皮刀' }, cutRun = null;
      function toolFor() { var a = S.onBoard && BOARD[S.onBoard].acts[S.act]; return a ? (a.k === 'peel' ? 'peeler' : 'knife') : null; }
      function pickKnife() {
        var t = toolFor(); if (!t) return;
        var pt = t === 'knife' ? [.68, .51] : [.7, .35];
        holdStart(t, { w: 24, ax: pt[0], ay: pt[1], hx: pt[0], hy: pt[1], x0: P.knife[0], y0: P.knife[1], at: knifeAt });
        cutRun = null; draw(); tip('拿起' + KT[t] + '了！' + actTip(S.onBoard));
      }
      function knifeAt(x, y, hx, hy, first) {
        var a = S.onBoard && BOARD[S.onBoard].acts[S.act]; if (!a) return;
        var peel = a.k === 'peel', hit = null, best = 1e9;
        stage.querySelectorAll(peel ? '[data-peel]' : '[data-cut]').forEach(function (b) {   // 刀口附近最近的那條虛線（馬鈴薯的虛線靠得近）
          var r = b.getBoundingClientRect(), pad = peel ? r.height * .15 : r.width * .4;
          if (!(hx >= r.left - (peel ? r.width * .2 : pad) && hx <= r.right + (peel ? r.width * .2 : pad) && hy >= r.top - (peel ? pad : r.height * .1) && hy <= r.bottom + (peel ? pad : r.height * .1))) return;
          var dist = peel ? Math.abs(hy - (r.top + r.height / 2)) : Math.abs(hx - (r.left + r.width / 2));
          if (dist < best) { best = dist; hit = { b: b, r: r }; }
        });
        if (!hit) { cutRun = null; return; }
        var i = +hit.b.getAttribute(peel ? 'data-peel' : 'data-cut');
        if (first || !cutRun || cutRun.i !== i) { cutRun = { i: i, v: peel ? hx : hy }; return; }
        var d = Math.abs((peel ? hx : hy) - cutRun.v), need = (peel ? hit.r.width : hit.r.height) * 0.55;
        if (d > need) {
          cutRun = null; hold.el.classList.remove('chop', 'swipe'); void hold.el.offsetWidth; hold.el.classList.add(peel ? 'swipe' : 'chop');
          boardAct(peel ? 'peel' : 'cut', i);
        }
      }
      var cutDone = null;
      function stepCut() {
        return talkSeq([L(XLs('talk'), '洗好了！接下來去備料檯切菜。'), L(XLs('cook'), '紅蘿蔔的葉子、番茄的蒂頭不能吃，要先切掉；紅蘿蔔和馬鈴薯還要先削皮喔！'), L(XLs('cook'), '切的時候，另一隻手要離刀子遠一點喔！')])
          .then(function () { return goTo('prep', '點一下備料檯。'); })
          .then(function () {
            tip('把洗好的食材拖到砧板上。'); drawTray();
            return new Promise(function (resolve) {
              kit = dnd({
                targets: tg('[data-t=board]'), pickTip: function () { return '好，現在點砧板。'; },
                drop: function (id, t) {
                  if (!t) return;
                  if (S.onBoard) { tip('先把' + FOOD[S.onBoard].name + '切完喔！', true); return; }
                  S.onBoard = id; S.act = 0; S.marks = []; draw(); drawTray();
                  tip(actTip(id));
                }
              });
              cutDone = function () {
                var n = NEED.filter(function (k) { return S.cut[k]; }).length;
                if (n < 3) { tip('切好了！（' + n + '／3）再切下一樣。'); return; }
                cutDone = null; kit.off(); S.boardDirty = true; draw(); resolve();
              };
            });
          });
      }
      // 4 下鍋：切好的食材拖進湯鍋
      function stepPot() {
        return talkSeq([L(XLs('talk'), '切好的蔬菜，全部放進瓦斯爐上的湯鍋裡！')])
          .then(function () { return goTo('stove', '點一下瓦斯爐。'); })
          .then(function () {
            tip('把切好的食材拖進湯鍋。'); drawTray();
            return new Promise(function (resolve) {
              kit = dnd({
                targets: tg('[data-t=pot]'), pickTip: function () { return '好，現在點湯鍋。'; },
                drop: function (id, t) {
                  if (!t) return;
                  var n0 = NEED.filter(function (k) { return S.inPot[k]; }).length;
                  if (id === 'broth') { if (n0 < 3) return; S.broth = true; draw(); drawTray(); kit.off(); resolve(); return; }
                  S.inPot[id] = true; S.newPot = id; draw(); drawTray();
                  var n = NEED.filter(function (k) { return S.inPot[k]; }).length;
                  if (n < 3) { tip(FOOD[id].name + '放進去了！（' + n + '／3）'); return; }
                  if (!S.broth) { tip('蔬菜都放好了！再把高湯倒進湯鍋。'); return; }
                  kit.off(); resolve();
                }
              });
            });
          });
      }
      /** 湯煮好：照食譜加鹽和胡椒（糖不是食譜上的），撒下去會有小顆粒落進鍋子 */
      function season() {
        tip('湯煮好了！加鹽和胡椒調味。');
        kit = dnd({
          targets: tg('[data-t=pot]'), pickTip: function () { return '好，現在點湯鍋。'; },
          drop: function (id, t) {
            if (!t) return;
            if (id === 'sugar') { tip('食譜上沒有糖喔！只要加鹽和胡椒。', true); return; }
            if (S[id]) return;
            S[id] = true; drawTray(); sprinkle(id === 'salt' ? '#ffffff' : '#3a2a1e');
            if (!(S.salt && S.pepper)) { tip(SEA[id].name + '加好了！一點點就好，太多會太鹹。'); return; }
            kit.off(); kit = null; tip('調味好了！點旋鈕，把爐火關掉。');
          }
        });
      }
      function sprinkle(c) {
        for (var k = 0; k < 12; k++) {
          var b = document.createElement('i'); b.className = 'kc-salt';
          b.style.left = (P.pot[0] - 5 + Math.random() * 10) + '%'; b.style.top = (P.pot[1] - 14 + Math.random() * 4) + '%';
          b.style.background = c; b.style.animationDelay = (k * 0.04) + 's'; b.style.boxShadow = '0 0 1px #0008';
          cam.appendChild(b); (function (x) { later(function () { x.remove(); }, 1400); })(b);
        }
      }
      // 5 煮湯：轉開爐火 → 冒泡、蒸氣、進度條；還沒煮好提醒「再等一下下」；煮好要自己關火（不會燒焦）
      var COOK_MS = function () { return window.__cgpCookMs || 8000; };
      function stepBoil() {
        return talkSeq([L(XLs('cook'), '開火煮湯囉！煮湯要有耐心，等它咕嘟咕嘟煮熟。')])
          .then(function () { return goTo('stove', '點一下瓦斯爐。'); })
          .then(function () {
            draw(); drawTray();
            if (S.heat >= 1) return null;
            tip('轉開爐火！點瓦斯爐的旋鈕。');
            return new Promise(function (resolve) {
              function onKnob(e) {
                var t = e.target.closest('[data-t]'); if (!t) return;
                var w = t.getAttribute('data-t');
                if (w === 'knob' && S.fire === 'off' && S.heat < 1) {
                  S.fire = 'on'; draw(); drawTray(); tip('爐火開了！湯在咕嘟咕嘟煮……');
                  var t0 = Date.now(), ms = COOK_MS();
                  var iv = setInterval(function () {
                    S.heat = Math.min(1, (Date.now() - t0) / ms);
                    var bar = stage.querySelector('.kc-bar i'); if (bar) bar.style.width = Math.round(S.heat * 100) + '%';
                    if (S.heat >= 1) { clearInterval(iv); S.cooked = true; draw(); drawTray(); season(); }
                  }, 100);
                  timers.push(iv);
                  return;
                }
                if (S.fire === 'on' && S.heat < 1 && (w === 'knob' || w === 'pot')) { tip('還沒煮好，再等一下下喔！', true); return; }
                if (w === 'knob' && S.fire === 'on' && S.heat >= 1 && !(S.salt && S.pepper)) { tip('先加鹽和胡椒調味，再關火喔！', true); return; }
                if (w === 'knob' && S.fire === 'on' && S.heat >= 1) {
                  S.fire = 'off'; draw(); drawTray(); stage.removeEventListener('click', onKnob); resolve();
                }
              }
              stage.addEventListener('click', onKnob);
            });
          });
      }
      // 6 盛湯：湯杓到鍋子舀湯 → 倒進湯碗，盛 3 杓（湯底＋紅蘿蔔、馬鈴薯、番茄疊上去）
      function stepServe() {
        return talkSeq([L(XLs('smile'), SPARE ? '好香喔！客人一共點了 ' + NB + ' 碗。檯子上有 4 個碗，只要盛 ' + NB + ' 碗就好！' : NB > 1 ? '好香喔！用湯杓盛兩碗，尼尼一碗、阿翔一碗！' : '好香喔！用湯杓把湯盛進湯碗吧！')])
          .then(function () { return goTo('stove', '點一下瓦斯爐。'); })
          .then(function () {
            draw(); drawTray(); tip('點湯杓拿起來，到鍋子舀湯，再倒進湯碗。');
            // 家長 12-10：點湯杓（或從檯面拖出來）就拿在手上，跟著手指移動：杓子碰到鍋子舀滿，碰到湯碗倒進去
            return new Promise(function (resolve) {
              var last = null;
              function ladleAt(x, y, hx, hy, first) {
                var pot = stage.querySelector('[data-t=pot]'), bk = -1;
                stage.querySelectorAll('[data-t=bowl]').forEach(function (b) { if (bk < 0 && (inRect(b, hx, hy) || inRect(b, x, y))) bk = +b.getAttribute('data-bowl'); });
                var w = inRect(pot, hx, hy) || inRect(pot, x, y) ? 'pot' : bk >= 0 ? 'bowl' + bk : null;
                if (w === last && !first) return;
                last = w; if (!w) return;
                if (w === 'pot') { if (S.full) { tip('湯杓已經裝滿了，倒進湯碗吧！', true); return; } S.full = true; hold.el.classList.add('full'); drawTray(); tip('舀到湯了！倒進湯碗。'); return; }
                if (!S.full) { tip('湯杓是空的，先到鍋子裡舀湯喔！', true); return; }
                if (S.sc[bk] >= 3) { tip('這碗已經滿了（3 杓），盛到另一碗吧！', true); return; }
                if (SPARE && !S.sc[bk] && S.sc.filter(function (v) { return v > 0; }).length >= NB) { tip('客人只點了 ' + NB + ' 碗，這碗不用盛喔！把盛了一半的碗盛滿。', true); return; }
                S.full = false; hold.el.classList.remove('full'); S.sc[bk]++; S.scoops++; S.newScoop = bk + 1;
                if (S.scoops >= 3 * NB) S.potDirty = true;
                draw(); drawTray();
                var nd = S.sc.filter(function (v) { return v >= 3; }).length;
                if (S.scoops < 3 * NB) { tip(NB > 1 ? (S.sc[bk] < 3 ? '再盛一杓！（這碗 ' + S.sc[bk] + '／3）' : SPARE ? '這碗盛好了！（' + nd + '／' + NB + ' 碗）' : '這碗盛好了！再盛另一碗。') : '再盛一杓！（' + S.scoops + '／3）'); return; }
                tray.removeEventListener('pointerdown', pick); holdDrop(); draw(); resolve();
              }
              function pick(e) {
                if (!e.target.closest('[data-drag=ladle]')) return;
                if (!hold) { holdStart('ladle', { w: 26, ax: 0.62, ay: 0.4, hx: 0.31, hy: 0.7, x0: 58, y0: 40, at: ladleAt }); if (S.full) hold.el.classList.add('full'); tip(S.full ? '拿著湯杓，倒進湯碗！' : '拿著湯杓，到鍋子裡舀湯！'); }
                hold.down = true; last = null;
                tray.querySelectorAll('[data-drag]').forEach(function (t) { t.classList.add('pick'); });
              }
              tray.addEventListener('pointerdown', pick);
            });
          });
      }
      // 7 清潔歸位：髒鍋子、砧板拿到水槽用菜瓜布洗 → 到備料檯，菜刀、湯杓、砧板放回影子的位置
      function stepClean() {
        return talkSeq([L(XLs('talk'), '吃飯前，先把用過的工具洗乾淨、放回原本的位置。'), L(XLs('smile'), '下次要用，一下子就找到了！')])
          .then(function () {
            if (S.clean.pot && S.clean.board) return null;
            return goTo('sink', '髒鍋子和砧板要洗，點一下水槽。').then(function () {
              tip('把髒鍋子、砧板拖進水槽。'); drawTray();
              return new Promise(function (resolve) {
                kit = dnd({
                  targets: tg('[data-t=sink]'), pickTip: function () { return '好，現在點水槽。'; },
                  drop: function (id, t) {
                    if (!t) return;
                    if (S.inSink) { tip(S.toolDone ? '等一下，先把洗好的收起來。' : '一次洗一樣喔！', true); return; }
                    S.inSink = id; draw(); drawTray();
                    tip('點菜瓜布拿起來，在' + TOOL[id] + '上刷一刷！');
                    startScrub('[data-t=sink]', function () {
                      holdDrop(); S.clean[id] = true; S.toolDone = true; draw();   // 先在水槽看到洗乾淨的樣子，再收回檯面
                      var last = S.clean.pot && S.clean.board;
                      tip(TOOL[id] + '洗乾淨了！✨' + (last ? '' : ' 再洗另一樣。'));
                      later(function () {
                        S.inSink = null; S.toolDone = false; draw(); drawTray();
                        if (last) { kit.off(); resolve(); }
                      }, 900);
                    }, true);
                  }
                });
              });
            });
          })
          .then(function () {
            S.toolsOut = true; S.potDirty = false; drawTray();
            return goTo('prep', '洗好了！去備料檯把工具放回原位。');
          })
          .then(hangTools);
      }
      function hangTools() {
        return Promise.resolve().then(function () {
            draw(); drawTray(); tip('看影子，把菜刀、湯杓、砧板放回家！');
            return new Promise(function (resolve) {
              kit = dnd({
                targets: tg('[data-t=slot]'), pickTip: function (id) { return '好，現在點' + TOOL[id] + '的影子。'; },
                drop: function (id, t) {
                  if (!t) return;
                  if (t.getAttribute('data-slot') !== id) { tip('這裡不是放' + TOOL[id] + '的地方，看看影子的形狀！', true); shake(t); return; }
                  S.hung[id] = true; draw(); drawTray();
                  var n = Object.keys(S.hung).length;
                  if (n < 3) { tip(TOOL[id] + '回家了！（' + n + '／3）'); return; }
                  kit.off(); resolve();
                }
              });
            });
          });
      }
      var RUN = [stepPick, stepWash, stepCut, stepPot, stepBoil, stepServe, stepClean];

      function opening() {
        var M1 = me(child);
        if (opt.openLines) return talkSeq(opt.openLines);   // 2026-12-11 第 95 格餐廳：開場台詞由 js/resto.js 給
        if (cur === 3 && opt.until !== 3) return talkSeq([L(XL('smile'), '菜都切好了！今天我們把蔬菜湯煮好吧！'), L(XL('cook'), '食譜在下面，記得做完一步就打勾喔！')]);   // 拆天的第 2 天開頭
        if (cur > 0) return talkSeq([L(XL('talk'), '蔬菜湯做到「' + RECIPE[cur - 1].name + '」了！我們接著做吧！')]);
        return talkSeq([
          L(LEMO('list'), '小莉！食材都買來了。我照購物清單再確認一次：紅蘿蔔、馬鈴薯、番茄……都有！'),
          L(XL('smile'), '哇，萊莫會用購物清單了！好厲害！'),
          L(XL('talk'), '做料理和使用購物清單很像喔！只要準備好材料，再按照食譜一步一步完成就可以了！'),
          L(XL('cook'), '今天我們來做「土島田園蔬菜湯」。食譜在下面，每做完一步，就自己打一個勾！'),
          L(M1, '好！我們開始吧！')
        ]);
      }
      // 2026-12-10 拆天：opt.until＝做到第幾步就停（第 1 天＝3：確認食材、清洗、切菜）
      var until = opt.until > 0 ? opt.until : RUN.length;
      function loop() {
        if (cur >= until) return Promise.resolve();
        var i = cur;
        step((i - SHOW[0] + 1) + '／' + (SHOW[1] - SHOW[0]) + ' ' + RECIPE[i].name);
        drawTray(); drawRecipe();
        return RUN[i]().then(function () { drawTray(); return waitCheck(); }).then(loop);
      }
      function ending() {
        var M1 = me(child);
        S.bowls = true; panel = null; scene('bg'); want(null); drawTray(); step('完成！');
        tip('🍲 土島田園蔬菜湯完成了！');
        return talkSeq([
          L(NAR, '（小莉、萊莫、尼尼和我，一起喝熱熱的蔬菜湯）'),
          L(NINI, '好好喝！這是我喝過最好喝的湯！'),
          L(XL('talk'), '其實……我一直想開一間自己的餐廳。'),
          L(XL('talk'), '可是要做的事情好多，我一個人做不完。'),
          L(XL('hope'), (child ? child.name : '你') + '，你願意和我一起開餐廳嗎？'),   // 家長 12-10：「冒險者」改成孩子的名字
          L(M1, '好啊！我們一起來！')
        ]).then(function () { if (opt.test) toast('🍲 第 78 格完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos'); });
      }

      scene('bg'); drawRecipe(); drawTray();
      function dayEnd() {   // 第 1 天做到切菜：菜放在檯面上，下次再煮
        scene('bg'); want(null); drawTray(); step(opt.endLines ? '完成！' : '第 1 天完成！');
        if (opt.endLines) return talkSeq(opt.endLines);   // 第 95 格餐廳：做完這一段，回餐廳打勾
        return talkSeq([L(XL('smile'), '菜都洗好、切好了！你做得好仔細。'), L(XL('talk'), '下次我們來下鍋，把蔬菜湯煮好！')])
          .then(function () { if (opt.test) toast('🍲 第 78 格第 1 天完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos'); });
      }
      // 2026-12-11 第 95 格「整理廚房」：opt.mode＝'hang'，只把菜刀、湯杓、砧板掛回掛勾（不顯示食譜）
      var flow = HANG ? (el.querySelector('.kc-recipe').style.display = 'none', step('整理廚房'), opening().then(function () { S.toolsOut = true; drawTray(); return goTo('prep', '點一下備料檯，把工具掛回掛勾。'); }).then(hangTools).then(dayEnd))
        : opening().then(loop).then(function () { return cur >= RUN.length ? ending() : dayEnd(); });
      var quit = new Promise(function (r) {
        var b = $('[data-a=exit]');
        if (b) b.addEventListener('click', function () { var t = document.getElementById('water-talk'); if (t) t.remove(); r({ done: false }); });
      });
      return Promise.race([flow.then(function () { return { done: true }; }), quit])
        .then(function (r) {
          timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
          if (kit) kit.off();
          window.removeEventListener('resize', setU); el.remove(); return r;
        });
    }

    // ---------------- 試玩選單 #kitchen-test（不寫存檔） ----------------
    function testMenu() {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'kitchen-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '小莉的料理教室試玩');
        el.innerHTML = '<div class="card"><h2>🍲 小莉的料理教室（試玩）</h2><p>不會存檔、不給星星。土島田園蔬菜湯 7 步：確認食材、清洗、切菜、下鍋、煮湯、盛湯、清潔歸位。也可以從中間開始（像中途離開再回來）。</p>' +
          '<button type="button" class="btn" data-from="0">🍲 第 78 格：完整版（7 步）</button>' +
          '<button type="button" class="btn" data-from="2">🔪 從第 3 步「切菜」開始</button>' +
          '<button type="button" class="btn" data-from="4">🔥 從第 5 步「煮湯」開始</button>' +
          '<button type="button" class="btn" data-from="6">🧽 從第 7 步「清潔歸位」開始</button>' +
          '<button type="button" class="btn primary" data-from="exit" style="text-align:center">離開</button></div>';
        el.addEventListener('click', async function (e) {
          var b = e.target.closest('[data-from]'); if (!b) return;
          var f = b.getAttribute('data-from');
          if (f === 'exit') { el.remove(); resolve(); return; }
          el.hidden = true;
          await play(null, { cook: +f ? { done: +f } : null, test: true, exit: true });
          el.hidden = false;
        });
        document.body.appendChild(el);
      });
    }

    /** 第 78 格要用的圖（不在 SHELL；走近時先下載） */
    function assets() {
      return ['kitchen_bg', 'zoom_sink', 'zoom_prep', 'zoom_stove', 'cutting_board', 'cutting_board_dirty', 'knife', 'ladle', 'sponge', 'soup_pot', 'soup_pot_cooking', 'soup_pot_dirty',
        'bowl_empty', 'bowl_broth', 'broth', 'salt', 'pepper', 'sugar', 'carrot_diced', 'potato_chunks', 'tomato_chunks', 'peeler', 'carrot_peeled', 'potato_peeled', 'carrot_peel', 'potato_peel', 'carrot_bits', 'potato_bits', 'tomato_bits'].map(function (n) { return K + n + '.webp'; })
        .concat(['carrot', 'potato', 'tomato', 'egg', 'milk'].map(raw))
        .concat(['talk', 'smile', 'cook2', 'hope'].map(function (k) { return NPC + 'xiaoli_' + k + '.webp'; }));
    }

    return { play: play, testMenu: testMenu, assets: assets };
  };
})();
