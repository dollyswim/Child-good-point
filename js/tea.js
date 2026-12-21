/* 親子集點 — 第 97 格第 5 天：和小莉在餐廳廚房做黃金珍珠奶茶（2026-12-14；docs/earth/EARTH_TEA_PLAN.md，家長 12-14 確認流程）
 * 6 步：煮珍珠 → 泡茶 → 倒紅茶和牛奶 → 加珍珠和冰塊 → 封杯 → 清潔歸位。
 * 下方食譜隨時看得到；每一步真的做完，才能自己打勾（沒做完不能勾、不能跳步）。做錯只給提示：不扣星、不重來、不會燙到。
 * 飲水機出水、倒紅茶、倒牛奶都是「按住倒、放開停」（家長 12-14）；線上下約 ±7% 都算對，倒過頭小莉幫忙倒掉一點再試一次。
 * 杯子由程式畫（SVG），封好杯後換成正式圖 dish_bubble_tea（家長 12-14）。
 * 場景沿用料理教室的三張特寫（備料檯、瓦斯爐、水槽）；道具圖在 images/earth/trip/（不放 SHELL）。
 * 拖曳或「點東西、再點位置」都可以（和料理教室一樣）。
 * app.js 呼叫 CGPTea(A) 時把共用工具傳進來（A：toast、h、talkSeq）。 */
