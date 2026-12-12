/* 親子集點 — 土島第 95 格：綠洲餐廳（2026-12-11 土島第 5 批；規格 docs/earth/EARTH_RESTAURANT_SPEC.md）
 * 拆 3 天（家長 12-10，照火島第 80 格）：
 *   第 1 天：開場 → 開幕準備清單 1～4 項（擺桌椅、準備餐具、整理廚房、備料）
 *   第 2 天：5～7 項（設定開幕菜單、掛招牌、最後檢查）
 *   第 3 天：中場 → 試營運（尼尼、阿翔點蔬菜湯 → 到廚房下鍋、煮湯、盛兩碗 → 送到點餐的客人面前 → 吃飯 → 收拾）→ 結尾
 * 清單放在畫面下方（跟料理教室的食譜卡一樣）：做完才能自己打勾，不能跳著做。做錯只給提示，客人不會生氣、沒有等待時間。
 * 第 3、4 項和試營運做湯沿用 js/kitchen.js（opt.mode、opt.show、opt.bowls）。拖曳或「點東西、再點位置」都可以。
 * 圖在 images/earth/resto/（家長 12-11 交件；不放 SHELL）；碗、果皮、菜瓜布沿用料理教室的圖。
 * app.js 呼叫 CGPResto(A) 時把共用工具傳進來（A.KITCHEN、A.RESTO＝game.js 的規則）。 */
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
      niniSit: [29, 78.5, 21], axSit: [71.5, 78.5, 19],
      bowlL: [42, 74, 10], bowlR: [58, 74, 10], spoonL: [44, 78, 7], spoonR: [56, 78, 7],   // 湯匙放在碗前面的桌上（家長 12-12：原本被客人擋住看不到）
      board: [37.1, 46.8, 25.6, 14.3], menu: [37.1, 47, 11], sign: [66.3, 38.4, 18], lamp: [50, 19, 14, 9], peel: [40, 93, 9],
      sink: [85, 90, 24], sponge: [12, 93, 11],   // 水槽放大（家長 12-12）
      // 櫃子（左牆）：上層檯面放 2 個碗、中層 2 支湯匙、下層 2 條餐巾
      shelf: { bowl: [[5.6, 57.8, 5.8], [11.4, 56.3, 5.8]], spoon: [[10, 63.4, 3.8], [14.8, 61.2, 3.8]], napkin: [[10, 69.4, 3.6], [14.3, 66.9, 3.6]] }   // 沿層板前緣的斜度擺（右邊比較高）：上緣不超過上一層板子的下緣、下緣不超過這層板子的前緣（家長 2026-12-11 畫線）
    };
    var WARE = { bowl: { name: '碗', src: K + 'bowl_empty.webp' }, spoon: { name: '湯匙', src: R + 'resto_spoon.webp' }, napkin: { name: '餐巾', src: R + 'resto_napkin.webp' } };
    var XL = function (k) { return { who: '小莉', img: NPC + 'xiaoli_' + (k === 'cook' ? 'cook2' : k) + '.webp' }; };
    var LEMO = function (k) { return { who: '萊莫', img: NPC + 'lemo_' + k + '.webp' }; };
    var NINI = { who: '尼尼', img: NPC + 'nini_happy.webp' }, AX = { who: '阿翔', img: 'images/gold/pilot2.webp' };
    function L(w, text) { return Object.assign({}, w, { text: text }); }
    function hi(child, t) { return child ? child.name + '，' + t : t; }   // 開頭叫名字；試玩沒有孩子就不叫（避免「你，你來了」）
    function im(src, cls, st) { return '<img src="' + h(src) + '" alt=""' + (cls ? ' class="' + cls + '"' : '') + (st ? ' style="' + st + '"' : '') + ' draggable="false">'; }
    function at(p) { return 'left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%'; }

    var CSS = [
      '#resto{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#5a3424;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none;touch-action:none}',
      '#resto .rs-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px;color:#ffe9cf}',
      '#resto .rs-top h2{flex:1;margin:0;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#resto .rs-step{flex:none;font-size:13px;padding:3px 10px;border-radius:12px;background:#ffffff22;white-space:nowrap}',
      '#resto .rs-exit{padding:4px 12px;font-size:14px}',
      '#resto .rs-stage{position:relative;flex:none;align-self:center;aspect-ratio:1080/1350;width:min(calc(100% - 16px),calc((100dvh - 266px) * .8));border-radius:18px;overflow:hidden;background:#d98a5c}',
      '#resto .rs-cam{position:absolute;inset:0;background:url(' + R + 'resto_bg.webp) center/100% 100% no-repeat;transform-origin:0 0;transition:transform .45s ease-in-out}',
      '#resto .rs-ui{position:absolute;inset:0;z-index:7;pointer-events:none}#resto .rs-ui>*{pointer-events:auto}',
      '#resto .rs-o{position:absolute;transform:translate(-50%,-50%);pointer-events:none}',
      '#resto .rs-deco{position:absolute;z-index:1;transform:translate(-50%,-100%);pointer-events:none}#resto .rs-deco>img{display:block;width:100%;filter:drop-shadow(0 3px 3px #0004)}#resto .rs-deco.new>img{animation:rsPop2 .45s ease-out;transform-origin:50% 100%}',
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
      var el = document.createElement('div');
      el.id = 'resto'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', SIGN_NAME);
      el.innerHTML = '<div class="rs-top"><h2>🍽️ ' + SIGN_NAME + '</h2><span class="rs-step" data-a="step"></span>' +
        (opt.exit ? '<button type="button" class="btn rs-exit" data-a="exit">離開</button>' : '') + '</div>' +
        '<div class="rs-stage" data-a="stage"><div class="rs-cam"></div><div class="rs-ui"></div></div>' +
        '<div class="rs-bench" data-a="bench"><div class="rs-tray" data-a="tray" aria-label="檯面"></div><p class="rs-tip" data-a="tip" aria-live="polite"></p></div>' +
        '<div class="rs-list" aria-label="開幕準備清單"><p><span data-a="listT">📋 開幕準備清單：做完一項，自己打勾</span><button type="button" class="rs-hint" data-a="hint">💡 提示</button></p><div class="rs-items" data-a="items"></div></div>';
      document.body.appendChild(el);
      var $ = function (s) { return el.querySelector(s); };
      var stage = $('[data-a=stage]'), cam = stage.firstChild, ui = stage.lastChild, tray = $('[data-a=tray]'), items = $('[data-a=items]');
      var timers = [], onCheck = null, kit = null, hold = null, closed = false;
      // 場景狀態
      var S = {
        placed: {}, ware: {}, menu: false, sign: false, problems: null, fixed: {},
        guests: false, orders: [], bowls: {}, eaten: false, picked: {}, sunk: {}, stains: null, zoom: null, newSign: false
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
        var trialNow = day === 3;
        $('[data-a=listT]').textContent = trialNow ? '🍽️ 試營運：兩張訂單都完成就成功了！' : '📋 開幕準備清單：做完一項，自己打勾';
        items.innerHTML = ITEMS.map(function (r, i) {
          var c = i < cur ? ' done' : i === cur && !trialNow ? ' now' + (ready ? ' ready' : '') : (day === 1 && i >= DAY[0] ? ' later' : '');
          return '<button type="button" class="rs-ck' + c + '" data-ck="' + i + '" aria-label="第 ' + (i + 1) + ' 項 ' + r.name + (i < cur ? '（已打勾）' : '') + '"><i>' + r.icon + '</i>' + r.name + '<u>' + (i < cur ? '✔' : '') + '</u></button>';
        }).join('');
      }
      items.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ck]'); if (!b) return;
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
        if (S.placed.chairL && !seated) s += o(R + 'resto_chair.webp', P.chairL, 'floor');
        if (S.placed.chairR && !seated) s += o(R + 'resto_chair.webp', P.chairR, 'floor flip' + (pr && !S.fixed.chair ? ' tilt' : ''));
        if (seated) s += o(R + 'nini_sit.webp', P.niniSit, 'floor' + (S.walk ? ' walk' : '')) + o(R + 'axiang_sit.webp', P.axSit, 'floor' + (S.walk ? ' walk' : ''));
        S.walk = false;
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
              var key = kind + k, done = S.ware[key] || cur > 1;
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
            var p = od.who === 'nini' ? P.niniSit : P.axSit;
            if (od.st === 0) s += '<button type="button" class="rs-bub" data-bub="' + od.who + '" style="left:' + (p[0] + (od.who === 'nini' ? 3 : -3)) + '%;top:' + (p[1] - 14) + '%" aria-label="' + (od.who === 'nini' ? '尼尼' : '阿翔') + '的對話泡泡">💬</button>';
          });
          ['nini', 'axiang'].forEach(function (w) {
            var b = S.bowls[w], side = w === 'nini' ? 'L' : 'R';
            if (b && !S.sunk['bowl' + side]) s += (b === 'empty' ? o(R + 'bowl_used.webp', P['bowl' + side], '', ';z-index:4') : o(K + 'bowl_soup.webp', P['bowl' + side], b === 'new' ? 'new' : '', ';z-index:4')) +   // 送上去是一碗湯，吃完才是髒碗（家長 12-12）
              (b === 'empty' ? '<button type="button" class="rs-t ghost pulse" data-drag="bowl' + side + '" data-src="' + R + 'bowl_used.webp" style="left:' + P['bowl' + side][0] + '%;top:' + P['bowl' + side][1] + '%;width:12%;height:8%;z-index:5" aria-label="' + (w === 'nini' ? '尼尼' : '阿翔') + '的髒碗"></button>' : '');
            if (b && !S.sunk['spoon' + side]) s += o(R + 'resto_spoon.webp', P['spoon' + side], '', ';z-index:4;rotate:' + (side === 'L' ? -25 : 25) + 'deg') +
              (b === 'empty' ? '<button type="button" class="rs-t ghost pulse" data-drag="spoon' + side + '" data-src="' + R + 'resto_spoon.webp" style="left:' + P['spoon' + side][0] + '%;top:' + P['spoon' + side][1] + '%;width:9%;height:6%;z-index:6" aria-label="' + (w === 'nini' ? '尼尼' : '阿翔') + '的湯匙"></button>' : '');
            if (b === 'new') S.bowls[w] = 'full';
          });
          if (S.want === 'serve') {
            s += '<button type="button" class="rs-t round" data-guest="nini" style="left:' + P.niniSit[0] + '%;top:' + (P.niniSit[1] - 4) + '%;width:20%;height:22%" aria-label="尼尼"></button>';
            s += '<button type="button" class="rs-t round" data-guest="axiang" style="left:' + P.axSit[0] + '%;top:' + (P.axSit[1] - 4) + '%;width:20%;height:22%" aria-label="阿翔"></button>';
          }
          if (S.stains) S.stains.forEach(function (n, k) { if (n > 0) s += '<i class="rs-stain" data-stain="' + k + '" style="left:' + (k ? P.bowlR[0] : P.bowlL[0]) + '%;top:' + (P.bowlL[1] + 1) + '%;opacity:' + (n / 4) + '"></i>'; });
          if (S.want === 'sink') s += '<button type="button" class="rs-sinkb" data-t="sink" style="' + at(P.sink) + '" aria-label="廚房水槽"><span>🚰 廚房水槽</span></button>';
          if (S.want === 'wipe') s += '<button type="button" class="rs-t ghost" data-t="tabletop" style="left:50%;top:75%;width:28%;height:8%;z-index:5" aria-label="桌面"></button>';
        }
        if (S.orders.length) u += '<div class="rs-orders">' + S.orders.map(function (od) {
          var st = ['點餐中', '待製作', '製作中', '待送餐', '已送餐', '待收拾', '完成'][od.st];
          return '<button type="button" class="rs-ord' + (od.st >= 6 ? ' done' : '') + (od.fresh ? ' new' : '') + '" data-ord="' + od.who + '">' + im(od.who === 'nini' ? NINI.img : AX.img) + '<span>' + (od.who === 'nini' ? '尼尼' : '阿翔') + '：蔬菜湯<small>' + (od.st >= 6 ? '✔ ' : '') + st + '</small></span></button>';
        }).join('') + '</div>';
        S.orders.forEach(function (od) { od.fresh = false; });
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
        $('[data-a=bench]').classList.toggle('has', !!tray.querySelector('.rs-ti'));
      }
      // 訂單卡點開：看那張訂單
      ui.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ord]'); if (!b) return;
        var od = S.orders.filter(function (x) { return x.who === b.getAttribute('data-ord'); })[0];
        tip((od.who === 'nini' ? '尼尼' : '阿翔') + '點了「土島田園蔬菜湯」，現在：' + ['點餐中', '待製作', '製作中', '待送餐', '已送餐', '待收拾', '完成'][od.st] + '。');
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
        S.guests = true; S.walk = true; S.orders = [{ who: 'nini', st: 0, fresh: true }, { who: 'axiang', st: 0, fresh: true }];
      }
      function setOrd(st) { S.orders.forEach(function (od) { if (od.st < st) { od.st = st; od.fresh = true; } }); }
      function trialOrder() {
        step('試營運：點餐');
        guestsIn(); draw();
        tip('點客人頭上的對話泡泡，聽他們點什麼！');
        return new Promise(function (resolve) {
          function onBub(e) {
            var b = e.target.closest('[data-bub]'); if (!b) return;
            var w = b.getAttribute('data-bub'), od = S.orders.filter(function (x) { return x.who === w; })[0];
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
        var left = { nini: true, axiang: true };
        trayFn = function () { var n = Object.keys(left).length; return n ? ti('soup', K + 'bowl_soup.webp', '蔬菜湯', n) : '<span>湯都送到了！</span>'; };
        drawTray(); tip('把蔬菜湯送到點餐的客人面前。');
        return task({
          targets: tg('[data-guest]'), pickTip: function () { return '好，現在點要送給哪位客人。'; },
          drop: function (id, t) {
            var w = t.getAttribute('data-guest');
            if (!left[w]) { tip((w === 'nini' ? '尼尼' : '阿翔') + '已經有湯了，送給另一位客人！', true); return false; }
            delete left[w]; S.bowls[w] = 'new';
            S.orders.forEach(function (od) { if (od.who === w) { od.st = 4; od.fresh = true; } });
            draw(); drawTray();
            if (Object.keys(left).length) { tip('送到了！再送一碗。'); return false; }
            S.want = null; draw(); return true;
          }
        }).then(function () {
          return talkSeq([L(NINI, '好好喝！'), L(AX, '跟金島的味道不一樣，好特別！')]);
        }).then(function () {
          S.bowls = { nini: 'empty', axiang: 'empty' }; S.stains = [4, 4]; setOrd(5); draw();
          trial = 3; save();
        });
      }
      function trialClean() {
        step('試營運：收拾');
        if (!S.guests) guestsIn();
        S.bowls = { nini: 'empty', axiang: 'empty' }; if (!S.stains) S.stains = [4, 4];
        S.orders.forEach(function (od) { od.st = 5; }); S.want = 'sink'; trayFn = null; draw(); drawTray();
        return talkSeq([L(XL('talk'), '客人吃飽了！把髒碗和湯匙拿回廚房水槽，再把桌子擦乾淨。')])
          .then(function () {
            tip('把桌上一閃一閃的髒碗、湯匙，拖到右下角的廚房水槽。');
            return task({
              targets: tg('[data-t=sink]'), pickTip: function () { return '好，現在點廚房水槽。'; },
              drop: function (id) {
                S.sunk[id] = true; draw();
                var n = Object.keys(S.sunk).length;
                if (n < 4) { tip('拿回水槽了！還有 ' + (4 - n) + ' 樣（' + n + '／4）'); return false; }
                return true;
              }
            });
          })
          .then(function () {
            S.want = 'wipe'; draw();
            trayFn = function () { return hold ? '<span>拿著菜瓜布，在桌上的湯漬刷一刷！</span>' : ti('sponge', K + 'sponge.webp', '菜瓜布'); };
            drawTray(); tip('桌上有湯漬！點下面的菜瓜布拿起來，在湯漬上擦一擦。');
            return new Promise(function (resolve) {
              function pick(e) {
                if (hold || !e.target.closest('[data-drag=sponge]')) return;
                var d = document.createElement('div'); d.className = 'rs-hold'; d.setAttribute('data-hold', 'sponge'); d.style.width = '11%'; d.innerHTML = im(K + 'sponge.webp');
                hold = { el: d, down: true, px: null, acc: 0 }; d.style.left = P.sponge[0] + '%'; d.style.top = P.sponge[1] + '%';
                cam.appendChild(d); drawTray(); tip('拿起菜瓜布了！在湯漬上擦一擦！');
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
                if (left > 0) { tip('擦擦擦……（' + (8 - left) + '／8）'); return; }
                el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); tray.removeEventListener('pointerdown', pick);
                hold.el.remove(); hold = null; S.want = null; trayFn = null; draw(); drawTray();
                setOrd(6); draw(); resolve();
              }
              function down(e) { if (!hold || e.target.closest('.rs-tray') || e.target.isConnected && !stage.contains(e.target) && !e.target.closest('[data-drag=sponge]')) return; hold.down = true; move(e, true); try { el.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ } }
              function mv(e) { move(e, false); }
              function up() { if (hold) hold.down = false; }
              tray.addEventListener('pointerdown', pick);
              el.addEventListener('pointerdown', down); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
            });
          });
      }

      // ================= 劇情 =================
      function dayStart() {
        if (day === 1 && cur === 0) return talkSeq([L(XL('smile'), hi(child, '餐廳終於蓋好了！')), L(LEMO('list'), '開幕要做的事好多，我們先寫一張準備清單吧！'), L(XL('cook'), '每做完一件事，就自己打一個勾。')]);
        if (day === 2 && cur === DAY[0]) return talkSeq([L(XL('smile'), hi(child, '你來了！準備清單做了一半囉。')), L(XL('cook'), '今天來設定開幕菜單、掛招牌，最後再檢查一次！')]);
        if (day === 3 && trial === 0) return talkSeq([L(XL('smile'), '都準備好了！開始試營運吧。'), L(NINI, '我是第一位客人！'), L(AX, '我也來了，聽說這裡的蔬菜湯很好喝！')]);
        if (day === 3) return talkSeq([L(XL('talk'), '試營運接著做吧！')]);
        return talkSeq([L(XL('talk'), '準備清單做到「' + ITEMS[cur - 1].name + '」了！我們接著做吧！')]);
      }
      function dayEnd() {
        if (day === 1) return talkSeq([L(XL('smile'), '桌椅、餐具、廚房和備料都準備好了！'), L(XL('talk'), '下次再來設定菜單、掛招牌！')]).then(function () { if (opt.test) toast('🍽️ 第 95 格第 1 天完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos'); });
        if (day === 2) return talkSeq([L(XL('smile'), '準備清單 7 項全部打勾了！'), L(LEMO('wave'), '下次就來試營運吧！我去找客人！')]).then(function () { if (opt.test) toast('🍽️ 第 95 格第 2 天完成：主線會得到 ⭐3＋神奇骰子 ×1（試玩，不會存檔）', 'pos'); });
        return talkSeq([
          L(XL('smile'), '試營運成功！謝謝你' + (child ? '，' + child.name + '。' : '！')),
          L(LEMO('wave'), '正式開幕那天，一定會有好多客人！'),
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
      var flow = runDay().then(function () { return { done: true }; }, function (e) { if (e === 'quit') return { done: false }; throw e; });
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
      var tab = gift ? 'plant' : Object.keys(DECO_INFO).filter(function (k) { return dv.on[k]; })[0] || 'plant', ask = null;
      var el = document.createElement('div');
      el.id = 'resto'; el.className = 'rs-room'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '我的餐廳');
      el.innerHTML = '<div class="rs-top"><h2>🍽️ 我的餐廳</h2><span class="rs-coin" data-a="coin"></span><button type="button" class="btn rs-exit" data-a="exit">離開</button></div>' +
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
        var s = decoHtml(dv.on);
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
        $('[data-a=ask]').innerHTML = ask ? '<button type="button" class="btn primary" data-buy="' + ask + '">買（' + price + ' 元）</button><button type="button" class="btn" data-buy="">先不要</button>' : '';
      }
      function hello() {
        if (gift) tip('試營運成功的謝禮！小莉送你一樣裝飾：上面 3 個位置，挑一個最喜歡的！');
        else tip('點裝飾可以擺上去或拿下來；還沒有的，可以用島嶼幣買（每樣 ' + price + ' 元）。');
      }
      scene(); shop(); hello();
      return new Promise(function (resolve) {
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-tab],[data-good],[data-buy],[data-a=exit]'); if (!b) return;
          if (b.getAttribute('data-a') === 'exit') { window.removeEventListener('resize', setU); el.remove(); resolve(); return; }
          if (b.hasAttribute('data-tab')) { tab = b.getAttribute('data-tab'); ask = null; shop(); hello(); return; }
          var name;
          if (b.hasAttribute('data-buy')) {
            var bid = b.getAttribute('data-buy'); ask = null;
            if (!bid) { shop(); hello(); return; }
            var r = opt.test ? (coins >= price ? { ok: true } : { ok: false, why: 'coins' }) : opt.onBuy(bid);
            name = DECO_INFO[tab].items[bid];
            if (r && r.ok) { coins -= price; dv.own.push(bid); dv.on[tab] = bid; newK = tab; scene(); shop(); tip('買到「' + name + '」了！已經擺上去囉。'); }
            else { shop(); tip('島幣不夠喔（還差 ' + (price - coins) + ' 元）。以後去超市、餐廳打工就能賺島幣！', true); }
            return;
          }
          var id = b.getAttribute('data-good'); name = DECO_INFO[tab].items[id];
          if (gift) {
            if (!opt.test && opt.onGift && !opt.onGift(id)) return;
            gift = false; dv.gift = true; dv.own.push(id); dv.on[tab] = id; newK = tab; scene(); shop();
            tip('擺上「' + name + '」了！好漂亮！其他的裝飾，以後可以用島嶼幣買。');
            return;
          }
          if (dv.own.indexOf(id) >= 0) {
            var next = dv.on[tab] === id ? null : id;
            if (!opt.test && opt.onSet && !opt.onSet(tab, next)) return;
            dv.on[tab] = next; newK = next ? tab : null; scene(); shop();
            tip(next ? '換上「' + name + '」了！' : '把「' + name + '」拿下來了。');
            return;
          }
          if (coins < price) { tip('「' + name + '」要 ' + price + ' 元，島幣還差 ' + (price - coins) + ' 元。以後去超市、餐廳打工就能賺島幣！', true); return; }
          ask = id; shop(); tip('要花 ' + price + ' 元島幣買「' + name + '」嗎？（買了會剩 ' + (coins - price) + ' 元）');
        });
      });
    }

    // ---------------- 試玩選單 #resto-test（不寫存檔） ----------------
    function testMenu() {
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
          '<button type="button" class="btn" data-go="room">🪴 我的餐廳（試玩：有 40 元島幣）</button>' +
          '<button type="button" class="btn primary" data-go="exit" style="text-align:center">離開</button></div>';
        el.addEventListener('click', async function (e) {
          var b = e.target.closest('[data-go]'); if (!b) return;
          var g = b.getAttribute('data-go');
          if (g === 'exit') { el.remove(); resolve(); return; }
          var a = g.split(',').map(Number);
          el.hidden = true;
          if (g === 'room') { await room(null, { test: true, coins: 40, deco: null }); el.hidden = false; return; }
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
      return ['resto_bg', 'resto_table', 'resto_chair', 'resto_spoon', 'resto_napkin', 'resto_sign', 'bowl_used', 'nini_sit', 'axiang_sit']   // 4 張菜卡（dish_*）12-12 起不顯示，留給之後
        .map(function (n) { return R + n + '.webp'; })
        .concat([K + 'bowl_soup.webp', 'images/gold/pilot2.webp', NPC + 'nini_happy.webp', NPC + 'lemo_list.webp', NPC + 'lemo_wave.webp'])
        .concat(A.KITCHEN ? A.KITCHEN.assets() : []);
    }

    return { play: play, room: room, testMenu: testMenu, assets: assets, decoAssets: decoAssets };
  };
})();