(function () {
  'use strict';

  window.CGPTea = function (A) {
    var h = A.h, talkSeq = A.talkSeq;
    var T = 'images/earth/trip/', K = 'images/earth/kitchen/', NPC = 'images/earth/npc/';
    var RECIPE = [
      { icon: '🔥', name: '煮珍珠' }, { icon: '🫖', name: '泡茶' }, { icon: '🥛', name: '倒紅茶和牛奶', short: '倒茶和奶' },
      { icon: '🧋', name: '加珍珠和冰塊', short: '珍珠冰塊' }, { icon: '🥤', name: '封杯' }, { icon: '🧽', name: '清潔歸位' }
    ];
    /** 存檔點（earth.tripStep）：1＝第 2 步泡好茶、2＝第 5 步封好杯；中途離開下次從這裡接著做 */
    var SAVE_AT = { 2: 1, 5: 2 }, FROM = { 0: 0, 1: 2, 2: 5 };
    var XL = function (k) { return { who: '小莉', img: NPC + 'xiaoli_' + k + '.webp' }; };
    function L(w, text) { return Object.assign({}, w, { text: text }); }
    function im(src, cls, st) { return '<img src="' + h(src) + '" alt=""' + (cls ? ' class="' + cls + '"' : '') + (st ? ' style="' + st + '"' : '') + ' draggable="false">'; }
    function at(p) { return 'left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%'; }
    var IMG = {
      disp: T + 'water_dispenser.webp', milk: T + 'milk_bottle2.webp', bucket: T + 'ice_bucket.webp', tongs: T + 'tongs.webp', lid: T + 'cup_lid.webp', straw: T + 'straw.webp',
      bag: T + 'wk_gold_teabag2.webp', pearls: T + 'wk_gold_pearls.webp', ladle: K + 'ladle.webp', sponge: K + 'sponge.webp', dish: 'images/earth/resto/dish_bubble_tea.webp',
      pot: function (st) { return st === 'empty' || st === 'clean' ? K + 'soup_pot.webp' : T + 'tea_pot_' + st + '.webp'; },   // empty／clean 沿用料理教室的空湯鍋
      teapot: function (st) { return T + 'teapot_' + ({ clean: 'empty', steep: 'tea', tea: 'tea_nobag' }[st] || st) + '.webp'; }   // steep＝泡茶中（茶包在壺裡）、tea＝拿出茶包後（12-15 新圖）
    };
    /** 特寫（1080×1350）上的位置：[中心 x, 中心 y, 寬]（%）。飲水機圖 264×512：藍鈕約 18%／47%、紅鈕 43%／48%、安全鎖 55%／53%、出水口 36%／62% */
    var P = {
      disp: [30, 44.8, 30], blue: [20.4, 43.4], red: [27.9, 43.8], lock: [35.5, 47.6], spout: [25.8, 50.3],
      under: { pot: [25.8, 59.6, 24], teapot: [25.8, 59.2, 22] }, gauge: [40.5, 51.5, 3.2, 15.5],
      steep: [64, 57.5, 28], cup: [68, 51, 20], cup3tea: [88, 57.5, 20], cup3milk: [44, 55.5, 11],
      pot: [41.2, 52.3, 24], knob: [40, 67.5, 13, 6], bucket: [14, 56.5, 15], cup4: [86, 50.5, 15],
      sinkT: [50, 64, 46, 15], sinkIn: { pot: [53, 61.5, 28], teapot: [53, 60.5, 24] }, sponge: [13, 61, 15],
      // 掛勾（zoom_prep 約 42.4％、57.7％、高 16.7％）：[掛勾 x, y, 圖寬, 掛點在圖上的 x、y 比例, 轉幾度, 垂下長度, 點擊框寬]；湯杓同料理教室，夾子掛尾端的孔
      slot: { ladle: [42.4, 16.7, 22, .781, .219, -43.9, 14.5, 10], tongs: [57.7, 16.7, 15, .73, .24, -35.5, 11.5, 10] }
    };
    var LINE = { pot: 0.7, teapot: 0.7, tea: 0.45, milk: 0.85 }, TOL = 0.07;
    var TOOL = { pot: '珍珠鍋', teapot: '茶壺', ladle: '湯杓', tongs: '夾子' };
    var SCRUB = 5;
    function fast() { return window.__cgpTeaFast ? 0.1 : 1; }

    var CSS = [
      '#tea{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#6a3a26;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none;touch-action:none}',
      '#tea .tc-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px;color:#ffe9cf}',
      '#tea .tc-top h2{flex:1;margin:0;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#tea .tc-step{flex:none;font-size:13px;padding:3px 10px;border-radius:12px;background:#ffffff22;white-space:nowrap}',
      '#tea .tc-exit{padding:4px 12px;font-size:14px}',
      '#tea .tc-stage{position:relative;flex:none;align-self:center;aspect-ratio:1080/1350;width:min(calc(100% - 16px),calc((100dvh - 266px) * .8));border-radius:18px;overflow:hidden;background:#d98a5c center/100% 100% no-repeat}',
      '#tea .tc-o{position:absolute;transform:translate(-50%,-50%);pointer-events:none}',
      '#tea .tc-o>img{display:block;width:100%;filter:drop-shadow(0 3px 3px #0005)}',
      '#tea .tc-o.new{animation:tcPop .4s ease-out}',
      '#tea .tc-o .tc-fade{position:absolute;left:0;top:0;width:100%;filter:none}',
      '#tea .tc-t{position:absolute;z-index:4;transform:translate(-50%,-50%);border:3px dashed transparent;border-radius:14px;background:none;padding:0;font:inherit}',
      '#tea .tc-t.can{border-color:#fff;background:#ffffff30}',
      '#tea .tc-t.hot{border-color:#ffd23f;background:#ffd23f44}',
      '#tea .tc-t.want,#tea .tc-hb.want{animation:tcWant 1s ease-in-out infinite alternate}',
      // 按住才會出水／倒出來的按鈕（飲水機的藍、紅鈕、茶壺、牛奶瓶）
      '#tea .tc-hb{position:absolute;z-index:5;transform:translate(-50%,-50%);border:3px solid #fff;border-radius:50%;background:#ffffff22;padding:0;font:inherit;touch-action:none}',
      '#tea .tc-hb.on{background:#ffd23f55;border-color:#ffd23f}',
      '#tea .tc-hb.box{border-radius:16px;border-style:dashed}',
      '#tea .tc-lock{position:absolute;z-index:6;transform:translate(-50%,-50%);width:calc(var(--u) * 8);height:calc(var(--u) * 8);border:none;border-radius:50%;background:#fff8ec;box-shadow:0 2px 6px #0006;font-size:calc(var(--u) * 4.6);line-height:1;padding:0}',
      '#tea .tc-lock.open{background:#d9f5c8}',
      '#tea .tc-flow{position:absolute;z-index:3;width:calc(var(--u) * 1.5);transform:translateX(-50%);border-radius:4px;animation:tcFlow .25s linear infinite alternate;pointer-events:none}',
      '#tea .tc-gauge{position:absolute;z-index:6;border-radius:99px;background:#fff8ec;box-shadow:0 2px 6px #0005;overflow:hidden;pointer-events:none}',
      '#tea .tc-gauge i{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#bfe9ff,#5fb6e8);transition:height .08s linear}',
      '#tea .tc-gauge b{position:absolute;left:-10%;right:-10%;height:0;border-top:calc(var(--u) * .7) dashed #e0412a}',
      '#tea .tc-bar{position:absolute;z-index:7;left:20%;right:20%;top:10%;height:calc(var(--u) * 6);border-radius:99px;background:#fff8ec;box-shadow:0 2px 6px #0005;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:calc(var(--u) * 3.6)}',
      '#tea .tc-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffb347,#ff7a1a);transition:width .2s linear}',
      '#tea .tc-bar.tea i{background:linear-gradient(90deg,#e0a45a,#9a4f17)}',
      '#tea .tc-bar span{position:relative}',
      '#tea .tc-glow{position:absolute;width:22%;height:5%;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(ellipse,#ffb23acc 0,#ff7a1a66 45%,#ff7a1a00 72%);filter:blur(3px);animation:tcGlow .5s ease-in-out infinite alternate;pointer-events:none}',
      '#tea .tc-fl{position:absolute;z-index:3;width:calc(var(--u) * 2.3);height:calc(var(--u) * 4.6);transform:translate(-50%,-92%) rotate(var(--r,0deg)) scale(var(--s,1));transform-origin:50% 92%;background:url("data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 20 40\'><defs><linearGradient id=\'a\' x1=\'0\' y1=\'1\' x2=\'0\' y2=\'0\'><stop offset=\'0\' stop-color=\'%234a9bff\'/><stop offset=\'.22\' stop-color=\'%23ff7a1a\'/><stop offset=\'1\' stop-color=\'%23ff4a10\'/></linearGradient><linearGradient id=\'b\' x1=\'0\' y1=\'1\' x2=\'0\' y2=\'0\'><stop offset=\'0\' stop-color=\'%23bfe3ff\'/><stop offset=\'.3\' stop-color=\'%23fff3a0\'/><stop offset=\'1\' stop-color=\'%23ffc22e\'/></linearGradient></defs><path d=\'M10 1C12 9 19 15 19 27a9 9 0 0 1-18 0C1 19 6 15 7 9c1 3 2 5 3 5C10 10 9 5 10 1z\' fill=\'url(%23a)\'/><path d=\'M10 14c1.5 5 5 8 5 14a5 5 0 0 1-10 0c0-5 3.5-8 5-14z\' fill=\'url(%23b)\'/></svg>") no-repeat center/contain;filter:drop-shadow(0 0 3px #ff9a2e);animation:tcFl .24s ease-in-out infinite alternate;pointer-events:none}',
      '#tea .tc-steam{position:absolute;z-index:6;width:calc(var(--u) * 7);height:calc(var(--u) * 7);border-radius:50%;background:#ffffffaa;filter:blur(calc(var(--u) * 1.4));pointer-events:none;animation:tcSteam 2.2s ease-out infinite}',
      '#tea .tc-bub{position:absolute;z-index:6;width:calc(var(--u) * 4);height:calc(var(--u) * 4);border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#d6f2ff 60%,#9fd8f5);opacity:.9;pointer-events:none;animation:tcBub .9s ease-out forwards}',
      '#tea .tc-water{position:absolute;z-index:3;left:56.4%;top:52.2%;width:calc(var(--u) * 1.6);height:9%;transform:translateX(-50%);border-radius:4px;background:linear-gradient(#bfe9ffcc,#7fcaf0cc);animation:tcFlow .25s linear infinite alternate;pointer-events:none}',
      '#tea .tc-shine{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);font-size:calc(var(--u) * 8)}',
      '#tea .tc-hang{position:absolute;pointer-events:none}#tea .tc-hang>img{display:block;width:100%;filter:drop-shadow(2px 4px 3px #0005)}',
      '#tea .tc-hang.new>img{animation:tcSwing .7s ease-out}',
      '#tea .tc-shadow{filter:brightness(0) opacity(.28) !important}',
      // 杯子（SVG，100×192 和 dish_bubble_tea 250×480 同比例）
      '#tea .tc-cup{position:absolute;transform:translate(-50%,-50%);pointer-events:none;aspect-ratio:100/192}',
      '#tea .tc-cup svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}',
      '#tea .tc-cup .tc-lid{position:absolute;left:-1%;width:102%;top:-6%}',
      '#tea .tc-cup .tc-top{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}',
      // 12-15 家長：湯杓、夾子、菜瓜布拿起來後跟著手指走（比照料理教室盛湯）
      '#tea .tc-hold{position:absolute;z-index:8;pointer-events:none;filter:drop-shadow(0 6px 6px #0006)}#tea .tc-hold>img{display:block;width:100%}',
      '#tea .tc-hold i{position:absolute;opacity:0;transition:opacity .2s}#tea .tc-hold.full i{opacity:1}',
      '#tea .tc-hold.ladle i{left:15%;top:58%;width:30%;height:16%;border-radius:50%;background:radial-gradient(circle at 30% 35%,#fff3c4 0 10%,#e0a332 11% 30%,transparent 31%) 0 0/34% 60%,radial-gradient(ellipse,#8a5214,#5a3408)}',
      '#tea .tc-hold.tongs i{left:4%;top:68%;width:22%;height:20%;border-radius:4px;background:linear-gradient(135deg,#f6fdff,#a9dcf2);border:2px solid #fff;transform:rotate(18deg)}',
      '#tea .tc-cup .tc-dish{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 3px 4px #0005)}',
      '#tea .tc-cup .new{animation:tcDrop .35s ease-out}',
      // 12-15 家長：封杯打勾後跳出小視窗，放正式的珍珠奶茶美術圖
      '#tea .tc-pop{position:absolute;inset:0;z-index:20;display:grid;place-items:center;background:#0006;animation:tcFade .25s ease-out}',
      '#tea .tc-pop-card{width:min(78%,320px);display:grid;justify-items:center;gap:8px;padding:14px 14px 16px;border-radius:20px;background:#fffaf0;box-shadow:0 10px 30px #0007;animation:tcCard .4s cubic-bezier(.2,1.4,.4,1)}',
      '#tea .tc-pop-card img{width:78%;aspect-ratio:1;object-fit:contain}',
      '#tea .tc-pop-card b{font-size:1.15rem;color:#6a3a1a;text-align:center}',
      '#tea .tc-pop-card .btn{width:100%}',
      '@keyframes tcFade{from{opacity:0}to{opacity:1}}',
      '@keyframes tcCard{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}',
      '#tea .tc-pour{position:absolute;z-index:5;pointer-events:none;transition:left .25s,top .25s,transform .25s}',
      '#tea .tc-pour>img{display:block;width:100%;filter:drop-shadow(0 4px 4px #0005)}',
      '#tea .tc-bench{position:relative;margin:6px 10px 0;border-radius:16px;background:#8a5a3a;box-shadow:inset 0 3px 0 #ffffff33}',
      '#tea .tc-tray{display:flex;align-items:center;gap:6px;min-height:74px;padding:6px 8px;overflow-x:auto}',
      '#tea .tc-tray>span{display:none}',
      '#tea .tc-tip{position:absolute;inset:0;display:flex;align-items:center;margin:0;padding:4px 14px;color:#fff8ec;font-size:17px;line-height:1.35;pointer-events:none}',
      '#tea .tc-tip.warn{color:#ffe08a}',
      '#tea .tc-bench.has .tc-tip{display:none}',
      '#tea .tc-bench.has .tc-tip.pop{display:block;inset:auto 6px calc(100% + 8px) 6px;z-index:9;padding:8px 12px;border-radius:14px;background:#fff8ec;color:#4a2d1c;font-size:15px;box-shadow:0 4px 12px #0006;animation:tcTipIn .25s ease-out}',
      '#tea .tc-bench.has .tc-tip.pop.warn{background:#ffe2d6;color:#9a3a22}',
      '#tea .tc-ti{position:relative;flex:none;width:64px;height:62px;border:none;border-radius:12px;background:#fff8ec;font:inherit;font-size:11px;padding:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#4a2d1c;touch-action:none}',
      '#tea .tc-ti img{width:42px;height:42px;object-fit:contain;pointer-events:none}',
      '#tea .tc-ti.pick{outline:4px solid #ffd23f}',
      '#tea .tc-ti.off{opacity:.55}',
      '#tea .tc-ti b{position:absolute;top:-2px;right:2px;font-size:16px}',
      '#tea .tc-recipe{margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:5px 6px;border-radius:16px;background:#fffdf6;box-shadow:0 2px 6px #0004}',
      '#tea .tc-recipe>p{margin:0 0 3px;font-size:13px;color:#8a5a3a;display:flex;align-items:center;gap:6px}',
      '#tea .tc-recipe>p>span{flex:1;min-width:0}',
      '#tea .tc-hint{flex:none;border:none;border-radius:999px;background:#5aa5d8;color:#fff;font:inherit;font-size:13px;padding:4px 10px;box-shadow:0 2px 0 #2f6f99}',
      '#tea .tc-steps{display:grid;grid-template-columns:repeat(6,1fr);gap:3px}',
      '#tea .tc-ck{position:relative;border:2px solid #e3d3bb;border-radius:10px;background:#fff;font:inherit;font-size:11px;line-height:1.15;padding:3px 1px;color:#4a2d1c;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0}',
      '#tea .tc-ck i{font-style:normal;font-size:17px}',
      '#tea .tc-ck u{text-decoration:none;width:18px;height:18px;border:2px solid #b98d5e;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:14px;color:#2e7d32}',
      '#tea .tc-ck.now{border-color:#ffb000;background:#fff6d6}',
      '#tea .tc-ck.ready{animation:tcWant 1s ease-in-out infinite alternate}',
      '#tea .tc-ck.done{background:#e5f6d8;border-color:#7bb35a}#tea .tc-ck.done u{border-color:#5aa53a;background:#fff}',
      '.tc-float{position:fixed;z-index:61;pointer-events:none;width:70px;height:70px;transform:translate(-50%,-80%);filter:drop-shadow(0 4px 4px #0006)}',
      '.tc-float img{width:100%;height:100%;object-fit:contain}',
      '#tea-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#tea-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;color:#4a2d1c}',
      '#tea-menu h2{margin:0 0 4px}#tea-menu p{margin:0 0 12px;font-size:14px}#tea-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}',
      '@keyframes tcPop{0%{transform:translate(-50%,-50%) scale(.3)}70%{transform:translate(-50%,-50%) scale(1.12)}100%{transform:translate(-50%,-50%) scale(1)}}',
      '@keyframes tcWant{from{box-shadow:0 0 0 2px #ffd23f88}to{box-shadow:0 0 0 5px #ffd23f,0 0 16px 6px #ffe46baa}}',
      '@keyframes tcFlow{from{opacity:.75}to{opacity:1}}',
      '@keyframes tcGlow{from{opacity:.7}to{opacity:1}}',
      '@keyframes tcFl{from{transform:translate(-50%,-92%) rotate(var(--r,0deg)) scale(var(--s,1)) scaleY(.85) skewX(-5deg)}to{transform:translate(-50%,-92%) rotate(var(--r,0deg)) scale(var(--s,1)) scaleY(1.1) skewX(5deg)}}',
      '@keyframes tcSteam{0%{transform:translate(-50%,0) scale(.5);opacity:0}30%{opacity:.85}100%{transform:translate(-50%,-260%) scale(1.5);opacity:0}}',
      '@keyframes tcBub{from{transform:translate(-50%,-50%) scale(.4);opacity:.95}to{transform:translate(-50%,-260%) scale(1.2);opacity:0}}',
      '@keyframes tcSwing{0%{transform:rotate(-8deg)}40%{transform:rotate(5deg)}70%{transform:rotate(-2deg)}100%{transform:none}}',
      '@keyframes tcDrop{from{transform:translateY(-30%);opacity:0}to{transform:none;opacity:1}}',
      '@keyframes tcTipIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
      '@media (prefers-reduced-motion:reduce){#tea .tc-fl,#tea .tc-steam,#tea .tc-glow,#tea .tc-t.want,#tea .tc-hb.want,#tea .tc-ck.ready{animation:none}}'
    ].join('\n');
    function style() { if (document.getElementById('tea-css')) return; var s = document.createElement('style'); s.id = 'tea-css'; s.textContent = CSS; document.head.appendChild(s); }

    /** 從第 d 步開始時（前面都做完了）廚房的樣子 */
    function base(d) {
      return {
        pot: { at: d >= 1 ? 'stove' : 'tray', st: d >= 4 ? 'dirty' : d >= 1 ? 'pearls' : 'empty' }, fire: false, heat: d >= 1 ? 1 : 0, cook: d >= 1 ? 1 : 0,
        teapot: { at: d >= 2 ? 'counter' : 'tray', st: d >= 3 ? 'dirty' : d >= 2 ? 'tea' : 'empty' }, steep: d >= 2 ? 1 : 0, bag: d >= 2 ? 'out' : 'tray',
        vessel: null, level: 0, lock: true,
        cup: { tea: d >= 3 ? LINE.tea : 0, milk: d >= 3 ? LINE.milk - LINE.tea : 0, pearls: d >= 4 ? 3 : 0, ice: d >= 4 ? 3 : 0, lid: d >= 5, straw: d >= 5, done: d >= 5 },
        hand: null, clean: {}, inSink: null, hung: {}
      };
    }

    /**
     * 主程式：回傳 Promise<{done:true}>；中途按「離開」回傳 {done:false}
     * opt.from：存檔點（0／1／2）；opt.onSave(k)：到存檔點時呼叫；opt.exit：右上角有「離開」；opt.title
     */
    function play(child, opt) {
      opt = opt || {};
      style();
      var cur = FROM[opt.from | 0] || 0, ready = false, S = base(cur), name = child && child.name ? child.name : '小朋友';
      var el = document.createElement('div');
      el.id = 'tea'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '做黃金珍珠奶茶');
      el.innerHTML = '<div class="tc-top"><h2>' + h(opt.title || '🧋 做黃金珍珠奶茶') + '</h2><span class="tc-step" data-a="step"></span>' +
        (opt.exit ? '<button type="button" class="btn tc-exit" data-a="exit">離開</button>' : '') + '</div>' +
        '<div class="tc-stage" data-a="stage"></div>' +
        '<div class="tc-bench" data-a="bench"><div class="tc-tray" data-a="tray" aria-label="檯面"></div><p class="tc-tip" data-a="tip" aria-live="polite"></p></div>' +
        '<div class="tc-recipe" aria-label="食譜"><p><span>📖 做完一步，自己打勾</span><button type="button" class="tc-hint" data-a="hint">💡 提示</button></p><div class="tc-steps" data-a="recipe"></div></div>';
      document.body.appendChild(el);
      var $ = function (s) { return el.querySelector(s); };
      var stage = $('[data-a=stage]'), tray = $('[data-a=tray]'), recipe = $('[data-a=recipe]');
      var scene = 'prep', timers = [], on = {}, onCheck = null, picked = null, pour = null, scrubN = 0, popT = null, closed = false;
      function setU() { el.style.setProperty('--u', (stage.clientWidth / 100) + 'px'); }
      setU(); window.addEventListener('resize', setU);
      function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
      function tip(t, warn) {
        var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn);
        p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
        clearTimeout(popT); popT = later(function () { p.classList.remove('pop'); }, warn ? 3000 : 2500);
      }
      function shake(t) { if (t && t.animate) t.animate([{ marginLeft: '-6px' }, { marginLeft: '6px' }, { marginLeft: '0' }], { duration: 300 }); }
      $('[data-a=hint]').addEventListener('click', function () { var p = $('[data-a=tip]'); tip(p.textContent, p.classList.contains('warn')); });

      // ---------- 食譜（下方 6 格；做完才能勾） ----------
      var NOT_READY = [
        function () { return S.pot.st === 'empty' ? '鍋子還沒裝水喔！' : S.heat < 1 ? '水還沒煮滾喔！' : S.pot.st !== 'pearls' ? '還沒把珍珠倒進鍋裡！' : S.cook < 1 ? '珍珠還沒煮好，再等一下下！' : '珍珠煮好了，記得先關火，再打勾喔！'; },
        function () { return S.teapot.st === 'empty' ? '茶壺還沒裝熱水喔！' : S.bag !== 'out' ? (S.steep < 1 ? '茶還在泡，等茶色變深！' : '記得把茶包拿出來！') : '泡好了！'; },
        function () { return S.cup.tea < LINE.tea - TOL ? '紅茶還沒倒到第一條線喔！' : '牛奶還沒倒到第二條線喔！'; },
        function () { return '要 3 杓珍珠、3 塊冰塊喔！（現在珍珠 ' + S.cup.pearls + '、冰塊 ' + S.cup.ice + '）'; },
        function () { return !S.cup.lid ? '還沒蓋杯蓋喔！' : '還沒插吸管喔！'; },
        function () { return '還有東西沒洗好、工具沒放回原位喔！'; }
      ];
      function drawRecipe() {
        recipe.innerHTML = RECIPE.map(function (r, i) {
          var c = i < cur ? ' done' : i === cur ? ' now' + (ready ? ' ready' : '') : '';
          return '<button type="button" class="tc-ck' + c + '" data-ck="' + i + '" aria-label="第 ' + (i + 1) + ' 步 ' + r.name + (i < cur ? '（已打勾）' : '') + '"><i>' + r.icon + '</i>' + (r.short || r.name) + '<u>' + (i < cur ? '✔' : '') + '</u></button>';
        }).join('');
        $('[data-a=step]').textContent = cur < RECIPE.length ? '第 ' + (cur + 1) + '／' + RECIPE.length + ' 步' : '完成！';
        el.setAttribute('data-step', cur);
      }
      recipe.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ck]'); if (!b) return;
        var i = +b.getAttribute('data-ck');
        if (i < cur) { tip('「' + RECIPE[i].name + '」已經打勾了。'); return; }
        if (i > cur) { tip('先做第 ' + (cur + 1) + ' 步「' + RECIPE[cur].name + '」喔！', true); shake(b); return; }
        if (!ready || !onCheck) { tip(NOT_READY[i](), true); shake(b); return; }
        var f = onCheck; onCheck = null; f();
      });
      function waitCheck() {
        ready = true; on = {}; setPick(null); drawRecipe(); draw();
        tip('做好了！替「' + RECIPE[cur].name + '」打勾！');
        return new Promise(function (r) {
          onCheck = function () {
            ready = false; cur++;
            if (SAVE_AT[cur] && opt.onSave) opt.onSave(SAVE_AT[cur]);
            drawRecipe(); tip('打勾了！（' + cur + '／' + RECIPE.length + '）'); r();
          };
        });
      }

      // ---------- 畫面 ----------
      function go(n) { scene = n; stage.style.backgroundImage = 'url(' + K + 'zoom_' + (n === 'hooks' ? 'prep' : n) + '.webp)'; stage.setAttribute('aria-label', { prep: '備料檯', stove: '瓦斯爐', sink: '水槽', hooks: '工具掛架' }[n]); stage.setAttribute('data-scene', n); draw(); }
      function target(t, p, w, hgt, label, extra) {
        return '<button type="button" class="tc-t' + (extra || '') + '" data-t="' + t + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + w + '%;height:' + hgt + '%" aria-label="' + label + '"></button>';
      }
      function holdBtn(t, p, w, hgt, label, box, want) {
        return '<button type="button" class="tc-hb' + (box ? ' box' : '') + (pour && pour.btn === t ? ' on' : '') + (want ? ' want' : '') + '" data-hold="' + t + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + w + '%;height:' + hgt + '%" aria-label="' + label + '"></button>';
      }
      /** 杯子：透明杯（梯形）、2 條線、液體（紅茶色 → 加牛奶變奶茶色）、珍珠、冰塊、杯蓋、吸管 */
      function cupHtml(p, lines) {
        var c = S.cup, w = p[2];
        if (c.done) return '<div class="tc-cup" data-cup style="' + at(p) + '">' + im(IMG.dish, 'tc-dish') + '</div>';
        // 12-15 家長：杯子做成 2.5D（稍微從上往下看）：杯口、杯底是橢圓，杯身左暗右亮＋玻璃反光，液面是橢圓，珍珠是有光影的小球、冰塊是立體方塊
        var RT = 40, RB = 180, Y = function (f) { return RB - f * (RB - RT - 8); };
        var HW = function (y) { return 42 - (y - RT) / (RB - RT) * 10; }, RY = function (y) { return 7 - (y - RT) / (RB - RT) * 1.5; };
        var X0 = function (y) { return 50 - HW(y); }, X1 = function (y) { return 50 + HW(y); };
        var n = function (v) { return v.toFixed(1); };
        /** 高度 y 的橢圓前半圈（從左到右，經過靠近我們的那一邊） */
        var front = function (y) { return 'M' + n(X0(y)) + ' ' + n(y) + ' A' + n(HW(y)) + ' ' + n(RY(y)) + ' 0 0 0 ' + n(X1(y)) + ' ' + n(y); };
        var body = 'M8 40 L18 180 A32 5.5 0 0 0 82 180 L92 40 A42 7 0 0 0 8 40 Z';
        var fill = c.tea + c.milk, ly = Y(Math.min(fill, 1)), mix = fill > 0 ? c.milk / fill : 0;
        var rgb = [Math.round(154 + (236 - 154) * mix), Math.round(79 + (196 - 79) * mix), Math.round(23 + (140 - 23) * mix)];
        var col = 'rgb(' + rgb.join(',') + ')', top = 'rgb(' + rgb.map(function (v) { return Math.min(255, v + 34); }).join(',') + ')';
        var o = '<svg viewBox="0 0 100 192" aria-hidden="true"><defs>' +
          '<clipPath id="tcCup"><path d="' + body + '"/></clipPath>' +
          '<linearGradient id="tcShade" x1="0" x2="1"><stop offset="0" stop-color="#3a1e08" stop-opacity=".38"/><stop offset=".22" stop-color="#3a1e08" stop-opacity=".08"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#3a1e08" stop-opacity=".3"/></linearGradient>' +
          '<radialGradient id="tcPearl" cx=".36" cy=".32" r=".7"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#e0a332"/><stop offset="1" stop-color="#7a4a0c"/></radialGradient>' +
          '</defs>' +
          '<ellipse cx="50" cy="183" rx="38" ry="6" fill="#00000033"/>' +   // 桌上的影子
          '<path d="' + body + '" fill="#ffffff2e"/>' +                      // 玻璃（後面）
          '<path d="M8 40 A42 7 0 0 1 92 40" fill="none" stroke="#ffffff88" stroke-width="1.4"/>';   // 杯口後半圈
        if (fill > 0) {
          o += '<g clip-path="url(#tcCup)"><path d="M' + n(X0(ly)) + ' ' + n(ly) + ' L18 180 A32 5.5 0 0 0 82 180 L' + n(X1(ly)) + ' ' + n(ly) + ' A' + n(HW(ly)) + ' ' + n(RY(ly)) + ' 0 0 1 ' + n(X0(ly)) + ' ' + n(ly) + ' Z" fill="' + col + '"/>' +
            '<ellipse cx="50" cy="' + n(ly) + '" rx="' + n(HW(ly) - 0.6) + '" ry="' + n(RY(ly) - 0.4) + '" fill="' + top + '"/>' +
            '<ellipse cx="44" cy="' + n(ly - 1) + '" rx="' + n(HW(ly) * 0.45) + '" ry="1.4" fill="#ffffff40"/></g>';
        }
        var pearlAt = [[30, 176], [44, 178], [58, 178], [71, 175], [37, 168], [51, 170], [64, 168], [28, 162], [45, 161], [60, 161], [72, 160], [36, 154], [52, 153], [66, 153], [44, 146]];
        pearlAt.slice(0, c.pearls * 5).sort(function (a, b) { return a[1] - b[1]; }).forEach(function (q) {   // 後面的先畫，前面的蓋上去
          o += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="5.4" fill="url(#tcPearl)"><title>珍珠</title></circle><circle cx="' + (q[0] - 1.8) + '" cy="' + (q[1] - 2) + '" r="1.2" fill="#fffbe6"/>';
        });
        var iceAt = [[34, -6, -14], [60, -3, 12], [47, 7, 28]];
        for (var j = 0; j < c.ice; j++) {
          var ix = iceAt[j][0], iy = Math.min(ly, 120) + iceAt[j][1], s0 = 8;
          // 立體冰塊：上面最亮、左邊、右邊（半透明）
          o += '<g transform="rotate(' + iceAt[j][2] + ' ' + ix + ' ' + n(iy) + ')" opacity=".92">' +
            '<path d="M' + (ix - s0) + ' ' + n(iy - 3) + ' L' + ix + ' ' + n(iy - 7) + ' L' + (ix + s0) + ' ' + n(iy - 3) + ' L' + ix + ' ' + n(iy + 1) + ' Z" fill="#f6fdff" stroke="#fff" stroke-width=".8"/>' +
            '<path d="M' + (ix - s0) + ' ' + n(iy - 3) + ' L' + ix + ' ' + n(iy + 1) + ' L' + ix + ' ' + n(iy + 10) + ' L' + (ix - s0) + ' ' + n(iy + 6) + ' Z" fill="#cfeefc" stroke="#fff" stroke-width=".8"/>' +
            '<path d="M' + ix + ' ' + n(iy + 1) + ' L' + (ix + s0) + ' ' + n(iy - 3) + ' L' + (ix + s0) + ' ' + n(iy + 6) + ' L' + ix + ' ' + n(iy + 10) + ' Z" fill="#a9dcf2" stroke="#fff" stroke-width=".8"/></g>';
        }
        o += '<path d="' + body + '" fill="url(#tcShade)" clip-path="url(#tcCup)"/>';   // 杯身明暗
        if (lines) [LINE.tea, LINE.milk].forEach(function (f, i) {
          var y = Y(f); o += '<path d="' + front(y) + '" fill="none" stroke="' + (i ? '#ffffff' : '#ffd23f') + '" stroke-width="1.8" stroke-dasharray="4 3"/><text x="' + n(X1(y) + 4) + '" y="' + n(y + 3) + '" font-size="9" fill="#fff" stroke="#4a2d1c" stroke-width=".6" font-weight="700">' + (i + 1) + '</text>';
        });
        if (c.straw) o += straw(-1);   // 12-15 家長：吸管要插進杯子裡（杯子裡這一段隔著玻璃看）
        o += '<path d="M8 40 L18 180 A32 5.5 0 0 0 82 180 L92 40" fill="none" stroke="#ffffffcc" stroke-width="2"/>' +   // 杯身外框、杯底前半圈
          '<path d="M8 40 A42 7 0 0 0 92 40" fill="none" stroke="#ffffffee" stroke-width="2.4"/>' +                            // 杯口前半圈
          '<path d="M15 54 Q18 116 23 170" fill="none" stroke="#ffffffaa" stroke-width="3.4" stroke-linecap="round"/>' +        // 左邊長反光
          '<path d="M81 60 Q79 100 77 132" fill="none" stroke="#ffffff66" stroke-width="1.6" stroke-linecap="round"/></svg>';   // 右邊細反光
        if (c.lid) o += im(IMG.lid, 'tc-lid' + (S.newLid ? ' new' : ''));
        if (c.straw) o += '<svg class="tc-top' + (S.newStraw ? ' new' : '') + '" viewBox="0 0 100 192" aria-hidden="true">' + straw(STRAW_IN) + '</svg>';   // 穿過杯蓋、露在外面的那一段
        S.newLid = S.newStraw = false;
        return '<div class="tc-cup" data-cup data-fill="' + fill.toFixed(3) + '" data-pearls="' + c.pearls + '" data-ice="' + c.ice + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + w + '%">' + o + '</div>';
      }
      /**
       * 吸管（杯子 viewBox 座標）：從杯底珍珠旁邊斜斜往上，穿過杯蓋頂。fromY＝從哪個高度往上畫（-1＝整根、隔著玻璃淡一點）
       * 粗吸管：米白底＋橘色斜條紋，跟正式圖的吸管同色
       */
      var STRAW = [[47, 170], [62, -64]], STRAW_IN = -8;
      function straw(fromY) {
        var a = STRAW[0], b = STRAW[1], xAt = function (y) { return a[0] + (a[1] - y) / (a[1] - b[1]) * (b[0] - a[0]); };
        var y0 = fromY < 0 ? a[1] : fromY, x0 = xAt(y0), inside = fromY < 0;
        var ln = function (st, w, extra) { return '<line x1="' + x0.toFixed(1) + '" y1="' + y0 + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + st + '" stroke-width="' + w + '"' + (extra || ' stroke-linecap="round"') + '/>'; };
        var o = '<g' + (inside ? ' opacity=".6"' : '') + '>' + ln('#b8784a', 13.4) + ln('#fff3e0', 12) + ln('#e8743a', 12, ' stroke-dasharray="7 7" stroke-linecap="butt"') +
          ln('#ffffff99', 2.6, ' stroke-linecap="round" transform="translate(-3.2 0)"') + '</g>';
        if (!inside) o += '<ellipse cx="' + x0.toFixed(1) + '" cy="' + (y0 + 1) + '" rx="9" ry="3" fill="#ffffff55" stroke="#ffffffaa" stroke-width="1"/>' +   // 杯蓋上的小孔
          '<ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="5.6" ry="2.2" fill="#b8784a"/>';   // 吸管口
        return o;
      }
      /** 瓦斯爐的爐火：火舌底部沿著鍋子的弧形底部排（12-15 家長：跟料理教室煮湯一樣）＋暖光
       *  量 tea_pot_*.webp（512×410）的鍋底輪廓：圖寬比例 → 鍋底在圖高的比例；左右對稱 */
      var PB = [[0.15, 0.72], [0.2, 0.832], [0.25, 0.893], [0.3, 0.932], [0.35, 0.961], [0.4, 0.978], [0.45, 0.988], [0.5, 0.993]];
      function by(f) { f = f > 0.5 ? 1 - f : f; for (var i = 1; i < PB.length; i++) if (f <= PB[i][0]) { var a = PB[i - 1], b = PB[i]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); } return PB[PB.length - 1][1]; }
      function flames(p) {
        var W = p[2], H = W * 410 / 512 * 0.8, top = p[1] - H / 2;   // 特寫 1080×1350：高度% ＝ 寬度% × 0.8
        var o = '<i class="tc-glow" style="left:' + p[0] + '%;top:' + (top + by(0.5) * H).toFixed(2) + '%"></i>';
        for (var k = 0; k < 9; k++) {
          var f = 0.19 + 0.62 * k / 8, x = p[0] + (f - 0.5) * W, y = top + by(f) * H + 0.5,
            slope = (by(f + 0.01) - by(f - 0.01)) / 0.02 * (410 / 512) * 0.8, r = -Math.atan(slope) * 180 / Math.PI * 0.7, sc = 0.7 + 0.3 * (1 - Math.abs(f - 0.5) / 0.31);
          o += '<i class="tc-fl" style="left:' + x.toFixed(2) + '%;top:' + y.toFixed(2) + '%;--s:' + sc.toFixed(2) + ';--r:' + r.toFixed(1) + 'deg;animation-delay:-' + ((k * 0.37) % 0.44).toFixed(2) + 's"></i>';
        }
        return o;
      }
      function draw() {
        if (closed) return;
        var o = '';
        if (scene === 'prep' && cur <= 1) {
          o += '<div class="tc-o" style="' + at(P.disp) + '">' + im(IMG.disp) + '</div>';
          var v = S.vessel;
          if (v) {
            var vp = P.under[v], src = v === 'pot' ? IMG.pot(S.pot.st) : IMG.teapot(S.teapot.st === 'empty' ? 'open' : S.teapot.st);   // 12-15 家長：空茶壺放到飲水機下面，蓋子要打開
            o += '<div class="tc-o new" data-vessel="' + v + '" style="' + at(vp) + '">' + im(src) + '</div>';
            var g = P.gauge;
            o += '<div class="tc-gauge" data-level="' + S.level.toFixed(3) + '" style="left:' + g[0] + '%;top:' + g[1] + '%;width:' + g[2] + '%;height:' + g[3] + '%"><i style="height:' + Math.min(100, S.level / 1 * 100).toFixed(1) + '%"></i><b style="bottom:' + (LINE[v] * 100) + '%"></b></div>';
            if (pour) o += '<i class="tc-flow" style="left:' + P.spout[0] + '%;top:' + P.spout[1] + '%;height:4%;background:' + (pour.btn === 'red' ? 'linear-gradient(#ffe0d0cc,#ffb5a0cc)' : 'linear-gradient(#bfe9ffcc,#7fcaf0cc)') + '"></i>';
            o += holdBtn('blue', P.blue, 7, 5.6, '藍色常溫水按鈕（按住出水）', false, v === 'pot' && S.level < LINE.pot - TOL);
            o += holdBtn('red', P.red, 7, 5.6, '紅色熱水按鈕（按住出水）', false, v === 'teapot' && !S.lock && S.level < LINE.teapot - TOL);
            o += '<button type="button" class="tc-lock' + (S.lock ? '' : ' open') + '" data-t="lock" style="left:' + P.lock[0] + '%;top:' + P.lock[1] + '%" aria-label="' + (S.lock ? '熱水安全鎖（鎖著）' : '熱水安全鎖（打開了）') + '">' + (S.lock ? '🔒' : '🔓') + '</button>';
          } else if (S.teapot.at !== 'counter') o += target('disp', [P.under.pot[0], P.under.pot[1] - 2], 26, 20, '飲水機下面', on.drop ? ' want' : '');   // 12-15 家長：放茶包時只亮茶壺，飲水機不要亮框
          if (S.teapot.at === 'counter') {
            o += '<div class="tc-o" data-teapot style="' + at(P.steep) + '">' + im(IMG.teapot(S.teapot.st === 'steep' ? 'water' : S.teapot.st)) +
              (S.teapot.st === 'steep' ? im(IMG.teapot('steep'), 'tc-fade', 'opacity:' + S.steep.toFixed(2)) : '') + '</div>';
            if (S.bag === 'tray') o += target('teapot', P.steep, 26, 20, '茶壺');
            if (S.bag === 'in') o += target('bag', [P.steep[0] + 2, P.steep[1] - 4], 16, 14, '茶包的線（拿出茶包）', S.steep >= 1 ? ' want' : '');
            if (S.teapot.st === 'steep') o += '<div class="tc-bar tea" data-bar><i style="width:' + Math.round(S.steep * 100) + '%"></i><span>' + (S.steep >= 1 ? '茶泡好了！' : '泡茶中…') + '</span></div>';
          }
        } else if (scene === 'prep') {
          o += cupHtml(P.cup, cur === 2);
          if (cur === 2) {
            var pt = pour && pour.btn === 'teapot', pm = pour && pour.btn === 'milk';
            o += '<div class="tc-pour" style="left:' + (pt ? 72 : P.cup3tea[0] - P.cup3tea[2] / 2) + '%;top:' + (pt ? 29 : P.cup3tea[1] - 8) + '%;width:' + P.cup3tea[2] + '%;transform:rotate(' + (pt ? -38 : 0) + 'deg)">' + im(IMG.teapot(S.cup.tea >= LINE.tea - TOL ? 'dirty' : 'tea')) + '</div>';
            o += '<div class="tc-pour" style="left:' + (pm ? 50 : P.cup3milk[0] - P.cup3milk[2] / 2) + '%;top:' + (pm ? 20 : P.cup3milk[1] - 11) + '%;width:' + P.cup3milk[2] + '%;transform:rotate(' + (pm ? 62 : 0) + 'deg)">' + im(IMG.milk) + '</div>';
            if (pour) o += '<i class="tc-flow" style="left:' + (pt ? 70.5 : 66) + '%;top:' + (pt ? 36 : 30) + '%;height:' + Math.max(4, (pt ? 61 : 64) - 33 - (S.cup.tea + S.cup.milk) * 26) + '%;background:' + (pt ? '#9a4f17' : '#fbf6ea') + '"></i>';
            o += holdBtn('teapot', P.cup3tea, 22, 18, '茶壺（按住倒紅茶）', true, S.cup.tea < LINE.tea - TOL);
            o += holdBtn('milk', P.cup3milk, 14, 22, '牛奶瓶（按住倒牛奶）', true, S.cup.tea >= LINE.tea - TOL);
          } else o += target('cup', P.cup, 22, 34, '杯子');
        } else if (scene === 'stove') {
          if (S.pot.at === 'stove') o += '<div class="tc-o" data-pot="' + S.pot.st + '" style="' + at(P.pot) + '">' + im(IMG.pot(S.pot.st)) + '</div>';
          if (S.fire) o += flames(P.pot) + [36, 41, 46].map(function (x, k) { return '<i class="tc-steam" style="left:' + x + '%;top:40%;animation-delay:' + (k * 0.7) + 's"></i>'; }).join('');
          if (S.pot.at === 'stove') o += target('pot', P.pot, 28, 20, '珍珠鍋');
          else o += target('burner', [P.pot[0], P.pot[1] + 2], 28, 16, '瓦斯爐的爐口', on.drop ? ' want' : '');
          if (cur === 0) o += target('knob', [P.knob[0], P.knob[1]], P.knob[2], P.knob[3], '爐火旋鈕', S.pot.at === 'stove' && (!S.fire && S.heat < 1 || S.fire && S.cook >= 1) ? ' want' : '');
          if (cur === 3) {
            o += '<div class="tc-o" style="' + at(P.bucket) + '">' + im(IMG.bucket) + '</div>' + target('bucket', P.bucket, 17, 16, '冰塊桶');
            o += cupHtml(P.cup4, false) + target('cup', P.cup4, 17, 26, '杯子');
          }
          if (S.fire) o += '<div class="tc-bar" data-bar style="pointer-events:none"><i style="width:' + Math.round((S.pot.st === 'pearls' ? S.cook : S.heat) * 100) + '%"></i><span>' +
            (S.pot.st === 'pearls' ? (S.cook >= 1 ? '珍珠浮起來了！' : '珍珠咕嘟咕嘟…') : S.heat >= 1 ? '水滾了！' : '燒水中…') + '</span></div>';
        } else if (scene === 'sink') {
          o += target('sink', [P.sinkT[0], P.sinkT[1]], P.sinkT[2], P.sinkT[3], '水槽');
          if (S.inSink) {
            var it = S.inSink, done = S.clean[it];
            o += '<div class="tc-o" data-in="' + it + '" style="' + at(P.sinkIn[it]) + '">' + im(it === 'pot' ? IMG.pot(done ? 'clean' : 'dirty') : IMG.teapot(done ? 'clean' : 'dirty')) + (done ? '<b class="tc-shine">✨</b>' : '') + '</div><i class="tc-water"></i>';
            if (!done) o += target('scrub', [P.sinkIn[it][0], P.sinkIn[it][1]], 30, 20, '在' + TOOL[it] + '上刷一刷');
          }
          if (!(hold && hold.kind === 'sponge')) o += '<div class="tc-o" style="' + at(P.sponge) + '">' + im(IMG.sponge) + '</div>';
          if (S.inSink && !S.clean[S.inSink] && !hold) o += target('sponge', P.sponge, 18, 12, '菜瓜布', ' want');   // 12-15 家長：用場景裡的菜瓜布洗（比照料理教室）
        } else if (scene === 'hooks') {
          Object.keys(P.slot).forEach(function (id) {
            var p = P.slot[id];
            o += '<div class="tc-hang' + (S.hung[id] ? ' new' : '') + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%;transform-origin:' + (p[3] * 100) + '% ' + (p[4] * 100) + '%;transform:translate(-' + (p[3] * 100) + '%,-' + (p[4] * 100) + '%) rotate(' + p[5] + 'deg)">' + im(IMG[id], S.hung[id] ? '' : 'tc-shadow') + '</div>';
            if (!S.hung[id]) o += target('slot-' + id, [p[0], p[1] + p[6] / 2 - 1], p[7], p[6] + 4, TOOL[id] + '的影子');
          });
          o += cupHtml([80, 52, 16], false);
        }
        stage.innerHTML = o;
        if (hold) stage.appendChild(hold.el);
        drawTray();
      }
      function ti(id, src, label, can, mark) {
        return '<button type="button" class="tc-ti' + (can ? '' : ' off') + (picked === id ? ' pick' : '') + '"' + (can ? ' data-drag="' + id + '"' : '') + ' aria-label="' + label + '">' + im(src) + label + (mark ? '<b>' + mark + '</b>' : '') + '</button>';
      }
      function drawTray() {
        var o = (S.tray || []).map(function (x) { return ti(x.id, x.src, x.label, x.can !== false, x.mark); }).join('');
        tray.innerHTML = o || '<span></span>';
        $('[data-a=bench]').classList.toggle('has', !!tray.querySelector('.tc-ti'));
      }
      function setTray(list) { S.tray = list; draw(); }

      // ---------- 拖放：從檯面拖到場景上的目標，或點一下、再點目標（和料理教室一樣） ----------
      function targets() { return [].slice.call(stage.querySelectorAll('.tc-t')); }
      function setPick(id) { picked = id; tray.querySelectorAll('[data-drag]').forEach(function (b) { b.classList.toggle('pick', b.getAttribute('data-drag') === id); }); targets().forEach(function (t) { t.classList.toggle('can', !!id); }); }
      function hit(x, y) {
        var best = null, bd = Infinity;
        targets().forEach(function (t) {
          var r = t.getBoundingClientRect(), mx = Math.max(r.width * 0.2, 14), my = Math.max(r.height * 0.2, 14);
          if (x < r.left - mx || x > r.right + mx || y < r.top - my || y > r.bottom + my) return;
          var d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
          if (d < bd) { bd = d; best = t; }
        });
        return best;
      }
      /**
       * 12-15 家長：拿在手上的工具（湯杓、夾子、菜瓜布），比照料理教室盛湯：點一下拿起來，在場景上按住移動就跟著手指走。
       * o：w＝圖寬（場景 %）、ax／ay＝手指在圖上的位置、hx／hy＝工具作用的點（杓子、夾子尖、菜瓜布中間）、x0／y0＝一開始的位置、at(手指 x, y, 作用點 x, y, 剛按下)
       */
      var hold = null;
      function holdStart(kind, o) {
        holdDrop();
        var d = document.createElement('div'); d.className = 'tc-hold ' + kind; d.setAttribute('data-holding', kind);
        d.style.width = o.w + '%'; d.innerHTML = im(IMG[kind]) + (kind === 'sponge' ? '' : '<i></i>');
        hold = Object.assign({ kind: kind, el: d, down: false }, o);
        d.style.left = (o.x0 - o.ax * o.w) + '%'; d.style.top = (o.y0 - o.ay * o.w) + '%';
        stage.appendChild(d);
      }
      function holdMove(x, y, first) {
        if (!hold) return;
        var r = stage.getBoundingClientRect(), px = (x - r.left) / r.width * 100, py = (y - r.top) / r.height * 100;
        hold.el.style.left = (px - hold.ax * hold.w) + '%'; hold.el.style.top = (py - hold.ay * hold.w * r.width / r.height) + '%';
        var b = hold.el.getBoundingClientRect();
        if (hold.at) hold.at(x, y, b.left + hold.hx * b.width, b.top + hold.hy * b.height, first);
      }
      function holdDrop() { if (hold) { hold.el.remove(); hold = null; } }
      function inRect(t, x, y) { if (!t) return false; var r = t.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
      /** 手指或工具作用點碰到哪個目標（先看手指，再看工具） */
      function touching(names, x, y, hx, hy) {
        var ts = names.map(function (n) { return stage.querySelector('[data-t=' + n + ']'); });
        for (var k = 0; k < ts.length; k++) if (inRect(ts[k], x, y)) return names[k];
        for (k = 0; k < ts.length; k++) if (inRect(ts[k], hx, hy)) return names[k];
        return null;
      }
      el.addEventListener('pointerdown', function (e) {
        if (!hold || e.target.closest('[data-a=tray]') || !stage.contains(e.target) && e.target.isConnected) return;
        hold.down = true; holdMove(e.clientX, e.clientY, true);
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
      });
      el.addEventListener('pointermove', function (e) { if (hold && hold.down) holdMove(e.clientX, e.clientY, false); });
      el.addEventListener('pointerup', function () { if (hold) hold.down = false; });
      el.addEventListener('pointercancel', function () { if (hold) hold.down = false; });

      var drag = null;
      tray.addEventListener('pointerdown', function (e) {
        var b = e.target.closest('[data-drag]'); if (!b) return;
        if (on.grab) { on.grab(b.getAttribute('data-drag'), e); try { el.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ } return; }
        drag = { id: b.getAttribute('data-drag'), x: e.clientX, y: e.clientY, moved: false, float: null, src: b.querySelector('img').getAttribute('src') };
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* 不支援就算了 */ }
      });
      tray.addEventListener('pointermove', function (e) {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        if (!drag.moved) { drag.moved = true; setPick(null); targets().forEach(function (t) { t.classList.add('can'); }); drag.float = document.createElement('div'); drag.float.className = 'tc-float'; drag.float.innerHTML = im(drag.src); el.appendChild(drag.float); }
        drag.float.style.left = e.clientX + 'px'; drag.float.style.top = e.clientY + 'px';
        var ht = hit(e.clientX, e.clientY); targets().forEach(function (s) { s.classList.toggle('hot', s === ht); });
      });
      function dragEnd(e) {
        if (!drag || on.grab) { drag = null; return; }
        var d = drag; drag = null;
        if (d.float) d.float.remove();
        targets().forEach(function (s) { s.classList.remove('hot', 'can'); });
        if (!d.moved) { setPick(picked === d.id ? null : d.id); if (picked && on.pick) on.pick(d.id); return; }
        if (e.type === 'pointercancel') return;
        var t = hit(e.clientX, e.clientY);
        if (t) act(d.id, t.getAttribute('data-t'));
        else if (on.miss) on.miss(d.id);
      }
      tray.addEventListener('pointerup', dragEnd); tray.addEventListener('pointercancel', dragEnd);
      stage.addEventListener('click', function (e) {
        var t = e.target.closest('[data-t]'); if (!t) return;
        act(picked, t.getAttribute('data-t'));
      });
      /** 點到／放到場景上的目標：item＝手上（檯面選的）東西，沒有就是 null */
      function act(item, t) {
        if (item && on.drop) { var keep = on.drop(item, t); if (!keep) setPick(null); else setPick(item); return; }
        if (on.tap) on.tap(t);
      }
      // 按住倒：按下開始、放開（手指在哪裡放開都算）停
      stage.addEventListener('pointerdown', function (e) {
        var b = e.target.closest('[data-hold]'); if (!b || !on.hold) return;
        e.preventDefault();
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
        on.hold(b.getAttribute('data-hold'));
      });
      function release() { if (pour) { var p = pour; pour = null; clearInterval(p.iv); p.stop(); draw(); } }
      stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
      document.addEventListener('pointerup', release);
      /**
       * 開始倒：每 50 毫秒加 rate／秒；放開時呼叫 stop()。倒超過線很多（+0.25）自動停（不會一直倒）
       * get／set：讀寫目前的量
       */
      function startPour(btn, rate, get, set, line, stop) {
        if (pour) return;
        pour = { btn: btn, stop: stop };
        pour.iv = setInterval(function () {
          set(get() + rate * 0.05 / (window.__cgpTeaFast ? 0.5 : 1));
          var c = stage.querySelector('.tc-gauge'); if (c) { c.setAttribute('data-level', S.level.toFixed(3)); c.firstChild.style.height = Math.min(100, S.level * 100).toFixed(1) + '%'; }
          var cp = stage.querySelector('.tc-cup[data-fill]');
          if (cp && (btn === 'teapot' || btn === 'milk')) draw();
          if (get() > line + 0.25) release();
        }, 50);
        draw();
      }
      /** 放開後判斷：剛好在線附近＝成功；不夠＝再按住倒；倒太多＝倒掉一些（back）再試一次 */
      function judge(v, line, back, overMsg) {
        if (v < line - TOL) { tip('還不夠，再按住倒一下，到線再放開！'); return 'low'; }
        if (v > line + TOL) { tip(overMsg || '哎呀，倒太多了！小莉幫你倒掉一點，再試一次。', true); return back; }
        return 'ok';
      }
      function bubble(t) {
        var r = stage.getBoundingClientRect(), q = t.getBoundingClientRect();
        for (var k = 0; k < 2; k++) { var b = document.createElement('i'); b.className = 'tc-bub'; b.style.left = ((q.left + q.width * (0.35 + Math.random() * 0.3) - r.left) / r.width * 100) + '%'; b.style.top = ((q.top + q.height * 0.4 - r.top) / r.height * 100) + '%'; stage.appendChild(b); later(function (x) { return function () { x.remove(); }; }(b), 950); }
      }
      /** 進度條（煮水、煮珍珠、泡茶）：ms 毫秒從 0 到 1 */
      function grow(get, set, ms, done) {
        var iv = setInterval(function () {
          if (closed) { clearInterval(iv); return; }
          set(Math.min(1, get() + 100 / (ms * fast())));
          var b = stage.querySelector('[data-bar] i'); if (b) b.style.width = Math.round(get() * 100) + '%';
          if (get() >= 1) { clearInterval(iv); done(); }
        }, 100);
        timers.push(iv);
      }
      function say(lines) { return talkSeq(lines.map(function (x) { return L(XL(x[0]), x[1].replace(/〈名字〉/g, name)); })); }

      // ---------- 第 1 步：煮珍珠（飲水機裝常溫水 → 放上爐子 → 開火煮滾 → 倒珍珠 → 煮好關火） ----------
      async function step1() {
        go('prep');
        await say([['cook2', '先煮珍珠！把鍋子拿到飲水機，按住藍色按鈕裝水，到線的時候放開。'], ['talk', '水要先煮滾，再把珍珠倒進去。滾水很燙，倒的時候慢慢來，手不要靠太近喔！']]);
        if (S.vessel !== 'pot') await new Promise(function (r) {
          tip('把鍋子拖到飲水機下面（或點鍋子、再點飲水機）');
          on = { drop: function (id, t) { if (t !== 'disp') { tip('鍋子要放到飲水機下面喔！', true); return; } S.vessel = 'pot'; S.level = 0; on = {}; r(); } };
          setTray([{ id: 'pot', src: IMG.pot('empty'), label: '鍋子' }]);
        });
        setTray([]);
        await new Promise(function (r) {
          tip('按住藍色按鈕裝水，水位到紅線的時候放開！');
          on = {
            hold: function (b) {
              if (b === 'red') { tip(S.lock ? '紅色是熱水，有安全鎖。煮珍珠用藍色的常溫水就好喔！' : '煮珍珠用藍色的常溫水就好喔！', true); return; }
              startPour('blue', 0.35, function () { return S.level; }, function (v) { S.level = v; }, LINE.pot, function () {
                var j = judge(S.level, LINE.pot, 'over', '水太多了，小莉幫你倒掉一點，再試一次。');
                if (j === 'over') { S.level = LINE.pot - 0.2; draw(); }
                if (j === 'ok') { S.pot.st = 'filled'; on = {}; draw(); r(); }
              });
            },
            tap: function (t) { if (t === 'lock') tip('煮珍珠不用熱水，按藍色的常溫水就好！', true); }
          };
          draw();
        });
        tip('水裝好了！把鍋子拿到瓦斯爐上。');
        await new Promise(function (r) { later(r, 900 * fast()); });
        S.vessel = null; S.pot.at = 'tray'; go('stove');
        await new Promise(function (r) {
          on = { drop: function (id, t) { if (t !== 'burner') { tip('鍋子放到爐口上喔！', true); return; } S.pot.at = 'stove'; on = {}; r(); } };
          setTray([{ id: 'pot', src: IMG.pot('filled'), label: '鍋子' }]);
          tip('把鍋子拖到瓦斯爐的爐口上。');
        });
        setTray([]);
        tip('轉開爐火（點旋鈕），把水煮滾！');
        await new Promise(function (r) {
          function cooked() { tip('珍珠浮起來了，煮好了！記得關火。'); draw(); }
          on = {
            tap: function (t) {
              if (t !== 'knob') return;
              if (!S.fire && S.heat < 1) {
                S.fire = true; draw(); tip('咕嘟咕嘟……等水滾。');
                grow(function () { return S.heat; }, function (v) { S.heat = v; }, 4000, function () {
                  S.pot.st = 'water'; draw(); tip('水滾了！把黃金珍珠倒進鍋裡。');
                  setTray([{ id: 'pearls', src: IMG.pearls, label: '黃金珍珠' }]);
                });
                return;
              }
              if (S.fire && S.heat < 1) { tip('水還沒滾，爐火先開著，等一下下！', true); return; }
              if (S.fire && S.pot.st !== 'pearls') { tip('水滾了，先把珍珠倒進去，再關火喔！', true); return; }
              if (S.fire && S.cook < 1) { tip('珍珠還沒浮起來，再等一下下！', true); return; }
              S.fire = false; on = {}; draw(); r();
            },
            drop: function (id, t) {
              if (id !== 'pearls') return;
              if (t !== 'pot') { tip('珍珠要倒進鍋子裡喔！', true); return; }
              if (S.heat < 1) { tip('水要先滾，珍珠才會 QQ 的！', true); return; }
              S.pot.st = 'pearls'; setTray([]); tip('珍珠下鍋了！慢慢煮，等珍珠浮起來。');
              grow(function () { return S.cook; }, function (v) { S.cook = v; }, 4000, cooked);
            }
          };
          draw();
        });
      }
      // ---------- 第 2 步：泡茶（安全鎖 → 按住紅色熱水鈕 → 放茶包 → 等茶色變深 → 拿出茶包） ----------
      async function step2() {
        go('prep');
        await say([['talk', '珍珠煮好了，我們來泡茶！茶壺要裝熱水：紅色按鈕是熱水，很燙，所以有安全鎖，要先按 🔒 才會出水。'], ['cook2', '裝好再把紅茶包放進去，等茶色變深。']]);
        await new Promise(function (r) {
          tip('把茶壺拖到飲水機下面。');
          on = { drop: function (id, t) { if (t !== 'disp') { tip('茶壺要放到飲水機下面喔！', true); return; } S.vessel = 'teapot'; S.level = 0; S.lock = true; on = {}; r(); } };
          setTray([{ id: 'teapot', src: IMG.teapot('empty'), label: '茶壺' }]);
        });
        setTray([]);
        await new Promise(function (r) {
          tip('熱水有安全鎖：先按 🔒，再按住紅色按鈕裝水，到紅線放開！');
          on = {
            tap: function (t) { if (t === 'lock') { S.lock = !S.lock; draw(); tip(S.lock ? '又鎖上了。要裝熱水，再按一次 🔒。' : '🔓 安全鎖打開了！按住紅色按鈕裝熱水。'); } },
            hold: function (b) {
              if (b === 'blue') { tip('泡茶要用熱水，按紅色的！', true); return; }
              if (S.lock) { tip('熱水很燙，飲水機有安全鎖，要先按 🔒 喔！', true); shake(stage.querySelector('[data-t=lock]')); return; }
              startPour('red', 0.35, function () { return S.level; }, function (v) { S.level = v; }, LINE.teapot, function () {
                var j = judge(S.level, LINE.teapot, 'over', '水太多了，小莉幫你倒掉一點，再試一次。');
                if (j === 'over') { S.level = LINE.teapot - 0.2; draw(); }
                if (j === 'ok') { S.teapot.st = 'water'; S.lock = true; on = {}; draw(); r(); }
              });
            }
          };
          draw();
        });
        tip('熱水裝好了，安全鎖自動鎖回去。把茶壺放到檯子上。');
        await new Promise(function (r) { later(r, 900 * fast()); });
        S.vessel = null; S.teapot.at = 'counter'; draw();
        await new Promise(function (r) {
          tip('把金礦紅茶包放進茶壺。');
          on = {
            drop: function (id, t) {
              if (t !== 'teapot') { tip('茶包要放進茶壺裡喔！', true); return; }
              S.bag = 'in'; S.teapot.st = 'steep'; setTray([]);
              tip('茶色慢慢變深了……');
              grow(function () { return S.steep; }, function (v) { S.steep = v; var f = stage.querySelector('.tc-fade'); if (f) f.style.opacity = v.toFixed(2); }, 5000, function () {
                tip('茶色變深了！點茶包的線，把茶包拿出來。'); draw();
              });
            },
            tap: function (t) {
              if (t !== 'bag') return;
              if (S.steep < 1) { tip('茶還太淡，再等一下下！', true); return; }
              S.bag = 'out'; S.teapot.st = 'tea'; on = {}; draw(); r();
            }
          };
          setTray([{ id: 'bag', src: IMG.bag, label: '紅茶包' }]);
        });
      }
      // ---------- 第 3 步：倒紅茶到第 1 條線、牛奶到第 2 條線（按住倒、放開停） ----------
      async function step3() {
        S.teapot.at = 'cup'; setTray([]); go('prep');
        await say([['talk', '杯子上有兩條線。先倒紅茶到第一條線，再倒牛奶到第二條線。'], ['cook2', '按住瓶子倒，到線的時候放開！']]);
        await new Promise(function (r) {
          tip('按住茶壺倒紅茶，到第 1 條線放開！');
          on = {
            hold: function (b) {
              var teaOk = S.cup.tea >= LINE.tea - TOL;
              if (b === 'milk' && !teaOk) { tip('先倒紅茶，再倒牛奶喔！', true); return; }
              if (b === 'teapot' && teaOk) { tip('紅茶倒好了！現在按住牛奶瓶倒牛奶。'); return; }
              if (b === 'teapot') startPour('teapot', 0.24, function () { return S.cup.tea; }, function (v) { S.cup.tea = v; }, LINE.tea, function () {
                var j = judge(S.cup.tea, LINE.tea, 'over');
                if (j === 'over') { S.cup.tea = 0; draw(); }
                if (j === 'ok') tip('紅茶倒好了！現在按住牛奶瓶，倒到第 2 條線。');
              });
              else startPour('milk', 0.24, function () { return S.cup.tea + S.cup.milk; }, function (v) { S.cup.milk = v - S.cup.tea; }, LINE.milk, function () {
                var j = judge(S.cup.tea + S.cup.milk, LINE.milk, 'over');
                if (j === 'over') { S.cup.milk = 0; draw(); }
                if (j === 'ok') { S.teapot.st = 'dirty'; on = {}; r(); }
              });
            }
          };
          draw();
        });
      }
      // ---------- 第 4 步：湯杓舀 3 杓珍珠、夾子夾 3 塊冰塊（12-15 家長：比照料理教室盛湯，工具拿起來跟著手指走） ----------
      async function step4() {
        go('stove');
        await say([['smile', '奶茶好香！用湯杓舀 3 杓珍珠，再用夾子夾 3 塊冰塊。']]);
        var full = { ladle: false, tongs: false };
        var GRIP = { ladle: { w: 24, ax: 0.62, ay: 0.4, hx: 0.31, hy: 0.7 }, tongs: { w: 17, ax: 0.62, ay: 0.32, hx: 0.16, hy: 0.84 } };
        function tools() { setTray([{ id: 'ladle', src: IMG.ladle, label: full.ladle ? '湯杓（滿）' : '湯杓', mark: full.ladle ? '🟤' : '' }, { id: 'tongs', src: IMG.tongs, label: full.tongs ? '夾子（有冰塊）' : '夾子', mark: full.tongs ? '🧊' : '' }]); }
        tools();
        tip('點湯杓或夾子拿起來，拿著它碰鍋子、冰塊桶，再碰杯子。');
        await new Promise(function (r) {
          var last = null;
          function use(x, y, hx, hy, first) {
            var t = touching(['pot', 'bucket', 'cup'], x, y, hx, hy);
            if (t === last && !first) return;
            last = t; if (!t) return;
            var k = hold.kind, ladle = k === 'ladle';
            if (t === 'pot' && !ladle || t === 'bucket' && ladle) { tip('珍珠用湯杓、冰塊用夾子喔！', true); return; }
            if (t === 'pot' || t === 'bucket') {
              if (ladle ? S.cup.pearls >= 3 : S.cup.ice >= 3) { tip(ladle ? '珍珠夠了，3 杓就好！' : '冰塊夠了，3 塊就好！', true); return; }
              if (full[k]) { tip(ladle ? '湯杓已經滿了，倒進杯子裡！' : '夾子上已經有冰塊了，放進杯子裡！'); return; }
              full[k] = true; hold.el.classList.add('full'); tools(); tip(ladle ? '舀到珍珠了！拿去杯子倒進去。' : '夾到冰塊了！拿去杯子放進去。'); return;
            }
            if (!full[k]) { tip(ladle ? '湯杓是空的，先去鍋子舀珍珠！' : '夾子是空的，先去冰塊桶夾冰塊！', true); return; }
            full[k] = false; hold.el.classList.remove('full');
            if (ladle) { S.cup.pearls++; tip('珍珠 ' + S.cup.pearls + '／3 杓'); } else { S.cup.ice++; tip('冰塊 ' + S.cup.ice + '／3 塊'); }
            tools();
            if (S.cup.pearls >= 3 && S.cup.ice >= 3) { holdDrop(); on = {}; draw(); r(); }
          }
          on = {
            grab: function (id) {
              if (!hold || hold.kind !== id) { var g = GRIP[id]; holdStart(id, Object.assign({ x0: 60, y0: 30, at: use }, g)); if (full[id]) hold.el.classList.add('full'); }
              hold.down = true; last = null; setPick(id);
              tip(id === 'ladle' ? (full.ladle ? '拿著湯杓，倒進杯子！' : '拿著湯杓，到鍋子裡舀珍珠！') : (full.tongs ? '拿著夾子，把冰塊放進杯子！' : '拿著夾子，到冰塊桶夾冰塊！'));
            },
            tap: function (t) { if (!hold && (t === 'pot' || t === 'bucket' || t === 'cup')) tip('先在檯面上點湯杓或夾子，拿起來！', true); }
          };
        });
        setPick(null); S.hand = null; S.pot.st = 'dirty';
      }
      // ---------- 第 5 步：蓋杯蓋 → 插吸管 ----------
      async function step5() {
        go('prep');
        await say([['cook2', '最後蓋上杯蓋，插上粗粗的吸管，珍珠才吸得上來！']]);
        await new Promise(function (r) {
          function list() { setTray([{ id: 'lid', src: IMG.lid, label: '杯蓋', can: !S.cup.lid, mark: S.cup.lid ? '✔' : '' }, { id: 'straw', src: IMG.straw, label: '吸管' }]); }
          on = {
            drop: function (id, t) {
              if (t !== 'cup') return;
              if (id === 'straw' && !S.cup.lid) { tip('先蓋杯蓋，再插吸管！', true); return; }
              if (id === 'lid') { S.cup.lid = true; S.newLid = true; list(); tip('杯蓋蓋好了！插上吸管。'); return; }
              S.cup.straw = true; S.newStraw = true; on = {}; setTray([]); tip('🧋 黃金珍珠奶茶做好了！');
              later(function () { donePop().then(r); }, 450 * fast());   // 12-15 家長：插好吸管馬上跳出正式的珍珠奶茶圖
            }
          };
          list(); tip('把杯蓋拖到杯子上。');
        });
      }
      /** 插好吸管後：小視窗放正式的珍珠奶茶圖，按「好！」繼續，再自己打勾（場景裡的杯子保留 2.5D 的樣子） */
      function donePop() {
        return new Promise(function (r) {
          var pop = document.createElement('div');
          pop.className = 'tc-pop'; pop.setAttribute('data-testid', 'tea-pop'); pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '黃金珍珠奶茶做好了');
          pop.innerHTML = '<div class="tc-pop-card">' + im(IMG.dish) + '<b>🧋 黃金珍珠奶茶做好了！</b><button type="button" class="btn primary" data-a="pop-ok">好！</button></div>';
          el.appendChild(pop);
          pop.querySelector('[data-a=pop-ok]').addEventListener('click', function () { pop.remove(); r(); });
        });
      }
      // ---------- 第 6 步：清潔歸位（珍珠鍋、茶壺用菜瓜布洗乾淨 → 湯杓、夾子掛回影子） ----------
      async function step6() {
        S.cup.done = true; go('sink');
        await say([['smile', '黃金珍珠奶茶做好了！'], ['cook2', '最後把用過的鍋子、茶壺洗乾淨，工具放回原位。']]);
        function dishes() { setTray(['pot', 'teapot'].filter(function (id) { return S.inSink !== id; }).map(function (id) { return { id: id, src: id === 'pot' ? IMG.pot(S.clean.pot ? 'clean' : 'dirty') : IMG.teapot(S.clean.teapot ? 'clean' : 'dirty'), label: TOOL[id], can: !S.clean[id], mark: S.clean[id] ? '✨' : '' }; })); }
        await new Promise(function (r) {
          // 刷一下：拿著菜瓜布點水槽裡的鍋子／茶壺，或在上面來回滑（滑過約半個寬度算一下）
          function scrubOnce() {
            scrubN++; bubble(stage.querySelector('[data-t=scrub]'));
            if (scrubN < SCRUB) { tip('刷刷刷……（' + scrubN + '／' + SCRUB + '）'); return; }
            var it = S.inSink; S.clean[it] = true; scrubN = 0; holdDrop(); draw();
            tip(TOOL[it] + '洗乾淨了！✨');
            if (S.clean.pot && S.clean.teapot) { later(function () { S.inSink = null; on = {}; r(); }, 900 * fast()); return; }
            later(function () { S.inSink = null; dishes(); tip('再把另一個拖到水槽洗一洗。'); }, 700 * fast());
          }
          function spongeAt(x, y, hx, hy, first) {
            var t = stage.querySelector('[data-t=scrub]'); if (!t) return;
            var b = t.getBoundingClientRect(), over = hx >= b.left && hx <= b.right && hy >= b.top - b.height * 0.4 && hy <= b.bottom;
            if (!over) { hold.px = null; return; }
            if (first) { hold.px = [x, y]; hold.acc = 0; hold.tapped = true; scrubOnce(); return; }
            if (hold.px) hold.acc = (hold.acc || 0) + Math.hypot(x - hold.px[0], y - hold.px[1]);
            hold.px = [x, y];
            if (hold.acc > b.width * 0.45) { hold.acc = 0; scrubOnce(); }
          }
          on = {
            drop: function (id, t) {
              if (t !== 'sink' && t !== 'scrub') { tip('先拿到水槽洗乾淨再放回去！', true); return; }
              if (S.inSink && !S.clean[S.inSink]) { tip('水槽裡的' + TOOL[S.inSink] + '先洗好喔！', true); return; }
              S.inSink = id; scrubN = 0; dishes(); tip('點旁邊的菜瓜布拿起來，在' + TOOL[id] + '上刷 ' + SCRUB + ' 下（點或來回滑）。');
            },
            tap: function (t) {
              if (t === 'sponge' && !hold) { holdStart('sponge', { w: 15, ax: 0.5, ay: 0.5, hx: 0.5, hy: 0.5, x0: P.sponge[0], y0: P.sponge[1], at: spongeAt }); draw(); tip('拿起菜瓜布了！在' + TOOL[S.inSink] + '上刷一刷！'); return; }
              if (t === 'scrub' && !hold) tip('先點旁邊的菜瓜布，拿起來刷！', true);
            }
          };
          dishes(); tip('把珍珠鍋或茶壺拖到水槽。');
        });
        go('hooks');
        tip('工具放回掛架上的影子！');
        await new Promise(function (r) {
          function list() { setTray(['ladle', 'tongs'].filter(function (id) { return !S.hung[id]; }).map(function (id) { return { id: id, src: IMG[id], label: TOOL[id] }; })); }
          on = {
            drop: function (id, t) {
              var m = /^slot-(\w+)$/.exec(t || ''); if (!m) return;
              if (m[1] !== id) { tip('這是' + TOOL[m[1]] + '的位置喔！', true); return; }
              S.hung[id] = true; list();
              if (S.hung.ladle && S.hung.tongs) { on = {}; r(); }
            }
          };
          list();
        });
      }
      var STEP_FN = [step1, step2, step3, step4, step5, step6];
      return new Promise(function (resolve) {
        function close(done) {
          if (closed) return; closed = true;
          release(); timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
          window.removeEventListener('resize', setU); document.removeEventListener('pointerup', release);
          document.querySelectorAll('#water-talk').forEach(function (x) { x.remove(); });
          el.remove(); resolve({ done: done });
        }
        if (opt.exit) $('[data-a=exit]').addEventListener('click', function () { close(false); });
        drawRecipe();
        (async function () {
          for (var i = cur; i < STEP_FN.length; i++) {
            if (closed) return;
            await STEP_FN[i]();
            if (closed) return;
            await waitCheck();
          }
          if (!closed) { await new Promise(function (r) { later(r, 600 * fast()); }); close(true); }
        })();
      });
    }

    /** 家長試玩的選單（不存檔）：從頭、從第 3 步（第 2 步後的存檔點）、從第 6 步（第 5 步後的存檔點） */
    function testMenu(full) {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'tea-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '做黃金珍珠奶茶試玩');
        el.innerHTML = '<div class="card"><h2>🧋 做黃金珍珠奶茶（試玩）</h2><p>第 97 格第 5 天：煮珍珠、泡茶、倒紅茶和牛奶、加珍珠和冰塊、封杯、清潔歸位。不會存檔、不給星星。</p>' +
          '<button type="button" class="btn" data-from="0">🧋 完整版（開場、6 步、收尾）</button>' +
          '<button type="button" class="btn" data-from="1">🥛 從第 3 步「倒紅茶和牛奶」開始（存檔點 ①）</button>' +
          '<button type="button" class="btn" data-from="2">🧽 從第 6 步「清潔歸位」開始（存檔點 ②）</button>' +
          '<button type="button" class="btn primary" data-from="exit" style="text-align:center">離開</button></div>';
        el.addEventListener('click', async function (e) {
          var b = e.target.closest('[data-from]'); if (!b) return;
          var f = b.getAttribute('data-from');
          if (f === 'exit') { el.remove(); resolve(); return; }
          el.hidden = true;
          await full(+f);
          el.hidden = false;
        });
        document.body.appendChild(el);
      });
    }

    /** 第 5 天要用的圖（不在 SHELL；第 97 格先下載） */
    function assets() {
      return ['tea_pot_filled', 'tea_pot_water', 'tea_pot_pearls', 'tea_pot_dirty', 'teapot_empty', 'teapot_open', 'teapot_water', 'teapot_tea', 'teapot_tea_nobag', 'teapot_dirty', 'water_dispenser', 'milk_bottle2', 'ice_bucket', 'tongs', 'cup_lid', 'straw', 'wk_gold_teabag2', 'wk_gold_pearls']
        .map(function (n) { return T + n + '.webp'; })
        .concat(['zoom_prep', 'zoom_stove', 'zoom_sink', 'soup_pot', 'ladle', 'sponge'].map(function (n) { return K + n + '.webp'; }))
        .concat([IMG.dish, 'images/earth/resto/resto_bg.webp'], ['talk', 'smile', 'cook2', 'hope'].map(function (k) { return NPC + 'xiaoli_' + k + '.webp'; }));
    }

    return { play: play, testMenu: testMenu, assets: assets, RECIPE: RECIPE };
  };
})();
